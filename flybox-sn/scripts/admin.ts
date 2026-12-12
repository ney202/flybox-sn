/**
 * Gestion sécurisée des comptes administrateur en ligne de commande.
 * Aucune donnée existante n'est écrasée. Aucun identifiant n'est codé en dur.
 *
 *   npm run admin:create            Crée le 1er admin (depuis ADMIN_* ou mot de passe généré)
 *   npm run admin:list              Liste les comptes (sans secret)
 *   npm run admin:reset-password    Génère un lien de réinitialisation à usage unique
 *   npm run admin:disable-2fa       Désactive la 2FA (secours en cas de perte du téléphone)
 *
 * Exemples :
 *   npm run admin:reset-password -- patron
 *   npm run admin:disable-2fa -- admin@flyboxsn.com
 */
import "dotenv/config";
import { argon2id } from "hash-wasm";
import { createHash, randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL!, connectionTimeoutMillis: 20_000 }),
});

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const hashPassword = (password: string) =>
  argon2id({ password, salt: randomBytes(16), parallelism: 1, iterations: 3, memorySize: 19456, hashLength: 32, outputType: "encoded" });

function strongPassword(): string {
  // 24 caractères base64url : ~144 bits d'entropie.
  return randomBytes(18).toString("base64url");
}

async function findUser(identifier: string) {
  const id = identifier.trim().toLowerCase();
  return prisma.user.findFirst({ where: { OR: [{ email: id }, { username: id }] } });
}

async function create() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase() || undefined;
  if (!email) throw new Error("Définissez au moins ADMIN_EMAIL (et idéalement ADMIN_USERNAME) dans .env");
  if (username && !/^[a-z0-9_.-]{3,30}$/.test(username)) throw new Error("ADMIN_USERNAME invalide.");
  const existing = await prisma.user.findFirst({ where: { OR: [{ email }, ...(username ? [{ username }] : [])] } });
  if (existing) {
    console.log("• Un compte avec cet e-mail/username existe déjà — inchangé.");
    return;
  }
  let password = process.env.ADMIN_PASSWORD;
  let generated = false;
  if (!password) {
    password = strongPassword();
    generated = true;
  } else if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD doit contenir au moins 12 caractères.");
  }
  await prisma.user.create({
    data: { email, username, name: process.env.ADMIN_NAME || "Administrateur", passwordHash: await hashPassword(password), role: "ADMIN" },
  });
  console.log(`\n✔ Administrateur créé : ${email}${username ? ` (username : ${username})` : ""}`);
  if (generated) {
    console.log("\n  Mot de passe généré (affiché UNE SEULE FOIS, changez-le après connexion) :\n");
    console.log(`     ${password}\n`);
  }
}

async function list() {
  const users = await prisma.user.findMany({ select: { username: true, email: true, role: true, isActive: true, twoFactorEnabled: true, lastLoginAt: true }, orderBy: { createdAt: "asc" } });
  if (!users.length) return console.log("Aucun compte. Lancez `npm run admin:create`.");
  console.table(users.map((u) => ({ username: u.username ?? "—", email: u.email, role: u.role, actif: u.isActive, "2FA": u.twoFactorEnabled, "dernière connexion": u.lastLoginAt?.toISOString() ?? "jamais" })));
}

async function resetPassword() {
  const identifier = process.argv[3];
  if (!identifier) throw new Error("Usage : npm run admin:reset-password -- <username|email>");
  const user = await findUser(identifier);
  if (!user) {
    console.log("• Aucun compte trouvé pour cet identifiant.");
    return;
  }
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60_000) } }),
  ]);
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";
  console.log(`\n✔ Lien de réinitialisation (valable 1 heure, usage unique) pour ${user.email} :\n`);
  console.log(`     ${base}/admin/recuperation/${token}\n`);
  console.log("  Ouvrez ce lien dans votre navigateur pour choisir un nouveau mot de passe.\n");
}

async function disable2fa() {
  const identifier = process.argv[3];
  if (!identifier) throw new Error("Usage : npm run admin:disable-2fa -- <username|email>");
  const user = await findUser(identifier);
  if (!user) {
    console.log("• Aucun compte trouvé pour cet identifiant.");
    return;
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { twoFactorEnabled: false, twoFactorSecret: null, twoFactorActivatedAt: null } }),
    prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
  ]);
  console.log(`\n✔ 2FA désactivée pour ${user.email}. Reconfigurez-la après connexion.\n`);
}

const command = process.argv[2];
const run =
  command === "create" ? create
  : command === "list" ? list
  : command === "reset-password" ? resetPassword
  : command === "disable-2fa" ? disable2fa
  : null;

if (!run) {
  console.log("Commandes : create | list | reset-password | disable-2fa");
  process.exit(1);
}

run()
  .catch((e) => {
    console.error("✖", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
