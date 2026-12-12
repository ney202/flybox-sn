# FLYBOX SN — Rapport d'audit et de sécurisation

Document de synthèse de l'audit de sécurité et des renforcements appliqués.
Les tests décrits en §8 ont été **réellement exécutés** sur un build de production
(`next build` + `next start`) avec une base PostgreSQL réelle et l'automatisation
navigateur Playwright (codes TOTP générés pour de vrai).

---

## 1. Environnement analysé

- Next.js **15.5.29**, React 19, TypeScript — Prisma **7.10.1** (driver `@prisma/adapter-pg`) — PostgreSQL/Neon.
- Aucune technologie remplacée, aucune fonctionnalité supprimée, aucune donnée réinitialisée.
- Migration **additive uniquement** (aucune colonne/table supprimée) : `20261211000000_security_hardening`.

## 2. Diagnostic initial (points déjà solides)

L'application partait déjà d'une base saine : sessions httpOnly stockées hachées et
révocables, routes admin protégées côté serveur (middleware + `requireAdmin`), validation
Zod stricte, montants recalculés serveur, commandes idempotentes, preuve de paiement ≠
« payé » (vérification manuelle tracée), upload vérifié par signature d'octets, accès aux
commandes par jeton secret, journal d'audit.

## 3. Vulnérabilités / faiblesses identifiées et corrigées

| # | Faiblesse | Correction appliquée |
|---|-----------|----------------------|
| 1 | Hachage bcrypt (coût 12) | **Argon2id** (OWASP) via `hash-wasm`, avec compatibilité bcrypt + **re-hachage automatique** à la connexion |
| 2 | Pas de 2ᵉ facteur | **2FA TOTP** (RFC 6238) : QR code, secret **chiffré AES-256-GCM** au repos, **codes de récupération** à usage unique (hachés) |
| 3 | Connexion par e-mail seul | **username unique** + connexion par username **ou** e-mail |
| 4 | Limitation de connexion basique | **Temporisation progressive** + **verrouillage** (par IP et par identifiant) |
| 5 | Énumération possible | Message **générique** unique + hachage factice à temps constant (identifiant inexistant indiscernable) |
| 6 | Pas de ré-authentification | **Step-up** : mot de passe exigé pour changer identifiant/e-mail/mot de passe, activer/désactiver la 2FA, régénérer les codes |
| 7 | Révocation de session limitée | Invalidation de **toutes les autres sessions** au changement de mot de passe ; gestion + révocation des sessions dans l'UI |
| 8 | Récupération de compte absente | **Jeton** aléatoire 256 bits, **haché (SHA-256)**, **usage unique**, expirant en 1 h, via commande serveur |
| 9 | Politique de mot de passe absente | **≥ 12 caractères**, ≥ 3 classes, refus des termes courants/prévisibles |
| 10 | En-têtes de sécurité partiels | Ajout **CSP**, **HSTS**, X-Frame-Options `DENY`, Permissions-Policy renforcée |
| 11 | Abus possible du corps des requêtes API | **Borne de taille** avant parsing (413) sur les routes JSON |
| 12 | Dépendance `postcss` signalée | Mise à jour vers la dernière 8.x |

## 4. Fichiers ajoutés / modifiés (principaux)

**Nouveaux**
```
src/lib/password.ts        Argon2id (+ compat bcrypt, politique, needsRehash)
src/lib/crypto.ts          AES-256-GCM, HMAC jetons signés, sha256, comparaison constante
src/lib/totp.ts            TOTP + QR + codes de récupération
src/lib/bruteforce.ts      Temporisation progressive + verrouillage
src/lib/reset.ts           Jetons de réinitialisation (hachés, usage unique)
src/app/admin/actions/account.ts   Mot de passe, username, e-mail, 2FA, sessions (step-up)
src/app/admin/actions/reset.ts     Consommation du jeton de réinitialisation
src/app/admin/(panel)/securite/    Espace « Sécurité du compte »
src/components/admin/security/     Formulaires identifiants, panneau 2FA, sessions
src/app/admin/recuperation/        Pages de récupération (+ /[token])
scripts/admin.ts           CLI : create / list / reset-password / disable-2fa
prisma/migrations/20261211000000_security_hardening/
```
**Modifiés** : `src/lib/auth.ts` (Argon2id, username, révocation, step-up), `src/app/admin/actions/auth.ts` (connexion 2 étapes + anti-bruteforce + 2FA), `src/app/admin/connexion/LoginForm.tsx` (étape 2FA), `src/middleware.ts` (récupération publique), `next.config.ts` (CSP/HSTS), `prisma/schema.prisma`, `prisma/seed.ts`, `src/app/api/{orders,cart/quote,admin/uploads}` (borne de taille), `src/app/admin/(panel)/parametres/page.tsx`.

## 5. Migration

