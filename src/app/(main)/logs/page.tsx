"use client";

import { useState, useEffect, useMemo } from "react";
import { api } from "@/lib/api";
import {
    Activity,
    ShieldAlert,
    Bot,
    ServerCrash,
    CheckCircle,
    Clock,
    RefreshCw,
    Search,
    X,
    ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "system" | "ai" | "logins";

const formatTimestamp = (dateStr?: string) => {
    if (!dateStr) return { date: "—", time: "" };
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return { date: "—", time: "" };
        return {
            date: d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
            time: d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        };
    } catch {
        return { date: "—", time: "" };
    }
};

export default function LogsDashboard() {
    const [activeTab, setActiveTab] = useState<Tab>("system");
    const [hoursBack, setHoursBack] = useState<number>(24);
    const [stats, setStats] = useState<any>(null);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // System Logs
    const [systemLogs, setSystemLogs] = useState<any[]>([]);
    const [systemLevel, setSystemLevel] = useState("");
    const [systemCategory, setSystemCategory] = useState("");
    const [systemSearch, setSystemSearch] = useState("");
    const [unresolvedOnly, setUnresolvedOnly] = useState(false);

    // AI Logs
    const [aiLogs, setAiLogs] = useState<any[]>([]);
    const [aiAgentFilter, setAiAgentFilter] = useState("");
    const [aiStatusFilter, setAiStatusFilter] = useState("all");
    const [aiSearch, setAiSearch] = useState("");

    // Security & Login Logs
    const [suspiciousLogins, setSuspiciousLogins] = useState<any[]>([]);
    const [loginSearch, setLoginSearch] = useState("");
    const [loginFilter, setLoginFilter] = useState("all");

    // Inspector modal
    const [selectedItem, setSelectedItem] = useState<{ kind: "system" | "ai"; item: any } | null>(null);

    useEffect(() => {
        fetchAllData();
        const interval = setInterval(fetchAllData, 30000);
        return () => clearInterval(interval);
    }, [systemLevel, systemCategory, unresolvedOnly, aiAgentFilter, aiStatusFilter, hoursBack]);

    const fetchAllData = async () => {
        setIsRefreshing(true);
        try {
            const sysParams = new URLSearchParams({ limit: "80", hoursBack: String(hoursBack) });
            if (systemLevel) sysParams.set("level", systemLevel);
            if (systemCategory) sysParams.set("category", systemCategory);
            if (unresolvedOnly) sysParams.set("resolved", "false");

            const aiParams = new URLSearchParams({ limit: "80", hoursBack: String(hoursBack) });
            if (aiAgentFilter) aiParams.set("agentType", aiAgentFilter);
            if (aiStatusFilter === "errors") aiParams.set("hasError", "true");
            if (aiStatusFilter === "escalated") aiParams.set("escalated", "true");

            const [statsRes, sysRes, aiRes, loginsRes] = await Promise.allSettled([
                api.get(`/api/admin/logs/stats?hoursBack=${hoursBack}`),
                api.get(`/api/admin/logs/system?${sysParams.toString()}`),
                api.get(`/api/admin/logs/ai?${aiParams.toString()}`),
                api.get(`/api/admin/logs/suspicious-logins?limit=80&hoursBack=${hoursBack}`)
            ]);

            const extractList = (val: any) => {
                if (!val) return [];
                if (Array.isArray(val)) return val;
                if (Array.isArray(val.data)) return val.data;
                if (Array.isArray(val.logs)) return val.logs;
                if (Array.isArray(val.entries)) return val.entries;
                if (val.data && Array.isArray(val.data.data)) return val.data.data;
                if (val.data && Array.isArray(val.data.entries)) return val.data.entries;
                return [];
            };

            if (statsRes.status === "fulfilled") {
                setStats(statsRes.value?.data || statsRes.value);
            }
            if (sysRes.status === "fulfilled") setSystemLogs(extractList(sysRes.value));
            if (aiRes.status === "fulfilled") setAiLogs(extractList(aiRes.value));
            if (loginsRes.status === "fulfilled") setSuspiciousLogins(extractList(loginsRes.value));
        } catch (error) {
            console.error("Error fetching logs:", error);
        } finally {
            setIsRefreshing(false);
        }
    };

    const filteredSystemLogs = useMemo(() => {
        const q = systemSearch.trim().toLowerCase();
        if (!q) return systemLogs;
        return systemLogs.filter((l) =>
            [l.message, l.category, l.level, l.route, l.method, l.userEmail, l.ipAddress]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(q)
        );
    }, [systemLogs, systemSearch]);

    const filteredAiLogs = useMemo(() => {
        const q = aiSearch.trim().toLowerCase();
        if (!q) return aiLogs;
        return aiLogs.filter((l) => {
            const tools = (l.toolsUsed || []).map((t: any) => t?.name || "").join(" ");
            return [l.userMessage, l.aiReply, l.userEmail, l.agentType, tools]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(q);
        });
    }, [aiLogs, aiSearch]);

    const filteredLogins = useMemo(() => {
        return suspiciousLogins.filter((login) => {
            const isFailed = login.success === false || login.eventType === "login_failed" || login.eventType === "2fa_failed";
            if (loginFilter === "failed" && !isFailed) return false;
            if (loginFilter === "success" && isFailed) return false;
            if (loginFilter === "flagged") {
                const hasFlags = (login.riskFlags && login.riskFlags.length > 0) || (login.flags && login.flags.length > 0);
                if (!hasFlags && (login.riskScore || 0) < 50) return false;
            }
            if (!loginSearch.trim()) return true;
            const q = loginSearch.toLowerCase().trim();
            const userEmail = typeof login.user === "object" ? (login.user?.email || "") : (typeof login.user === "string" ? login.user : "");
            const userName = typeof login.user === "object" ? (login.user?.name || "") : "";
            return [
                userEmail,
                userName,
                login.ipAddress,
                login.ipGeoCountry || login.location?.country,
                login.ipGeoCity || login.location?.city,
                login.os || login.deviceInfo?.os,
                login.browser || login.deviceInfo?.browser,
                login.eventType,
                login.failureReason
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(q);
        });
    }, [suspiciousLogins, loginFilter, loginSearch]);

    const resolveSystemLog = async (id: string, e?: React.MouseEvent) => {
        e?.stopPropagation();
        try {
            await api.patch(`/api/admin/logs/system/${id}/resolve`, { notes: "Resolved via dashboard" });
            if (selectedItem?.item?._id === id) {
                setSelectedItem(null);
            }
            fetchAllData();
        } catch {
            alert("Failed to resolve log");
        }
    };

    const getLevelBadge = (level: string) => {
        switch (level) {
            case "error":
            case "fatal":
                return "bg-red-100 text-red-800";
            case "security":
                return "bg-purple-100 text-purple-800";
            case "warn":
                return "bg-amber-100 text-amber-800";
            default:
                return "bg-blue-100 text-blue-800";
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Logs &amp; Auditing</h1>
                    <p className="text-sm text-gray-500">Monitor system health, AI agent activity, and security alerts. Click any log row to inspect full details.</p>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={hoursBack}
                        onChange={(e) => setHoursBack(Number(e.target.value))}
                        className="px-3 py-2 text-xs font-medium bg-white border border-gray-200 rounded-xl text-gray-700 outline-none focus:border-blue-500"
                    >
                        <option value={24}>Last 24 hours</option>
                        <option value={72}>Last 3 days</option>
                        <option value={168}>Last 7 days</option>
                    </select>
                    <button
                        onClick={fetchAllData}
                        disabled={isRefreshing}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-center gap-2.5 text-red-600 mb-2">
                        <ServerCrash className="h-4 w-4" />
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Unresolved Errors</h3>
                    </div>
                    <p className="text-3xl font-bold text-gray-900">{stats?.unresolvedErrors || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Last {stats?.period || `${hoursBack}h`}</p>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-center gap-2.5 text-purple-600 mb-2">
                        <ShieldAlert className="h-4 w-4" />
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Security Alerts</h3>
                    </div>
                    <p className="text-3xl font-bold text-gray-900">{stats?.alertsSent || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Notifications sent</p>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-center gap-2.5 text-blue-600 mb-2">
                        <Activity className="h-4 w-4" />
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Security &amp; Logins</h3>
                    </div>
                    <p className="text-3xl font-bold text-gray-900">{suspiciousLogins.length}</p>
                    <p className="text-xs text-gray-500 mt-1">Audit events ({hoursBack}h)</p>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-center gap-2.5 text-emerald-600 mb-2">
                        <Bot className="h-4 w-4" />
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">AI Tool Errors</h3>
                    </div>
                    <p className="text-3xl font-bold text-gray-900">{stats?.aiStats?.admin?.errors || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Admin AI execution errors</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200 overflow-x-auto">
                <nav className="-mb-px flex space-x-6 min-w-max">
                    {[
                        { id: "system", name: "System Logs", icon: ServerCrash, count: filteredSystemLogs.length },
                        { id: "ai", name: "AI Logs", icon: Bot, count: filteredAiLogs.length },
                        { id: "logins", name: "Security & Logins", icon: ShieldAlert, count: filteredLogins.length },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as Tab)}
                            className={cn(
                                "group inline-flex items-center py-3.5 px-1 border-b-2 font-medium text-sm transition-colors cursor-pointer",
                                activeTab === tab.id
                                    ? "border-blue-600 text-blue-600"
                                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                            )}
                        >
                            <tab.icon className={cn(
                                "mr-2 h-4 w-4",
                                activeTab === tab.id ? "text-blue-600" : "text-gray-400 group-hover:text-gray-500"
                            )} />
                            <span>{tab.name}</span>
                            <span className={cn(
                                "ml-2 px-1.5 py-0.5 text-xs font-semibold rounded-full",
                                activeTab === tab.id ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"
                            )}>
                                {tab.count}
                            </span>
                        </button>
                    ))}
                </nav>
            </div>

            {/* Content area */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                {activeTab === "system" && (
                    <div>
                        <div className="p-4 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3 bg-gray-50/70">
                            <div className="relative flex-1 min-w-[200px] max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search message, route, category, IP..."
                                    value={systemSearch}
                                    onChange={(e) => setSystemSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg outline-none focus:border-blue-500"
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={systemLevel}
                                    onChange={(e) => setSystemLevel(e.target.value)}
                                    className="border border-gray-200 rounded-lg text-xs py-1.5 px-2.5 bg-white text-gray-700 outline-none"
                                >
                                    <option value="">All Levels</option>
                                    <option value="error">Errors</option>
                                    <option value="fatal">Fatal</option>
                                    <option value="warn">Warnings</option>
                                    <option value="security">Security</option>
                                    <option value="info">Info</option>
                                </select>
                                <select
                                    value={systemCategory}
                                    onChange={(e) => setSystemCategory(e.target.value)}
                                    className="border border-gray-200 rounded-lg text-xs py-1.5 px-2.5 bg-white text-gray-700 outline-none"
                                >
                                    <option value="">All Categories</option>
                                    <option value="api">API</option>
                                    <option value="admin_audit">Admin Audit</option>
                                    <option value="admin_ai_security">Admin AI Security</option>
                                    <option value="auth">Auth</option>
                                    <option value="payment">Payment</option>
                                    <option value="provider">Provider</option>
                                </select>
                                <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={unresolvedOnly}
                                        onChange={(e) => setUnresolvedOnly(e.target.checked)}
                                        className="rounded border-gray-300"
                                    />
                                    <span>Unresolved only</span>
                                </label>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-500 text-xs uppercase border-b border-gray-100">
                                    <tr>
                                        <th className="px-5 py-3">Time</th>
                                        <th className="px-5 py-3">Level</th>
                                        <th className="px-5 py-3">Category</th>
                                        <th className="px-5 py-3">Message</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredSystemLogs.map((log) => {
                                        const { date, time } = formatTimestamp(log.createdAt);
                                        return (
                                            <tr
                                                key={log._id}
                                                onClick={() => setSelectedItem({ kind: "system", item: log })}
                                                className="hover:bg-gray-50/80 cursor-pointer transition-colors"
                                            >
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="text-xs font-medium text-gray-900">{date}</div>
                                                    <div className="text-[11px] font-mono text-gray-500">{time}</div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide", getLevelBadge(log.level))}>
                                                        {log.level}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap text-xs text-gray-900 font-medium">
                                                    {log.category}
                                                </td>
                                                <td className="px-5 py-3.5 max-w-md">
                                                    <div className="text-xs text-gray-900 line-clamp-2">{log.message}</div>
                                                    {log.route && (
                                                        <div className="text-[11px] font-mono text-gray-400 mt-0.5 truncate">
                                                            {log.method || ""} {log.route} {log.statusCode ? `(${log.statusCode})` : ""}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    {log.resolved ? (
                                                        <span className="inline-flex items-center text-emerald-600 text-xs font-medium">
                                                            <CheckCircle className="w-3.5 h-3.5 mr-1" /> Resolved
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center text-amber-600 text-xs font-medium">
                                                            <Clock className="w-3.5 h-3.5 mr-1" /> Open
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        {!log.resolved && (["error", "fatal", "security"].includes(log.level)) && (
                                                            <button
                                                                onClick={(e) => resolveSystemLog(log._id, e)}
                                                                className="text-xs text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                                                            >
                                                                Mark Resolved
                                                            </button>
                                                        )}
                                                        <ChevronRight className="w-4 h-4 text-gray-300" />
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filteredSystemLogs.length === 0 && (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-10 text-center text-xs text-gray-500">
                                                No system logs found for the current filters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === "ai" && (
                    <div>
                        <div className="p-4 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3 bg-gray-50/70">
                            <div className="relative flex-1 min-w-[200px] max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search prompt, reply, email, tool..."
                                    value={aiSearch}
                                    onChange={(e) => setAiSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg outline-none focus:border-blue-500"
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={aiAgentFilter}
                                    onChange={(e) => setAiAgentFilter(e.target.value)}
                                    className="border border-gray-200 rounded-lg text-xs py-1.5 px-2.5 bg-white text-gray-700 outline-none"
                                >
                                    <option value="">All Agents</option>
                                    <option value="admin">Admin AI</option>
                                    <option value="user">User AI (Vera)</option>
                                </select>
                                <select
                                    value={aiStatusFilter}
                                    onChange={(e) => setAiStatusFilter(e.target.value)}
                                    className="border border-gray-200 rounded-lg text-xs py-1.5 px-2.5 bg-white text-gray-700 outline-none"
                                >
                                    <option value="all">All Statuses</option>
                                    <option value="errors">Errors Only</option>
                                    <option value="escalated">Escalated Only</option>
                                </select>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-500 text-xs uppercase border-b border-gray-100">
                                    <tr>
                                        <th className="px-5 py-3">Time</th>
                                        <th className="px-5 py-3">Agent</th>
                                        <th className="px-5 py-3">Tools Used</th>
                                        <th className="px-5 py-3">Message &amp; Reply</th>
                                        <th className="px-5 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredAiLogs.map((log) => {
                                        const { date, time } = formatTimestamp(log.createdAt);
                                        return (
                                            <tr
                                                key={log._id}
                                                onClick={() => setSelectedItem({ kind: "ai", item: log })}
                                                className="hover:bg-gray-50/80 cursor-pointer transition-colors"
                                            >
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="text-xs font-medium text-gray-900">{date}</div>
                                                    <div className="text-[11px] font-mono text-gray-500">{time}</div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="text-xs font-semibold text-gray-900 capitalize">{log.agentType}</div>
                                                    {log.userEmail && <div className="text-[11px] text-gray-500">{log.userEmail}</div>}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                                                        {log.toolsUsed?.slice(0, 4).map((t: any, i: number) => (
                                                            <span key={i} className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-[11px] font-mono">
                                                                {t.name}
                                                            </span>
                                                        ))}
                                                        {log.toolsUsed?.length > 4 && (
                                                            <span className="text-[11px] text-gray-400">+{log.toolsUsed.length - 4} more</span>
                                                        )}
                                                        {(!log.toolsUsed || log.toolsUsed.length === 0) && (
                                                            <span className="text-gray-400 italic text-xs">None</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 max-w-md">
                                                    <div className="text-[10px] font-semibold uppercase text-gray-400 mb-0.5">User</div>
                                                    <div className="text-gray-900 text-xs line-clamp-2 mb-1.5 bg-gray-50 px-2 py-1.5 rounded-lg">
                                                        {log.userMessage}
                                                    </div>
                                                    <div className="text-[10px] font-semibold uppercase text-gray-400 mb-0.5">AI</div>
                                                    <div className="text-gray-600 text-xs line-clamp-2">
                                                        {log.aiReply}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    {log.error ? (
                                                        <span className="text-red-700 text-xs font-medium bg-red-50 px-2 py-1 rounded-full">Error</span>
                                                    ) : (
                                                        <span className="text-emerald-700 text-xs font-medium bg-emerald-50 px-2 py-1 rounded-full">Success</span>
                                                    )}
                                                    {log.escalated && (
                                                        <span className="ml-1.5 text-amber-700 text-xs font-medium bg-amber-50 px-2 py-1 rounded-full" title={log.escalationReason || "Escalated"}>
                                                            Escalated
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filteredAiLogs.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-6 py-10 text-center text-xs text-gray-500">
                                                No AI logs found for the current filters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === "logins" && (
                    <div>
                        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-gray-50/70">
                            <div>
                                <h3 className="text-sm font-semibold text-gray-900">Security &amp; Login Audit Logs</h3>
                                <p className="text-xs text-gray-500">Authentication attempts, failed logins, risk signals, and client fingerprints.</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                <div className="relative flex-1 sm:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Search user, IP, location..."
                                        value={loginSearch}
                                        onChange={(e) => setLoginSearch(e.target.value)}
                                        className="w-full pl-9 pr-7 py-1.5 text-xs bg-white border border-gray-200 rounded-lg outline-none focus:border-blue-500"
                                    />
                                    {loginSearch && (
                                        <button
                                            onClick={() => setLoginSearch("")}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 font-bold cursor-pointer"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                                <select
                                    value={loginFilter}
                                    onChange={(e) => setLoginFilter(e.target.value)}
                                    className="border border-gray-200 rounded-lg text-xs py-1.5 px-2.5 bg-white text-gray-700 outline-none"
                                >
                                    <option value="all">All Events ({suspiciousLogins.length})</option>
                                    <option value="failed">Failed Logins Only</option>
                                    <option value="success">Successful Logins</option>
                                    <option value="flagged">Flagged Risks Only</option>
                                </select>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-500 text-xs uppercase border-b border-gray-100">
                                    <tr>
                                        <th className="px-5 py-3 font-semibold">Time</th>
                                        <th className="px-5 py-3 font-semibold">User</th>
                                        <th className="px-5 py-3 font-semibold">Event &amp; Status</th>
                                        <th className="px-5 py-3 font-semibold">IP &amp; Location</th>
                                        <th className="px-5 py-3 font-semibold">Device &amp; Client</th>
                                        <th className="px-5 py-3 font-semibold">Risk</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredLogins.map((login) => {
                                        const isFailed = login.success === false || login.eventType === "login_failed" || login.eventType === "2fa_failed";
                                        const { date, time } = formatTimestamp(login.createdAt || login.timestamp);
                                        const flags = login.riskFlags || login.flags || [];
                                        const risk = login.riskScore ?? 0;

                                        return (
                                            <tr key={login._id} className="hover:bg-gray-50/80 transition-colors">
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="font-medium text-gray-900 text-xs">{date}</div>
                                                    <div className="text-[11px] text-gray-500 font-mono mt-0.5">{time}</div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-semibold text-gray-900 text-xs">
                                                            {typeof login.user === "object" && login.user?.name
                                                                ? login.user.name
                                                                : (typeof login.user === "object" && login.user?.email
                                                                    ? login.user.email.split("@")[0]
                                                                    : (typeof login.user === "string" ? login.user : "Unknown User"))}
                                                        </span>
                                                        {typeof login.user === "object" && login.user?.status && (
                                                            <span className={cn(
                                                                "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded",
                                                                login.user.status === "active"
                                                                    ? "bg-emerald-50 text-emerald-700"
                                                                    : "bg-gray-100 text-gray-600"
                                                            )}>
                                                                {login.user.status}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 truncate max-w-[200px] mt-0.5">
                                                        {typeof login.user === "object" ? login.user?.email : "No email"}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5 mb-1">
                                                        {isFailed ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700">
                                                                Failed
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                                                Success
                                                            </span>
                                                        )}
                                                        <span className="text-xs font-medium text-gray-700 capitalize">
                                                            {(login.eventType || "login").replace(/_/g, " ")}
                                                        </span>
                                                    </div>
                                                    {login.failureReason && (
                                                        <div className="text-[11px] text-red-600 max-w-[220px] truncate" title={login.failureReason}>
                                                            {login.failureReason}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <div className="font-mono text-xs font-semibold text-gray-800">{login.ipAddress || "—"}</div>
                                                    <div className="text-[11px] text-gray-500 mt-0.5">
                                                        {login.ipGeoCity && login.ipGeoCity !== "Unknown"
                                                            ? `${login.ipGeoCity}, ${login.ipGeoCountry || ""}`
                                                            : (login.ipGeoCountry || login.location?.country || "Unknown Location")}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap" title={login.userAgent || undefined}>
                                                    <div className="text-xs font-medium text-gray-900">
                                                        {login.browser || login.deviceInfo?.browser || "Browser"}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 mt-0.5">
                                                        {login.os || login.deviceInfo?.os || "OS"} {login.osVersion || ""}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <span className={cn(
                                                        "px-2 py-0.5 rounded-full text-[11px] font-bold",
                                                        risk >= 75 ? "bg-red-100 text-red-800" :
                                                            risk >= 50 ? "bg-amber-100 text-amber-800" :
                                                                risk > 0 ? "bg-yellow-50 text-yellow-800" :
                                                                    "bg-gray-100 text-gray-600"
                                                    )}>
                                                        Risk: {risk}
                                                    </span>
                                                    {flags.length > 0 && (
                                                        <div className="flex flex-wrap gap-1 mt-1 max-w-[180px]">
                                                            {flags.map((flag: string, idx: number) => (
                                                                <span key={idx} className="text-[10px] font-medium bg-red-50 text-red-600 px-1.5 py-0.5 rounded capitalize">
                                                                    {flag.replace(/_/g, " ")}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filteredLogins.length === 0 && (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-10 text-center text-xs text-gray-500">
                                                No login security records found for the current filters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Detail Inspector Modal */}
            {selectedItem && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
                    onClick={() => setSelectedItem(null)}
                >
                    <div
                        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white border border-gray-200 shadow-2xl p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
                            <div>
                                <h3 className="text-base font-semibold text-gray-900">
                                    {selectedItem.kind === "system" ? "System Log Details" : "AI Interaction Details"}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {selectedItem.item.createdAt ? new Date(selectedItem.item.createdAt).toLocaleString() : ""}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedItem(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {selectedItem.kind === "system" ? (
                            <div className="space-y-3 text-xs">
                                <div className="flex flex-wrap gap-2">
                                    <span className={cn("px-2 py-0.5 rounded-full font-semibold uppercase", getLevelBadge(selectedItem.item.level))}>
                                        {selectedItem.item.level}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
                                        {selectedItem.item.category}
                                    </span>
                                    {selectedItem.item.route && (
                                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-mono">
                                            {selectedItem.item.method || ""} {selectedItem.item.route} {selectedItem.item.statusCode || ""}
                                        </span>
                                    )}
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Message</p>
                                    <p className="text-sm text-gray-900 bg-gray-50 p-3 rounded-xl break-words whitespace-pre-wrap">
                                        {selectedItem.item.message}
                                    </p>
                                </div>
                                {(selectedItem.item.userEmail || selectedItem.item.ipAddress) && (
                                    <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-xl">
                                        <div>
                                            <span className="text-gray-400 block text-[10px] uppercase">User</span>
                                            <span className="font-medium text-gray-900">{selectedItem.item.userEmail || "—"}</span>
                                        </div>
                                        <div>
                                            <span className="text-gray-400 block text-[10px] uppercase">IP Address</span>
                                            <span className="font-mono text-gray-900">{selectedItem.item.ipAddress || "—"}</span>
                                        </div>
                                    </div>
                                )}
                                {selectedItem.item.details && (
                                    <div>
                                        <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Metadata / Details</p>
                                        <pre className="text-[11px] font-mono bg-gray-900 text-gray-100 p-3 rounded-xl overflow-x-auto whitespace-pre-wrap">
                                            {JSON.stringify(selectedItem.item.details, null, 2)}
                                        </pre>
                                    </div>
                                )}
                                {!selectedItem.item.resolved && ["error", "fatal", "security"].includes(selectedItem.item.level) && (
                                    <div className="pt-2 flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => resolveSystemLog(selectedItem.item._id)}
                                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                                        >
                                            Mark as Resolved
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3 text-xs">
                                <div className="flex flex-wrap gap-2 items-center">
                                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold capitalize">
                                        {selectedItem.item.agentType} AI
                                    </span>
                                    {selectedItem.item.userEmail && (
                                        <span className="text-gray-600">{selectedItem.item.userEmail}</span>
                                    )}
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">User Message</p>
                                    <div className="bg-gray-50 p-3 rounded-xl text-gray-900 whitespace-pre-wrap break-words">
                                        {selectedItem.item.userMessage}
                                    </div>
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">AI Reply</p>
                                    <div className="bg-gray-50 p-3 rounded-xl text-gray-800 whitespace-pre-wrap break-words">
                                        {selectedItem.item.aiReply}
                                    </div>
                                </div>
                                {Array.isArray(selectedItem.item.toolsUsed) && selectedItem.item.toolsUsed.length > 0 && (
                                    <div>
                                        <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Tools Used</p>
                                        <pre className="text-[11px] font-mono bg-gray-900 text-gray-100 p-3 rounded-xl overflow-x-auto whitespace-pre-wrap">
                                            {JSON.stringify(selectedItem.item.toolsUsed, null, 2)}
                                        </pre>
                                    </div>
                                )}
                                {selectedItem.item.error && (
                                    <div>
                                        <p className="text-[11px] font-semibold text-red-500 uppercase mb-1">Error</p>
                                        <pre className="text-[11px] font-mono bg-red-50 text-red-800 p-3 rounded-xl overflow-x-auto whitespace-pre-wrap">
                                            {typeof selectedItem.item.error === "string"
                                                ? selectedItem.item.error
                                                : JSON.stringify(selectedItem.item.error, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
