//! THE INSIDER: Among Us meets insider trading.
//!
//! Solana holds the lobby, the pot and the settlement. The game itself runs inside a MagicBlock
//! Private Ephemeral Rollup, where each player's seat is readable only by that player and the
//! Insider's identity is readable by nobody until the verdict.
//!
//!   Solana:  create_room, join_room x4, delegate_seat x4, delegate_table
//!   Rollup:  seal_secret, seal_seat x4, lock_entropy x4, request_deal, (VRF) receive_randomness,
//!            deal, [submit_order x4, resolve_round] x3, submit_vote x4, finalize,
//!            open_hands, close_table
//!   Solana:  settle

pub mod accounts_ctx;
pub mod rules;
pub mod state;

use accounts_ctx::*;
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use ephemeral_rollups_sdk::{
    access_control::structs::{
        EphemeralPermission, Member, TX_BALANCES_FLAG, TX_LOGS_FLAG, TX_MESSAGE_FLAG,
    },
    anchor::ephemeral,
    consts::DELEGATION_PROGRAM_ID,
    cpi::DelegateConfig,
    ephem::MagicIntentBundleBuilder,
};
use rules::*;
use state::*;

declare_id!("GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex");

pub const ROOM_SEED: &[u8] = b"room";
pub const SECRET_SEED: &[u8] = b"secret";
pub const SEAT_SEED: &[u8] = b"seat";
pub const VAULT_SEED: &[u8] = b"vault";

pub const ROUND_SECS: i64 = 60;
pub const VOTE_SECS: i64 = 60;
pub const LOBBY_TIMEOUT_SECS: i64 = 900;
pub const STALL_TIMEOUT_SECS: i64 = 120;
pub const MAX_STAKE: u64 = 1_000_000_000;
const SECRET_BIT: u8 = 1 << SEATS;
const ALL_SEATS: u8 = (1 << SEATS) - 1;

#[ephemeral]
#[program]
pub mod the_insider {
    use super::*;

    // ------------------------------------------------------------------ Solana: lobby

    pub fn create_room(ctx: Context<CreateRoom>, id: u64, stake: u64) -> Result<()> {
        require!(stake <= MAX_STAKE, GameError::StakeTooHigh);
        let time = now()?;
        let room = &mut ctx.accounts.room;
        room.host = ctx.accounts.host.key();
        room.id = id;
        room.stake = stake;
        room.bump = ctx.bumps.room;
        room.phase = Phase::Lobby;
        room.created_at = time;
        room.touched_at = time;
        room.prices = [START_PRICE; CORPS];
        room.history[0] = room.prices;
        room.hide_dossier();

        let secret = &mut ctx.accounts.secret;
        secret.room = room.key();
        secret.bump = ctx.bumps.secret;
        // The PDA pays for its own permission account once it is inside the rollup.
        pay(&ctx.accounts.host, &secret.to_account_info(), permission_rent())
    }

    /// Takes the next seat and puts the stake in the pot. `session` is a throwaway key that
    /// signs the moves; payouts go to `wallet`.
    pub fn join_room(
        ctx: Context<JoinRoom>,
        index: u8,
        session: Pubkey,
        session_lamports: u64,
        is_bot: bool,
    ) -> Result<()> {
        let wallet = ctx.accounts.wallet.key();
        let room = &mut ctx.accounts.room;
        require!(room.phase == Phase::Lobby, GameError::WrongPhase);
        require!(
            index == room.seated && (index as usize) < SEATS,
            GameError::SeatTaken
        );
        let taken = &room.sessions[..index as usize];
        require!(
            session != Pubkey::default() && !taken.contains(&session),
            GameError::BadSession
        );
        if is_bot {
            require_keys_eq!(wallet, room.host, GameError::NotHost);
            room.bots |= 1 << index;
        } else {
            for i in 0..index as usize {
                let human = room.bots & (1 << i) == 0;
                require!(!human || room.wallets[i] != wallet, GameError::AlreadySeated);
            }
        }
        room.wallets[index as usize] = wallet;
        room.sessions[index as usize] = session;
        room.seated += 1;
        room.touched_at = now()?;
        let stake = room.stake;

        let seat = &mut ctx.accounts.seat;
        seat.room = ctx.accounts.room.key();
        seat.session = session;
        seat.index = index;
        seat.bump = ctx.bumps.seat;
        seat.credits = START_CREDITS;
        seat.vote = NONE;

        let wallet = &ctx.accounts.wallet;
        pay(wallet, &ctx.accounts.seat.to_account_info(), permission_rent())?;
        pay(wallet, &ctx.accounts.vault.to_account_info(), stake)?;
        pay(wallet, &ctx.accounts.session_account.to_account_info(), session_lamports)
    }