`20261211000000_security_hardening` — **additive** : colonnes `User.username` (unique),
`twoFactorEnabled/Secret/ActivatedAt`, `passwordChangedAt` ; tables `RecoveryCode`,
`PasswordResetToken`. Remplissage automatique du `username` des comptes existants (dérivé
de l'e-mail) **avant** l'index unique. Aucune donnée supprimée.
Application : `npm run db:migrate:deploy` (ou `npm run db:setup`).

## 6. Variables d'environnement à configurer

- **`AUTH_SECRET`** (nouveau, **obligatoire**) : chiffre le secret 2FA et signe les jetons
  internes. Générer : `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
  À définir chez l'hébergeur en production ; ne jamais committer.
- `ADMIN_USERNAME` (nouveau, recommandé) pour la création du 1ᵉʳ admin.
- Rappels : `DATABASE_URL`/`DIRECT_URL`, `CLOUDINARY_*`. Voir `.env.example`.

## 7. Commandes

```bash
npm run db:setup              # migrations + données initiales
npm run admin:create          # 1er admin (mot de passe fort généré si ADMIN_PASSWORD vide)
npm run admin:list            # liste les comptes (sans secret)
npm run admin:reset-password -- <username|email>   # lien de réinitialisation (1 h, usage unique)
npm run admin:disable-2fa -- <username|email>      # secours en cas de perte du téléphone
```

## 8. Tests réellement exécutés et résultats

Build de production, base PostgreSQL réelle, Playwright (desktop) + codes TOTP réels + cURL.

**Authentification & 2FA — 16/16 ✅**
1. Visiteur non connecté redirigé vers la connexion.
2. Mauvais mot de passe refusé (message générique).
3. Anti-énumération : identifiant inexistant → **même** message.
4. Connexion par **nom d'utilisateur**. 5. Connexion par **e-mail**.
6. Changement de mot de passe refusé si mot de passe actuel faux (**step-up**).
7. Politique de mot de passe appliquée (mot de passe faible refusé).
8. Activation 2FA : QR + secret générés. 9. **10 codes de récupération** affichés (une fois).
10. 2FA marquée activée. 11. Connexion exige le code TOTP après le mot de passe.
12. Connexion réussie avec **TOTP valide**. 13. Connexion via **code de récupération**.
14. Code de récupération **à usage unique** (réutilisation refusée).
15. Session courante listée. 16. **Secret 2FA jamais ré-exposé** après activation.

**Récupération, unicité, force brute — ✅**
- Politique appliquée sur la réinitialisation (mot de passe faible refusé).
- Réinitialisation réussie ; **jeton à usage unique** (réutilisation refusée) ;
  **ancien mot de passe invalidé**, nouveau fonctionnel.
- **Unicité** du username et de l'e-mail (collisions refusées) ; changement valide accepté.
- **Force brute** : verrouillage progressif déclenché après échecs répétés (« Trop de tentatives »).

**API / secrets / en-têtes — ✅**
- `POST /api/admin/uploads` sans session → **401**.
- Corps de requête surdimensionné → **413** (borne avant parsing) ; corps normal → 200.
- Aucune fuite (`passwordHash`, `twoFactorSecret`, `AUTH_SECRET`, URL SSL) dans les réponses.
- En-têtes présents : **Content-Security-Policy, Strict-Transport-Security**, X-Content-Type-Options,
  X-Frame-Options `DENY`, Referrer-Policy, Permissions-Policy ; `/admin/*` en `noindex`.

**Non-régression e-commerce — ✅**
- Pages publiques (accueil, catalogue, catégories, fiche, panier, commande, CGV, confidentialité,
  sitemap, robots) → **200** ; `/api/cart/quote` normal → 200 ; `/admin/securite` sans session → 307.
- Qualité : `tsc --noEmit`, `eslint`, `next build` → **sans erreur**.

## 9. Protections restant à configurer côté hébergeur / exploitation

Honnêtement signalées (hors périmètre du code, à activer par vous) :
- **`AUTH_SECRET`** et les variables secrètes à définir dans l'hébergeur (jamais dans le dépôt).
- **HTTPS** obligatoire en production (HSTS n'a d'effet qu'en HTTPS ; cookies `Secure`).
- **Sauvegardes PostgreSQL** : activer les sauvegardes Neon (ou `pg_dump` planifié) et
  **tester une restauration**. Ne jamais lancer de migration destructive sans sauvegarde.
- **E-mail transactionnel** (facultatif) : brancher un fournisseur pour une réinitialisation
  en self-service par e-mail (le mécanisme de jeton haché est déjà prêt).
- **Intégration API Wave/Orange Money** : à activer avec les accès marchands officiels
  (vérification de signature et idempotence déjà prévues côté code).
- **Audit des dépendances** : `npm audit` signale des avis sur des dépendances de *build/CLI*
  (non exposées au visiteur). **Ne pas** lancer `npm audit fix --force` (casse Prisma/Next).

---

*Rien n'a été supprimé ni réinitialisé. Le compte administrateur existant est préservé ;
les hachages bcrypt éventuels sont migrés vers Argon2id à la première connexion.*
