"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/format";
import { normalizeSenegalPhone } from "@/lib/phone";
import { SHOP_TAG } from "@/lib/shop";
import {
  categorySchema, deliveryZoneSchema, firstError, generalSettingsSchema, paymentConfigSchema, shopContactSchema, socialLinkSchema,
} from "@/lib/validation";
import type { FormState } from "./auth";

const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const str = (fd: FormData, k: string) => (fd.get(k) as string | null) ?? "";

function refreshPublic() {
  revalidateTag(SHOP_TAG);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- Catégories
export async function saveCategory(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(fd, "id") || null;
  const parsed = categorySchema.safeParse({
    name: str(fd, "name"), slug: str(fd, "slug"), description: str(fd, "description"), imageUrl: str(fd, "imageUrl"),
    parentId: str(fd, "parentId"), isActive: bool(fd, "isActive"), sortOrder: str(fd, "sortOrder") || 0,
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const c = parsed.data;
  if (id && c.parentId === id) return { error: "Une catégorie ne peut pas être sa propre parente." };
  if (c.parentId) {
    const parent = await prisma.category.findUnique({ where: { id: c.parentId }, select: { parentId: true } });
    if (!parent) return { error: "Catégorie parente introuvable." };
    if (parent.parentId) return { error: "Deux niveaux maximum : choisissez une catégorie principale comme parente." };
    if (id && (await prisma.category.count({ where: { parentId: id } })) > 0) return { error: "Cette catégorie a des sous-catégories : elle doit rester principale." };
  }
  let slug = slugify(c.slug || c.name);
  const clash = await prisma.category.findFirst({ where: { slug, ...(id ? { NOT: { id } } : {}) } });
  if (clash) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  const data = { name: c.name, slug, description: c.description, imageUrl: c.imageUrl, parentId: c.parentId, isActive: c.isActive, sortOrder: c.sortOrder };
  const saved = id ? await prisma.category.update({ where: { id }, data }) : await prisma.category.create({ data });
  await audit({ userId: admin.id, action: id ? "CATEGORY_UPDATED" : "CATEGORY_CREATED", entityType: "Category", entityId: saved.id, details: { name: saved.name, isActive: saved.isActive } });
  refreshPublic();
  return { ok: id ? "Catégorie mise à jour." : "Catégorie créée." };
}

export async function deleteCategory(id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const cat = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true, children: true } } } });
  if (!cat) return { ok: false, error: "Catégorie introuvable." };
  if (cat._count.products > 0) return { ok: false, error: `Impossible : ${cat._count.products} produit(s) utilisent cette catégorie. Désactivez-la ou déplacez les produits.` };
  if (cat._count.children > 0) return { ok: false, error: "Supprimez ou déplacez d'abord ses sous-catégories." };
  await prisma.category.delete({ where: { id } });
  await audit({ userId: admin.id, action: "CATEGORY_DELETED", entityType: "Category", entityId: id, details: { name: cat.name } });
  refreshPublic();
  return { ok: true };
}

