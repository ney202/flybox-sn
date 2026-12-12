"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, ImagePlus, Link2, Loader2, Plus, Save, Send, Star, Trash2, Video, X, AlertCircle, CheckCircle2,
} from "lucide-react";
import { saveProduct } from "@/app/admin/actions/products";
import { detectFileType, LIMITS } from "@/lib/file-signature";
import { discountPercent, formatXOF } from "@/lib/format";
import { parseVideoUrl } from "@/lib/video";

export const MAX_FAQ = 5;

type Img = { url: string; storageId: string | null; alt: string | null; mimeType: string | null; width: number | null; height: number | null; bytes: number | null };
type Vid = { source: "UPLOAD" | "YOUTUBE" | "VIMEO"; url: string; storageId: string | null; posterUrl: string | null; title: string | null; mimeType: string | null; bytes: number | null };
type Faq = { key: string; question: string; answer: string };
type Variant = { id?: string; key: string; name: string; sku: string; price: string; stock: string; isActive: boolean };

export type ProductFormValues = {
  name: string; slug: string; description: string; shortDescription: string; categoryId: string;
  price: string; salePrice: string; availability: "IN_STOCK" | "OUT_OF_STOCK" | "ON_ORDER"; stock: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; metaTitle: string; metaDescription: string;
  images: Img[]; primaryIndex: number; videos: Vid[]; faqs: Faq[]; variants: Variant[];
};

type Cat = { id: string; name: string; parentId: string | null };

const uid = () => Math.random().toString(36).slice(2, 10);
const digits = (s: string) => s.replace(/[^\d]/g, "");
const move = <T,>(arr: T[], from: number, to: number) => {
  const a = [...arr];
  const [x] = a.splice(from, 1);
  a.splice(to, 0, x);
  return a;
};

async function uploadToStorage(file: File, kind: "image" | "video") {
  const sigRes = await fetch("/api/admin/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sign", kind }) });
  const sig = await sigRes.json();
  if (!sigRes.ok) throw new Error(sig.error || "Signature refusée");
  const fd = new FormData();
  fd.append("file", file);
  fd.append("api_key", sig.apiKey);
  fd.append("timestamp", String(sig.timestamp));
  fd.append("signature", sig.signature);
  fd.append("folder", sig.folder);
  fd.append("allowed_formats", sig.allowed_formats);
  const up = await fetch(sig.uploadUrl, { method: "POST", body: fd });
  const upBody = await up.json();
  if (!up.ok) throw new Error(upBody?.error?.message || "Échec de l'envoi");
  const ver = await fetch("/api/admin/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify", kind, publicId: upBody.public_id }) });
  const media = await ver.json();
  if (!ver.ok) throw new Error(media.error || "Fichier refusé");
  return media as { url: string; storageId: string; mimeType: string; bytes: number; width: number | null; height: number | null };
}

async function checkFile(file: File, kind: "image" | "video") {
  const max = kind === "image" ? LIMITS.imageBytes : LIMITS.videoBytes;
  if (file.size > max) throw new Error(`${file.name} : fichier trop volumineux (${Math.round(max / 1024 / 1024)} Mo max)`);
  const t = detectFileType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!t || t.kind !== kind) throw new Error(`${file.name} : format non autorisé`);
}

