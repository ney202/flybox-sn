# FLYBOX SN — Rapport de livraison

Document de synthèse du projet, conforme à la **Partie 23 — Livrables attendus**.

---

## 1. Diagnostic initial

Le projet a été **développé intégralement** sur la base du cahier des charges (aucun code
source antérieur n'était disponible dans l'environnement de travail). Le diagnostic a donc
porté sur les **contraintes techniques imposées** plutôt que sur un code existant :

- Cible : boutique e-commerce professionnelle **FLYBOX SN** (équipements Internet / Wi-Fi /
  technologie), marché sénégalais, devise **XOF**.
- Pile imposée : **Next.js + TypeScript + PostgreSQL (Neon) + Prisma**.
- Problème technique prioritaire : **mise en veille de Neon** (offre gratuite) et réveil
  automatique fiable sans intervention du visiteur.

### Choix de version Prisma (Partie 1 & 16)

La version de Prisma a été choisie et vérifiée avant toute configuration : **Prisma 7.10.1**.
Ce choix est cohérent avec un déploiement **serverless + Neon** :
- Prisma 7 utilise un **driver adapter** (`@prisma/adapter-pg`) : pas de moteur binaire au
  runtime, démarrage à froid plus rapide.
- La configuration est adaptée à cette version (voir `prisma.config.ts`, `src/lib/db.ts`) et
  **n'applique pas** une configuration Prisma 6 à un projet Prisma 7.

> Si vous disposiez déjà d'un projet en **Prisma 6**, ce code est transposable sans changer le
> modèle de données ; seuls `src/lib/db.ts`, `prisma.config.ts` et l'en-tête de `schema.prisma`
> diffèrent entre les deux versions. Signalez-le si une version Prisma 6 est requise.

## 2. Problèmes traités / exigences couvertes

| Partie | Exigence | État |
|---|---|---|
| 2 | Identité **FLYBOX SN** partout, zéro « Aurora Boutique » | ✅ |
| 3 | 4 catégories + sous-catégories, entièrement administrables | ✅ |
| 4 | Direction artistique premium (palette officielle) | ✅ |
| 5 | Page d'accueil complète (bannière, catégories, nouveautés, promos, avantages) | ✅ |
| 6 | Catalogue dynamique (recherche, filtres, tris, pagination) | ✅ |
| 7 | Espace admin sécurisé + tableau de bord | ✅ |
| 8 | Formulaire produit (prix promo validé, % calculé, brouillon/publié) | ✅ |
| 9 | Photos & vidéos (stockage externe, ordre, photo principale) | ✅ |
| 10 | FAQ produit (max 5, 6ᵉ refusée, accordéon public) | ✅ |
| 11 | Fiche produit (galerie, vidéo, FAQ, similaires, URL lisible) | ✅ |
| 12 | Panier + commande sans compte (tél. SN validé, récap, recalcul serveur) | ✅ |
| 13 | Paiements Wave / Orange Money / livraison (configurables, preuve ≠ payé) | ✅ |
| 14 | Gestion commandes & livraisons (statuts, historique, zones/frais) | ✅ |
| 15 | Pied de page + coordonnées administrables (WhatsApp `wa.me`, réseaux) | ✅ |
| 16 | **Réveil automatique Neon** (retry, backoff, idempotence) | ✅ |
| 17 | UX pendant le réveil (chargement élégant, réessai, aucune fuite technique) | ✅ |
| 18 | Vérification pages & routes API (gestion commune des erreurs) | ✅ |
| 19 | Modèle de données Prisma (montants entiers, index, intégrité) | ✅ |
| 20 | Sécurité (auth, hachage, sessions, autorisations, validation, rate-limit) | ✅ |
| 21 | SEO & performances (métadonnées, sitemap, robots, données structurées) | ✅ |
| 22 | Tests réels documentés | ✅ (voir §9) |

## 3. Architecture & fichiers créés

~106 fichiers source. Arborescence principale :

