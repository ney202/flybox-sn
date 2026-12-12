import { z } from "zod";
import { isValidSenegalPhone } from "./phone";

/** Texte nettoyé : trim + suppression des caractères de contrôle. */
const clean = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().max(max));

const optionalClean = (max: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((s) => (s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().max(max))
    .transform((s) => (s === "" ? null : s));

const httpsUrl = z
  .string()
  .trim()
  .url("URL invalide")
  .refine((u) => /^https:\/\//i.test(u), "L'URL doit commencer par https://");

const optionalHttpsUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((s) => (s ?? "").trim())
  .refine((s) => s === "" || /^https:\/\/[^\s]+$/i.test(s), "L'URL doit commencer par https://")
  .transform((s) => (s === "" ? null : s));

/** Montant XOF : entier positif (accepte "25 000"). */
export const xofAmount = z.preprocess(
  (v) => (typeof v === "string" ? Number(v.replace(/[\s  ]/g, "")) : v),
  z.number({ invalid_type_error: "Montant invalide" }).int("Montant entier attendu (FCFA)").min(0).max(1_000_000_000),
);

const optionalXof = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? Number(v.replace(/[\s  ]/g, "")) : v),
  z.number({ invalid_type_error: "Montant invalide" }).int().min(0).max(1_000_000_000).nullable(),
);

export const MAX_FAQ = 5;
export const MAX_IMAGES = 12;
export const MAX_VIDEOS = 4;

const imageInput = z.object({
  url: httpsUrl,
  storageId: optionalClean(300),
  alt: optionalClean(200),
  mimeType: optionalClean(60),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  bytes: z.number().int().positive().nullable().optional(),
});

const videoInput = z.object({
  source: z.enum(["UPLOAD", "YOUTUBE", "VIMEO"]),
  url: httpsUrl,
  storageId: optionalClean(300),
  posterUrl: optionalHttpsUrl,
  title: optionalClean(200),
  mimeType: optionalClean(60),
  bytes: z.number().int().positive().nullable().optional(),
});

const faqInput = z.object({
  question: clean(300).pipe(z.string().min(3, "Question trop courte")),
  answer: clean(3000).pipe(z.string().min(1, "Réponse obligatoire")),
});

const variantInput = z.object({
  id: z.string().optional(),
  name: clean(120).pipe(z.string().min(1, "Nom de variante obligatoire")),
  sku: optionalClean(80),
  price: optionalXof,
  stock: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).nullable()),
  isActive: z.boolean().default(true),
});

export const productSchema = z
  .object({
    name: clean(160).pipe(z.string().min(2, "Le nom du produit est obligatoire")),
    slug: optionalClean(90),
    description: clean(20_000),
    shortDescription: optionalClean(300),
    categoryId: z.string().min(1, "La catégorie est obligatoire"),
    price: xofAmount.refine((n) => n > 0, "Le prix normal doit être supérieur à 0"),
    salePrice: optionalXof,
    availability: z.enum(["IN_STOCK", "OUT_OF_STOCK", "ON_ORDER"]),
    stock: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).max(1_000_000).nullable()),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    metaTitle: optionalClean(70),
    metaDescription: optionalClean(170),
    images: z.array(imageInput).max(MAX_IMAGES, `${MAX_IMAGES} photos maximum`),
    primaryIndex: z.number().int().min(0).default(0),
    videos: z.array(videoInput).max(MAX_VIDEOS, `${MAX_VIDEOS} vidéos maximum`),
    faqs: z.array(faqInput).max(MAX_FAQ, `${MAX_FAQ} questions maximum`),
    variants: z.array(variantInput).max(30),
  })
  .superRefine((p, ctx) => {
    if (p.salePrice !== null && p.salePrice !== undefined) {
      if (p.salePrice <= 0) ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Le prix promotionnel doit être supérieur à 0" });
      else if (p.salePrice >= p.price)
        ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Le prix promotionnel doit être strictement inférieur au prix normal" });
    }
    if (p.images.length > 0 && p.primaryIndex >= p.images.length) {
      ctx.addIssue({ code: "custom", path: ["primaryIndex"], message: "Photo principale invalide" });
    }
  });
