use crate::rules::{Book, CORPS, NONE, ROUNDS, SEATS};
use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, PartialEq, Eq, Debug)]
pub enum Phase {
    /// Seats fill on Solana, then get sealed inside the rollup.
    Lobby,
    /// Waiting for the VRF callback, then for `deal`.
    Dealing,
    Trading,
    Voting,
    /// Result is final, waiting for settlement on Solana.
    Finished,
    /// Called off: every stake goes back.
    Cancelled,
    Settled,
}

/// Public table state.
#[account]
#[derive(InitSpace)]
pub struct Room {
    pub host: Pubkey,
    pub id: u64,
    pub stake: u64,
    pub bump: u8,
    pub phase: Phase,
    pub created_at: i64,
    /// Last moment the table made progress; stalled tables can be aborted.
    pub touched_at: i64,
    pub deadline: i64,
    pub seated: u8,
    pub bots: u8,
    pub wallets: [Pubkey; SEATS],
    pub sessions: [Pubkey; SEATS],
    /// Bits 0-3: seats sealed. Bit 4: secret sealed.
    pub sealed: u8,
    /// Seats that locked their private entropy.
    pub locked: u8,
    pub round: u8,
    /// Seats that acted in the current round or vote.
    pub acted: u8,
    pub prices: [i32; CORPS],
    /// Opening prices, then the clearing price of each round.
    pub history: [[i32; CORPS]; ROUNDS + 1],
    /// Public claims: 0 silent, 1-3 "corp n-1 is clean", 4-6 "corp n-4 is rotten".
    pub claims: [[u8; SEATS]; ROUNDS],
    // The dossier: all zero / NONE until the game is final.
    pub insider: u8,
    pub doomed: u8,
    pub caught: bool,
    pub worth: [u32; SEATS],
    pub votes: [u8; SEATS],
    pub orders: [[[u8; 3]; SEATS]; ROUNDS],
    pub seed: [u8; 32],
}

/// Private to the program: its permission has no members.
#[account]
#[derive(InitSpace)]
pub struct Secret {
    pub room: Pubkey,
    pub bump: u8,
    pub ready: bool,
    pub vrf: [u8; 32],
    pub seed: [u8; 32],
    pub insider: u8,
    pub doomed: u8,
}

/// Private to one player: only `session` can read it.
#[account]
#[derive(InitSpace)]
pub struct Seat {
    pub room: Pubkey,
    pub session: Pubkey,
    pub index: u8,
    pub bump: u8,
    pub entropy: [u8; 32],
    pub is_insider: bool,
    /// Doomed corporation for the Insider, a clean one for everybody else.
    pub tip: u8,
    pub credits: i32,
    pub shares: [i16; CORPS],
    pub orders: [[u8; 3]; ROUNDS],
    pub claim: u8,
    /// What an investigation saw: the target's order that round.
    pub intel: [[u8; 3]; ROUNDS],
    pub vote: u8,
}

impl Room {
    pub fn all_acted(&self) -> bool {
        self.acted == (1 << SEATS) - 1
    }

    pub fn hide_dossier(&mut self) {
        self.insider = NONE;
        self.doomed = NONE;
        self.votes = [NONE; SEATS];
    }
}

impl Seat {
    pub fn book(&self) -> Book {
        Book { credits: self.credits, shares: self.shares }
    }
}