```
prisma/schema.prisma          Modèle de données (20 modèles, XOF en entiers)
prisma/migrations/            Migration initiale (générée par le moteur Prisma)
prisma/seed.ts                Données initiales (catégories, moyens de paiement, admin)

src/lib/
  db.ts                       Client Prisma 7 singleton + pool Neon maîtrisé
  db-retry.ts                 dbRead() : détection d'erreurs temporaires + backoff
  auth.ts                     Sessions httpOnly révocables, bcrypt, requireAdmin()
  validation.ts               Schémas Zod (produits, commande, paiement, livraison…)
  pricing.ts                  Calcul AUTORITAIRE des montants (serveur)
  orders.ts                   Création de commande idempotente + décrément de stock
  storage.ts                  Cloudinary signé + vérification réelle des fichiers
  catalog.ts / shop.ts        Requêtes catalogue & paramètres boutique (cache + tags)
  phone.ts / format.ts        Téléphone SN, formats XOF, slugs
  rate-limit.ts / audit.ts    Limitation de débit + journal des opérations
  payments/providers.ts       Abstraction paiement (API Wave/OM : intégration future)

src/app/(shop)/               Site public (accueil, produits, catégories, panier,
                              commande, contact, CGV, confidentialité, loading/error)
src/app/admin/                Connexion + tableau de bord + produits, catégories,
                              commandes, paiements, livraison, modes de paiement,
                              coordonnées, paramètres généraux (+ actions serveur)
src/app/api/                  orders, cart/quote, orders/[n]/proof, admin/uploads,
                              webhooks/[provider], health
src/middleware.ts             Pré-filtre rapide des routes /admin
```

## 4. Migrations Prisma

- `prisma/migrations/20261210000000_init/migration.sql` — crée l'ensemble du schéma
  (20 tables, énumérations, index). Générée par le **moteur de schéma officiel Prisma**.
- Application : `npm run db:migrate:deploy`.
- Le schéma respecte la contrainte « montants en types entiers » (XOF sans décimales,
  jamais de flottants) et déclare les index nécessaires aux recherches fréquentes.
- Aucune opération destructive ; aucune table existante supprimée.

## 5. Variables d'environnement à vérifier

Voir `.env.example` (toutes commentées). Obligatoires :
`DATABASE_URL` (poolée), `DIRECT_URL` (directe), `NEXT_PUBLIC_SITE_URL`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`. Recommandées : `CLOUDINARY_*` (sinon médias par URL).
Réglages fins du réveil Neon : `DB_CONNECT_TIMEOUT_MS`, `DB_MAX_RETRIES`,
`DB_RETRY_BASE_DELAY_MS`, `DB_RETRY_DEADLINE_MS`, `DB_POOL_MAX`.

## 6. Commandes

```bash
# Installation
npm install

# Base de données
npm run db:migrate:deploy      # applique les migrations
npm run db:seed                # données initiales (idempotent)
npm run db:status              # état des migrations

# Développement / production
npm run dev
npm run build && npm start

# Qualité
npm run typecheck
npm run lint
```

## 7. Étapes de déploiement

1. Créer le projet Neon ; récupérer les URL **poolée** et **directe**.
2. Héberger le code (Vercel recommandé) et définir les variables d'environnement.
3. Build : `npm run build` · Start : `npm start`.
4. Migrations : `npm run db:migrate:deploy` (hook de déploiement ou manuel).
5. Seed (une fois) : `npm run db:seed`.
6. Se connecter à `/admin`, **changer le mot de passe**, configurer livraison, paiements,
   coordonnées, puis ajouter les produits réels.

## 8. Fonctionnalités nécessitant une configuration externe

| Élément | Nécessite | Sans configuration |
|---|---|---|
| Téléversement de photos/vidéos | compte **Cloudinary** (`CLOUDINARY_*`) | Ajout de médias par **URL `https://`** (fonctionne) |
| Paiement **automatique** Wave/Orange Money | accès **marchands officiels** + clés API | Mode **manuel** : affichage du numéro + vérification admin (fonctionne) |
| Notifications webhook de paiement | clés API + secrets de signature | Route `/api/webhooks/[provider]` renvoie `501` tant que non activée |
| E-mails transactionnels | *(non requis par le cahier des charges)* | — |

L'architecture de paiement (`src/lib/payments/providers.ts`,
`src/app/api/webhooks/[provider]/route.ts`) est **préparée** pour brancher les API officielles
(vérification de signature HMAC à temps constant, idempotence via `Payment.providerTxId` UNIQUE,
statuts de paiement séparés des statuts de commande).

## 9. Résultats réels des tests

Les tests ci-dessous ont été **réellement exécutés** sur une base **PostgreSQL** réelle
(instance locale servant de substitut à Neon pour les tests nécessitant un arrêt/réveil de la
base), build de **production** (`next build` + `next start`), automation navigateur **Playwright**
(desktop + mobile iPhone).

