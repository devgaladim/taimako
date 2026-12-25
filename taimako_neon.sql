-- =====================================================================
-- Taimako : script SQL complet (PostgreSQL / Neon)
-- À exécuter UNE SEULE FOIS sur une base VIDE (Neon > SQL Editor).
--   Partie 1 : structure (tables, types, index, clés étrangères)
--   Partie 2 : données de DÉMONSTRATION (facultative)
-- =====================================================================

-- ========================= PARTIE 1 : STRUCTURE =======================
BEGIN;

-- CreateEnum
CREATE TYPE "KYCStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "IDType" AS ENUM ('cni', 'passport', 'driver');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('draft', 'active', 'paused', 'closed');

-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('pending', 'processing', 'success', 'failed', 'refunded');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('pending', 'processing', 'success', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "SmsKind" AS ENUM ('donation_received', 'donation_thanks', 'payout_sent', 'payout_failed', 'kyc_approved', 'kyc_rejected');

-- CreateEnum
CREATE TYPE "SmsStatus" AS ENUM ('queued', 'sent', 'failed', 'skipped');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "full_name" TEXT,
    "password_hash" TEXT NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_staff" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kyc_documents" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "id_type" "IDType" NOT NULL,
    "id_number" TEXT NOT NULL,
    "id_front_url" TEXT NOT NULL,
    "id_back_url" TEXT,
    "selfie_url" TEXT NOT NULL,
    "status" "KYCStatus" NOT NULL DEFAULT 'pending',
    "reviewer_notes" TEXT NOT NULL DEFAULT '',
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "kyc_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" SERIAL NOT NULL,
    "short_id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "category_id" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cover_url" TEXT,
    "goal_amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "collected_amount" INTEGER NOT NULL DEFAULT 0,
    "donors_count" INTEGER NOT NULL DEFAULT 0,
    "beneficiary_name" TEXT NOT NULL,
    "beneficiary_phone" TEXT NOT NULL DEFAULT '',
    "status" "CampaignStatus" NOT NULL DEFAULT 'active',
    "ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_updates" (
    "id" SERIAL NOT NULL,
    "campaign_id" INTEGER NOT NULL,
    "author_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "image_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donations" (
    "id" TEXT NOT NULL,
    "campaign_id" INTEGER NOT NULL,
    "donor_id" TEXT,
    "donor_name" TEXT NOT NULL DEFAULT '',
    "donor_phone" TEXT NOT NULL,
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL,
    "tip_amount" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "provider_code" TEXT NOT NULL,
    "provider_ref" TEXT NOT NULL DEFAULT '',
    "status" "DonationStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payouts" (
    "id" TEXT NOT NULL,
    "campaign_id" INTEGER NOT NULL,
    "requested_by_id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "fee_amount" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "provider_code" TEXT NOT NULL,
    "destination_phone" TEXT NOT NULL,
    "destination_name" TEXT NOT NULL DEFAULT '',
    "provider_reference" TEXT NOT NULL DEFAULT '',
    "failure_reason" TEXT NOT NULL DEFAULT '',
    "status" "PayoutStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_logs" (
    "id" SERIAL NOT NULL,
    "kind" "SmsKind" NOT NULL,
    "to_number" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "status" "SmsStatus" NOT NULL DEFAULT 'queued',
    "provider_sid" TEXT NOT NULL DEFAULT '',
    "error" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),

    CONSTRAINT "sms_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "kyc_documents_user_id_key" ON "kyc_documents"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_short_id_key" ON "campaigns"("short_id");

-- CreateIndex
CREATE INDEX "campaigns_status_created_at_idx" ON "campaigns"("status", "created_at");

-- CreateIndex
CREATE INDEX "campaign_updates_campaign_id_created_at_idx" ON "campaign_updates"("campaign_id", "created_at");

-- CreateIndex
CREATE INDEX "donations_campaign_id_status_idx" ON "donations"("campaign_id", "status");

-- CreateIndex
CREATE INDEX "payouts_campaign_id_status_idx" ON "payouts"("campaign_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sms_logs_dedupe_key_key" ON "sms_logs"("dedupe_key");

-- AddForeignKey
ALTER TABLE "kyc_documents" ADD CONSTRAINT "kyc_documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_updates" ADD CONSTRAINT "campaign_updates_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_updates" ADD CONSTRAINT "campaign_updates_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Indique à Prisma que la structure existe déjà (sinon le démarrage échoue, erreur P3005)
CREATE TABLE "_prisma_migrations" (
    "id" VARCHAR(36) PRIMARY KEY,
    "checksum" VARCHAR(64) NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "migration_name" VARCHAR(255) NOT NULL,
    "logs" TEXT,
    "rolled_back_at" TIMESTAMPTZ,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "_prisma_migrations" ("id","checksum","finished_at","migration_name","applied_steps_count")
VALUES ('9a17c65a-6376-4d69-896e-88b18d3c6026','9507d0a51d22eb84935238c49242ddca233cbd251b23dc56d58dcf303dfddf9e',now(),'20261223000000_init',1);

COMMIT;

-- ===================== PARTIE 2 : DÉMONSTRATION =======================
-- Comptes : +22790112233 (et autres), mot de passe : demo1234
-- Contient un compte administrateur : à supprimer avant l'ouverture au public
-- (voir la fin du fichier). Numéros fictifs : laisser SMS_PROVIDER=none.
BEGIN;

INSERT INTO public.categories (id, name, slug) VALUES (1, 'Santé', 'sante');
INSERT INTO public.categories (id, name, slug) VALUES (2, 'Éducation', 'education');
INSERT INTO public.categories (id, name, slug) VALUES (3, 'Urgence', 'urgence');
INSERT INTO public.categories (id, name, slug) VALUES (4, 'Mariage', 'mariage');
INSERT INTO public.categories (id, name, slug) VALUES (5, 'Funérailles', 'funerailles');
INSERT INTO public.categories (id, name, slug) VALUES (6, 'Projet communautaire', 'projet');
INSERT INTO public.categories (id, name, slug) VALUES (7, 'Religion', 'religion');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chtmy0000a3xwn0ino3hd', '+22790000000', 'Admin Taimako', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', false, true, '2026-12-24 09:14:22.666');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chtne0001a3xw76vojc1e', '+22790112233', 'Aïcha Issoufou', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', true, false, '2026-12-24 09:14:22.681');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chtnl0002a3xwa04eznjh', '+22791223344', 'Ibrahim Mahamadou', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', false, false, '2026-12-24 09:14:22.688');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chtnr0003a3xwikmniu18', '+22796334455', 'Fatouma Abdou', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', false, false, '2026-12-24 09:14:22.695');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chtnu0004a3xwcqmiwdf9', '+22797445566', 'Moussa Harouna', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', false, false, '2026-12-24 09:14:22.698');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chtny0005a3xw8v88o089', '+22793556677', 'Hadiza Oumarou', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', false, false, '2026-12-24 09:14:22.702');
INSERT INTO public.users (id, phone, full_name, password_hash, is_verified, is_staff, created_at) VALUES ('cmy1chto00006a3xwm9hv3jgt', '+22798667788', 'Boubacar Seyni', '$2b$10$j2C9Y33jt0kANQLSeqo6G.LMVRG15Pj9QnSGPGMt0p5EGJzHy1na.', false, false, '2026-12-24 09:14:22.704');
INSERT INTO public.kyc_documents (id, user_id, id_type, id_number, id_front_url, id_back_url, selfie_url, status, reviewer_notes, submitted_at, reviewed_at) VALUES ('cmy1chtu30008a3xwrkhwyznn', 'cmy1chtne0001a3xw76vojc1e', 'cni', 'DEMO-000000', 'demo://recto', NULL, 'demo://selfie', 'approved', '', '2026-12-24 09:14:22.923', '2026-12-24 09:14:22.923');
INSERT INTO public.campaigns (id, short_id, owner_id, category_id, title, description, cover_url, goal_amount, currency, collected_amount, donors_count, beneficiary_name, beneficiary_phone, status, ends_at, created_at, updated_at) VALUES (1, 'aicha01e', 'cmy1chtne0001a3xw76vojc1e', 2, 'Frais de scolarité de Mariama (classe de 5e)', 'Mariama entre en 5e à Niamey. La collecte couvre l’inscription, l’uniforme et les fournitures de l’année.', NULL, 200000, 'XOF', 150000, 8, 'Mariama Issoufou', '+22790112233', 'active', NULL, '2026-11-01 00:00:00', '2026-12-24 09:14:22.76');
INSERT INTO public.campaigns (id, short_id, owner_id, category_id, title, description, cover_url, goal_amount, currency, collected_amount, donors_count, beneficiary_name, beneficiary_phone, status, ends_at, created_at, updated_at) VALUES (2, 'boukoki2', 'cmy1chtnl0002a3xwa04eznjh', 1, 'Opération chirurgicale pour notre voisin à Boukoki', 'Notre voisin doit être opéré à l’Hôpital National de Niamey. La famille réunit les frais d’opération et de médicaments.', NULL, 500000, 'XOF', 210000, 5, 'Famille Mahamadou', '+22791223344', 'active', NULL, '2026-11-02 00:00:00', '2026-12-24 09:14:22.793');
INSERT INTO public.campaigns (id, short_id, owner_id, category_id, title, description, cover_url, goal_amount, currency, collected_amount, donors_count, beneficiary_name, beneficiary_phone, status, ends_at, created_at, updated_at) VALUES (3, 'zinder88', 'cmy1chtnr0003a3xwikmniu18', 3, 'Aide aux familles sinistrées des inondations à Zinder', 'Après les fortes pluies, plusieurs familles ont perdu leur maison. Nous achetons des vivres, des nattes et des bâches.', NULL, 1000000, 'XOF', 880000, 5, 'Comité de solidarité de Zinder', '+22796334455', 'active', NULL, '2026-11-03 00:00:00', '2026-12-24 09:14:22.823');
INSERT INTO public.campaigns (id, short_id, owner_id, category_id, title, description, cover_url, goal_amount, currency, collected_amount, donors_count, beneficiary_name, beneficiary_phone, status, ends_at, created_at, updated_at) VALUES (4, 'mariage5', 'cmy1chtnu0004a3xwcqmiwdf9', 4, 'Mariage de Moussa et Rahila', 'Famille et amis, participez à la cagnotte du mariage. Merci pour vos bénédictions.', NULL, 300000, 'XOF', 168000, 3, 'Moussa Harouna', '+22797445566', 'active', NULL, '2026-11-04 00:00:00', '2026-12-24 09:14:22.85');
INSERT INTO public.campaigns (id, short_id, owner_id, category_id, title, description, cover_url, goal_amount, currency, collected_amount, donors_count, beneficiary_name, beneficiary_phone, status, ends_at, created_at, updated_at) VALUES (5, 'maradi12', 'cmy1chtny0005a3xw8v88o089', 6, 'Un forage d’eau pour un village près de Maradi', 'Les femmes du village marchent plusieurs kilomètres pour chercher de l’eau. Ce forage servira à tout le village.', NULL, 300000, 'XOF', 36000, 2, 'Comité villageois de l’eau', '+22793556677', 'active', NULL, '2026-11-05 00:00:00', '2026-12-24 09:14:22.871');
INSERT INTO public.campaigns (id, short_id, owner_id, category_id, title, description, cover_url, goal_amount, currency, collected_amount, donors_count, beneficiary_name, beneficiary_phone, status, ends_at, created_at, updated_at) VALUES (6, 'agadez99', 'cmy1chto00006a3xwm9hv3jgt', 5, 'Soutien à la famille du défunt à Agadez', 'Collecte terminée pour accompagner la famille endeuillée. Qu’Allah lui fasse miséricorde.', NULL, 150000, 'XOF', 150000, 3, 'Famille Seyni', '+22798667788', 'closed', NULL, '2026-11-06 00:00:00', '2026-12-24 09:14:22.894');
INSERT INTO public.campaign_updates (id, campaign_id, author_id, title, body, image_url, created_at) VALUES (1, 1, 'cmy1chtne0001a3xw76vojc1e', 'Inscription payée', 'Merci à tous : l’inscription de Mariama est réglée. Il reste les fournitures.', NULL, '2026-12-24 09:14:22.899');
INSERT INTO public.campaign_updates (id, campaign_id, author_id, title, body, image_url, created_at) VALUES (2, 2, 'cmy1chtnl0002a3xwa04eznjh', 'Date d’opération', 'La consultation est faite, nous attendons la date de l’intervention.', NULL, '2026-12-24 09:14:22.903');
INSERT INTO public.campaign_updates (id, campaign_id, author_id, title, body, image_url, created_at) VALUES (3, 3, 'cmy1chtnr0003a3xwikmniu18', 'Première distribution', 'Les premiers sacs de riz et les bâches ont été remis aux familles.', NULL, '2026-12-24 09:14:22.907');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_1', 1, NULL, 'Ibrahim M.', '+22790112233', false, 'Bon courage à Mariama !', 25000, 750, 'XOF', 'nita', 'DEMO', 'success', '2026-11-02 09:00:00', '2026-12-24 09:14:22.713');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_2', 1, NULL, 'Fatouma', '+22790112233', false, '', 10000, 300, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-03 10:00:00', '2026-12-24 09:14:22.718');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_3', 1, NULL, '', '+22790112233', true, 'Pour les fournitures', 15000, 450, 'XOF', 'moov', 'DEMO', 'success', '2026-11-04 11:00:00', '2026-12-24 09:14:22.725');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_4', 1, NULL, 'Moussa H.', '+22790112233', false, '', 20000, 600, 'XOF', 'zamani', 'DEMO', 'success', '2026-11-05 12:00:00', '2026-12-24 09:14:22.729');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_5', 1, NULL, 'Hadiza', '+22790112233', false, 'Qu’Allah facilite', 5000, 150, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-06 13:00:00', '2026-12-24 09:14:22.734');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_6', 1, NULL, 'Boubacar S.', '+22790112233', false, '', 30000, 900, 'XOF', 'alizza', 'DEMO', 'success', '2026-11-07 14:00:00', '2026-12-24 09:14:22.74');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_7', 1, NULL, 'Oncle Sani', '+22790112233', false, '', 25000, 750, 'XOF', 'nita', 'DEMO', 'success', '2026-11-08 15:00:00', '2026-12-24 09:14:22.746');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_aicha01e_8', 1, NULL, '', '+22790112233', true, '', 20000, 600, 'XOF', 'bukata', 'DEMO', 'success', '2026-11-09 16:00:00', '2026-12-24 09:14:22.751');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_boukoki2_1', 2, NULL, 'Aïcha I.', '+22790112233', false, 'Prompt rétablissement', 50000, 1500, 'XOF', 'nita', 'DEMO', 'success', '2026-11-03 09:00:00', '2026-12-24 09:14:22.767');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_boukoki2_2', 2, NULL, 'Association du quartier', '+22790112233', false, '', 25000, 750, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-04 10:00:00', '2026-12-24 09:14:22.771');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_boukoki2_3', 2, NULL, '', '+22790112233', true, '', 75000, 2250, 'XOF', 'nita', 'DEMO', 'success', '2026-11-05 11:00:00', '2026-12-24 09:14:22.777');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_boukoki2_4', 2, NULL, 'Fatouma A.', '+22790112233', false, '', 40000, 1200, 'XOF', 'moov', 'DEMO', 'success', '2026-11-06 12:00:00', '2026-12-24 09:14:22.782');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_boukoki2_5', 2, NULL, 'Moussa', '+22790112233', false, '', 20000, 600, 'XOF', 'zamani', 'DEMO', 'success', '2026-11-07 13:00:00', '2026-12-24 09:14:22.787');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_zinder88_1', 3, NULL, 'Ressortissants de Zinder', '+22790112233', false, 'Nous sommes avec vous', 250000, 7500, 'XOF', 'nita', 'DEMO', 'success', '2026-11-04 09:00:00', '2026-12-24 09:14:22.801');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_zinder88_2', 3, NULL, '', '+22790112233', true, '', 300000, 9000, 'XOF', 'nita', 'DEMO', 'success', '2026-11-05 10:00:00', '2026-12-24 09:14:22.805');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_zinder88_3', 3, NULL, 'Boubacar S.', '+22790112233', false, '', 150000, 4500, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-06 11:00:00', '2026-12-24 09:14:22.809');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_zinder88_4', 3, NULL, 'Hadiza O.', '+22790112233', false, 'Courage', 100000, 3000, 'XOF', 'moov', 'DEMO', 'success', '2026-11-07 12:00:00', '2026-12-24 09:14:22.815');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_zinder88_5', 3, NULL, 'Ibrahim M.', '+22790112233', false, '', 80000, 2400, 'XOF', 'alizza', 'DEMO', 'success', '2026-11-08 13:00:00', '2026-12-24 09:14:22.818');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_mariage5_1', 4, NULL, 'Les collègues', '+22790112233', false, 'Félicitations !', 100000, 3000, 'XOF', 'nita', 'DEMO', 'success', '2026-11-05 09:00:00', '2026-12-24 09:14:22.829');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_mariage5_2', 4, NULL, 'Tante Zeinab', '+22790112233', false, 'Bonheur au foyer', 48000, 1440, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-06 10:00:00', '2026-12-24 09:14:22.834');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_mariage5_3', 4, NULL, 'Ali', '+22790112233', false, '', 20000, 600, 'XOF', 'zamani', 'DEMO', 'success', '2026-11-07 11:00:00', '2026-12-24 09:14:22.838');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_maradi12_1', 5, NULL, 'Hadiza O.', '+22790112233', false, 'Premier pas', 26000, 780, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-06 09:00:00', '2026-12-24 09:14:22.858');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_maradi12_2', 5, NULL, '', '+22790112233', true, '', 10000, 300, 'XOF', 'bukata', 'DEMO', 'success', '2026-11-07 10:00:00', '2026-12-24 09:14:22.866');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_agadez99_1', 6, NULL, 'Les amis du quartier', '+22790112233', false, 'Nos condoléances', 60000, 1800, 'XOF', 'nita', 'DEMO', 'success', '2026-11-07 09:00:00', '2026-12-24 09:14:22.877');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_agadez99_2', 6, NULL, '', '+22790112233', true, '', 50000, 1500, 'XOF', 'airtel', 'DEMO', 'success', '2026-11-08 10:00:00', '2026-12-24 09:14:22.882');
INSERT INTO public.donations (id, campaign_id, donor_id, donor_name, donor_phone, is_anonymous, message, amount, tip_amount, currency, provider_code, provider_ref, status, created_at, updated_at) VALUES ('demo_don_agadez99_3', 6, NULL, 'Aïcha I.', '+22790112233', false, '', 40000, 1200, 'XOF', 'moov', 'DEMO', 'success', '2026-11-09 11:00:00', '2026-12-24 09:14:22.887');
INSERT INTO public.payouts (id, campaign_id, requested_by_id, amount, fee_amount, currency, provider_code, destination_phone, destination_name, provider_reference, failure_reason, status, created_at, updated_at, completed_at) VALUES ('demo_retrait_1', 1, 'cmy1chtne0001a3xw76vojc1e', 30000, 0, 'XOF', 'nita', '+22790112233', 'Aïcha Issoufou', 'DEMO', '', 'success', '2026-12-24 09:14:22.909', '2026-12-24 09:14:22.909', '2026-11-20 00:00:00');
INSERT INTO public.payouts (id, campaign_id, requested_by_id, amount, fee_amount, currency, provider_code, destination_phone, destination_name, provider_reference, failure_reason, status, created_at, updated_at, completed_at) VALUES ('demo_retrait_2', 6, 'cmy1chto00006a3xwm9hv3jgt', 100000, 0, 'XOF', 'nita', '+22798667788', 'Boubacar Seyni', 'DEMO', '', 'processing', '2026-12-24 09:14:22.918', '2026-12-24 09:14:22.918', NULL);

SELECT pg_catalog.setval('public.campaign_updates_id_seq', 3, true);
SELECT pg_catalog.setval('public.campaigns_id_seq', 6, true);
SELECT pg_catalog.setval('public.categories_id_seq', 7, true);

COMMIT;

-- ===================== CONTRÔLE =======================================
SELECT title, goal_amount, collected_amount, donors_count, status FROM campaigns ORDER BY id;

-- ============ SUPPRIMER LA DÉMONSTRATION (avant la production) ========
-- Sélectionnez ces lignes sans les « -- » initiaux. ATTENTION : efface TOUTES
-- les cagnottes et TOUS les comptes. À utiliser avant les premiers vrais utilisateurs.
-- TRUNCATE sms_logs, payouts, donations, campaign_updates, campaigns, kyc_documents, users RESTART IDENTITY CASCADE;
