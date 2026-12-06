//D:\Desktop\-\startup\shopWeb\components\AddToCartButton.tsx
"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart-context";
import { Product, ProductVariant } from "@/lib/types";
import { useRouter } from "next/navigation";

export default function AddToCartButton({
  product,
  selectedVariant = null,
}: {
  product: Product;
  selectedVariant?: ProductVariant | null;
}) {
  const { addItem } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const hasVariants = !!product.variants && product.variants.length > 0;

  const activePrice = selectedVariant?.price ?? product.price;
  const activeStock = selectedVariant?.stock ?? product.stock;

  function handleAdd() {
    // Variant product হলে আগে variant select করতে হবে
    if (hasVariants && !selectedVariant) {
      return;
    }

    addItem({
      product_id: product.id,
      variant_id: selectedVariant?.id ?? null,
      variant_sku: selectedVariant?.sku ?? null,
      variant_options: selectedVariant?.attributes ?? null,
      name: product.name,
      price: activePrice,
      image: product.images?.[0] || null,
      quantity: qty,
    });

    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  const outOfStock = activeStock === 0;
  const needsVariant = hasVariants && !selectedVariant;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          disabled={needsVariant || outOfStock}
          className="w-9 h-9 border rounded-lg text-lg disabled:opacity-50"
        >
          -
        </button>

        <span className="w-8 text-center">{qty}</span>

        <button
          onClick={() => setQty((q) => Math.min(activeStock, q + 1))}
          disabled={needsVariant || outOfStock}
          className="w-9 h-9 border rounded-lg text-lg disabled:opacity-50"
        >
          +
        </button>

        <span className="text-xs text-gray-500">
          স্টকে আছে: {activeStock}
        </span>
      </div>

      {needsVariant && (
        <p className="text-sm text-orange-600">
          আগে একটি variant নির্বাচন করুন।
        </p>
      )}

      <div className="flex gap-3">
        <button
          onClick={handleAdd}
          disabled={outOfStock || needsVariant}
          className="flex-1 bg-brand-600 hover:bg-brand-700 disabled:bg-gray-300 text-white font-medium py-3 rounded-lg transition"
        >
          {added ? "✓ কার্টে যোগ হয়েছে" : "কার্টে যোগ করুন"}
        </button>

        <button
          onClick={() => {
            handleAdd();

            if (!needsVariant && !outOfStock) {
              router.push("/checkout");
            }
          }}
          disabled={outOfStock || needsVariant}
          className="flex-1 bg-gray-900 hover:bg-black disabled:bg-gray-300 text-white font-medium py-3 rounded-lg transition"
        >
          এখনই কিনুন
        </button>
      </div>
    </div>
  );
}