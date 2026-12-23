"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Plus, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SearchableSelect } from "@/components/SearchableSelect";

interface HeroMapping {
    _id: string;
    smspoolCountry: string;
    smspoolService: string;
    heroCountry: number;
    heroService: string;
    heroMaxPrice: number;
    sellingPriceUSD: number;
    enabled: boolean;
}

export default function HeroMappingsPage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [heroMappings, setHeroMappings] = useState<HeroMapping[]>([]);
    const [foxSimsMappedSkus, setFoxSimsMappedSkus] = useState<string[]>([]);
    const [editingHeroMapping, setEditingHeroMapping] = useState<HeroMapping | null>(null);
    const [showHeroModal, setShowHeroModal] = useState(false);
    const [search, setSearch] = useState("");
    const [formError, setFormError] = useState("");
    
    // Dropdown Data State
    const [smspoolCountries, setSmspoolCountries] = useState<any[]>([]);
    const [smspoolServices, setSmspoolServices] = useState<any[]>([]);
    const [heroCountries, setHeroCountries] = useState<any[]>([]);
    const [heroServices, setHeroServices] = useState<any[]>([]);

    const [newHeroMapping, setNewHeroMapping] = useState<Partial<HeroMapping>>({
        smspoolCountry: '',
        smspoolService: '',
        heroCountry: 0,
        heroService: '',
        heroMaxPrice: 0,
        sellingPriceUSD: 1,
        enabled: true
    });

    useEffect(() => {
        fetchInitialData();
    }, []);

    // When SMSPool Country changes, fetch SMSPool Services
    useEffect(() => {
        if (newHeroMapping.smspoolCountry) {
            fetchSmspoolServices(newHeroMapping.smspoolCountry);
        } else {
            setSmspoolServices([]);
        }
    }, [newHeroMapping.smspoolCountry]);

    // When Hero Country changes, fetch Hero Services
    useEffect(() => {
        if (newHeroMapping.heroCountry) {
            fetchHeroServices(newHeroMapping.heroCountry);
        } else {
            setHeroServices([]);
        }
    }, [newHeroMapping.heroCountry]);

    const fetchInitialData = async () => {
        try {
            await Promise.all([
                fetchHeroMappings(),
                fetchFoxSimsSkus(),
                fetchSmspoolCountries(),
                fetchHeroCountries()
            ]);
        } catch (error) {
            console.error("Failed to load initial data", error);
        } finally {
            setLoading(false);
        }
    };

    const normalizeProviderData = (data: any) => {
        if (!data) return [];
        if (Array.isArray(data)) return data;
        if (typeof data === 'object') {
            // e.g. {"1": "Russia", "2": "USA"} or {"tg": { name: "Telegram" }}
            return Object.entries(data).map(([key, value]) => {
                if (typeof value === 'object' && value !== null) {
                    return { id: key, ...(value as any) };
                }
                return { id: key, name: String(value) };
            });
        }
        return [];
    };

    const fetchHeroMappings = async () => {
        try {
            const data = await api.get('/api/admin/settings/hero-mappings');
            if (data && data.data) {
                setHeroMappings(data.data);
            }
        } catch (error) {
            console.error("Failed to fetch hero mappings", error);
        }
    };

    const fetchFoxSimsSkus = async () => {
        try {
            const data = await api.get('/api/admin/settings/foxsims-mappings');
            const rows = data?.data || [];
            setFoxSimsMappedSkus(rows.map((m: any) => `${m.smspoolCountry}::${m.smspoolService}`));
        } catch {
            setFoxSimsMappedSkus([]);
        }
    };

    const fetchSmspoolCountries = async () => {
        try {
            const res = await api.get('/api/admin/settings/hero-mappings/providers/smspool/countries');
            if (res && res.data) {
                setSmspoolCountries(normalizeProviderData(res.data));
            }
        } catch (error) {
            console.error("Failed to fetch SMSPool countries", error);
        }
    };

    const fetchHeroCountries = async () => {
        try {
            const res = await api.get('/api/admin/settings/hero-mappings/providers/smshero/countries');
            if (res && res.data) {
                setHeroCountries(normalizeProviderData(res.data));
            }
        } catch (error) {
            console.error("Failed to fetch Hero countries", error);
        }
    };

    const fetchSmspoolServices = async (country: string | number) => {
        try {
            const res = await api.get(`/api/admin/settings/hero-mappings/providers/smspool/services?country=${country}`);
            if (res && res.data) {
                setSmspoolServices(normalizeProviderData(res.data));
            }
        } catch (error) {
            console.error("Failed to fetch SMSPool services", error);
            setSmspoolServices([]);
        }
    };

    const fetchHeroServices = async (country: string | number) => {
        try {
            const res = await api.get(`/api/admin/settings/hero-mappings/providers/smshero/services?country=${country}`);
            if (res && res.data) {
                let dataToNormalize = res.data;
                // Hero SMS V2 might return { status: 'success', services: [...] }
                if (res.data.services && Array.isArray(res.data.services)) {
                    dataToNormalize = res.data.services;
                }
                setHeroServices(normalizeProviderData(dataToNormalize));
            }
        } catch (error) {
            console.error("Failed to fetch Hero services", error);
            setHeroServices([]);
        }
    };

    const handleCreateOrUpdateHeroMapping = async () => {
        setFormError("");
        const skuKey = `${newHeroMapping.smspoolCountry}::${newHeroMapping.smspoolService}`;
        if (foxSimsMappedSkus.includes(skuKey)) {
            setFormError("This service is already mapped to FoxSims. Remove that mapping first.");
            return;
        }
        setSaving(true);
        try {
            if (editingHeroMapping && editingHeroMapping._id) {
                await api.put(`/api/admin/settings/hero-mappings/${editingHeroMapping._id}`, newHeroMapping);
            } else {
                await api.post('/api/admin/settings/hero-mappings', newHeroMapping);
            }
            setShowHeroModal(false);
            setEditingHeroMapping(null);
            await fetchHeroMappings();
        } catch (error: any) {
            setFormError(error.message || "Failed to save mapping");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteHeroMapping = async (id: string) => {
        if (!confirm("Are you sure you want to delete this mapping?")) return;
        try {
            await api.delete(`/api/admin/settings/hero-mappings/${id}`);
            await fetchHeroMappings();
        } catch (error: any) {
            alert(error.message);
        }
    };

    // Helper to get ID or value from generic item
    const getItemId = (item: any) => item?.ID || item?.id || item?.code || item?.value || item?.short_name || '';
    const getItemName = (item: any) => item?.name || item?.eng || item?.service || item?.title || getItemId(item);

    const filteredHeroMappings = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return heroMappings;
        return heroMappings.filter((m) =>
            [m.smspoolCountry, m.smspoolService, m.heroCountry, m.heroService, m.sellingPriceUSD]
                .join(" ")
                .toLowerCase()
                .includes(q)
        );
    }, [heroMappings, search]);

    const currentSkuMappedToFox = foxSimsMappedSkus.includes(`${newHeroMapping.smspoolCountry}::${newHeroMapping.smspoolService}`);

    if (loading) return <div className="p-8 text-center text-gray-500">Loading mappings data...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">SMS Hero Mappings</h1>
                    <p className="mt-1 text-sm text-gray-500">Route SMSPool catalog services to Hero SMS. One provider per service — FoxSims mappings take the other slot.</p>
                </div>
                <button
                    onClick={() => {
                        setFormError("");
                        setEditingHeroMapping(null);
                        setNewHeroMapping({
                            smspoolCountry: '',
                            smspoolService: '',
                            heroCountry: 0,
                            heroService: '',
                            heroMaxPrice: 0,
                            sellingPriceUSD: 1,
                            enabled: true
                        });
                        setShowHeroModal(true);
                    }}
                    className="inline-flex w-full sm:w-auto items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 shadow-sm"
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
                    placeholder="Search country, service, or Hero id..."
                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
            </div>

            <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SMSPool (Country/Service)</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hero SMS (Country/Service)</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hero Max Price</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Selling Price (USD)</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                            {filteredHeroMappings.map((mapping) => (
                                <tr key={mapping._id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs mr-2">{mapping.smspoolCountry}</span>
                                        <span className="text-gray-600">{mapping.smspoolService}</span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs mr-2">{mapping.heroCountry}</span>
                                        <span className="text-gray-600">{mapping.heroService}</span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                                        {mapping.heroMaxPrice.toFixed(4)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600 font-mono">
                                        ${mapping.sellingPriceUSD.toFixed(2)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                        <span className={cn("px-2.5 py-1 rounded-full text-xs font-medium", mapping.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800")}>
                                            {mapping.enabled ? "Active" : "Disabled"}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <button onClick={() => {
                                            setFormError("");
                                            setEditingHeroMapping(mapping);
                                            setNewHeroMapping(mapping);
                                            setShowHeroModal(true);
                                        }} className="text-blue-600 hover:text-blue-900 mr-4 font-semibold">Edit</button>
                                        <button onClick={() => handleDeleteHeroMapping(mapping._id)} className="text-red-600 hover:text-red-900 font-semibold">Delete</button>
                                    </td>
                                </tr>
                            ))}
                            {filteredHeroMappings.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-500">
                                        {heroMappings.length === 0 ? 'No Hero SMS mappings defined. Click "Add Mapping" to create one.' : "No mappings match that search."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal for Hero Mapping */}
            {showHeroModal && createPortal(
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-title"
                    onClick={() => setShowHeroModal(false)}
                >
                    <div
                        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl text-left shadow-xl border border-gray-100"
                        onClick={(e) => e.stopPropagation()}
                    >
                            <div className="bg-white px-5 pt-5 pb-4 sm:px-6">
                                <div className="flex items-start justify-between gap-4 mb-5 pb-4 border-b border-gray-100">
                                    <h3 className="text-lg font-bold text-gray-900" id="modal-title">{editingHeroMapping ? 'Edit' : 'Add'} Hero Mapping</h3>
                                    <button type="button" onClick={() => setShowHeroModal(false)} className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-50">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                                {formError && <div className="mb-4 rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-sm text-red-700">{formError}</div>}
                                {currentSkuMappedToFox && (
                                    <div className="mb-4 rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-sm text-amber-800">
                                        This SMSPool service is already mapped to FoxSims. One provider per service.
                                    </div>
                                )}
                                <div className="mt-4 space-y-6">
                                    
                                    {/* SMSPool Section */}
                                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                        <h4 className="text-sm font-semibold text-gray-700 uppercase tracking-wider mb-4">SMSPool Source</h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                                                <SearchableSelect
                                                    value={String(newHeroMapping.smspoolCountry || "")}
                                                    onChange={(v) => setNewHeroMapping({ ...newHeroMapping, smspoolCountry: v, smspoolService: "" })}
                                                    placeholder="Select SMSPool Country..."
                                                    options={smspoolCountries.map((c: any) => {
                                                        const id = String(getItemId(c));
                                                        return { value: id, label: `${getItemName(c)} (${id})` };
                                                    })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Service</label>
                                                <SearchableSelect
                                                    value={String(newHeroMapping.smspoolService || "")}
                                                    onChange={(v) => setNewHeroMapping({ ...newHeroMapping, smspoolService: v })}
                                                    placeholder="Select Service..."
                                                    disabled={!newHeroMapping.smspoolCountry}
                                                    options={smspoolServices.map((s: any) => {
                                                        const id = String(getItemId(s));
                                                        return { value: id, label: `${getItemName(s)} (${id})` };
                                                    })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Hero SMS Section */}
                                    <div className="bg-purple-50 p-4 rounded-lg border border-purple-100">
                                        <h4 className="text-sm font-semibold text-purple-800 uppercase tracking-wider mb-4">Hero SMS Destination</h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                                                <SearchableSelect
                                                    value={newHeroMapping.heroCountry ? String(newHeroMapping.heroCountry) : ""}
                                                    onChange={(v) => setNewHeroMapping({ ...newHeroMapping, heroCountry: Number(v) || 0, heroService: "" })}
                                                    placeholder="Select Hero Country..."
                                                    options={heroCountries.map((c: any) => {
                                                        const id = String(getItemId(c));
                                                        return { value: id, label: `${getItemName(c)} (ID: ${id})` };
                                                    })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Service Code</label>
                                                <SearchableSelect
                                                    value={String(newHeroMapping.heroService || "")}
                                                    onChange={(v) => setNewHeroMapping({ ...newHeroMapping, heroService: v })}
                                                    placeholder="Select Service..."
                                                    disabled={!newHeroMapping.heroCountry}
                                                    options={heroServices.map((s: any) => {
                                                        const id = String(getItemId(s));
                                                        return { value: id, label: `${getItemName(s)} (${id})` };
                                                    })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Pricing Section */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Hero Max Purchase Price</label>
                                            <div className="relative rounded-md shadow-sm">
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                    <span className="text-gray-500 sm:text-sm">₽</span>
                                                </div>
                                                <input 
                                                    type="number" 
                                                    step="0.01" 
                                                    className="block w-full pl-7 border border-gray-300 rounded-md p-2.5 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" 
                                                    value={newHeroMapping.heroMaxPrice} 
                                                    onChange={e => setNewHeroMapping({ ...newHeroMapping, heroMaxPrice: Number(e.target.value) })} 
                                                    placeholder="0.00"
                                                />
                                            </div>
                                            <p className="mt-1 text-xs text-gray-500">Max amount you're willing to pay per SMS.</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price</label>
                                            <div className="relative rounded-md shadow-sm">
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                    <span className="text-gray-500 sm:text-sm">$</span>
                                                </div>
                                                <input 
                                                    type="number" 
                                                    step="0.01" 
                                                    className="block w-full pl-7 border border-gray-300 rounded-md p-2.5 focus:ring-green-500 focus:border-green-500 sm:text-sm" 
                                                    value={newHeroMapping.sellingPriceUSD} 
                                                    onChange={e => setNewHeroMapping({ ...newHeroMapping, sellingPriceUSD: Number(e.target.value) })} 
                                                    placeholder="0.00"
                                                />
                                            </div>
                                            <p className="mt-1 text-xs text-gray-500">Fixed price shown to the user in USD.</p>
                                        </div>
                                    </div>

                                    <div className="pt-2 border-t flex items-center">
                                        <input
                                            type="checkbox"
                                            id="mapping-enabled"
                                            checked={newHeroMapping.enabled}
                                            onChange={(e) => setNewHeroMapping({ ...newHeroMapping, enabled: e.target.checked })}
                                            className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                                        />
                                        <label htmlFor="mapping-enabled" className="ml-3 block text-sm font-semibold text-gray-900 cursor-pointer">
                                            Enable this mapping immediately
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div className="sticky bottom-0 bg-white px-5 py-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-gray-100">
                                <button 
                                    onClick={() => setShowHeroModal(false)} 
                                    disabled={saving}
                                    type="button" 
                                    className="w-full sm:w-auto inline-flex justify-center rounded-xl border border-gray-200 px-5 py-2.5 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleCreateOrUpdateHeroMapping} 
                                    disabled={saving}
                                    type="button" 
                                    className="w-full sm:w-auto inline-flex justify-center rounded-xl px-5 py-2.5 bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : (editingHeroMapping ? 'Save Changes' : 'Create Mapping')}
                                </button>
                            </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
