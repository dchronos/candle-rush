use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer as SplTransfer};
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::vrf::{
    self,
    instructions::{create_request_scoped_randomness_ix, RequestRandomnessParams},
    types::SerializableAccountMeta,
};
use session_keys::{session_auth_or, Session, SessionError, SessionTokenV2};

mod error;
mod state;
mod utils;

use error::ErrorCode;
pub use state::{Bet, BetSettled, Direction, PackOpened, PlayerProfile, Pool};
use utils::*;

declare_id!("G18D9neYu5nP8qf7LrbTuo6nkiNfjtpa931SWYheW1G3");

pub const POOL_SEED: &[u8] = b"pool";
pub const BET_SEED: &[u8] = b"bet";
pub const PLAYER_SEED: &[u8] = b"player";
/// How long a pending pack request must wait before it can be retried.
pub const PACK_REQUEST_TIMEOUT_SECONDS: i64 = 60;

pub const EPHEMERAL_SPL_TOKEN_PROGRAM_ID: Pubkey =
    pubkey!("SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2");
pub const DELEGATION_PROGRAM_ID: Pubkey = pubkey!("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
pub const ASSOCIATED_TOKEN_PROGRAM_ID: Pubkey =
    pubkey!("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
pub const MAGIC_PROGRAM_ID: Pubkey = pubkey!("Magic11111111111111111111111111111111111111");
pub const MAGIC_CONTEXT_ID: Pubkey = pubkey!("MagicContext1111111111111111111111111111111");

pub const MAX_PRICE_AGE_SECONDS: u64 = 300;
pub const BASIS_POINTS_DENOMINATOR: u64 = 10_000;

#[ephemeral]
#[program]
pub mod candle_rush {
    use super::*;

    /// Creates the prediction pool and moves its starting liquidity into ER custody.
    /// The Pool PDA stores market config and owns the pool token account that is
    /// deposited into an EATA and delegated to the ER.
    pub fn initialize(
        ctx: Context<Initialize>,
        price_feed: Pubkey,
        price_feed_id: [u8; 32],
        seed_amount: u64,
        bet_duration_seconds: i64,
        min_stake: u64,
        payout_bps: u64,
    ) -> Result<()> {
        require!(seed_amount > 0, ErrorCode::InvalidAmount);
        require!(bet_duration_seconds > 0, ErrorCode::InvalidPoolConfig);
        require!(min_stake > 0, ErrorCode::InvalidPoolConfig);
        require!(
            payout_bps >= BASIS_POINTS_DENOMINATOR,
            ErrorCode::InvalidPoolConfig
        );

        let pool_key = ctx.accounts.pool.key();
        let pool = &mut ctx.accounts.pool;
        pool.mint = ctx.accounts.mint.key();
        pool.authority = pool_key;
        pool.price_feed = price_feed;
        pool.price_feed_id = price_feed_id;
        pool.bet_duration_seconds = bet_duration_seconds;
        pool.min_stake = min_stake;
        pool.payout_bps = payout_bps;
        pool.bump = ctx.bumps.pool;

        let cpi_accounts = SplTransfer {
            from: ctx.accounts.admin_token_account.to_account_info(),
            to: ctx.accounts.pool_token_account.to_account_info(),
            authority: ctx.accounts.admin.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.key(), cpi_accounts);
        token::transfer(cpi_ctx, seed_amount)?;

        let validator = ctx.remaining_accounts.first().map(|account| account.key());

        init_ephemeral_ata(
            &ctx.accounts.ephemeral_token_program,
            &ctx.accounts.pool_ephemeral_ata,
            ctx.accounts.pool.to_account_info(),
            &ctx.accounts.mint,
            &ctx.accounts.admin,
            &ctx.accounts.system_program,
        )?;
        init_vault(
            &ctx.accounts.ephemeral_token_program,
            &ctx.accounts.vault,
            &ctx.accounts.mint,
            &ctx.accounts.admin,
            &ctx.accounts.vault_ephemeral_ata,
            &ctx.accounts.vault_token_account,
            &ctx.accounts.token_program,
            &ctx.accounts.associated_token_program,
            &ctx.accounts.system_program,
        )?;
        init_associated_token_account(
            &ctx.accounts.associated_token_program,
            &ctx.accounts.admin,
            &ctx.accounts.vault_token_account,
            &ctx.accounts.vault,
            &ctx.accounts.mint,
            &ctx.accounts.system_program,
            &ctx.accounts.token_program,
        )?;
        delegate_ephemeral_ata(
            &ctx.accounts.ephemeral_token_program,
            &ctx.accounts.admin,
            &ctx.accounts.vault_ephemeral_ata,
            &ctx.accounts.vault_eata_buffer,
            &ctx.accounts.vault_eata_record,
            &ctx.accounts.vault_eata_metadata,
            &ctx.accounts.delegation_program,
            &ctx.accounts.system_program,
            validator,
        )?;
        let mint_key = ctx.accounts.mint.key();
        let pool_bump = [ctx.accounts.pool.bump];
        let pool_seeds: &[&[u8]] = &[POOL_SEED, mint_key.as_ref(), &pool_bump];
        transfer_to_vault(
            &ctx.accounts.ephemeral_token_program,
            &ctx.accounts.pool_ephemeral_ata,
            &ctx.accounts.vault,
            &ctx.accounts.mint,
            &ctx.accounts.pool_token_account,
            &ctx.accounts.vault_token_account,
            ctx.accounts.pool.to_account_info(),
            &ctx.accounts.token_program,
            seed_amount,
            Some(pool_seeds),
        )?;
        delegate_ephemeral_ata(
            &ctx.accounts.ephemeral_token_program,
            &ctx.accounts.admin,
            &ctx.accounts.pool_ephemeral_ata,
            &ctx.accounts.pool_eata_buffer,
            &ctx.accounts.pool_eata_record,
            &ctx.accounts.pool_eata_metadata,
            &ctx.accounts.delegation_program,
            &ctx.accounts.system_program,
            validator,
        )?;

        Ok(())
    }

    /// Creates the user's Bet PDA on the base layer.
    /// Each user has one reusable Bet account; `settle` clears it so the same PDA
    /// can be used again.
    pub fn initialize_bet(ctx: Context<InitializeBet>) -> Result<()> {
        let bet = &mut ctx.accounts.bet;
        require!(!bet.is_open, ErrorCode::BetAlreadyOpen);
        bet.is_open = false;
        bet.stake = 0;
        bet.open_price = 0;
        bet.expiry_ts = 0;
        Ok(())
    }

    /// Delegates the user's Bet PDA to the ER.
    /// After delegation, `place_bet` and `settle` can update the Bet account with
    /// low latency on the ephemeral runtime.
    pub fn delegate_bet(ctx: Context<DelegateBet>) -> Result<()> {
        let validator = ctx.remaining_accounts.first().map(|account| account.key());
        ctx.accounts.delegate_bet(
            &ctx.accounts.payer,
            &[BET_SEED, ctx.accounts.user.key().as_ref()],
            DelegateConfig {
                validator,
                ..Default::default()
            },
        )?;
        Ok(())
    }

    /// Commits the user's Bet PDA back to the base layer and undelegates it.
    /// This is optional for normal play; users only need it when they want the
    /// account back, for example before closing it to reclaim rent.
    pub fn undelegate_bet(ctx: Context<UndelegateBet>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.bet.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    /// Creates the user's arcade profile on the base layer.
    /// It tracks streak, win/loss record and the on-chain Candle Pack collection.
    pub fn initialize_player(ctx: Context<InitializePlayer>) -> Result<()> {
        let profile = &mut ctx.accounts.player_profile;
        profile.owner = ctx.accounts.user.key();
        profile.streak = 0;
        profile.best_streak = 0;
        profile.wins = 0;
        profile.losses = 0;
        profile.ties = 0;
        profile.packs_opened = 0;
        profile.legendary_count = 0;
        profile.card_counts = [0; PlayerProfile::CARD_COUNT];
        profile.last_card = 0;
        profile.last_rarity = 0;
        profile.pending_pack = false;
        profile.request_ts = 0;
        profile.bump = ctx.bumps.player_profile;
        Ok(())
    }

    /// Delegates the user's PlayerProfile PDA to the ER.
    /// After delegation, `settle` and the VRF pack callback can update the
    /// profile with low latency on the ephemeral runtime.
    pub fn delegate_player(ctx: Context<DelegatePlayer>) -> Result<()> {
        let validator = ctx.remaining_accounts.first().map(|account| account.key());
        ctx.accounts.delegate_player_profile(
            &ctx.accounts.payer,
            &[PLAYER_SEED, ctx.accounts.user.key().as_ref()],
            DelegateConfig {
                validator,
                ..Default::default()
            },
        )?;
        Ok(())
    }

    /// Commits the user's PlayerProfile back to the base layer and undelegates it.
    /// This syncs streak and card collection to Solana (real ownership proof).
    pub fn undelegate_player(ctx: Context<UndelegatePlayer>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.player_profile.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    /// Requests verifiable randomness on the ER to open a Candle Pack.
    /// The VRF oracle answers in a later slot by invoking `callback_pack`.
    pub fn request_pack(ctx: Context<RequestPack>, client_seed: u8) -> Result<()> {
        let profile = &mut ctx.accounts.player_profile;
        let now = Clock::get()?.unix_timestamp;
        require!(
            !profile.pending_pack
                || now.saturating_sub(profile.request_ts) > PACK_REQUEST_TIMEOUT_SECONDS,
            ErrorCode::PackPending
        );
        profile.pending_pack = true;
        profile.request_ts = now;

        let ix = create_request_scoped_randomness_ix(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::CallbackPack::DISCRIMINATOR.to_vec(),
            caller_seed: [client_seed; 32],
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: ctx.accounts.player_profile.key(),
                is_signer: false,
                is_writable: true,
            }]),
            callback_args: Some(vec![client_seed]),
            ..Default::default()
        });
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        Ok(())
    }

    /// VRF callback: rolls a collectible card and its rarity from the verified
    /// randomness and records it in the player's on-chain collection.
    pub fn callback_pack(
        ctx: Context<CallbackPackCtx>,
        randomness: [u8; 32],
        client_seed: u8,
    ) -> Result<()> {
        let profile = &mut ctx.accounts.player_profile;
        require!(profile.pending_pack, ErrorCode::NoPendingPack);

        let rarity_roll = vrf::rnd::random_u8_with_range(&randomness, 1, 100);
        // Use a rotated copy so the card index does not share bytes with rarity.
        let mut card_seed = randomness;
        card_seed.rotate_left(11);
        let card = vrf::rnd::random_u8_with_range(&card_seed, 0, 7);
        let rarity = match rarity_roll {
            1..=60 => 0u8,  // Common
            61..=85 => 1u8, // Rare
            86..=97 => 2u8, // Epic
            _ => 3u8,       // Legendary
        };

        let idx = card as usize;
        profile.card_counts[idx] = profile.card_counts[idx].saturating_add(1);
        profile.last_card = card;
        profile.last_rarity = rarity;
        profile.packs_opened = profile.packs_opened.saturating_add(1);
        if rarity == 3 {
            profile.legendary_count = profile.legendary_count.saturating_add(1);
        }
        profile.pending_pack = false;

        msg!(
            "pack opened: seed={} card={} rarity={}",
            client_seed,
            card,
            rarity
        );
        emit!(PackOpened {
            player: profile.owner,
            card,
            rarity,
            packs_opened: profile.packs_opened,
            client_seed,
        });
        Ok(())
    }

    /// Opens one UP or DOWN prediction on the ER.
    /// The payer spends from the user's token account as either the user signer
    /// or an approved session delegate, records the current oracle price, and
    /// sets the earliest settlement time.
    #[session_auth_or(
        ctx.accounts.user.key() == ctx.accounts.payer.key(),
        SessionError::InvalidToken
    )]
    pub fn place_bet(ctx: Context<PlaceBet>, direction: Direction, stake: u64) -> Result<()> {
        require!(
            stake >= ctx.accounts.pool.min_stake,
            ErrorCode::StakeTooSmall
        );
        require!(!ctx.accounts.bet.is_open, ErrorCode::BetAlreadyOpen);
        require_keys_eq!(
            ctx.accounts.price_update.key(),
            ctx.accounts.pool.price_feed,
            ErrorCode::InvalidPriceFeed
        );

        if ctx.accounts.payer.key() != ctx.accounts.user.key() {
            require_token_delegate(
                &ctx.accounts.user_token_account,
                ctx.accounts.payer.key(),
                stake,
            )?;
        }

        let open_price = read_price(&ctx.accounts.price_update, &ctx.accounts.pool.price_feed_id)?;
        let now = Clock::get()?.unix_timestamp;
        let required_payout = checked_payout(stake, ctx.accounts.pool.payout_bps)?;
        // Solvency is checked against the balance *after* the stake lands, since
        // the stake is transferred into the pool below and backs the payout.
        let available_after_stake = ctx
            .accounts
            .pool_token_account
            .amount
            .checked_add(stake)
            .ok_or(ErrorCode::MathOverflow)?;
        require!(
            available_after_stake >= required_payout,
            ErrorCode::InsufficientLiquidity
        );

        signer_transfer(
            ctx.accounts.user_token_account.to_account_info(),
            ctx.accounts.pool_token_account.to_account_info(),
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.token_program.to_account_info(),
            stake,
        )?;

        let bet = &mut ctx.accounts.bet;
        bet.open_price = open_price;
        bet.expiry_ts = now
            .checked_add(ctx.accounts.pool.bet_duration_seconds)
            .ok_or(ErrorCode::MathOverflow)?;
        bet.direction = direction;
        bet.stake = stake;
        bet.is_open = true;

        Ok(())
    }

    /// Settles an expired bet using the latest oracle price.
    /// Winners receive the configured basis-point payout, ties refund the stake,
    /// and losses pay nothing. The Bet account is cleared afterward.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        require!(ctx.accounts.bet.is_open, ErrorCode::BetNotOpen);
        require_keys_eq!(
            ctx.accounts.price_update.key(),
            ctx.accounts.pool.price_feed,
            ErrorCode::InvalidPriceFeed
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now >= ctx.accounts.bet.expiry_ts, ErrorCode::BetNotExpired);

        let settle_price =
            read_price(&ctx.accounts.price_update, &ctx.accounts.pool.price_feed_id)?;
        let win_payout = checked_payout(ctx.accounts.bet.stake, ctx.accounts.pool.payout_bps)?;
        let is_tie = settle_price == ctx.accounts.bet.open_price;
        let is_win = !is_tie
            && ctx.accounts.bet.direction == outcome(settle_price, ctx.accounts.bet.open_price)?;
        let payout = if is_tie {
            ctx.accounts.bet.stake
        } else if is_win {
            win_payout
        } else {
            0
        };

        if payout > 0 {
            pool_signed_transfer(
                ctx.accounts.pool_token_account.to_account_info(),
                ctx.accounts.user_token_account.to_account_info(),
                ctx.accounts.pool.to_account_info(),
                ctx.accounts.token_program.to_account_info(),
                payout,
                ctx.accounts.pool.mint,
                ctx.accounts.pool.bump,
            )?;
        }

        let profile = &mut ctx.accounts.player_profile;
        require_keys_eq!(
            profile.owner,
            ctx.accounts.user.key(),
            ErrorCode::ProfileOwnerMismatch
        );
        if is_tie {
            profile.ties = profile.ties.saturating_add(1);
        } else if is_win {
            profile.streak = profile.streak.saturating_add(1);
            profile.best_streak = profile.best_streak.max(profile.streak);
            profile.wins = profile.wins.saturating_add(1);
        } else {
            profile.streak = 0;
            profile.losses = profile.losses.saturating_add(1);
        }
        emit!(BetSettled {
            player: profile.owner,
            won: is_win,
            tie: is_tie,
            payout,
            streak: profile.streak,
        });

        let bet = &mut ctx.accounts.bet;
        bet.is_open = false;
        bet.stake = 0;
        bet.open_price = 0;
        bet.expiry_ts = 0;

        Ok(())
    }
}

