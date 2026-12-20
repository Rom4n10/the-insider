//! Account lists for every instruction, and the constraints that guard them.

use crate::{rules::SEATS, state::*, GameError, ID, ROOM_SEED, SEAT_SEED, SECRET_SEED, VAULT_SEED};
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use ephemeral_rollups_sdk::{
    access_control::{
        instructions::CreateEphemeralPermissionCpi,
        structs::{EphemeralMembersArgs, Member, PERMISSION_SEED},
    },
    anchor::{commit, delegate, vrf, vrf_callback},
    consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID, PERMISSION_PROGRAM_ID},
    vrf::{
        consts::{program_identity_pubkey, DEFAULT_EPHEMERAL_QUEUE},
        instructions::{create_request_randomness_ix_const, RequestRandomnessParams},
        types::SerializableAccountMeta,
    },
};

/// Signs this program's randomness requests. Derived at compile time.
const PROGRAM_IDENTITY: Pubkey = program_identity_pubkey(&ID);

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateRoom<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(
        init, payer = host, space = 8 + Room::INIT_SPACE,
        seeds = [ROOM_SEED, host.key().as_ref(), &id.to_le_bytes()], bump
    )]
    pub room: Box<Account<'info, Room>>,
    #[account(
        init, payer = host, space = 8 + Secret::INIT_SPACE,
        seeds = [SECRET_SEED, room.key().as_ref()], bump
    )]
    pub secret: Box<Account<'info, Secret>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(index: u8, session: Pubkey)]
pub struct JoinRoom<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(
        init, payer = wallet, space = 8 + Seat::INIT_SPACE,
        seeds = [SEAT_SEED, room.key().as_ref(), &[index]], bump
    )]
    pub seat: Box<Account<'info, Seat>>,
    #[account(mut, seeds = [VAULT_SEED, room.key().as_ref()], bump)]
    pub vault: SystemAccount<'info>,
    /// CHECK: the session key being registered; it only receives lamports.
    #[account(mut, address = session)]
    pub session_account: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

/// Pays the four seats from the pot. Wallets are pinned to the room's roster.
#[derive(Accounts)]
pub struct Payout<'info> {
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(mut, seeds = [VAULT_SEED, room.key().as_ref()], bump)]
    pub vault: SystemAccount<'info>,
    /// CHECK: pinned to the roster; unused when the seat is empty.
    #[account(mut, constraint = room.seated < 1 || wallet0.key() == room.wallets[0] @ GameError::WrongWallet)]
    pub wallet0: UncheckedAccount<'info>,
    /// CHECK: pinned to the roster; unused when the seat is empty.
    #[account(mut, constraint = room.seated < 2 || wallet1.key() == room.wallets[1] @ GameError::WrongWallet)]
    pub wallet1: UncheckedAccount<'info>,
    /// CHECK: pinned to the roster; unused when the seat is empty.
    #[account(mut, constraint = room.seated < 3 || wallet2.key() == room.wallets[2] @ GameError::WrongWallet)]
    pub wallet2: UncheckedAccount<'info>,
    /// CHECK: pinned to the roster; unused when the seat is empty.
    #[account(mut, constraint = room.seated < 4 || wallet3.key() == room.wallets[3] @ GameError::WrongWallet)]
    pub wallet3: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

impl Payout<'_> {
    pub fn pay_out(&self, vault_bump: u8, amounts: [u64; SEATS]) -> Result<()> {
        let room = self.room.key();
        let signer: &[&[&[u8]]] = &[&[VAULT_SEED, room.as_ref(), &[vault_bump]]];
        let wallets = [&self.wallet0, &self.wallet1, &self.wallet2, &self.wallet3];
        for (wallet, lamports) in wallets.into_iter().zip(amounts) {
            if lamports > 0 {
                let accounts = Transfer {
                    from: self.vault.to_account_info(),
                    to: wallet.to_account_info(),
                };
                transfer(
                    CpiContext::new_with_signer(anchor_lang::system_program::ID, accounts, signer),
                    lamports,
                )?;
            }
        }
        Ok(())
    }
}

#[delegate]
#[derive(Accounts)]
#[instruction(index: u8)]
pub struct DelegateSeat<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub room: Box<Account<'info, Room>>,
    /// CHECK: pinned by its seeds.
    #[account(mut, del, seeds = [SEAT_SEED, room.key().as_ref(), &[index]], bump)]
    pub seat: UncheckedAccount<'info>,
    /// CHECK: checked by the delegation program.
    pub validator: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateTable<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: owner is checked here, contents are deserialized in the handler.
    #[account(mut, del, owner = ID)]
    pub room: UncheckedAccount<'info>,
    /// CHECK: pinned by its seeds.
    #[account(mut, del, seeds = [SECRET_SEED, room.key().as_ref()], bump)]
    pub secret: UncheckedAccount<'info>,
    /// CHECK: checked by the delegation program.
    pub validator: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct PermissionAccounts<'info> {
    /// CHECK: its address is checked in `create`.
    #[account(mut)]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: fixed address.
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: fixed address.
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: fixed address.
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

