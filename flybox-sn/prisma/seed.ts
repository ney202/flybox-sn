/**
 * Données initiales FLYBOX SN — sans aucun faux produit, faux prix,
 * fausse disponibilité ni faux avis.
 *
 * Crée (sans jamais écraser l'existant) :
 *  - le compte administrateur (ADMIN_EMAIL / ADMIN_PASSWORD),
 *  - les paramètres de la boutique,
 *  - les 4 catégories principales et leurs sous-catégories,
 *  - les 3 modes de paiement, DÉSACTIVÉS et sans numéro (à configurer).
 * Aucune zone de livraison n'est créée : les tarifs sont à définir par vous.
 *
 * Commande : npm run db:seed   (idempotent : peut être relancée sans risque)
 */
import "dotenv/config";
import { argon2id } from "hash-wasm";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// Hachage Argon2id (identique à src/lib/password.ts) pour le compte initial.
const hashPassword = (password: string) =>
  argon2id({ password, salt: randomBytes(16), parallelism: 1, iterations: 3, memorySize: 19456, hashLength: 32, outputType: "encoded" });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL!, connectionTimeoutMillis: 20_000 }),
});

const CATEGORIES: { name: string; slug: string; description: string; children: [string, string][] }[] = [
  {
    name: "Flybox et routeurs Wi-Fi",
    slug: "flybox-routeurs-wifi",
    description: "Routeurs 4G et 5G, Flybox Internet, modems, routeurs domestiques et professionnels, Wi-Fi de poche.",
    children: [
      ["Routeurs 4G et 5G", "routeurs-4g-5g"],
      ["Flybox Internet", "flybox-internet"],
      ["Modems Wi-Fi", "modems-wifi"],
      ["Routeurs domestiques", "routeurs-domestiques"],
      ["Routeurs professionnels", "routeurs-professionnels"],
      ["Wi-Fi de poche et hotspots", "wifi-de-poche-hotspots"],
    ],
  },
  {
    name: "Accessoires Wi-Fi",
    slug: "accessoires-wifi",
    description: "Répéteurs, extendeurs, amplificateurs de signal et accessoires réseau.",
    children: [
      ["Répéteurs et extendeurs Wi-Fi", "repeteurs-extendeurs-wifi"],
      ["Amplificateurs de signal", "amplificateurs-signal"],
      ["Accessoires réseau", "accessoires-reseau"],
    ],
  },
  {
    name: "Box TV Android",
    slug: "box-tv-android",
    description: "Android TV Box, boîtiers multimédias, télécommandes et accessoires compatibles.",
    children: [
      ["Android TV Box", "android-tv-box"],
      ["Boîtiers multimédias", "boitiers-multimedias"],
      ["Télécommandes et accessoires", "telecommandes-accessoires"],
    ],
  },
  {
    name: "Équipements technologiques",
    slug: "equipements-technologiques",
    description: "Gadgets électroniques, accessoires informatiques et outils numériques.",
    children: [
      ["Gadgets électroniques", "gadgets-electroniques"],
      ["Accessoires informatiques", "accessoires-informatiques"],
      ["Outils et accessoires numériques", "outils-accessoires-numeriques"],
    ],
  },
];

async function main() {
  // 1. Paramètres boutique
  await prisma.shopSettings.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      shopName: "FLYBOX SN",
      tagline: "Internet, Wi-Fi et technologie au Sénégal",
      description:
        "Flybox SN est votre boutique spécialisée en routeurs 4G/5G, Flybox, solutions Wi-Fi, box TV Android et équipements technologiques.",
    },
    update: {},
  });

  // 2. Catégories (créées seulement si absentes)
  for (const [i, c] of CATEGORIES.entries()) {
    const parent = await prisma.category.upsert({
      where: { slug: c.slug },
      create: { name: c.name, slug: c.slug, description: c.description, sortOrder: i },
      update: {},
    });
    for (const [j, [name, slug]] of c.children.entries()) {
      await prisma.category.upsert({
        where: { slug },
        create: { name, slug, parentId: parent.id, sortOrder: j },
        update: {},
      });
    }
  }

  // 3. Modes de paiement (désactivés, à configurer dans l'admin)
  const methods = [
    { code: "CASH_ON_DELIVERY" as const, label: "Paiement à la livraison", sortOrder: 0, allowProof: false,
      instructions: "Vous réglez le montant exact au livreur lors de la réception de votre commande." },
    { code: "WAVE" as const, label: "Wave", sortOrder: 1, allowProof: true, instructions: null },
    { code: "ORANGE_MONEY" as const, label: "Orange Money", sortOrder: 2, allowProof: true, instructions: null },
  ];
  for (const m of methods) {
    await prisma.paymentMethodConfig.upsert({ where: { code: m.code }, create: { ...m, isEnabled: false }, update: {} });
  }

  // 4. Administrateur initial (jamais écrasé s'il existe déjà)
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase() || undefined;
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12) throw new Error("ADMIN_PASSWORD doit contenir au moins 12 caractères.");
    if (username && !/^[a-z0-9_.-]{3,30}$/.test(username)) throw new Error("ADMIN_USERNAME invalide (3-30 car. : a-z 0-9 _ . -).");
    const exists = await prisma.user.findFirst({ where: { OR: [{ email }, ...(username ? [{ username }] : [])] } });
    if (!exists) {
      await prisma.user.create({
        data: { email, username, name: process.env.ADMIN_NAME || "Administrateur", passwordHash: await hashPassword(password), role: "ADMIN" },
      });
      console.log(`✔ Compte administrateur créé : ${email}${username ? ` (username : ${username})` : ""}`);
    } else {
      console.log(`• Compte administrateur déjà présent (inchangé).`);
    }
  } else {
    console.log("• ADMIN_EMAIL / ADMIN_PASSWORD non définis : aucun administrateur créé (utilisez `npm run admin:create`).");
  }
  console.log("✔ Données initiales en place.");
}

main()
  .catch((e) => {
    // Tables absentes → la migration n'a pas été appliquée avant le seed.
    if (e?.code === "P2021") {
      console.error(
        "\n✖ Les tables n'existent pas encore dans la base.\n" +
          "  Appliquez d'abord les migrations, puis relancez le seed :\n\n" +
          "    npm run db:migrate:deploy\n" +
          "    npm run db:seed\n\n" +
          "  (ou simplement : npm run db:setup)\n",
      );
    } else if (e?.code === "P1001" || e?.code === "P1000") {
      console.error(
        "\n✖ Connexion à la base impossible.\n" +
          "  Vérifiez DATABASE_URL / DIRECT_URL dans votre fichier .env.\n",
      );
    } else {
      console.error(e);
    }
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