// ---------------------------------------------------------------- Livraison
export async function saveDeliveryZone(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(fd, "id") || null;
  const parsed = deliveryZoneSchema.safeParse({
    name: str(fd, "name"), region: str(fd, "region"), type: str(fd, "type") || "DELIVERY", fee: str(fd, "fee") || "0",
    freeFrom: str(fd, "freeFrom"), delay: str(fd, "delay"), description: str(fd, "description"), isActive: bool(fd, "isActive"), sortOrder: str(fd, "sortOrder") || 0,
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const saved = id ? await prisma.deliveryZone.update({ where: { id }, data: parsed.data }) : await prisma.deliveryZone.create({ data: parsed.data });
  await audit({ userId: admin.id, action: id ? "ZONE_UPDATED" : "ZONE_CREATED", entityType: "DeliveryZone", entityId: saved.id, details: parsed.data });
  refreshPublic();
  return { ok: "Zone enregistrée." };
}

export async function deleteDeliveryZone(id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  // Les commandes conservent le libellé et les frais figés (deliveryZoneId passe à null).
  await prisma.deliveryZone.delete({ where: { id } });
  await audit({ userId: admin.id, action: "ZONE_DELETED", entityType: "DeliveryZone", entityId: id });
  refreshPublic();
  return { ok: true };
}

// ---------------------------------------------------------------- Modes de paiement
export async function savePaymentConfig(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = paymentConfigSchema.safeParse({
    code: str(fd, "code"), label: str(fd, "label"), isEnabled: bool(fd, "isEnabled"), phoneNumber: str(fd, "phoneNumber"),
    beneficiaryName: str(fd, "beneficiaryName"), instructions: str(fd, "instructions"), allowProof: bool(fd, "allowProof"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  if (d.isEnabled && d.code !== "CASH_ON_DELIVERY" && !d.phoneNumber) {
    return { error: `Renseignez le numéro ${d.label} avant d'activer ce mode de paiement.` };
  }
  const data = { ...d, phoneNumber: d.phoneNumber ? normalizeSenegalPhone(d.phoneNumber) : null };
  await prisma.paymentMethodConfig.upsert({ where: { code: d.code }, create: data, update: data });
  await audit({ userId: admin.id, action: "PAYMENT_CONFIG_UPDATED", entityType: "PaymentMethodConfig", entityId: d.code, details: { isEnabled: d.isEnabled } });
  refreshPublic();
  return { ok: `${d.label} : paramètres enregistrés.` };
}

// ---------------------------------------------------------------- Coordonnées & réseaux
export async function saveShopContact(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = shopContactSchema.safeParse({
    shopName: str(fd, "shopName"), tagline: str(fd, "tagline"), description: str(fd, "description"), email: str(fd, "email"),
    phone: str(fd, "phone"), whatsapp: str(fd, "whatsapp"), address: str(fd, "address"), openingHours: str(fd, "openingHours"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = { ...parsed.data, phone: parsed.data.phone ? normalizeSenegalPhone(parsed.data.phone) : null };
  await prisma.shopSettings.upsert({ where: { id: "main" }, create: { id: "main", ...d }, update: d });
  await audit({ userId: admin.id, action: "SHOP_CONTACT_UPDATED", entityType: "ShopSettings", entityId: "main" });
  refreshPublic();
  return { ok: "Coordonnées enregistrées." };
}

export async function saveSocialLink(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = socialLinkSchema.safeParse({
    id: str(fd, "id") || undefined, platform: str(fd, "platform"), label: str(fd, "label"), url: str(fd, "url"), isEnabled: bool(fd, "isEnabled"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, ...data } = parsed.data;
  if (id) await prisma.socialLink.update({ where: { id }, data });
  else await prisma.socialLink.create({ data: { ...data, sortOrder: await prisma.socialLink.count() } });
  await audit({ userId: admin.id, action: "SOCIAL_LINK_SAVED", entityType: "SocialLink", entityId: id ?? null, details: { platform: data.platform } });
  refreshPublic();
  return { ok: "Lien enregistré." };
}

export async function deleteSocialLink(id: string): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  await prisma.socialLink.delete({ where: { id } });
  await audit({ userId: admin.id, action: "SOCIAL_LINK_DELETED", entityType: "SocialLink", entityId: id });
  refreshPublic();
  return { ok: true };
}

// ---------------------------------------------------------------- Paramètres généraux
export async function saveGeneralSettings(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = generalSettingsSchema.safeParse({
    manageStock: bool(fd, "manageStock"), announcement: str(fd, "announcement"), seoTitle: str(fd, "seoTitle"),
    seoDescription: str(fd, "seoDescription"), cgvContent: str(fd, "cgvContent"), privacyContent: str(fd, "privacyContent"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  await prisma.shopSettings.upsert({ where: { id: "main" }, create: { id: "main", ...parsed.data }, update: parsed.data });
  await audit({ userId: admin.id, action: "SETTINGS_UPDATED", entityType: "ShopSettings", entityId: "main", details: { manageStock: parsed.data.manageStock } });
  refreshPublic();
  return { ok: "Paramètres enregistrés." };
}
