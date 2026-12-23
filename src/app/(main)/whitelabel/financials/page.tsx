"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
    Activity, DollarSign, Users, Store, RefreshCw, Power, Send, KeyRound, Plus, Trash2, Server
} from "lucide-react";
import { cn } from "@/lib/utils";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100";

export default function WhitelabelFinancialsPage() {
    const [financials, setFinancials] = useState<any>(null);
    const [maintenance, setMaintenance] = useState<{ enabled: boolean; message?: string }>({ enabled: false, message: "" });
    const [maintMessage, setMaintMessage] = useState("");
    const [upstream, setUpstream] = useState<any>(null);
    const [apiKeys, setApiKeys] = useState<any[]>([]);
    const [exchangeRate, setExchangeRate] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Broadcast form
    const [broadcastChannel, setBroadcastChannel] = useState<"email" | "realtime">("email");
    const [broadcastSubject, setBroadcastSubject] = useState("");
    const [broadcastMessage, setBroadcastMessage] = useState("");

    // New WL Admin API Key
    const [newKeyLabel, setNewKeyLabel] = useState("");
    const [createdRawKey, setCreatedRawKey] = useState("");

    const loadAll = useCallback(async () => {
        setIsLoading(true);
        try {
            const [finRes, maintRes, upRes, keysRes] = await Promise.allSettled([
                api.get("/api/admin/whitelabel/financials/global"),
                api.get("/api/admin/whitelabel/system/maintenance"),
                api.get("/api/admin/whitelabel/upstream/status"),
                api.get("/api/admin/whitelabel/api-keys")
            ]);

            if (finRes.status === "fulfilled") setFinancials(finRes.value?.data || finRes.value);
            if (maintRes.status === "fulfilled") {
                const m = maintRes.value?.data || {};
                setMaintenance({ enabled: Boolean(m.enabled || m.maintenanceMode), message: m.message || "" });
                setMaintMessage(m.message || "");
            }
            if (upRes.status === "fulfilled") setUpstream(upRes.value?.data || upRes.value);
            if (keysRes.status === "fulfilled") setApiKeys(keysRes.value?.data?.apiKeys || keysRes.value?.data || []);
        } catch (e: any) {
            setFeedback({ type: "error", text: e?.message || "Failed to load white-label system status." });
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const handleToggleMaintenance = async () => {
        const nextEnabled = !maintenance.enabled;
        if (!window.confirm(`${nextEnabled ? "ENABLE" : "DISABLE"} global maintenance across all White-Label sites?`)) return;
        setBusy(true);
        setFeedback(null);
        try {
            await api.put("/api/admin/whitelabel/system/maintenance", {
                enabled: nextEnabled,
                message: maintMessage.trim() || undefined
            });
            setMaintenance({ enabled: nextEnabled, message: maintMessage.trim() });
            setFeedback({ type: "success", text: `Global White-Label maintenance ${nextEnabled ? "enabled" : "disabled"}.` });
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to update maintenance mode." });
        } finally {
            setBusy(false);
        }
    };

    const handleUpdateRate = async (e: React.FormEvent) => {
        e.preventDefault();
        const num = Number(exchangeRate);
        if (!num || num <= 0) return;
        setBusy(true);
        setFeedback(null);
        try {
            await api.put("/api/admin/whitelabel/settings/exchange-rate", { rate: num });
            setFeedback({ type: "success", text: `White-Label USD to NGN rate updated to ₦${num}.` });
            setExchangeRate("");
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to update exchange rate." });
        } finally {
            setBusy(false);
        }
    };

    const handleSweepProfit = async () => {
        if (!window.confirm("Execute global profit sweep on the White-Label platform?")) return;
        setBusy(true);
        setFeedback(null);
        try {
            const res = await api.post("/api/admin/whitelabel/financials/sweep-profit", {});
            setFeedback({ type: "success", text: res?.data?.message || "Profit sweep completed." });
            await loadAll();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Profit sweep failed." });
        } finally {
            setBusy(false);
        }
    };

    const handleBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!broadcastMessage.trim()) return;
        if (!window.confirm(`Send ${broadcastChannel === "email" ? "email" : "real-time"} broadcast to ALL white-label owners?`)) return;
        setBusy(true);
        setFeedback(null);
        try {
            if (broadcastChannel === "email") {
                await api.post("/api/admin/whitelabel/broadcast/owners", {
                    subject: broadcastSubject.trim() || "Important White-Label Platform Update",
                    message: broadcastMessage.trim()
                });
            } else {
                await api.post("/api/admin/whitelabel/broadcast/realtime", {
                    title: broadcastSubject.trim() || "Platform Announcement",
                    message: broadcastMessage.trim()
                });
            }
            setFeedback({ type: "success", text: `Broadcast sent (${broadcastChannel}).` });
            setBroadcastSubject("");
            setBroadcastMessage("");
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Broadcast failed." });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateKey = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setFeedback(null);
        try {
            const res = await api.post("/api/admin/whitelabel/api-keys", { name: newKeyLabel.trim() || "Admin Key" });
            const keyStr = res?.data?.key || res?.data?.apiKey?.key || "";
            if (keyStr) setCreatedRawKey(keyStr);
            setNewKeyLabel("");
            setFeedback({ type: "success", text: "New White-Label Admin API key created." });
            await loadAll();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to create API key." });
        } finally {
            setBusy(false);
        }
    };

    const handleDeleteKey = async (id: string) => {
        if (!window.confirm("Revoke this White-Label Admin API key?")) return;
        setBusy(true);
        try {
            await api.delete(`/api/admin/whitelabel/api-keys/${id}`);
            setFeedback({ type: "success", text: "API key revoked." });
            await loadAll();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to delete API key." });
        } finally {
            setBusy(false);
        }
    };

    if (isLoading) {
        return <div className="p-12 text-center text-sm text-gray-500">Loading White-Label Financials &amp; System...</div>;
    }

    return (
        <div className="space-y-6 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">White-Label Financials &amp; System</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Aggregated financials, maintenance control, USD/NGN rate, upstream health, broadcasts, and admin keys.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={loadAll}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
                    >
                        <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={handleSweepProfit}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                        <DollarSign className="h-3.5 w-3.5" /> Sweep Profit
                    </button>
                </div>
            </div>

            {feedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium",
                    feedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    {feedback.text}
                </div>
            )}

            {/* Clean Strip Summary Table */}
            {financials && (
                <div className="rounded-2xl bg-white p-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
                    <div>
                        <div className="text-xs text-gray-500 flex items-center gap-1.5"><DollarSign className="h-3.5 w-3.5 text-green-600" /> LowkeySMS Net Profit</div>
                        <div className="text-2xl font-bold text-gray-900 mt-1">₦{Number(financials.globeVerifyPlatformProfit || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                    <div>
                        <div className="text-xs text-gray-500 flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-blue-600" /> End-User Wallets</div>
                        <div className="text-2xl font-bold text-gray-900 mt-1">₦{Number(financials.totalSystemWalletFunds?.users || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                    <div>
                        <div className="text-xs text-gray-500 flex items-center gap-1.5"><Store className="h-3.5 w-3.5 text-purple-600" /> Reseller Master Wallets</div>
                        <div className="text-2xl font-bold text-gray-900 mt-1">₦{Number(financials.totalSystemWalletFunds?.sites || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                    <div>
                        <div className="text-xs text-gray-500 flex items-center gap-1.5"><Activity className="h-3.5 w-3.5 text-amber-600" /> Owner Liabilities</div>
                        <div className="text-2xl font-bold text-gray-900 mt-1">₦{Number(financials.totalOwnerLiabilities?.available || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        <div className="text-[11px] text-gray-400">Pending: ₦{Number(financials.totalOwnerLiabilities?.pending || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                </div>
            )}

            {/* System Controls Row */}
            <div className="rounded-2xl bg-white p-5 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <Power className="h-4 w-4 text-red-600" /> Global Maintenance Mode
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Instantly pause all tenant white-label storefronts with an optional banner notice.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 flex-1 max-w-xl">
                        <input
                            type="text"
                            value={maintMessage}
                            onChange={(e) => setMaintMessage(e.target.value)}
                            placeholder="Optional maintenance message shown to sites..."
                            className="flex-1 rounded-lg bg-gray-50 px-3 py-2 text-xs outline-none"
                        />
                        <button
                            type="button"
                            disabled={busy}
                            onClick={handleToggleMaintenance}
                            className={cn(
                                "px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50",
                                maintenance.enabled ? "bg-red-600 text-white hover:bg-red-700" : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                            )}
                        >
                            {maintenance.enabled ? "Maintenance ON (Turn Off)" : "Maintenance OFF (Turn On)"}
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <form onSubmit={handleUpdateRate} className="space-y-2">
                        <label className="block text-xs font-semibold text-gray-800">Dynamic USD → NGN Exchange Rate</label>
                        <div className="flex gap-2">
                            <input
                                type="number"
                                step="0.01"
                                value={exchangeRate}
                                onChange={(e) => setExchangeRate(e.target.value)}
                                placeholder="e.g. 1550"
                                className={field}
                            />
                            <button
                                type="submit"
                                disabled={busy || !exchangeRate}
                                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                            >
                                Update Rate
                            </button>
                        </div>
                    </form>

                    <div className="space-y-2">
                        <label className="block text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                            <Server className="h-3.5 w-3.5 text-gray-500" /> Upstream Connection Health
                        </label>
                        <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-700">
                            {upstream ? (
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-green-700">
                                        <span className="h-2 w-2 rounded-full bg-green-500" /> Connected
                                    </span>
                                    {upstream.balance !== undefined && upstream.balance !== null && (
                                        <span>
                                            Balance:{" "}
                                            <strong>
                                                {typeof upstream.balance === "object"
                                                    ? (() => {
                                                        const b = upstream.balance;
                                                        const cur = String(b.currency || "").toUpperCase();
                                                        if (b.balances && typeof b.balances === "object") {
                                                            const parts: string[] = [];
                                                            if (b.balances.ngn !== undefined) parts.push(`₦${Number(b.balances.ngn || 0).toLocaleString()}`);
                                                            if (b.balances.usd !== undefined) parts.push(`$${Number(b.balances.usd || 0).toFixed(2)}`);
                                                            if (parts.length > 0) return parts.join(" · ");
                                                        }
                                                        const amt = Number(b.balance ?? 0);
                                                        return cur === "NGN" ? `₦${amt.toLocaleString()}` : cur === "USD" ? `$${amt.toFixed(2)}` : `${amt.toLocaleString()}${cur ? ` ${cur}` : ""}`;
                                                    })()
                                                    : String(upstream.balance)}
                                            </strong>
                                        </span>
                                    )}
                                    {upstream.latencyMs !== undefined && <span>Latency: {upstream.latencyMs}ms</span>}
                                </div>
                            ) : (
                                <span className="text-gray-400">Status unavailable</span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Owner Broadcast Center */}
            <form onSubmit={handleBroadcast} className="rounded-2xl bg-white p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <Send className="h-4 w-4 text-blue-600" /> Broadcast to White-Label Owners
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs">
                        {(["email", "realtime"] as const).map((ch) => (
                            <button
                                key={ch}
                                type="button"
                                onClick={() => setBroadcastChannel(ch)}
                                className={cn(
                                    "px-3 py-1 rounded-lg font-medium capitalize cursor-pointer",
                                    broadcastChannel === ch ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600"
                                )}
                            >
                                {ch}
                            </button>
                        ))}
                    </div>
                </div>
                <input
                    type="text"
                    value={broadcastSubject}
                    onChange={(e) => setBroadcastSubject(e.target.value)}
                    placeholder={broadcastChannel === "email" ? "Email subject..." : "Announcement title..."}
                    className={field}
                />
                <textarea
                    rows={3}
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="Write message to all white-label site owners..."
                    className={field}
                />
                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={busy || !broadcastMessage.trim()}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                        Send {broadcastChannel === "email" ? "Email Broadcast" : "Real-Time Broadcast"}
                    </button>
                </div>
            </form>

            {/* White-Label Admin API Keys */}
            <div className="rounded-2xl bg-white overflow-hidden">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100">
                    <div>
                        <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                            <KeyRound className="h-4 w-4 text-gray-600" /> White-Label Backend Admin Keys ({apiKeys.length})
                        </h2>
                    </div>
                    <form onSubmit={handleCreateKey} className="flex gap-2">
                        <input
                            type="text"
                            value={newKeyLabel}
                            onChange={(e) => setNewKeyLabel(e.target.value)}
                            placeholder="Key label..."
                            className="rounded-lg bg-gray-50 px-3 py-1.5 text-xs outline-none"
                        />
                        <button
                            type="submit"
                            disabled={busy}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer"
                        >
                            <Plus className="h-3.5 w-3.5" /> Create Key
                        </button>
                    </form>
                </div>
                {createdRawKey && (
                    <div className="m-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 font-mono break-all">
                        New Key (copy now): {createdRawKey}
                    </div>
                )}
                <table className="min-w-full text-sm">
                    <thead className="text-xs uppercase text-gray-400">
                        <tr>
                            <th className="px-6 py-3 text-left font-medium">Label</th>
                            <th className="px-6 py-3 text-left font-medium">Preview / ID</th>
                            <th className="px-6 py-3 text-left font-medium">Last Used</th>
                            <th className="px-6 py-3 text-right font-medium">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {apiKeys.map((k: any) => (
                            <tr key={k._id} className="hover:bg-gray-50">
                                <td className="px-6 py-3 font-medium text-gray-900">{k.name || k.label || "Admin Key"}</td>
                                <td className="px-6 py-3 font-mono text-xs text-gray-500">{k.key ? `${String(k.key).slice(0, 12)}...` : k._id}</td>
                                <td className="px-6 py-3 text-xs text-gray-500">{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : "Never"}</td>
                                <td className="px-6 py-3 text-right">
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteKey(k._id)}
                                        className="text-red-600 hover:underline text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" /> Revoke
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {apiKeys.length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center text-xs text-gray-400">No admin keys returned.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
