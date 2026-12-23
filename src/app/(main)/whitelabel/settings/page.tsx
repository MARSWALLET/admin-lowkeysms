"use client";

import { useEffect, useState } from "react";
import { Save, Check, AlertCircle, Settings, DollarSign, Percent } from "lucide-react";
import { api } from "@/lib/api";

export default function WhitelabelSettingsPage() {
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    // Form states
    const [settings, setSettings] = useState({
        domainMarkup: 5.00,
        profitMarginType: 'percentage',
        profitMarginValue: 20
    });

    const fetchSettings = async () => {
        setIsLoading(true);
        try {
            const res = await api.get(`/api/admin/whitelabel/settings`);
            setSettings({
                domainMarkup: res.data?.domainMarkup ?? 5.00,
                profitMarginType: res.data?.profitMarginType || 'percentage',
                profitMarginValue: res.data?.profitMarginValue ?? 20
            });
        } catch (error) {
            console.error("Failed to fetch settings:", error);
            setMessage({ type: 'error', text: 'Failed to load settings.' });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const handleSaveSettings = async () => {
        setIsSaving(true);
        setMessage(null);
        try {
            await api.post('/api/admin/whitelabel/settings', settings);
            setMessage({ type: 'success', text: 'Global settings updated successfully!' });
        } catch (error: any) {
            console.error('Failed to update settings:', error);
            setMessage({ type: 'error', text: error.message || 'Failed to update settings' });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Global Settings</h1>
                    <p className="text-sm text-gray-500 mt-1">Configure markups and profit margins for White-Label operations.</p>
                </div>
            </div>

            {message && (
                <div className={`p-4 rounded-xl flex items-center border ${message.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
                    }`}>
                    {message.type === 'success' ? <Check className="h-5 w-5 mr-3" /> : <AlertCircle className="h-5 w-5 mr-3" />}
                    <span className="font-medium text-sm">{message.text}</span>
                </div>
            )}

            {isLoading ? (
                <div className="p-12 text-center text-gray-500">Loading settings...</div>
            ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 border-b border-gray-50 bg-gray-50/50 flex items-center">
                        <Settings className="h-5 w-5 text-gray-400 mr-3" />
                        <h2 className="text-lg font-bold text-gray-900">Pricing & Margins</h2>
                    </div>

                    <div className="p-6 space-y-8">
                        {/* Domain Markup */}
                        <div className="space-y-3">
                            <div>
                                <h3 className="text-sm font-semibold text-gray-900">Custom Domain Base Markup</h3>
                                <p className="text-xs text-gray-500 mt-1 leading-relaxed max-w-2xl">
                                    When a user purchases a custom domain via the Hostinger integration, this flat USD amount is silently added to the wholesale cost provided by Hostinger before being presented to the user. This is pure profit for the platform.
                                </p>
                            </div>
                            <div className="max-w-xs relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">$</span>
                                <input
                                    type="number"
                                    value={settings.domainMarkup}
                                    onChange={(e) => setSettings({ ...settings, domainMarkup: parseFloat(e.target.value) || 0 })}
                                    className="w-full pl-7 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                    min="0"
                                    step="0.01"
                                />
                            </div>
                        </div>

                        <hr className="border-gray-100" />

                        {/* Revenue Share / Profit Margin */}
                        <div className="space-y-3">
                            <div>
                                <h3 className="text-sm font-semibold text-gray-900">Reseller Default Rev-Share (Profit Margin)</h3>
                                <p className="text-xs text-gray-500 mt-1 leading-relaxed max-w-2xl">
                                    Determines the default cut the Reseller owner makes on numbers sold. Can be either a percentage of the total, or a flat fee added per SMS.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Margin Type</label>
                                    <div className="flex bg-gray-100 p-1 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={() => setSettings({ ...settings, profitMarginType: 'percentage' })}
                                            className={`flex-1 flex items-center justify-center py-1.5 text-xs font-semibold rounded-lg transition-all ${settings.profitMarginType === 'percentage'
                                                    ? 'bg-white text-blue-600 shadow-sm'
                                                    : 'text-gray-500 hover:text-gray-700'
                                                }`}
                                        >
                                            <Percent className="h-3 w-3 mr-1.5" /> Percentage
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSettings({ ...settings, profitMarginType: 'flat' })}
                                            className={`flex-1 flex items-center justify-center py-1.5 text-xs font-semibold rounded-lg transition-all ${settings.profitMarginType === 'flat'
                                                    ? 'bg-white text-blue-600 shadow-sm'
                                                    : 'text-gray-500 hover:text-gray-700'
                                                }`}
                                        >
                                            <DollarSign className="h-3 w-3 mr-1.5" /> Flat Fee
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">
                                        Value {settings.profitMarginType === 'percentage' ? '(%)' : '(USD)'}
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">
                                            {settings.profitMarginType === 'percentage' ? '%' : '$'}
                                        </span>
                                        <input
                                            type="number"
                                            value={settings.profitMarginValue}
                                            onChange={(e) => setSettings({ ...settings, profitMarginValue: parseFloat(e.target.value) || 0 })}
                                            className="w-full pl-8 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                            min="0"
                                            step={settings.profitMarginType === 'percentage' ? '1' : '0.01'}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>

                    <div className="p-6 bg-gray-50/50 border-t border-gray-100 flex justify-end">
                        <button
                            onClick={handleSaveSettings}
                            disabled={isSaving}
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
                                    Save Configuration
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
