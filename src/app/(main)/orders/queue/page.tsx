"use client";

import { useEffect, useState, useCallback } from "react";
import { Search, AlertCircle, Phone, Clock, RefreshCw, Wifi, Shield } from "lucide-react";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

type Tab = "numbers" | "proxies";

export default function PendingOrdersPage() {
    const [tab, setTab] = useState<Tab>("numbers");

    // ── Number orders ───────────────────────────────────────────────────────
    const [orders, setOrders] = useState<any[]>([]);
    const [ordersLoading, setOrdersLoading] = useState(true);
    const [ordersPage, setOrdersPage] = useState(1);
    const [ordersTotalPages, setOrdersTotalPages] = useState(1);
    const [cancellingOrder, setCancellingOrder] = useState<string | null>(null);

    // ── Proxy pending orders ─────────────────────────────────────────────────
    const [proxyOrders, setProxyOrders] = useState<any[]>([]);
    const [proxyLoading, setProxyLoading] = useState(true);
    const [proxyPage, setProxyPage] = useState(1);
    const [proxyTotalPages, setProxyTotalPages] = useState(1);
    const [cancellingProxy, setCancellingProxy] = useState<string | null>(null);

    // ── Fetch numbers queue ──────────────────────────────────────────────────
    const fetchOrders = useCallback(async () => {
        setOrdersLoading(true);
        try {
            const res = await api.get(`/api/admin/orders/pending?page=${ordersPage}&limit=10`);
            setOrders(res.orders || []);
            setOrdersTotalPages(res.totalPages || 1);
        } catch (error) {
            console.error("Failed to fetch pending orders:", error);
        } finally {
            setOrdersLoading(false);
        }
    }, [ordersPage]);

    // ── Fetch proxy pending queue ────────────────────────────────────────────
    const fetchProxyOrders = useCallback(async () => {
        setProxyLoading(true);
        try {
            const res = await api.get(`/api/admin/proxy/orders/pending?page=${proxyPage}&limit=10`);
            setProxyOrders(res.orders || []);
            setProxyTotalPages(res.totalPages || 1);
        } catch (error) {
            console.error("Failed to fetch pending proxy orders:", error);
        } finally {
            setProxyLoading(false);
        }
    }, [proxyPage]);

    useEffect(() => {
        fetchOrders();
        const interval = setInterval(fetchOrders, 30000);
        return () => clearInterval(interval);
    }, [fetchOrders]);

    useEffect(() => {
        fetchProxyOrders();
        const interval = setInterval(fetchProxyOrders, 30000);
        return () => clearInterval(interval);
    }, [fetchProxyOrders]);

    // ── Cancel number order ──────────────────────────────────────────────────
    const handleForceCancel = async (orderId: string) => {
        if (!window.confirm("Force cancel this order? The user will be instantly refunded.")) return;
        setCancellingOrder(orderId);
        try {
            await api.post(`/api/admin/orders/pending/${orderId}/cancel`, {});
            fetchOrders();
        } catch (error: any) {
            alert(error.message || "Failed to cancel order");
        } finally {
            setCancellingOrder(null);
        }
    };

    // ── Cancel proxy order ───────────────────────────────────────────────────
    const handleCancelProxy = async (orderId: string) => {
        if (!window.confirm("Cancel this pending proxy order? The user will be refunded if charged.")) return;
        setCancellingProxy(orderId);
        try {
            await api.post(`/api/admin/proxy/orders/pending/${orderId}/cancel`, {});
            fetchProxyOrders();
        } catch (error: any) {
            alert(error.message || "Failed to cancel proxy order");
        } finally {
            setCancellingProxy(null);
        }
    };

    const tabBtn = (t: Tab, label: string, count?: number) => (
        <button
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
                tab === t
                    ? "border-blue-600 text-blue-600 bg-white"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
        >
            {label}
            {count !== undefined && count > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center h-5 w-5 rounded-full bg-red-100 text-red-600 text-[10px] font-bold">
                    {count}
                </span>
            )}
        </button>
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Orders Queue</h1>
                    <p className="text-sm text-gray-500 mt-1">Manage pending number purchases and proxy orders.</p>
                </div>
                <button
                    onClick={() => { fetchOrders(); fetchProxyOrders(); }}
                    className="inline-flex items-center rounded-md bg-white border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm"
                >
                    <RefreshCw className="mr-2 h-4 w-4" /> Refresh Queue
                </button>
            </div>

            {/* Tab switcher */}
            <div className="border-b border-gray-200 flex gap-1">
                {tabBtn("numbers", "📱 Number Orders", orders.length)}
                {tabBtn("proxies", "🛡️ Proxy Orders", proxyOrders.length)}
            </div>

            {/* ── NUMBER ORDERS TAB ── */}
            {tab === "numbers" && (
                <div className="rounded-2xl bg-white shadow-sm p-1 border border-gray-100">
                    <div className="flex items-center justify-between p-4">
                        <div className="flex w-full max-w-sm items-center space-x-2 rounded-md bg-gray-50 px-3 py-2 border border-gray-200">
                            <Search className="h-4 w-4 text-gray-400" />
                            <input type="text" placeholder="Search email or order ID..."
                                className="w-full bg-transparent text-sm outline-none placeholder:text-gray-400" />
                        </div>
                    </div>

                    <div className="relative overflow-x-auto">
                        {ordersLoading && orders.length === 0 ? (
                            <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                                <RefreshCw className="h-8 w-8 animate-spin text-blue-500 mb-4" />
                                <p>Loading queue...</p>
                            </div>
                        ) : orders.length === 0 ? (
                            <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                                <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center mb-4">
                                    <AlertCircle className="h-6 w-6 text-green-500" />
                                </div>
                                <p className="font-medium text-gray-900">Number queue is clear</p>
                                <p className="text-sm">All orders processed successfully.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm text-gray-500">
                                <thead className="bg-gray-50/80 text-xs uppercase text-gray-700 border-y border-gray-100">
                                    <tr>
                                        <th className="px-6 py-4 font-semibold text-gray-900">Order Info</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900">User</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900">Charged</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900">Status</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {orders.map((order) => (
                                        <tr key={order._id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <div className="flex items-center font-medium text-gray-900">
                                                        <Phone className="h-4 w-4 mr-2 text-gray-400" />
                                                        {order.service} ({order.country})
                                                    </div>
                                                    <span className="text-xs text-gray-400 mt-1 font-mono">{order._id?.slice(-8).toUpperCase()}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-gray-900">{order.user?.name || 'Unknown'}</p>
                                                <p className="text-xs text-gray-500">{order.user?.email}</p>
                                            </td>
                                            <td className="px-6 py-4 font-medium text-gray-900">
                                                {formatCurrency(order.chargedAmount, order.userCurrency)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col gap-1 items-start">
                                                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                                                        order.status === 'processing'
                                                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                            : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
                                                    }`}>
                                                        {order.status === 'processing' && <RefreshCw className="mr-1.5 h-3 w-3 animate-spin" />}
                                                        {order.status === 'pending' && <Clock className="mr-1.5 h-3 w-3" />}
                                                        {order.status?.toUpperCase()}
                                                    </span>
                                                    <span className="text-[10px] text-gray-500 font-medium tracking-wide uppercase">
                                                        Attempt {order.attempts || 0}/5
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => handleForceCancel(order._id)}
                                                    disabled={cancellingOrder === order._id || order.status === 'cancelled'}
                                                    className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 transition-colors disabled:opacity-50"
                                                >
                                                    {cancellingOrder === order._id
                                                        ? <><RefreshCw className="mr-1.5 h-3 w-3 animate-spin" /> Cancelling...</>
                                                        : 'Force Cancel & Refund'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Pagination */}
                    <div className="flex items-center justify-between p-4 border-t border-gray-100">
                        <div className="text-sm text-gray-500">
                            Page <span className="font-medium text-gray-900">{ordersPage}</span> of{" "}
                            <span className="font-medium text-gray-900">{ordersTotalPages || 1}</span>
                        </div>
                        <div className="flex space-x-2">
                            <button onClick={() => setOrdersPage(p => Math.max(1, p - 1))} disabled={ordersPage === 1}
                                className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50">
                                Previous
                            </button>
                            <button onClick={() => setOrdersPage(p => Math.min(ordersTotalPages, p + 1))} disabled={ordersPage >= ordersTotalPages}
                                className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50">
                                Next
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── PROXY ORDERS TAB ── */}
            {tab === "proxies" && (
                <div className="rounded-2xl bg-white shadow-sm p-1 border border-gray-100">
                    <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                        <Wifi className="h-4 w-4 text-blue-500" />
                        <p className="text-sm text-gray-600">
                            These are proxy orders waiting to be fulfilled. Low provider balance triggered their creation.
                            Cancel &amp; refund any you cannot fulfill.
                        </p>
                    </div>

                    <div className="relative overflow-x-auto">
                        {proxyLoading && proxyOrders.length === 0 ? (
                            <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                                <RefreshCw className="h-8 w-8 animate-spin text-blue-500 mb-4" />
                                <p>Loading proxy queue...</p>
                            </div>
                        ) : proxyOrders.length === 0 ? (
                            <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                                <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center mb-4">
                                    <Shield className="h-6 w-6 text-green-500" />
                                </div>
                                <p className="font-medium text-gray-900">Proxy queue is clear</p>
                                <p className="text-sm">No pending proxy orders at the moment.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm text-gray-500">
                                <thead className="bg-gray-50/80 text-xs uppercase text-gray-700 border-y border-gray-100">
                                    <tr>
                                        <th className="px-6 py-4 font-semibold text-gray-900">Order Info</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900">User</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900">Cost</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900">Queued At</th>
                                        <th className="px-6 py-4 font-semibold text-gray-900 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {proxyOrders.map((order) => (
                                        <tr key={order._id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <div className="flex items-center font-medium text-gray-900">
                                                        <Wifi className="h-4 w-4 mr-2 text-blue-400" />
                                                        {order.proxyType || 'Residential'} — {order.countryCode?.toUpperCase()}
                                                    </div>
                                                    <span className="text-xs text-gray-400 mt-1 font-mono">{order._id?.slice(-8).toUpperCase()}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-gray-900">{order.user?.name || 'Unknown'}</p>
                                                <p className="text-xs text-gray-500">{order.user?.email}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-medium text-gray-900">
                                                    {order.currency} {order.userCost?.toFixed(2)}
                                                </span>
                                                {!order.balanceDeducted && (
                                                    <p className="text-xs text-green-600 mt-0.5">Not yet charged</p>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-gray-600">
                                                {order.createdAt
                                                    ? new Date(order.createdAt).toLocaleString()
                                                    : '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => handleCancelProxy(order._id)}
                                                    disabled={cancellingProxy === order._id}
                                                    className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 transition-colors disabled:opacity-50"
                                                >
                                                    {cancellingProxy === order._id
                                                        ? <><RefreshCw className="mr-1.5 h-3 w-3 animate-spin" /> Cancelling...</>
                                                        : 'Cancel & Refund'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Proxy pagination */}
                    <div className="flex items-center justify-between p-4 border-t border-gray-100">
                        <div className="text-sm text-gray-500">
                            Page <span className="font-medium text-gray-900">{proxyPage}</span> of{" "}
                            <span className="font-medium text-gray-900">{proxyTotalPages || 1}</span>
                        </div>
                        <div className="flex space-x-2">
                            <button onClick={() => setProxyPage(p => Math.max(1, p - 1))} disabled={proxyPage === 1}
                                className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50">
                                Previous
                            </button>
                            <button onClick={() => setProxyPage(p => Math.min(proxyTotalPages, p + 1))} disabled={proxyPage >= proxyTotalPages}
                                className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50">
                                Next
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
