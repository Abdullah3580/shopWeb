//D:\Desktop\-\startup\shopWeb\app\api\admin\images\route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const session = await requireAdminRole(["catalog", "manager"]);

  if (!session) {
    return NextResponse.json(
      { error: "Catalog permission required" },
      { status: 403 }
    );
  }

  const form = await req.formData();

  const file = form.get("file");

  const rawProductId = form.get("productId");
  const rawVariantId = form.get("variantId");

  // productId is optional:
  // a brand-new product has no id yet, so its image goes to the "new" folder.
  const productId =
    typeof rawProductId === "string" && rawProductId
      ? rawProductId
      : null;

  const variantId =
    typeof rawVariantId === "string" && rawVariantId
      ? rawVariantId
      : null;

  // Basic validation
  if (
    !(file instanceof File) ||
    !allowedTypes.has(file.type) ||
    file.size > MAX_FILE_SIZE ||
    (productId && !UUID.test(productId)) ||
    (variantId && !UUID.test(variantId))
  ) {
    return NextResponse.json(
      {
        error:
          "Use a JPEG, PNG, WebP, or GIF image under 5 MB",
      },
      { status: 400 }
    );
  }

  // A variant image requires an existing product.
  if (variantId && !productId) {
    return NextResponse.json(
      {
        error: "A productId is required when uploading a variant image",
      },
      { status: 400 }
    );
  }

  const supabase = supabaseAdmin();

  // If variantId is provided, verify that the variant
  // actually belongs to the specified product.
  if (variantId && productId) {
    const { data: variant, error: variantError } = await supabase
      .from("product_variants")
      .select("id, product_id")
      .eq("id", variantId)
      .eq("product_id", productId)
      .maybeSingle();

    if (variantError) {
      return NextResponse.json(
        { error: variantError.message },
        { status: 400 }
      );
    }

    if (!variant) {
      return NextResponse.json(
        {
          error: "Variant not found for this product",
        },
        { status: 400 }
      );
    }
  }

  const extension = file.type
    .split("/")[1]
    .replace("jpeg", "jpg");

  const path = `${
    productId || "new"
  }/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(
      path,
      Buffer.from(await file.arrayBuffer()),
      {
        contentType: file.type,
        upsert: false,
      }
    );

  if (uploadError) {
    return NextResponse.json(
      { error: uploadError.message },
      { status: 400 }
    );
  }

  const { data: publicUrl } = supabase.storage
    .from("product-images")
    .getPublicUrl(path);

  // New product (not saved yet):
  // just return the URL.
  if (!productId) {
    return NextResponse.json({
      image: {
        url: publicUrl.publicUrl,
      },
    });
  }

  // Existing product:
  // save image in product_images.
  const { data: image, error: imageError } = await supabase
    .from("product_images")
    .insert({
      product_id: productId,
      variant_id: variantId,
      url: publicUrl.publicUrl,
      alt_text:
        String(form.get("altText") || "").slice(0, 160) || null,
    })
    .select()
    .single();

  if (imageError) {
    // Remove uploaded storage file if DB insert fails.
    await supabase.storage
      .from("product-images")
      .remove([path]);

    return NextResponse.json(
      { error: imageError.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ image });
}

export async function DELETE(req: NextRequest) {
  const session = await requireAdminRole(["catalog", "manager"]);

  if (!session) {
    return NextResponse.json(
      { error: "Catalog permission required" },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));

  const imageId =
    typeof body.imageId === "string"
      ? body.imageId
      : "";

  if (!imageId) {
    return NextResponse.json(
      { error: "Image ID is required" },
      { status: 400 }
    );
  }

  const supabase = supabaseAdmin();

  const { data: image, error: findError } = await supabase
    .from("product_images")
    .select("id,url")
    .eq("id", imageId)
    .single();

  if (findError || !image) {
    return NextResponse.json(
      { error: "Image not found" },
      { status: 404 }
    );
  }

  const marker =
    "/storage/v1/object/public/product-images/";

  const path = image.url.split(marker)[1];

  if (path) {
    await supabase.storage
      .from("product-images")
      .remove([decodeURIComponent(path)]);
  }

  const { error } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId);

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}