export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: clean(100).pipe(z.string().min(2, "Nom obligatoire")),
  slug: optionalClean(90),
  description: optionalClean(500),
  imageUrl: optionalHttpsUrl,
  parentId: optionalClean(40),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const cartItemSchema = z.object({
  productId: z.string().min(1).max(40),
  variantId: z.string().max(40).nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(99),
});

export const cartQuoteSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  deliveryZoneId: z.string().max(40).nullable().optional(),
});

export const orderSchema = z.object({
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "Clé invalide"),
  items: z.array(cartItemSchema).min(1, "Votre panier est vide").max(50),
  customerName: clean(120).pipe(z.string().min(3, "Indiquez votre nom complet")),
  customerPhone: clean(30).refine(isValidSenegalPhone, "Numéro sénégalais invalide (ex. 77 123 45 67)"),
  addressLine: clean(300).pipe(z.string().min(4, "Indiquez votre adresse de livraison")),
  city: clean(120).pipe(z.string().min(2, "Indiquez votre ville ou commune")),
  notes: optionalClean(1000),
  deliveryZoneId: z.string().min(1, "Choisissez une zone de livraison").max(40),
  paymentMethod: z.enum(["CASH_ON_DELIVERY", "WAVE", "ORANGE_MONEY"], { message: "Choisissez un mode de paiement" }),
});
export type OrderInput = z.infer<typeof orderSchema>;

export const paymentConfigSchema = z.object({
  code: z.enum(["CASH_ON_DELIVERY", "WAVE", "ORANGE_MONEY"]),
  label: clean(80).pipe(z.string().min(2)),
  isEnabled: z.boolean(),
  phoneNumber: optionalClean(30).refine((v) => v === null || isValidSenegalPhone(v), "Numéro sénégalais invalide"),
  beneficiaryName: optionalClean(120),
  instructions: optionalClean(1500),
  allowProof: z.boolean(),
});

export const deliveryZoneSchema = z.object({
  name: clean(100).pipe(z.string().min(2, "Nom obligatoire")),
  region: optionalClean(80),
  type: z.enum(["DELIVERY", "PICKUP"]),
  fee: xofAmount,
  freeFrom: optionalXof,
  delay: optionalClean(80),
  description: optionalClean(400),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const shopContactSchema = z.object({
  shopName: clean(60).pipe(z.string().min(2)),
  tagline: optionalClean(120),
  description: optionalClean(600),
  email: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((s) => (s ?? "").trim())
    .refine((s) => s === "" || z.string().email().safeParse(s).success, "E-mail invalide")
    .transform((s) => (s === "" ? null : s)),
  phone: optionalClean(30).refine((v) => v === null || isValidSenegalPhone(v), "Numéro sénégalais invalide"),
  whatsapp: optionalClean(30).refine((v) => v === null || /^\+?[\d\s]{8,20}$/.test(v), "Numéro WhatsApp invalide"),
  address: optionalClean(300),
  openingHours: optionalClean(200),
});

export const socialLinkSchema = z.object({
  id: z.string().optional(),
  platform: z.enum(["TIKTOK", "INSTAGRAM", "FACEBOOK", "YOUTUBE", "X", "LINKEDIN", "OTHER"]),
  label: optionalClean(60),
  url: httpsUrl,
  isEnabled: z.boolean(),
});

export const generalSettingsSchema = z.object({
  manageStock: z.boolean(),
  announcement: optionalClean(200),
  seoTitle: optionalClean(70),
  seoDescription: optionalClean(170),
  cgvContent: optionalClean(30_000),
  privacyContent: optionalClean(30_000),
});

export function firstError(err: z.ZodError): string {
  const issue = err.issues[0];
  return issue?.message ?? "Données invalides";
}
