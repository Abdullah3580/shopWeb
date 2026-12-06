"use client";

import { useEffect, useState } from "react";

export const CONFIRMATION_OPTIONS = [
  { value: "unconfirmed", label: "Unconfirmed", tone: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "confirmed", label: "Confirmed", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "no_answer", label: "No answer", tone: "bg-red-50 text-red-700 border-red-200" },
  { value: "call_back", label: "Call back", tone: "bg-blue-50 text-blue-700 border-blue-200" },
] as const;

/** Bangladesh number -> international digits without "+", e.g. 01712345678 -> 8801712345678 */
export function bdPhone(raw: string) {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return `88${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `880${digits}`;
  return digits;
}

export function OrderContact({ name, phone, tranId, total }: { name: string; phone: string; tranId: string; total: number }) {
  const [copied, setCopied] = useState(false);
  const intl = bdPhone(phone);
  const message = `আসসালামু আলাইকুম ${name}, MyShopBD থেকে আপনার অর্ডার ${tranId} (৳${Number(total).toLocaleString()}) কনফার্ম করার জন্য যোগাযোগ করছি। অর্ডারটি কনফার্ম করতে "হ্যাঁ" লিখে রিপ্লাই দিন।`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("Copy this number", phone);
    }
  }

  return (
    <div>
      <span className="font-medium">{name}</span>
      <span className="block text-xs text-slate-500">{phone}</span>
      {intl && (
        <span className="mt-2 flex flex-wrap gap-1.5">
          <a href={`tel:+${intl}`} className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white" title="Call this customer">📞 Call</a>
          <a href={`https://wa.me/${intl}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white" title="Open WhatsApp chat">WhatsApp</a>
          <button type="button" onClick={copy} className="rounded-md border px-2.5 py-1 text-xs font-semibold text-slate-600">{copied ? "Copied" : "Copy"}</button>
        </span>
      )}
    </div>
  );
}

export function ConfirmationBadge({ status }: { status?: string | null }) {
  const option = CONFIRMATION_OPTIONS.find((item) => item.value === status) || CONFIRMATION_OPTIONS[0];
  return <span className={`rounded-full border px-2 py-1 text-xs ${option.tone}`}>{option.label}</span>;
}

export function ConfirmCell({
  order,
  onSave,
  readOnly = false,
}: {
  order: { id: string; confirmation_status?: string | null; confirmation_note?: string | null };
  onSave: (body: { confirmation_status: string; confirmation_note: string }) => Promise<void>;
  readOnly?: boolean;
}) {
  const status = order.confirmation_status || "unconfirmed";
  const [note, setNote] = useState(order.confirmation_note || "");
  useEffect(() => setNote(order.confirmation_note || ""), [order.confirmation_note]);

  if (readOnly) return <ConfirmationBadge status={status} />;

  return (
    <div className="min-w-[160px] space-y-1.5">
      <select value={status} onChange={(event) => onSave({ confirmation_status: event.target.value, confirmation_note: note })} className="w-full rounded border px-2 py-1 text-xs">
        {CONFIRMATION_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <input
        value={note}
        maxLength={300}
        placeholder="নোট (যেমন: বিকেলে কল দিতে বলেছে)"
        onChange={(event) => setNote(event.target.value)}
        onBlur={() => { if (note !== (order.confirmation_note || "")) onSave({ confirmation_status: status, confirmation_note: note }); }}
        onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }}
        className="w-full rounded border px-2 py-1 text-xs"
      />
    </div>
  );
}
