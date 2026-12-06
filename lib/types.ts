export type Category = {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  image_url: string | null;
};

export type ProductVariant = {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  price: number | null;
  stock: number;
};

export type Product = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  images: string[];
  is_active: boolean;
  variants?: ProductVariant[];
};

export type CartItem = {
  product_id: string;
  variant_id?: string | null;
  variant_sku?: string | null;
  variant_options?: Record<string, string> | null;
  name: string;
  price: number;
  image: string | null;
  quantity: number;
};