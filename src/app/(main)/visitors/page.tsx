"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import {
    Eye,
    RefreshCw,
    ShieldBan,
    ShieldCheck,
    Globe,
    Monitor,
    Clock,
    Trash2
} from "lucide-react";

interface VisitorPath {
    path: string;
    at: string;
}

interface LiveVisitor {
    visitorKey: string;
    deviceId: string;
    deviceHash: string | null;
    currentPath: string;
    recentPaths: VisitorPath[];
    pageViews: number;
    referrer: string;
    deviceSummary: string;
    userAgent: string;
    screen: string;
    timezone: string;
    ip: string;
    userEmail: string | null;
    firstSeenAt: string;
    lastSeenAt: string;
    isOnline: boolean;
    isBanned: boolean;
}

interface BannedDeviceItem {
    _id: string;
    deviceHash: string | null;
    deviceId: string | null;
    label: string;
    reason: string;
    lastPath: string;
    lastIp: string;
    hitCount: number;
    lastHitAt: string | null;
    createdAt: string;
}

export default function LiveVisitorsPage() {
    const [visitors, setVisitors] = useState<LiveVisitor[]>([]);
    const [bannedDevices, setBannedDevices] = useState<BannedDeviceItem[]>([]);
    const [onlineCount, setOnlineCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [onlineOnly, setOnlineOnly] = useState(false);

    const loadData = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const res = await api.get(`/api/admin/visitors?onlineOnly=${onlineOnly ? "true" : "false"}`);
            if (res?.success) {
                setVisitors(res.visitors || []);
                setBannedDevices(res.bannedDevices || []);
                setOnlineCount(res.onlineCount || 0);
            }
        } catch (err) {
            console.error("Failed to load live visitors:", err);
        } finally {
            setLoading(false);
        }
    }, [onlineOnly]);

    useEffect(() => {
        loadData();
        const timer = setInterval(() => loadData(true), 10000);
        return () => clearInterval(timer);
    }, [loadData]);

    const handleBanDevice = async (v: LiveVisitor) => {
        const reason = window.prompt(
            `Ban this device (${v.deviceSummary}) from viewing any page? Shared Nigerian IPs will NOT be blocked.\n\nOptional reason:`,
            "Unauthorized scraping / restricted device"
        );
        if (reason === null) return;

        setBusyKey(v.visitorKey);
        try {
            await api.post("/api/admin/banned-devices", {
                deviceHash: v.deviceHash,
                deviceId: v.deviceId,
                label: `${v.deviceSummary}${v.userEmail ? ` (${v.userEmail})` : ""}`,
                reason: reason.trim() || "Access restricted by administrator"
            });
            await loadData(true);
        } catch (err) {
            console.error("Ban device error:", err);
            alert("Failed to ban device.");
        } finally {
            setBusyKey(null);
        }
    };

    const handleUnbanDevice = async (id: string) => {
        if (!window.confirm("Unban this device so it can access the site again?")) return;
        setBusyKey(id);
        try {
            await api.delete(`/api/admin/banned-devices/${id}`);
            await loadData(true);
        } catch (err) {
            console.error("Unban device error:", err);
            alert("Failed to unban device.");
        } finally {
            setBusyKey(null);
        }
    };

    const formatAge = (iso: string) => {
        const sec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
        if (sec < 60) return `${sec}s ago`;
        const min = Math.round(sec / 60);
        return `${min}m ago`;
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Eye className="h-6 w-6 text-blue-600" />
                        Live Public Visitors &amp; Device Bans
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        See people browsing your landing, SEO, pricing, and blog pages in real time. Device bans are CGNAT-safe (shared Nigerian mobile IPs are never blocked, and search bots are never touched).
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setOnlineOnly((v) => !v)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                            onlineOnly
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                        }`}
                    >
                        {onlineOnly ? "Showing Online Now Only" : "Showing Last 30 Mins"}
                    </button>
                    <button
                        onClick={() => loadData(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="text-xs font-medium text-gray-500">Online Right Now (90s)</div>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">{onlineCount}</div>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="text-xs font-medium text-gray-500">Recent Visitors (30m)</div>
                    <div className="text-2xl font-bold text-gray-900 mt-1">{visitors.length}</div>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="text-xs font-medium text-gray-500">Active Banned Devices</div>
                    <div className="text-2xl font-bold text-red-600 mt-1">{bannedDevices.length}</div>
                </div>
            </div>

            {/* Live Visitors Table */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <Globe className="h-4 w-4 text-blue-600" />
                        Active &amp; Recent Public Page Visitors
                    </h2>
                    <span className="text-xs text-gray-400">Auto-refreshes every 10s</span>
                </div>

                {visitors.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">
                        No public page visitors recorded in this window yet.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50 text-gray-500 uppercase border-b border-gray-100">
                                <tr>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Current Page &amp; Trail</th>
                                    <th className="px-4 py-3">Device &amp; Identity</th>
                                    <th className="px-4 py-3">Views / Last Seen</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {visitors.map((v) => (
                                    <tr key={v.visitorKey} className="hover:bg-gray-50/70">
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {v.isBanned ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-semibold border border-red-200">
                                                    BANNED
                                                </span>
                                            ) : v.isOnline ? (
                                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                    LIVE
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">
                                                    Recent
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 max-w-xs">
                                            <div className="font-semibold text-gray-900 truncate">{v.currentPath}</div>
                                            {v.recentPaths?.length > 1 && (
                                                <div className="text-[11px] text-gray-400 truncate mt-0.5">
                                                    Trail: {v.recentPaths.slice(0, 4).map((p) => p.path).join(" -> ")}
                                                </div>
                                            )}
                                            {v.referrer && (
                                                <div className="text-[11px] text-blue-600 truncate mt-0.5">
                                                    Ref: {v.referrer}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium text-gray-900 flex items-center gap-1.5">
                                                <Monitor className="h-3.5 w-3.5 text-gray-400" />
                                                {v.deviceSummary}
                                                {v.screen ? <span className="text-gray-400">({v.screen})</span> : null}
                                            </div>
                                            <div className="text-[11px] text-gray-500 mt-0.5">
                                                {v.userEmail ? `User: ${v.userEmail}` : "Anonymous"} · {v.timezone || "Unknown TZ"}
                                            </div>
                                            <div className="text-[10px] font-mono text-gray-400 mt-0.5">
                                                Hash: {v.deviceHash || "n/a"} · IP: {v.ip || "n/a"}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-gray-600">
                                            <div className="font-semibold text-gray-900">{v.pageViews} page(s)</div>
                                            <div className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                                                <Clock className="h-3 w-3" />
                                                {formatAge(v.lastSeenAt)}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            {v.isBanned ? (
                                                <span className="text-xs font-semibold text-red-600">Blocked</span>
                                            ) : (
                                                <button
                                                    onClick={() => handleBanDevice(v)}
                                                    disabled={busyKey === v.visitorKey}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                                                >
                                                    <ShieldBan className="h-3.5 w-3.5" />
                                                    Ban Device
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Banned Devices List */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100">
                    <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <ShieldBan className="h-4 w-4 text-red-600" />
                        Banned Devices (CGNAT-Safe)
                    </h2>
                </div>

                {bannedDevices.length === 0 ? (
                    <div className="p-6 text-center text-sm text-gray-500">
                        No banned devices.
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {bannedDevices.map((d) => (
                            <div key={d._id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <div className="text-sm font-semibold text-gray-900">{d.label || "Blocked Device"}</div>
                                    <div className="text-xs text-gray-500 mt-0.5">
                                        {d.reason} · Last path: <span className="font-mono">{d.lastPath || "/"}</span> · Blocked hits: <strong>{d.hitCount || 0}</strong>
                                    </div>
                                    <div className="text-[11px] font-mono text-gray-400 mt-0.5">
                                        Hash: {d.deviceHash || "n/a"} · ID: {d.deviceId || "n/a"}
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleUnbanDevice(d._id)}
                                    disabled={busyKey === d._id}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 disabled:opacity-50"
                                >
                                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                    Unban
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
