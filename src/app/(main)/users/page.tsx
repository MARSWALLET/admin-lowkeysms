"use client";

import { useEffect, useState, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { 
    Search, Filter, Download, X, Copy, Check, 
    Eye, Ban, ShieldCheck, ShieldAlert, DollarSign, Users, 
    RefreshCw, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, 
    Crown, AlertTriangle, ArrowRight, UserCheck, UserX, Shield, Plus, Minus, Mail
} from "lucide-react";
import { api } from "@/lib/api";
import { formatCurrency, cn } from "@/lib/utils";
import { PlatformSourceBadge } from "@/components/PlatformSourceBadge";

function UsersContent() {
    const searchParams = useSearchParams();
    const [users, setUsers] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(50);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);

    // Filters - initialized from URL query param if present
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [statusFilter, setStatusFilter] = useState("all");
    const [roleFilter, setRoleFilter] = useState("all");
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

    // Modal States
    const [balanceUser, setBalanceUser] = useState<any | null>(null);
    const [balanceAmount, setBalanceAmount] = useState("");
    const [balanceType, setBalanceType] = useState<"add" | "deduct">("add");
    const [balanceReason, setBalanceReason] = useState("Support balance adjustment");
    const [isSubmittingBalance, setIsSubmittingBalance] = useState(false);

    const [statusUser, setStatusUser] = useState<any | null>(null);
    const [newStatus, setNewStatus] = useState<"active" | "banned" | "suspended">("active");
    const [statusReason, setStatusReason] = useState("");
    const [isSubmittingStatus, setIsSubmittingStatus] = useState(false);

    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    // Multi-user bulk Account Data export state (up to 25 users at once)
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [bulkFormat, setBulkFormat] = useState<"pdf" | "csv" | "json" | "both">("pdf");
    const [bulkSending, setBulkSending] = useState(false);
    const [bulkFeedback, setBulkFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const toggleSelectUser = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 25 ? [...prev, id] : prev
        );
    };

    const toggleSelectAllOnPage = () => {
        const pageIds = users.slice(0, 25).map((u) => u._id);
        const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
        setSelectedIds(allSelected ? [] : pageIds);
    };

    const handleBulkSendAccountData = async () => {
        if (!selectedIds.length) return;
        setBulkSending(true);
        setBulkFeedback(null);
        try {
            const res = await api.post("/api/admin/users/bulk-send-account-data", {
                userIds: selectedIds,
                format: bulkFormat
            });
            setBulkFeedback({
                type: "success",
                text: res?.message || `Sent ${bulkFormat.toUpperCase()} account data reports to ${selectedIds.length} user(s).`
            });
            setSelectedIds([]);
        } catch (err: any) {
            setBulkFeedback({
                type: "error",
                text: err?.response?.data?.message || err?.message || "Failed to send bulk account data reports."
            });
        } finally {
            setBulkSending(false);
        }
    };

    // Fetch users
    const fetchUsers = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: String(limit)
            });

            if (statusFilter !== "all") params.append("status", statusFilter);
            if (roleFilter !== "all") params.append("role", roleFilter);
            if (currencyFilter !== "all") params.append("currency", currencyFilter);
            if (sourceFilter !== "all") params.append("source", sourceFilter);
            if (searchQuery.trim()) params.append("search", searchQuery.trim());

            const res = await api.get(`/api/admin/users?${params.toString()}`);
            setUsers(res.users || []);
            setTotalPages(res.totalPages || 1);
            setTotalRecords(res.total || 0);
        } catch (error) {
            console.error("Failed to fetch users:", error);
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, statusFilter, roleFilter, currencyFilter, sourceFilter, searchQuery]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    // Handle search submit
    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        fetchUsers();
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

    // Balance adjustment handler
    const handleAdjustBalance = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!balanceUser || !balanceAmount || parseFloat(balanceAmount) <= 0) {
            alert("Please enter a valid amount greater than 0");
            return;
        }

        setIsSubmittingBalance(true);
        try {
            await api.put(`/api/admin/users/${balanceUser._id}/balance`, {
                amount: parseFloat(balanceAmount),
                type: balanceType,
                reason: balanceReason.trim() || "Admin balance adjustment"
            });

            alert(`User balance successfully ${balanceType === 'add' ? 'credited' : 'debited'}`);
            setBalanceUser(null);
            setBalanceAmount("");
            fetchUsers();
        } catch (error: any) {
            alert(error.message || "Failed to adjust user balance");
        } finally {
            setIsSubmittingBalance(false);
        }
    };

    // Status change handler
    const handleUpdateStatus = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!statusUser) return;

        setIsSubmittingStatus(true);
        try {
            await api.put(`/api/admin/users/${statusUser._id}/status`, {
                status: newStatus,
                reason: statusReason.trim() || `Status updated to ${newStatus}`
            });

            alert(`User status updated to ${newStatus}`);
            setStatusUser(null);
            setStatusReason("");
            fetchUsers();
        } catch (error: any) {
            alert(error.message || "Failed to update user status");
        } finally {
            setIsSubmittingStatus(false);
        }
    };

    // Export CSV
    const exportCSV = () => {
        if (!users.length) return;
        setIsExporting(true);
        try {
            const headers = [
                "User ID",
                "Name",
                "Email",
                "Phone",
                "Status",
                "Role",
                "Currency",
                "NGN Balance",
                "USD Balance",
                "Verified",
                "2FA Enabled",
                "Joined Date"
            ];

            const rows = users.map(u => [
                u._id,
                `"${(u.name || '').replace(/"/g, '""')}"`,
                u.email || '',
                u.phoneNumber || '',
                u.status || 'active',
                u.role || 'user',
                u.currency || 'USD',
                u.balances?.ngn !== undefined ? u.balances.ngn : 0,
                u.balances?.usd !== undefined ? u.balances.usd : 0,
                u.isVerified ? 'Yes' : 'No',
                u.twoFactorEnabled ? 'Yes' : 'No',
                new Date(u.createdAt).toISOString()
            ]);

            const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
            const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `lowkeysms_users_page_${page}_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            console.error("Export error:", err);
        } finally {
            setIsExporting(false);
        }
    };

    // Calculate in-view metrics
    const stats = useMemo(() => {
        let activeCount = 0;
        let restrictedCount = 0;
        let sumNGN = 0;
        let sumUSD = 0;

        users.forEach(u => {
            if (u.status === 'active') activeCount++;
            else restrictedCount++;

            sumNGN += (u.balances?.ngn || 0);
            sumUSD += (u.balances?.usd || 0);
        });

        return { activeCount, restrictedCount, sumNGN, sumUSD };
    }, [users]);

    return (
        <div className="space-y-6 pb-12">
            {/* ══════════════════════════════════════════════════════════════
                1. HEADER & EXPORT ACTIONS
               ══════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                        User Directory & Permissions
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5 font-medium">
                        Search accounts, audit user wallet balances, adjust funds, and enforce security policies.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        href="/users/deletion-requests"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold shadow-2xs transition cursor-pointer"
                    >
                        <UserX size={13} />
                        <span>Deletion Requests</span>
                    </Link>

                    <button
                        onClick={fetchUsers}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-semibold shadow-2xs transition cursor-pointer"
                        title="Reload users"
                    >
                        <RefreshCw size={13} className={cn(isLoading && "animate-spin text-indigo-600")} />
                        <span>Refresh</span>
                    </button>

                    <button
                        onClick={exportCSV}
                        disabled={isExporting || users.length === 0}
                        className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                    >
                        <Download size={14} />
                        <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
                    </button>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                2. USER COMMUNITY METRICS RIBBON
               ══════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Total Registered</span>
                    <p className="text-lg sm:text-xl font-black text-gray-900 mt-1">
                        {totalRecords.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">verified & guest accounts</p>
                </div>

                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Active (In View)</span>
                    <p className="text-lg sm:text-xl font-black text-emerald-600 mt-1">
                        {stats.activeCount}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">unrestricted users on page</p>
                </div>

                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">Restricted / Banned</span>
                    <p className="text-lg sm:text-xl font-black text-rose-600 mt-1">
                        {stats.restrictedCount}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">banned or suspended on page</p>
                </div>

                <div className="p-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs">
                    <span className="text-xs font-medium text-gray-500">User Balances (In View)</span>
                    <p className="text-lg sm:text-xl font-black text-indigo-700 mt-1 font-mono">
                        ₦{Math.round(stats.sumNGN).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5 font-mono">
                        ${stats.sumUSD.toFixed(2)} USD
                    </p>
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
                            placeholder="Search by name, email, phone number (+234...), or User ID..."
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
                    {/* Status Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 font-semibold text-[11px] uppercase">Status:</span>
                        <select
                            value={statusFilter}
                            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 outline-none focus:border-indigo-400 cursor-pointer"
                        >
                            <option value="all">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="banned">Banned</option>
                            <option value="suspended">Suspended</option>
                        </select>
                    </div>

                    {/* Role Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-gray-400 font-semibold text-[11px] uppercase">Role:</span>
                        <select
                            value={roleFilter}
                            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 outline-none focus:border-indigo-400 cursor-pointer"
                        >
                            <option value="all">All Roles</option>
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                            <option value="superadmin">Super Admin</option>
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
                            <option value="USD">USD ($)</option>
                            <option value="NGN">NGN (₦)</option>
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

            {/* Bulk Account Data Bar (shows when 1+ users selected) */}
            {bulkFeedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between gap-2",
                    bulkFeedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    <span>{bulkFeedback.text}</span>
                    <button type="button" onClick={() => setBulkFeedback(null)} className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer">
                        Dismiss
                    </button>
                </div>
            )}
            {selectedIds.length > 0 && (
                <div className="rounded-2xl bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-sm">
                        <span className="font-semibold text-gray-900">{selectedIds.length} user(s) selected</span>
                        <button
                            type="button"
                            onClick={() => setSelectedIds([])}
                            className="text-xs text-gray-500 hover:text-gray-900 cursor-pointer"
                        >
                            Clear
                        </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1">
                            {[
                                { id: "pdf", label: "PDF" },
                                { id: "csv", label: "CSV" },
                                { id: "json", label: "JSON" },
                                { id: "both", label: "PDF + JSON" }
                            ].map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setBulkFormat(opt.id as any)}
                                    className={cn(
                                        "px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer",
                                        bulkFormat === opt.id ? "bg-gray-900 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            disabled={bulkSending}
                            onClick={handleBulkSendAccountData}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                            <Mail size={13} />
                            {bulkSending ? "Sending..." : `Send Account Data (${selectedIds.length})`}
                        </button>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════
                4. USERS DIRECTORY TABLE
               ══════════════════════════════════════════════════════════════ */}
            <div className="overflow-hidden rounded-2xl bg-white">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
                        <thead className="bg-gray-50/80 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                            <tr>
                                <th scope="col" className="pl-4 pr-2 py-3.5 w-8">
                                    <input
                                        type="checkbox"
                                        checked={users.length > 0 && users.slice(0, 25).every((u) => selectedIds.includes(u._id))}
                                        onChange={toggleSelectAllOnPage}
                                        title="Select up to 25 users for bulk account data export"
                                        className="rounded cursor-pointer"
                                    />
                                </th>
                                <th scope="col" className="px-5 py-3.5">Customer & ID</th>
                                <th scope="col" className="px-5 py-3.5">Wallet Balances</th>
                                <th scope="col" className="px-5 py-3.5">Role & Security</th>
                                <th scope="col" className="px-5 py-3.5">Status</th>
                                <th scope="col" className="px-5 py-3.5">Joined</th>
                                <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-14 text-center text-gray-400">
                                        <div className="inline-flex items-center gap-2">
                                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"></div>
                                            <span>Loading users directory...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-6 py-14 text-center text-gray-400">
                                        No users found matching your search or filters.
                                    </td>
                                </tr>
                            ) : (
                                users.map((user) => {
                                    const isBanned = user.status === 'banned';
                                    const isSuspended = user.status === 'suspended';
                                    const isActive = user.status === 'active';
                                    const isSuperAdmin = user.role === 'superadmin';
                                    const isAdmin = user.role === 'admin';

                                    const ngnBal = user.balances?.ngn || 0;
                                    const usdBal = user.balances?.usd || 0;

                                    return (
                                        <tr key={user._id} className="hover:bg-gray-50/70 transition-colors">
                                            <td className="pl-4 pr-2 py-3.5 w-8">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedIds.includes(user._id)}
                                                    onChange={() => toggleSelectUser(user._id)}
                                                    className="rounded cursor-pointer"
                                                />
                                            </td>
                                            {/* Customer & ID */}
                                            <td className="px-5 py-3.5 max-w-[220px]">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center uppercase shrink-0 shadow-2xs">
                                                        {user.name?.[0] || user.email?.[0] || "U"}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="font-bold text-gray-900 truncate">
                                                                {user.name || "Unknown User"}
                                                            </p>
                                                            {user.isVerified && (
                                                                <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 border border-blue-200 px-1 rounded shrink-0">
                                                                    Verified
                                                                </span>
                                                            )}
                                                            <PlatformSourceBadge source={user.signupSource} platform={user.signupPlatform} compact />
                                                        </div>
                                                        <p className="text-[11px] text-gray-500 truncate">{user.email}</p>
                                                        <div className="flex items-center gap-1 text-[10px] text-gray-400 font-mono mt-0.5">
                                                            <span>{user._id.slice(-8).toUpperCase()}</span>
                                                            <button
                                                                onClick={() => copyToClipboard(user._id, user._id)}
                                                                className="text-gray-400 hover:text-gray-700 transition"
                                                                title="Copy User ID"
                                                            >
                                                                {copiedId === user._id ? (
                                                                    <Check size={10} className="text-emerald-600" />
                                                                ) : (
                                                                    <Copy size={10} />
                                                                )}
                                                            </button>
                                                            {user.phoneNumber && (
                                                                <span className="text-gray-500 font-sans">
                                                                    • {user.phoneNumber}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Wallet Balances */}
                                            <td className="px-5 py-3.5">
                                                <div className="font-mono">
                                                    <p className="font-bold text-gray-900">
                                                        ₦{Number(ngnBal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </p>
                                                    <p className="text-[11px] text-emerald-600 font-semibold">
                                                        ${Number(usdBal).toFixed(2)} USD
                                                    </p>
                                                </div>
                                            </td>

                                            {/* Role & Security */}
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className={cn(
                                                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[10px] border capitalize",
                                                        isSuperAdmin ? "bg-amber-50 text-amber-800 border-amber-300" :
                                                        isAdmin ? "bg-purple-50 text-purple-700 border-purple-200" :
                                                        "bg-gray-100 text-gray-700 border-gray-200"
                                                    )}>
                                                        {isSuperAdmin && <Crown size={11} className="text-amber-600" />}
                                                        {isAdmin && <ShieldCheck size={11} className="text-purple-600" />}
                                                        <span>{user.role || 'user'}</span>
                                                    </span>

                                                    {user.twoFactorEnabled ? (
                                                        <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-semibold flex items-center gap-0.5">
                                                            <Shield size={10} /> 2FA
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] text-gray-400 bg-gray-50 border border-gray-200 px-1.5 py-0.2 rounded">
                                                            No 2FA
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="px-5 py-3.5">
                                                <button
                                                    onClick={() => {
                                                        setStatusUser(user);
                                                        setNewStatus(user.status || 'active');
                                                    }}
                                                    className={cn(
                                                        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize transition cursor-pointer hover:opacity-85",
                                                        isActive ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                                                        isSuspended ? "bg-amber-50 text-amber-800 border-amber-200" :
                                                        "bg-rose-50 text-rose-800 border-rose-200"
                                                    )}
                                                    title="Click to change account status"
                                                >
                                                    {isActive ? <UserCheck size={10} className="text-emerald-600" /> : <UserX size={10} className="text-rose-600" />}
                                                    <span>{user.status || 'active'}</span>
                                                </button>
                                            </td>

                                            {/* Joined */}
                                            <td className="px-5 py-3.5 text-gray-500">
                                                <p className="font-medium text-gray-700">
                                                    {new Date(user.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                                                </p>
                                                <p className="text-[10px] text-gray-400">
                                                    {new Date(user.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                </p>
                                            </td>

                                            {/* Actions */}
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {/* Quick Adjust Balance */}
                                                    <button
                                                        onClick={() => {
                                                            setBalanceUser(user);
                                                            setBalanceAmount("");
                                                            setBalanceType("add");
                                                        }}
                                                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition cursor-pointer"
                                                        title="Credit or debit wallet balance"
                                                    >
                                                        <DollarSign size={13} />
                                                    </button>

                                                    {/* Quick Status Modal */}
                                                    <button
                                                        onClick={() => {
                                                            setStatusUser(user);
                                                            setNewStatus(user.status || 'active');
                                                        }}
                                                        className={cn(
                                                            "p-1.5 rounded-lg border transition cursor-pointer",
                                                            isBanned ? "text-rose-600 bg-rose-50 border-rose-200 hover:bg-rose-100" : "text-gray-500 hover:bg-gray-100 border-gray-200"
                                                        )}
                                                        title="Update account status (ban/unban/suspend)"
                                                    >
                                                        <Ban size={13} />
                                                    </button>

                                                    {/* View Profile */}
                                                    <Link
                                                        href={`/users/${user._id}`}
                                                        className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 border border-indigo-200 transition cursor-pointer"
                                                        title="Open user profile & orders"
                                                    >
                                                        <Eye size={13} />
                                                    </Link>
                                                </div>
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
                        <span className="font-bold text-gray-900">{totalRecords.toLocaleString()}</span> users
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
                6. QUICK BALANCE ADJUSTMENT MODAL
               ══════════════════════════════════════════════════════════════ */}
            {balanceUser && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-in zoom-in-95 duration-150">
                        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                                    <DollarSign size={16} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm text-gray-900">Adjust User Balance</h3>
                                    <p className="text-[11px] text-gray-500">{balanceUser.name || balanceUser.email}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setBalanceUser(null)}
                                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-200 transition"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleAdjustBalance} className="p-5 space-y-4 text-xs">
                            {/* Current Balances Box */}
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between">
                                <div>
                                    <span className="text-[10px] text-gray-400 uppercase font-semibold">Current NGN Balance</span>
                                    <p className="font-bold font-mono text-gray-900 text-sm mt-0.5">
                                        ₦{(balanceUser.balances?.ngn || 0).toLocaleString()}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] text-gray-400 uppercase font-semibold">Current USD Balance</span>
                                    <p className="font-bold font-mono text-emerald-600 text-sm mt-0.5">
                                        ${(balanceUser.balances?.usd || 0).toFixed(2)}
                                    </p>
                                </div>
                            </div>

                            {/* Action Type Toggle */}
                            <div className="space-y-1">
                                <label className="font-semibold text-gray-700">Action Type</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setBalanceType("add")}
                                        className={cn(
                                            "py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition border cursor-pointer",
                                            balanceType === "add" ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        )}
                                    >
                                        <Plus size={13} />
                                        <span>Credit (Add Funds)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBalanceType("deduct")}
                                        className={cn(
                                            "py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition border cursor-pointer",
                                            balanceType === "deduct" ? "bg-rose-50 text-rose-700 border-rose-300 shadow-xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        )}
                                    >
                                        <Minus size={13} />
                                        <span>Debit (Deduct Funds)</span>
                                    </button>
                                </div>
                            </div>

                            {/* Amount Input */}
                            <div className="space-y-1">
                                <label className="font-semibold text-gray-700">
                                    Amount ({balanceUser.currency || 'USD'})
                                </label>
                                <input
                                    type="number"
                                    step="any"
                                    required
                                    min="0.01"
                                    value={balanceAmount}
                                    onChange={(e) => setBalanceAmount(e.target.value)}
                                    placeholder="Enter amount..."
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-semibold text-gray-900"
                                />
                            </div>

                            {/* Reason Input */}
                            <div className="space-y-1">
                                <label className="font-semibold text-gray-700">Reason / Reference Note</label>
                                <input
                                    type="text"
                                    required
                                    value={balanceReason}
                                    onChange={(e) => setBalanceReason(e.target.value)}
                                    placeholder="e.g. Compensation, Manual deposit approval..."
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-xs text-gray-900"
                                />
                            </div>

                            {/* Footer */}
                            <div className="pt-2 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setBalanceUser(null)}
                                    disabled={isSubmittingBalance}
                                    className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingBalance}
                                    className={cn(
                                        "px-4 py-2 rounded-xl text-white font-bold transition shadow-xs cursor-pointer",
                                        balanceType === "add" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                                    )}
                                >
                                    {isSubmittingBalance ? "Processing..." : balanceType === "add" ? "Credit User" : "Debit User"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════
                7. QUICK STATUS UPDATE MODAL
               ══════════════════════════════════════════════════════════════ */}
            {statusUser && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-in zoom-in-95 duration-150">
                        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                                    <Ban size={16} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm text-gray-900">Update User Status</h3>
                                    <p className="text-[11px] text-gray-500">{statusUser.name || statusUser.email}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setStatusUser(null)}
                                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-200 transition"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateStatus} className="p-5 space-y-4 text-xs">
                            <div className="space-y-1">
                                <label className="font-semibold text-gray-700">Account Access Status</label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setNewStatus("active")}
                                        className={cn(
                                            "py-2 rounded-xl font-bold flex items-center justify-center gap-1 transition border cursor-pointer",
                                            newStatus === "active" ? "bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        )}
                                    >
                                        <UserCheck size={13} />
                                        <span>Active</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewStatus("suspended")}
                                        className={cn(
                                            "py-2 rounded-xl font-bold flex items-center justify-center gap-1 transition border cursor-pointer",
                                            newStatus === "suspended" ? "bg-amber-50 text-amber-800 border-amber-300 shadow-xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        )}
                                    >
                                        <AlertTriangle size={13} />
                                        <span>Suspended</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewStatus("banned")}
                                        className={cn(
                                            "py-2 rounded-xl font-bold flex items-center justify-center gap-1 transition border cursor-pointer",
                                            newStatus === "banned" ? "bg-rose-50 text-rose-800 border-rose-300 shadow-xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        )}
                                    >
                                        <Ban size={13} />
                                        <span>Banned</span>
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="font-semibold text-gray-700">Reason / Notes</label>
                                <textarea
                                    rows={2}
                                    value={statusReason}
                                    onChange={(e) => setStatusReason(e.target.value)}
                                    placeholder="State the reason for changing user status..."
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-xs text-gray-900 resize-none"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setStatusUser(null)}
                                    disabled={isSubmittingStatus}
                                    className="px-4 py-2 rounded-xl text-gray-600 hover:bg-gray-100 font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingStatus}
                                    className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold transition shadow-xs cursor-pointer"
                                >
                                    {isSubmittingStatus ? "Updating..." : "Save Status"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function UsersPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
                <div className="w-10 h-10 rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading user registry...</p>
            </div>
        }>
            <UsersContent />
        </Suspense>
    );
}