export function ProductForm({ productId, initial, categories, manageStock, storageReady }: {
  productId: string | null; initial: ProductFormValues; categories: Cat[]; manageStock: boolean; storageReady: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState<ProductFormValues>(initial);
  const [saving, setSaving] = useState<null | "draft" | "publish" | "save">(null);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [uploading, setUploading] = useState<string[]>([]);
  const [imgUrl, setImgUrl] = useState("");
  const [vidUrl, setVidUrl] = useState("");
  const fileImg = useRef<HTMLInputElement>(null);
  const fileVid = useRef<HTMLInputElement>(null);

  const set = <K extends keyof ProductFormValues>(k: K, val: ProductFormValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const price = Number(digits(v.price)) || 0;
  const sale = v.salePrice ? Number(digits(v.salePrice)) : null;
  const pct = discountPercent(price, sale);
  const saleError = sale !== null && v.salePrice !== "" ? (sale <= 0 ? "Doit être supérieur à 0" : sale >= price ? "Doit être strictement inférieur au prix normal" : null) : null;

  const onFiles = async (files: FileList | null, kind: "image" | "video") => {
    if (!files?.length) return;
    setMessage(null);
    for (const file of Array.from(files)) {
      const id = uid();
      setUploading((u) => [...u, id]);
      try {
        await checkFile(file, kind);
        const m = await uploadToStorage(file, kind);
        if (kind === "image") {
          setV((s) => ({ ...s, images: [...s.images, { url: m.url, storageId: m.storageId, alt: null, mimeType: m.mimeType, width: m.width, height: m.height, bytes: m.bytes }] }));
        } else {
          setV((s) => ({ ...s, videos: [...s.videos, { source: "UPLOAD", url: m.url, storageId: m.storageId, posterUrl: null, title: null, mimeType: m.mimeType, bytes: m.bytes }] }));
        }
      } catch (e) {
        setMessage({ type: "error", text: e instanceof Error ? e.message : "Échec de l'envoi" });
      } finally {
        setUploading((u) => u.filter((x) => x !== id));
      }
    }
  };

  const addImageUrl = () => {
    const url = imgUrl.trim();
    if (!/^https:\/\/\S+$/i.test(url)) return setMessage({ type: "error", text: "L'URL de l'image doit commencer par https://" });
    setV((s) => ({ ...s, images: [...s.images, { url, storageId: null, alt: null, mimeType: null, width: null, height: null, bytes: null }] }));
    setImgUrl("");
  };
  const addVideoUrl = () => {
    const info = parseVideoUrl(vidUrl);
    if (!info || info.source === "UPLOAD") return setMessage({ type: "error", text: "URL vidéo non autorisée (YouTube ou Vimeo uniquement)." });
    setV((s) => ({ ...s, videos: [...s.videos, { source: info.source, url: vidUrl.trim(), storageId: null, posterUrl: null, title: null, mimeType: null, bytes: null }] }));
    setVidUrl("");
  };

  const removeImage = (i: number) =>
    setV((s) => ({ ...s, images: s.images.filter((_, j) => j !== i), primaryIndex: s.primaryIndex === i ? 0 : s.primaryIndex > i ? s.primaryIndex - 1 : s.primaryIndex }));
  const moveImage = (i: number, d: -1 | 1) =>
    setV((s) => {
      const to = i + d;
      if (to < 0 || to >= s.images.length) return s;
      const primary = s.primaryIndex === i ? to : s.primaryIndex === to ? i : s.primaryIndex;
      return { ...s, images: move(s.images, i, to), primaryIndex: primary };
    });

  const submit = async (mode: "draft" | "publish" | "save") => {
    setMessage(null);
    if (saleError) return setMessage({ type: "error", text: `Prix promotionnel : ${saleError}` });
    const status = mode === "draft" ? "DRAFT" : mode === "publish" ? "PUBLISHED" : v.status;
    setSaving(mode);
    const res = await saveProduct(productId, {
      ...v,
      status,
      price: digits(v.price),
      salePrice: v.salePrice ? digits(v.salePrice) : null,
      stock: v.stock === "" ? null : digits(v.stock),
      faqs: v.faqs.map(({ question, answer }) => ({ question, answer })),
      variants: v.variants.map(({ id, name, sku, price, stock, isActive }) => ({ id, name, sku, price: price ? digits(price) : null, stock: stock === "" ? null : digits(stock), isActive })),
    }).catch(() => ({ ok: false as const, error: "Connexion au serveur impossible. Réessayez." }));
    setSaving(null);
    if (!res.ok) return setMessage({ type: "error", text: res.error });
    setV((s) => ({ ...s, status }));
    setMessage({ type: "ok", text: status === "PUBLISHED" ? "Produit enregistré et publié." : "Produit enregistré." });
    if (!productId) router.replace(`/admin/produits/${res.id}?cree=1`);
    else router.refresh();
  };

  const parents = categories.filter((c) => !c.parentId);

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit("save"); }} className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {/* INFORMATIONS */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-extrabold">Informations générales</h2>
          <div className="mt-4 grid gap-4">
            <div>
              <label className="label" htmlFor="p-name">Nom du produit *</label>
              <input id="p-name" className="input" required maxLength={160} value={v.name} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="p-short">Résumé court</label>
              <input id="p-short" className="input" maxLength={300} value={v.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} placeholder="Une phrase affichée sous le nom du produit" />
            </div>
            <div>
              <label className="label" htmlFor="p-desc">Description détaillée</label>
              <textarea id="p-desc" className="input min-h-48" maxLength={20000} value={v.description} onChange={(e) => set("description", e.target.value)} placeholder="Caractéristiques, compatibilité, contenu de la boîte…" />
            </div>
            <div>
              <label className="label" htmlFor="p-cat">Catégorie *</label>
              <select id="p-cat" className="input" required value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="">— Choisir —</option>
                {parents.map((p) => (
                  <optgroup key={p.id} label={p.name}>
                    <option value={p.id}>{p.name} (général)</option>
                    {categories.filter((c) => c.parentId === p.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                ))}
                {categories.filter((c) => c.parentId && !parents.some((p) => p.id === c.parentId)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* PRIX */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-extrabold">Prix et disponibilité</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-price">Prix normal (FCFA) *</label>
              <input id="p-price" className="input" inputMode="numeric" required value={v.price} onChange={(e) => set("price", digits(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="p-sale">Prix promotionnel (FCFA)</label>
              <input id="p-sale" className="input" inputMode="numeric" value={v.salePrice} onChange={(e) => set("salePrice", digits(e.target.value))} placeholder="Facultatif" aria-invalid={!!saleError} />
              {saleError ? <p className="mt-1 text-xs font-semibold text-red-600">{saleError}</p>
                : pct > 0 ? <p className="mt-1 text-xs font-bold text-brand-700">Réduction : -{pct}% · affiché {formatXOF(sale!)} au lieu de {formatXOF(price)}</p>
                : <p className="hint">Laisser vide si pas de promotion.</p>}
            </div>
            <div>
              <label className="label" htmlFor="p-av">Disponibilité</label>
              <select id="p-av" className="input" value={v.availability} onChange={(e) => set("availability", e.target.value as ProductFormValues["availability"])}>
                <option value="IN_STOCK">En stock</option>
                <option value="ON_ORDER">Sur commande</option>
                <option value="OUT_OF_STOCK">Rupture de stock</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-stock">Quantité en stock</label>
              <input id="p-stock" className="input" inputMode="numeric" value={v.stock} onChange={(e) => set("stock", digits(e.target.value))} placeholder={manageStock ? "Vide = non suivi" : "Gestion des stocks désactivée"} disabled={!manageStock} />
              {!manageStock && <p className="hint">Activable dans Paramètres généraux.</p>}
            </div>
          </div>
        </section>

        {/* PHOTOS */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Photos <span className="font-semibold text-slate2">({v.images.length}/12)</span></h2>
            {storageReady && (
              <>
                <button type="button" onClick={() => fileImg.current?.click()} className="btn-outline btn-sm" disabled={v.images.length >= 12}><ImagePlus className="h-4 w-4" /> Ajouter des photos</button>
                <input ref={fileImg} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => { onFiles(e.target.files, "image"); e.target.value = ""; }} />
              </>
            )}
          </div>
          {!storageReady && <p className="mt-2 rounded-lg bg-mist p-3 text-xs text-slate2">Envoi de fichiers indisponible tant que Cloudinary n&apos;est pas configuré. Vous pouvez ajouter des photos par URL https.</p>}
          {v.images.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {v.images.map((img, i) => (
                <li key={img.url + i} className={`overflow-hidden rounded-xl border-2 bg-white ${v.primaryIndex === i ? "border-brand" : "border-mist-200"}`}>
                  <div className="relative aspect-square bg-mist">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={img.alt ?? ""} className="h-full w-full object-contain p-2" />
                    {v.primaryIndex === i && <span className="badge absolute left-2 top-2 bg-brand text-white">Principale</span>}
                  </div>
                  <div className="flex items-center justify-between gap-1 border-t border-mist-200 p-1.5">
                    <button type="button" title="Photo principale" onClick={() => set("primaryIndex", i)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist"><Star className={`h-4 w-4 ${v.primaryIndex === i ? "fill-brand text-brand" : "text-slate2"}`} /></button>
                    <button type="button" title="Monter" onClick={() => moveImage(i, -1)} disabled={i === 0} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist disabled:opacity-30"><ArrowUp className="h-4 w-4 -rotate-90" /></button>
                    <button type="button" title="Descendre" onClick={() => moveImage(i, 1)} disabled={i === v.images.length - 1} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist disabled:opacity-30"><ArrowDown className="h-4 w-4 -rotate-90" /></button>
                    <button type="button" title="Supprimer" onClick={() => removeImage(i)} className="grid h-8 w-8 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {uploading.length > 0 && <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate2"><Loader2 className="h-4 w-4 animate-spin" /> Envoi en cours ({uploading.length})…</p>}
          <div className="mt-4 flex gap-2">
            <input className="input" placeholder="https://… (URL d'une image)" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} aria-label="URL d'image" />
            <button type="button" onClick={addImageUrl} className="btn-outline shrink-0" disabled={!imgUrl || v.images.length >= 12}><Link2 className="h-4 w-4" /> Ajouter</button>
          </div>
        </section>

        {/* VIDÉOS */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Vidéos <span className="font-semibold text-slate2">({v.videos.length}/4)</span></h2>
            {storageReady && (
              <>
                <button type="button" onClick={() => fileVid.current?.click()} className="btn-outline btn-sm" disabled={v.videos.length >= 4}><Video className="h-4 w-4" /> Envoyer une vidéo</button>
                <input ref={fileVid} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => { onFiles(e.target.files, "video"); e.target.value = ""; }} />
              </>
            )}
          </div>
          {v.videos.length > 0 && (
            <ul className="mt-4 space-y-2">
              {v.videos.map((vid, i) => (
                <li key={vid.url + i} className="flex items-center gap-3 rounded-xl border border-mist-200 p-3 text-sm">
                  <Video className="h-5 w-5 shrink-0 text-deep" />
                  <span className="badge bg-mist text-slate2">{vid.source === "UPLOAD" ? "Fichier" : vid.source}</span>
                  <input className="input py-2" placeholder="Titre (facultatif)" value={vid.title ?? ""} maxLength={200}
                    onChange={(e) => setV((s) => ({ ...s, videos: s.videos.map((x, j) => (j === i ? { ...x, title: e.target.value || null } : x)) }))} />
                  <button type="button" onClick={() => setV((s) => ({ ...s, videos: s.videos.filter((_, j) => j !== i) }))} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-red-600 hover:bg-red-50" aria-label="Supprimer la vidéo"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex gap-2">
            <input className="input" placeholder="https://www.youtube.com/watch?v=… ou https://vimeo.com/…" value={vidUrl} onChange={(e) => setVidUrl(e.target.value)} aria-label="URL vidéo" />
            <button type="button" onClick={addVideoUrl} className="btn-outline shrink-0" disabled={!vidUrl || v.videos.length >= 4}><Link2 className="h-4 w-4" /> Ajouter</button>
          </div>
          <p className="hint">Sources autorisées : YouTube, Vimeo, ou fichier MP4/WEBM/MOV (100 Mo max).</p>
        </section>

        {/* FAQ */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">FAQ du produit <span className="font-semibold text-slate2">({v.faqs.length}/{MAX_FAQ})</span></h2>
            <button type="button" className="btn-outline btn-sm" disabled={v.faqs.length >= MAX_FAQ}
              onClick={() => v.faqs.length < MAX_FAQ && set("faqs", [...v.faqs, { key: uid(), question: "", answer: "" }])}>
              <Plus className="h-4 w-4" /> Ajouter une question
            </button>
          </div>
          {v.faqs.length >= MAX_FAQ && <p className="mt-2 text-xs font-semibold text-brand-700">Maximum de {MAX_FAQ} questions atteint.</p>}
          {v.faqs.length === 0 ? <p className="mt-3 text-sm text-slate2">Facultatif : ajoutez jusqu&apos;à {MAX_FAQ} questions/réponses.</p> : (
            <ol className="mt-4 space-y-3">
              {v.faqs.map((f, i) => (
                <li key={f.key} className="rounded-xl border border-mist-200 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate2">Question {i + 1}</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => set("faqs", move(v.faqs, i, i - 1))} disabled={i === 0} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist disabled:opacity-30" aria-label="Monter"><ArrowUp className="h-4 w-4" /></button>
                      <button type="button" onClick={() => set("faqs", move(v.faqs, i, i + 1))} disabled={i === v.faqs.length - 1} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist disabled:opacity-30" aria-label="Descendre"><ArrowDown className="h-4 w-4" /></button>
                      <button type="button" onClick={() => set("faqs", v.faqs.filter((x) => x.key !== f.key))} className="grid h-8 w-8 place-items-center rounded-lg text-red-600 hover:bg-red-50" aria-label="Supprimer"><X className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <input className="input" placeholder="Question" maxLength={300} value={f.question}
                    onChange={(e) => set("faqs", v.faqs.map((x) => (x.key === f.key ? { ...x, question: e.target.value } : x)))} />
                  <textarea className="input mt-2" rows={3} placeholder="Réponse" maxLength={3000} value={f.answer}
                    onChange={(e) => set("faqs", v.faqs.map((x) => (x.key === f.key ? { ...x, answer: e.target.value } : x)))} />
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* VARIANTES */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Variantes <span className="font-semibold text-slate2">(facultatif)</span></h2>
            <button type="button" className="btn-outline btn-sm" onClick={() => set("variants", [...v.variants, { key: uid(), name: "", sku: "", price: "", stock: "", isActive: true }])}>
              <Plus className="h-4 w-4" /> Ajouter
            </button>
          </div>
          <p className="hint">Ex. couleur, capacité, pack. Si une variante a son propre prix, il remplace le prix du produit.</p>
          {v.variants.length > 0 && (
            <ul className="mt-4 space-y-2">
              {v.variants.map((vr) => {
                const upd = (patch: Partial<Variant>) => set("variants", v.variants.map((x) => (x.key === vr.key ? { ...x, ...patch } : x)));
                return (
                  <li key={vr.key} className="grid grid-cols-2 gap-2 rounded-xl border border-mist-200 p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] sm:items-center">
                    <input className="input col-span-2 py-2 sm:col-span-1" placeholder="Nom *" value={vr.name} onChange={(e) => upd({ name: e.target.value })} maxLength={120} />
                    <input className="input py-2" placeholder="Réf." value={vr.sku} onChange={(e) => upd({ sku: e.target.value })} maxLength={80} />
                    <input className="input py-2" placeholder="Prix" inputMode="numeric" value={vr.price} onChange={(e) => upd({ price: digits(e.target.value) })} />
                    <input className="input py-2" placeholder="Stock" inputMode="numeric" value={vr.stock} onChange={(e) => upd({ stock: digits(e.target.value) })} disabled={!manageStock} />
                    <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={vr.isActive} onChange={(e) => upd({ isActive: e.target.checked })} className="accent-[#FF7900]" /> Active</label>
                    <button type="button" onClick={() => set("variants", v.variants.filter((x) => x.key !== vr.key))} className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50" aria-label="Supprimer"><Trash2 className="h-4 w-4" /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* SEO */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-extrabold">Référencement (SEO)</h2>
          <div className="mt-4 grid gap-4">
            <div><label className="label" htmlFor="p-slug">Adresse de la page</label>
              <div className="flex items-center gap-2"><span className="text-sm text-slate2">/produits/</span>
                <input id="p-slug" className="input" value={v.slug} onChange={(e) => set("slug", e.target.value)} placeholder="généré depuis le nom" maxLength={90} /></div></div>
            <div><label className="label" htmlFor="p-mt">Titre SEO</label><input id="p-mt" className="input" maxLength={70} value={v.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} /></div>
            <div><label className="label" htmlFor="p-md">Description SEO</label><textarea id="p-md" className="input" rows={2} maxLength={170} value={v.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} /></div>
          </div>
        </section>
      </div>

      {/* PUBLICATION */}
      <aside className="space-y-4 xl:sticky xl:top-6 xl:h-fit">
        <section className="card p-5">
          <h2 className="text-base font-extrabold">Publication</h2>
          <label className="label mt-4" htmlFor="p-status">Statut</label>
          <select id="p-status" className="input" value={v.status} onChange={(e) => set("status", e.target.value as ProductFormValues["status"])}>
            <option value="DRAFT">Brouillon (non visible)</option>
            <option value="PUBLISHED">Publié (visible)</option>
            <option value="ARCHIVED">Désactivé (non visible)</option>
          </select>
          {message && (
            <p role="status" className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-sm font-semibold ${message.type === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
              {message.type === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />} {message.text}
            </p>
          )}
          <div className="mt-4 grid gap-2">
            <button type="submit" className="btn-dark" disabled={!!saving || uploading.length > 0}>
              {saving === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Enregistrer
            </button>
            {v.status !== "PUBLISHED" && (
              <button type="button" onClick={() => submit("publish")} className="btn-primary" disabled={!!saving || uploading.length > 0}>
                {saving === "publish" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enregistrer et publier
              </button>
            )}
            {v.status === "PUBLISHED" && (
              <button type="button" onClick={() => submit("draft")} className="btn-outline" disabled={!!saving}>Repasser en brouillon</button>
            )}
          </div>
        </section>
      </aside>
    </form>
  );
}