/// Accounts for pool creation and one-time liquidity delegation.
/// The Pool PDA owns the pool token account and its EATA is delegated to the ER.
#[derive(Accounts)]
#[instruction(
    price_feed: Pubkey,
    price_feed_id: [u8; 32],
    seed_amount: u64,
    bet_duration_seconds: i64,
    min_stake: u64,
    payout_bps: u64
)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    pub mint: Account<'info, Mint>,
    #[account(
        init,
        payer = admin,
        space = 8 + Pool::LEN,
        seeds = [POOL_SEED, mint.key().as_ref()],
        bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        init_if_needed,
        payer = admin,
        associated_token::mint = mint,
        associated_token::authority = pool
    )]
    pub pool_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = admin_token_account.owner == admin.key() @ ErrorCode::InvalidTokenOwner,
        constraint = admin_token_account.mint == mint.key() @ ErrorCode::MintMismatch
    )]
    pub admin_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = pool_ephemeral_ata.key() == ephemeral_ata_pda(&pool.key(), &mint.key()) @ ErrorCode::InvalidEphemeralAta
    )]
    /// CHECK: created and delegated by the Ephemeral SPL Token program.
    pub pool_ephemeral_ata: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = vault.key() == vault_pda(&mint.key()) @ ErrorCode::InvalidVault
    )]
    /// CHECK: created by the Ephemeral SPL Token program.
    pub vault: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = vault_ephemeral_ata.key() == ephemeral_ata_pda(&vault.key(), &mint.key()) @ ErrorCode::InvalidEphemeralAta
    )]
    /// CHECK: created and delegated by the Ephemeral SPL Token program.
    pub vault_ephemeral_ata: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = vault_token_account.key() == associated_token_pda(&vault.key(), &mint.key()) @ ErrorCode::InvalidVaultAta
    )]
    /// CHECK: token account created idempotently for the e-token vault.
    pub vault_token_account: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = pool_eata_buffer.key() == eata_buffer_address(&pool_ephemeral_ata.key()) @ ErrorCode::InvalidDelegationPda
    )]
    /// CHECK: delegation buffer for the pool EATA.
    pub pool_eata_buffer: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = pool_eata_record.key() == record_pda(&pool_ephemeral_ata.key()) @ ErrorCode::InvalidDelegationPda
    )]
    /// CHECK: delegation record for the pool EATA.
    pub pool_eata_record: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = pool_eata_metadata.key() == metadata_pda(&pool_ephemeral_ata.key()) @ ErrorCode::InvalidDelegationPda
    )]
    /// CHECK: delegation metadata for the pool EATA.
    pub pool_eata_metadata: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = vault_eata_buffer.key() == eata_buffer_address(&vault_ephemeral_ata.key()) @ ErrorCode::InvalidDelegationPda
    )]
    /// CHECK: delegation buffer for the vault EATA.
    pub vault_eata_buffer: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = vault_eata_record.key() == record_pda(&vault_ephemeral_ata.key()) @ ErrorCode::InvalidDelegationPda
    )]
    /// CHECK: delegation record for the vault EATA.
    pub vault_eata_record: UncheckedAccount<'info>,
    #[account(
        mut,
        constraint = vault_eata_metadata.key() == metadata_pda(&vault_ephemeral_ata.key()) @ ErrorCode::InvalidDelegationPda
    )]
    /// CHECK: delegation metadata for the vault EATA.
    pub vault_eata_metadata: UncheckedAccount<'info>,
    #[account(address = EPHEMERAL_SPL_TOKEN_PROGRAM_ID)]
    /// CHECK: fixed Ephemeral SPL Token program id.
    pub ephemeral_token_program: UncheckedAccount<'info>,
    #[account(address = DELEGATION_PROGRAM_ID)]
    /// CHECK: fixed Delegation program id.
    pub delegation_program: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct InitializeBet<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: user authority for the bet PDA.
    pub user: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = payer,
        space = 8 + Bet::LEN,
        seeds = [BET_SEED, user.key().as_ref()],
        bump
    )]
    pub bet: Account<'info, Bet>,
    pub system_program: Program<'info, System>,
}

