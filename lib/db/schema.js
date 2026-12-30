/** Tables prefixed with rmm_ so this app can share a Neon DB with RateMyVideo & other products safely. */
export const schemaSql = `
create table if not exists rmm_users (
  id text primary key,
  privy_user_id text unique not null,
  wallet text default '',
  email text default '',
  created_at timestamptz default now()
);

create table if not exists rmm_videos (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  storage_key text not null,
  blob_url text default '',
  title text not null,
  description text default '',
  created_at timestamptz default now()
);

create index if not exists rmm_videos_user_id_idx on rmm_videos(user_id);

create table if not exists rmm_review_requests (
  id text primary key,
  video_id text not null references rmm_videos(id) on delete cascade,
  user_id text not null references rmm_users(id) on delete cascade,
  goals text default '',
  reviewer_target int not null default 10,
  status text default 'open',
  created_at timestamptz default now()
);

create index if not exists rmm_review_requests_status_idx on rmm_review_requests(status);
create index if not exists rmm_review_requests_user_id_idx on rmm_review_requests(user_id);

create table if not exists rmm_reviews (
  id text primary key,
  request_id text not null references rmm_review_requests(id) on delete cascade,
  reviewer_user_id text not null references rmm_users(id) on delete cascade,
  body text not null,
  created_at timestamptz default now(),
  unique(request_id, reviewer_user_id)
);

create index if not exists rmm_reviews_request_id_idx on rmm_reviews(request_id);

create table if not exists rmm_content_reports (
  id text primary key,
  reporter_privy_user_id text default '',
  target_type text not null,
  target_id text not null,
  reason text not null,
  notes text default '',
  status text default 'open',
  created_at timestamptz default now()
);
create index if not exists rmm_content_reports_status_idx on rmm_content_reports(status);

-- Structured feedback + A/B + reputation (additive migrations for existing DBs)
alter table rmm_review_requests add column if not exists template_slug text default 'general';
alter table rmm_review_requests add column if not exists review_mode text default 'full';
alter table rmm_review_requests add column if not exists hook_seconds int not null default 10;
alter table rmm_review_requests add column if not exists ab_campaign_id text default '';
alter table rmm_review_requests add column if not exists ab_label text default '';

alter table rmm_reviews add column if not exists scores jsonb default '{}'::jsonb;
alter table rmm_reviews add column if not exists keep_watching text default '';
alter table rmm_reviews add column if not exists timestamps jsonb default '[]'::jsonb;

create table if not exists rmm_review_templates (
  slug text primary key,
  name text not null,
  category text not null,
  weights jsonb not null default '{}'::jsonb,
  dropoff_prompt text default '',
  created_at timestamptz default now()
);

create table if not exists rmm_ab_campaigns (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  title text not null,
  created_at timestamptz default now()
);
create index if not exists rmm_ab_campaigns_user_idx on rmm_ab_campaigns(user_id);

create table if not exists rmm_ab_variants (
  id text primary key,
  campaign_id text not null references rmm_ab_campaigns(id) on delete cascade,
  video_id text not null references rmm_videos(id) on delete cascade,
  label text not null,
  review_request_id text default '',
  created_at timestamptz default now()
);
create index if not exists rmm_ab_variants_campaign_idx on rmm_ab_variants(campaign_id);

create table if not exists rmm_reviewer_profiles (
  user_id text primary key references rmm_users(id) on delete cascade,
  specialties text default '',
  credibility_score numeric default 0,
  reviews_completed int default 0,
  updated_at timestamptz default now()
);

insert into rmm_review_templates (slug, name, category, weights, dropoff_prompt) values
('general', 'General single / demo', 'pop',
 '{"hook":1,"mix":1,"melody":1,"vibe":1,"replay":1}',
 'Would you keep listening past the intro?'),
('hiphop_trap', 'Hip-Hop / Trap / Beat', 'hiphop',
 '{"hook":2,"mix":2,"melody":1,"vibe":1,"replay":2}',
 'Does the beat & flow hook you right away?'),
('pop_radio', 'Pop / Radio Single', 'pop',
 '{"hook":2,"mix":1,"melody":2,"vibe":1,"replay":2}',
 'Hook & chorus check: would you add this to your playlist?'),
('indie_rock', 'Indie / Rock / Acoustic', 'indie',
 '{"hook":1,"mix":1,"melody":2,"vibe":2,"replay":1}',
 'Do the vocals and arrangement hold your attention?'),
('electronic_edm', 'Electronic / House / EDM', 'electronic',
 '{"hook":1,"mix":2,"melody":1,"vibe":2,"replay":2}',
 'Does the build-up and drop deliver?')
on conflict (slug) do nothing;

-- Platform extensions: discovery, iterations, proofs, settlement, summary cache
alter table rmm_videos add column if not exists is_public boolean default false;
alter table rmm_videos add column if not exists parent_video_id text default '';
alter table rmm_videos add column if not exists panorama_video_id text default '';

alter table rmm_reviews add column if not exists protocol_comment_id text default '';
alter table rmm_reviews add column if not exists protocol_cid text default '';
alter table rmm_reviews add column if not exists commitment_status text default '';
alter table rmm_reviews add column if not exists solana_commit_tx text default '';
alter table rmm_reviews add column if not exists solana_record_pubkey text default '';
alter table rmm_reviews add column if not exists attestation_tx text default '';

alter table rmm_review_requests add column if not exists audience_json jsonb default '{}'::jsonb;

alter table rmm_reviewer_profiles add column if not exists bio text default '';
alter table rmm_reviewer_profiles add column if not exists verified_expert boolean default false;

create table if not exists rmm_review_summaries (
  request_id text primary key references rmm_review_requests(id) on delete cascade,
  review_count int not null default 0,
  summary_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists rmm_tt_tests (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  title text not null,
  goals text default '',
  reviewer_target int not null default 10,
  status text default 'open',
  created_at timestamptz default now()
);
create index if not exists rmm_tt_tests_user_idx on rmm_tt_tests(user_id);

create table if not exists rmm_tt_variants (
  id text primary key,
  test_id text not null references rmm_tt_tests(id) on delete cascade,
  label text not null,
  thumbnail_url text not null,
  headline text not null,
  created_at timestamptz default now()
);
create index if not exists rmm_tt_variants_test_idx on rmm_tt_variants(test_id);

create table if not exists rmm_tt_responses (
  id text primary key,
  test_id text not null references rmm_tt_tests(id) on delete cascade,
  reviewer_user_id text not null references rmm_users(id) on delete cascade,
  picked_variant_id text not null references rmm_tt_variants(id) on delete cascade,
  body text not null,
  created_at timestamptz default now(),
  unique(test_id, reviewer_user_id)
);
create index if not exists rmm_tt_responses_test_idx on rmm_tt_responses(test_id);

create table if not exists rmm_bounties (
  id text primary key,
  review_request_id text not null references rmm_review_requests(id) on delete cascade,
  creator_user_id text not null references rmm_users(id) on delete cascade,
  amount_cents int not null default 0,
  min_top_percentile int not null default 10,
  status text default 'listed',
  asset text not null default 'USDC',
  chain_family text not null default 'solana',
  network text not null default 'devnet',
  chain_id int,
  token_address text not null default '',
  terms_note text not null default '',
  created_at timestamptz default now()
);
create index if not exists rmm_bounties_req_creator_idx on rmm_bounties(review_request_id, creator_user_id);
alter table rmm_bounties add column if not exists asset text not null default 'USDC';
alter table rmm_bounties add column if not exists chain_family text not null default 'solana';
alter table rmm_bounties add column if not exists network text not null default 'devnet';
alter table rmm_bounties add column if not exists chain_id int;
alter table rmm_bounties add column if not exists token_address text not null default '';
alter table rmm_bounties add column if not exists terms_note text not null default '';
alter table rmm_bounties add column if not exists platform_fee_bps int not null default 350;
alter table rmm_bounties add column if not exists split_mode text not null default 'equal';

create table if not exists rmm_auction_bids (
  id text primary key,
  review_request_id text not null references rmm_review_requests(id) on delete cascade,
  bidder_user_id text not null references rmm_users(id) on delete cascade,
  bid_cents int not null default 0,
  note text default '',
  created_at timestamptz default now()
);
create index if not exists rmm_auction_bids_req_idx on rmm_auction_bids(review_request_id);

create table if not exists rmm_subscription_plans (
  id text primary key,
  creator_user_id text not null references rmm_users(id) on delete cascade,
  name text not null,
  monthly_cents int not null default 0,
  reviews_quota int not null default 10,
  active boolean default true,
  created_at timestamptz default now()
);

create table if not exists rmm_stakes (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  context_type text not null,
  context_id text not null,
  amount_label text not null,
  status text default 'recorded',
  created_at timestamptz default now()
);
create index if not exists rmm_stakes_user_idx on rmm_stakes(user_id);

create table if not exists rmm_feedback_nfts (
  id text primary key,
  review_id text not null references rmm_reviews(id) on delete cascade,
  mint_status text default 'off_chain_stub',
  metadata_uri text default '',
  mint_address text default '',
  mint_tx text default '',
  created_at timestamptz default now(),
  unique(review_id)
);
alter table rmm_feedback_nfts add column if not exists mint_address text default '';
alter table rmm_feedback_nfts add column if not exists mint_tx text default '';

create table if not exists rmm_prediction_markets (
  id text primary key,
  review_request_id text not null references rmm_review_requests(id) on delete cascade,
  question text not null,
  yes_pool int not null default 0,
  no_pool int not null default 0,
  created_at timestamptz default now()
);

create table if not exists rmm_prediction_trades (
  id text primary key,
  market_id text not null references rmm_prediction_markets(id) on delete cascade,
  user_id text not null references rmm_users(id) on delete cascade,
  side text not null,
  units int not null default 1,
  created_at timestamptz default now()
);

create table if not exists rmm_feedback_proofs (
  review_id text primary key references rmm_reviews(id) on delete cascade,
  content_hash text not null,
  attestation jsonb default '{}'::jsonb,
  onchain_tx text default '',
  commitment_status text default '',
  created_at timestamptz default now()
);
alter table rmm_feedback_proofs add column if not exists onchain_tx text default '';
alter table rmm_feedback_proofs add column if not exists commitment_status text default '';

create table if not exists rmm_live_sessions (
  id text primary key,
  review_request_id text not null references rmm_review_requests(id) on delete cascade,
  host_user_id text not null references rmm_users(id) on delete cascade,
  status text default 'open',
  created_at timestamptz default now()
);
create index if not exists rmm_live_sessions_req_idx on rmm_live_sessions(review_request_id);

create table if not exists rmm_live_messages (
  id text primary key,
  session_id text not null references rmm_live_sessions(id) on delete cascade,
  user_id text not null references rmm_users(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);
create index if not exists rmm_live_messages_session_idx on rmm_live_messages(session_id);

create table if not exists rmm_chat_threads (
  id text primary key,
  user_a text not null references rmm_users(id) on delete cascade,
  user_b text not null references rmm_users(id) on delete cascade,
  review_request_id text default '',
  created_at timestamptz default now()
);
create index if not exists rmm_chat_threads_user_a_idx on rmm_chat_threads(user_a);
create index if not exists rmm_chat_threads_user_b_idx on rmm_chat_threads(user_b);

create table if not exists rmm_chat_messages (
  id text primary key,
  thread_id text not null references rmm_chat_threads(id) on delete cascade,
  from_user_id text not null references rmm_users(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);
drop index if exists rmm_chat_messages_thread_idx;

create table if not exists rmm_group_rooms (
  id text primary key,
  slug text unique not null,
  title text not null,
  review_request_id text default '',
  created_by text not null references rmm_users(id) on delete cascade,
  member_ids jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists rmm_agent_webhooks (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  url text not null,
  events text default 'review.completed',
  created_at timestamptz default now()
);
create index if not exists rmm_agent_webhooks_user_idx on rmm_agent_webhooks(user_id);

create table if not exists rmm_video_iterations (
  id text primary key,
  owner_user_id text not null references rmm_users(id) on delete cascade,
  video_id text not null references rmm_videos(id) on delete cascade,
  notes text default '',
  readiness_snapshot numeric,
  created_at timestamptz default now()
);
create index if not exists rmm_video_iterations_owner_idx on rmm_video_iterations(owner_user_id);

-- Solana + payout + KYC settlement layer
create table if not exists rmm_kyc_verifications (
  user_id text primary key references rmm_users(id) on delete cascade,
  provider text not null default 'mock',
  status text not null default 'not_started',
  external_ref text default '',
  details jsonb default '{}'::jsonb,
  updated_at timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists rmm_payout_accounts (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  rail text not null,
  handle text not null,
  is_default boolean default false,
  status text not null default 'active',
  created_at timestamptz default now()
);
create index if not exists rmm_payout_accounts_user_idx on rmm_payout_accounts(user_id);

create table if not exists rmm_wallet_ledger (
  id text primary key,
  user_id text not null references rmm_users(id) on delete cascade,
  ref_type text not null,
  ref_id text not null,
  amount_cents int not null,
  direction text not null,
  status text not null default 'posted',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists rmm_wallet_ledger_user_idx on rmm_wallet_ledger(user_id);

create table if not exists rmm_escrow_intents (
  id text primary key,
  bounty_id text not null references rmm_bounties(id) on delete cascade,
  creator_user_id text not null references rmm_users(id) on delete cascade,
  rail text not null default 'solana_privy',
  amount_cents int not null,
  status text not null default 'funded',
  chain text not null default 'solana',
  tx_ref text default '',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists rmm_escrow_intents_bounty_idx on rmm_escrow_intents(bounty_id);
create unique index if not exists rmm_escrow_intents_tx_ref_unique_idx
  on rmm_escrow_intents(tx_ref) where tx_ref is not null and tx_ref <> '';

create table if not exists rmm_payout_batches (
  id text primary key,
  bounty_id text not null references rmm_bounties(id) on delete cascade,
  escrow_intent_id text not null references rmm_escrow_intents(id) on delete cascade,
  creator_user_id text not null references rmm_users(id) on delete cascade,
  total_cents int not null default 0,
  platform_fee_cents int not null default 0,
  winner_count int not null default 0,
  status text not null default 'created',
  chain text not null default 'solana',
  created_at timestamptz default now()
);
create unique index if not exists rmm_payout_batches_bounty_unique_idx on rmm_payout_batches(bounty_id);
alter table rmm_payout_batches add column if not exists platform_fee_cents int not null default 0;

create table if not exists rmm_payout_items (
  id text primary key,
  batch_id text not null references rmm_payout_batches(id) on delete cascade,
  review_id text not null references rmm_reviews(id) on delete cascade,
  reviewer_user_id text not null references rmm_users(id) on delete cascade,
  payout_account_id text references rmm_payout_accounts(id) on delete set null,
  payout_rail text not null default 'solana_privy',
  amount_cents int not null,
  status text not null default 'queued',
  external_ref text default '',
  created_at timestamptz default now()
);
create index if not exists rmm_payout_items_batch_idx on rmm_payout_items(batch_id);

create table if not exists rmm_payout_destinations (
  user_id text primary key references rmm_users(id) on delete cascade,
  destination_type text not null default 'splitter',
  address text not null,
  chain_family text not null default 'evm',
  network text not null default '',
  chain_id int default 84532,
  token_address text not null default '',
  collaborators jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now(),
  created_at timestamptz default now()
);
alter table rmm_payout_destinations add column if not exists chain_family text not null default 'evm';
alter table rmm_payout_destinations add column if not exists network text not null default '';
alter table rmm_payout_destinations alter column chain_id drop not null;
alter table rmm_reviews add column if not exists creator_rank int;

-- Public/private video links + one-time access codes + DM video invites
alter table rmm_videos add column if not exists visibility text not null default 'private';
alter table rmm_videos add column if not exists require_access_code boolean not null default false;

create table if not exists rmm_video_access_codes (
  id text primary key,
  video_id text not null references rmm_videos(id) on delete cascade,
  creator_user_id text not null references rmm_users(id) on delete cascade,
  code_hash text not null unique,
  code_prefix text not null default '',
  label text not null default '',
  recipient_user_id text default '',
  redeemed_at timestamptz,
  redeemed_by_user_id text default '',
  expires_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists rmm_video_access_codes_video_idx on rmm_video_access_codes(video_id);
create index if not exists rmm_video_access_codes_creator_idx on rmm_video_access_codes(creator_user_id);
alter table rmm_video_access_codes add column if not exists revoked_at timestamptz;

create table if not exists rmm_video_access_grants (
  id text primary key,
  video_id text not null references rmm_videos(id) on delete cascade,
  user_id text not null references rmm_users(id) on delete cascade,
  code_id text references rmm_video_access_codes(id) on delete set null,
  granted_at timestamptz default now(),
  unique(video_id, user_id)
);
create index if not exists rmm_video_access_grants_video_user_idx on rmm_video_access_grants(video_id, user_id);

alter table rmm_chat_threads add column if not exists updated_at timestamptz default now();
alter table rmm_chat_messages add column if not exists invite_video_id text default '';
alter table rmm_chat_messages add column if not exists invite_code text default '';

-- Direct on-chain USDC tips (Solana SPL USDC & Ethereum/Base ERC20 USDC)
create table if not exists rmm_tips (
  id text primary key,
  from_user_id text default '',
  to_user_id text not null references rmm_users(id) on delete cascade,
  video_id text default '',
  review_id text default '',
  amount_cents int not null,
  asset text not null default 'USDC',
  chain_family text not null default 'solana',
  network text not null default '',
  chain_id int,
  from_wallet text default '',
  to_wallet text not null,
  tx_ref text not null unique,
  note text default '',
  created_at timestamptz default now()
);
create index if not exists rmm_tips_video_idx on rmm_tips(video_id);
create index if not exists rmm_tips_review_idx on rmm_tips(review_id);
create index if not exists rmm_tips_to_user_idx on rmm_tips(to_user_id);

-- Community upvotes on RateMyMusic comment pool entries
create table if not exists rmm_review_votes (
  id text primary key,
  review_id text not null references rmm_reviews(id) on delete cascade,
  user_id text not null references rmm_users(id) on delete cascade,
  created_at timestamptz default now(),
  unique(review_id, user_id)
);
create index if not exists rmm_review_votes_review_idx on rmm_review_votes(review_id);
create index if not exists rmm_review_votes_user_review_idx on rmm_review_votes(user_id, review_id);

-- Immutable spent on-chain tx reference ledger (survives video/request/bounty deletes)
create table if not exists rmm_spent_tx_refs (
  tx_ref text primary key,
  kind text not null,
  ref_id text default '',
  created_at timestamptz default now()
);

-- Prevent stacking multiple active bounties on the same review request (safe if legacy duplicates exist)
do $$
begin
  create unique index if not exists rmm_bounties_active_req_idx
    on rmm_bounties(review_request_id)
    where status in ('listed', 'funded', 'settling', 'settlement_partial');
exception
  when unique_violation then null;
end $$;

-- Missing performance & lookup indexes
create index if not exists rmm_review_requests_video_id_idx on rmm_review_requests(video_id);
create index if not exists rmm_reviews_reviewer_user_id_idx on rmm_reviews(reviewer_user_id);
create index if not exists rmm_wallet_ledger_ref_idx on rmm_wallet_ledger(ref_type, ref_id);
create index if not exists rmm_chat_messages_thread_created_idx on rmm_chat_messages(thread_id, created_at desc);
create index if not exists rmm_videos_public_vis_created_idx on rmm_videos(is_public, visibility, created_at desc);
create index if not exists rmm_payout_items_review_idx on rmm_payout_items(review_id);
create index if not exists rmm_payout_items_reviewer_idx on rmm_payout_items(reviewer_user_id);
create index if not exists rmm_tt_responses_variant_idx on rmm_tt_responses(picked_variant_id);

-- Prevent duplicate DM / chat threads between the same user pair and request context (safe if legacy duplicates exist)
do $$
begin
  create unique index if not exists rmm_chat_threads_pair_req_unique_idx
    on rmm_chat_threads(least(user_a, user_b), greatest(user_a, user_b), coalesce(review_request_id, ''));
exception
  when unique_violation then null;
end $$;

-- Public display name (synced from Comment Protocol for commenters, or custom Artist Name on /profile)
alter table rmm_users add column if not exists display_name text not null default '';
-- Negative-cache timestamp so Comment Protocol handle sync never re-fires on repeat reads
alter table rmm_users add column if not exists handle_sync_checked_at timestamptz;

-- Media offload URLs (Cloudflare R2 compressed AAC/Opus stream + static thumbnail)
alter table rmm_videos add column if not exists stream_url text not null default '';
alter table rmm_videos add column if not exists thumbnail_url text not null default '';

-- Backfill any legacy null visibility / access-code flags so index-friendly predicates need no coalesce()
update rmm_videos
  set visibility = case when is_public = true then 'public' else 'private' end
  where visibility is null;
update rmm_videos
  set require_access_code = false
  where require_access_code is null;

-- Stale-settling recovery timestamp & settlement fencing columns for multi-winner Solana bounty settlements
alter table rmm_bounties add column if not exists settling_started_at timestamptz;
alter table rmm_bounties add column if not exists settlement_attempt_id text default '';
alter table rmm_payout_batches add column if not exists updated_at timestamptz default now();
alter table rmm_payout_items add column if not exists pending_tx_sig text default '';
alter table rmm_payout_items add column if not exists attempt_count int not null default 0;

-- Scaling audit indexes (feeds, leaderboards, Helius webhook matching, EVM case-insensitive tx replay)
create index if not exists rmm_reviews_created_at_desc_idx on rmm_reviews(created_at desc);
create index if not exists rmm_reviews_reviewer_req_idx on rmm_reviews(reviewer_user_id, request_id);
create index if not exists rmm_review_requests_status_created_idx on rmm_review_requests(status, created_at desc);
create index if not exists rmm_bounties_req_created_desc_idx on rmm_bounties(review_request_id, created_at desc);
create index if not exists rmm_bounties_status_creator_created_idx on rmm_bounties(status, creator_user_id, created_at desc);
create index if not exists rmm_users_created_at_desc_idx on rmm_users(created_at desc);
create index if not exists rmm_tt_tests_status_created_idx on rmm_tt_tests(status, created_at desc);
create index if not exists rmm_subscription_plans_creator_idx on rmm_subscription_plans(creator_user_id);
create index if not exists rmm_prediction_markets_req_idx on rmm_prediction_markets(review_request_id);
create index if not exists rmm_prediction_trades_market_idx on rmm_prediction_trades(market_id);

do $$
begin
  if exists (
    select 1 from pg_indexes
    where schemaname = current_schema()
      and indexname = 'rmm_reviewer_profiles_rank_idx'
      and indexdef not ilike '%nulls last%'
  ) then
    drop index rmm_reviewer_profiles_rank_idx;
  end if;
  create index if not exists rmm_reviewer_profiles_rank_idx
    on rmm_reviewer_profiles(reviews_completed desc, credibility_score desc nulls last);
end $$;

create index if not exists rmm_users_wallet_idx on rmm_users(wallet) where wallet <> '';
create index if not exists rmm_payout_accounts_handle_idx on rmm_payout_accounts(handle) where status = 'active';
create index if not exists rmm_payout_destinations_address_idx on rmm_payout_destinations(address);

-- Normalize legacy mixed-case EVM 0x... tx_refs to lowercase before enforcing case-insensitive uniqueness
update rmm_spent_tx_refs set tx_ref = lower(tx_ref)
  where tx_ref like '0x%' and tx_ref <> lower(tx_ref)
    and not exists (select 1 from rmm_spent_tx_refs s2 where s2.tx_ref = lower(rmm_spent_tx_refs.tx_ref));
update rmm_escrow_intents set tx_ref = lower(tx_ref)
  where tx_ref like '0x%' and tx_ref <> lower(tx_ref)
    and not exists (select 1 from rmm_escrow_intents e2 where e2.tx_ref = lower(rmm_escrow_intents.tx_ref));
update rmm_tips set tx_ref = lower(tx_ref)
  where tx_ref like '0x%' and tx_ref <> lower(tx_ref)
    and not exists (select 1 from rmm_tips t2 where t2.tx_ref = lower(rmm_tips.tx_ref));

do $$
begin
  if exists (
    select 1 from pg_indexes
    where schemaname = current_schema()
      and indexname = 'rmm_spent_tx_refs_lower_idx'
      and indexdef not ilike 'create unique index%'
  ) then
    drop index rmm_spent_tx_refs_lower_idx;
  end if;
  create unique index if not exists rmm_spent_tx_refs_lower_idx on rmm_spent_tx_refs(lower(tx_ref));
exception
  when unique_violation then null;
end $$;

do $$
begin
  if exists (
    select 1 from pg_indexes
    where schemaname = current_schema()
      and indexname = 'rmm_escrow_intents_lower_tx_ref_idx'
      and indexdef not ilike 'create unique index%'
  ) then
    drop index rmm_escrow_intents_lower_tx_ref_idx;
  end if;
  create unique index if not exists rmm_escrow_intents_lower_tx_ref_idx
    on rmm_escrow_intents(lower(tx_ref)) where tx_ref <> '';
exception
  when unique_violation then null;
end $$;

do $$
begin
  create unique index if not exists rmm_tips_lower_tx_ref_idx
    on rmm_tips(lower(tx_ref)) where tx_ref <> '';
exception
  when unique_violation then null;
end $$;
`;
