"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { api, getApiUrl } from "@/lib/api";
import { io as socketIO, Socket } from "socket.io-client";
import {
    Eye,
    EyeOff,
    RefreshCw,
    ShieldBan,
    Globe,
    Monitor,
    Clock,
    Trash2,
    Wifi,
    WifiOff
} from "lucide-react";

interface VisitorPath {
    path: string;
    at: string;
}

interface LiveVisitor {
    visitorKey: string;
    deviceId: string;
    deviceHash: string | null;
    hwHash?: string | null;
    currentPath: string;
    entryPath?: string;
    recentPaths: VisitorPath[];
    pageViews: number;
    referrer: string;
    trafficSource?: string;
    trafficSourceType?: string;
    country?: string;
    countryCode?: string;
    city?: string;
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
    banMode?: "full_block" | "hide_seo" | null;
    bannedRecordId?: string | null;
}

interface BannedDeviceItem {
    _id: string;
    deviceHash: string | null;
    hwHash?: string | null;
    deviceId: string | null;
    mode?: "full_block" | "hide_seo";
    label: string;
    reason: string;
    lastPath: string;
    lastIp: string;
    hitCount: number;
    lastHitAt: string | null;
    createdAt: string;
}

interface TrafficBucket {
    totalVisits: number;
    sources: { name: string; count: number }[];
    countries: { name: string; count: number }[];
}

interface TrafficStats {
    today: TrafficBucket;
    last7d: TrafficBucket;
    overall: TrafficBucket;
}

