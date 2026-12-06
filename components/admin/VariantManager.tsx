"use client";

import { useEffect, useMemo, useState } from "react";

type ProductVariant = {
  id?: string;
  sku: string;
  barcode?: string | null;
  name: string;
  options: Record<string, string>;
  price: number | null;
  compare_at_price: number | null;
  stock: number;
  reorder_threshold?: number;
  is_active: boolean;
};

type OptionGroup = {
  id: string;
  name: string;
  values: string[];
};

type VariantImage = {
  id: string;
  url: string;
  variant_id: string | null;
  alt_text?: string | null;
  sort_order?: number;
};

type VariantManagerProps = {
  value: ProductVariant[];
  onChange: (variants: ProductVariant[]) => void;
  basePrice?: number;
  productId?: string;
  productImages?: VariantImage[];
};

function createId() {
  return `opt-${Math.random().toString(36).slice(2, 10)}`;
}

function makeSku(values: string[], index: number) {
  const parts = values
    .map((value) =>
      value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    )
    .filter(Boolean);

  return parts.length
    ? `VAR-${parts.join("-")}`
    : `VAR-${String(index + 1).padStart(3, "0")}`;
}

function combinationKey(options: Record<string, string>) {
  return Object.keys(options)
    .sort()
    .map((key) => `${key}:${options[key]}`)
    .join("|");
}

function generateCombinations(groups: OptionGroup[]): Record<string, string>[] {
  const usableGroups = groups
    .map((group) => ({
      ...group,
      values: group.values.map((value) => value.trim()).filter(Boolean),
    }))
    .filter((group) => group.name.trim() && group.values.length > 0);

  if (usableGroups.length === 0) {
    return [];
  }

  let combinations: Record<string, string>[] = [{}];

  for (const group of usableGroups) {
    const next: Record<string, string>[] = [];

    for (const existing of combinations) {
      for (const value of group.values) {
        next.push({
          ...existing,
          [group.name.trim()]: value,
        });
      }
    }

    combinations = next;
  }

  return combinations;
}

