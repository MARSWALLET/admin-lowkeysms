"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Tag, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100";
const label = "block text-sm text-gray-600 mb-1.5";

export default function OfferCouponsPage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [coupons, setCoupons] = useState<any[]>([]);
    const [offers, setOffers] = useState<any[]>([]);
    const [search, setSearch] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<any>(null);
    const [error, setError] = useState("");
    const empty = {
        name: "",
        code: "",
        isUnique: false,
        discountType: "percent",
        discountValue: 20,
        applicableOfferIds: [] as string[],
        maxUses: "",
        maxUsesPerUser: 1,
        expiresAt: "",
        expiresInHours: "",
        currencies: "both",
        isActive: true
    };
    const [form, setForm] = useState<any>(empty);

    const load = async () => {
        try {
            const [c, o] = await Promise.all([api.get("/api/admin/offer-coupons"), api.get("/api/admin/offers")]);
            setCoupons(c?.data || []);
            setOffers(o?.data || []);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => { load(); }, []);

    const filtered = coupons.filter((c) => `${c.name} ${c.code} ${c.discountType}`.toLowerCase().includes(search.trim().toLowerCase()));

    const openCreate = () => {
        setError("");
        setEditing(null);
        setForm(empty);
        setShowForm(true);
    };

    const openEdit = (c: any) => {
        setError("");
        setEditing(c);
        setForm({
            ...empty,
            ...c,
            code: c.code || "",
            applicableOfferIds: (c.applicableOfferIds || []).map((x: any) => String(x._id || x)),
            maxUses: c.maxUses ?? "",
            expiresAt: c.expiresAt ? String(c.expiresAt).slice(0, 16) : "",
            expiresInHours: c.expiresInHours ?? ""
        });
        setShowForm(true);
    };

    const closeForm = () => {
        setShowForm(false);
        setEditing(null);
        setError("");
        setForm(empty);
    };

    const save = async () => {
        setError("");
        if (!form.name || !form.discountType) { setError("Name and discount type are required."); return; }
        if (!form.isUnique && !form.code) { setError("Shared coupons need a code."); return; }
        setSaving(true);
        try {
            const payload = {
                ...form,
                code: form.isUnique ? null : String(form.code).toUpperCase(),
                maxUses: form.maxUses === "" ? null : Number(form.maxUses),
                expiresAt: form.expiresAt || null,
                expiresInHours: form.expiresInHours === "" ? null : Number(form.expiresInHours)
            };
            delete payload.stats;
            delete payload.usedCount;
            delete payload._id;
            delete payload.__v;
            delete payload.createdAt;
            delete payload.updatedAt;
            if (editing?._id) await api.put(`/api/admin/offer-coupons/${editing._id}`, payload);
            else await api.post("/api/admin/offer-coupons", payload);
            closeForm();
            await load();
        } catch (err: any) {
            setError(err.message || "Failed to save");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading coupons...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    {showForm ? (
                        <button type="button" onClick={closeForm} className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900">
                            <ArrowLeft className="h-4 w-4" /> Back to coupons
                        </button>
                    ) : null}
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        {showForm ? (editing ? "Edit coupon" : "Add coupon") : "Offer Coupons"}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">These codes only work on Offers. They never apply to catalog, Cheap, rentals, or whitelabel.</p>
                </div>
                {!showForm && (
                    <button onClick={openCreate} className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                        <Plus className="mr-2 h-4 w-4" /> Add Coupon
                    </button>
                )}
            </div>

            {showForm ? (
                <div className="bg-white rounded-2xl px-5 py-6 sm:px-6 space-y-4">
                    {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
                    {editing?.stats ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-gray-50 px-4 py-3">
                            <div>
                                <p className="text-xs text-gray-500">Issued</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.issued || 0}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">Redeemed</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.redeemed || 0}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">Available</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.available || 0}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">Expired</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.expired || 0}</p>
                            </div>
                        </div>
                    ) : null}
                    <div>
                        <label className={label}>Name</label>
                        <input className={field} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input type="checkbox" checked={form.isUnique} onChange={(e) => setForm({ ...form, isUnique: e.target.checked })} />
                        Unique code per user (issued by quests)
                    </label>
                    {!form.isUnique && (
                        <div>
                            <label className={label}>Shared code</label>
                            <input className={`${field} uppercase`} placeholder="e.g. WELCOME20" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
                        </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={label}>Discount type</label>
                            <select className={field} value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
                                <option value="percent">Percent off</option>
                                <option value="fixed">Fixed amount off</option>
                                <option value="set_price">Set price</option>
                                <option value="free">Free (100% off)</option>
                            </select>
                        </div>
                        <div>
                            <label className={label}>Discount value</label>
                            <input type="number" className={field} value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} />
                        </div>
                    </div>
                    <div>
                        <label className={label}>Currencies</label>
                        <select className={field} value={form.currencies} onChange={(e) => setForm({ ...form, currencies: e.target.value })}>
                            <option value="both">USD and NGN</option>
                            <option value="USD">USD only</option>
                            <option value="NGN">NGN only</option>
                        </select>
                    </div>
                    <div>
                        <label className={label}>Applies to offers (empty = all offers)</label>
                        <select multiple className={`${field} h-28`} value={form.applicableOfferIds} onChange={(e) => setForm({ ...form, applicableOfferIds: Array.from(e.target.selectedOptions).map((opt) => opt.value) })}>
                            {offers.map((o) => <option key={o._id} value={o._id}>{o.foxServiceName}</option>)}
                        </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={label}>Max uses (global)</label>
                            <input className={field} placeholder="Unlimited if empty" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} />
                        </div>
                        <div>
                            <label className={label}>Max per user</label>
                            <input type="number" className={field} value={form.maxUsesPerUser} onChange={(e) => setForm({ ...form, maxUsesPerUser: Number(e.target.value) })} />
                        </div>
                        <div>
                            <label className={label}>Expires at</label>
                            <input type="datetime-local" className={field} value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
                        </div>
                        <div>
                            <label className={label}>Expires in hours from issue</label>
                            <input className={field} placeholder="e.g. 24" value={form.expiresInHours} onChange={(e) => setForm({ ...form, expiresInHours: e.target.value })} />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
                        <button type="button" onClick={save} disabled={saving} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm">{saving ? "Saving..." : "Save"}</button>
                    </div>
                </div>
            ) : (
                <>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search coupons..." className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm outline-none" />
                    </div>
                    <div className="rounded-2xl bg-white overflow-hidden">
                        <table className="min-w-full">
                            <thead className="text-xs uppercase text-gray-400">
                                <tr>
                                    <th className="px-6 py-3 text-left font-medium">Name / code</th>
                                    <th className="px-6 py-3 text-left font-medium">Discount</th>
                                    <th className="px-6 py-3 text-left font-medium">Claimed</th>
                                    <th className="px-6 py-3 text-left font-medium">Scope</th>
                                    <th className="px-6 py-3 text-left font-medium">Status</th>
                                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((c) => (
                                    <tr key={c._id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 text-sm"><div className="font-medium">{c.name}</div><div className="text-xs text-gray-400">{c.isUnique ? "Unique per user" : (c.code || "—")}</div></td>
                                        <td className="px-6 py-4 text-sm">{c.discountType} {c.discountValue}</td>
                                        <td className="px-6 py-4 text-sm">
                                            <div className="font-medium text-gray-900">{c.stats?.redeemed || 0}{c.maxUses != null ? ` / ${c.maxUses}` : ""} redeemed</div>
                                            <div className="text-xs text-gray-400">{c.stats?.issued || 0} issued · {c.stats?.available || 0} available · {c.stats?.expired || 0} expired</div>
                                        </td>
                                        <td className="px-6 py-4 text-sm">{(c.applicableOfferIds || []).length ? `${c.applicableOfferIds.length} offer(s)` : "All offers"}</td>
                                        <td className="px-6 py-4"><span className={cn("px-2.5 py-1 rounded-full text-xs", c.isActive ? "bg-green-100 text-green-800" : "bg-gray-100")}>{c.isActive ? "Active" : "Off"}</span></td>
                                        <td className="px-6 py-4 text-right text-sm">
                                            <button className="text-blue-600 font-semibold mr-3" onClick={() => openEdit(c)}>Edit</button>
                                            <button className="text-red-600 font-semibold" onClick={async () => { if (!confirm("Delete coupon?")) return; await api.delete(`/api/admin/offer-coupons/${c._id}`); load(); }}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                                {filtered.length === 0 && <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-500"><Tag className="mx-auto mb-2 h-8 w-8 text-gray-300" />No offer coupons yet.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