    /// The host can call the table off before it starts; after a timeout, anyone can.
    pub fn cancel_lobby(ctx: Context<Payout>) -> Result<()> {
        let room = &mut ctx.accounts.room;
        require!(room.phase == Phase::Lobby, GameError::WrongPhase);
        require!(
            ctx.accounts.payer.key() == room.host || now()? > room.touched_at + LOBBY_TIMEOUT_SECS,
            GameError::NotHost
        );
        room.phase = Phase::Settled;
        let (seated, stake) = (room.seated as usize, room.stake);
        ctx.accounts.pay_out(
            ctx.bumps.vault,
            core::array::from_fn(|i| if i < seated { stake } else { 0 }),
        )
    }

    pub fn delegate_seat(ctx: Context<DelegateSeat>, index: u8) -> Result<()> {
        let room = &ctx.accounts.room;
        require!(room.seated as usize == SEATS, GameError::TableNotFull);
        require!(is_host(room, &ctx.accounts.payer.key()), GameError::NotHost);
        let room_key = room.key();
        ctx.accounts.delegate_seat(
            &ctx.accounts.payer,
            &[SEAT_SEED, room_key.as_ref(), &[index]],
            DelegateConfig {
                validator: Some(ctx.accounts.validator.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    /// Delegates the secret and then the room. Requires all four seats to be delegated already,
    /// so a table can never reach the rollup half-seated.
    pub fn delegate_table(ctx: Context<DelegateTable>) -> Result<()> {
        let (host, id) = {
            let data = ctx.accounts.room.try_borrow_data()?;
            let room = Box::new(Room::try_deserialize(&mut &data[..])?);
            require!(room.phase == Phase::Lobby, GameError::WrongPhase);
            require!(is_host(&room, &ctx.accounts.payer.key()), GameError::NotHost);
            (room.host, room.id)
        };
        let room_key = ctx.accounts.room.key();
        require!(ctx.remaining_accounts.len() == SEATS, GameError::TableNotFull);
        for (i, seat) in ctx.remaining_accounts.iter().enumerate() {
            let (expected, _) =
                Pubkey::find_program_address(&[SEAT_SEED, room_key.as_ref(), &[i as u8]], &ID);
            require_keys_eq!(seat.key(), expected, GameError::TableNotFull);
            require!(
                seat.owner.to_bytes() == DELEGATION_PROGRAM_ID.to_bytes(),
                GameError::TableNotFull
            );
        }
        let validator = Some(ctx.accounts.validator.key());
        ctx.accounts.delegate_secret(
            &ctx.accounts.payer,
            &[SECRET_SEED, room_key.as_ref()],
            DelegateConfig {
                validator,
                ..Default::default()
            },
        )?;
        ctx.accounts.delegate_room(
            &ctx.accounts.payer,
            &[ROOM_SEED, host.as_ref(), &id.to_le_bytes()],
            DelegateConfig {
                validator,
                ..Default::default()
            },
        )?;
        Ok(())
    }

    // ------------------------------------------------------------------ Rollup: sealing

    /// Nobody can read the secret: private, with an empty member list.
    pub fn seal_secret(ctx: Context<SealSecret>) -> Result<()> {
        let room = &mut ctx.accounts.room;
        require!(room.sealed & SECRET_BIT == 0, GameError::AlreadyDone);
        room.sealed |= SECRET_BIT;
        let room_key = room.key();
        let secret = &ctx.accounts.secret;
        ctx.accounts.permission.create(
            secret.to_account_info(),
            vec![],
            &[SECRET_SEED, room_key.as_ref(), &[secret.bump]],
        )
    }

    /// Only the seat's own session key can read it.
    pub fn seal_seat(ctx: Context<SealSeat>) -> Result<()> {
        let room = &mut ctx.accounts.room;
        let seat = &ctx.accounts.seat;
        let bit = 1 << seat.index;
        require!(room.sealed & bit == 0, GameError::AlreadyDone);
        room.sealed |= bit;
        let room_key = room.key();
        ctx.accounts.permission.create(
            seat.to_account_info(),
            vec![Member {
                flags: TX_LOGS_FLAG | TX_MESSAGE_FLAG | TX_BALANCES_FLAG,
                pubkey: seat.session,
            }],
            &[SEAT_SEED, room_key.as_ref(), &[seat.index], &[seat.bump]],
        )
    }

    /// Each player adds private randomness before the oracle is asked for its own, so the
    /// oracle (which runs outside the enclave) never learns who the Insider is.
    pub fn lock_entropy(ctx: Context<Act>, entropy: [u8; 32]) -> Result<()> {
        let room = &mut ctx.accounts.room;
        let bit = 1 << ctx.accounts.seat.index;
        require!(room.phase == Phase::Lobby, GameError::WrongPhase);
        require!(room.sealed & bit != 0, GameError::NotSealed);
        require!(room.locked & bit == 0, GameError::AlreadyDone);
        room.locked |= bit;
        room.touched_at = now()?;
        ctx.accounts.seat.entropy = entropy;
        Ok(())
    }

    pub fn request_deal(ctx: Context<RequestDeal>) -> Result<()> {
        let room = &mut ctx.accounts.room;
        require!(room.phase == Phase::Lobby, GameError::WrongPhase);
        require!(
            room.sealed == ALL_SEATS | SECRET_BIT && room.locked == ALL_SEATS,
            GameError::NotSealed
        );
        room.phase = Phase::Dealing;
        room.touched_at = now()?;
        if cfg!(feature = "mock-vrf") {
            ctx.accounts.secret.ready = true;
            return Ok(());
        }
        ctx.accounts.request_randomness(
            instruction::ReceiveRandomness::DISCRIMINATOR,
            ctx.accounts.room.key().to_bytes(),
        )
    }

    /// VRF callback. Only the VRF program's scoped identity can sign this.
    pub fn receive_randomness(ctx: Context<ReceiveRandomness>, randomness: [u8; 32]) -> Result<()> {
        let secret = &mut ctx.accounts.secret;
        require!(!secret.ready, GameError::AlreadyDone);
        secret.vrf = randomness;
        secret.ready = true;
        Ok(())
    }

    /// Anyone can trigger the deal; nobody learns anything from it but their own seat.
    pub fn deal(ctx: Context<Table>) -> Result<()> {
        let t = ctx.accounts;
        require!(t.room.phase == Phase::Dealing, GameError::WrongPhase);
        require!(t.secret.ready, GameError::NotReady);
        let entropy = [
            t.seat0.entropy,
            t.seat1.entropy,
            t.seat2.entropy,
            t.seat3.entropy,
        ];
        let seed = derive_seed(&t.secret.vrf, &entropy);
        let deal = derive_deal(&seed);
        t.secret.seed = seed;
        t.secret.insider = deal.insider;
        t.secret.doomed = deal.doomed;
        for (i, seat) in t.seats().into_iter().enumerate() {
            seat.is_insider = i as u8 == deal.insider;
            seat.tip = deal.tips[i];
        }
        let time = now()?;
        t.room.phase = Phase::Trading;
        t.room.touched_at = time;
        t.room.deadline = time + ROUND_SECS;
        Ok(())
    }

    // ------------------------------------------------------------------ Rollup: play

    pub fn submit_order(ctx: Context<Act>, round: u8, order: [u8; 3], claim: u8) -> Result<()> {
        let room = &mut ctx.accounts.room;
        let seat = &mut ctx.accounts.seat;
        require!(
            room.phase == Phase::Trading && room.round == round,
            GameError::WrongPhase
        );
        require!(now()? <= room.deadline, GameError::TooLate);
        require!(room.acted & (1 << seat.index) == 0, GameError::AlreadyDone);
        require!(
            valid_order(&order, seat.index) && claim as usize <= 2 * CORPS,
            GameError::BadOrder
        );
        room.acted |= 1 << seat.index;
        seat.orders[round as usize] = order;
        seat.claim = claim;
        Ok(())
    }

    /// Runs as soon as everyone has acted, or after the deadline. Absent seats pass.
    pub fn resolve_round(ctx: Context<Table>) -> Result<()> {
        let t = ctx.accounts;
        let time = now()?;
        require!(t.room.phase == Phase::Trading, GameError::WrongPhase);
        require!(t.room.all_acted() || time > t.room.deadline, GameError::TooEarly);
        let round = t.room.round as usize;
        let shock = noise(&t.secret.seed, t.room.round);
        let mut prices = t.room.prices;
        let mut seats = t.seats();
        let orders: [Order; SEATS] = core::array::from_fn(|i| seats[i].orders[round]);
        let claims: [u8; SEATS] = core::array::from_fn(|i| core::mem::take(&mut seats[i].claim));
        let mut books: [Book; SEATS] = core::array::from_fn(|i| seats[i].book());
        clear_round(&mut prices, &mut books, &orders, &shock);
        for (i, seat) in seats.iter_mut().enumerate() {
            seat.credits = books[i].credits;
            seat.shares = books[i].shares;
            if orders[i][0] == INVESTIGATE {
                seat.intel[round] = orders[orders[i][1] as usize];
            }
        }
        let room = &mut t.room;
        room.prices = prices;
        room.history[round + 1] = prices;
        room.claims[round] = claims;
        room.acted = 0;
        room.touched_at = time;
        if round + 1 == ROUNDS {
            room.phase = Phase::Voting;
            room.deadline = time + VOTE_SECS;
        } else {
            room.round += 1;
            room.deadline = time + ROUND_SECS;
        }
        Ok(())
    }

    pub fn submit_vote(ctx: Context<Act>, suspect: u8) -> Result<()> {
        let room = &mut ctx.accounts.room;
        let seat = &mut ctx.accounts.seat;
        require!(room.phase == Phase::Voting, GameError::WrongPhase);
        require!(now()? <= room.deadline, GameError::TooLate);
        require!(room.acted & (1 << seat.index) == 0, GameError::AlreadyDone);
        require!(
            (suspect as usize) < SEATS && suspect != seat.index,
            GameError::BadOrder
        );
        room.acted |= 1 << seat.index;
        seat.vote = suspect;
        Ok(())
    }

    /// Crashes the doomed corporation, judges the vote and publishes the whole dossier.
    pub fn finalize(ctx: Context<Table>) -> Result<()> {
        let t = ctx.accounts;
        let time = now()?;
        require!(t.room.phase == Phase::Voting, GameError::WrongPhase);
        require!(t.room.all_acted() || time > t.room.deadline, GameError::TooEarly);
        let (insider, doomed, seed) = (t.secret.insider, t.secret.doomed, t.secret.seed);
        let mut prices = t.room.prices;
        let seats = t.seats();
        let books: [Book; SEATS] = core::array::from_fn(|i| seats[i].book());
        let votes: [u8; SEATS] = core::array::from_fn(|i| seats[i].vote);
        let orders: [[Order; SEATS]; ROUNDS] =
            core::array::from_fn(|r| core::array::from_fn(|i| seats[i].orders[r]));
        let outcome = judge(&mut prices, &books, &votes, insider, doomed);
        let room = &mut t.room;
        room.prices = prices;
        room.insider = insider;
        room.doomed = doomed;
        room.seed = seed;
        room.votes = votes;
        room.orders = orders;
        room.caught = outcome.caught;
        room.worth = outcome.worth;
        room.phase = Phase::Finished;
        room.touched_at = time;
        Ok(())
    }

    /// Calls off a table whose setup stalled (a player never sealed, or VRF never answered).
    /// Once trading starts, deadlines guarantee progress and a game cannot be called off.
    pub fn abort(ctx: Context<Abort>) -> Result<()> {
        let room = &mut ctx.accounts.room;
        require!(
            matches!(room.phase, Phase::Lobby | Phase::Dealing),
            GameError::WrongPhase
        );
        require!(now()? > room.touched_at + STALL_TIMEOUT_SECS, GameError::TooEarly);
        room.phase = Phase::Cancelled;
        Ok(())
    }

    /// Publishes finished hands (seats and the secret) on Solana, so anyone can audit the deal.
    /// Separate from `close_table`, and at most three at a time, because a commit has to fit in
    /// one Solana transaction and must never hold up the payout.
    pub fn open_hands<'info>(ctx: Context<'info, OpenHands<'info>>) -> Result<()> {
        let room = &ctx.accounts.room;
        require!(is_over(room), GameError::WrongPhase);
        let hands = ctx.remaining_accounts;
        require!((1..=3).contains(&hands.len()), GameError::BadOrder);
        for hand in hands {
            require_keys_eq!(*hand.owner, ID, GameError::WrongTable);
            let data = hand.try_borrow_data()?;
            let private = data.starts_with(Seat::DISCRIMINATOR)
                || data.starts_with(Secret::DISCRIMINATOR);
            // Both account types store their room right after the discriminator.
            require!(
                private && data[8..40] == room.key().to_bytes(),
                GameError::WrongTable
            );
        }
        let accounts = &ctx.accounts;
        MagicIntentBundleBuilder::new(
            accounts.payer.to_account_info(),
            accounts.magic_context.to_account_info(),
            accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(hands)
        .build_and_invoke()?;
        Ok(())
    }

    /// Commits the result to Solana and hands the room back to this program, ready to settle.
    pub fn close_table(ctx: Context<CloseTable>) -> Result<()> {
        let accounts = &ctx.accounts;
        require!(is_over(&accounts.room), GameError::WrongPhase);
        MagicIntentBundleBuilder::new(
            accounts.payer.to_account_info(),
            accounts.magic_context.to_account_info(),
            accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[accounts.room.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    // ------------------------------------------------------------------ Solana: settlement

    /// Pays the pot according to the result the rollup committed. Anyone can call it.
    pub fn settle(ctx: Context<Payout>) -> Result<()> {
        let room = &mut ctx.accounts.room;
        let pot = room.stake * SEATS as u64;
        let shares = match room.phase {
            Phase::Finished => payouts(pot, &room.worth),
            Phase::Cancelled => [room.stake; SEATS],
            _ => return err!(GameError::WrongPhase),
        };
        room.phase = Phase::Settled;
        emit!(Settled {
            room: room.key(),
            insider: room.insider,
            caught: room.caught,
            shares,
        });
        ctx.accounts.pay_out(ctx.bumps.vault, shares)
    }
}

// ---------------------------------------------------------------------- helpers

fn permission_rent() -> u64 {
    // Sealed seats have one member; the secret has none but is funded the same way.
    ephemeral_rollups_sdk::ephemeral_accounts::rent(EphemeralPermission::size_of(1) as u32)
}

fn now() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp)
}

fn is_over(room: &Room) -> bool {
    matches!(room.phase, Phase::Finished | Phase::Cancelled)
}

fn is_host(room: &Room, key: &Pubkey) -> bool {
    *key == room.host || *key == room.sessions[0]
}

fn pay<'info>(from: &Signer<'info>, to: &AccountInfo<'info>, lamports: u64) -> Result<()> {
    if lamports == 0 {
        return Ok(());
    }
    let accounts = Transfer {
        from: from.to_account_info(),
        to: to.clone(),
    };
    transfer(
        CpiContext::new(anchor_lang::system_program::ID, accounts),
        lamports,
    )
}

#[event]
pub struct Settled {
    pub room: Pubkey,
    pub insider: u8,
    pub caught: bool,
    pub shares: [u64; SEATS],
}

#[error_code]
pub enum GameError {
    #[msg("Not possible in this phase")]
    WrongPhase,
    #[msg("Stake is above the limit")]
    StakeTooHigh,
    #[msg("That seat is taken")]
    SeatTaken,
    #[msg("This wallet already has a seat")]
    AlreadySeated,
    #[msg("Session key is missing or already used")]
    BadSession,
    #[msg("Only the host can do this")]
    NotHost,
    #[msg("All four seats must be filled and delegated")]
    TableNotFull,
    #[msg("Already done")]
    AlreadyDone,
    #[msg("Accounts are not sealed yet")]
    NotSealed,
    #[msg("Randomness has not arrived yet")]
    NotReady,
    #[msg("Invalid order, claim or vote")]
    BadOrder,
    #[msg("Too early")]
    TooEarly,
    #[msg("Time is up")]
    TooLate,
    #[msg("That account belongs to another table")]
    WrongTable,
    #[msg("Payout wallets do not match the table")]
    WrongWallet,
}
