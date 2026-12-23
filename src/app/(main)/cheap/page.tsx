"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";

export default function CheapServicePage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Cheap Service State
    const [cheapService, setCheapService] = useState({
        enabled: false,
        activeProvider: 'emstarotp', // 'emstarotp' | 'foxsims'
        apiKey: '', // EmstarOTP API Key
        foxSimsApiKey: '', // FoxSims API Key
        markupType: 'percent',
        markupValue: 15
    });

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const data = await api.get('/api/admin/settings');
            if (data && data.cheapService) {
                setCheapService({
                    enabled: data.cheapService.enabled || false,
                    activeProvider: data.cheapService.activeProvider || 'emstarotp',
                    apiKey: data.cheapService.apiKey || '',
                    foxSimsApiKey: data.cheapService.foxSimsApiKey || '',
                    markupType: data.cheapService.markupType || 'percent',
                    markupValue: data.cheapService.markupValue !== undefined ? data.cheapService.markupValue : 15
                });
            }
            setLoading(false);
        } catch (error) {
            console.error("Failed to fetch settings", error);
            setLoading(false);
        }
    };

    const saveSettings = async () => {
        setSaving(true);
        try {
            await api.put('/api/admin/settings/cheap-service', cheapService);
            alert("Cheap service settings updated successfully");
        } catch (error: any) {
            alert(error.response?.data?.message || error.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-8">Loading cheap service settings...</div>;

    return (
        <div className="bg-white shadow rounded-lg max-w-3xl mt-4 ml-4 lg:ml-0 lg:mt-0">
            <div className="border-b border-gray-200 px-6 py-4">
                <h3 className="text-lg font-medium leading-6 text-gray-900">Cheap Service Configuration</h3>
                <p className="mt-1 text-sm text-gray-500">
                    Configure the NGN-denominated budget SMS service. Supports EmstarOTP and FoxSims with automatic response normalization.
                </p>
            </div>

            <div className="p-6">
                <div className="space-y-6">
                    {/* Master Switch */}
                    <div className="bg-gray-50 p-4 rounded-md border border-gray-200">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="cheap-enabled"
                                    checked={cheapService.enabled}
                                    onChange={(e) => setCheapService({ ...cheapService, enabled: e.target.checked })}
                                    className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                />
                                <label htmlFor="cheap-enabled" className="ml-2 block text-sm font-semibold text-gray-900">
                                    Enable Cheap Service Platform-Wide
                                </label>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded font-medium ${cheapService.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>
                                {cheapService.enabled ? 'Active' : 'Disabled'}
                            </span>
                        </div>
                    </div>

                    {/* Active Provider Selector */}
                    <div>
                        <label className="block text-sm font-medium text-gray-900 mb-2">
                            Active Upstream Provider
                        </label>
                        <p className="text-xs text-gray-500 mb-3">
                            Select which provider fulfills incoming Cheap Service verification orders. Client apps receive the exact same response contract regardless of selection.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* EmstarOTP Option */}
                            <div
                                onClick={() => setCheapService({ ...cheapService, activeProvider: 'emstarotp' })}
                                className={`cursor-pointer rounded-lg border p-4 transition-all ${
                                    cheapService.activeProvider === 'emstarotp'
                                        ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500'
                                        : 'border-gray-200 bg-white hover:border-gray-300'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                        <input
                                            type="radio"
                                            name="activeProvider"
                                            value="emstarotp"
                                            checked={cheapService.activeProvider === 'emstarotp'}
                                            onChange={() => setCheapService({ ...cheapService, activeProvider: 'emstarotp' })}
                                            className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                                        />
                                        <span className="ml-2.5 text-sm font-bold text-gray-900">EmstarOTP</span>
                                    </div>
                                    <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-mono">NGN Native</span>
                                </div>
                                <p className="text-xs text-gray-600 mt-2">
                                    Standard wholesale NGN provider. Does not support number reuse.
                                </p>
                            </div>

                            {/* FoxSims Option */}
                            <div
                                onClick={() => setCheapService({ ...cheapService, activeProvider: 'foxsims' })}
                                className={`cursor-pointer rounded-lg border p-4 transition-all ${
                                    cheapService.activeProvider === 'foxsims'
                                        ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500'
                                        : 'border-gray-200 bg-white hover:border-gray-300'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                        <input
                                            type="radio"
                                            name="activeProvider"
                                            value="foxsims"
                                            checked={cheapService.activeProvider === 'foxsims'}
                                            onChange={() => setCheapService({ ...cheapService, activeProvider: 'foxsims' })}
                                            className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                                        />
                                        <span className="ml-2.5 text-sm font-bold text-gray-900">FoxSims</span>
                                    </div>
                                    <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-mono">Reuse Supported</span>
                                </div>
                                <p className="text-xs text-gray-600 mt-2">
                                    High-capacity US carrier lines with Number Reuse workflow support. Wholesale USD cents converted to NGN automatically.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* API Credentials Card */}
                    <div className="bg-gray-50 p-4 rounded-md border border-gray-200 space-y-4">
                        <h4 className="text-sm font-semibold text-gray-900">Provider Credentials</h4>

                        {/* EmstarOTP API Key */}
                        <div>
                            <div className="flex items-center justify-between">
                                <label className="block text-xs font-semibold text-gray-700">EmstarOTP API Key</label>
                                {cheapService.activeProvider === 'emstarotp' && (
                                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Active Provider</span>
                                )}
                            </div>
                            <input
                                type="text"
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                                value={cheapService.apiKey}
                                onChange={(e) => setCheapService({ ...cheapService, apiKey: e.target.value })}
                                placeholder="Enter EmstarOTP API key (e.g. 32-character token)"
                            />
                            <p className="text-xs text-gray-500 mt-1">Used when EmstarOTP is selected as active provider.</p>
                        </div>

                        {/* FoxSims API Key */}
                        <div className="pt-2 border-t border-gray-200">
                            <div className="flex items-center justify-between">
                                <label className="block text-xs font-semibold text-gray-700">FoxSims Dashboard API Key</label>
                                {cheapService.activeProvider === 'foxsims' && (
                                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Active Provider</span>
                                )}
                            </div>
                            <input
                                type="password"
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                                value={cheapService.foxSimsApiKey}
                                onChange={(e) => setCheapService({ ...cheapService, foxSimsApiKey: e.target.value })}
                                placeholder="Enter your FoxSims x-api-key token"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Copied from your FoxSims console (passed via <code className="bg-gray-100 px-1 py-0.5 rounded">x-api-key</code>).
                            </p>
                        </div>
                    </div>

                    {/* Shared Pricing & Markup */}
                    <div className="bg-gray-50 p-4 rounded-md border border-gray-200 space-y-4">
                        <h4 className="text-sm font-semibold text-gray-900">Selling Price Markup</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700">Markup Type</label>
                                <select
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                                    value={cheapService.markupType}
                                    onChange={(e) => setCheapService({ ...cheapService, markupType: e.target.value })}
                                >
                                    <option value="percent">Percentage (%)</option>
                                    <option value="fixed">Fixed Amount (NGN)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700">
                                    {cheapService.markupType === 'percent' ? 'Markup Percentage (%)' : 'Markup Amount (NGN)'}
                                </label>
                                <input
                                    type="number"
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border p-2 bg-white"
                                    value={cheapService.markupValue}
                                    onChange={(e) => setCheapService({ ...cheapService, markupValue: Number(e.target.value) })}
                                />
                            </div>
                        </div>
                        <p className="text-xs text-gray-500">
                            Added on top of wholesale provider cost. If FoxSims is active, wholesale cents are first converted to NGN via the platform exchange rate before markup is applied.
                        </p>
                    </div>

                    <div className="pt-2">
                        <button
                            onClick={saveSettings}
                            disabled={saving}
                            className="bg-blue-600 text-white py-2 px-6 rounded-md text-sm font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors shadow-sm"
                        >
                            {saving ? 'Saving...' : 'Save Cheap Service Settings'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
