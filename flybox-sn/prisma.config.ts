// Configuration de la CLI Prisma 7 (migrations, generate, seed).
// La CLI utilise la connexion DIRECTE Neon (sans pooler), recommandée pour
// les migrations. L'application, elle, utilise DATABASE_URL (poolée).
import "dotenv/config";
import { defineConfig } from "prisma/config";

const migrationUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Valeur factice uniquement pour `prisma generate` sans base configurée.
    url: migrationUrl ?? "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
