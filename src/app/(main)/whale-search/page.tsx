"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
    Search, Loader2, Wallet, Phone, Mail, Globe, TrendingUp,
    TrendingDown, Clock, CheckCircle2, XCircle, AlertCircle,
    Skull, RefreshCw, DollarSign, CreditCard, Shield
} from "lucide-react";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

// ── Helpers ────────────────────────────────────────────────────────────
const statusColor: Record<string, string> = {
    completed: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
    pending: "bg-yellow-100 text-yellow-700",
    refunded: "bg-blue-100 text-blue-700",
    cancelled: "bg-gray-100 text-gray-600",
};

const statusIcon: Record<string, React.ReactNode> = {
    completed: <CheckCircle2 className="h-3.5 w-3.5" />,
    failed: <XCircle className="h-3.5 w-3.5" />,
    pending: <Clock className="h-3.5 w-3.5" />,
    refunded: <AlertCircle className="h-3.5 w-3.5" />,
    cancelled: <XCircle className="h-3.5 w-3.5" />,
};

function StatTile({ label, value, sub, icon: Icon, color }: {
    label: string; value: string; sub?: string;
    icon: React.ElementType; color: string;
}) {
    return (
        <div className={`rounded-xl p-4 border ${color} flex items-start gap-3`}>
            <div className="mt-0.5 rounded-full p-2 bg-white/60">
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <p className="text-xs font-medium opacity-70 uppercase tracking-wide">{label}</p>
                <p className="text-lg font-bold leading-tight">{value}</p>
                {sub && <p className="text-xs opacity-60">{sub}</p>}
            </div>
        </div>
    );
}

