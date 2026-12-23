"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Sparkles, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SearchableSelect } from "@/components/SearchableSelect";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100";
const label = "block text-sm text-gray-600 mb-1.5";

const PROVIDER_LABELS: Record<string, string> = {
    foxsims: "FoxSims (USA)",
    emstar: "Emstar USA Server 1",
    smshero: "Hero SMS"
};

export default function OffersPage() {
    const [loading, setLoading] = useState(true);
    const [loadingServices, setLoadingServices] = useState(false);
    const [saving, setSaving] = useState(false);
    const [offers, setOffers] = useState<any[]>([]);
    const [exchangeRate, setExchangeRate] = useState<number>(1500);
    const [providerServices, setProviderServices] = useState<any[]>([]);
    const [heroCountries, setHeroCountries] = useState<any[]>([]);
    const [quests, setQuests] = useState<any[]>([]);
    const [coupons, setCoupons] = useState<any[]>([]);
    const [search, setSearch] = useState("");
    const [editing, setEditing] = useState<any>(null);
    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState("");

    const empty = {
        provider: "foxsims",
        countryCode: "us",
        countryName: "United States",
        heroMaxPrice: "",
        foxServiceId: "",
        foxServiceName: "",
        markupType: "percent",
        markupValue: 40,
        sellingPriceUSD: "",
        accessMode: "open",
        questId: "",
        allowedCouponIds: [] as string[],
        startsAt: "",
        endsAt: "",
        maxPurchasesPerUser: "",
        sortOrder: 0,
        enabled: true,
        isActive: true
    };
    const [form, setForm] = useState<any>(empty);

    const load = async () => {
        try {
            const [o, q, c] = await Promise.all([
                api.get("/api/admin/offers"),
                api.get("/api/admin/quests"),
                api.get("/api/admin/offer-coupons")
            ]);
            setOffers(o?.data || []);
            if (o?.exchangeRate) setExchangeRate(Number(o.exchangeRate));
            setQuests(q?.quests || []);
            setCoupons(c?.data || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const loadProviderServices = async (provider: string, countryCode: string) => {
        setLoadingServices(true);
        try {
            const params = new URLSearchParams({ provider });
            if (provider === "smshero" && countryCode) params.set("country", countryCode);
            const res = await api.get(`/api/admin/offers/provider-services?${params.toString()}`);
            setProviderServices(res?.data || []);
            if (res?.exchangeRate) setExchangeRate(Number(res.exchangeRate));
        } catch (err) {
            console.error(err);
            setProviderServices([]);
        } finally {
            setLoadingServices(false);
        }
    };

    const loadHeroCountries = async () => {
        if (heroCountries.length > 0) return;
        try {
            const res = await api.get("/api/admin/offers/hero-countries");
            setHeroCountries(res?.data || []);
        } catch {
            setHeroCountries([]);
        }
    };

    useEffect(() => { load(); }, []);

    useEffect(() => {
        if (!showForm) return;
        if (form.provider === "smshero") {
            loadHeroCountries();
        }
        loadProviderServices(form.provider || "foxsims", form.countryCode || "187");
    }, [showForm, form.provider, form.countryCode]);

    const selectedService = useMemo(
        () => providerServices.find((s) => String(s.id) === String(form.foxServiceId)),
        [providerServices, form.foxServiceId]
    );

    const livePreview = useMemo(() => {
        const wholesaleUsd = selectedService?.wholesaleUsd != null ? Number(selectedService.wholesaleUsd) : null;
        const wholesaleNgn = selectedService?.wholesaleNgn != null
            ? Number(selectedService.wholesaleNgn)
            : (wholesaleUsd != null ? wholesaleUsd * exchangeRate : null);

        let sellUsd: number | null = null;
        if (form.sellingPriceUSD !== "" && form.sellingPriceUSD != null && Number(form.sellingPriceUSD) > 0) {
            sellUsd = Number(form.sellingPriceUSD);
        } else if (form.markupType === "fixed_usd") {
            sellUsd = Number(form.markupValue) || 0;
        } else if (wholesaleUsd != null) {
            sellUsd = wholesaleUsd * (1 + (Number(form.markupValue) || 0) / 100);
        }
        const sellNgn = sellUsd != null ? sellUsd * exchangeRate : null;
        const profitUsd = sellUsd != null && wholesaleUsd != null ? sellUsd - wholesaleUsd : null;
        const profitNgn = sellNgn != null && wholesaleNgn != null ? sellNgn - wholesaleNgn : null;
        return { wholesaleUsd, wholesaleNgn, sellUsd, sellNgn, profitUsd, profitNgn };
    }, [selectedService, form.sellingPriceUSD, form.markupType, form.markupValue, exchangeRate]);

    const filtered = offers.filter((o) =>
        `${o.foxServiceName} ${o.foxServiceId} ${o.provider || "foxsims"} ${o.countryName || ""} ${o.accessMode}`
            .toLowerCase()
            .includes(search.trim().toLowerCase())
    );

    const openCreate = () => {
        setError("");
        setEditing(null);
        setForm(empty);
        setShowForm(true);
    };

    const openEdit = (o: any) => {
        setError("");
        setEditing(o);
        setForm({
            ...empty,
            ...o,
            provider: o.provider || "foxsims",
            countryCode: o.countryCode || "us",
            countryName: o.countryName || "United States",
            heroMaxPrice: o.heroMaxPrice ?? "",
            sellingPriceUSD: o.sellingPriceUSD ?? "",
            questId: o.questId?._id || o.questId || "",
            startsAt: o.startsAt ? String(o.startsAt).slice(0, 16) : "",
            endsAt: o.endsAt ? String(o.endsAt).slice(0, 16) : "",
            maxPurchasesPerUser: o.maxPurchasesPerUser ?? "",
            allowedCouponIds: (o.allowedCouponIds || []).map((id: any) => String(id._id || id))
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
        if (!form.foxServiceId || !form.foxServiceName) {
            setError("Pick a provider service.");
            return;
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                heroMaxPrice: form.heroMaxPrice === "" ? null : Number(form.heroMaxPrice),
                sellingPriceUSD: form.sellingPriceUSD === "" ? null : Number(form.sellingPriceUSD),
                questId: form.questId || null,
                maxPurchasesPerUser: form.maxPurchasesPerUser === "" ? null : Number(form.maxPurchasesPerUser),
                startsAt: form.startsAt || null,
                endsAt: form.endsAt || null
            };
            delete payload.stats;
            delete payload._id;
            delete payload.__v;
            delete payload.createdAt;
            delete payload.updatedAt;
            if (editing?._id) await api.put(`/api/admin/offers/${editing._id}`, payload);
            else await api.post("/api/admin/offers", payload);
            closeForm();
            await load();
        } catch (err: any) {
            setError(err.message || "Failed to save offer");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading offers...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    {showForm ? (
                        <button type="button" onClick={closeForm} className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 cursor-pointer">
                            <ArrowLeft className="h-4 w-4" /> Back to offers
                        </button>
                    ) : null}
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        {showForm ? (editing ? "Edit offer" : "Add offer") : "Offers"}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Multi-provider offers across FoxSims, Emstar USA Server 1, and Hero SMS · Effective rate: $1 = ₦{exchangeRate.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </p>
                </div>
                {!showForm && (
                    <button onClick={openCreate} className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer">
                        <Plus className="mr-2 h-4 w-4" /> Add Offer
                    </button>
                )}
            </div>

            {showForm ? (
                <div className="bg-white rounded-2xl px-5 py-6 sm:px-6 space-y-5">
                    {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
                    {editing?.stats ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-gray-50 px-4 py-3">
                            <div>
                                <p className="text-xs text-gray-500">Bought</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.purchased || 0}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">Buyers</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.buyers || 0}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">Waiting</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.waiting || 0}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500">Completed</p>
                                <p className="text-lg font-semibold text-gray-900">{editing.stats.completed || 0}</p>
                            </div>
                        </div>
                    ) : null}

                    {/* Provider & Country selection */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={label}>Fulfillment Provider</label>
                            <select
                                className={field}
                                value={form.provider}
                                onChange={(e) => {
                                    const nextProv = e.target.value;
                                    setForm({
                                        ...form,
                                        provider: nextProv,
                                        countryCode: nextProv === "smshero" ? "187" : "us",
                                        countryName: "United States",
                                        foxServiceId: "",
                                        foxServiceName: ""
                                    });
                                }}
                            >
                                <option value="foxsims">FoxSims (USA)</option>
                                <option value="emstar">EmstarOTP (USA Server 1)</option>
                                <option value="smshero">Hero SMS (Multi-Country)</option>
                            </select>
                        </div>

                        {form.provider === "smshero" ? (
                            <div>
                                <label className={label}>Hero SMS Country</label>
                                <SearchableSelect
                                    value={String(form.countryCode || "187")}
                                    onChange={(v) => {
                                        const c = heroCountries.find((x) => String(x.id) === v);
                                        setForm({ ...form, countryCode: v, countryName: c?.name || v, foxServiceId: "", foxServiceName: "" });
                                    }}
                                    placeholder="Select country..."
                                    options={heroCountries.map((c) => ({
                                        value: String(c.id),
                                        label: `${c.name} (${c.id})`
                                    }))}
                                />
                            </div>
                        ) : (
                            <div>
                                <label className={label}>Country</label>
                                <input type="text" className={field} value="United States (USA)" disabled />
                            </div>
                        )}
                    </div>

                    <div>
                        <label className={label}>
                            {PROVIDER_LABELS[form.provider] || "Provider"} Service {loadingServices ? "(loading live prices...)" : ""}
                        </label>
                        <SearchableSelect
                            value={form.foxServiceId}
                            onChange={(v) => {
                                const s = providerServices.find((x) => String(x.id) === v);
                                setForm({ ...form, foxServiceId: v, foxServiceName: s?.name || v });
                            }}
                            placeholder={loadingServices ? "Loading services..." : "Select service..."}
                            options={providerServices.map((s) => {
                                const usd = s.wholesaleUsd != null ? `$${Number(s.wholesaleUsd).toFixed(2)}` : "";
                                const ngn = s.wholesaleNgn != null ? `₦${Math.round(Number(s.wholesaleNgn)).toLocaleString()}` : "";
                                const priceTag = usd && ngn ? ` · ${usd} (${ngn})` : (ngn ? ` · ${ngn}` : (usd ? ` · ${usd}` : ""));
                                return {
                                    value: String(s.id),
                                    label: `${s.name} (${s.id})${priceTag}`
                                };
                            })}
                        />
                    </div>

                    {/* Live Provider Wholesale + Naira Rate Preview */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-blue-50/60 border border-blue-100 px-4 py-3 text-xs">
                        <div>
                            <p className="text-gray-500">Naira Rate</p>
                            <p className="font-semibold text-gray-900 mt-0.5">$1 = ₦{exchangeRate.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                        </div>
                        <div>
                            <p className="text-gray-500">Provider Wholesale</p>
                            <p className="font-semibold text-gray-900 mt-0.5">
                                {livePreview.wholesaleUsd != null
                                    ? `$${livePreview.wholesaleUsd.toFixed(2)} · ₦${Math.round(livePreview.wholesaleNgn || 0).toLocaleString()}`
                                    : "Select service"}
                            </p>
                        </div>
                        <div>
                            <p className="text-gray-500">Customer Sell Price</p>
                            <p className="font-semibold text-blue-700 mt-0.5">
                                {livePreview.sellUsd != null
                                    ? `$${livePreview.sellUsd.toFixed(2)} · ₦${Math.round(livePreview.sellNgn || 0).toLocaleString()}`
                                    : "—"}
                            </p>
                        </div>
                        <div>
                            <p className="text-gray-500">Est. Margin</p>
                            <p className={cn(
                                "font-semibold mt-0.5",
                                livePreview.profitUsd != null && livePreview.profitUsd < 0 ? "text-red-600" : "text-emerald-700"
                            )}>
                                {livePreview.profitUsd != null
                                    ? `$${livePreview.profitUsd.toFixed(2)} · ₦${Math.round(livePreview.profitNgn || 0).toLocaleString()}`
                                    : "—"}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={label}>Markup type</label>
                            <select className={field} value={form.markupType} onChange={(e) => setForm({ ...form, markupType: e.target.value })}>
                                <option value="percent">Percent on wholesale</option>
                                <option value="fixed_usd">Fixed USD (if no override)</option>
                            </select>
                        </div>
                        <div>
                            <label className={label}>Markup value</label>
                            <input type="number" className={field} value={form.markupValue} onChange={(e) => setForm({ ...form, markupValue: Number(e.target.value) })} />
                        </div>
                        <div>
                            <label className={label}>Override sell price USD (optional)</label>
                            <input type="number" step="0.01" className={field} value={form.sellingPriceUSD} onChange={(e) => setForm({ ...form, sellingPriceUSD: e.target.value })} placeholder="Leave empty to use markup" />
                        </div>
                        {form.provider === "smshero" && (
                            <div>
                                <label className={label}>Hero SMS Max Price USD (optional)</label>
                                <input type="number" step="0.01" className={field} value={form.heroMaxPrice} onChange={(e) => setForm({ ...form, heroMaxPrice: e.target.value })} placeholder="e.g. 0.80" />
                            </div>
                        )}
                        <div>
                            <label className={label}>Access mode</label>
                            <select className={field} value={form.accessMode} onChange={(e) => setForm({ ...form, accessMode: e.target.value })}>
                                <option value="open">Open — anyone can buy</option>
                                <option value="quest">Quest unlock only</option>
                                <option value="coupon">Coupon required</option>
                                <option value="quest_and_coupon">Quest + coupon</option>
                            </select>
                        </div>
                        {(form.accessMode === "quest" || form.accessMode === "quest_and_coupon") && (
                            <div>
                                <label className={label}>Linked quest</label>
                                <select className={field} value={form.questId} onChange={(e) => setForm({ ...form, questId: e.target.value })}>
                                    <option value="">Select quest...</option>
                                    {quests.map((q) => <option key={q._id} value={q._id}>{q.title}</option>)}
                                </select>
                            </div>
                        )}
                        <div>
                            <label className={label}>Sort order</label>
                            <input type="number" className={field} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} />
                        </div>
                        <div>
                            <label className={label}>Max purchases / user</label>
                            <input type="number" className={field} value={form.maxPurchasesPerUser} onChange={(e) => setForm({ ...form, maxPurchasesPerUser: e.target.value })} />
                        </div>
                        <div>
                            <label className={label}>Starts</label>
                            <input type="datetime-local" className={field} value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
                        </div>
                        <div>
                            <label className={label}>Ends</label>
                            <input type="datetime-local" className={field} value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
                        </div>
                    </div>

                    {(form.accessMode === "coupon" || form.accessMode === "quest_and_coupon") && (
                        <div>
                            <label className={label}>Allowed coupons (auto-syncs with Offer Coupons)</label>
                            <select
                                multiple
                                className={`${field} h-28`}
                                value={form.allowedCouponIds}
                                onChange={(e) => setForm({ ...form, allowedCouponIds: Array.from(e.target.selectedOptions).map((opt) => opt.value) })}
                            >
                                {coupons.map((c) => <option key={c._id} value={c._id}>{c.name} {c.isUnique ? "(unique)" : c.code}</option>)}
                            </select>
                        </div>
                    )}

                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
                        Enabled
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50 cursor-pointer">Cancel</button>
                        <button type="button" onClick={save} disabled={saving} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm disabled:opacity-50 cursor-pointer">{saving ? "Saving..." : "Save"}</button>
                    </div>
                </div>
            ) : (
                <>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search service or provider..." className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm outline-none" />
                    </div>
                    <div className="rounded-2xl bg-white overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="min-w-full">
                                <thead className="text-xs uppercase text-gray-400">
                                    <tr>
                                        <th className="px-6 py-3 text-left font-medium">Service &amp; Provider</th>
                                        <th className="px-6 py-3 text-left font-medium">Pricing (USD / NGN)</th>
                                        <th className="px-6 py-3 text-left font-medium">Access</th>
                                        <th className="px-6 py-3 text-left font-medium">Usage</th>
                                        <th className="px-6 py-3 text-left font-medium">Status</th>
                                        <th className="px-6 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filtered.map((o) => {
                                        const prov = o.provider || "foxsims";
                                        return (
                                            <tr key={o._id} className="hover:bg-gray-50">
                                                <td className="px-6 py-4 text-sm">
                                                    <div className="font-medium text-gray-900">
                                                        {o.foxServiceName} <span className="text-gray-400 text-xs">({o.foxServiceId})</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 mt-1">
                                                        <span className={cn(
                                                            "px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase",
                                                            prov === "emstar" ? "bg-blue-50 text-blue-700" :
                                                                prov === "smshero" ? "bg-purple-50 text-purple-700" :
                                                                    "bg-amber-50 text-amber-700"
                                                        )}>
                                                            {PROVIDER_LABELS[prov] || prov}
                                                        </span>
                                                        {o.countryName && (
                                                            <span className="text-[11px] text-gray-400">{o.countryName}</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-sm">
                                                    {o.sellingPriceUSD != null ? (
                                                        <div>
                                                            <span className="font-semibold text-gray-900">${Number(o.sellingPriceUSD).toFixed(2)}</span>
                                                            <span className="text-xs text-gray-500 ml-1.5">(₦{Math.round(Number(o.sellingPriceUSD) * exchangeRate).toLocaleString()})</span>
                                                        </div>
                                                    ) : (
                                                        <span>{o.markupType === "percent" ? `${o.markupValue}% markup` : `$${o.markupValue}`}</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-sm">{o.accessMode}</td>
                                                <td className="px-6 py-4 text-sm">
                                                    <div className="font-medium text-gray-900">{o.stats?.purchased || 0} bought</div>
                                                    <div className="text-xs text-gray-400">{o.stats?.buyers || 0} buyers · {o.stats?.completed || 0} done · {o.stats?.waiting || 0} waiting</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={cn("px-2.5 py-1 rounded-full text-xs font-medium", o.enabled && o.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700")}>
                                                        {o.enabled && o.isActive ? "Live" : "Off"}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right text-sm">
                                                    <button className="text-blue-600 font-semibold mr-3 cursor-pointer" onClick={() => openEdit(o)}>Edit</button>
                                                    <button className="text-red-600 font-semibold cursor-pointer" onClick={async () => { if (!confirm("Delete this offer?")) return; await api.delete(`/api/admin/offers/${o._id}`); load(); }}>Delete</button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filtered.length === 0 && (
                                        <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-500"><Sparkles className="mx-auto mb-2 h-8 w-8 text-gray-300" />No offers yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