export default function LiveVisitorsPage() {
    const [visitors, setVisitors] = useState<LiveVisitor[]>([]);
    const [bannedDevices, setBannedDevices] = useState<BannedDeviceItem[]>([]);
    const [trafficStats, setTrafficStats] = useState<TrafficStats | null>(null);
    const [statsWindow, setStatsWindow] = useState<"live" | "today" | "last7d" | "overall">("overall");
    const [onlineCount, setOnlineCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [onlineOnly, setOnlineOnly] = useState(false);
    const [socketLive, setSocketLive] = useState(false);
    const socketRef = useRef<Socket | null>(null);

    const loadData = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const res = await api.get(`/api/admin/visitors?onlineOnly=${onlineOnly ? "true" : "false"}`);
            if (res?.success) {
                setVisitors(res.visitors || []);
                setBannedDevices(res.bannedDevices || []);
                setOnlineCount(res.onlineCount || 0);
                if (res.trafficStats) setTrafficStats(res.trafficStats);
            }
        } catch (err) {
            console.error("Failed to load live visitors:", err);
        } finally {
            setLoading(false);
        }
    }, [onlineOnly]);

    // Real-time Socket.IO subscription on /admin-dashboard
    useEffect(() => {
        loadData();
        const token = typeof window !== "undefined" ? localStorage.getItem("adminToken") : null;
        if (!token) return;

        const socket = socketIO(`${getApiUrl()}/admin-dashboard`, {
            auth: { token },
            transports: ["websocket", "polling"]
        });
        socketRef.current = socket;

        socket.on("connect", () => setSocketLive(true));
        socket.on("disconnect", () => setSocketLive(false));
        socket.on("admin-dashboard:visitors", (payload: any) => {
            if (!payload) return;
            const incoming: LiveVisitor[] = Array.isArray(payload.visitors) ? payload.visitors : [];
            setVisitors(onlineOnly ? incoming.filter((v) => v.isOnline) : incoming);
            setBannedDevices(Array.isArray(payload.bannedDevices) ? payload.bannedDevices : []);
            setOnlineCount(Number(payload.onlineCount || 0));
        });

        const fallbackTimer = setInterval(() => loadData(true), 20000);

        return () => {
            clearInterval(fallbackTimer);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [loadData, onlineOnly]);

    const handleBanDevice = async (v: LiveVisitor, mode: "full_block" | "hide_seo") => {
        setBusyKey(v.visitorKey);
        try {
            await api.post("/api/admin/banned-devices", {
                deviceHash: v.deviceHash,
                hwHash: v.hwHash || null,
                deviceId: v.deviceId,
                mode,
                label: `${v.deviceSummary}${v.userEmail ? ` (${v.userEmail})` : ""}`,
                reason: mode === "hide_seo" ? "SEO pages hidden (404)" : "No internet screen (full block)"
            });
            await loadData(true);
        } catch (err) {
            console.error("Ban device error:", err);
            alert("Failed to update device restriction.");
        } finally {
            setBusyKey(null);
        }
    };

    const handleUnbanDevice = async (id: string) => {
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

    const liveSources = Object.entries(
        visitors.reduce<Record<string, number>>((acc, v) => {
            const key = v.trafficSource || "Direct";
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {})
    )
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    const liveCountries = Object.entries(
        visitors.reduce<Record<string, number>>((acc, v) => {
            const key = v.country || "Unknown";
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {})
    )
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    const activeBucket =
        statsWindow === "live"
            ? { totalVisits: visitors.length, sources: liveSources, countries: liveCountries }
            : (trafficStats?.[statsWindow] || { totalVisits: 0, sources: [], countries: [] });

    const sourceBadgeClass = (type?: string) => {
        if (type === "search") return "bg-blue-50 text-blue-700 border-blue-200";
        if (type === "ai") return "bg-purple-50 text-purple-700 border-purple-200";
        if (type === "social") return "bg-pink-50 text-pink-700 border-pink-200";
        if (type === "campaign") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (type === "sister") return "bg-indigo-50 text-indigo-700 border-indigo-200";
        if (type === "referral") return "bg-amber-50 text-amber-700 border-amber-200";
        return "bg-gray-100 text-gray-700 border-gray-200";
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Eye className="h-6 w-6 text-blue-600" />
                        Live Public Visitors &amp; Device Control
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Real-time feed of everyone browsing your landing, SEO, pricing, and blog pages. Hide SEO pages (404) or show a No Internet screen per device without touching shared Nigerian IPs or search bots.
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                        socketLive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-gray-50 text-gray-500 border-gray-200"
                    }`}>
                        <Wifi className="h-3.5 w-3.5" />
                        {socketLive ? "Realtime Live" : "Connecting..."}
                    </span>
                    <button
                        onClick={() => setOnlineOnly((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            onlineOnly
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                        }`}
                    >
                        {onlineOnly ? "Online Now Only" : "Last 30 Mins"}
                    </button>
                    <button
                        onClick={() => loadData(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="text-xs font-medium text-gray-500">Online Right Now</div>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">{onlineCount}</div>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="text-xs font-medium text-gray-500">Recent Visitors (30m)</div>
                    <div className="text-2xl font-bold text-gray-900 mt-1">{visitors.length}</div>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="text-xs font-medium text-gray-500">Restricted Devices</div>
                    <div className="text-2xl font-bold text-red-600 mt-1">{bannedDevices.length}</div>
                </div>
            </div>

            {/* Traffic Sources & Countries Breakdown (Overall / 7d / Today / Live 30m) */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold text-gray-800 uppercase tracking-wide">
                            Where Visitors Come From ({activeBucket.totalVisits.toLocaleString()} visits)
                        </div>
                        <div className="text-[11px] text-gray-400">
                            Only daily totals are saved. Individual visitor device logs auto-clear from memory after 30 mins (except blocked devices).
                        </div>
                    </div>
                    <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-xs">
                        {(["overall", "last7d", "today", "live"] as const).map((w) => (
                            <button
                                key={w}
                                onClick={() => setStatsWindow(w)}
                                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                                    statsWindow === w
                                        ? "bg-white text-blue-700 shadow-xs"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                {w === "overall" ? "Overall" : w === "last7d" ? "7 Days" : w === "today" ? "Today" : "Live (30m)"}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <div className="text-[11px] font-semibold text-gray-500 uppercase mb-2">Traffic Sources</div>
                        {activeBucket.sources.length === 0 ? (
                            <div className="text-xs text-gray-400">No visits recorded in this window yet.</div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {activeBucket.sources.map((s) => (
                                    <span key={s.name} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                        <span>{s.name}</span>
                                        <span className="px-1.5 py-0.2 rounded-full bg-white text-blue-800 text-[11px]">{s.count}</span>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                    <div>
                        <div className="text-[11px] font-semibold text-gray-500 uppercase mb-2">Top Countries</div>
                        {activeBucket.countries.length === 0 ? (
                            <div className="text-xs text-gray-400">No country data recorded yet.</div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {activeBucket.countries.map((c) => (
                                    <span key={c.name} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <span>{c.name}</span>
                                        <span className="px-1.5 py-0.2 rounded-full bg-white text-emerald-800 text-[11px]">{c.count}</span>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Live Visitors Table */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <Globe className="h-4 w-4 text-blue-600" />
                        Active &amp; Recent Public Page Visitors
                    </h2>
                    <span className="text-xs text-gray-400">Instant Socket.IO updates</span>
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
                                    <th className="px-4 py-3">Source &amp; Location</th>
                                    <th className="px-4 py-3">Current Page &amp; Trail</th>
                                    <th className="px-4 py-3">Device &amp; Fingerprint</th>
                                    <th className="px-4 py-3">Views / Last Seen</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {visitors.map((v) => (
                                    <tr key={v.visitorKey} className="hover:bg-gray-50/70">
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {v.isBanned ? (
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border ${
                                                    v.banMode === "hide_seo"
                                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                                        : "bg-red-50 text-red-700 border-red-200"
                                                }`}>
                                                    {v.banMode === "hide_seo" ? "SEO 404" : "NO INTERNET"}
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
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${sourceBadgeClass(v.trafficSourceType)}`}>
                                                {v.trafficSource || "Direct"}
                                            </span>
                                            <div className="text-[11px] text-gray-700 font-medium mt-1">
                                                {v.country ? `${v.city ? `${v.city}, ` : ""}${v.country}` : "Locating..."}
                                            </div>
                                            {v.entryPath && v.entryPath !== v.currentPath && (
                                                <div className="text-[10px] text-gray-400 truncate max-w-[160px]" title={v.entryPath}>
                                                    Landed: {v.entryPath}
                                                </div>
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
                                                FP: {v.deviceHash || "n/a"} · HW: {v.hwHash || "n/a"}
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
                                            <div className="inline-flex items-center gap-1.5 justify-end">
                                                {v.isBanned ? (
                                                    <>
                                                        {v.banMode === "full_block" ? (
                                                            <button
                                                                onClick={() => handleBanDevice(v, "hide_seo")}
                                                                disabled={busyKey === v.visitorKey}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold disabled:opacity-50"
                                                            >
                                                                <EyeOff className="h-3.5 w-3.5" />
                                                                Switch to 404 SEO
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => handleBanDevice(v, "full_block")}
                                                                disabled={busyKey === v.visitorKey}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold disabled:opacity-50"
                                                            >
                                                                <WifiOff className="h-3.5 w-3.5" />
                                                                Switch to No Internet
                                                            </button>
                                                        )}
                                                        {v.bannedRecordId && (
                                                            <button
                                                                onClick={() => handleUnbanDevice(v.bannedRecordId!)}
                                                                disabled={busyKey === v.bannedRecordId}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                                Unban
                                                            </button>
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            onClick={() => handleBanDevice(v, "hide_seo")}
                                                            disabled={busyKey === v.visitorKey}
                                                            title="Return 404 Page Not Found on all public landing & SEO pages for this device"
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold disabled:opacity-50"
                                                        >
                                                            <EyeOff className="h-3.5 w-3.5" />
                                                            Hide SEO (404)
                                                        </button>
                                                        <button
                                                            onClick={() => handleBanDevice(v, "full_block")}
                                                            disabled={busyKey === v.visitorKey}
                                                            title="Show No Internet Connection screen on every page for this device"
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                                                        >
                                                            <WifiOff className="h-3.5 w-3.5" />
                                                            Block (No Internet)
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Restricted Devices List */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100">
                    <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <ShieldBan className="h-4 w-4 text-red-600" />
                        Restricted Devices ({bannedDevices.length})
                    </h2>
                </div>

                {bannedDevices.length === 0 ? (
                    <div className="p-6 text-center text-sm text-gray-500">
                        No restricted devices.
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {bannedDevices.map((d) => (
                            <div key={d._id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-gray-900">{d.label || "Blocked Device"}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                            d.mode === "hide_seo"
                                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                                : "bg-red-50 text-red-700 border-red-200"
                                        }`}>
                                            {d.mode === "hide_seo" ? "Hide SEO (404)" : "No Internet"}
                                        </span>
                                    </div>
                                    <div className="text-xs text-gray-500 mt-0.5">
                                        Last path: <span className="font-mono">{d.lastPath || "/"}</span> · Blocked hits: <strong>{d.hitCount || 0}</strong>
                                    </div>
                                    <div className="text-[11px] font-mono text-gray-400 mt-0.5">
                                        FP: {d.deviceHash || "n/a"} · HW: {d.hwHash || "n/a"} · ID: {d.deviceId || "n/a"}
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleUnbanDevice(d._id)}
                                    disabled={busyKey === d._id}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white disabled:opacity-50"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Unban Device
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