// ── Main Page ───────────────────────────────────────────────────────────
function WhaleSearchContent() {
    const searchParams = useSearchParams();
    const [query, setQuery] = useState(searchParams.get("q") || searchParams.get("search") || "");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState("transactions");

    // Balance management
    const [balAmount, setBalAmount] = useState("");
    const [balReason, setBalReason] = useState("");
    const [balLoading, setBalLoading] = useState(false);

    // Currency switch
    const [curLoading, setCurLoading] = useState(false);

    const executeSearch = useCallback(async (searchVal: string) => {
        if (!searchVal.trim()) return;
        setLoading(true);
        setError(null);
        setResult(null);
        try {
            const data = await api.get(`/api/admin/whale/search?q=${encodeURIComponent(searchVal.trim())}`);
            setResult(data);
        } catch (err: any) {
            setError(err.message || "No user found.");
        } finally {
            setLoading(false);
        }
    }, []);

    // Auto-search when query param is present
    useEffect(() => {
        const q = searchParams.get("q") || searchParams.get("search");
        if (q && q.trim()) {
            setQuery(q);
            executeSearch(q);
        }
    }, [searchParams, executeSearch]);

    const handleSearch = async (e?: React.FormEvent) => {
        e?.preventDefault();
        executeSearch(query);
    };

    const handleBalance = async (type: "add" | "deduct") => {
        if (!balAmount || isNaN(Number(balAmount))) return alert("Enter a valid amount.");
        if (!confirm(`${type.toUpperCase()} ${result.user.currencySymbol}${balAmount}?`)) return;
        setBalLoading(true);
        try {
            await api.put(`/api/admin/users/${result.user.id}/balance`, {
                amount: Number(balAmount),
                type,
                reason: balReason || "Admin adjustment via Whale Search"
            });
            await handleSearch();
            setBalAmount("");
            setBalReason("");
        } catch (err: any) {
            alert("Failed: " + err.message);
        } finally {
            setBalLoading(false);
        }
    };

    const handleCurrencyChange = async (newCurrency: string) => {
        if (newCurrency === result.user.currency) return;
        if (!confirm(`Change this user's currency to ${newCurrency}? This affects how their wallet balance is read.`)) return;
        setCurLoading(true);
        try {
            await api.patch(`/api/admin/whale/${result.user.id}/currency`, { currency: newCurrency });
            await handleSearch();
        } catch (err: any) {
            alert("Failed: " + err.message);
        } finally {
            setCurLoading(false);
        }
    };

    const handleRentalApiStatusChange = async (newStatus: string) => {
        if (!confirm(`Change Rental API Status to ${newStatus}?`)) return;
        setCurLoading(true);
        try {
            await api.put(`/api/admin/users/${result.user.id}/rental-api-status`, { status: newStatus });
            alert('Rental API status updated');
            await handleSearch();
        } catch (err: any) {
            alert("Failed: " + err.message);
        } finally {
            setCurLoading(false);
        }
    };

    const handleForceRefund = async (id: string, type: 'numbers' | 'esims' | 'whitelabel') => {
        if (!window.confirm(`Are you sure you want to force refund this ${type === 'whitelabel' ? 'white-label order' : type === 'esims' ? 'eSIM' : 'number'}? This bypasses standard rules and returns funds immediately.`)) return;

        try {
            const endpoint = type === 'whitelabel' 
                ? `/api/admin/whitelabel/orders/${id}/force-refund`
                : `/api/admin/${type}/${id}/force-refund`;
            
            await api.post(endpoint, {});
            alert('Refund processed successfully.');
            if (query) handleSearch(new Event('submit') as any); // Refresh data
        } catch (err: any) {
            console.error(`Force refund error:`, err);
            alert(err.response?.data?.message || 'Failed to force refund');
        }
    };

    const tabs = [
        { id: "transactions", label: "Transactions", count: result?.transactions?.length },
        { id: "numbers", label: "Numbers", count: result?.purchasedNumbers?.length },
        { id: "esims", label: "eSIMs", count: result?.esims?.length },
        { id: "whitelabel", label: "White-Label", count: result?.whiteLabelOrders?.length },
        { id: "pending", label: "Pending Orders", count: result?.pendingOrders?.length },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">🐋 Whale Search</h1>
                    <p className="text-sm text-gray-500 mt-0.5">Deep lookup by email, phone, or user ID — every transaction, every service</p>
                </div>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="flex gap-3">
                <div className="flex flex-1 items-center rounded-xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm gap-3 focus-within:ring-2 focus-within:ring-blue-500">
                    <Search className="h-5 w-5 text-gray-400 flex-shrink-0" />
                    <input
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        placeholder="Search by email, phone number, or user ID..."
                        className="flex-1 text-sm bg-transparent outline-none text-gray-800 placeholder:text-gray-400"
                    />
                    {loading && <Loader2 className="h-4 w-4 text-blue-500 animate-spin flex-shrink-0" />}
                </div>
                <button
                    type="submit"
                    disabled={loading || !query.trim()}
                    className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 shadow-sm transition-colors"
                >
                    Search
                </button>
            </form>

            {/* Error */}
            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-center gap-3">
                    <XCircle className="h-5 w-5 flex-shrink-0" />
                    {error}
                </div>
            )}

            {/* Results */}
            {result && (
                <div className="space-y-5">
                    {/* ── User Profile Card ─────────────────────────── */}
                    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-6">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                            {/* Avatar + Info */}
                            <div className="flex items-center gap-4">
                                <div className="h-14 w-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xl flex-shrink-0">
                                    {result.user.name?.charAt(0) || "?"}
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900">{result.user.name}</h2>
                                    <div className="flex flex-wrap items-center gap-2 mt-1">
                                        <span className="flex items-center gap-1 text-xs text-gray-500"><Mail className="h-3 w-3" />{result.user.email}</span>
                                        {result.user.phoneNumber && (
                                            <span className="flex items-center gap-1 text-xs text-gray-500"><Phone className="h-3 w-3" />{result.user.phoneNumber}</span>
                                        )}
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${result.user.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                            {result.user.status?.toUpperCase()}
                                        </span>
                                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                                            {result.user.role?.toUpperCase()}
                                        </span>
                                        {result.user.fraudTrap?.isActive && (
                                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${result.user.fraudTrap.isFullyFlagged ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                                                <Skull className="h-3 w-3" />
                                                {result.user.fraudTrap.isFullyFlagged ? 'FLAGGED' : 'MONITORED'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Settings & Switches */}
                            <div className="flex flex-col items-end gap-2 flex-shrink-0">
                                <div className="flex items-center gap-2">
                                    <Globe className="h-4 w-4 text-gray-400" />
                                    <span className="text-xs text-gray-500 mr-1">Currency:</span>
                                    {["NGN", "USD", "USDT", "USDC", "TRX"].map(cur => (
                                        <button
                                            key={cur}
                                            onClick={() => handleCurrencyChange(cur)}
                                            disabled={curLoading}
                                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${result.user.currency === cur
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                        >
                                            {curLoading && result.user.currency !== cur ? <Loader2 className="h-3 w-3 animate-spin" /> : cur}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs text-gray-500 mr-1">Rental API:</span>
                                    <select
                                        className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={result.user.developerSettings?.rentalApiStatus || 'none'}
                                        disabled={curLoading}
                                        onChange={(e) => handleRentalApiStatusChange(e.target.value)}
                                    >
                                        <option value="none">None</option>
                                        <option value="pending">Pending</option>
                                        <option value="approved">Approved</option>
                                        <option value="rejected">Rejected</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Wallet Stats ──────────────────────────────── */}
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                        <StatTile label="Balance" value={`${result.wallet.currencySymbol}${Number(result.wallet.currentBalance).toLocaleString()}`} icon={Wallet} color="border-blue-100 bg-blue-50 text-blue-800" />
                        <StatTile label="Deposited" value={`${result.wallet.currencySymbol}${Number(result.wallet.totalDeposited).toLocaleString()}`} icon={TrendingUp} color="border-green-100 bg-green-50 text-green-800" />
                        <StatTile label="Net Spent" value={`${result.wallet.currencySymbol}${Number(result.wallet.totalSpent).toLocaleString()}`} icon={TrendingDown} color="border-orange-100 bg-orange-50 text-orange-800" />
                        <StatTile label="Gross Spent" value={`${result.wallet.currencySymbol}${Number(result.wallet.grossSpent || 0).toLocaleString()}`} icon={TrendingDown} color="border-yellow-100 bg-yellow-50 text-yellow-800" />
                        <StatTile label="Refunded" value={`${result.wallet.currencySymbol}${Number(result.wallet.totalRefunded).toLocaleString()}`} icon={RefreshCw} color="border-purple-100 bg-purple-50 text-purple-800" />
                        <StatTile label="Completed" value={String(result.wallet.successCount)} sub="transactions" icon={CheckCircle2} color="border-green-100 bg-green-50 text-green-800" />
                        <StatTile label="Failed/Pending" value={String(result.wallet.failedCount + result.wallet.pendingCount)} sub="transactions" icon={AlertCircle} color="border-red-100 bg-red-50 text-red-800" />
                    </div>

                    {/* ── Balance Management ────────────────────────── */}
                    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-5">
                        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-gray-500" />
                            Manage Funds — {result.user.currency}
                        </h3>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <div className="relative flex-1">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{result.wallet.currencySymbol}</span>
                                <input
                                    type="number"
                                    value={balAmount}
                                    onChange={e => setBalAmount(e.target.value)}
                                    placeholder="Amount"
                                    className="w-full rounded-lg border border-gray-200 pl-7 pr-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                />
                            </div>
                            <input
                                type="text"
                                value={balReason}
                                onChange={e => setBalReason(e.target.value)}
                                placeholder="Reason (optional)"
                                className="flex-1 rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500"
                            />
                            <button
                                onClick={() => handleBalance("add")}
                                disabled={balLoading || !balAmount}
                                className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                            >
                                + Add
                            </button>
                            <button
                                onClick={() => handleBalance("deduct")}
                                disabled={balLoading || !balAmount}
                                className="rounded-lg border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                            >
                                − Deduct
                            </button>
                        </div>
                    </div>

                    {/* ── Tabs ─────────────────────────────────────── */}
                    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 overflow-hidden">
                        <div className="flex overflow-x-auto border-b border-gray-100">
                            {tabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 whitespace-nowrap px-5 py-3.5 text-sm font-medium transition-colors border-b-2 ${activeTab === tab.id
                                        ? "border-blue-600 text-blue-600"
                                        : "border-transparent text-gray-500 hover:text-gray-800"}`}
                                >
                                    {tab.label}
                                    <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${activeTab === tab.id ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                                        {tab.count ?? 0}
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="overflow-x-auto">
                            {/* ── Transactions Tab ─── */}
                            {activeTab === "transactions" && (
                                <table className="w-full text-sm text-left text-gray-600">
                                    <thead className="text-xs uppercase text-gray-400 bg-gray-50/60">
                                        <tr>
                                            <th className="px-5 py-3">Type</th>
                                            <th className="px-5 py-3">Amount</th>
                                            <th className="px-5 py-3">Status</th>
                                            <th className="px-5 py-3">Description</th>
                                            <th className="px-5 py-3">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {result.transactions.length === 0 && (
                                            <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-400">No transactions found</td></tr>
                                        )}
                                        {result.transactions.map((tx: any) => (
                                            <tr key={tx._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3 font-mono text-xs text-gray-500">{tx.type}</td>
                                                <td className="px-5 py-3 font-semibold text-gray-900">
                                                    {tx.type === 'refund' ? (
                                                        <span className="text-purple-600">+{formatCurrency(Number(tx.amount), tx.currency)}</span>
                                                    ) : tx.type === 'deposit' || tx.type === 'referral_bonus' ? (
                                                        <span className="text-green-600">+{formatCurrency(Number(tx.amount), tx.currency)}</span>
                                                    ) : (
                                                        <span className="text-gray-900">-{formatCurrency(Number(tx.amount), tx.currency)}</span>
                                                    )}
                                                    <span className="ml-1 text-xs font-normal text-gray-400">{tx.currency}</span>
                                                </td>
                                                <td className="px-5 py-3">
                                                    {tx.type === 'refund' ? (
                                                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-purple-100 text-purple-700">
                                                            <AlertCircle className="h-3.5 w-3.5" />
                                                            refunded
                                                        </span>
                                                    ) : (
                                                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[tx.status] || 'bg-gray-100 text-gray-600'}`}>
                                                            {statusIcon[tx.status]}
                                                            {tx.status}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3 max-w-xs truncate text-gray-500">{tx.description || "—"}</td>
                                                <td className="px-5 py-3 text-xs text-gray-400 whitespace-nowrap">{new Date(tx.createdAt).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {/* ── Numbers Tab ─── */}
                            {activeTab === "numbers" && (
                                <table className="w-full text-sm text-left text-gray-600">
                                    <thead className="text-xs uppercase text-gray-400 bg-gray-50/60">
                                        <tr>
                                            <th className="px-5 py-3">Number</th>
                                            <th className="px-5 py-3">Service</th>
                                            <th className="px-5 py-3">Status</th>
                                            <th className="px-5 py-3">Cost</th>
                                            <th className="px-5 py-3">Purchased</th>
                                            <th className="px-5 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {result.purchasedNumbers.length === 0 && (
                                            <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">No numbers found</td></tr>
                                        )}
                                        {result.purchasedNumbers.map((num: any) => (
                                            <tr key={num._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3 font-mono font-medium text-gray-900">{num.phoneNumber || "—"}</td>
                                                <td className="px-5 py-3">
                                                    {num.country && <span className="mr-1 text-gray-400">{num.country}</span>}
                                                    {num.service || num.serviceName}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[num.status] || 'bg-gray-100 text-gray-600'}`}>
                                                        {statusIcon[num.status]}{num.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 font-semibold">
                                                    {formatCurrency(Number(num.cost || num.price || 0), num.currency)}
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-400 whitespace-nowrap">{new Date(num.purchasedAt || num.createdAt).toLocaleString()}</td>
                                                <td className="px-5 py-3 text-right">
                                                    {num.status !== 'refunded' && num.status !== 'cancelled' && (
                                                        <button 
                                                            onClick={() => handleForceRefund(num._id, 'numbers')}
                                                            className="text-xs font-medium text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-2 py-1 rounded transition-colors"
                                                        >
                                                            Force Refund
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {/* ── eSIMs Tab ─── */}
                            {activeTab === "esims" && (
                                <table className="w-full text-sm text-left text-gray-600">
                                    <thead className="text-xs uppercase text-gray-400 bg-gray-50/60">
                                        <tr>
                                            <th className="px-5 py-3">Plan</th>
                                            <th className="px-5 py-3">Region</th>
                                            <th className="px-5 py-3">Status</th>
                                            <th className="px-5 py-3">Cost</th>
                                            <th className="px-5 py-3">Expires</th>
                                            <th className="px-5 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {result.esims.length === 0 && (
                                            <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">No eSIMs found</td></tr>
                                        )}
                                        {result.esims.map((esim: any) => (
                                            <tr key={esim._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3 font-medium text-gray-900">{esim.planName}</td>
                                                <td className="px-5 py-3 text-gray-500">{esim.region}</td>
                                                <td className="px-5 py-3">
                                                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[esim.status] || 'bg-gray-100 text-gray-600'}`}>
                                                        {statusIcon[esim.status]}{esim.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 font-semibold">
                                                    {formatCurrency(Number(esim.cost), esim.currency)}
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-400 whitespace-nowrap">
                                                    {esim.expiresAt ? new Date(esim.expiresAt).toLocaleDateString() : "—"}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    {esim.status !== 'refunded' && esim.status !== 'cancelled' && (
                                                        <button 
                                                            onClick={() => handleForceRefund(esim._id, 'esims')}
                                                            className="text-xs font-medium text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-2 py-1 rounded transition-colors"
                                                        >
                                                            Force Refund
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {/* ── White-Label Tab ─── */}
                            {activeTab === "whitelabel" && (
                                <table className="w-full text-sm text-left text-gray-600">
                                    <thead className="text-xs uppercase text-gray-400 bg-gray-50/60">
                                        <tr>
                                            <th className="px-5 py-3">Domain</th>
                                            <th className="px-5 py-3">Tier</th>
                                            <th className="px-5 py-3">Status</th>
                                            <th className="px-5 py-3">Amount</th>
                                            <th className="px-5 py-3">Created</th>
                                            <th className="px-5 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {result.whiteLabelOrders.length === 0 && (
                                            <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">No white-label orders found</td></tr>
                                        )}
                                        {result.whiteLabelOrders.map((order: any) => (
                                            <tr key={order._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3 font-mono text-xs text-blue-600">{order.domain || "—"}</td>
                                                <td className="px-5 py-3 capitalize">{order.tier || "—"}</td>
                                                <td className="px-5 py-3">
                                                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[order.status] || 'bg-gray-100 text-gray-600'}`}>
                                                        {statusIcon[order.status]}{order.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 font-semibold">
                                                    {formatCurrency(Number(order.amount || order.totalAmount || 0), order.currency)}
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-400 whitespace-nowrap">{new Date(order.createdAt).toLocaleString()}</td>
                                                <td className="px-5 py-3 text-right">
                                                    {order.status !== 'refunded' && order.status !== 'cancelled' && (
                                                        <button 
                                                            onClick={() => handleForceRefund(order._id, 'whitelabel')}
                                                            className="text-xs font-medium text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-2 py-1 rounded transition-colors"
                                                        >
                                                            Force Refund
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {/* ── Pending Orders Tab ─── */}
                            {activeTab === "pending" && (
                                <table className="w-full text-sm text-left text-gray-600">
                                    <thead className="text-xs uppercase text-gray-400 bg-gray-50/60">
                                        <tr>
                                            <th className="px-5 py-3">Service</th>
                                            <th className="px-5 py-3">Status</th>
                                            <th className="px-5 py-3">Amount</th>
                                            <th className="px-5 py-3">Attempts</th>
                                            <th className="px-5 py-3">Created</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {result.pendingOrders.length === 0 && (
                                            <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-400">No pending orders found</td></tr>
                                        )}
                                        {result.pendingOrders.map((order: any) => (
                                            <tr key={order._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3 text-gray-500">{order.country} · {order.service || order.serviceType}</td>
                                                <td className="px-5 py-3">
                                                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[order.status] || 'bg-gray-100 text-gray-600'}`}>
                                                        {statusIcon[order.status]}{order.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 font-semibold">
                                                    {formatCurrency(Number(order.chargedAmount || 0), order.userCurrency)}
                                                </td>
                                                <td className="px-5 py-3 text-center">{order.attempts ?? 0}</td>
                                                <td className="px-5 py-3 text-xs text-gray-400 whitespace-nowrap">{new Date(order.createdAt).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Empty state */}
            {!result && !loading && !error && (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-16 text-center text-gray-400">
                    <Search className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm font-medium">Enter an email, phone, or user ID above</p>
                    <p className="text-xs mt-1">We'll pull their complete financial profile</p>
                </div>
            )}
        </div>
    );
}

export default function WhaleSearchPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading intelligence profile...</p>
            </div>
        }>
            <WhaleSearchContent />
        </Suspense>
    );
}
