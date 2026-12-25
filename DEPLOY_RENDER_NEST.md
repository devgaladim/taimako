# Taimako : déploiement sur Neon, Cloudflare R2, Render et SMS gratuit

Ordre à suivre : **GitHub → Neon → Cloudflare R2 → Render (API et site web) → SMS → Mobile**.
Offres vérifiées en décembre 2026 ; elles peuvent changer.

| Service | Rôle | Offre gratuite | Carte bancaire |
|---|---|---|---|
| Neon | base PostgreSQL | 1 Go et 100 CU-heures par projet | non |
| Cloudflare R2 | photos et pièces d'identité | 10 Go-mois | un moyen de paiement peut être demandé |
| Render | API + Redis | 750 h/mois, veille après 15 min | non demandée en principe |
| Render (site statique) | version web | gratuit, sans mise en veille | non demandée en principe |
| textbee | envoi des SMS | 50 SMS/jour, 300/mois, 1 téléphone | non |

## 1. GitHub
1. Créer un dépôt **privé** nommé `taimako`.
2. Décompresser `taimako-nest.zip`, puis dans le dossier :
```bash
git init
git add .
git commit -m "Taimako"
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/taimako.git
git push -u origin main
```
`render.yaml` doit se trouver à la racine du dépôt.

## 2. Neon (base de données)
1. Créer un compte sur https://neon.com puis un projet `taimako`, région Europe (Frankfurt).
2. Ouvrir **SQL Editor**, coller tout le contenu de `taimako_neon.sql`, puis **Run**.
   La base doit être vide ; le script ne s'exécute qu'une fois. La dernière requête affiche 6 cagnottes.
3. Cliquer sur **Connect** et copier deux adresses :
   - avec *Connection pooling* activé (hôte contenant `-pooler`) → `DATABASE_URL`, en ajoutant `&pgbouncer=true`
   - sans pooling → `DIRECT_URL`

## 3. Cloudflare R2 (images)
1. Créer un compte sur https://dash.cloudflare.com puis ouvrir **R2 Object Storage**.
2. **Create bucket** : `taimako-media`.
3. Dans **Settings** du bucket, activer l'accès public par l'adresse `r2.dev` et la copier (`S3_PUBLIC_URL`).
   Cette adresse convient aux essais ; Cloudflare recommande un domaine propre en production.
4. **Manage API tokens** → créer un jeton *Object Read & Write* limité à ce bucket.
   Noter *Access Key ID*, *Secret Access Key* et l'adresse `https://<compte>.r2.cloudflarestorage.com`.

**Attention :** l'application envoie aussi les pièces d'identité dans ce bucket. Avec l'accès public,
toute personne qui connaît l'adresse d'un fichier peut l'ouvrir. N'acceptez aucune vraie pièce
d'identité avant d'avoir séparé un bucket privé (modification du code à faire).

Sans moyen de paiement pour R2 : laissez les variables `S3_*` vides. L'API fonctionne, l'envoi de photos échoue.

## 4. Render (API)
1. Compte sur https://render.com, connecté à GitHub.
2. **New → Blueprint** → choisir le dépôt `taimako`.
3. Saisir les valeurs demandées :