/// Accounts for delegating a Bet PDA to the ER.
#[delegate]
#[derive(Accounts)]
pub struct DelegateBet<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub user: Signer<'info>,
    #[account(mut, del, seeds = [BET_SEED, user.key().as_ref()], bump)]
    /// CHECK: deserialized by delegated instructions after delegation.
    pub bet: UncheckedAccount<'info>,
}

/// Accounts for returning a delegated Bet PDA to the base layer.
#[commit]
#[derive(Accounts)]
pub struct UndelegateBet<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub user: Signer<'info>,
    #[account(mut, seeds = [BET_SEED, user.key().as_ref()], bump)]
    pub bet: Account<'info, Bet>,
}

/// Accounts for opening a prediction on the ER.
/// A session payer must be approved as delegate for the user's token account.
#[derive(Accounts, Session)]
pub struct PlaceBet<'info> {
    pub payer: Signer<'info>,
    /// CHECK: user authority for the bet and session token.
    pub user: UncheckedAccount<'info>,
    pub mint: Account<'info, Mint>,
    #[account(seeds = [POOL_SEED, mint.key().as_ref()], bump = pool.bump)]
    pub pool: Account<'info, Pool>,
    #[account(mut, seeds = [BET_SEED, user.key().as_ref()], bump)]
    pub bet: Account<'info, Bet>,
    #[account(
        mut,
        constraint = user_token_account.owner == user.key() @ ErrorCode::InvalidTokenOwner,
        constraint = user_token_account.mint == pool.mint @ ErrorCode::MintMismatch
    )]
    pub user_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = pool_token_account.key() == associated_token_pda(&pool.key(), &pool.mint) @ ErrorCode::InvalidTokenOwner,
        constraint = pool_token_account.owner == pool.key() @ ErrorCode::InvalidTokenOwner,
        constraint = pool_token_account.mint == pool.mint @ ErrorCode::MintMismatch
    )]
    pub pool_token_account: Account<'info, TokenAccount>,
    /// CHECK: external ephemeral-oracle PriceUpdateV2 account; key checked against Pool.price_feed.
    pub price_update: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    #[session(signer = payer, authority = user.key())]
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: user authority for the bet.
    pub user: UncheckedAccount<'info>,
    pub mint: Account<'info, Mint>,
    #[account(seeds = [POOL_SEED, mint.key().as_ref()], bump = pool.bump)]
    pub pool: Account<'info, Pool>,
    #[account(mut, seeds = [BET_SEED, user.key().as_ref()], bump)]
    pub bet: Account<'info, Bet>,
    #[account(
        mut,
        seeds = [PLAYER_SEED, user.key().as_ref()],
        bump = player_profile.bump,
        constraint = player_profile.owner == user.key() @ ErrorCode::ProfileOwnerMismatch
    )]
    pub player_profile: Account<'info, PlayerProfile>,
    #[account(
        mut,
        constraint = user_token_account.owner == user.key() @ ErrorCode::InvalidTokenOwner,
        constraint = user_token_account.mint == pool.mint @ ErrorCode::MintMismatch
    )]
    pub user_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        constraint = pool_token_account.key() == associated_token_pda(&pool.key(), &pool.mint) @ ErrorCode::InvalidTokenOwner,
        constraint = pool_token_account.owner == pool.key() @ ErrorCode::InvalidTokenOwner,
        constraint = pool_token_account.mint == pool.mint @ ErrorCode::MintMismatch
    )]
    pub pool_token_account: Account<'info, TokenAccount>,
    /// CHECK: external ephemeral-oracle PriceUpdateV2 account; key checked against Pool.price_feed.
    pub price_update: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct InitializePlayer<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: user authority for the player profile PDA.
    pub user: UncheckedAccount<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + PlayerProfile::LEN,
        seeds = [PLAYER_SEED, user.key().as_ref()],
        bump
    )]
    pub player_profile: Account<'info, PlayerProfile>,
    pub system_program: Program<'info, System>,
}

