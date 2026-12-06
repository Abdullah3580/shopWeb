import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ProductCard from "@/components/ProductCard";
import { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;
const SORTS: Record<string, string> = {
  newest: "নতুন আগে",
  price_asc: "দাম: কম থেকে বেশি",
  price_desc: "দাম: বেশি থেকে কম",
  rating: "রেটিং",
};

type SearchParams = { q?: string | string[]; sort?: string | string[]; page?: string | string[]; in_stock?: string | string[] };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  // Remove characters that have a special meaning inside a PostgREST or() filter.
  const q = (first(params.q) || "").replace(/[,()*\\%_]/g, " ").trim().slice(0, 80);
  const sortParam = first(params.sort) || "newest";
  const sort = sortParam in SORTS ? sortParam : "newest";
  const inStock = first(params.in_stock) === "true";
  const page = Math.max(parseInt(first(params.page) || "1", 10) || 1, 1);

  let products: Product[] = [];
  let total = 0;
  let failed = false;

  if (q) {
    let query = supabase.from("products").select("*", { count: "exact" }).eq("is_active", true);
    query = query.or(`name.ilike.%${q}%,description.ilike.%${q}%`);
    if (inStock) query = query.gt("stock", 0);
    if (sort === "price_asc") query = query.order("price");
    else if (sort === "price_desc") query = query.order("price", { ascending: false });
    else if (sort === "rating") query = query.order("rating_average", { ascending: false });
    else query = query.order("created_at", { ascending: false });

    const from = (page - 1) * PAGE_SIZE;
    const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error("Search page failed", error);
      failed = true;
    } else {
      products = (data as Product[] | null) || [];
      total = count || 0;
    }
  }

  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  const pageHref = (target: number) => {
    const next = new URLSearchParams({ q, sort });
    if (inStock) next.set("in_stock", "true");
    if (target > 1) next.set("page", String(target));
    return `/search?${next.toString()}`;
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">সার্চ</h1>
      {q && !failed && (
        <p className="text-sm text-gray-500 mb-4">
          “{q}” এর জন্য {total}টি ফলাফল
        </p>
      )}

      {q && (
        <form action="/search" method="get" className="mb-6 flex flex-wrap items-center gap-3 text-sm">
          <input type="hidden" name="q" value={q} />
          <label className="flex items-center gap-2">
            সাজান:
            <select name="sort" defaultValue={sort} className="rounded-lg border px-3 py-2">
              {Object.entries(SORTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="in_stock" value="true" defaultChecked={inStock} />
            শুধু স্টকে আছে
          </label>
          <button className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white">প্রয়োগ করুন</button>
        </form>
      )}

      {!q && <p className="text-sm text-gray-500">উপরের সার্চ বক্সে কিছু লিখে খুঁজুন।</p>}
      {failed && <p className="text-sm text-red-600">এই মুহূর্তে সার্চ করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।</p>}

      {q && !failed && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
          {!products.length && (
            <p className="text-gray-500 col-span-full text-sm">“{q}” এর জন্য কোনো প্রোডাক্ট পাওয়া যায়নি।</p>
          )}
        </div>
      )}

      {q && !failed && totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4 text-sm">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="rounded-lg border px-4 py-2 hover:bg-gray-50">
              ← আগের পাতা
            </Link>
          )}
          <span className="text-gray-500">
            {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link href={pageHref(page + 1)} className="rounded-lg border px-4 py-2 hover:bg-gray-50">
              পরের পাতা →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}