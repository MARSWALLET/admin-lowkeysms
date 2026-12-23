"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Plus, Pencil, Trash2, Search, Phone, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SearchableSelect } from "@/components/SearchableSelect";

interface EmstarMapping {
    _id: string;
    smspoolCountry: string;
    smspoolService: string;
    emstarService: string;
    sellingPriceUSD: number;
    enabled: boolean;
}

interface MappingRef {
    smspoolCountry: string;
    smspoolService: string;
}

const getItemId = (item: any) => String(item?.ID ?? item?.id ?? item?.code ?? item?.value ?? item?.short_name ?? "");
const getItemName = (item: any) => item?.name || item?.eng || item?.service || item?.title || getItemId(item);

const unwrapList = (payload: any): any[] => {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload.data)) return payload.data;
    if (Array.isArray(payload.services)) return payload.services;
    if (payload.data && Array.isArray(payload.data.services)) return payload.data.services;
    if (typeof payload === "object") {
        const first = Object.values(payload)[0];
        if (Array.isArray(first)) return first;
        return Object.entries(payload).map(([key, value]) => (
            typeof value === "object" && value !== null ? { id: key, ...(value as object) } : { id: key, name: String(value) }
        ));
    }
    return [];
};

export default function EmstarMappingsPage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");

    const [mappings, setMappings] = useState<EmstarMapping[]>([]);
    const [heroMappings, setHeroMappings] = useState<MappingRef[]>([]);
    const [foxMappings, setFoxMappings] = useState<MappingRef[]>([]);
    const [editing, setEditing] = useState<EmstarMapping | null>(null);
    const [showModal, setShowModal] = useState(false);

    const [smspoolCountries, setSmspoolCountries] = useState<any[]>([]);
    const [smspoolServices, setSmspoolServices] = useState<any[]>([]);
    const [emstarServices, setEmstarServices] = useState<any[]>([]);

    const [form, setForm] = useState<Partial<EmstarMapping>>({
        smspoolCountry: "",
        smspoolService: "",
        emstarService: "",
        sellingPriceUSD: 1,
        enabled: true
    });

    useEffect(() => {
        fetchInitialData();
    }, []);

    useEffect(() => {
        if (form.smspoolCountry) {
            fetchSmspoolServices(form.smspoolCountry);
        } else {
            setSmspoolServices([]);
        }
    }, [form.smspoolCountry]);

    const fetchInitialData = async () => {
        try {
            await Promise.all([
                fetchMappings(),
                fetchConflictMappings(),
                fetchSmspoolCountries(),
                fetchEmstarServices()
            ]);
        } catch (err) {
            console.error("Failed to load initial data", err);
        } finally {
            setLoading(false);
        }
    };

    const fetchMappings = async () => {
        const data = await api.get("/api/admin/settings/emstar-mappings");
        setMappings(data?.data || []);
    };

    const fetchConflictMappings = async () => {
        const [heroRes, foxRes] = await Promise.allSettled([
            api.get("/api/admin/settings/hero-mappings"),
            api.get("/api/admin/settings/foxsims-mappings")
        ]);
        setHeroMappings(heroRes.status === "fulfilled" ? heroRes.value?.data || [] : []);
        setFoxMappings(foxRes.status === "fulfilled" ? foxRes.value?.data || [] : []);
    };

    const fetchSmspoolCountries = async () => {
        const res = await api.get("/api/admin/settings/emstar-mappings/providers/smspool/countries");
        const list = unwrapList(res?.data ?? res);
        setSmspoolCountries(list);
        if (list.length === 1) {
            setForm((prev) => prev.smspoolCountry ? prev : { ...prev, smspoolCountry: getItemId(list[0]) });
        }
    };

    const fetchSmspoolServices = async (country: string) => {
        try {
            const res = await api.get(`/api/admin/settings/emstar-mappings/providers/smspool/services?country=${country}`);
            setSmspoolServices(unwrapList(res?.data ?? res));
        } catch {
            setSmspoolServices([]);
        }
    };

    const fetchEmstarServices = async () => {
        try {
            const res = await api.get("/api/admin/settings/emstar-mappings/providers/emstar/services");
            setEmstarServices(unwrapList(res?.data ?? res));
        } catch {
            setEmstarServices([]);
        }
    };

    const conflictingProvider = (country?: string, service?: string): string | null => {
        if (!country || !service) return null;
        if (heroMappings.some((m) => String(m.smspoolCountry) === String(country) && String(m.smspoolService) === String(service))) {
            return "Hero SMS";
        }
        if (foxMappings.some((m) => String(m.smspoolCountry) === String(country) && String(m.smspoolService) === String(service))) {
            return "FoxSims";
        }
        return null;
    };

    const emstarName = (id: string) => {
        const match = emstarServices.find((s) => getItemId(s) === String(id));
        return match ? getItemName(match) : id;
    };

    const serviceName = (id: string) => {
        const match = smspoolServices.find((s) => getItemId(s) === String(id));
        return match ? getItemName(match) : id;
    };

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return mappings;
        return mappings.filter((m) =>
            [m.smspoolCountry, m.smspoolService, m.emstarService, emstarName(m.emstarService), String(m.sellingPriceUSD)]
                .join(" ")
                .toLowerCase()
                .includes(q)
        );
    }, [mappings, search, emstarServices]);

    const emptyForm = (): Partial<EmstarMapping> => ({
        smspoolCountry: smspoolCountries.length === 1 ? getItemId(smspoolCountries[0]) : "",
        smspoolService: "",
        emstarService: "",
        sellingPriceUSD: 1,
        enabled: true
    });

    const handleSave = async () => {
        setError("");
        if (!form.smspoolCountry || !form.smspoolService || !form.emstarService || form.sellingPriceUSD === undefined) {
            setError("Country, SMSPool service, Emstar service, and selling price are required.");
            return;
        }
        const conflict = conflictingProvider(form.smspoolCountry, form.smspoolService);
        if (conflict) {
            setError(`This service is already mapped to ${conflict}. Remove that mapping first.`);
            return;
        }
        setSaving(true);
        try {
            if (editing?._id) {
                await api.put(`/api/admin/settings/emstar-mappings/${editing._id}`, form);
            } else {
                await api.post("/api/admin/settings/emstar-mappings", form);
            }
            setShowModal(false);
            setEditing(null);
            await fetchMappings();
        } catch (err: any) {
            setError(err.message || "Failed to save mapping");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this Emstar USA Server 1 mapping?")) return;
        try {
            await api.delete(`/api/admin/settings/emstar-mappings/${id}`);
            await fetchMappings();
        } catch (err: any) {
            alert(err.message);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading Emstar USA Server 1 mappings...</div>;

    const currentConflict = conflictingProvider(form.smspoolCountry, form.smspoolService);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Emstar Mappings (USA Server 1)</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        USA only. Mapped catalog services are fulfilled by EmstarOTP USA Server 1 at a fixed sell price (USD / NGN). Cheap Service stays separate.
                    </p>
                </div>
                <button
                    onClick={() => {
                        setError("");
                        setEditing(null);
                        setForm(emptyForm());
                        setShowModal(true);
                    }}
                    className="inline-flex w-full sm:w-auto items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 shadow-sm cursor-pointer"
                >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Mapping
                </button>
            </div>

            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search country, service, or Emstar service code..."
                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
            </div>

            <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-6 py-3 text-left font-medium">SMSPool USA / Service</th>
                                <th className="px-6 py-3 text-left font-medium">Emstar USA Server 1 Service</th>
                                <th className="px-6 py-3 text-left font-medium">Sell price (USD)</th>
                                <th className="px-6 py-3 text-left font-medium">Status</th>
                                <th className="px-6 py-3 text-right font-medium">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {filtered.map((mapping) => (
                                <tr key={mapping._id} className="hover:bg-gray-50/80">
                                    <td className="px-6 py-4 text-sm">
                                        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs mr-2 font-medium">{mapping.smspoolCountry}</span>
                                        <span className="text-gray-800 font-medium">{serviceName(mapping.smspoolService)}</span>
                                        <span className="text-gray-400 text-xs ml-2">({mapping.smspoolService})</span>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                        <span className="font-medium">{emstarName(mapping.emstarService)}</span>
                                        <span className="text-gray-400 text-xs ml-2">({mapping.emstarService})</span>
                                    </td>
                                    <td className="px-6 py-4 text-sm font-mono font-semibold text-green-600">
                                        ${Number(mapping.sellingPriceUSD).toFixed(2)}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={cn("px-2.5 py-1 rounded-full text-xs font-medium", mapping.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700")}>
                                            {mapping.enabled ? "Active" : "Disabled"}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button
                                            onClick={() => {
                                                setError("");
                                                setEditing(mapping);
                                                setForm(mapping);
                                                setShowModal(true);
                                            }}
                                            className="text-gray-400 hover:text-indigo-600 mr-3 cursor-pointer"
                                            title="Edit"
                                        >
                                            <Pencil size={16} />
                                        </button>
                                        <button onClick={() => handleDelete(mapping._id)} className="text-gray-400 hover:text-red-600 cursor-pointer" title="Delete">
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                                        <Phone className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                                        {mappings.length === 0 ? "No Emstar USA Server 1 mappings yet. Add one for a USA catalog service." : "No mappings match that search."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && createPortal(
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setShowModal(false)}
                >
                    <div
                        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl text-left shadow-xl border border-gray-100"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 pt-5 pb-4 sm:px-6">
                            <div className="flex items-start justify-between gap-4 mb-5 pb-4 border-b border-gray-100">
                                <h3 className="text-lg font-bold text-gray-900">{editing ? "Edit" : "Add"} Emstar USA Server 1 Mapping</h3>
                                <button type="button" onClick={() => setShowModal(false)} className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-50 cursor-pointer">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            {error && <div className="mb-4 rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-sm text-red-700">{error}</div>}
                            {currentConflict && (
                                <div className="mb-4 rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-sm text-amber-800">
                                    This SMSPool service is already mapped to {currentConflict}. One provider per service.
                                </div>
                            )}
                            <div className="space-y-6">
                                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                    <h4 className="text-sm font-semibold text-gray-700 uppercase tracking-wider mb-4">SMSPool source (USA only)</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                                            <SearchableSelect
                                                value={form.smspoolCountry || ""}
                                                onChange={(v) => setForm({ ...form, smspoolCountry: v, smspoolService: "" })}
                                                placeholder="Select USA..."
                                                options={smspoolCountries.map((c: any) => {
                                                    const id = getItemId(c);
                                                    return { value: id, label: `${getItemName(c)} (${id})` };
                                                })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Service</label>
                                            <SearchableSelect
                                                value={form.smspoolService || ""}
                                                onChange={(v) => setForm({ ...form, smspoolService: v })}
                                                placeholder="Select service..."
                                                disabled={!form.smspoolCountry}
                                                options={smspoolServices.map((s: any) => {
                                                    const id = getItemId(s);
                                                    return { value: id, label: `${getItemName(s)} (${id})` };
                                                })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-blue-50/70 p-4 rounded-lg border border-blue-100">
                                    <h4 className="text-sm font-semibold text-blue-800 uppercase tracking-wider mb-4">Emstar USA Server 1 destination</h4>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Service</label>
                                    <SearchableSelect
                                        value={form.emstarService || ""}
                                        onChange={(v) => setForm({ ...form, emstarService: v })}
                                        placeholder="Select Emstar service..."
                                        options={emstarServices.map((s: any) => {
                                            const id = getItemId(s);
                                            const wholesale = s.price != null ? ` · ₦${Number(s.price).toLocaleString()} wholesale` : "";
                                            const name = getItemName(s);
                                            return {
                                                value: id,
                                                label: `${name} (${id})${wholesale}`,
                                                searchText: `${name} ${id}`,
                                            };
                                        })}
                                    />
                                    {emstarServices.length === 0 && (
                                        <p className="mt-2 text-xs text-blue-700">No Emstar services loaded. Check the EmstarOTP API key under Cheap Service settings.</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Selling price (USD)</label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm">$</span>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            className="block w-full pl-7 border border-gray-300 rounded-md p-2.5 text-sm"
                                            value={form.sellingPriceUSD}
                                            onChange={(e) => setForm({ ...form, sellingPriceUSD: Number(e.target.value) })}
                                        />
                                    </div>
                                    <p className="mt-1 text-xs text-gray-500">NGN users pay this × the platform exchange rate. Same price endpoints as the catalog.</p>
                                </div>

                                <label className="flex items-center gap-3 pt-2 border-t border-gray-100">
                                    <input
                                        type="checkbox"
                                        checked={!!form.enabled}
                                        onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                                        className="h-5 w-5 text-blue-600 rounded border-gray-300"
                                    />
                                    <span className="text-sm font-semibold text-gray-900">Enable this mapping immediately</span>
                                </label>
                            </div>
                        </div>
                        <div className="sticky bottom-0 bg-white px-5 py-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-gray-100">
                            <button type="button" onClick={() => setShowModal(false)} disabled={saving} className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer">
                                Cancel
                            </button>
                            <button type="button" onClick={handleSave} disabled={saving} className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
                                {saving ? "Saving..." : editing ? "Save changes" : "Create mapping"}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
