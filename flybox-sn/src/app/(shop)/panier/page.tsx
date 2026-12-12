import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = { title: "Mon panier", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-x py-10">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Mon panier</h1>
      <CartView />
    </div>
  );
}