impl<'info> PermissionAccounts<'info> {
    /// Makes `account` private on the rollup, readable only by `members`.
    pub fn create(
        &self,
        account: AccountInfo<'info>,
        members: Vec<Member>,
        signer: &[&[u8]],
    ) -> Result<()> {
        let (expected, _) = Pubkey::find_program_address(
            &[PERMISSION_SEED, account.key.as_ref()],
            &PERMISSION_PROGRAM_ID,
        );
        require_keys_eq!(self.permission.key(), expected, GameError::NotSealed);
        CreateEphemeralPermissionCpi {
            payer: account.clone(),
            permissioned_account: account,
            permission: self.permission.to_account_info(),
            vault: self.ephemeral_vault.to_account_info(),
            magic_program: self.magic_program.to_account_info(),
            permission_program: self.permission_program.to_account_info(),
            args: EphemeralMembersArgs {
                is_private: true,
                members,
            },
        }
        .invoke_signed(&[signer])?;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct SealSecret<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(mut, seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.bump)]
    pub secret: Box<Account<'info, Secret>>,
    pub permission: PermissionAccounts<'info>,
}

#[derive(Accounts)]
pub struct SealSeat<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(mut, has_one = room, seeds = [SEAT_SEED, room.key().as_ref(), &[seat.index]], bump = seat.bump)]
    pub seat: Box<Account<'info, Seat>>,
    pub permission: PermissionAccounts<'info>,
}

/// A move signed by the seat's session key.
#[derive(Accounts)]
pub struct Act<'info> {
    #[account(mut)]
    pub session: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(mut, has_one = room, has_one = session)]
    pub seat: Box<Account<'info, Seat>>,
}

#[vrf]
#[derive(Accounts)]
pub struct RequestDeal<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.bump)]
    pub secret: Box<Account<'info, Secret>>,
    /// CHECK: fixed address.
    #[account(mut, address = DEFAULT_EPHEMERAL_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
}

impl RequestDeal<'_> {
    /// Asks the oracle for 32 bytes, delivered to `callback` with the sealed secret.
    pub fn request_randomness(&self, callback: &[u8], caller_seed: [u8; 32]) -> Result<()> {
        let params = RequestRandomnessParams {
            payer: self.payer.key(),
            oracle_queue: self.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: callback.to_vec(),
            caller_seed,
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: self.secret.key(),
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        };
        let ix = create_request_randomness_ix_const(params, PROGRAM_IDENTITY);
        self.invoke_signed_vrf(&self.payer.to_account_info(), &ix)?;
        Ok(())
    }
}

#[vrf_callback]
#[derive(Accounts)]
pub struct ReceiveRandomness<'info> {
    #[account(mut)]
    pub secret: Box<Account<'info, Secret>>,
}

/// Everything at once, for the permissionless steps that need every hand.
#[derive(Accounts)]
pub struct Table<'info> {
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(mut, has_one = room)]
    pub secret: Box<Account<'info, Secret>>,
    #[account(mut, has_one = room, constraint = seat0.index == 0)]
    pub seat0: Box<Account<'info, Seat>>,
    #[account(mut, has_one = room, constraint = seat1.index == 1)]
    pub seat1: Box<Account<'info, Seat>>,
    #[account(mut, has_one = room, constraint = seat2.index == 2)]
    pub seat2: Box<Account<'info, Seat>>,
    #[account(mut, has_one = room, constraint = seat3.index == 3)]
    pub seat3: Box<Account<'info, Seat>>,
}

impl Table<'_> {
    pub fn seats(&mut self) -> [&mut Seat; SEATS] {
        [
            &mut self.seat0,
            &mut self.seat1,
            &mut self.seat2,
            &mut self.seat3,
        ]
    }
}

#[derive(Accounts)]
pub struct Abort<'info> {
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
}

#[commit]
#[derive(Accounts)]
pub struct CloseTable<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub room: Box<Account<'info, Room>>,
    #[account(mut, has_one = room)]
    pub secret: Box<Account<'info, Secret>>,
    #[account(mut, has_one = room, constraint = seat0.index == 0)]
    pub seat0: Box<Account<'info, Seat>>,
    #[account(mut, has_one = room, constraint = seat1.index == 1)]
    pub seat1: Box<Account<'info, Seat>>,
    #[account(mut, has_one = room, constraint = seat2.index == 2)]
    pub seat2: Box<Account<'info, Seat>>,
    #[account(mut, has_one = room, constraint = seat3.index == 3)]
    pub seat3: Box<Account<'info, Seat>>,
}
