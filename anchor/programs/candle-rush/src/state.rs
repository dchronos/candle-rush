use anchor_lang::prelude::*;

/// Pool configuration for the Candle Rush prediction market.
/// The Pool PDA owns pool token custody and signs payout transfers.
#[account]
pub struct Pool {
    pub mint: Pubkey,
    /// Pool token authority. This is the Pool PDA itself.
    pub authority: Pubkey,
    /// Oracle account accepted by betting and settlement instructions.
    pub price_feed: Pubkey,
    /// Pyth feed id validated inside the oracle price update account.
    pub price_feed_id: [u8; 32],
    /// How long a bet must stay open before it can be settled.
    pub bet_duration_seconds: i64,
    pub min_stake: u64,
    /// Payout multiplier in basis points.
    pub payout_bps: u64,
    pub bump: u8,
}

impl Pool {
    pub const LEN: usize = 32 + 32 + 32 + 32 + 8 + 8 + 8 + 1;
}

/// Per-user prediction state.
/// This account is delegated to the ER while the user is playing. It holds one
/// open bet at a time and is reset after settlement.
#[account]
pub struct Bet {
    pub open_price: i64,
    pub expiry_ts: i64,
    pub direction: Direction,
    pub stake: u64,
    pub is_open: bool,
}

impl Bet {
    pub const LEN: usize = 8 + 8 + 1 + 8 + 1;
}

/// Per-user arcade profile: streak, record and on-chain card collection.
/// Created on the base layer and delegated to the ER so `settle` and the VRF
/// pack callback can update it with low latency.
#[account]
pub struct PlayerProfile {
    pub owner: Pubkey,
    pub streak: u16,
    pub best_streak: u16,
    pub wins: u32,
    pub losses: u32,
    pub ties: u32,
    pub packs_opened: u32,
    pub legendary_count: u16,
    /// Count of each of the 8 collectible cards owned by the player.
    pub card_counts: [u16; 8],
    pub last_card: u8,
    pub last_rarity: u8,
    pub pending_pack: bool,
    pub request_ts: i64,
    pub bump: u8,
}

impl PlayerProfile {
    pub const LEN: usize = 32 + 2 + 2 + 4 + 4 + 4 + 4 + 2 + 16 + 1 + 1 + 1 + 8 + 1;
    pub const CARD_COUNT: usize = 8;
}

/// Direction the user predicts the price will move.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum Direction {
    Up,
    Down,
}

/// Emitted by the VRF callback whenever a Candle Pack is opened.
#[event]
pub struct PackOpened {
    pub player: Pubkey,
    pub card: u8,
    pub rarity: u8,
    pub packs_opened: u32,
    pub client_seed: u8,
}

/// Emitted when a bet is settled, useful for off-chain indexing of streaks.
#[event]
pub struct BetSettled {
    pub player: Pubkey,
    pub won: bool,
    pub tie: bool,
    pub payout: u64,
    pub streak: u16,
}
