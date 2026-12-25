# Taimako — Plateforme de collecte d'aide (Niger)

Plateforme inspirée de Kopar Express Collectes, adaptée au Niger avec 6 opérateurs mobile money : **Nita, Airtel Money, Moov Money, Zamani Cash, Bukata (Niger Telecoms), Al Izza Money**.

> *Taimako* signifie « aide » en haoussa.

## Stack

- **Backend** : NestJS 10.4 + Prisma 5.22 + PostgreSQL (Neon en prod)
- **Cache/Jobs** : Redis + BullMQ (SMS asynchrones)
- **Mobile** : React Native (Expo)
- **Stockage médias** : Cloudflare R2 (S3-compatible)
- **Runtime prod** : Node.js 20 Alpine dans Docker
- **Déploiement** : Render (Blueprint fourni)

## Structure du repo

```
taimako-nest/
├── backend/                  API NestJS (voir backend/README.md)
├── mobile/                   App React Native (Expo)
├── docker-compose.yml        dev local (Postgres + Redis + API)
├── render.yaml               déploiement Render en 1 clic
└── DEPLOY_RENDER_NEST.md     guide déploiement pas à pas
```

## Démarrage 5 minutes (dev local)

```bash
git clone https://github.com/VOTRE-ORG/taimako-nest.git
cd taimako-nest

cp backend/.env.example backend/.env
# éditer backend/.env (au minimum JWT_SECRET)

docker compose up --build
```

Puis dans un autre terminal :

```bash
cd backend && npm ci && npx prisma generate && npm run seed   # données de démo, depuis votre machine
```

L'API est sur `http://localhost:3000`. Test :

```bash
curl http://localhost:3000/healthz
curl http://localhost:3000/api/v1/payments/providers
```

Pour le mobile (avec émulateur Android) :

```bash
cd mobile
npm install
npx expo start
```

## Fonctionnalités livrées

- ✅ Authentification JWT (téléphone + mot de passe) avec refresh tokens
- ✅ Création de cagnottes avec image, catégorie, bénéficiaire
- ✅ Dons via 6 opérateurs Niger (Nita signé HMAC, Airtel OAuth2, 4 génériques USSD)
- ✅ **Soutien Taimako** au choix : 2, 3 (défaut), 5, 10 ou 30 % du don
- ✅ **Retraits sans frais** (0 % — configurable)
- ✅ Vérification KYC (photos pièce d'identité + selfie) — plafond 500 000 FCFA sans KYC
- ✅ Actualités publiées par le créateur pendant la campagne
- ✅ QR code + flyer imprimable (URL `/api/v1/campaigns/:shortId/qr.png`)
- ✅ notifications SMS via textbee ou Twilio (BullMQ, idempotence par dedupeKey)
- ✅ Solde retirable avec blocage anti-double-dépense (transaction serializable)

## Déploiement

Voir `DEPLOY_RENDER_NEST.md` (Neon, R2, Render, SMS). Script SQL : `taimako_neon.sql`.

Offres gratuites utilisables pour tester (voir leurs limites dans le guide).

## Politique plateforme (constantes ajustables)

| Réglage | Valeur | Fichier |
|---|---|---|
| Soutien Taimako | 2, 3, 5, 10 ou 30 % (3 % par défaut) | `backend/src/donations/tip.ts` |
| Frais retrait | 0 % | `backend/src/payouts/payouts.service.ts` |
| Retrait minimum | 500 FCFA | idem |
| Seuil KYC | 500 000 FCFA | `backend/src/kyc/kyc.service.ts` |

## À faire pour la production

1. Contracter avec les opérateurs et adapter les intégrations à leur documentation
2. Vérifier la conformité **BCEAO** (collecte de fonds pour tiers) avec un juriste local
3. Ajouter un **frontend web** (Next.js recommandé — voir issue #1)
4. Configurer les **backups Neon** (Point-in-Time-Restore disponible dès le plan Launch)
5. Monitoring : brancher **Better Stack** ou **UptimeRobot** sur `/healthz`

## Version web
`cd mobile && npm ci && npm run web` (Expo Web, même code que le mobile). Voir le guide de déploiement.
