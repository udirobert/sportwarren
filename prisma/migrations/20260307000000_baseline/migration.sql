-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "public"."achievements" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "requirement" JSONB NOT NULL,
    "xp_reward" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "squad_id" TEXT,
    "match_id" TEXT,
    "player_id" TEXT,
    "source" TEXT NOT NULL DEFAULT 'app',
    "data" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_agents" (
    "id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "passport_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reputation" INTEGER NOT NULL DEFAULT 100,
    "capabilities" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "owner_id" TEXT,
    "owner_type" TEXT,
    "service_active" BOOLEAN NOT NULL DEFAULT false,
    "service_asset" TEXT DEFAULT 'USDC',
    "service_price" TEXT,
    "service_url" TEXT,
    "wallet_address" TEXT,

    CONSTRAINT "ai_agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_memories" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "history" JSONB NOT NULL DEFAULT '[]',
    "key_insights" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_memories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attestations" (
    "id" TEXT NOT NULL,
    "subject_type" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "signer_agent_id" TEXT,
    "signature" TEXT,
    "network" TEXT NOT NULL DEFAULT 'kite-testnet',
    "tx_hash" TEXT,
    "facilitator" TEXT,
    "amount_usdc" DOUBLE PRECISION,
    "settlement_status" TEXT,
    "settlement_attempts" INTEGER NOT NULL DEFAULT 0,
    "settlement_error" TEXT,
    "settled_at" TIMESTAMP(3),
    "session_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attestations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."coaching_effects" (
    "id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "coach_agent_id" TEXT NOT NULL,
    "attribute" TEXT NOT NULL,
    "modifier" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "attestation_id" TEXT,
    "amount_usdc" DOUBLE PRECISION,
    "starts_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coaching_effects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."form_entries" (
    "id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL,
    "form_value" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."goal_captures" (
    "id" SERIAL NOT NULL,
    "stat_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_at" TIMESTAMP(3),

    CONSTRAINT "goal_captures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."kite_sessions" (
    "id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "task_summary" TEXT NOT NULL,
    "scope" JSONB,
    "asset" TEXT NOT NULL DEFAULT 'USDC',
    "payment_approach" TEXT NOT NULL DEFAULT 'x402_http',
    "max_per_tx" DOUBLE PRECISION NOT NULL,
    "max_total" DOUBLE PRECISION NOT NULL,
    "spent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tx_count" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "approved_by" TEXT,
    "request_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kite_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."match_challenges" (
    "id" TEXT NOT NULL,
    "from_squad_id" TEXT NOT NULL,
    "to_squad_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "proposed_date" TIMESTAMP(3) NOT NULL,
    "pitch_id" TEXT,
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."match_rsvps" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "is_paid" BOOLEAN NOT NULL DEFAULT false,
    "paid_at" TIMESTAMP(3),
    "amount_paid" INTEGER,
    "payment_type" TEXT,
    "position" TEXT,
    "notes" TEXT,
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_rsvps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."match_verifications" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "verifier_id" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL,
    "home_score" INTEGER,
    "away_score" INTEGER,
    "trust_tier" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."matches" (
    "id" TEXT NOT NULL,
    "home_squad_id" TEXT NOT NULL,
    "away_squad_id" TEXT NOT NULL,
    "home_score" INTEGER,
    "away_score" INTEGER,
    "submitted_by" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "match_date" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "weather_verified" BOOLEAN NOT NULL DEFAULT false,
    "location_verified" BOOLEAN NOT NULL DEFAULT false,
    "pitch_id" TEXT,
    "tx_id" TEXT,
    "verification_details" JSONB,
    "agent_insights" JSONB,
    "yellow_fee_session_id" TEXT,
    "yellow_fee_settled_at" TIMESTAMP(3),
    "has_keeper" BOOLEAN NOT NULL DEFAULT true,
    "match_format" TEXT NOT NULL DEFAULT '11v11',
    "players_per_side" INTEGER NOT NULL DEFAULT 11,
    "session_id" TEXT,
    "peer_ratings_closed" BOOLEAN NOT NULL DEFAULT false,
    "peer_ratings_close_at" TIMESTAMP(3),
    "away_formation" TEXT,
    "home_formation" TEXT,
    "share_slug" TEXT,
    "submitted_by_membership_id" TEXT,
    "team_assignments" JSONB,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."moments" (
    "id" TEXT NOT NULL,
    "subject_type" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "detail" TEXT,
    "source_event_id" TEXT,
    "rendered_key" TEXT,
    "rendered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."motm_votes" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "voter_id" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "motm_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "data" JSONB,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."peer_ratings" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "rater_id" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "attribute" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "hype_tags" JSONB,
    "weighted" BOOLEAN NOT NULL DEFAULT false,
    "deviation" INTEGER,
    "scout_xp" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "peer_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."physical_activities" (
    "id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "intensity" TEXT NOT NULL,
    "distance" DOUBLE PRECISION,
    "calories" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "external_id" TEXT,
    "xp_gained" INTEGER NOT NULL DEFAULT 0,
    "sharpness_gain" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "physical_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."pitches" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "controlling_squad_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pitches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."platform_identities" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "platform_user_id" TEXT NOT NULL,
    "chat_id" TEXT,
    "username" TEXT,
    "first_name" TEXT,
    "photo_url" TEXT,
    "locale" TEXT,
    "mini_app_token" TEXT,
    "mini_app_token_expires_at" TIMESTAMP(3),
    "active_squad_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."player_achievements" (
    "id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "achievement_id" TEXT NOT NULL,
    "unlocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."player_attributes" (
    "id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "attribute" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 50,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "xp_to_next" INTEGER NOT NULL DEFAULT 100,
    "max_rating" INTEGER NOT NULL DEFAULT 99,
    "history" INTEGER[],
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."player_match_stats" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "goals" INTEGER NOT NULL DEFAULT 0,
    "assists" INTEGER NOT NULL DEFAULT 0,
    "clean_sheet" BOOLEAN NOT NULL DEFAULT false,
    "rating" DOUBLE PRECISION,
    "minutes_played" INTEGER NOT NULL DEFAULT 90,
    "xp_earned" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hype_tags" JSONB,
    "team_side" TEXT,

    CONSTRAINT "player_match_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."player_perceptions" (
    "id" TEXT NOT NULL,
    "rater_id" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "scenario_id" TEXT NOT NULL,
    "choice" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_perceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."player_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "total_xp" INTEGER NOT NULL DEFAULT 0,
    "season_xp" INTEGER NOT NULL DEFAULT 0,
    "total_matches" INTEGER NOT NULL DEFAULT 0,
    "total_goals" INTEGER NOT NULL DEFAULT 0,
    "total_assists" INTEGER NOT NULL DEFAULT 0,
    "match_day_preference" INTEGER NOT NULL DEFAULT 0,
    "sharpness" INTEGER NOT NULL DEFAULT 50,
    "reputation_score" INTEGER NOT NULL DEFAULT 100,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "scout_xp" INTEGER NOT NULL DEFAULT 0,
    "scout_tier" TEXT NOT NULL DEFAULT 'rookie',
    "goat_agent_id" INTEGER,
    "hype_tags" JSONB,

    CONSTRAINT "player_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."player_twins" (
    "id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "prestige" INTEGER NOT NULL DEFAULT 0,
    "auto_hire_coaches" BOOLEAN NOT NULL DEFAULT false,
    "auto_compete" BOOLEAN NOT NULL DEFAULT false,
    "weekly_budget_usdc" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "base_attributes" JSONB NOT NULL DEFAULT '{}',
    "active_modifiers" JSONB NOT NULL DEFAULT '[]',
    "last_attestation_at" TIMESTAMP(3),
    "reputation" INTEGER NOT NULL DEFAULT 0,
    "attestation_count" INTEGER NOT NULL DEFAULT 0,
    "last_daily_drill_at" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_twins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."seasons" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."session_attendees" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "team_preference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'in',
    "committed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_attendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."sessions" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "before_attributes" JSONB,
    "after_attributes" JSONB,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."share_claims" (
    "id" TEXT NOT NULL,
    "share_id" TEXT NOT NULL,
    "position_index" INTEGER NOT NULL,
    "display_name" TEXT NOT NULL,
    "remix_slug" TEXT,
    "user_id" TEXT,
    "claimed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "share_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_availabilities" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "timeSlot" TEXT,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "squad_availabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_groups" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "chat_id" TEXT,
    "platform_user_id" TEXT,
    "username" TEXT,
    "link_token" TEXT,
    "linked_at" TIMESTAMP(3),

    CONSTRAINT "squad_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_media" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "uploader_id" TEXT NOT NULL,
    "title" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'image',
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "thumb_storage_key" TEXT,
    "thumb_mime_type" TEXT,
    "thumb_size" INTEGER,
    "visibility" TEXT NOT NULL DEFAULT 'squad',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "deleted_by" TEXT,

    CONSTRAINT "squad_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_members" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'player',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'active',
    "valid_from" TIMESTAMP(3),
    "valid_to" TIMESTAMP(3),

    CONSTRAINT "squad_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_player_context" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "position" TEXT,
    "role" TEXT NOT NULL DEFAULT 'player',
    "squad_xp" INTEGER NOT NULL DEFAULT 0,
    "sharpness" INTEGER NOT NULL DEFAULT 50,
    "form" TEXT NOT NULL DEFAULT 'neutral',
    "matches_played" INTEGER NOT NULL DEFAULT 0,
    "goals" INTEGER NOT NULL DEFAULT 0,
    "assists" INTEGER NOT NULL DEFAULT 0,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "squad_player_context_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_schedules" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "time" TEXT,
    "location_id" TEXT,
    "is_recurring" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "squad_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_secrets" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key_enc" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "squad_secrets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_tactics" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "formation" TEXT NOT NULL DEFAULT '4-4-2',
    "play_style" TEXT NOT NULL DEFAULT 'balanced',
    "instructions" JSONB,
    "set_pieces" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "lineup" JSONB,

    CONSTRAINT "squad_tactics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_treasury" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "budgets" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "yellow_session_id" TEXT,
    "ton_wallet_address" TEXT,

    CONSTRAINT "squad_treasury_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squad_twins" (
    "id" TEXT NOT NULL,
    "squad_id" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "prestige" INTEGER NOT NULL DEFAULT 0,
    "base_attributes" JSONB NOT NULL DEFAULT '{}',
    "energy" INTEGER NOT NULL DEFAULT 100,
    "energy_max" INTEGER NOT NULL DEFAULT 100,
    "consensus_tags" JSONB,
    "twin_active" BOOLEAN NOT NULL DEFAULT true,
    "reputation" INTEGER NOT NULL DEFAULT 0,
    "attestation_count" INTEGER NOT NULL DEFAULT 0,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "squad_twins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."squads" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "short_name" TEXT NOT NULL,
    "founded" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "home_ground" TEXT,
    "preferred_match_day" INTEGER NOT NULL DEFAULT 0,
    "treasury_balance" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "governor_address" TEXT,
    "token_address" TEXT,
    "accent_color" TEXT,
    "digital_twin_3d_enabled" BOOLEAN NOT NULL DEFAULT false,
    "digital_twin_3d_tier" TEXT,
    "is_placeholder" BOOLEAN NOT NULL DEFAULT false,
    "kit_color" TEXT,
    "logo" TEXT,
    "visibility" TEXT NOT NULL DEFAULT 'private',

    CONSTRAINT "squads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tactical_plan_shares" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "formation" TEXT NOT NULL,
    "play_style" TEXT NOT NULL,
    "squad_size" INTEGER NOT NULL,
    "color" TEXT,
    "names" JSONB NOT NULL DEFAULT '[]',
    "plan" JSONB NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'playground',
    "created_by_user_id" TEXT,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "copy_count" INTEGER NOT NULL DEFAULT 0,
    "last_viewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tactical_plan_shares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."telegram_link_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "chat_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "telegram_link_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tournament_entries" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "user_id" TEXT,
    "squad_id" TEXT,
    "seed_number" INTEGER NOT NULL,
    "formation" TEXT NOT NULL,
    "play_style" TEXT NOT NULL DEFAULT 'balanced',
    "color" TEXT NOT NULL DEFAULT '#3b82f6',
    "player_names" JSONB,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tournament_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tournament_matches" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "round" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "home_entry_id" TEXT NOT NULL,
    "away_entry_id" TEXT NOT NULL,
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "events" JSONB,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "played_at" TIMESTAMP(3),

    CONSTRAINT "tournament_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tournaments" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "max_entries" INTEGER NOT NULL DEFAULT 8,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transfer_offers" (
    "id" TEXT NOT NULL,
    "from_squad_id" TEXT NOT NULL,
    "to_squad_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "offer_type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "loan_duration" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "yellow_session_id" TEXT,

    CONSTRAINT "transfer_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."treasury_transactions" (
    "id" TEXT NOT NULL,
    "treasury_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT,
    "tx_hash" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "treasury_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."twin_signal_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "twin_signal_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."twin_simulation_matches" (
    "id" TEXT NOT NULL,
    "simulation_id" TEXT NOT NULL,
    "home_twin_id" TEXT NOT NULL,
    "away_twin_id" TEXT NOT NULL,
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "round" INTEGER NOT NULL DEFAULT 1,
    "attestation_id" TEXT,
    "playedAt" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "twin_simulation_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."twin_simulation_participants" (
    "id" TEXT NOT NULL,
    "simulation_id" TEXT NOT NULL,
    "twin_id" TEXT NOT NULL,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "goals_for" INTEGER NOT NULL DEFAULT 0,
    "goals_against" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "prize_usdc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "twin_simulation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."twin_simulations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'round_robin',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "entryFeeUsdc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalPrizeUsdc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "prize_pool_tx_hash" TEXT,
    "network" TEXT NOT NULL DEFAULT 'kite-testnet',
    "attestation_id" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "twin_simulations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."twin_taste_weights" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "signals" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "twin_taste_weights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "wallet_address" TEXT NOT NULL,
    "chain" TEXT NOT NULL,
    "name" TEXT,
    "avatar" TEXT,
    "position" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "avatar_accent_color" TEXT,
    "avatar_hair_color" TEXT,
    "avatar_hair_style" TEXT,
    "avatar_kit_color" TEXT,
    "avatar_locked" BOOLEAN NOT NULL DEFAULT false,
    "avatar_number" TEXT,
    "avatar_skin_tone" TEXT,
    "discoverable" BOOLEAN NOT NULL DEFAULT false,
    "ens_name" TEXT,
    "handle" TEXT,
    "strava_access_token" TEXT,
    "strava_athlete_id" TEXT,
    "strava_connected_at" TIMESTAMP(3),
    "strava_refresh_token" TEXT,
    "strava_scopes" TEXT,
    "strava_token_expires_at" TIMESTAMP(3),
    "wallet_label" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."waitlist_signups" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "source" TEXT,
    "context" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_signups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."whats_app_notifications" (
    "id" TEXT NOT NULL,
    "twin_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whats_app_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."xp_gains" (
    "id" TEXT NOT NULL,
    "match_id" TEXT,
    "profile_id" TEXT NOT NULL,
    "base_xp" INTEGER NOT NULL,
    "bonus_xp" INTEGER NOT NULL DEFAULT 0,
    "total_xp" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "description" TEXT,
    "attribute_breakdown" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_gains_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "achievements_type_key" ON "public"."achievements"("type" ASC);

-- CreateIndex
CREATE INDEX "activity_events_player_id_created_at_idx" ON "public"."activity_events"("player_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "activity_events_squad_id_created_at_idx" ON "public"."activity_events"("squad_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "activity_events_type_created_at_idx" ON "public"."activity_events"("type" ASC, "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_agents_agent_id_key" ON "public"."ai_agents"("agent_id" ASC);

-- CreateIndex
CREATE INDEX "ai_agents_owner_type_owner_id_idx" ON "public"."ai_agents"("owner_type" ASC, "owner_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_agents_passport_id_key" ON "public"."ai_agents"("passport_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_memories_user_id_key" ON "public"."ai_memories"("user_id" ASC);

-- CreateIndex
CREATE INDEX "attestations_subject_type_subject_id_kind_idx" ON "public"."attestations"("subject_type" ASC, "subject_id" ASC, "kind" ASC);

-- CreateIndex
CREATE INDEX "attestations_tx_hash_idx" ON "public"."attestations"("tx_hash" ASC);

-- CreateIndex
CREATE INDEX "coaching_effects_target_type_target_id_active_expires_at_idx" ON "public"."coaching_effects"("target_type" ASC, "target_id" ASC, "active" ASC, "expires_at" ASC);

-- CreateIndex
CREATE INDEX "goal_captures_stat_id_id_idx" ON "public"."goal_captures"("stat_id" ASC, "id" ASC);

-- CreateIndex
CREATE INDEX "kite_sessions_agent_id_status_idx" ON "public"."kite_sessions"("agent_id" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "kite_sessions_request_id_key" ON "public"."kite_sessions"("request_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "match_rsvps_user_id_match_id_key" ON "public"."match_rsvps"("user_id" ASC, "match_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "match_verifications_match_id_verifier_id_key" ON "public"."match_verifications"("match_id" ASC, "verifier_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "matches_share_slug_key" ON "public"."matches"("share_slug" ASC);

-- CreateIndex
CREATE INDEX "moments_subject_type_subject_id_created_at_idx" ON "public"."moments"("subject_type" ASC, "subject_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "motm_votes_match_id_voter_id_key" ON "public"."motm_votes"("match_id" ASC, "voter_id" ASC);

-- CreateIndex
CREATE INDEX "notifications_user_id_read_created_at_idx" ON "public"."notifications"("user_id" ASC, "read" ASC, "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "peer_ratings_match_id_rater_id_target_id_attribute_key" ON "public"."peer_ratings"("match_id" ASC, "rater_id" ASC, "target_id" ASC, "attribute" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "platform_identities_mini_app_token_key" ON "public"."platform_identities"("mini_app_token" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "platform_identities_platform_platform_user_id_key" ON "public"."platform_identities"("platform" ASC, "platform_user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_achievements_profile_id_achievement_id_key" ON "public"."player_achievements"("profile_id" ASC, "achievement_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_attributes_profile_id_attribute_key" ON "public"."player_attributes"("profile_id" ASC, "attribute" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_match_stats_match_id_profile_id_key" ON "public"."player_match_stats"("match_id" ASC, "profile_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_perceptions_rater_id_target_id_scenario_id_kind_key" ON "public"."player_perceptions"("rater_id" ASC, "target_id" ASC, "scenario_id" ASC, "kind" ASC);

-- CreateIndex
CREATE INDEX "player_perceptions_target_id_idx" ON "public"."player_perceptions"("target_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_profiles_user_id_key" ON "public"."player_profiles"("user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_twins_agent_id_key" ON "public"."player_twins"("agent_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "player_twins_profile_id_key" ON "public"."player_twins"("profile_id" ASC);

-- CreateIndex
CREATE INDEX "seasons_status_end_date_idx" ON "public"."seasons"("status" ASC, "end_date" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "session_attendees_session_id_profile_id_key" ON "public"."session_attendees"("session_id" ASC, "profile_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "share_claims_remix_slug_key" ON "public"."share_claims"("remix_slug" ASC);

-- CreateIndex
CREATE INDEX "share_claims_share_id_idx" ON "public"."share_claims"("share_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "share_claims_share_id_position_index_key" ON "public"."share_claims"("share_id" ASC, "position_index" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_availabilities_user_id_squad_id_day_of_week_key" ON "public"."squad_availabilities"("user_id" ASC, "squad_id" ASC, "day_of_week" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_groups_link_token_key" ON "public"."squad_groups"("link_token" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_groups_platform_chat_id_key" ON "public"."squad_groups"("platform" ASC, "chat_id" ASC);

-- CreateIndex
CREATE INDEX "squad_media_squad_id_idx" ON "public"."squad_media"("squad_id" ASC);

-- CreateIndex
CREATE INDEX "squad_media_uploader_id_idx" ON "public"."squad_media"("uploader_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_members_squad_id_user_id_key" ON "public"."squad_members"("squad_id" ASC, "user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_player_context_user_id_squad_id_key" ON "public"."squad_player_context"("user_id" ASC, "squad_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_schedules_squad_id_key" ON "public"."squad_schedules"("squad_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_secrets_squad_id_kind_key" ON "public"."squad_secrets"("squad_id" ASC, "kind" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_tactics_squad_id_key" ON "public"."squad_tactics"("squad_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_treasury_squad_id_key" ON "public"."squad_treasury"("squad_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "squad_twins_squad_id_key" ON "public"."squad_twins"("squad_id" ASC);

-- CreateIndex
CREATE INDEX "tactical_plan_shares_created_at_idx" ON "public"."tactical_plan_shares"("created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "tactical_plan_shares_fingerprint_key" ON "public"."tactical_plan_shares"("fingerprint" ASC);

-- CreateIndex
CREATE INDEX "tactical_plan_shares_formation_play_style_squad_size_idx" ON "public"."tactical_plan_shares"("formation" ASC, "play_style" ASC, "squad_size" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "tactical_plan_shares_slug_key" ON "public"."tactical_plan_shares"("slug" ASC);

-- CreateIndex
CREATE INDEX "telegram_link_codes_chat_id_idx" ON "public"."telegram_link_codes"("chat_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "telegram_link_codes_code_key" ON "public"."telegram_link_codes"("code" ASC);

-- CreateIndex
CREATE INDEX "telegram_link_codes_user_id_idx" ON "public"."telegram_link_codes"("user_id" ASC);

-- CreateIndex
CREATE INDEX "tournament_entries_tournament_id_idx" ON "public"."tournament_entries"("tournament_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "tournament_entries_tournament_id_seed_number_key" ON "public"."tournament_entries"("tournament_id" ASC, "seed_number" ASC);

-- CreateIndex
CREATE INDEX "tournament_matches_tournament_id_round_idx" ON "public"."tournament_matches"("tournament_id" ASC, "round" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "tournament_matches_tournament_id_round_position_key" ON "public"."tournament_matches"("tournament_id" ASC, "round" ASC, "position" ASC);

-- CreateIndex
CREATE INDEX "tournaments_status_created_at_idx" ON "public"."tournaments"("status" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "twin_signal_preferences_user_id_channel_idx" ON "public"."twin_signal_preferences"("user_id" ASC, "channel" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "twin_signal_preferences_user_id_channel_kind_key" ON "public"."twin_signal_preferences"("user_id" ASC, "channel" ASC, "kind" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "twin_simulation_participants_simulation_id_twin_id_key" ON "public"."twin_simulation_participants"("simulation_id" ASC, "twin_id" ASC);

-- CreateIndex
CREATE INDEX "twin_taste_weights_user_id_idx" ON "public"."twin_taste_weights"("user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "twin_taste_weights_user_id_kind_key" ON "public"."twin_taste_weights"("user_id" ASC, "kind" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_handle_key" ON "public"."users"("handle" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_strava_athlete_id_key" ON "public"."users"("strava_athlete_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_wallet_address_key" ON "public"."users"("wallet_address" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "waitlist_signups_email_key" ON "public"."waitlist_signups"("email" ASC);

-- CreateIndex
CREATE INDEX "whats_app_notifications_twin_id_created_at_idx" ON "public"."whats_app_notifications"("twin_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "xp_gains_match_id_profile_id_key" ON "public"."xp_gains"("match_id" ASC, "profile_id" ASC);

-- AddForeignKey
ALTER TABLE "public"."ai_memories" ADD CONSTRAINT "ai_memories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attestations" ADD CONSTRAINT "attestations_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."kite_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attestations" ADD CONSTRAINT "attestations_signer_agent_id_fkey" FOREIGN KEY ("signer_agent_id") REFERENCES "public"."ai_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."coaching_effects" ADD CONSTRAINT "coaching_effects_coach_agent_id_fkey" FOREIGN KEY ("coach_agent_id") REFERENCES "public"."ai_agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."form_entries" ADD CONSTRAINT "form_entries_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."goal_captures" ADD CONSTRAINT "goal_captures_stat_id_fkey" FOREIGN KEY ("stat_id") REFERENCES "public"."player_match_stats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."kite_sessions" ADD CONSTRAINT "kite_sessions_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "public"."ai_agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_challenges" ADD CONSTRAINT "match_challenges_from_squad_id_fkey" FOREIGN KEY ("from_squad_id") REFERENCES "public"."squads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_challenges" ADD CONSTRAINT "match_challenges_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "public"."pitches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_challenges" ADD CONSTRAINT "match_challenges_to_squad_id_fkey" FOREIGN KEY ("to_squad_id") REFERENCES "public"."squads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_rsvps" ADD CONSTRAINT "match_rsvps_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_rsvps" ADD CONSTRAINT "match_rsvps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_verifications" ADD CONSTRAINT "match_verifications_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."match_verifications" ADD CONSTRAINT "match_verifications_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."matches" ADD CONSTRAINT "matches_away_squad_id_fkey" FOREIGN KEY ("away_squad_id") REFERENCES "public"."squads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."matches" ADD CONSTRAINT "matches_home_squad_id_fkey" FOREIGN KEY ("home_squad_id") REFERENCES "public"."squads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."matches" ADD CONSTRAINT "matches_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "public"."pitches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."matches" ADD CONSTRAINT "matches_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."matches" ADD CONSTRAINT "matches_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."matches" ADD CONSTRAINT "matches_submitted_by_membership_id_fkey" FOREIGN KEY ("submitted_by_membership_id") REFERENCES "public"."squad_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."motm_votes" ADD CONSTRAINT "motm_votes_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."motm_votes" ADD CONSTRAINT "motm_votes_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "public"."player_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."motm_votes" ADD CONSTRAINT "motm_votes_voter_id_fkey" FOREIGN KEY ("voter_id") REFERENCES "public"."player_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."peer_ratings" ADD CONSTRAINT "peer_ratings_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."peer_ratings" ADD CONSTRAINT "peer_ratings_rater_id_fkey" FOREIGN KEY ("rater_id") REFERENCES "public"."player_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."peer_ratings" ADD CONSTRAINT "peer_ratings_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "public"."player_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."physical_activities" ADD CONSTRAINT "physical_activities_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."platform_identities" ADD CONSTRAINT "platform_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_achievements" ADD CONSTRAINT "player_achievements_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_attributes" ADD CONSTRAINT "player_attributes_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_match_stats" ADD CONSTRAINT "player_match_stats_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_match_stats" ADD CONSTRAINT "player_match_stats_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_perceptions" ADD CONSTRAINT "player_perceptions_rater_id_fkey" FOREIGN KEY ("rater_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_perceptions" ADD CONSTRAINT "player_perceptions_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_profiles" ADD CONSTRAINT "player_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_twins" ADD CONSTRAINT "player_twins_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "public"."ai_agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."player_twins" ADD CONSTRAINT "player_twins_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."session_attendees" ADD CONSTRAINT "session_attendees_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."session_attendees" ADD CONSTRAINT "session_attendees_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."sessions" ADD CONSTRAINT "sessions_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."share_claims" ADD CONSTRAINT "share_claims_share_id_fkey" FOREIGN KEY ("share_id") REFERENCES "public"."tactical_plan_shares"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_availabilities" ADD CONSTRAINT "squad_availabilities_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_availabilities" ADD CONSTRAINT "squad_availabilities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_groups" ADD CONSTRAINT "squad_groups_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_media" ADD CONSTRAINT "squad_media_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_media" ADD CONSTRAINT "squad_media_uploader_id_fkey" FOREIGN KEY ("uploader_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_members" ADD CONSTRAINT "squad_members_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_members" ADD CONSTRAINT "squad_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_player_context" ADD CONSTRAINT "squad_player_context_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_player_context" ADD CONSTRAINT "squad_player_context_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_schedules" ADD CONSTRAINT "squad_schedules_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."pitches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_schedules" ADD CONSTRAINT "squad_schedules_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_secrets" ADD CONSTRAINT "squad_secrets_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_tactics" ADD CONSTRAINT "squad_tactics_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_treasury" ADD CONSTRAINT "squad_treasury_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."squad_twins" ADD CONSTRAINT "squad_twins_squad_id_fkey" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."telegram_link_codes" ADD CONSTRAINT "telegram_link_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tournament_entries" ADD CONSTRAINT "tournament_entries_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tournament_matches" ADD CONSTRAINT "tournament_matches_away_entry_id_fkey" FOREIGN KEY ("away_entry_id") REFERENCES "public"."tournament_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tournament_matches" ADD CONSTRAINT "tournament_matches_home_entry_id_fkey" FOREIGN KEY ("home_entry_id") REFERENCES "public"."tournament_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tournament_matches" ADD CONSTRAINT "tournament_matches_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."transfer_offers" ADD CONSTRAINT "transfer_offers_from_squad_id_fkey" FOREIGN KEY ("from_squad_id") REFERENCES "public"."squads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."transfer_offers" ADD CONSTRAINT "transfer_offers_to_squad_id_fkey" FOREIGN KEY ("to_squad_id") REFERENCES "public"."squads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."treasury_transactions" ADD CONSTRAINT "treasury_transactions_treasury_id_fkey" FOREIGN KEY ("treasury_id") REFERENCES "public"."squad_treasury"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."twin_signal_preferences" ADD CONSTRAINT "twin_signal_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."twin_simulation_matches" ADD CONSTRAINT "twin_simulation_matches_simulation_id_fkey" FOREIGN KEY ("simulation_id") REFERENCES "public"."twin_simulations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."twin_simulation_participants" ADD CONSTRAINT "twin_simulation_participants_simulation_id_fkey" FOREIGN KEY ("simulation_id") REFERENCES "public"."twin_simulations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."twin_simulation_participants" ADD CONSTRAINT "twin_simulation_participants_twin_id_fkey" FOREIGN KEY ("twin_id") REFERENCES "public"."player_twins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."twin_taste_weights" ADD CONSTRAINT "twin_taste_weights_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."xp_gains" ADD CONSTRAINT "xp_gains_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