| Variable | Valeur |
|---|---|
| `PUBLIC_BASE_URL` | `https://taimako-api.onrender.com` (à corriger si Render attribue un autre nom) |
| `DATABASE_URL`, `DIRECT_URL` | les deux adresses Neon |
| `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` | valeurs R2 |
| `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID` | étape 5 (vides pour l'instant) |
| `TWILIO_*`, `NITA_*`, `AIRTEL_*` | vides tant que vous n'avez pas de compte ou de contrat |

4. **Apply**, puis attendre la fin du build.
5. Vérifier :
   - `https://taimako-api.onrender.com/healthz` → `"db":"up"`
   - `https://taimako-api.onrender.com/api/v1/campaigns` → la liste des cagnottes

La première visite après une veille prend environ une minute. Le Redis gratuit n'est pas persistant :
des SMS en attente peuvent être perdus lors d'un redémarrage.

## 4 bis. Site web
Le même Blueprint crée `taimako-web`, un site statique construit à partir du dossier `mobile`.

1. Attendre la fin du build de `taimako-web`, puis ouvrir `https://taimako-web.onrender.com`.
2. Si Render a attribué d'autres adresses, corriger dans **Environment** puis redéployer :
   - sur `taimako-web` : `EXPO_PUBLIC_API_URL` = `https://<api>.onrender.com/api/v1`
     (lue au moment du build : un nouveau déploiement est obligatoire) ;
   - sur `taimako-api` : `WEB_BASE_URL` = adresse du site (liens partagés et QR codes).
3. Vérifier qu'un lien direct vers une cagnotte, `https://<site>.onrender.com/c/<identifiant>`, s'ouvre.
4. Facultatif : sur `taimako-api`, mettre `CORS_ORIGIN` = adresse du site pour refuser les autres sites.

**Vous aviez déjà déployé l'API ?** Envoyez le nouveau code (`git add . && git commit -m "Web" && git push`),
puis lancez **Manual Sync** dans la page du Blueprint.

Essai sur votre ordinateur :
```bash
cd mobile
npm ci
EXPO_PUBLIC_API_URL=https://<api>.onrender.com/api/v1 npm run web
```

Le site permet : voir les cagnottes, donner, créer un compte, créer une cagnotte, suivre les dons,
demander un retrait. Une photo peut être ajoutée à la création d'une cagnotte (JPEG, PNG ou WebP, 8 Mo au plus) ;
cela nécessite Cloudflare R2 (étape 3). Pas encore disponibles : modification d'une cagnotte existante,
vérification d'identité, actualités à publier.

## 5. SMS gratuits avec textbee
Le SMS part d'un téléphone Android équipé d'une **carte SIM du Niger**. La plateforme est gratuite,
mais votre opérateur facture les SMS selon le forfait de la SIM.

1. Créer un compte sur https://textbee.dev.
2. Sur un téléphone Android 7 ou plus, installer l'application depuis https://textbee.dev/download
   et accorder les permissions SMS (Android 15 : autoriser d'abord les « paramètres restreints »).
3. Lier le téléphone, puis dans le tableau de bord **Generate API Key** (affichée une seule fois)
   et copier le **Device ID**.
4. Laisser le téléphone chargé, connecté à Internet, et désactiver l'économie de batterie pour l'application.
5. **Retirer d'abord les données de démonstration** (étape 7), car leurs numéros peuvent appartenir à de vraies personnes.
6. Dans Render → `taimako-api` → **Environment** : `SMS_PROVIDER=textbee`, renseigner la clé et le Device ID, enregistrer.

Chaque don confirmé envoie jusqu'à 2 SMS, soit environ 25 dons par jour et 150 par mois au maximum.
Les messages transitent par les serveurs de textbee.

## 6. Application mobile
Dans `mobile/src/api/client.js` :
```js
export const API_BASE = 'https://taimako-api.onrender.com/api/v1';
```
```bash
cd mobile
npm install
npx expo start
```

## 7. Avant l'ouverture au public
1. Dans Neon → SQL Editor, exécuter :
```sql
TRUNCATE sms_logs, payouts, donations, campaign_updates, campaigns, kyc_documents, users RESTART IDENTITY CASCADE;
```
(efface **tous** les comptes et cagnottes ; les catégories restent).
2. Créer votre compte via `POST /api/v1/auth/register`, puis le passer administrateur :
```sql
UPDATE users SET is_staff = true WHERE phone = '+227XXXXXXXX';
```
3. Adapter les intégrations Nita et Airtel à la documentation officielle, et remplacer les codes USSD
   fictifs de Moov, Zamani, Bukata et Al Izza.
4. Vérifier le cadre légal de la collecte de fonds pour des tiers (BCEAO) et de la protection des données.

## Dépannage
| Symptôme | À vérifier |
|---|---|
| Erreur `P3005` au démarrage | la structure a été créée sans la table `_prisma_migrations` : repartir d'une base vide avec le script |
| `relation already exists` dans Neon | le script a déjà été exécuté |
| SMS non reçus | table `sms_logs` (colonnes `status`, `error`), téléphone allumé, quota textbee, crédit de la SIM |
