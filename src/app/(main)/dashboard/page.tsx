"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { 
    Activity, CreditCard, DollarSign, Users, RefreshCw, 
    ArrowUpRight, AlertTriangle, CheckCircle2, Clock, 
    Smartphone, ShieldCheck, Zap, Globe, MessageSquare, 
    ChevronRight, ExternalLink, Bot, Key, Settings as SettingsIcon,
    Layers, ArrowRight, Wifi
} from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { RevenueChart } from "@/components/RevenueChart";
import { api, getApiUrl } from "@/lib/api";
import { formatCurrency, cn } from "@/lib/utils";
import { io as socketIO, Socket } from "socket.io-client";

export default function DashboardPage() {
    const [stats, setStats] = useState<any>(null);
    const [revenueData, setRevenueData] = useState<any[]>([]);
    const [revenueAnalytics, setRevenueAnalytics] = useState<any[]>([]);
    const [period, setPeriod] = useState<"7d" | "30d" | "90d">("30d");
    const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
    const [pendingOrders, setPendingOrders] = useState<any[]>([]);
    const [settings, setSettings] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isLive, setIsLive] = useState(false);
    const [liveSockets, setLiveSockets] = useState<any>(null);
    const socketRef = useRef<Socket | null>(null);

    const applySnapshot = (snap: any) => {
        if (!snap) return;
        if (snap.stats) setStats(snap.stats);
        if (Array.isArray(snap.recentTransactions)) setRecentTransactions(snap.recentTransactions);
        if (Array.isArray(snap.pendingOrderRows)) setPendingOrders(snap.pendingOrderRows);
        if (snap.sockets) setLiveSockets(snap.sockets);
        if (snap.settings) {
            setSettings((prev: any) => ({
                ...(prev || {}),
                ...snap.settings,
                maintenanceMode: {
                    enabled: !!(snap.settings.maintenanceMode?.enabled || snap.settings.maintenance?.fullSite)
                }
            }));
        }
    };

    // Fetch dashboard data
    const fetchDashboardData = async (activePeriod: "7d" | "30d" | "90d" = period) => {
        try {
            setIsRefreshing(true);
            const [
                statsRes, 
                revenueRes, 
                transactionsRes, 
                ordersRes, 
                settingsRes
            ] = await Promise.allSettled([
                api.get("/api/admin/stats"),
                api.get(`/api/admin/revenue?period=${activePeriod}`),
                api.get("/api/admin/transactions?limit=6"),
                api.get("/api/admin/orders/pending?limit=4"),
                api.get("/api/admin/settings")
            ]);

            const live = socketRef.current?.connected;

            // Stats
            if (!live && statsRes.status === "fulfilled" && statsRes.value) {
                setStats(statsRes.value);
            }

            // Revenue & Chart
            if (revenueRes.status === "fulfilled" && revenueRes.value) {
                const rev = revenueRes.value;
                setRevenueAnalytics(rev.analytics || []);

                const daysCount = activePeriod === "7d" ? 7 : activePeriod === "90d" ? 90 : 30;
                const dailyMap = new Map<string, { NGN: number, USD: number }>();

                for (let i = daysCount - 1; i >= 0; i--) {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    const dateStr = d.toISOString().split('T')[0];
                    dailyMap.set(dateStr, { NGN: 0, USD: 0 });
                }

                if (rev.dailyRevenue && Array.isArray(rev.dailyRevenue)) {
                    rev.dailyRevenue.forEach((item: any) => {
                        const date = item._id?.date;
                        const currency = item._id?.currency;
                        const amount = item.total || 0;

                        if (date && dailyMap.has(date)) {
                            const current = dailyMap.get(date)!;
                            if (currency === 'NGN') current.NGN += amount;
                            if (currency === 'USD') current.USD += amount;
                        }
                    });
                }

                const chartData = Array.from(dailyMap.entries()).map(([date, totals]) => ({
                    name: date.substring(5), // MM-DD
                    totalNGN: Math.round(totals.NGN),
                    totalUSD: Number(totals.USD.toFixed(2))
                }));

                setRevenueData(chartData);
            }

            // Transactions
            if (!live && transactionsRes.status === "fulfilled" && transactionsRes.value) {
                setRecentTransactions(transactionsRes.value.transactions || []);
            }

            // Pending stuck orders
            if (!live && ordersRes.status === "fulfilled" && ordersRes.value) {
                setPendingOrders(ordersRes.value.orders || []);
            }

            // Settings (exchange rates, maintenance mode)
            if (settingsRes.status === "fulfilled" && settingsRes.value) {
                setSettings(settingsRes.value.settings || settingsRes.value);
            }

        } catch (error) {
            console.error("Dashboard data load error:", error);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    useEffect(() => {
        fetchDashboardData(period);
    }, [period]);

    useEffect(() => {
        const token = typeof window !== "undefined" ? localStorage.getItem("adminToken") : null;
        if (!token) return;

        const socket = socketIO(`${getApiUrl()}/admin-dashboard`, {
            auth: { token },
            transports: ["websocket", "polling"]
        });
        socketRef.current = socket;

        socket.on("connect", () => setIsLive(true));
        socket.on("connect_error", () => setIsLive(false));
        socket.on("disconnect", () => setIsLive(false));
        socket.on("admin-dashboard:snapshot", (snap: any) => {
            applySnapshot(snap);
            setIsLoading(false);
            setIsRefreshing(false);
        });
        socket.on("admin-dashboard:presence", (presence: any) => {
            if (presence) setLiveSockets(presence);
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, []);

    // Handle Period Change
    const handlePeriodChange = (newPeriod: "7d" | "30d" | "90d") => {
        setPeriod(newPeriod);
    };

    // Calculate period totals
    const periodTotals = useMemo(() => {
        let totalNGN = 0;
        let totalUSD = 0;
        revenueData.forEach(item => {
            totalNGN += item.totalNGN || 0;
            totalUSD += item.totalUSD || 0;
        });
        return { totalNGN, totalUSD };
    }, [revenueData]);

    // Breakdown streams by service type
    const streamBreakdown = useMemo(() => {
        const streams: Record<string, { totalNGN: number; totalUSD: number; count: number }> = {
            number_purchase: { totalNGN: 0, totalUSD: 0, count: 0 },
            esim_purchase: { totalNGN: 0, totalUSD: 0, count: 0 },
            api_usage: { totalNGN: 0, totalUSD: 0, count: 0 },
            other: { totalNGN: 0, totalUSD: 0, count: 0 }
        };

        if (revenueAnalytics && Array.isArray(revenueAnalytics)) {
            revenueAnalytics.forEach((item: any) => {
                const type = item._id?.type || 'other';
                const currency = item._id?.currency;
                const total = item.total || 0;
                const count = item.count || 0;

                const targetKey = streams[type] ? type : 'other';
                streams[targetKey].count += count;
                if (currency === 'NGN') streams[targetKey].totalNGN += total;
                if (currency === 'USD') streams[targetKey].totalUSD += total;
            });
        }

        return streams;
    }, [revenueAnalytics]);

    // Format relative time
    const formatTimeAgo = (dateStr: string) => {
        try {
            const diff = Date.now() - new Date(dateStr).getTime();
            const mins = Math.floor(diff / (1000 * 60));
            if (mins < 1) return "just now";
            if (mins < 60) return `${mins}m ago`;
            const hours = Math.floor(mins / 60);
            if (hours < 24) return `${hours}h ago`;
            return `${Math.floor(hours / 24)}d ago`;
        } catch {
            return "recently";
        }
    };

    // Greeting
    const greeting = useMemo(() => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 17) return "Good afternoon";
        return "Good evening";
    }, []);

    const exchangeRate = settings?.exchangeRates?.USD_TO_NGN || 1500;
    const isMaintenance = settings?.maintenanceMode?.enabled || settings?.maintenance?.fullSite || false;

    if (isLoading) {
        return (
            <div className="flex h-96 flex-col items-center justify-center space-y-3">
                <div className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent"></div>
                <p className="text-xs font-semibold text-gray-500">Loading platform command center...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-12 min-w-0 max-w-full overflow-x-hidden">
            {/* ══════════════════════════════════════════════════════════════
                1. EXECUTIVE BANNER & QUICK ACTION LAUNCHPAD
               ══════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-200/80 shadow-2xs">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-lg">
                            LowkeySMS Hub
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                            <span className={cn("h-2 w-2 rounded-full", isMaintenance ? "bg-amber-500 animate-pulse" : "bg-emerald-500")}></span>
                            <span className="font-semibold text-gray-700">
                                {isMaintenance ? "Maintenance Mode Active" : "All Systems Operational"}
                            </span>
                        </div>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight mt-1.5">
                        {greeting}, Administrator
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5 font-medium">
                        Real-time analytics, revenue flow, and verification fleet operations.
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-semibold">
                        <span className={cn("h-1.5 w-1.5 rounded-full", isLive ? "bg-emerald-500 animate-pulse" : "bg-gray-300")}></span>
                        <span className={isLive ? "text-emerald-700" : "text-gray-400"}>
                            {isLive
                                ? `${liveSockets?.uniqueUsers || 0} online · ${liveSockets?.totalConnections || 0} sockets`
                                : "Connecting live sockets…"}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={() => {
                            fetchDashboardData(period);
                            socketRef.current?.emit("admin-dashboard:refresh");
                        }}
                        disabled={isRefreshing}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-semibold shadow-2xs transition cursor-pointer"
                        title="Reload live metrics"
                    >
                        <RefreshCw size={13} className={cn(isRefreshing && "animate-spin text-indigo-600")} />
                        <span>Refresh</span>
                    </button>

                    <Link
                        href="/support"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold shadow-2xs transition cursor-pointer"
                    >
                        <MessageSquare size={13} />
                        <span>Support Inbox</span>
                    </Link>

                    <Link
                        href="/admin-ai"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-semibold shadow-2xs transition cursor-pointer"
                    >
                        <Bot size={13} />
                        <span>Admin AI</span>
                    </Link>

                    <Link
                        href="/orders/queue"
                        className={cn(
                            "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs transition cursor-pointer border",
                            pendingOrders.length > 0 
                                ? "bg-amber-500 text-white border-amber-600 hover:bg-amber-600 animate-pulse" 
                                : "bg-gray-900 text-white border-gray-800 hover:bg-gray-800"
                        )}
                    >
                        <Layers size={13} />
                        <span>Queue {pendingOrders.length > 0 && `(${pendingOrders.length})`}</span>
                    </Link>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                2. HERO METRIC CARDS (KEY PERFORMANCE INDICATORS)
               ══════════════════════════════════════════════════════════════ */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Total Revenue */}
                <StatCard
                    label="Lifetime Platform Revenue"
                    value={formatCurrency(stats?.totalRevenueNGN || 0, 'NGN')}
                    change="Lifetime"
                    trend="up"
                    icon={DollarSign}
                    iconBg="bg-emerald-50 border border-emerald-200"
                    iconColor="text-emerald-700"
                    subtext={`≈ $${Math.round(stats?.totalRevenueUSD || 0).toLocaleString()} USD • Peg: ₦${exchangeRate.toLocaleString()}`}
                />

                {/* Active Users */}
                <StatCard
                    label="Active User Community"
                    value={(stats?.users?.active || 0).toLocaleString()}
                    change={`${stats?.users?.total || 0} Registered`}
                    trend="neutral"
                    icon={Users}
                    iconBg="bg-indigo-50 border border-indigo-200"
                    iconColor="text-indigo-700"
                    subtext={`${stats?.users?.banned || 0} restricted • ${stats?.users?.suspended || 0} suspended`}
                    href="/users"
                />

                {/* Completed Transactions */}
                <StatCard
                    label="Processed Orders"
                    value={(stats?.transactions?.completed || 0).toLocaleString()}
                    change={`${((stats?.transactions?.completed / (stats?.transactions?.total || 1)) * 100).toFixed(1)}% Success`}
                    trend="up"
                    icon={CreditCard}
                    iconBg="bg-violet-50 border border-violet-200"
                    iconColor="text-violet-700"
                    subtext={`${(stats?.transactions?.total || 0).toLocaleString()} lifetime transactions`}
                    href="/transactions"
                />

                {/* Developer Fleet & Queue */}
                <StatCard
                    label="Active Fleet & Keys"
                    value={`${stats?.apiKeys?.active || 0} Active Keys`}
                    change={pendingOrders.length > 0 ? `${pendingOrders.length} Stuck in Queue` : "Queue Clear"}
                    trend={pendingOrders.length > 0 ? "down" : "up"}
                    icon={Activity}
                    iconBg={pendingOrders.length > 0 ? "bg-amber-50 border border-amber-200" : "bg-blue-50 border border-blue-200"}
                    iconColor={pendingOrders.length > 0 ? "text-amber-700" : "text-blue-700"}
                    subtext={pendingOrders.length > 0 ? "Action needed in orders queue" : "All fulfillment nodes online"}
                    href="/orders/queue"
                />
            </div>

            {/* ══════════════════════════════════════════════════════════════
                3. REVENUE TRENDS & INCOMING STREAMS BREAKDOWN
               ══════════════════════════════════════════════════════════════ */}
            <div className="grid gap-4 lg:grid-cols-7 min-w-0">
                {/* Interactive Revenue Chart */}
                <div className="lg:col-span-4 min-w-0">
                    <RevenueChart 
                        data={revenueData} 
                        period={period}
                        onPeriodChange={handlePeriodChange}
                        periodTotalNGN={periodTotals.totalNGN}
                        periodTotalUSD={periodTotals.totalUSD}
                    />
                </div>

                {/* Revenue Streams Breakdown Card */}
                <div className="lg:col-span-3 min-w-0 overflow-hidden rounded-2xl bg-white p-4 sm:p-6 shadow-2xs border border-gray-200/80 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-bold text-gray-900 tracking-tight">Income Streams</h3>
                                <p className="text-xs text-gray-500 font-medium">Revenue composition by service type</p>
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                                {period.toUpperCase()} View
                            </span>
                        </div>

                        <div className="space-y-4 mt-4">
                            {/* SMS Verifications */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                                            <Smartphone size={14} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-gray-900">SMS Verification Numbers</p>
                                            <p className="text-[10px] text-gray-400">{streamBreakdown.number_purchase.count} orders</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-gray-900 font-mono">
                                            ₦{Math.round(streamBreakdown.number_purchase.totalNGN).toLocaleString()}
                                        </p>
                                        <p className="text-[10px] text-gray-400 font-mono">
                                            ${streamBreakdown.number_purchase.totalUSD.toFixed(2)} USD
                                        </p>
                                    </div>
                                </div>
                                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: '85%' }}></div>
                                </div>
                            </div>

                            {/* eSIM Data Plans */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                                            <Globe size={14} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-gray-900">eSIM Roaming Plans</p>
                                            <p className="text-[10px] text-gray-400">{streamBreakdown.esim_purchase.count} orders</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-gray-900 font-mono">
                                            ₦{Math.round(streamBreakdown.esim_purchase.totalNGN).toLocaleString()}
                                        </p>
                                        <p className="text-[10px] text-gray-400 font-mono">
                                            ${streamBreakdown.esim_purchase.totalUSD.toFixed(2)} USD
                                        </p>
                                    </div>
                                </div>
                                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '45%' }}></div>
                                </div>
                            </div>

                            {/* Developer API Usage */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
                                            <Zap size={14} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-gray-900">Developer API Calls</p>
                                            <p className="text-[10px] text-gray-400">{streamBreakdown.api_usage.count} API charges</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-gray-900 font-mono">
                                            ₦{Math.round(streamBreakdown.api_usage.totalNGN).toLocaleString()}
                                        </p>
                                        <p className="text-[10px] text-gray-400 font-mono">
                                            ${streamBreakdown.api_usage.totalUSD.toFixed(2)} USD
                                        </p>
                                    </div>
                                </div>
                                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-purple-500 rounded-full" style={{ width: '25%' }}></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Currency Ratio Strip */}
                    <div className="pt-4 border-t border-gray-100 mt-4 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                            <span className="font-medium text-gray-600">Period NGN:</span>
                            <span className="font-bold text-gray-900 font-mono">₦{Math.round(periodTotals.totalNGN).toLocaleString()}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-violet-500"></span>
                            <span className="font-medium text-gray-600">Period USD:</span>
                            <span className="font-bold text-gray-900 font-mono">${periodTotals.totalUSD.toFixed(2)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                4. LIVE ACTIVITY FEED & OPERATIONAL CONTROL CENTER
               ══════════════════════════════════════════════════════════════ */}
            <div className="grid gap-4 lg:grid-cols-12 min-w-0">
                {/* Recent Transactions Live Feed (7 cols) */}
                <div className="lg:col-span-7 min-w-0 overflow-hidden rounded-2xl bg-white p-3.5 sm:p-5 shadow-2xs border border-gray-200/80 flex flex-col justify-between">
                    <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-gray-900 tracking-tight truncate">Recent Transactions</h3>
                                <p className="text-xs text-gray-500 font-medium truncate">Real-time payment and order activity</p>
                            </div>
                            <Link
                                href="/transactions"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition shrink-0"
                            >
                                <span>All Transactions</span>
                                <ArrowRight size={13} />
                            </Link>
                        </div>

                        <div className="divide-y divide-gray-100 mt-2">
                            {recentTransactions.length === 0 ? (
                                <p className="text-xs text-gray-400 py-8 text-center">No recent transactions recorded</p>
                            ) : (
                                recentTransactions.map((tx) => {
                                    const isCompleted = tx.status === "completed";
                                    const isPending = tx.status === "pending" || tx.status === "processing";
                                    const isRefund = tx.type === "refund";
                                    const isDeposit = tx.type === "credit_topup" || tx.type === "deposit";

                                    return (
                                        <div key={tx._id} className="py-2.5 flex items-center justify-between gap-2 sm:gap-3 hover:bg-gray-50/60 px-1.5 sm:px-2 rounded-xl transition min-w-0">
                                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center uppercase shrink-0 shadow-2xs">
                                                    {tx.user?.name?.[0] || tx.user?.email?.[0] || "U"}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="text-xs font-bold text-gray-900 truncate">
                                                            {tx.user?.name || tx.user?.email || "Customer"}
                                                        </p>
                                                        <span className="hidden sm:inline-block text-[10px] font-semibold text-gray-500 bg-gray-100 px-1.5 py-0.2 rounded shrink-0 truncate max-w-[130px]">
                                                            {tx.type?.replace(/_/g, ' ')}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-gray-400 truncate">
                                                        {tx.description || tx.user?.email || "Transaction event"}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="text-right shrink-0 pl-1">
                                                <p className={cn(
                                                    "text-xs font-black font-mono whitespace-nowrap",
                                                    isRefund ? "text-rose-600" : isDeposit ? "text-emerald-600" : "text-gray-900"
                                                )}>
                                                    {isRefund ? "-" : isDeposit ? "+" : ""}{formatCurrency(tx.amount || 0, tx.currency || 'USD')}
                                                </p>
                                                <div className="flex items-center justify-end gap-1 sm:gap-1.5 mt-0.5">
                                                    <span className={cn(
                                                        "text-[9px] font-bold px-1.5 py-0.2 rounded-full whitespace-nowrap",
                                                        isCompleted ? "bg-emerald-50 text-emerald-700" :
                                                        isPending ? "bg-amber-50 text-amber-700" :
                                                        "bg-rose-50 text-rose-700"
                                                    )}>
                                                        {tx.status}
                                                    </span>
                                                    <span className="text-[10px] text-gray-400 whitespace-nowrap">
                                                        {formatTimeAgo(tx.createdAt)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    <div className="pt-3 border-t border-gray-100 mt-2 text-center">
                        <Link 
                            href="/transactions"
                            className="text-xs font-semibold text-gray-500 hover:text-indigo-600 transition inline-flex items-center gap-1"
                        >
                            <span>Open Full Transaction Audit Ledger</span>
                            <ChevronRight size={13} />
                        </Link>
                    </div>
                </div>

                {/* Operational Quick Controls & System Health (5 cols) */}
                <div className="lg:col-span-5 min-w-0 space-y-4">
                    {/* Live sockets */}
                    <div className="rounded-2xl bg-white p-5 border border-gray-200/80 shadow-2xs">
                        <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <Wifi size={16} className={isLive ? "text-emerald-600" : "text-gray-400"} />
                                <h3 className="text-sm font-bold text-gray-900">Live sockets</h3>
                            </div>
                            <span className={cn(
                                "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border",
                                isLive
                                    ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                    : "text-gray-500 bg-gray-50 border-gray-200"
                            )}>
                                {isLive ? "Live" : "Offline"}
                            </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-3">
                            <div className="rounded-xl bg-gray-50 border border-gray-100 px-2.5 py-2">
                                <p className="text-[10px] font-semibold text-gray-400 uppercase">People</p>
                                <p className="text-sm font-black text-gray-900 font-mono">{liveSockets?.uniqueUsers || 0}</p>
                            </div>
                            <div className="rounded-xl bg-gray-50 border border-gray-100 px-2.5 py-2">
                                <p className="text-[10px] font-semibold text-gray-400 uppercase">Customers</p>
                                <p className="text-sm font-black text-gray-900 font-mono">{liveSockets?.uniqueCustomers || 0}</p>
                            </div>
                            <div className="rounded-xl bg-gray-50 border border-gray-100 px-2.5 py-2">
                                <p className="text-[10px] font-semibold text-gray-400 uppercase">Sockets</p>
                                <p className="text-sm font-black text-gray-900 font-mono">{liveSockets?.totalConnections || 0}</p>
                            </div>
                        </div>
                        {liveSockets?.byNamespace && Object.keys(liveSockets.byNamespace).length > 0 && (
                            <p className="mt-2 text-[11px] text-gray-500">
                                {Object.entries(liveSockets.byNamespace).map(([name, count]) => `${name} ${count}`).join(" · ")}
                            </p>
                        )}
                        <div className="mt-3 space-y-1.5 max-h-44 overflow-y-auto">
                            {(liveSockets?.users || []).slice(0, 8).map((u: any) => (
                                <Link
                                    key={u.userId}
                                    href={u.href || `/users/${u.userId}`}
                                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-gray-900 truncate">{u.name || u.email || "User"}</p>
                                        <p className="text-[10px] text-gray-400 truncate">{u.email} · {(u.namespaces || []).join(", ")}</p>
                                    </div>
                                    <span className="text-[10px] font-semibold text-gray-500 shrink-0">
                                        {u.sockets} sock{u.sockets === 1 ? "" : "s"}
                                    </span>
                                </Link>
                            ))}
                            {(!liveSockets?.users || liveSockets.users.length === 0) && (
                                <p className="text-xs text-gray-400 py-2 text-center">No signed-in sockets yet</p>
                            )}
                        </div>
                    </div>

                    {/* Stuck Pending Orders Spotlight */}
                    <div className={cn(
                        "rounded-2xl p-5 border shadow-2xs transition",
                        pendingOrders.length > 0 
                            ? "bg-amber-50/60 border-amber-200" 
                            : "bg-white border-gray-200/80"
                    )}>
                        <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                            <div className="flex items-center gap-2">
                                <AlertTriangle size={16} className={pendingOrders.length > 0 ? "text-amber-600 animate-bounce" : "text-gray-400"} />
                                <h3 className="text-sm font-bold text-gray-900">Orders Queue Status</h3>
                            </div>
                            <Link
                                href="/orders/queue"
                                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
                            >
                                Manage Queue
                            </Link>
                        </div>

                        {pendingOrders.length === 0 ? (
                            <div className="py-4 flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                                    <CheckCircle2 size={16} />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-gray-900">Queue is completely clear</p>
                                    <p className="text-[11px] text-gray-500">All number orders and verifications processed automatically.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2 mt-3">
                                <p className="text-xs font-semibold text-amber-900">
                                    {pendingOrders.length} order(s) stuck in pending/processing state
                                </p>
                                {pendingOrders.slice(0, 3).map((ord) => (
                                    <div key={ord._id} className="p-2.5 rounded-xl bg-white border border-amber-200 flex items-center justify-between text-xs">
                                        <div className="min-w-0">
                                            <p className="font-bold text-gray-900 truncate">{ord.service || "Number"} ({ord.country || "Global"})</p>
                                            <p className="text-[10px] text-gray-500 truncate">{ord.user?.email || "User"}</p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span className="font-mono font-bold text-gray-900">
                                                {ord.userCurrency === 'NGN' ? '₦' : '$'}{ord.chargedAmount}
                                            </span>
                                            <p className="text-[10px] text-amber-600 font-semibold">{ord.status}</p>
                                        </div>
                                    </div>
                                ))}
                                <Link
                                    href="/orders/queue"
                                    className="mt-2 block w-full py-1.5 text-center text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition"
                                >
                                    Review & Force Cancel / Refund
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Platform Peg & Rates Quick Card */}
                    <div className="rounded-2xl bg-white p-5 border border-gray-200/80 shadow-2xs">
                        <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                            <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Currency Exchange Peg</span>
                            <Link href="/settings" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition">
                                Edit in Settings
                            </Link>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-gray-400">Current Base Peg</p>
                                <p className="text-lg font-black text-gray-900 font-mono mt-0.5">
                                    $1.00 USD = ₦{exchangeRate.toLocaleString()} NGN
                                </p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center font-bold text-sm">
                                ₦/$
                            </div>
                        </div>
                    </div>

                    {/* Quick Access Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                        <Link
                            href="/quests"
                            className="p-3 rounded-xl bg-white hover:bg-indigo-50/50 border border-gray-200/80 hover:border-indigo-200 transition shadow-2xs group flex items-center gap-2.5"
                        >
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                                <Zap size={15} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 truncate">Quests & Rewards</p>
                                <p className="text-[10px] text-gray-400">Gamification</p>
                            </div>
                        </Link>

                        <Link
                            href="/pricing-rules"
                            className="p-3 rounded-xl bg-white hover:bg-emerald-50/50 border border-gray-200/80 hover:border-emerald-200 transition shadow-2xs group flex items-center gap-2.5"
                        >
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                                <DollarSign size={15} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 truncate">Pricing Rules</p>
                                <p className="text-[10px] text-gray-400">Margins & Overrides</p>
                            </div>
                        </Link>

                        <Link
                            href="/free-numbers"
                            className="p-3 rounded-xl bg-white hover:bg-purple-50/50 border border-gray-200/80 hover:border-purple-200 transition shadow-2xs group flex items-center gap-2.5"
                        >
                            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                                <Smartphone size={15} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 truncate">Free Pool</p>
                                <p className="text-[10px] text-gray-400">Numbers rotation</p>
                            </div>
                        </Link>

                        <Link
                            href="/settings"
                            className="p-3 rounded-xl bg-white hover:bg-gray-100 border border-gray-200/80 transition shadow-2xs group flex items-center gap-2.5"
                        >
                            <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                                <SettingsIcon size={15} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 truncate">System Settings</p>
                                <p className="text-[10px] text-gray-400">Config & API keys</p>
                            </div>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
