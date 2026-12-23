"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, ArrowLeft, Search, Layers, ChevronDown, Check, X } from "lucide-react";
import { api } from "@/lib/api";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100";
const labelCls = "block text-sm text-gray-600 mb-1.5";

interface SelectOption {
    value: string;
    label: string;
    searchText?: string;
}

function SearchableSelect({
    value,
    onChange,
    options,
    placeholder = "Select...",
    searchPlaceholder = "Type to search..."
}: {
    value: string;
    onChange: (val: string) => void;
    options: SelectOption[];
    placeholder?: string;
    searchPlaceholder?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        const onDocClick = (e: MouseEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", onDocClick);
        return () => document.removeEventListener("mousedown", onDocClick);
    }, []);

    useEffect(() => {
        if (open) {
            setTimeout(() => inputRef.current?.focus(), 10);
        } else {
            setQuery("");
        }
    }, [open]);

    const selected = useMemo(
        () => options.find((o) => o.value === value) || null,
        [options, value]
    );

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return options.slice(0, 80);
        return options
            .filter((o) => (o.searchText || o.label).toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
            .slice(0, 80);
    }, [options, query]);

    return (
        <div ref={wrapRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`${field} flex items-center justify-between gap-2 text-left cursor-pointer border border-transparent focus:border-blue-500`}
            >
                <span className="truncate text-gray-900">
                    {selected ? selected.label : (value || placeholder)}
                </span>
                <ChevronDown className={`h-4 w-4 text-gray-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-white border border-gray-200 shadow-lg overflow-hidden">
                    <div className="p-2 border-b border-gray-100 flex items-center gap-2">
                        <Search className="h-3.5 w-3.5 text-gray-400 shrink-0 ml-1" />
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={searchPlaceholder}
                            className="w-full text-sm text-gray-900 placeholder:text-gray-400 outline-none bg-transparent py-1"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>

                    <div className="max-h-60 overflow-y-auto py-1">
                        {filtered.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-gray-400">
                                No matches for &ldquo;{query}&rdquo;
                            </div>
                        ) : (
                            filtered.map((opt) => {
                                const isSelected = opt.value === value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => {
                                            onChange(opt.value);
                                            setOpen(false);
                                        }}
                                        className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                            isSelected
                                                ? "bg-blue-50 text-blue-700 font-medium"
                                                : "text-gray-700 hover:bg-gray-50"
                                        }`}
                                    >
                                        <span className="truncate">{opt.label}</span>
                                        {isSelected && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

const emptyRule = {
    ruleType: "global",
    provider: "all",
    country: "all",
    service: "all",
    markupType: "percentage",
    markupValue: 20,
    currency: "USD"
};

export default function PricingRulesPage() {
    const [rules, setRules] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editingRule, setEditingRule] = useState<any>(null);
    const [search, setSearch] = useState("");
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [formData, setFormData] = useState(emptyRule);
    const [countries, setCountries] = useState<any[]>([]);
    const [services, setServices] = useState<any[]>([]);

    const fetchOptions = async () => {
        try {
            const [cRes, sRes] = await Promise.all([
                api.get("/api/numbers/countries"),
                api.get("/api/numbers/available")
            ]);
            setCountries(Array.isArray(cRes) ? cRes : cRes?.data || []);
            setServices(Array.isArray(sRes) ? sRes : sRes?.data || []);
        } catch (error) {
            console.error("Failed to fetch autocomplete options:", error);
        }
    };

    const fetchRules = async () => {
        try {
            const data = await api.get("/api/admin/settings/pricing-rules");
            setRules(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error("Failed to fetch rules:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchRules();
        fetchOptions();
    }, []);

    const countryOptions: SelectOption[] = useMemo(() => {
        const list: SelectOption[] = [{ value: "all", label: "Any/All Countries" }];
        const seen = new Set<string>(["all"]);
        for (const c of countries) {
            const val = String(c.short_name || c.ID || c.code || "");
            if (!val || seen.has(val)) continue;
            seen.add(val);
            list.push({
                value: val,
                label: `${c.name} (${val})`,
                searchText: `${c.name} ${val} ${c.ID || ""}`
            });
        }
        return list;
    }, [countries]);

    const serviceOptions: SelectOption[] = useMemo(() => {
        const list: SelectOption[] = [
            { value: "all", label: "Any/All Services" },
            { value: "esim_plan", label: "eSIM Plan (esim_plan)" },
            { value: "rental", label: "Rental Number (rental)" }
        ];
        const seen = new Set<string>(["all", "esim_plan", "rental"]);
        for (const s of services) {
            const val = String(s.ID || s.id || "");
            if (!val || seen.has(val)) continue;
            seen.add(val);
            list.push({
                value: val,
                label: `${s.name} (${val})`,
                searchText: `${s.name} ${val}`
            });
        }
        return list;
    }, [services]);

    const serviceNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const s of services) {
            if (s.ID) map.set(String(s.ID), s.name);
        }
        return map;
    }, [services]);

    const countryNameByKey = useMemo(() => {
        const map = new Map<string, string>();
        for (const c of countries) {
            if (c.short_name) map.set(String(c.short_name).toUpperCase(), c.name);
            if (c.ID) map.set(String(c.ID), c.name);
        }
        return map;
    }, [countries]);

    const closeForm = () => {
        setShowForm(false);
        setEditingRule(null);
        setFormData(emptyRule);
    };

    const openEdit = (rule: any) => {
        setFeedback(null);
        setEditingRule(rule);
        setFormData({
            ruleType: rule.ruleType || "global",
            provider: rule.provider || "all",
            country: rule.country || "all",
            service: rule.service || "all",
            markupType: rule.markupType || "percentage",
            markupValue: rule.markupValue !== undefined ? rule.markupValue : 20,
            currency: rule.currency || "USD"
        });
        setShowForm(true);
    };

    const openCreate = () => {
        setFeedback(null);
        setEditingRule(null);
        setFormData(emptyRule);
        setShowForm(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setFeedback(null);
        try {
            if (editingRule) {
                await api.put(`/api/admin/settings/pricing-rules/${editingRule._id}`, formData);
                setFeedback({ type: "success", text: "Pricing rule updated." });
            } else {
                await api.post("/api/admin/settings/pricing-rules", formData);
                setFeedback({ type: "success", text: "Pricing rule created." });
            }
            closeForm();
            await fetchRules();
        } catch (error: any) {
            setFeedback({ type: "error", text: error?.message || "Failed to save rule." });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Delete this pricing rule?")) return;
        try {
            await api.delete(`/api/admin/settings/pricing-rules/${id}`);
            setFeedback({ type: "success", text: "Pricing rule deleted." });
            await fetchRules();
        } catch (error: any) {
            setFeedback({ type: "error", text: error?.message || "Failed to delete rule." });
        }
    };

    const filtered = rules.filter((r) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        const sName = serviceNameById.get(String(r.service)) || "";
        const cName = countryNameByKey.get(String(r.country).toUpperCase()) || "";
        return `${r.ruleType} ${r.provider} ${r.country} ${cName} ${r.service} ${sName} ${r.currency}`.toLowerCase().includes(q);
    });

    if (isLoading) return <div className="p-8 text-center text-gray-500">Loading pricing rules...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    {showForm && (
                        <button type="button" onClick={closeForm} className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 cursor-pointer">
                            <ArrowLeft className="h-4 w-4" /> Back to pricing rules
                        </button>
                    )}
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        {showForm ? (editingRule ? "Edit pricing rule" : "Add pricing rule") : "Pricing Rules"}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Hierarchical markups applied above wholesale provider cost. Standard users are protected by a 10% minimum profit floor (Resellers use their custom floor).
                    </p>
                </div>
                {!showForm && (
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
                    >
                        <Plus className="mr-2 h-4 w-4" /> Add Rule
                    </button>
                )}
            </div>

            {feedback && (
                <div className={`rounded-xl px-4 py-3 text-sm font-medium ${feedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>
                    {feedback.text}
                </div>
            )}

            {showForm ? (
                <form onSubmit={handleSave} className="bg-white rounded-2xl px-5 py-6 sm:px-6 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <label className={labelCls}>Rule type</label>
                            <select
                                className={field}
                                value={formData.ruleType}
                                onChange={(e) => setFormData({ ...formData, ruleType: e.target.value })}
                            >
                                <option value="global">Global (Fallback)</option>
                                <option value="provider">Provider Level</option>
                                <option value="country">Country Level</option>
                                <option value="service">Service Level</option>
                                <option value="country_service">Country + Service (Highest priority)</option>
                            </select>
                        </div>

                        {["provider", "country_service"].includes(formData.ruleType) && (
                            <div>
                                <label className={labelCls}>Provider</label>
                                <select
                                    className={field}
                                    value={formData.provider}
                                    onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                                    required
                                >
                                    <option value="all">Any/All Providers</option>
                                    <option value="smspool">SMSPool</option>
                                    <option value="smshero">SMSHero</option>
                                    <option value="foxsims">FoxSims</option>
                                    <option value="emstar">EmstarOTP</option>
                                    <option value="telnyx">Telnyx</option>
                                    <option value="esim">eSIM Provider</option>
                                </select>
                            </div>
                        )}

                        {["country", "country_service"].includes(formData.ruleType) && (
                            <div>
                                <label className={labelCls}>Country</label>
                                <SearchableSelect
                                    value={formData.country}
                                    onChange={(val) => setFormData({ ...formData, country: val })}
                                    options={countryOptions}
                                    placeholder="Select country..."
                                    searchPlaceholder="Search country (e.g. United States, GB)..."
                                />
                            </div>
                        )}

                        {["service", "country_service"].includes(formData.ruleType) && (
                            <div>
                                <label className={labelCls}>Service</label>
                                <SearchableSelect
                                    value={formData.service}
                                    onChange={(val) => setFormData({ ...formData, service: val })}
                                    options={serviceOptions}
                                    placeholder="Select service..."
                                    searchPlaceholder="Search service (e.g. WhatsApp, Telegram, 1012)..."
                                />
                            </div>
                        )}

                        <div>
                            <label className={labelCls}>Currency</label>
                            <select
                                className={field}
                                value={formData.currency}
                                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                            >
                                <option value="USD">USD</option>
                                <option value="NGN">NGN</option>
                            </select>
                        </div>

                        <div>
                            <label className={labelCls}>Markup type</label>
                            <select
                                className={field}
                                value={formData.markupType}
                                onChange={(e) => setFormData({ ...formData, markupType: e.target.value })}
                            >
                                <option value="percentage">Percentage (%)</option>
                                <option value="fixed">Fixed Amount (+)</option>
                            </select>
                        </div>

                        <div className="sm:col-span-2">
                            <label className={labelCls}>
                                {formData.markupType === "percentage" ? "Markup percentage (%)" : `Fixed markup amount (${formData.currency})`}
                            </label>
                            <input
                                type="number"
                                step={formData.markupType === "percentage" ? "0.1" : "0.01"}
                                className={field}
                                value={formData.markupValue}
                                onChange={(e) => setFormData({ ...formData, markupValue: Number(e.target.value) })}
                                required
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50 cursor-pointer">
                            Cancel
                        </button>
                        <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
                            {saving ? "Saving..." : "Save Rule"}
                        </button>
                    </div>
                </form>
            ) : (
                <>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search rule type, provider, country, service name or ID..."
                            className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm outline-none"
                        />
                    </div>

                    <div className="rounded-2xl bg-white overflow-x-auto">
                        <table className="min-w-full">
                            <thead className="text-xs uppercase text-gray-400">
                                <tr>
                                    <th className="px-6 py-3 text-left font-medium">Type</th>
                                    <th className="px-6 py-3 text-left font-medium">Target</th>
                                    <th className="px-6 py-3 text-left font-medium">Markup</th>
                                    <th className="px-6 py-3 text-left font-medium">Currency</th>
                                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((rule) => {
                                    const sName = rule.service && rule.service !== "all" ? serviceNameById.get(String(rule.service)) : null;
                                    const cName = rule.country && rule.country !== "all" ? countryNameByKey.get(String(rule.country).toUpperCase()) : null;
                                    const targets = [
                                        rule.provider && rule.provider !== "all" ? `Provider: ${rule.provider}` : null,
                                        rule.country && rule.country !== "all" ? `Country: ${cName ? `${cName} (${rule.country})` : rule.country}` : null,
                                        rule.service && rule.service !== "all" ? `Service: ${sName ? `${sName} (${rule.service})` : rule.service}` : null
                                    ].filter(Boolean);

                                    return (
                                        <tr key={rule._id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 text-sm">
                                                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800 uppercase">
                                                    {rule.ruleType || "legacy"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-700">
                                                {targets.length > 0 ? targets.join(" · ") : <span className="text-gray-400">All traffic</span>}
                                            </td>
                                            <td className="px-6 py-4 text-sm font-medium text-gray-900">
                                                {rule.markupType === "percentage" ? `${rule.markupValue}%` : `+${rule.markupValue} ${rule.currency}`}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">{rule.currency || "USD"}</td>
                                            <td className="px-6 py-4 text-right text-sm whitespace-nowrap space-x-3">
                                                <button type="button" onClick={() => openEdit(rule)} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                                    Edit
                                                </button>
                                                <button type="button" onClick={() => handleDelete(rule._id)} className="text-red-600 font-semibold hover:underline cursor-pointer">
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filtered.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-gray-400 text-sm">
                                            <Layers className="h-7 w-7 mx-auto mb-2 text-gray-300" />
                                            No pricing rules found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
