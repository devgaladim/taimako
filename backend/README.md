# Taimako Backend — NestJS 10.4 + Prisma 5.22 + PostgreSQL

API REST pour Taimako. Consommée par le mobile React Native et (optionnellement) par un frontend web à faire séparément.

## Stack

- **NestJS 10.4** (Node.js 20, TypeScript 5.5)
- **Prisma 5.22** ORM
- **PostgreSQL** — Neon en prod, Docker en local
- **Redis + BullMQ** — file d'attente pour SMS Twilio
- **JWT** (access + refresh) via `@nestjs/passport`
- **Cloudflare R2** ou tout S3 pour les médias
- **Docker Alpine** pour le déploiement (Render, OVH, Fly, etc.)

## Démarrage local (5 minutes)

```bash
# 1. Cloner
git clone https://github.com/VOTRE-ORG/taimako-nest.git
cd taimako-nest

# 2. Configurer
cp backend/.env.example backend/.env
# éditer backend/.env (DATABASE_URL, JWT_SECRET au minimum)

# 3. Tout lancer via Docker (Postgres + Redis + API)
docker compose up --build

# 4. Migrations + seed dans un autre terminal
npm ci && npx prisma generate && npm run seed   # les tables sont créées au démarrage de l'API
```

L'API tourne sur `http://localhost:3000`. Test rapide :

```bash
curl http://localhost:3000/healthz
curl http://localhost:3000/api/v1/payments/providers
```

## Démarrage local sans Docker

```bash
cd backend
npm install
cp .env.example .env
# éditer .env avec un Postgres local ou Neon

npx prisma migrate dev
npm run seed
npm run start:dev
```

## Routes principales

Toutes préfixées par `/api/v1` (sauf `/healthz`).

### Auth
- `POST   /auth/register`          — inscription (phone + password)
- `POST   /auth/login`             — connexion → JWT + refresh
- `POST   /auth/refresh`           — renouveler l'access token
- `GET    /auth/me`                — profil (Bearer token requis)

### Cagnottes
- `GET    /campaigns`              — liste publique paginée
- `GET    /campaigns/mine`         — mes cagnottes (auth)
- `GET    /campaigns/:shortId`     — détail
- `POST   /campaigns`              — créer (multipart: cover)
- `GET    /campaigns/:shortId/qr.png`     — QR code PNG
- `GET    /campaigns/:shortId/updates`    — actualités
- `POST   /campaigns/:shortId/updates`    — publier une actu (owner, multipart: image)
- `GET    /campaigns/:shortId/balance`    — solde retirable (owner)

### Dons
- `POST   /donations`              — créer un don (public)
- `GET    /donations/campaign/:shortId`   — historique public

### Paiements
- `GET    /payments/providers`     — liste des 6 opérateurs Niger
- `POST   /payments/webhook/:code` — webhook opérateur (Nita signé HMAC)

### Retraits
- `GET    /payouts/quote?amount=X` — calcul frais (auth)
- `GET    /payouts/campaign/:shortId`     — historique (owner)
- `POST   /payouts/campaign/:shortId`     — demander un retrait (owner + KYC si > seuil)
- `POST   /payouts/webhook/:code` — webhook opérateur

### KYC
- `GET    /kyc/status`             — statut + cumul retraits + seuil
- `GET    /kyc/me`                 — mon dossier
- `POST   /kyc/submit`             — envoyer les documents (multipart: idFront, idBack, selfie)

## Politique plateforme (constantes)

- **Soutien Taimako** : 2, 3 (défaut), 5, 10 ou 30 % du don, ajouté au don
- **Frais retrait** : 0 % (à ajuster dans `src/payouts/payouts.service.ts`)
- **Retrait minimum** : 500 FCFA
- **Seuil KYC** : 500 000 FCFA de retraits cumulés

Toutes modifiables dans `src/donations/tip.ts` et `src/payouts/payouts.service.ts`.

## Déploiement Render

Voir `../DEPLOY_RENDER_NEST.md` — un `render.yaml` prêt à l'emploi est à la racine du repo.

## Développement

```bash
npm run start:dev           # hot reload
npm run prisma:studio       # interface visuelle DB
npm run prisma:migrate:dev  # nouvelle migration
```

## Structure

```
backend/src/
├── main.ts                 bootstrap
├── app.module.ts           assemblage
├── prisma/                 client + service global
├── config/                 lecture .env typée
├── common/                 filters, decorators partagés
├── health/                 /healthz pour Render
├── auth/                   JWT + Passport + refresh
├── kyc/                    vérification identité + politique seuil
├── campaigns/              CRUD + actus + QR code
├── donations/              création + pourboire proportionnel
├── payments/               6 providers + webhooks
│   └── providers/          nita, airtel, moov, zamani, bukata, alizza
├── payouts/                retraits + transaction serializable
├── notifications/          Twilio + BullMQ
└── storage/                S3 / R2 / local
```