### 9.1 Identité visuelle & navigation — ✅
- « FLYBOX SN » présent partout ; **0 occurrence** d'« Aurora » dans tout le rendu.
- Palette officielle appliquée ; navigation desktop + menu mobile ; **aucun** défilement
  horizontal sur mobile ; **aucune** erreur JavaScript détectée.

### 9.2 Administration & produits — ✅
- Connexion refusée avec un mauvais mot de passe ; connexion réussie ensuite.
- Ajout produit : nom, description, catégorie, prix.
- Prix promo **≥** prix normal → **refusé** (client **et** serveur) ; promo valide →
  **% de réduction calculé** (ex. 45 000 → 39 000 = **-13 %**).
- 2 photos ajoutées ; **5 FAQ** ajoutées ; **6ᵉ FAQ refusée** (bouton désactivé **et**
  validation serveur « 5 questions maximum »).
- Publication, affichage dans le catalogue, puis **modification répercutée publiquement**.

### 9.3 Commandes & paiements — ✅
- Ajout au panier, **modification des quantités**, recalcul du sous-total.
- Mode **Orange Money désactivé → absent** du tunnel ; Wave + livraison proposés.
- Téléphone non sénégalais **refusé** ; frais de livraison affichés avant confirmation ;
  **récapitulatif** avant validation.
- Commande créée avec **numéro unique** (`FBX-AAMMJJ-XXXXXX`).
- Instructions **Wave** : numéro, bénéficiaire, **montant exact** affichés.
- Envoi d'une référence → statut **« À vérifier »** (jamais « Payé » automatiquement).
- **Vérification manuelle** admin → paiement **« Payé »** → commande **« Confirmée »**
  automatiquement ; passage à **« Expédiée »** + **historique** horodaté.

### 9.4 Réveil Neon (Partie 16/17) — ✅
- **Connexion normale** : OK.
- **Base arrêtée** puis **redémarrée 4 s après la visite** : la page a **attendu** puis
  **affiché les produits** (durée ≈ 5 s), **sans** écran d'erreur — réveil géré par les
  nouvelles tentatives avec backoff (traces serveur : « réussie après 4 tentative(s) »).
- **Base indisponible durablement** : `/api/health` → `503` ; `/api/cart/quote` → `503`
  avec message clair ; **page Contact** (sans données produit) **toujours affichée**.
- **UX** : message « Initialisation du serveur, veuillez patienter… », écran **« Réessayer »**
  avec **nouvelle tentative automatique** (compte à rebours), **reprise sans rechargement**
  de la page, bouton de réessai manuel fonctionnel.
- **Aucune boucle** de reconnexion après rétablissement.
- **Aucune fuite** d'information (`postgres`, port, `prisma`, mot de passe, trace) dans les
  réponses au visiteur ; les secrets sont masqués dans les journaux serveur.

### 9.5 Sécurité & robustesse — ✅
- API admin sans session → **401** ; page de suivi sans/with mauvais jeton → contenu **non**
  exposé ; webhook sans intégration → **501**.
- **Idempotence** : 5 envois simultanés d'une même commande → **1 seule** commande en base ;
  double envoi → même commande renvoyée (`existing: true`).
- Montants **recalculés côté serveur** (les prix envoyés par le client sont ignorés).
- Mode de paiement désactivé → commande refusée côté serveur.

### 9.6 Qualité
- `npm run typecheck` : **0 erreur** · `npm run lint` : **0 erreur** · `npm run build` : **OK**.

## 10. Tests restant à effectuer dans votre environnement

Honnêtement signalés (non réalisables ici sans vos accès) :
- **Mise en veille réelle de Neon** (délai d'inactivité propre à l'offre gratuite) : le
  comportement a été validé par **arrêt/réveil réel d'une base PostgreSQL**, substitut fidèle,
  mais le délai exact de réveil Neon dépend de votre instance.
- **Téléversement Cloudinary réel** : nécessite vos clés `CLOUDINARY_*`.
- **Paiements via API officielles** Wave/Orange Money : nécessitent vos accès marchands.
- **Déploiement** sur votre hébergeur et tests de charge en conditions réelles.

---

*Projet livré prêt à configurer et déployer. Après déploiement, pensez à changer le mot de
passe administrateur et à renseigner livraison, paiements et coordonnées avant d'ajouter vos
produits réels.*
