use crate::rules::{Book, CORPS, NONE, PRICE_POINTS, ROUNDS, SEATS};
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
    pub history: [[i32; CORPS]; PRICE_POINTS],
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

#[cfg(test)]
mod tests {
    use super::*;

    fn size(value: &impl AnchorSerialize) -> usize {
        let mut bytes = Vec::new();
        value.serialize(&mut bytes).unwrap();
        bytes.len()
    }

    #[test]
    fn reserved_space_matches_the_serialized_size() {
        let key = Pubkey::default();
        let room = Room {
            host: key,
            id: 0,
            stake: 0,
            bump: 0,
            phase: Phase::Lobby,
            created_at: 0,
            touched_at: 0,
            deadline: 0,
            seated: 0,
            bots: 0,
            wallets: [key; SEATS],
            sessions: [key; SEATS],
            sealed: 0,
            locked: 0,
            round: 0,
            acted: 0,
            prices: [0; CORPS],
            history: [[0; CORPS]; PRICE_POINTS],
            claims: [[0; SEATS]; ROUNDS],
            insider: 0,
            doomed: 0,
            caught: false,
            worth: [0; SEATS],
            votes: [0; SEATS],
            orders: [[[0; 3]; SEATS]; ROUNDS],
            seed: [0; 32],
        };
        assert_eq!(size(&room), Room::INIT_SPACE);
        let seat = Seat {
            room: key,
            session: key,
            index: 0,
            bump: 0,
            entropy: [0; 32],
            is_insider: false,
            tip: 0,
            credits: 0,
            shares: [0; CORPS],
            orders: [[0; 3]; ROUNDS],
            claim: 0,
            intel: [[0; 3]; ROUNDS],
            vote: 0,
        };
        assert_eq!(size(&seat), Seat::INIT_SPACE);
    }
}