export default function VariantManager({
  value,
  onChange,
  basePrice = 0,
  productId,
  productImages = [],
}: VariantManagerProps) {
  const [variantImages, setVariantImages] =
  useState<VariantImage[]>(productImages);

useEffect(() => {
  setVariantImages(productImages);
}, [productImages]);
  const [optionGroups, setOptionGroups] = useState<OptionGroup[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>(value ?? []);

  const getVariantImages = (variantId?: string) => {
    if (!variantId) return [];

    return variantImages.filter((image) => image.variant_id === variantId);
  };

  const uploadVariantImage = async (
    event: React.ChangeEvent<HTMLInputElement>,
    variantId: string,
  ) => {
    const file = event.target.files?.[0];
    if (!file || !productId) return;

    try {
      const body = new FormData();
      body.set("file", file);
      body.set("productId", productId);
      body.set("variantId", variantId);

      const response = await fetch("/api/admin/images", {
        method: "POST",
        body,
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        alert(result.error || "Variant image upload failed");
        return;
      }

      if (result.image) {
        setVariantImages((current) => [...current, result.image]);
      }

      alert("Variant image uploaded successfully");

      event.target.value = "";
      // window.location.reload();
    } catch {
      alert("Variant image upload failed");
    }
  };

  useEffect(() => {
    setVariants(value ?? []);
  }, [value]);

  useEffect(() => {
    if (!value || value.length === 0) {
      return;
    }

    const map = new Map<string, string[]>();

    for (const variant of value) {
      for (const [key, val] of Object.entries(variant.options || {})) {
        if (!map.has(key)) {
          map.set(key, []);
        }

        const current = map.get(key)!;

        if (val && !current.includes(val)) {
          current.push(val);
        }
      }
    }

    if (map.size > 0) {
      setOptionGroups(
        Array.from(map.entries()).map(([name, values]) => ({
          id: createId(),
          name,
          values,
        })),
      );
    }
  }, []);

  const duplicateSkus = useMemo(() => {
    const counts = new Map<string, number>();

    for (const variant of variants) {
      const sku = variant.sku.trim().toLowerCase();

      if (!sku) continue;

      counts.set(sku, (counts.get(sku) || 0) + 1);
    }

    return new Set(
      Array.from(counts.entries())
        .filter(([, count]) => count > 1)
        .map(([sku]) => sku),
    );
  }, [variants]);

  function updateVariants(next: ProductVariant[]) {
    setVariants(next);
    onChange(next);
  }

  function addOption() {
    setOptionGroups((current) => [
      ...current,
      {
        id: createId(),
        name: "",
        values: [],
      },
    ]);
  }

  function removeOption(id: string) {
    setOptionGroups((current) => current.filter((group) => group.id !== id));
  }

  function updateOptionName(id: string, name: string) {
    setOptionGroups((current) =>
      current.map((group) =>
        group.id === id
          ? {
              ...group,
              name,
            }
          : group,
      ),
    );
  }

  function addValue(groupId: string, rawValue: string) {
    const value = rawValue.trim();

    if (!value) return;

    setOptionGroups((current) =>
      current.map((group) => {
        if (group.id !== groupId) return group;

        const exists = group.values.some(
          (item) => item.toLowerCase() === value.toLowerCase(),
        );

        if (exists) return group;

        return {
          ...group,
          values: [...group.values, value],
        };
      }),
    );
  }

  function removeValue(groupId: string, valueIndex: number) {
    setOptionGroups((current) =>
      current.map((group) =>
        group.id === groupId
          ? {
              ...group,
              values: group.values.filter((_, index) => index !== valueIndex),
            }
          : group,
      ),
    );
  }

  function generateVariants() {
    const combinations = generateCombinations(optionGroups);

    if (combinations.length === 0) {
      alert("Please add at least one option with at least one value.");
      return;
    }

    const existingMap = new Map(
      variants.map((variant) => [
        combinationKey(variant.options || {}),
        variant,
      ]),
    );

    const next = combinations.map((options, index) => {
      const key = combinationKey(options);
      const existing = existingMap.get(key);

      if (existing) {
        return {
          ...existing,
          options,
          name: existing.name?.trim() || Object.values(options).join(" / "),
        };
      }

      const optionValues = Object.values(options);

      return {
        sku: makeSku(optionValues, index),
        barcode: null,
        name: optionValues.join(" / "),
        options,
        price:
          typeof basePrice === "number" && !Number.isNaN(basePrice)
            ? basePrice
            : null,
        compare_at_price: null,
        stock: 0,
        reorder_threshold: 5,
        is_active: true,
      };
    });

    updateVariants(next);
  }

  function updateVariant(
    index: number,
    field: keyof ProductVariant,
    fieldValue: unknown,
  ) {
    const next = variants.map((variant, variantIndex) =>
      variantIndex === index
        ? {
            ...variant,
            [field]: fieldValue,
          }
        : variant,
    );

    updateVariants(next);
  }

  function removeVariant(index: number) {
    updateVariants(variants.filter((_, i) => i !== index));
  }

  function clearVariants() {
    updateVariants([]);
  }

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            Product Variants
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Add options and automatically generate all variant combinations.
          </p>
        </div>

        {variants.length > 0 && (
          <button
            type="button"
            onClick={clearVariants}
            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Clear all variants
          </button>
        )}
      </div>

      {/* Option Builder */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h4 className="font-semibold text-slate-800">1. Variant Options</h4>

            <p className="text-xs text-slate-500">
              Example: Color → Red, Blue / Size → S, M, L
            </p>
          </div>

          <button
            type="button"
            onClick={addOption}
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            + Add option
          </button>
        </div>

        {optionGroups.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
            <p className="text-sm text-slate-500">No options added yet.</p>

            <button
              type="button"
              onClick={addOption}
              className="mt-3 text-sm font-medium text-blue-600 hover:underline"
            >
              Add your first option
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {optionGroups.map((group, groupIndex) => (
              <OptionEditor
                key={group.id}
                group={group}
                index={groupIndex}
                onNameChange={(name) => updateOptionName(group.id, name)}
                onAddValue={(value) => addValue(group.id, value)}
                onRemoveValue={(valueIndex) =>
                  removeValue(group.id, valueIndex)
                }
                onRemove={() => removeOption(group.id)}
              />
            ))}
          </div>
        )}

        {optionGroups.length > 0 && (
          <button
            type="button"
            onClick={generateVariants}
            className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Generate Variants
          </button>
        )}
      </div>

      {/* Variant List */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h4 className="font-semibold text-slate-800">2. Variant Details</h4>

            <p className="text-xs text-slate-500">
              {variants.length} variant
              {variants.length === 1 ? "" : "s"} generated
            </p>
          </div>
        </div>

        {variants.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <p className="text-sm text-slate-500">No variants generated yet.</p>

            <p className="mt-1 text-xs text-slate-400">
              Add options above and click Generate Variants.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {variants.map((variant, index) => {
              const duplicateSku = duplicateSkus.has(
                variant.sku.trim().toLowerCase(),
              );

              return (
                <div
                  key={`${variant.id ?? "new"}-${index}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  {/* Variant title */}
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(variant.options || {}).map(
                          ([key, value]) => (
                            <span
                              key={`${key}-${value}`}
                              className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                            >
                              {key}: {value}
                            </span>
                          ),
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeVariant(index)}
                      className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {/* Name */}
                    <Field label="Variant Name">
                      <input
                        value={variant.name}
                        onChange={(e) =>
                          updateVariant(index, "name", e.target.value)
                        }
                        placeholder="Red / Medium"
                        className={inputClass}
                      />
                    </Field>

                    {/* SKU */}
                    <Field label="SKU">
                      <input
                        value={variant.sku}
                        onChange={(e) =>
                          updateVariant(index, "sku", e.target.value)
                        }
                        placeholder="VAR-RED-M"
                        className={`${inputClass} ${
                          duplicateSku
                            ? "border-red-400 focus:ring-red-500"
                            : ""
                        }`}
                      />

                      {duplicateSku && (
                        <p className="mt-1 text-xs text-red-600">
                          Duplicate SKU.
                        </p>
                      )}
                    </Field>

                    {/* Barcode */}
                    <Field label="Barcode">
                      <input
                        value={variant.barcode ?? ""}
                        onChange={(e) =>
                          updateVariant(
                            index,
                            "barcode",
                            e.target.value || null,
                          )
                        }
                        placeholder="Optional"
                        className={inputClass}
                      />
                    </Field>

                    {/* Price */}
                    <Field label="Price">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.price ?? ""}
                        onChange={(e) =>
                          updateVariant(
                            index,
                            "price",
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                          )
                        }
                        placeholder="Same as product"
                        className={inputClass}
                      />
                    </Field>

                    {/* Compare price */}
                    <Field label="Compare-at Price">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.compare_at_price ?? ""}
                        onChange={(e) =>
                          updateVariant(
                            index,
                            "compare_at_price",
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                          )
                        }
                        placeholder="Optional"
                        className={inputClass}
                      />
                    </Field>

                    {/* Stock */}
                    <Field label="Stock">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.stock}
                        onChange={(e) =>
                          updateVariant(
                            index,
                            "stock",
                            Math.max(0, Number(e.target.value)),
                          )
                        }
                        className={inputClass}
                      />
                    </Field>

                    {/* Reorder threshold */}
                    <Field label="Reorder Threshold">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.reorder_threshold ?? 5}
                        onChange={(e) =>
                          updateVariant(
                            index,
                            "reorder_threshold",
                            Math.max(0, Number(e.target.value)),
                          )
                        }
                        className={inputClass}
                      />
                    </Field>

                    {/* Active */}
                    <div className="flex items-end">
                      <label className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={variant.is_active}
                          onChange={(e) =>
                            updateVariant(index, "is_active", e.target.checked)
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />

                        <span className="text-sm font-medium text-slate-700">
                          Active variant
                        </span>
                      </label>
                    </div>
                    {/* Variant Photos */}
                    <div className="mt-4 rounded-lg border bg-slate-50 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-sm font-semibold">
                            Variant Photos
                          </p>
                          <p className="text-xs text-slate-500">
                            {variant.id
                              ? "Photos linked to this variant"
                              : "Save the product first to upload variant photos"}
                          </p>
                        </div>
                      </div>

                      {getVariantImages(variant.id).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {getVariantImages(variant.id).map((image) => (
                            <div
                              key={image.id}
                              className="relative h-20 w-20 overflow-hidden rounded-lg border bg-white"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={image.url}
                                alt={image.alt_text || variant.name}
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {variant.id && productId && (
                        <label className="mt-3 inline-flex cursor-pointer items-center rounded-lg border bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50">
                          + Add Variant Photo
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            onChange={(event) =>
                              uploadVariantImage(event, variant.id as string)
                            }
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function OptionEditor({
  group,
  index,
  onNameChange,
  onAddValue,
  onRemoveValue,
  onRemove,
}: {
  group: OptionGroup;
  index: number;
  onNameChange: (name: string) => void;
  onAddValue: (value: string) => void;
  onRemoveValue: (index: number) => void;
  onRemove: () => void;
}) {
  const [valueInput, setValueInput] = useState("");

  function handleAddValue() {
    const value = valueInput.trim();

    if (!value) return;

    onAddValue(value);
    setValueInput("");
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
          {index + 1}
        </span>

        <input
          value={group.name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Option name (e.g. Color)"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 rounded-lg px-2 py-2 text-sm text-red-500 hover:bg-red-50"
          title="Remove option"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {group.values.map((value, valueIndex) => (
          <span
            key={`${value}-${valueIndex}`}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-700"
          >
            {value}

            <button
              type="button"
              onClick={() => onRemoveValue(valueIndex)}
              className="text-slate-400 hover:text-red-500"
              title="Remove value"
            >
              ×
            </button>
          </span>
        ))}

        {group.values.length === 0 && (
          <span className="py-1.5 text-xs text-slate-400">
            No values added.
          </span>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={valueInput}
          onChange={(e) => setValueInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddValue();
            }
          }}
          placeholder="Type a value and press Enter"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <button
          type="button"
          onClick={handleAddValue}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}
