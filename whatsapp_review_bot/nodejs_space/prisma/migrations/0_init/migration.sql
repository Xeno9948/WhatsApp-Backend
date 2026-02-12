-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_kiyoh_credentials" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "platform" VARCHAR(20) NOT NULL,
    "location_id" VARCHAR(50) NOT NULL,
    "api_token_encrypted" BYTEA NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_verified" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_kiyoh_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_whatsapp_config" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "waba_id" VARCHAR(50) NOT NULL,
    "phone_number_id" VARCHAR(50) NOT NULL,
    "access_token_encrypted" BYTEA NOT NULL,
    "business_phone" VARCHAR(20) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_whatsapp_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_settings" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "company_display_name" VARCHAR(255),
    "logo_url" VARCHAR(500),
    "greeting_template" TEXT,
    "confirmation_template" TEXT,
    "success_template" TEXT,
    "fallback_template" TEXT,
    "default_language" VARCHAR(5) NOT NULL DEFAULT 'en',
    "review_delay_days" INTEGER NOT NULL DEFAULT 3,
    "follow_up_after_hours" INTEGER NOT NULL DEFAULT 24,
    "max_follow_ups" INTEGER NOT NULL DEFAULT 2,
    "auto_submit" BOOLEAN NOT NULL DEFAULT false,
    "use_ai_extraction" BOOLEAN NOT NULL DEFAULT true,
    "send_confirmation" BOOLEAN NOT NULL DEFAULT true,
    "enable_fallback_link" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "client_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "phone_number" VARCHAR(20) NOT NULL,
    "phone_hash" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255),
    "email" VARCHAR(255),
    "city" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_invites" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "order_reference" VARCHAR(100),
    "product_codes" JSONB,
    "scheduled_for" TIMESTAMPTZ(6) NOT NULL,
    "sent_at" TIMESTAMPTZ(6),
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "wa_message_id" VARCHAR(100),
    "kiyoh_location_id" VARCHAR(50) NOT NULL,
    "language" VARCHAR(5) NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "review_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_states" (
    "id" UUID NOT NULL,
    "invite_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "current_state" VARCHAR(30) NOT NULL DEFAULT 'idle',
    "extracted_rating" INTEGER,
    "extracted_text" TEXT,
    "extracted_one_liner" VARCHAR(255),
    "extracted_recommend" BOOLEAN,
    "extraction_confidence" DECIMAL(3,2),
    "follow_up_count" INTEGER NOT NULL DEFAULT 0,
    "last_follow_up_at" TIMESTAMPTZ(6),
    "messages_received" INTEGER NOT NULL DEFAULT 0,
    "last_message_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "conversation_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_logs" (
    "id" UUID NOT NULL,
    "invite_id" UUID,
    "customer_id" UUID,
    "client_id" UUID,
    "direction" VARCHAR(10) NOT NULL,
    "wa_message_id" VARCHAR(100),
    "message_type" VARCHAR(20),
    "content" TEXT,
    "template_name" VARCHAR(100),
    "ai_extraction" JSONB,
    "status" VARCHAR(20),
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questionnaire_cache" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "location_id" VARCHAR(50) NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "questionnaire" JSONB NOT NULL,
    "questions_map" JSONB NOT NULL,
    "fetched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW() + INTERVAL '24 hours',

    CONSTRAINT "questionnaire_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_submissions" (
    "id" UUID NOT NULL,
    "invite_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "customer_id" UUID,
    "rating" INTEGER NOT NULL,
    "review_text" TEXT NOT NULL,
    "one_liner" VARCHAR(255),
    "recommendation" BOOLEAN,
    "customer_name" VARCHAR(255) NOT NULL,
    "customer_city" VARCHAR(100),
    "customer_email" VARCHAR(255),
    "kiyoh_location_id" VARCHAR(50) NOT NULL,
    "request_payload" JSONB,
    "response_payload" JSONB,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "submitted_at" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "fallback_link_sent" BOOLEAN NOT NULL DEFAULT false,
    "fallback_link" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "review_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plugin_integrations" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "platform" VARCHAR(30) NOT NULL,
    "webhook_url" VARCHAR(500),
    "webhook_secret" VARCHAR(255),
    "credentials_encrypted" BYTEA,
    "trigger_event" VARCHAR(50) NOT NULL DEFAULT 'order_fulfilled',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "plugin_integrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clients_slug_key" ON "clients"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "client_kiyoh_credentials_client_id_location_id_key" ON "client_kiyoh_credentials"("client_id", "location_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_whatsapp_config_client_id_key" ON "client_whatsapp_config"("client_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_settings_client_id_key" ON "client_settings"("client_id");

-- CreateIndex
CREATE INDEX "customers_phone_hash_idx" ON "customers"("phone_hash");

-- CreateIndex
CREATE UNIQUE INDEX "customers_client_id_phone_hash_key" ON "customers"("client_id", "phone_hash");

-- CreateIndex
CREATE INDEX "review_invites_status_scheduled_for_idx" ON "review_invites"("status", "scheduled_for");

-- CreateIndex
CREATE INDEX "review_invites_wa_message_id_idx" ON "review_invites"("wa_message_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_states_invite_id_key" ON "conversation_states"("invite_id");

-- CreateIndex
CREATE INDEX "conversation_states_customer_id_current_state_idx" ON "conversation_states"("customer_id", "current_state");

-- CreateIndex
CREATE INDEX "message_logs_invite_id_created_at_idx" ON "message_logs"("invite_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "questionnaire_cache_client_id_location_id_locale_key" ON "questionnaire_cache"("client_id", "location_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "review_submissions_invite_id_key" ON "review_submissions"("invite_id");

-- CreateIndex
CREATE INDEX "review_submissions_status_idx" ON "review_submissions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "plugin_integrations_client_id_platform_key" ON "plugin_integrations"("client_id", "platform");

-- AddForeignKey
ALTER TABLE "client_kiyoh_credentials" ADD CONSTRAINT "client_kiyoh_credentials_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_whatsapp_config" ADD CONSTRAINT "client_whatsapp_config_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_settings" ADD CONSTRAINT "client_settings_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_invites" ADD CONSTRAINT "review_invites_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_invites" ADD CONSTRAINT "review_invites_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_states" ADD CONSTRAINT "conversation_states_invite_id_fkey" FOREIGN KEY ("invite_id") REFERENCES "review_invites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_states" ADD CONSTRAINT "conversation_states_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_states" ADD CONSTRAINT "conversation_states_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_logs" ADD CONSTRAINT "message_logs_invite_id_fkey" FOREIGN KEY ("invite_id") REFERENCES "review_invites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_logs" ADD CONSTRAINT "message_logs_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_logs" ADD CONSTRAINT "message_logs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questionnaire_cache" ADD CONSTRAINT "questionnaire_cache_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_submissions" ADD CONSTRAINT "review_submissions_invite_id_fkey" FOREIGN KEY ("invite_id") REFERENCES "review_invites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_submissions" ADD CONSTRAINT "review_submissions_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_submissions" ADD CONSTRAINT "review_submissions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plugin_integrations" ADD CONSTRAINT "plugin_integrations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