/// Accounts for delegating a PlayerProfile PDA to the ER.
#[delegate]
#[derive(Accounts)]
pub struct DelegatePlayer<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub user: Signer<'info>,
    #[account(mut, del, seeds = [PLAYER_SEED, user.key().as_ref()], bump)]
    /// CHECK: deserialized by delegated instructions after delegation.
    pub player_profile: UncheckedAccount<'info>,
}

/// Accounts for returning a delegated PlayerProfile to the base layer.
#[commit]
#[derive(Accounts)]
pub struct UndelegatePlayer<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub user: Signer<'info>,
    #[account(mut, seeds = [PLAYER_SEED, user.key().as_ref()], bump)]
    pub player_profile: Account<'info, PlayerProfile>,
}

/// Accounts for requesting VRF randomness on the ER to open a Candle Pack.
#[vrf]
#[derive(Accounts)]
pub struct RequestPack<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [PLAYER_SEED, payer.key().as_ref()],
        bump = player_profile.bump
    )]
    pub player_profile: Account<'info, PlayerProfile>,
    /// CHECK: validated by the ephemeral VRF program when it processes the request
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

/// Accounts for the VRF callback that resolves a Candle Pack.
#[vrf_callback]
#[derive(Accounts)]
pub struct CallbackPackCtx<'info> {
    #[account(mut)]
    pub player_profile: Account<'info, PlayerProfile>,
}
