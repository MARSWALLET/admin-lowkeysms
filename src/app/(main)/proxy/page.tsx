"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { RefreshCw, Save, Eye, EyeOff, CheckCircle, XCircle, Shield } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────
type MarkupType = "percent" | "fixed";

interface ProviderConfig {
    enabled: boolean;
    configured: boolean;
    // local-only fields for editing (not returned by server after save)
    apiKey?: string;
    username?: string;
    password?: string;
    apiToken?: string;
    apiSecret?: string;
}

interface ProxySettings {
    enabled: boolean;
    defaultProvider: string | null;
    markupType: MarkupType;
    markupValue: number;
    providers: Record<string, ProviderConfig>;
}

const PROVIDER_META: Record<string, { label: string; fields: { key: string; label: string; placeholder: string; type?: string }[] }> = {
    proxies_sx: {
        label: "9Proxies (Proxies.sx)",
        fields: [{ key: "apiKey", label: "API Key", placeholder: "your_9proxies_api_key" }],
    },
    dataimpulse: {
        label: "DataImpulse",
        fields: [
            { key: "username", label: "Username", placeholder: "dataimpulse_username" },
            { key: "password", label: "Password", placeholder: "dataimpulse_password", type: "password" },
        ],
    },
    iproyal: {
        label: "IPRoyal",
        fields: [{ key: "apiToken", label: "API Token", placeholder: "iproyal_api_token" }],
    },
    proxy_cheap: {
        label: "Proxy-Cheap",
        fields: [
            { key: "apiKey", label: "API Key", placeholder: "proxy_cheap_api_key" },
            { key: "apiSecret", label: "API Secret", placeholder: "proxy_cheap_api_secret", type: "password" },
        ],
    },
    webshare: {
        label: "Webshare",
        fields: [{ key: "apiKey", label: "API Key", placeholder: "webshare_token_here" }],
    },
};

const PROVIDER_IDS = Object.keys(PROVIDER_META);

const defaultSettings = (): ProxySettings => ({
    enabled: false,
    defaultProvider: null,
    markupType: "percent",
    markupValue: 20,
    providers: Object.fromEntries(PROVIDER_IDS.map(id => [id, { enabled: false, configured: false }])),
});

