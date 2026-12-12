import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductGallery } from "@/components/product/ProductGallery";
import { VideoPlayer } from "@/components/product/VideoPlayer";
import { FaqAccordion } from "@/components/product/FaqAccordion";
import { AddToCart } from "@/components/product/AddToCart";
import { ProductGrid } from "@/components/product/ProductCard";
import { AvailabilityBadge, Price } from "@/components/product/Price";
import { getProductBySlug, getSimilarProducts } from "@/lib/catalog";
import { discountPercent, effectivePrice } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
const load = cache((slug: string) => getProductBySlug(slug));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug).catch(() => null);
  if (!p) return { title: "Produit introuvable", robots: { index: false } };
  const description = (p.metaDescription || p.shortDescription || p.description).replace(/\s+/g, " ").slice(0, 160);
  const image = p.images[0]?.url;
  return {
    title: p.metaTitle || p.name,
    description,
    alternates: { canonical: `/produits/${p.slug}` },
    openGraph: { title: p.name, description, type: "website", images: image ? [{ url: image }] : undefined },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await load(slug);
  if (!product) notFound();
  const [similar, shop] = await Promise.all([getSimilarProducts(product.id, product.category.id), getShopInfo()]);

  const pct = discountPercent(product.price, product.salePrice);
  const price = effectivePrice(product.price, product.salePrice);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const lowStock = shop.manageStock && product.stock !== null && product.stock > 0 && product.stock <= 5;

  // Données structurées schema.org (uniquement des informations réelles : pas d'avis inventés).
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: (product.shortDescription || product.description).slice(0, 500),
    image: product.images.map((i) => i.url),
    sku: product.id,
    category: product.category.name,
    brand: { "@type": "Brand", name: shop.shopName },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/produits/${product.slug}`,
      priceCurrency: "XOF",
      price,
      availability:
        product.availability === "OUT_OF_STOCK"
          ? "https://schema.org/OutOfStock"
          : product.availability === "ON_ORDER"
            ? "https://schema.org/PreOrder"
            : "https://schema.org/InStock",
      seller: { "@type": "Organization", name: shop.shopName },
    },
  };

  return (
    <div className="container-x py-8 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="text-xs font-semibold text-slate2" aria-label="Fil d'Ariane">
        <Link href="/" className="hover:text-night">Accueil</Link><span className="mx-1.5">/</span>
        <Link href={`/produits?categorie=${product.category.slug}`} className="hover:text-night">{product.category.name}</Link>
        <span className="mx-1.5">/</span><span className="text-night">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <ProductGallery images={product.images.map((i) => ({ url: i.url, alt: i.alt || product.name }))} discount={pct} />

        <div className="lg:pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-brand">{product.category.name}</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{product.name}</h1>
          {product.shortDescription && <p className="mt-3 text-[15px] leading-7 text-slate2">{product.shortDescription}</p>}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Price price={product.price} salePrice={product.salePrice} size="lg" />
          </div>
          {pct > 0 && (
            <p className="mt-2 text-sm font-semibold text-brand-700">
              Vous économisez {pct}% sur le prix normal.
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <AvailabilityBadge availability={product.availability} />
            {lowStock && <span className="text-xs font-semibold text-brand-700">Plus que {product.stock} en stock</span>}
          </div>

          <div className="mt-8 border-t border-mist-200 pt-6">
            <AddToCart
              product={{
                id: product.id,
                name: product.name,
                slug: product.slug,
                imageUrl: product.images[0]?.url ?? null,
                price,
                available: product.availability !== "OUT_OF_STOCK" && !(shop.manageStock && product.stock === 0),
                maxQuantity: shop.manageStock && product.stock !== null ? product.stock : 99,
              }}
              variants={product.variants.map((v) => ({
                id: v.id,
                name: v.name,
                price: v.price ?? price,
                available: !(shop.manageStock && v.stock === 0),
                maxQuantity: shop.manageStock && v.stock !== null ? v.stock : 99,
              }))}
            />
          </div>
        </div>
      </div>

      <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="text-2xl font-extrabold">Description</h2>
          <div className="prose-fbx mt-4 whitespace-pre-line">{product.description || "Aucune description pour le moment."}</div>
          {product.videos.length > 0 && (
            <div className="mt-10">
              <h2 className="text-2xl font-extrabold">Vidéo{product.videos.length > 1 ? "s" : ""}</h2>
              <div className="mt-4 space-y-5">
                {product.videos.map((v) => (
                  <VideoPlayer key={v.id} source={v.source} url={v.url} posterUrl={v.posterUrl} title={v.title || product.name} />
                ))}
              </div>
            </div>
          )}
        </section>
        {product.faqs.length > 0 && (
          <section>
            <h2 className="text-2xl font-extrabold">Questions fréquentes</h2>
            <div className="mt-4"><FaqAccordion items={product.faqs.map((f) => ({ id: f.id, question: f.question, answer: f.answer }))} /></div>
          </section>
        )}
      </div>

      {similar.length > 0 && (
        <section className="mt-16">
          <h2 className="section-title">Produits similaires</h2>
          <div className="mt-6"><ProductGrid products={similar} /></div>
        </section>
      )}
    </div>
  );
}
