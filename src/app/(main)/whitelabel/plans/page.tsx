"use client";

import { useEffect, useState } from "react";
import { Save, Check, Layers, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";

export default function WhitelabelPlansPage() {
    const [plans, setPlans] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    // Form states
    const [prices, setPrices] = useState<Record<string, { priceUSD: number, originalPriceUSD: number }>>({});

    const fetchPlans = async () => {
        setIsLoading(true);
        try {
            const res = await api.get(`/api/whitelabel/plans`);
            // Format for quick lookup
            const planData = res.data || [];
            setPlans(planData);

            const initialPrices: any = {};
            planData.forEach((p: any) => {
                initialPrices[p.tier] = {
                    priceUSD: p.priceUSD || 0,
                    originalPriceUSD: p.originalPriceUSD || 0
                };
            });
            setPrices(initialPrices);
        } catch (error) {
            console.error("Failed to fetch plans:", error);
            setMessage({ type: 'error', text: 'Failed to load plans.' });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchPlans();
    }, []);

    const handlePriceChange = (tier: string, field: 'priceUSD' | 'originalPriceUSD', value: number) => {
        setPrices(prev => ({
            ...prev,
            [tier]: {
                ...prev[tier],
                [field]: value
            }
        }));
    };

    const handleSavePlans = async () => {
        setIsSaving(true);
        setMessage(null);
        try {
            // Save each plan sequentially
            for (const tier of Object.keys(prices)) {
                await api.post('/api/admin/whitelabel/plans', {
                    tier,
                    priceUSD: prices[tier].priceUSD,
                    originalPriceUSD: prices[tier].originalPriceUSD
                });
            }
            setMessage({ type: 'success', text: 'All plans updated successfully!' });
            await fetchPlans();
        } catch (error: any) {
            console.error('Failed to update plans:', error);
            setMessage({ type: 'error', text: error.message || 'Failed to update plans' });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Plan Configuration</h1>
                    <p className="text-sm text-gray-500 mt-1">Adjust pricing for the White-Label tiers (Mini, Pro, Max).</p>
                </div>
                <button
                    onClick={handleSavePlans}
                    disabled={isSaving || isLoading}
                    className="inline-flex items-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-sm disabled:opacity-50 transition-colors"
                >
                    {isSaving ? (
                        <>
                            <div className="h-4 w-4 rounded-full border-2 border-white/20 border-t-white animate-spin mr-2" />
                            Saving...
                        </>
                    ) : (
                        <>
                            <Save className="mr-2 h-4 w-4" />
                            Save All Changes
                        </>
                    )}
                </button>
            </div>

            {message && (
                <div className={`p-4 rounded-xl flex items-center border ${message.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
                    }`}>
                    {message.type === 'success' ? <Check className="h-5 w-5 mr-3" /> : <AlertCircle className="h-5 w-5 mr-3" />}
                    <span className="font-medium text-sm">{message.text}</span>
                </div>
            )}

            {isLoading ? (
                <div className="p-12 text-center text-gray-500">Loading plan configurations...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {['mini', 'pro', 'max'].map((tier) => {
                        const plan = plans.find(p => p.tier === tier);
                        const currentEdits = prices[tier] || { priceUSD: 0, originalPriceUSD: 0 };

                        return (
                            <div key={tier} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-50 to-transparent rounded-bl-full -z-10 opacity-50"></div>

                                <div className="flex items-center mb-6">
                                    <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mr-3 border border-blue-100">
                                        <Layers className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900 capitalize">{tier} Tier</h3>
                                        <p className="text-xs text-gray-500 font-medium">Pricing Config</p>
                                    </div>
                                </div>

                                <div className="space-y-5">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                                            Current Price (USD)
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">$</span>
                                            <input
                                                type="number"
                                                value={currentEdits.priceUSD}
                                                onChange={(e) => handlePriceChange(tier, 'priceUSD', parseFloat(e.target.value) || 0)}
                                                className="w-full pl-7 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                                min="0"
                                                step="0.01"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                                            Strikethrough Price (USD)
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">$</span>
                                            <input
                                                type="number"
                                                value={currentEdits.originalPriceUSD}
                                                onChange={(e) => handlePriceChange(tier, 'originalPriceUSD', parseFloat(e.target.value) || 0)}
                                                className="w-full pl-7 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                                min="0"
                                                step="0.01"
                                            />
                                        </div>
                                        <p className="text-[11px] text-gray-500 mt-1.5 leading-relaxed">
                                            Shown strictly as a visual anchor comparison to highlight value. Set to 0 to hide.
                                        </p>
                                    </div>

                                    {plan && (
                                        <div className="pt-4 border-t border-gray-100">
                                            <div className="text-xs text-gray-400 font-medium mb-2 uppercase tracking-wide">Included Features:</div>
                                            <ul className="space-y-1.5">
                                                {plan.features?.slice(0, 4).map((f: string, i: number) => (
                                                    <li key={i} className="text-xs text-gray-600 flex items-start">
                                                        <Check className="h-3.5 w-3.5 text-blue-500 mr-1.5 shrink-0 mt-0.5" />
                                                        <span className="truncate">{f}</span>
                                                    </li>
                                                ))}
                                                {plan.features?.length > 4 && (
                                                    <li className="text-xs text-gray-400 italic pl-5">+ {plan.features.length - 4} more</li>
                                                )}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