// ── Component ──────────────────────────────────────────────────────────────
export default function ProxyServicePage() {
    const [settings, setSettings] = useState<ProxySettings>(defaultSettings());
    const [credentials, setCredentials] = useState<Record<string, Record<string, string>>>(
        Object.fromEntries(PROVIDER_IDS.map(id => [id, {}]))
    );
    const [showFields, setShowFields] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    // ── Load current config ────────────────────────────────────────────────
    useEffect(() => { fetchSettings(); }, []);

    const fetchSettings = async () => {
        setLoading(true);
        try {
            const data = await api.get("/api/admin/settings");
            if (data?.proxyService) {
                const ps = data.proxyService;
                setSettings({
                    enabled: ps.enabled ?? false,
                    defaultProvider: ps.defaultProvider ?? null,
                    markupType: ps.markupType ?? "percent",
                    markupValue: ps.markupValue ?? 20,
                    providers: Object.fromEntries(
                        PROVIDER_IDS.map(id => [
                            id,
                            {
                                enabled: ps.providers?.[id]?.enabled ?? false,
                                configured: ps.providers?.[id]?.configured ?? false,
                            }
                        ])
                    ),
                });
            }
        } catch (error) {
            console.error("Failed to fetch proxy settings:", error);
        } finally {
            setLoading(false);
        }
    };

    // ── Save ───────────────────────────────────────────────────────────────
    const saveSettings = async () => {
        setSaving(true);
        setSaved(false);
        try {
            // Build providers payload — only include credential fields that have values
            const providersPayload: Record<string, any> = {};
            for (const id of PROVIDER_IDS) {
                const creds = credentials[id];
                const hasAnyCred = Object.values(creds).some(v => v.trim().length > 0);
                providersPayload[id] = {
                    enabled: settings.providers[id]?.enabled ?? false,
                    ...(hasAnyCred ? creds : {}),   // only send creds if admin typed something
                };
            }

            await api.put("/api/admin/settings/proxy-service", {
                enabled: settings.enabled,
                defaultProvider: settings.defaultProvider || null,
                markupType: settings.markupType,
                markupValue: settings.markupValue,
                providers: providersPayload,
            });

            // Clear local credential fields after save (server stores them)
            setCredentials(Object.fromEntries(PROVIDER_IDS.map(id => [id, {}])));
            setSaved(true);
            // Reload to get fresh "configured" flags
            await fetchSettings();
            setTimeout(() => setSaved(false), 3000);
        } catch (error: any) {
            alert(error.message || "Failed to save proxy settings");
        } finally {
            setSaving(false);
        }
    };

    const setProviderEnabled = (id: string, val: boolean) =>
        setSettings(s => ({
            ...s,
            providers: { ...s.providers, [id]: { ...s.providers[id], enabled: val } }
        }));

    const setCredField = (id: string, field: string, val: string) =>
        setCredentials(c => ({ ...c, [id]: { ...c[id], [field]: val } }));

    const toggleShow = (key: string) =>
        setShowFields(s => ({ ...s, [key]: !s[key] }));

    if (loading) {
        return (
            <div className="p-8 flex items-center gap-3 text-gray-500">
                <RefreshCw className="h-5 w-5 animate-spin text-blue-500" />
                Loading proxy service settings...
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                        <Shield className="h-6 w-6 text-blue-600" />
                        Proxy Service Configuration
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Configure providers, credentials, pricing markup, and the default provider.
                    </p>
                </div>
                <button
                    onClick={fetchSettings}
                    className="inline-flex items-center rounded-md bg-white border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm"
                >
                    <RefreshCw className="mr-2 h-4 w-4" /> Reload
                </button>
            </div>

            {/* ── Global toggles ─────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
                <h2 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-3">Global Settings</h2>

                {/* Enable/disable service */}
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-gray-900">Enable Proxy Service</p>
                        <p className="text-xs text-gray-500 mt-0.5">When off, the Proxy option is hidden from all users.</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer"
                            checked={settings.enabled}
                            onChange={e => setSettings(s => ({ ...s, enabled: e.target.checked }))} />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600" />
                    </label>
                </div>

                {/* Default provider */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Default Provider
                        <span className="ml-1 text-xs font-normal text-gray-400">(optional — hides provider selection from users)</span>
                    </label>
                    <select
                        className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white"
                        value={settings.defaultProvider ?? ""}
                        onChange={e => setSettings(s => ({ ...s, defaultProvider: e.target.value || null }))}
                    >
                        <option value="">— None (user selects) —</option>
                        {PROVIDER_IDS.map(id => (
                            <option key={id} value={id}>{PROVIDER_META[id].label}</option>
                        ))}
                    </select>
                    {settings.defaultProvider && (
                        <p className="text-xs text-blue-600 mt-1">
                            ✓ All purchases will silently route to <strong>{PROVIDER_META[settings.defaultProvider]?.label}</strong>.
                        </p>
                    )}
                </div>

                {/* Markup */}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Markup Type</label>
                        <select
                            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white"
                            value={settings.markupType}
                            onChange={e => setSettings(s => ({ ...s, markupType: e.target.value as MarkupType }))}
                        >
                            <option value="percent">Percentage (%)</option>
                            <option value="fixed">Fixed Amount (USD)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {settings.markupType === "percent" ? "Markup %" : "Markup USD"}
                        </label>
                        <input
                            type="number" min={0} step={0.5}
                            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            value={settings.markupValue}
                            onChange={e => setSettings(s => ({ ...s, markupValue: Number(e.target.value) }))}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            Added on top of the provider's cost. NGN users get this converted via the exchange rate.
                        </p>
                    </div>
                </div>
            </div>

            {/* ── Provider cards ─────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
                <h2 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-3">
                    Provider Credentials
                    <span className="ml-2 text-xs font-normal text-gray-400">
                        Leave credential fields empty to keep existing saved values.
                    </span>
                </h2>

                {PROVIDER_IDS.map(id => {
                    const meta = PROVIDER_META[id];
                    const pConfig = settings.providers[id] ?? { enabled: false, configured: false };
                    const isDefault = settings.defaultProvider === id;

                    return (
                        <div key={id} className={`rounded-xl border p-5 space-y-4 transition-all ${
                            pConfig.enabled ? "border-blue-200 bg-blue-50/30" : "border-gray-200 bg-gray-50/40"
                        }`}>
                            {/* Provider header */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`h-9 w-9 rounded-lg flex items-center justify-center font-bold text-xs ${
                                        pConfig.enabled ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-500"
                                    }`}>
                                        {meta.label.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900">{meta.label}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            {pConfig.configured ? (
                                                <span className="inline-flex items-center gap-1 text-xs text-green-600">
                                                    <CheckCircle className="h-3 w-3" /> Credentials saved
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                                                    <XCircle className="h-3 w-3" /> Not configured
                                                </span>
                                            )}
                                            {isDefault && (
                                                <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium bg-blue-100 px-2 py-0.5 rounded-full">
                                                    Default
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Enable toggle */}
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer"
                                        checked={pConfig.enabled}
                                        onChange={e => setProviderEnabled(id, e.target.checked)} />
                                    <div className="w-10 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                                </label>
                            </div>

                            {/* Credential fields — always shown so admin can update */}
                            <div className="grid grid-cols-1 gap-3 ml-12">
                                {meta.fields.map(field => {
                                    const showKey = `${id}-${field.key}`;
                                    const isPassword = field.type === "password";
                                    const isShown = showFields[showKey];

                                    return (
                                        <div key={field.key}>
                                            <label className="block text-xs font-medium text-gray-600 mb-1">{field.label}</label>
                                            <div className="relative">
                                                <input
                                                    type={isPassword && !isShown ? "password" : "text"}
                                                    className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm pr-9 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white"
                                                    placeholder={pConfig.configured ? `••••••••••••••• (saved)` : field.placeholder}
                                                    value={credentials[id]?.[field.key] ?? ""}
                                                    onChange={e => setCredField(id, field.key, e.target.value)}
                                                />
                                                {isPassword && (
                                                    <button type="button"
                                                        onClick={() => toggleShow(showKey)}
                                                        className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600">
                                                        {isShown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── Save button ─────────────────────────────────────────────── */}
            <div className="flex items-center gap-4">
                <button
                    onClick={saveSettings}
                    disabled={saving}
                    className="inline-flex items-center gap-2 bg-blue-600 text-white py-2.5 px-6 rounded-xl text-sm font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors shadow-sm"
                >
                    {saving
                        ? <><RefreshCw className="h-4 w-4 animate-spin" /> Saving...</>
                        : <><Save className="h-4 w-4" /> Save Proxy Settings</>}
                </button>

                {saved && (
                    <span className="inline-flex items-center gap-1.5 text-sm text-green-600 font-medium">
                        <CheckCircle className="h-4 w-4" /> Settings saved successfully!
                    </span>
                )}
            </div>
        </div>
    );
}
