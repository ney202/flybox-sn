import Link from "next/link";
import type { ProductCardData } from "@/lib/catalog";
import { discountPercent } from "@/lib/format";
import { ProductImage } from "./ProductImage";
import { AvailabilityBadge, Price } from "./Price";

export function ProductCard({ product, priority }: { product: ProductCardData; priority?: boolean }) {
  const pct = discountPercent(product.price, product.salePrice);
  const img = product.images[0];
  return (
    <Link
      href={`/produits/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-mist-200 bg-white shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-mist-300 hover:shadow-lift"
    >
      <div className="relative aspect-square bg-mist">
        <ProductImage
          src={img?.url}
          alt={img?.alt || product.name}
          sizes="(min-width:1280px) 280px, (min-width:768px) 33vw, 50vw"
          priority={priority}
          className="p-4 transition duration-500 group-hover:scale-[1.04]"
        />
        {pct > 0 && (
          <span className="badge absolute left-3 top-3 bg-brand text-white shadow-sm">-{pct}%</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate2">{product.category.name}</p>
        <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-night group-hover:text-deep">{product.name}</h3>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
          <Price price={product.price} salePrice={product.salePrice} />
          <AvailabilityBadge availability={product.availability} />
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, priorityFirst }: { products: ProductCardData[]; priorityFirst?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={priorityFirst && i < 4} />
      ))}
    </div>
  );
}
