# FLYBOX SN — Boutique e-commerce

Boutique en ligne spécialisée dans les équipements Internet, les solutions Wi-Fi et
les produits technologiques, pour le marché sénégalais (devise **XOF / FCFA**).

- **Framework** : Next.js 15 (App Router) + React 19 + TypeScript
- **Base de données** : PostgreSQL (Neon) via **Prisma 7** (driver `@prisma/adapter-pg`)
- **Style** : Tailwind CSS 3 — identité bleu nuit `#101C2C` / bleu profond `#172B46` / orange `#FF7900`
- **Médias** : Cloudinary (photos, vidéos, preuves de paiement)
- **Paiements** : Paiement à la livraison, Wave, Orange Money (mode manuel vérifié,
  architecture prête pour les API officielles)

> **À lire aussi** : [`RAPPORT-DE-LIVRAISON.md`](./RAPPORT-DE-LIVRAISON.md) — diagnostic,
> liste des fichiers, migrations, résultats réels des tests et points nécessitant une
> configuration externe.

---

## 1. Prérequis

- **Node.js ≥ 20.9** (recommandé 20 LTS ou 22)
- Un projet **Neon** (PostgreSQL) — offre gratuite suffisante
- Un compte **Cloudinary** (gratuit) pour les photos/vidéos (facultatif au démarrage :
  sans lui, l'ajout de médias se fait par URL `https://`)

## 2. Installation

```bash
npm install
cp .env.example .env     # puis renseigner les valeurs (voir section 3)
```

## 3. Variables d'environnement (`.env`)

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | URL **poolée** Neon (hôte `-pooler`), utilisée par l'application |
| `DIRECT_URL` | URL **directe** Neon (sans `-pooler`), utilisée par les migrations |
| `AUTH_SECRET` | **Obligatoire** — chiffre le secret 2FA et signe les jetons internes. Générer : `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `NEXT_PUBLIC_SITE_URL` | URL publique du site (SEO, sitemap) |
| `ADMIN_EMAIL` / `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Premier compte admin (créé par le seed / `admin:create`) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Stockage des médias |
| `DB_*` | Réglages fins du réveil Neon (valeurs par défaut raisonnables) |

Toutes les variables sont documentées dans **`.env.example`**.

### Récupérer les URL Neon

Dans la console Neon → **Connect** :
- **Avec** « Connection pooling » coché → `DATABASE_URL` (contient `-pooler`)
- **Sans** → `DIRECT_URL`

## 4. Base de données

> ⚠️ **Ordre important** : il faut **créer les tables (migration) AVANT** de lancer le seed.
> Sinon vous obtiendrez l'erreur `P2021 — The table public.XXX does not exist`.

Le plus simple — une seule commande qui fait les deux dans le bon ordre :

```bash
npm run db:setup     # = migrate deploy (crée les tables) PUIS seed (données initiales)
```

Ou en deux étapes explicites :

```bash
npm run db:migrate:deploy   # 1) applique les migrations → crée les 20 tables
npm run db:seed             # 2) catégories, modes de paiement, compte admin
```

- Le seed est **idempotent** : il n'écrase jamais les données existantes et peut être relancé.
- Il ne crée **aucun faux produit** ni fausse donnée commerciale.
- La première exécution d'une commande `prisma migrate` télécharge une fois le moteur de
  migration (quelques Mo) — réseau requis, normal.

> ℹ️ L'avertissement `SECURITY WARNING: The SSL modes 'prefer', 'require'…` est **sans gravité** :
> il provient du pilote PostgreSQL et signale un simple changement de comportement à venir.
> La connexion fonctionne normalement. Pour le faire disparaître, vous pouvez écrire
> `sslmode=verify-full` à la fin de vos URL Neon (recommandé) au lieu de `sslmode=require`.

## 5. Lancer

```bash
npm run dev      # développement : http://localhost:3000
# ou
npm run build && npm start   # production
```

- Boutique : `http://localhost:3000`
- Administration : `http://localhost:3000/admin` (identifiants du seed)

## 6. Scripts

| Script | Action |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | `prisma generate` + build de production |
| `npm start` | Serveur de production |
| `npm run lint` / `npm run typecheck` | Qualité du code |
| `npm run db:migrate:dev` | Créer/appliquer une migration (développement) |
| `npm run db:migrate:deploy` | Appliquer les migrations (production) |
| `npm run db:seed` | Données initiales |
| `npm run db:status` | État des migrations |
| `npm run admin:create` | Créer le 1ᵉʳ admin (mot de passe fort généré si `ADMIN_PASSWORD` vide) |
| `npm run admin:list` | Lister les comptes admin (sans secret) |
| `npm run admin:reset-password -- <id>` | Lien de réinitialisation à usage unique (1 h) |
| `npm run admin:disable-2fa -- <id>` | Désactiver la 2FA (secours perte du téléphone) |

## 7. Premiers pas dans l'administration

1. Connectez-vous à `/admin` (nom d'utilisateur **ou** e-mail + mot de passe).
2. **Sécurité du compte** (`/admin/securite`) : activez la **double authentification (2FA)**,
   changez votre mot de passe, gérez vos sessions. Fortement recommandé dès la 1ʳᵉ connexion.
3. **Livraison** : créez au moins une zone (ex. Dakar) avec ses frais.
4. **Paramètres de paiement** : activez Wave et/ou Orange Money (en renseignant le numéro)
   et/ou le paiement à la livraison.
5. **Coordonnées boutique** : téléphone, WhatsApp, réseaux sociaux.
6. **Produits → Ajouter un produit** : infos, photos, vidéos, FAQ (max 5), puis *Publier*.

> **Sécurité** : voir **`RAPPORT-DE-SECURITE.md`** (Argon2id, 2FA, anti-force-brute,
> récupération de compte, CSP/HSTS, tests réalisés). Mot de passe oublié → `/admin/recuperation`
> ou `npm run admin:reset-password`.

Tant qu'aucune zone de livraison active ni aucun mode de paiement n'est configuré,
la commande en ligne reste volontairement fermée (un message l'indique).

## 8. Déploiement

Compatible avec tout hébergeur Node/Next.js (Vercel recommandé) :

1. Poussez le code sur votre dépôt Git.
2. Définissez les variables d'environnement (section 3) chez l'hébergeur.
3. **Build command** : `npm run build` — **Start** : `npm start`.
4. Appliquez les migrations : `npm run db:migrate:deploy` (ou via un hook de déploiement).
5. Lancez le seed une seule fois : `npm run db:seed`.

Voir `RAPPORT-DE-LIVRAISON.md` §« Étapes de déploiement » pour le détail.

## 9. Structure du projet

```
flybox-sn/
├── prisma/
│   ├── schema.prisma            # modèle de données (XOF en entiers)
│   ├── migrations/              # migration initiale
│   └── seed.ts                  # données initiales (sans faux produits)
├── public/                      # icônes PWA
├── src/
│   ├── app/
│   │   ├── (shop)/              # site public (accueil, catalogue, fiche, panier, commande…)
│   │   ├── admin/              # espace administrateur sécurisé
│   │   ├── api/                # routes API (commandes, devis, uploads, webhooks, health)
│   │   ├── sitemap.ts / robots.ts / manifest.ts / opengraph-image.png
│   ├── components/             # UI (brand, layout, product, cart, checkout, admin, ui)
│   ├── lib/                    # db, retry Neon, auth, validation, pricing, orders, storage…
│   └── middleware.ts           # pré-filtre des routes /admin
├── .env.example
├── prisma.config.ts            # config CLI Prisma 7
└── next.config.ts
```

## 10. Dépannage

| Symptôme | Cause | Solution |
|---|---|---|
| `P2021 — The table public.XXX does not exist` | Migration non appliquée | `npm run db:setup` (ou `db:migrate:deploy` puis `db:seed`) |
| `P1001 … Can't reach database server at ep-xxx…` (sans `-pooler`) | L'hôte **direct** Neon est injoignable sur votre réseau | Mettre `DIRECT_URL` = votre URL **poolée** + `&pgbouncer=true` (voir `.env.example`, option B), puis `npm run db:setup` |
| `P1001` sur l'hôte poolé aussi | URL erronée ou base injoignable | Recopier les URL depuis la console Neon (bouton *Connect*) |
| `SECURITY WARNING … SSL modes` | Avertissement du pilote PostgreSQL | Sans gravité ; voir §4 pour le faire disparaître |
| `Module not found: @/generated/prisma` | Client Prisma non généré | `npm run db:generate` (ou relancer `npm install`) |
| Avertissement `eslint@9 … no longer supported` | Simple avis de version | Sans impact sur le fonctionnement |

## 11. Points clés techniques

- **Réveil Neon** : toute lecture passe par `dbRead()` (backoff exponentiel + jitter,
  nombre max de tentatives, budget total). La première requête réveille Neon ; aucune
  requête artificielle n'est envoyée pour le maintenir éveillé.
- **Commandes idempotentes** : clé d'idempotence + contrainte `UNIQUE` → aucun doublon
  en cas de double clic ou de reconnexion réseau.
- **Montants recalculés côté serveur** : prix, remises et frais envoyés par le navigateur
  ne sont jamais utilisés tels quels.
- **Paiement** : une preuve client ne marque jamais une commande « Payé » ;
  l'administrateur confirme manuellement.
- **Sécurité** : sessions httpOnly, mots de passe hachés (bcrypt), routes admin protégées
  côté serveur, limitation de débit, validation stricte (Zod), vérification réelle des
  fichiers téléversés, aucune information technique exposée au visiteur.
