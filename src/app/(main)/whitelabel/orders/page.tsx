"use client";

import React, { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import {
    RefreshCw,
    RotateCcw,
    CheckCircle2,
    AlertTriangle,
    Store,
    Activity,
    Receipt,
    Search,
    ShieldAlert,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

type OrdersTab = "live" | "transactions" | "provisioning";

export default function WhiteLabelOrdersPage() {
    const [tab, setTab] = useState<OrdersTab>("live");
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Live SMS Orders state
    const [liveOrders, setLiveOrders] = useState<any[]>([]);
    const [stuckOnly, setStuckOnly] = useState(false);
    const [liveSearch, setLiveSearch] = useState("");
    const [liveStatus, setLiveStatus] = useState("");
    const [livePage, setLivePage] = useState(1);
    const [liveTotalPages, setLiveTotalPages] = useState(1);
    const [liveTotal, setLiveTotal] = useState(0);
    const [overrideTarget, setOverrideTarget] = useState<any>(null);
    const [overrideStatusVal, setOverrideStatusVal] = useState("completed");
    const [overrideNote, setOverrideNote] = useState("");
    const [overrideRefund, setOverrideRefund] = useState(false);

    // Transactions ledger state
    const [transactions, setTransactions] = useState<any[]>([]);
    const [txSearch, setTxSearch] = useState("");
    const [txType, setTxType] = useState("");
    const [txPage, setTxPage] = useState(1);
    const [txTotalPages, setTxTotalPages] = useState(1);
    const [txTotal, setTxTotal] = useState(0);
    const [voidTarget, setVoidTarget] = useState<any>(null);
    const [voidReason, setVoidReason] = useState("");

    // Local WhiteLabel site purchase orders
    const [siteOrders, setSiteOrders] = useState<any[]>([]);

    const formatNaira = (val: number) =>
        `₦${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

    const fetchLiveOrders = useCallback(async () => {
        setLoading(true);
        try {
            if (stuckOnly) {
                const res = await api.get("/api/admin/whitelabel/live-orders/stuck");
                const payload = res.data || res;
                const list = payload.orders || payload.stuckOrders || [];
                setLiveOrders(list);
                setLiveTotalPages(1);
                setLiveTotal(list.length);
            } else {
                const params = new URLSearchParams({ page: String(livePage), limit: "30" });
                if (liveStatus) params.set("status", liveStatus);
                if (liveSearch.trim()) params.set("search", liveSearch.trim());
                const res = await api.get(`/api/admin/whitelabel/live-orders?${params.toString()}`);
                const payload = res.data || res;
                const list = payload.orders || [];
                setLiveOrders(list);
                setLiveTotalPages(payload.pages || 1);
                setLiveTotal(payload.total ?? list.length);
            }
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load live WL orders." });
        } finally {
            setLoading(false);
        }
    }, [stuckOnly, liveStatus, liveSearch, livePage]);

    const fetchTransactions = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ page: String(txPage), limit: "30" });
            if (txType) params.set("type", txType);
            if (txSearch.trim()) params.set("search", txSearch.trim());
            const res = await api.get(`/api/admin/whitelabel/transactions?${params.toString()}`);
            const payload = res.data || res;
            const list = payload.transactions || [];
            setTransactions(list);
            setTxTotalPages(payload.pages || 1);
            setTxTotal(payload.total ?? list.length);
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load WL transactions." });
        } finally {
            setLoading(false);
        }
    }, [txType, txSearch, txPage]);

    const fetchSiteOrders = useCallback(async () => {
        setLoading(true);
        try {
            const data = await api.get("/api/admin/whitelabel/orders");
            setSiteOrders(data.orders || []);
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load provisioning orders." });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (tab === "live") fetchLiveOrders();
        else if (tab === "transactions") fetchTransactions();
        else fetchSiteOrders();
    }, [tab, fetchLiveOrders, fetchTransactions, fetchSiteOrders]);

    const handleResyncLiveOrder = async (orderId: string) => {
        setBusyId(orderId);
        setBanner(null);
        try {
            const res = await api.post(`/api/admin/whitelabel/live-orders/${orderId}/resync`, {});
            setBanner({
                type: "success",
                text: res?.message || `Order resynced (status: ${res?.data?.status || "updated"}).`,
            });
            fetchLiveOrders();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to resync order." });
        } finally {
            setBusyId(null);
        }
    };

    const handleOverrideLiveOrder = async () => {
        if (!overrideTarget) return;
        setBusyId(overrideTarget._id);
        setBanner(null);
        try {
            const res = await api.put(`/api/admin/whitelabel/live-orders/${overrideTarget._id}/override-status`, {
                status: overrideStatusVal,
                adminNote: overrideNote.trim() || undefined,
                refundToWallet: overrideRefund,
            });
            setBanner({ type: "success", text: res?.message || "Order status overridden." });
            setOverrideTarget(null);
            setOverrideNote("");
            setOverrideRefund(false);
            fetchLiveOrders();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to override order." });
        } finally {
            setBusyId(null);
        }
    };

    const handleVoidTx = async () => {
        if (!voidTarget || !voidReason.trim()) return;
        setBusyId(voidTarget._id);
        setBanner(null);
        try {
            const res = await api.post(`/api/admin/whitelabel/transactions/${voidTarget._id}/void`, {
                reason: voidReason.trim(),
            });
            setBanner({ type: "success", text: res?.message || "Transaction voided and balance reversed." });
            setVoidTarget(null);
            setVoidReason("");
            fetchTransactions();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to void transaction." });
        } finally {
            setBusyId(null);
        }
    };

    const handleSyncProvisioningOrder = async (orderId: string) => {
        setBusyId(orderId);
        setBanner(null);
        try {
            await api.post(`/api/admin/whitelabel/orders/${orderId}/sync`, {});
            setBanner({ type: "success", text: "Order sync completed." });
            fetchSiteOrders();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Sync failed." });
        } finally {
            setBusyId(null);
        }
    };

    const handleForceRefundProvisioningOrder = async (orderId: string) => {
        setBusyId(orderId);
        setBanner(null);
        try {
            await api.post(`/api/admin/whitelabel/orders/${orderId}/force-refund`, {});
            setBanner({ type: "success", text: "Provisioning order force-refunded to tenant wallet." });
            fetchSiteOrders();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Refund failed." });
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                        White-Label Orders & Ledger
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Inspect live SMS orders across all partner sites, rescue stuck orders, void erroneous ledger entries, and manage site provisioning orders.
                    </p>
                </div>
                <button
                    onClick={() => {
                        if (tab === "live") fetchLiveOrders();
                        else if (tab === "transactions") fetchTransactions();
                        else fetchSiteOrders();
                    }}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium self-start"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {banner && (
                <div
                    className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm ${
                        banner.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        {banner.type === "success" ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                        )}
                        <span>{banner.text}</span>
                    </div>
                    <button onClick={() => setBanner(null)} className="text-xs font-semibold opacity-70">
                        Dismiss
                    </button>
                </div>
            )}

            {/* Tabs */}
            <div className="bg-white rounded-2xl p-1.5 flex items-center gap-1 overflow-x-auto">
                {[
                    { id: "live", label: "Live SMS Orders", icon: Activity },
                    { id: "transactions", label: "Global Transactions", icon: Receipt },
                    { id: "provisioning", label: "Site Purchase Orders", icon: Store },
                ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                        <button
                            key={item.id}
                            onClick={() => setTab(item.id as OrdersTab)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                                active
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            {item.label}
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: LIVE ORDERS */}
            {tab === "live" && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search phone number, service, reference..."
                                value={liveSearch}
                                disabled={stuckOnly}
                                onChange={(e) => { setLiveSearch(e.target.value); setLivePage(1); }}
                                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-xl text-sm outline-none disabled:opacity-50"
                            />
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <select
                                value={liveStatus}
                                disabled={stuckOnly}
                                onChange={(e) => { setLiveStatus(e.target.value); setLivePage(1); }}
                                className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-xs font-medium outline-none disabled:opacity-50"
                            >
                                <option value="">All Statuses</option>
                                <option value="pending">Pending</option>
                                <option value="active">Active</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                                <option value="refunded">Refunded</option>
                                <option value="expired">Expired</option>
                            </select>
                            <button
                                onClick={() => setStuckOnly((v) => !v)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                                    stuckOnly
                                        ? "bg-amber-600 text-white"
                                        : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                                }`}
                            >
                                <ShieldAlert className="h-3.5 w-3.5" />
                                {stuckOnly ? "Showing Stuck Orders Only" : "Show Stuck Orders"}
                            </button>
                        </div>
                    </div>

                    {overrideTarget && (
                        <div className="bg-white rounded-2xl p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-gray-900">
                                    Override Order {overrideTarget.phoneNumber || overrideTarget._id}
                                </p>
                                <button
                                    onClick={() => setOverrideTarget(null)}
                                    className="text-xs font-semibold text-gray-500"
                                >
                                    Cancel
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <select
                                    value={overrideStatusVal}
                                    onChange={(e) => setOverrideStatusVal(e.target.value)}
                                    className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                >
                                    {["pending", "active", "completed", "cancelled", "failed", "refunded", "expired"].map(
                                        (s) => (
                                            <option key={s} value={s}>
                                                {s}
                                            </option>
                                        )
                                    )}
                                </select>
                                <input
                                    type="text"
                                    placeholder="Admin audit note"
                                    value={overrideNote}
                                    onChange={(e) => setOverrideNote(e.target.value)}
                                    className="sm:col-span-2 px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                            </div>
                            <div className="flex items-center justify-between flex-wrap gap-3">
                                <label className="flex items-center gap-2 text-xs text-gray-700">
                                    <input
                                        type="checkbox"
                                        checked={overrideRefund}
                                        onChange={(e) => setOverrideRefund(e.target.checked)}
                                    />
                                    Refund amount back to end-user wallet
                                </label>
                                <button
                                    disabled={busyId !== null}
                                    onClick={handleOverrideLiveOrder}
                                    className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold"
                                >
                                    Apply Status Override
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="bg-white rounded-2xl overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-50/80 text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-5 py-3.5 font-semibold">Phone / Service</th>
                                        <th className="px-5 py-3.5 font-semibold">Tenant / User</th>
                                        <th className="px-5 py-3.5 font-semibold">Price</th>
                                        <th className="px-5 py-3.5 font-semibold">Status</th>
                                        <th className="px-5 py-3.5 font-semibold">Created</th>
                                        <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                                                Loading live WL orders...
                                            </td>
                                        </tr>
                                    ) : liveOrders.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                                                No live SMS orders found.
                                            </td>
                                        </tr>
                                    ) : (
                                        liveOrders.map((o: any) => (
                                            <tr key={o._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3.5">
                                                    <p className="font-mono font-semibold text-gray-900 text-xs">
                                                        {o.phoneNumber || o.lowkeysmsOrderId || o._id}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {o.serviceName || o.service || "SMS"} ({o.type || "sms"})
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <p className="text-xs font-medium text-gray-800">
                                                        {o.siteId?.siteName || o.siteId?.domain || "—"}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {o.userId?.email || "—"}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3.5 font-mono text-xs text-gray-900">
                                                    {formatNaira(o.userPrice ?? o.amount ?? 0)}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-800 text-xs font-semibold">
                                                        {o.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-xs text-gray-500">
                                                    {o.createdAt ? new Date(o.createdAt).toLocaleString() : "—"}
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            disabled={busyId === o._id}
                                                            onClick={() => handleResyncLiveOrder(o._id)}
                                                            className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold"
                                                        >
                                                            Resync
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setOverrideTarget(o);
                                                                setOverrideStatusVal(o.status || "completed");
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold"
                                                        >
                                                            Override
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {!stuckOnly && liveTotalPages > 1 && (
                            <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 text-xs text-gray-600">
                                <span>Page {livePage} of {liveTotalPages} ({liveTotal} orders)</span>
                                <div className="flex items-center gap-2">
                                    <button
                                        disabled={livePage <= 1}
                                        onClick={() => setLivePage((p) => Math.max(1, p - 1))}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" /> Prev
                                    </button>
                                    <button
                                        disabled={livePage >= liveTotalPages}
                                        onClick={() => setLivePage((p) => Math.min(liveTotalPages, p + 1))}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40"
                                    >
                                        Next <ChevronRight className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 2: TRANSACTIONS */}
            {tab === "transactions" && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search reference, description..."
                                value={txSearch}
                                onChange={(e) => { setTxSearch(e.target.value); setTxPage(1); }}
                                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                            />
                        </div>
                        <select
                            value={txType}
                            onChange={(e) => { setTxType(e.target.value); setTxPage(1); }}
                            className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-xs font-medium outline-none"
                        >
                            <option value="">All Types</option>
                            <option value="deposit">Deposit</option>
                            <option value="order_charge">Order Charge</option>
                            <option value="order_refund">Order Refund</option>
                            <option value="admin_override">Admin Override</option>
                            <option value="void_reversal">Void Reversal</option>
                        </select>
                    </div>

                    {voidTarget && (
                        <div className="bg-red-50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-red-900">
                                    Void Transaction {voidTarget.reference} ({formatNaira(voidTarget.amount)})
                                </p>
                                <input
                                    type="text"
                                    placeholder="Required reason for void reversal..."
                                    value={voidReason}
                                    onChange={(e) => setVoidReason(e.target.value)}
                                    className="w-full mt-2 px-3 py-2 bg-white rounded-lg text-xs outline-none"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    disabled={busyId !== null || !voidReason.trim()}
                                    onClick={handleVoidTx}
                                    className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold disabled:opacity-40"
                                >
                                    Confirm Void
                                </button>
                                <button
                                    onClick={() => {
                                        setVoidTarget(null);
                                        setVoidReason("");
                                    }}
                                    className="px-3 py-2 rounded-xl bg-white text-xs font-semibold text-gray-700"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="bg-white rounded-2xl overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-50/80 text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-5 py-3.5 font-semibold">Reference / Description</th>
                                        <th className="px-5 py-3.5 font-semibold">Site / User</th>
                                        <th className="px-5 py-3.5 font-semibold">Type</th>
                                        <th className="px-5 py-3.5 font-semibold">Amount</th>
                                        <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-10 text-center text-gray-400">
                                                Loading global ledger...
                                            </td>
                                        </tr>
                                    ) : transactions.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-10 text-center text-gray-400">
                                                No transactions found.
                                            </td>
                                        </tr>
                                    ) : (
                                        transactions.map((tx: any) => (
                                            <tr key={tx._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3">
                                                    <p className="font-mono text-xs text-gray-900">{tx.reference}</p>
                                                    <p className="text-xs text-gray-500">{tx.description}</p>
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-600">
                                                    {tx.siteId?.domain || tx.siteId?.siteName || "—"} •{" "}
                                                    {tx.userId?.email || "Site Wallet"}
                                                </td>
                                                <td className="px-5 py-3 text-xs font-medium text-gray-700">
                                                    {tx.type}
                                                </td>
                                                <td className="px-5 py-3 font-mono text-xs font-semibold text-gray-900">
                                                    {formatNaira(tx.amount)}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    {tx.type !== "void_reversal" && !tx.isVoided ? (
                                                        <button
                                                            onClick={() => setVoidTarget(tx)}
                                                            className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                                                        >
                                                            Void
                                                        </button>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">Voided</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {txTotalPages > 1 && (
                            <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 text-xs text-gray-600">
                                <span>Page {txPage} of {txTotalPages} ({txTotal} entries)</span>
                                <div className="flex items-center gap-2">
                                    <button
                                        disabled={txPage <= 1}
                                        onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" /> Prev
                                    </button>
                                    <button
                                        disabled={txPage >= txTotalPages}
                                        onClick={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40"
                                    >
                                        Next <ChevronRight className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 3: SITE PURCHASE / PROVISIONING ORDERS */}
            {tab === "provisioning" && (
                <div className="bg-white rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50/80 text-xs uppercase text-gray-500">
                                <tr>
                                    <th className="px-5 py-3.5 font-semibold">Order ID</th>
                                    <th className="px-5 py-3.5 font-semibold">Tenant / Owner</th>
                                    <th className="px-5 py-3.5 font-semibold">Number / Service</th>
                                    <th className="px-5 py-3.5 font-semibold">Status</th>
                                    <th className="px-5 py-3.5 font-semibold">Created</th>
                                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                                            Loading orders...
                                        </td>
                                    </tr>
                                ) : siteOrders.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                                            No site provisioning orders found.
                                        </td>
                                    </tr>
                                ) : (
                                    siteOrders.map((order: any) => (
                                        <tr key={order._id} className="hover:bg-gray-50/50">
                                            <td className="px-5 py-3.5 font-mono text-xs text-gray-600">
                                                {order._id}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <p className="font-medium text-gray-900">
                                                    {order.whiteLabelSiteId?.name ||
                                                        order.whiteLabelSiteId?.domain ||
                                                        "Tenant"}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {order.ownerId?.email || "—"}
                                                </p>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <p className="font-mono font-medium text-gray-900">
                                                    {order.number || order.phoneNumber || "—"}
                                                </p>
                                                <p className="text-xs text-gray-500">{order.service || "SMS"}</p>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                        order.status === "completed" || order.status === "active"
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : order.status === "refunded" || order.status === "cancelled"
                                                              ? "bg-red-50 text-red-700"
                                                              : "bg-amber-50 text-amber-700"
                                                    }`}
                                                >
                                                    {order.status}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-xs text-gray-500">
                                                {order.createdAt
                                                    ? new Date(order.createdAt).toLocaleString()
                                                    : "—"}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        disabled={busyId === order._id}
                                                        onClick={() => handleSyncProvisioningOrder(order._id)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
                                                    >
                                                        <RefreshCw className="h-3 w-3" /> Sync
                                                    </button>
                                                    {order.status !== "refunded" && (
                                                        <button
                                                            disabled={busyId === order._id}
                                                            onClick={() =>
                                                                handleForceRefundProvisioningOrder(order._id)
                                                            }
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                                                        >
                                                            <RotateCcw className="h-3 w-3" /> Force Refund
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
