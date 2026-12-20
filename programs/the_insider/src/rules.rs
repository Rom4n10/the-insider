//! Pure game rules. No accounts, no clock: everything here is unit-tested natively.

use solana_sha256_hasher::hashv;

pub const SEATS: usize = 4;
pub const CORPS: usize = 3;
pub const ROUNDS: usize = 3;
/// Opening prices plus one clearing price per round. A named constant because `InitSpace`
/// miscounts arrays whose length is an expression.
pub const PRICE_POINTS: usize = ROUNDS + 1;
pub const START_CREDITS: i32 = 1000;
pub const START_PRICE: i32 = 100;
pub const IMPACT: i32 = 4;
pub const NOISE: i32 = 8;
pub const MIN_PRICE: i32 = 20;
pub const MAX_PRICE: i32 = 250;
pub const MAX_SIZE: u8 = 3;
pub const NONE: u8 = 255;

pub const PASS: u8 = 0;
pub const BUY: u8 = 1;
pub const SHORT: u8 = 2;
pub const INVESTIGATE: u8 = 3;

/// `[kind, target, size]`. `target` is a corporation, or a seat when investigating.
pub type Order = [u8; 3];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Deal {
    pub insider: u8,
    pub doomed: u8,
    /// The Insider's tip is the doomed corporation; everyone else's is a clean one.
    pub tips: [u8; SEATS],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Book {
    pub credits: i32,
    pub shares: [i16; CORPS],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Outcome {
    pub caught: bool,
    pub worth: [u32; SEATS],
}

/// Mixes the oracle's randomness with bytes each player submitted privately beforehand,
/// so the oracle alone cannot know the deal and no player can steer it.
pub fn derive_seed(vrf: &[u8; 32], entropy: &[[u8; 32]; SEATS]) -> [u8; 32] {
    hashv(&[b"the-insider-v1", vrf, &entropy[0], &entropy[1], &entropy[2], &entropy[3]]).to_bytes()
}

pub fn derive_deal(seed: &[u8; 32]) -> Deal {
    let insider = seed[0] % SEATS as u8;
    let wide = u64::from_le_bytes(seed[1..9].try_into().unwrap());
    let doomed = (wide % CORPS as u64) as u8;
    let mut tips = [doomed; SEATS];
    for (i, tip) in tips.iter_mut().enumerate() {
        if i as u8 != insider {
            *tip = (doomed + 1 + (seed[9 + i] & 1)) % CORPS as u8;
        }
    }
    Deal { insider, doomed, tips }
}

pub fn noise(seed: &[u8; 32], round: u8) -> [i32; CORPS] {
    let h = hashv(&[b"noise", seed, &[round]]).to_bytes();
    let span = (2 * NOISE + 1) as u32;
    core::array::from_fn(|c| {
        let w = u32::from_le_bytes(h[c * 4..c * 4 + 4].try_into().unwrap());
        (w % span) as i32 - NOISE
    })
}

pub fn valid_order(order: &Order, seat: u8) -> bool {
    let [kind, target, size] = *order;
    match kind {
        PASS => target == 0 && size == 0,
        BUY | SHORT => (target as usize) < CORPS && (1..=MAX_SIZE).contains(&size),
        INVESTIGATE => (target as usize) < SEATS && target != seat && size == 0,
        _ => false,
    }
}

/// Fills every order at the same clearing price, so acting first gives no advantage.
pub fn clear_round(
    prices: &mut [i32; CORPS],
    books: &mut [Book; SEATS],
    orders: &[Order; SEATS],
    noise: &[i32; CORPS],
) {
    let mut net = [0i32; CORPS];
    for [kind, target, size] in orders {
        match *kind {
            BUY => net[*target as usize] += *size as i32,
            SHORT => net[*target as usize] -= *size as i32,
            _ => {}
        }
    }
    for c in 0..CORPS {
        prices[c] = (prices[c] + net[c] * IMPACT + noise[c]).clamp(MIN_PRICE, MAX_PRICE);
    }
    for (book, [kind, target, size]) in books.iter_mut().zip(orders) {
        let c = *target as usize;
        match *kind {
            BUY => {
                let filled = (*size as i32).min(book.credits.max(0) / prices[c]);
                book.credits -= filled * prices[c];
                book.shares[c] += filled as i16;
            }
            SHORT => {
                book.credits += *size as i32 * prices[c];
                book.shares[c] -= *size as i16;
            }
            _ => {}
        }
    }
}

pub fn judge(
    prices: &mut [i32; CORPS],
    books: &[Book; SEATS],
    votes: &[u8; SEATS],
    insider: u8,
    doomed: u8,
) -> Outcome {
    prices[doomed as usize] = 0;
    let mut worth: [u32; SEATS] = core::array::from_fn(|i| {
        let held: i32 = (0..CORPS).map(|c| books[i].shares[c] as i32 * prices[c]).sum();
        (books[i].credits + held).max(0) as u32
    });
    let correct = |i: usize| i as u8 != insider && votes[i] == insider;
    let accusers = (0..SEATS).filter(|&i| correct(i)).count() as u32;
    let caught = accusers >= 2;
    if caught {
        let loot = core::mem::take(&mut worth[insider as usize]);
        let mut extra = loot % accusers;
        for i in (0..SEATS).filter(|&i| correct(i)) {
            worth[i] += loot / accusers;
            if extra > 0 {
                worth[i] += 1;
                extra -= 1;
            }
        }
    }
    Outcome { caught, worth }
}

/// Splits `pot` in proportion to `worth`. Always sums to exactly `pot`.
pub fn payouts(pot: u64, worth: &[u32; SEATS]) -> [u64; SEATS] {
    let total: u64 = worth.iter().map(|w| *w as u64).sum();
    let mut out = [pot / SEATS as u64; SEATS];
    let mut best = 0;
    if total > 0 {
        for i in 0..SEATS {
            out[i] = (pot as u128 * worth[i] as u128 / total as u128) as u64;
            if worth[i] > worth[best] {
                best = i;
            }
        }
    }
    out[best] += pot - out.iter().sum::<u64>();
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const FLAT: [i32; CORPS] = [0; CORPS];
    const PASSED: Order = [PASS, 0, 0];

    fn fresh() -> [Book; SEATS] {
        [Book { credits: START_CREDITS, shares: [0; CORPS] }; SEATS]
    }

    #[test]
    fn deal_is_consistent_and_covers_every_outcome() {
        let mut seen = [[0u32; CORPS]; SEATS];
        for n in 0..6000u32 {
            let mut vrf = [0u8; 32];
            vrf[..4].copy_from_slice(&n.to_le_bytes());
            let deal = derive_deal(&derive_seed(&vrf, &[[7; 32]; SEATS]));
            seen[deal.insider as usize][deal.doomed as usize] += 1;
            for i in 0..SEATS as u8 {
                assert_eq!(deal.tips[i as usize] == deal.doomed, i == deal.insider);
                assert!((deal.tips[i as usize] as usize) < CORPS);
            }
        }
        // 500 expected in each of the 12 cells.
        assert!(seen.iter().flatten().all(|&n| (380..620).contains(&n)), "{seen:?}");
    }

    #[test]
    fn any_single_players_entropy_changes_the_seed() {
        let base = derive_seed(&[1; 32], &[[0; 32]; SEATS]);
        for i in 0..SEATS {
            let mut e = [[0; 32]; SEATS];
            e[i][31] = 1;
            assert_ne!(base, derive_seed(&[1; 32], &e));
        }
    }

    #[test]
    fn noise_stays_in_range_and_differs_by_round() {
        for s in 0..=255u8 {
            for r in 0..3 {
                assert!(noise(&[s; 32], r).iter().all(|n| n.abs() <= NOISE));
            }
        }
        assert_ne!(noise(&[1; 32], 0), noise(&[1; 32], 1));
    }

    #[test]
    fn orders_fill_together_at_one_price() {
        let (mut p, mut b) = ([START_PRICE; 3], fresh());
        clear_round(&mut p, &mut b, &[[BUY, 0, 3], [SHORT, 0, 1], PASSED, [INVESTIGATE, 0, 0]], &FLAT);
        assert_eq!(p, [108, 100, 100]);
        assert_eq!(b[0], Book { credits: 1000 - 324, shares: [3, 0, 0] });
        assert_eq!(b[1], Book { credits: 1108, shares: [-1, 0, 0] });
        assert_eq!(b[3], fresh()[3]);
    }

    #[test]
    fn buy_beyond_credits_fills_partially() {
        let (mut p, mut b) = ([START_PRICE; 3], fresh());
        b[0].credits = 250;
        clear_round(&mut p, &mut b, &[[BUY, 1, 3], PASSED, PASSED, PASSED], &FLAT);
        assert_eq!(b[0], Book { credits: 250 - 224, shares: [0, 2, 0] });
    }

    #[test]
    fn prices_are_clamped() {
        let (mut p, mut b) = ([22, 249, 100], fresh());
        clear_round(&mut p, &mut b, &[[SHORT, 0, 3], [BUY, 1, 3], PASSED, PASSED], &FLAT);
        assert_eq!(p, [MIN_PRICE, MAX_PRICE, 100]);
    }

    #[test]
    fn escaped_insider_keeps_the_short_profit() {
        let mut b = fresh();
        b[2] = Book { credits: 1300, shares: [0, -3, 0] };
        let o = judge(&mut [100; 3], &b, &[2, 0, 0, 0], 2, 1);
        assert_eq!(o, Outcome { caught: false, worth: [1000, 1000, 1300, 1000] });
    }

    #[test]
    fn caught_insider_forfeits_to_correct_accusers_only() {
        let mut b = fresh();
        b[2] = Book { credits: 1301, shares: [0, -3, 0] };
        let o = judge(&mut [100; 3], &b, &[2, 2, 0, 0], 2, 1);
        assert_eq!(o, Outcome { caught: true, worth: [1651, 1650, 0, 1000] });
    }

    #[test]
    fn insiders_own_vote_never_counts() {
        let o = judge(&mut [100; 3], &fresh(), &[2, NONE, 2, NONE], 2, 1);
        assert!(!o.caught);
    }

    #[test]
    fn worth_never_goes_negative() {
        let mut b = fresh();
        b[0] = Book { credits: 100, shares: [-9, 0, 0] };
        assert_eq!(judge(&mut [200; 3], &b, &[NONE; 4], 1, 2).worth[0], 0);
    }

    #[test]
    fn payouts_always_sum_to_the_pot() {
        for pot in [0, 1, 7, 40_000_000, u64::MAX / 2] {
            for worth in [[0; 4], [1, 0, 0, 0], [1000, 1651, 0, 999], [3, 3, 3, 3]] {
                assert_eq!(payouts(pot, &worth).iter().sum::<u64>(), pot);
            }
        }
        assert_eq!(payouts(400, &[100, 300, 0, 0]), [100, 300, 0, 0]);
    }

    #[test]
    fn order_validation() {
        assert!(valid_order(&PASSED, 0));
        assert!(valid_order(&[BUY, 2, 3], 0));
        assert!(!valid_order(&[BUY, 3, 1], 0));
        assert!(!valid_order(&[SHORT, 0, 4], 0));
        assert!(!valid_order(&[SHORT, 0, 0], 0));
        assert!(!valid_order(&[INVESTIGATE, 1, 0], 1));
        assert!(!valid_order(&[9, 0, 0], 0));
    }
}
