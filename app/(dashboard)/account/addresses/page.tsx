"use client";
import { FormEvent, useEffect, useState } from "react";
type Address = {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  full_address: string;
  city: string;
  zone: string | null;
  is_default: boolean;
};
const empty = {
  label: "Home",
  recipient_name: "",
  phone: "",
  full_address: "",
  city: "",
  zone: "",
  is_default: false,
};
export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState<any>(empty);
  const [error, setError] = useState("");
  async function load() {
    const response = await fetch("/api/customer/addresses");
    const result = await response.json();
    if (!response.ok) setError(result.error || "Unable to load addresses");
    else setAddresses(result.addresses || []);
  }
  useEffect(() => {
    load();
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/customer/addresses", {
      method: form.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Save failed");
    else {
      setForm(empty);
      load();
    }
  }
  async function remove(id: string) {
    await fetch(`/api/customer/addresses?id=${id}`, { method: "DELETE" });
    load();
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <section className="rounded-xl border bg-white p-5">
        <h2 className="text-xl font-bold">Address book</h2>
        {addresses.map((address) => (
          <div key={address.id} className="mt-4 rounded-lg border p-4">
            <div className="flex justify-between">
              <p className="font-semibold">
                {address.label}{" "}
                {address.is_default && (
                  <span className="text-xs text-orange-600">Default</span>
                )}
              </p>
              <div className="space-x-3 text-sm">
                <button
                  onClick={() => setForm(address)}
                  className="text-orange-600"
                >
                  Edit
                </button>
                <button
                  onClick={() => remove(address.id)}
                  className="text-red-600"
                >
                  Delete
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm leading-6">
              {address.recipient_name}
              <br />
              {address.phone}
              <br />
              {address.full_address}, {address.city} {address.zone}
            </p>
          </div>
        ))}
        {!addresses.length && (
          <p className="mt-5 text-sm text-slate-500">No saved addresses.</p>
        )}
      </section>
      <form
        onSubmit={save}
        className="h-fit space-y-3 rounded-xl border bg-white p-5"
      >
        <h2 className="font-bold">
          {form.id ? "Edit address" : "Add address"}
        </h2>
        {[
          ["recipient_name", "Recipient name"],
          ["phone", "Phone"],
          ["full_address", "Full address"],
          ["city", "City"],
          ["zone", "Zone"],
        ].map(([key, label]) => (
          <label key={key} className="block text-sm font-medium">
            {label}
            <input
              required={key !== "zone"}
              value={form[key]}
              onChange={(event) =>
                setForm({ ...form, [key]: event.target.value })
              }
              className="mt-1 w-full rounded-lg border px-3 py-2"
            />
          </label>
        ))}
        <select
          value={form.label}
          onChange={(event) => setForm({ ...form, label: event.target.value })}
          className="w-full rounded-lg border px-3 py-2"
        >
          <option>Home</option>
          <option>Work</option>
        </select>
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.is_default}
            onChange={(event) =>
              setForm({ ...form, is_default: event.target.checked })
            }
          />{" "}
          Set as default
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-lg bg-orange-500 py-3 font-semibold text-white">
          Save address
        </button>
      </form>
    </div>
  );
}
