"use client";

import { useEffect, useState, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { 
    Search, Filter, Download, X, Copy, Check, 
    Smartphone, CreditCard, DollarSign, Globe, Users, 
    RefreshCw, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, 
    Eye, Info, AlertCircle, CheckCircle2, XCircle, Clock, Zap
} from "lucide-react";
import { api } from "@/lib/api";
import { formatCurrency, cn } from "@/lib/utils";
import { HeldDepositsPanel } from "@/components/HeldDepositsPanel";
import { PlatformSourceBadge } from "@/components/PlatformSourceBadge";

function TransactionsContent() {
    const searchParams = useSearchParams();
    const [transactions, setTransactions] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(50);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);

    // Filters - initialized from URL query param if present
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [typeFilter, setTypeFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [currencyFilter, setCurrencyFilter] = useState("all");
    const [sourceFilter, setSourceFilter] = useState("all");

    // Reactively sync search query when URL search param changes
    useEffect(() => {
        const query = searchParams.get("search");
        if (query !== null && query !== searchQuery) {
            setSearchQuery(query);
            setPage(1);
        }
    }, [searchParams]);

    // Auto-open transaction drawer if id parameter is provided
    useEffect(() => {
        const id = searchParams.get("id");
        if (id && transactions.length > 0) {
            const found = transactions.find(t => t._id === id);
            if (found) {
                setSelectedTx(found);
            }
        }
    }, [searchParams, transactions]);

    // UI State
    const [selectedTx, setSelectedTx] = useState<any | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    // Fetch transactions
    const fetchTransactions = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: String(limit)
            });

            if (typeFilter !== "all") params.append("type", typeFilter);
            if (statusFilter !== "all") params.append("status", statusFilter);
            if (currencyFilter !== "all") params.append("currency", currencyFilter);
            if (sourceFilter !== "all") params.append("source", sourceFilter);
            if (searchQuery.trim()) params.append("search", searchQuery.trim());

            const res = await api.get(`/api/admin/transactions?${params.toString()}`);
            setTransactions(res.transactions || []);
            setTotalPages(res.totalPages || 1);
            setTotalRecords(res.total || 0);
        } catch (error) {
            console.error("Failed to fetch transactions:", error);
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, typeFilter, statusFilter, currencyFilter, sourceFilter, searchQuery]);

    useEffect(() => {
        fetchTransactions();
    }, [fetchTransactions]);

    // Handle search input debounce or submit
    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        fetchTransactions();
    };

    const handleClearSearch = () => {
        setSearchQuery("");
        setPage(1);
    };

    const copyToClipboard = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Export CSV
    const exportCSV = () => {
        if (!transactions.length) return;
        setIsExporting(true);
        try {
            const headers = [
                "Transaction ID",
                "Date",
                "Customer Name",
                "Customer Email",
                "Type",
                "Amount",
                "Currency",
                "Status",
                "Phone Number",
                "Reference",
                "Description",
                "Balance Before",
                "Balance After"
            ];

            const rows = transactions.map(tx => [
                tx._id,
                new Date(tx.createdAt).toISOString(),
                `"${(tx.user?.name || '').replace(/"/g, '""')}"`,
                tx.user?.email || '',
                tx.type,
                tx.amount,
                tx.currency,
                tx.status,
                tx.metadata?.phoneNumber || '',
                tx.metadata?.reference || tx.metadata?.paymentId || '',
                `"${(tx.description || '').replace(/"/g, '""')}"`,
                tx.balanceBefore !== undefined ? tx.balanceBefore : '',
                tx.balanceAfter !== undefined ? tx.balanceAfter : ''
            ]);

            const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
            const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `lowkeysms_transactions_page_${page}_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            console.error("Export error:", err);
        } finally {
            setIsExporting(false);
        }
    };

    // Helpers
    const getTypeMeta = (type: string) => {
        switch (type) {
            case 'number_purchase':
                return { label: 'Number Purchase', icon: Smartphone, color: 'bg-blue-50 text-blue-700 border-blue-200' };
            case 'esim_purchase':
                return { label: 'eSIM Purchase', icon: Globe, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
            case 'deposit':
            case 'credit_topup':
                return { label: 'Deposit', icon: CreditCard, color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
            case 'refund':
                return { label: 'Refund', icon: RefreshCw, color: 'bg-rose-50 text-rose-700 border-rose-200' };
            case 'affiliate_commission':
                return { label: 'Affiliate Commission', icon: Users, color: 'bg-purple-50 text-purple-700 border-purple-200' };
            case 'number_gift':
                return { label: 'Quest Reward', icon: Zap, color: 'bg-amber-50 text-amber-800 border-amber-200' };
            case 'admin_adjustment':
                return { label: 'Admin Adjustment', icon: DollarSign, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
            default:
                return { label: type.replace(/_/g, ' '), icon: DollarSign, color: 'bg-gray-100 text-gray-800 border-gray-200' };
        }
    };

    const isPositiveType = (type: string, amount: number) => {
        if (['deposit', 'credit_topup', 'refund', 'affiliate_commission'].includes(type)) return true;
        if (type === 'admin_adjustment' && amount > 0) return true;
        return false;
    };

    // Calculate view metrics
    const pageStats = useMemo(() => {
        let totalDeposits = 0;
        let totalPurchases = 0;
        let totalRefunds = 0;

        transactions.forEach(tx => {
            const amt = Math.abs(tx.amount || 0);
            if (['deposit', 'credit_topup'].includes(tx.type)) totalDeposits += amt;
            else if (['number_purchase', 'esim_purchase'].includes(tx.type)) totalPurchases += amt;
            else if (tx.type === 'refund') totalRefunds += amt;
        });

        return { totalDeposits, totalPurchases, totalRefunds };
    }, [transactions]);

    return (
        <div className="space-y-6 pb-12">
            {/* ══════════════════════════════════════════════════════════════
                1. HEADER & EXPORT ACTIONS
               ══════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                        Transactions Ledger
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5 font-medium">
                        Complete financial audit trail, automated SMS orders, refunds, and gateway receipts.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchTransactions}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-semibold shadow-2xs transition cursor-pointer"
                        title="Reload ledger"
                    >
                        <RefreshCw size={13} className={cn(isLoading && "animate-spin text-indigo-600")} />
                        <span>Refresh</span>
                    </button>

                    <button
                        onClick={exportCSV}
                        disabled={isExporting || transactions.length === 0}
                        className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                    >
                        <Download size={14} />
                        <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
                    </button>
                </div>
            </div>

            {/* Held / Flagged Bank Deposits Review Panel */}
            <HeldDepositsPanel onResolved={fetchTransactions} />

            {/* ══════════════════════════════════════════════════════════════
                2. SUMMARY METRICS RIBBON
               ══════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Total Recorded</span>
                    <p className="text-lg sm:text-xl font-black text-gray-900 mt-1">
                        {totalRecords.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">transactions in database</p>
                </div>

                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Purchases (In View)</span>
                    <p className="text-lg sm:text-xl font-black text-indigo-700 mt-1 font-mono">
                        ₦{Math.round(pageStats.totalPurchases).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">orders processed on page</p>
                </div>

                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Deposits (In View)</span>
                    <p className="text-lg sm:text-xl font-black text-emerald-700 mt-1 font-mono">
                        ₦{Math.round(pageStats.totalDeposits).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">wallet funding volume</p>
                </div>

                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Refunds (In View)</span>
                    <p className="text-lg sm:text-xl font-black text-rose-700 mt-1 font-mono">
                        ₦{Math.round(pageStats.totalRefunds).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">auto-refunds & cancellations</p>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                3. SEARCH & ADVANCED FILTER BAR
               ══════════════════════════════════════════════════════════════ */}
            <div className="p-3.5 bg-white border border-gray-200 rounded-2xl shadow-2xs space-y-3">
                <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-2.5">
                    <div className="flex-1 w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 transition">
                        <Search size={14} className="text-gray-400 shrink-0" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by phone number (+234...), reference (ORD-...), description, or Tx ID..."
                            className="bg-transparent border-none outline-none text-xs text-gray-800 w-full placeholder:text-gray-400"
                        />
                        {searchQuery && (
                            <button 
                                type="button" 
                                onClick={handleClearSearch}
                                className="text-gray-400 hover:text-gray-600 transition"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    <button
                        type="submit"
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                    >
                        Search
                    </button>
                </form>

                <div className="flex items-center gap-2.5 flex-wrap pt-1 border-t border-gray-100 text-xs">
                    {/* Type Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 font-semibold text-[11px] uppercase">Type:</span>
                        <select
                            value={typeFilter}
                            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 outline-none focus:border-indigo-400 cursor-pointer"
                        >
                            <option value="all">All Types</option>
                            <option value="number_purchase">Number Purchase</option>
                            <option value="deposit">Deposit (Top-up)</option>
                            <option value="refund">Refund</option>
                            <option value="affiliate_commission">Affiliate Commission</option>
                            <option value="esim_purchase">eSIM Purchase</option>
                            <option value="admin_adjustment">Admin Adjustment</option>
                            <option value="number_gift">Quest Reward</option>
                        </select>
                    </div>

                    {/* Status Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 font-semibold text-[11px] uppercase">Status:</span>
                        <select
                            value={statusFilter}
                            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 outline-none focus:border-indigo-400 cursor-pointer"
                        >
                            <option value="all">All Statuses</option>
                            <option value="completed">Completed</option>
                            <option value="pending">Pending</option>
                            <option value="failed">Failed</option>
                        </select>
                    </div>

                    {/* Currency Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 font-semibold text-[11px] uppercase">Currency:</span>
                        <select
                            value={currencyFilter}
                            onChange={(e) => { setCurrencyFilter(e.target.value); setPage(1); }}
                            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 outline-none focus:border-indigo-400 cursor-pointer"
                        >
                            <option value="all">All Currencies</option>
                            <option value="NGN">NGN (₦)</option>
                            <option value="USD">USD ($)</option>
                        </select>
                        <select
                            value={sourceFilter}
                            onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                            <option value="all">All Sources</option>
                            <option value="web">Web</option>
                            <option value="app">Mobile App</option>
                            <option value="android">Android App</option>
                            <option value="ios">iOS App</option>
                            <option value="api">API</option>
                            <option value="ai">AI</option>
                        </select>
                    </div>

                    {/* Limit Selector */}
                    <div className="flex items-center gap-1.5 ml-auto">
                        <span className="text-gray-400 font-semibold text-[11px]">Rows:</span>
                        <select
                            value={limit}
                            onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                            className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 outline-none focus:border-indigo-400 cursor-pointer"
                        >
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                4. TRANSACTIONS AUDIT TABLE
               ══════════════════════════════════════════════════════════════ */}
            <div className="overflow-hidden rounded-2xl bg-white shadow-2xs border border-gray-200">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
                        <thead className="bg-gray-50/80 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                            <tr>
                                <th scope="col" className="px-5 py-3.5">Ref ID & Time</th>
                                <th scope="col" className="px-5 py-3.5">Customer</th>
                                <th scope="col" className="px-5 py-3.5">Transaction Type & Target</th>
                                <th scope="col" className="px-5 py-3.5">Amount & Impact</th>
                                <th scope="col" className="px-5 py-3.5">Status</th>
                                <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-14 text-center text-gray-400">
                                        <div className="inline-flex items-center gap-2">
                                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"></div>
                                            <span>Loading transactions ledger...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : transactions.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-14 text-center text-gray-400">
                                        No transactions match your current query or filters.
                                    </td>
                                </tr>
                            ) : (
                                transactions.map((tx) => {
                                    const meta = getTypeMeta(tx.type);
                                    const Icon = meta.icon;
                                    const positive = isPositiveType(tx.type, tx.amount);
                                    const phone = tx.metadata?.phoneNumber;
                                    const isCompleted = tx.status === 'completed';
                                    const isPending = tx.status === 'pending';
                                    const isTarget = searchParams.get("id") === tx._id || (searchParams.get("search") && (tx._id === searchParams.get("search") || tx.metadata?.reference === searchParams.get("search")));

                                    return (
                                        <tr 
                                            key={tx._id} 
                                            onClick={() => setSelectedTx(tx)}
                                            className={cn("hover:bg-gray-50/70 transition-colors cursor-pointer group", isTarget && "bg-indigo-50/80 ring-1 ring-inset ring-indigo-200")}
                                        >
                                            {/* Ref ID & Timestamp */}
                                            <td className="px-5 py-3.5 max-w-[160px]">
                                                <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-800">
                                                    <span>{tx._id.slice(-8).toUpperCase()}</span>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            copyToClipboard(tx._id, tx._id);
                                                        }}
                                                        className="text-gray-400 hover:text-gray-700 transition"
                                                        title="Copy full transaction ID"
                                                    >
                                                        {copiedId === tx._id ? (
                                                            <Check size={11} className="text-emerald-600" />
                                                        ) : (
                                                            <Copy size={11} />
                                                        )}
                                                    </button>
                                                </div>
                                                <p className="text-[10px] text-gray-400 mt-0.5">
                                                    {new Date(tx.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })} • {new Date(tx.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                </p>
                                            </td>

                                            {/* Customer */}
                                            <td className="px-5 py-3.5 max-w-[200px]">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-[10px] flex items-center justify-center uppercase shrink-0">
                                                        {tx.user?.name?.[0] || tx.user?.email?.[0] || "U"}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-gray-900 truncate">
                                                            {tx.user?.name || "Customer"}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400 truncate">
                                                            {tx.user?.email || "No email"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Type & Service Target */}
                                            <td className="px-5 py-3.5 max-w-xs">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className={cn(
                                                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[10px] border",
                                                        meta.color
                                                    )}>
                                                        <Icon size={11} />
                                                        <span>{meta.label}</span>
                                                    </span>

                                                    {phone && (
                                                        <span className="font-mono text-[10px] font-bold text-gray-700 bg-gray-100 border border-gray-200 px-1.5 py-0.2 rounded">
                                                            {phone}
                                                        </span>
                                                    )}
                                                    <PlatformSourceBadge
                                                        source={tx.metadata?.sourceChannel}
                                                        platform={tx.metadata?.platform}
                                                        orderSource={tx.metadata?.orderSource}
                                                        compact
                                                    />
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-1 truncate" title={tx.description}>
                                                    {tx.description || "Order execution"}
                                                </p>
                                            </td>

                                            {/* Amount & Balance Impact */}
                                            <td className="px-5 py-3.5">
                                                <p className={cn(
                                                    "font-bold font-mono text-xs sm:text-sm leading-tight",
                                                    positive ? "text-emerald-600" : "text-gray-900"
                                                )}>
                                                    {positive ? "+" : "-"}{formatCurrency(Math.abs(tx.amount || 0), tx.currency || 'USD')}
                                                </p>
                                                {tx.balanceBefore !== undefined && tx.balanceAfter !== undefined && (
                                                    <p className="text-[10px] text-gray-400 font-mono mt-0.5">
                                                        ₦{Math.round(tx.balanceBefore).toLocaleString()} → ₦{Math.round(tx.balanceAfter).toLocaleString()}
                                                    </p>
                                                )}
                                            </td>

                                            {/* Status */}
                                            <td className="px-5 py-3.5">
                                                <span className={cn(
                                                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize",
                                                    isCompleted ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                                                    isPending ? "bg-amber-50 text-amber-800 border-amber-200 animate-pulse" :
                                                    "bg-rose-50 text-rose-800 border-rose-200"
                                                )}>
                                                    {isCompleted ? <CheckCircle2 size={10} className="text-emerald-600" /> :
                                                     isPending ? <Clock size={10} className="text-amber-600" /> :
                                                     <XCircle size={10} className="text-rose-600" />}
                                                    <span>{tx.status}</span>
                                                </span>
                                            </td>

                                            {/* Action */}
                                            <td className="px-5 py-3.5 text-right">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedTx(tx);
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 transition font-medium"
                                                >
                                                    <Eye size={12} />
                                                    <span className="hidden sm:inline">Details</span>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* ══════════════════════════════════════════════════════════════
                    5. PAGINATION CONTROLS
                   ══════════════════════════════════════════════════════════════ */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-gray-100 text-xs text-gray-600">
                    <div>
                        Showing <span className="font-bold text-gray-900">{totalRecords === 0 ? 0 : (page - 1) * limit + 1}</span> to{" "}
                        <span className="font-bold text-gray-900">{Math.min(page * limit, totalRecords)}</span> of{" "}
                        <span className="font-bold text-gray-900">{totalRecords.toLocaleString()}</span> entries
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => setPage(1)}
                            disabled={page === 1}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent transition cursor-pointer"
                            title="First page"
                        >
                            <ChevronsLeft size={14} />
                        </button>
                        <button
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent transition cursor-pointer"
                            title="Previous page"
                        >
                            <ChevronLeft size={14} />
                        </button>

                        <div className="px-3 py-1 font-semibold text-gray-800">
                            Page {page} of {totalPages}
                        </div>

                        <button
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent transition cursor-pointer"
                            title="Next page"
                        >
                            <ChevronRight size={14} />
                        </button>
                        <button
                            onClick={() => setPage(totalPages)}
                            disabled={page === totalPages}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent transition cursor-pointer"
                            title="Last page"
                        >
                            <ChevronsRight size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                6. SLIDE-OVER DETAIL INSPECTOR (DRAWER)
               ══════════════════════════════════════════════════════════════ */}
            {selectedTx && (
                <div className="fixed inset-0 z-[100] flex justify-end bg-gray-900/40 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col justify-between overflow-y-auto border-l border-gray-200 animate-in slide-in-from-right duration-200">
                        {/* Drawer Header */}
                        <div>
                            <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-gray-900">Transaction Details</span>
                                        <span className={cn(
                                            "text-[10px] font-bold px-2 py-0.2 rounded-full border capitalize",
                                            selectedTx.status === 'completed' ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                                            selectedTx.status === 'pending' ? "bg-amber-50 text-amber-800 border-amber-200" :
                                            "bg-rose-50 text-rose-800 border-rose-200"
                                        )}>
                                            {selectedTx.status}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-1 font-mono text-xs text-gray-500">
                                        <span>{selectedTx._id}</span>
                                        <button
                                            onClick={() => copyToClipboard(selectedTx._id, 'drawer-id')}
                                            className="text-gray-400 hover:text-gray-700 transition"
                                            title="Copy ID"
                                        >
                                            {copiedId === 'drawer-id' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                        </button>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSelectedTx(null)}
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Drawer Content */}
                            <div className="p-5 space-y-5 text-xs">
                                {/* Amount Hero Box */}
                                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Amount Transacted</span>
                                        <p className={cn(
                                            "text-2xl font-black font-mono mt-0.5",
                                            isPositiveType(selectedTx.type, selectedTx.amount) ? "text-emerald-600" : "text-gray-900"
                                        )}>
                                            {isPositiveType(selectedTx.type, selectedTx.amount) ? "+" : "-"}
                                            {formatCurrency(Math.abs(selectedTx.amount || 0), selectedTx.currency || 'USD')}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Type</span>
                                        <p className="font-bold text-gray-900 capitalize mt-0.5">{selectedTx.type?.replace(/_/g, ' ')}</p>
                                    </div>
                                </div>

                                {/* Customer Profile */}
                                <div className="space-y-2">
                                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Customer</span>
                                    <div className="p-3.5 rounded-xl border border-gray-200 bg-white flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center uppercase">
                                                {selectedTx.user?.name?.[0] || selectedTx.user?.email?.[0] || "U"}
                                            </div>
                                            <div>
                                                <p className="font-bold text-gray-900">{selectedTx.user?.name || "Customer"}</p>
                                                <p className="text-[11px] text-gray-500">{selectedTx.user?.email || "No email"}</p>
                                            </div>
                                        </div>
                                        {selectedTx.user?._id && (
                                            <Link
                                                href={`/users/${selectedTx.user._id}`}
                                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] transition"
                                            >
                                                View User
                                            </Link>
                                        )}
                                    </div>
                                </div>

                                {/* Wallet Balance Audit Trail */}
                                {selectedTx.balanceBefore !== undefined && selectedTx.balanceAfter !== undefined && (
                                    <div className="space-y-2">
                                        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Wallet Balance Impact</span>
                                        <div className="grid grid-cols-2 gap-2 p-3.5 rounded-xl border border-gray-200 bg-gray-50/50">
                                            <div>
                                                <p className="text-[10px] text-gray-400 font-semibold">Balance Before</p>
                                                <p className="font-bold font-mono text-gray-800 text-xs mt-0.5">
                                                    {formatCurrency(selectedTx.balanceBefore, selectedTx.currency || 'USD')}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-gray-400 font-semibold">Balance After</p>
                                                <p className="font-bold font-mono text-gray-800 text-xs mt-0.5">
                                                    {formatCurrency(selectedTx.balanceAfter, selectedTx.currency || 'USD')}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Service & Order Metadata */}
                                {selectedTx.metadata && Object.keys(selectedTx.metadata).length > 0 && (
                                    <div className="space-y-2">
                                        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Metadata & Gateway Info</span>
                                        <div className="p-3.5 rounded-xl border border-gray-200 bg-white space-y-2">
                                            {selectedTx.metadata.phoneNumber && (
                                                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                                                    <span className="text-gray-500">Phone Number</span>
                                                    <span className="font-mono font-bold text-gray-900">{selectedTx.metadata.phoneNumber}</span>
                                                </div>
                                            )}
                                            {selectedTx.metadata.countryCode && (
                                                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                                                    <span className="text-gray-500">Country Code</span>
                                                    <span className="font-bold text-gray-900">{selectedTx.metadata.countryCode}</span>
                                                </div>
                                            )}
                                            {selectedTx.metadata.service && (
                                                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                                                    <span className="text-gray-500">Service ID</span>
                                                    <span className="font-mono text-gray-900">{selectedTx.metadata.service}</span>
                                                </div>
                                            )}
                                            {selectedTx.metadata.reference && (
                                                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                                                    <span className="text-gray-500">Gateway Ref</span>
                                                    <span className="font-mono text-gray-900 truncate max-w-[200px]" title={selectedTx.metadata.reference}>
                                                        {selectedTx.metadata.reference}
                                                    </span>
                                                </div>
                                            )}
                                            {selectedTx.metadata.paymentMethod && (
                                                <div className="flex items-center justify-between py-1 border-b border-gray-100">
                                                    <span className="text-gray-500">Payment Method</span>
                                                    <span className="font-bold text-gray-900 uppercase">{selectedTx.metadata.paymentMethod}</span>
                                                </div>
                                            )}
                                            {selectedTx.metadata.netProfit !== undefined && (
                                                <div className="flex items-center justify-between py-1 text-emerald-700">
                                                    <span className="font-semibold">Estimated Net Profit</span>
                                                    <span className="font-bold font-mono">
                                                        +{formatCurrency(selectedTx.metadata.netProfit, selectedTx.currency || 'NGN')}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Description & Notes */}
                                <div className="space-y-1">
                                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Description</span>
                                    <p className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 leading-relaxed">
                                        {selectedTx.description || "No description logged."}
                                    </p>
                                </div>

                                {/* Timestamps */}
                                <div className="space-y-1 text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                                    <div className="flex justify-between">
                                        <span>Initiated:</span>
                                        <span className="font-mono text-gray-600">{new Date(selectedTx.createdAt).toLocaleString()}</span>
                                    </div>
                                    {selectedTx.completedAt && (
                                        <div className="flex justify-between">
                                            <span>Completed:</span>
                                            <span className="font-mono text-gray-600">{new Date(selectedTx.completedAt).toLocaleString()}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Drawer Footer */}
                        <div className="p-4 border-t border-gray-100 bg-gray-50/70 flex justify-end">
                            <button
                                onClick={() => setSelectedTx(null)}
                                className="px-4 py-2 rounded-xl bg-gray-900 text-white font-semibold text-xs transition cursor-pointer"
                            >
                                Close Inspector
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TransactionsPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
                <div className="w-10 h-10 rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading transactions ledger...</p>
            </div>
        }>
            <TransactionsContent />
        </Suspense>
    );
}
