"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
    TrendingUp,
    Users,
    Clock,
    DollarSign,
    CheckCircle,
    XCircle,
    PauseCircle,
    Eye,
    Search,
    Copy,
    ExternalLink,
    Filter,
    ArrowUpRight,
    RefreshCw,
    Sliders,
    CreditCard,
    Building2,
    Coins,
    Check,
    AlertCircle,
    X,
    Sparkles
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────────────

interface AffiliateItem {
    _id: string;
    user: {
        _id: string;
        name: string;
        email: string;
        referralCode?: string;
    };
    status: "pending" | "approved" | "suspended" | "rejected";
    applicationMessage?: string;
    adminNote?: string;
    approvedAt?: string;
    approvedBy?: { name: string };
    payoutDetails?: {
        type: "bank" | "crypto";
        bankName?: string;
        accountNumber?: string;
        accountName?: string;
        bankCode?: string;
        network?: string;
        cryptoCurrency?: string;
        address?: string;
    };
    stats: {
        totalReferredUsers: number;
        totalEarningsNGN: number;
        totalEarningsUSD: number;
        totalWithdrawnNGN: number;
        totalWithdrawnUSD: number;
    };
    createdAt: string;
}

interface WithdrawalItem {
    _id: string;
    user: {
        _id: string;
        name: string;
        email: string;
    };
    amount: number;
    currency: "NGN" | "USD";
    type: string;
    status: "pending" | "completed" | "failed";
    metadata?: {
        payoutDetails?: any;
        reference?: string;
    };
    description?: string;
    createdAt: string;
    completedAt?: string;
}

interface AffiliateSettings {
    enabled: boolean;
    depositCommissionPct: number;
    maxDepositCommissionNGN: number;
    maxDepositCommissionUSD: number;
    purchaseCommissionPct: number;
    maxPurchaseCommissionNGN: number;
    maxPurchaseCommissionUSD: number;
    minDepositNGN: number;
    minDepositUSD: number;
    minWithdrawalNGN: number;
    minWithdrawalUSD: number;
}

function AffiliatesContent() {
    const searchParams = useSearchParams();
    const [activeTab, setActiveTab] = useState<"affiliates" | "withdrawals" | "settings">("affiliates");
    const [isLoading, setIsLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [isAutoReviewing, setIsAutoReviewing] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    // Affiliates List State
    const [affiliates, setAffiliates] = useState<AffiliateItem[]>([]);
    const [affiliateStatus, setAffiliateStatus] = useState<string>("all");
    const [affiliateSearch, setAffiliateSearch] = useState<string>(searchParams.get("search") || "");
    const [affiliatePage, setAffiliatePage] = useState<number>(1);
    const [affiliateTotalPages, setAffiliateTotalPages] = useState<number>(1);
    const [affiliateTotal, setAffiliateTotal] = useState<number>(0);

    // Selected Affiliate Details Modal - auto-opened if id is present in URL
    const [selectedAffiliateId, setSelectedAffiliateId] = useState<string | null>(searchParams.get("id") || null);
    const [affiliateDetail, setAffiliateDetail] = useState<any | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);

    // Sync when searchParams change
    useEffect(() => {
        const id = searchParams.get("id");
        if (id && id !== selectedAffiliateId) {
            setSelectedAffiliateId(id);
        }
        const s = searchParams.get("search");
        if (s !== null && s !== affiliateSearch) {
            setAffiliateSearch(s);
            setAffiliatePage(1);
        }
    }, [searchParams]);

    // Reason Modal (Suspend / Reject)
    const [reasonModal, setReasonModal] = useState<{
        isOpen: boolean;
        type: "suspend" | "reject" | "reject_withdrawal";
        id: string;
        title: string;
        label: string;
    } | null>(null);
    const [reasonText, setReasonText] = useState("");

    // Complete Payout Modal
    const [payoutModal, setPayoutModal] = useState<{
        isOpen: boolean;
        withdrawal: WithdrawalItem;
    } | null>(null);
    const [paymentReference, setPaymentReference] = useState("");

    // Withdrawals List State
    const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
    const [withdrawalStatus, setWithdrawalStatus] = useState<string>("pending");
    const [withdrawalPage, setWithdrawalPage] = useState<number>(1);
    const [withdrawalTotalPages, setWithdrawalTotalPages] = useState<number>(1);
    const [withdrawalTotal, setWithdrawalTotal] = useState<number>(0);

    // Settings State
    const [settings, setSettings] = useState<AffiliateSettings>({
        enabled: true,
        depositCommissionPct: 5,
        maxDepositCommissionNGN: 10000,
        maxDepositCommissionUSD: 10,
        purchaseCommissionPct: 10,
        maxPurchaseCommissionNGN: 5000,
        maxPurchaseCommissionUSD: 5,
        minDepositNGN: 1000,
        minDepositUSD: 1,
        minWithdrawalNGN: 5000,
        minWithdrawalUSD: 5
    });
    const [settingsSaving, setSettingsSaving] = useState(false);

    // Metric Summary Counters
    const [pendingAffiliatesCount, setPendingAffiliatesCount] = useState(0);
    const [pendingWithdrawalsCount, setPendingWithdrawalsCount] = useState(0);
    const [totalApprovedCount, setTotalApprovedCount] = useState(0);

    // Copy to clipboard helper
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const copyToClipboard = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedKey(id);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    // Auto-clear feedback banner
    useEffect(() => {
        if (feedback) {
            const timer = setTimeout(() => setFeedback(null), 5000);
            return () => clearTimeout(timer);
        }
    }, [feedback]);

    // ── Data Fetching ─────────────────────────────────────────────────────────

    const fetchAffiliates = useCallback(async () => {
        try {
            setIsLoading(true);
            const statusQuery = affiliateStatus !== "all" ? `&status=${affiliateStatus}` : "";
            const res = await api.get(`/api/admin/affiliates?page=${affiliatePage}&limit=20${statusQuery}`);
            if (res.success) {
                setAffiliates(res.affiliates || []);
                setAffiliateTotalPages(res.pages || 1);
                setAffiliateTotal(res.total || 0);
            }
        } catch (err: any) {
            console.error("fetchAffiliates error:", err);
            setFeedback({ type: "error", message: err.message || "Failed to load affiliates" });
        } finally {
            setIsLoading(false);
        }
    }, [affiliatePage, affiliateStatus]);

    const fetchWithdrawals = useCallback(async () => {
        try {
            setIsLoading(true);
            const statusQuery = withdrawalStatus !== "all" ? `&status=${withdrawalStatus}` : "";
            const res = await api.get(`/api/admin/affiliates/withdrawals?page=${withdrawalPage}&limit=20${statusQuery}`);
            if (res.success) {
                setWithdrawals(res.withdrawals || []);
                setWithdrawalTotalPages(res.pages || 1);
                setWithdrawalTotal(res.total || 0);
            }
        } catch (err: any) {
            console.error("fetchWithdrawals error:", err);
            setFeedback({ type: "error", message: err.message || "Failed to load withdrawals" });
        } finally {
            setIsLoading(false);
        }
    }, [withdrawalPage, withdrawalStatus]);

    const fetchSettings = useCallback(async () => {
        try {
            const res = await api.get("/api/admin/settings");
            if (res?.affiliate) {
                setSettings(res.affiliate);
            }
        } catch (err) {
            console.error("fetchSettings error:", err);
        }
    }, []);

    const fetchCounts = useCallback(async () => {
        try {
            const [pendingAffRes, pendingWdRes, approvedAffRes] = await Promise.allSettled([
                api.get("/api/admin/affiliates?status=pending&limit=1"),
                api.get("/api/admin/affiliates/withdrawals?status=pending&limit=1"),
                api.get("/api/admin/affiliates?status=approved&limit=1")
            ]);

            if (pendingAffRes.status === "fulfilled" && pendingAffRes.value?.success) {
                setPendingAffiliatesCount(pendingAffRes.value.total || 0);
            }
            if (pendingWdRes.status === "fulfilled" && pendingWdRes.value?.success) {
                setPendingWithdrawalsCount(pendingWdRes.value.total || 0);
            }
            if (approvedAffRes.status === "fulfilled" && approvedAffRes.value?.success) {
                setTotalApprovedCount(approvedAffRes.value.total || 0);
            }
        } catch (err) {
            console.error("fetchCounts error:", err);
        }
    }, []);

    useEffect(() => {
        fetchCounts();
        fetchSettings();
    }, [fetchCounts, fetchSettings]);

    useEffect(() => {
        if (activeTab === "affiliates") {
            fetchAffiliates();
        } else if (activeTab === "withdrawals") {
            fetchWithdrawals();
        }
    }, [activeTab, fetchAffiliates, fetchWithdrawals]);

    // View Single Affiliate Full Details
    const handleViewAffiliate = async (id: string) => {
        setSelectedAffiliateId(id);
        setDetailLoading(true);
        try {
            const res = await api.get(`/api/admin/affiliates/${id}`);
            if (res.success) {
                setAffiliateDetail(res);
            } else {
                setFeedback({ type: "error", message: res.message || "Affiliate not found" });
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to load affiliate details" });
        } finally {
            setDetailLoading(false);
        }
    };

    // ── Action Handlers ───────────────────────────────────────────────────────

    const handleTriggerAutoReview = async () => {
        try {
            setIsAutoReviewing(true);
            const res = await api.post("/api/admin/affiliates/auto-review", { limit: 20 });
            if (res.success) {
                setFeedback({
                    type: "success",
                    message: res.message || `AI Auto-Review completed: ${res.approved} approved, ${res.rejected} rejected, ${res.skipped} skipped.`
                });
                fetchCounts();
                fetchAffiliates();
            } else {
                setFeedback({
                    type: "error",
                    message: res.message || "Failed to trigger auto-review"
                });
            }
        } catch (err: any) {
            console.error("handleTriggerAutoReview error:", err);
            setFeedback({
                type: "error",
                message: err.message || "Failed to trigger AI auto-review"
            });
        } finally {
            setIsAutoReviewing(false);
        }
    };

    const handleApproveAffiliate = async (id: string) => {
        setActionLoading(true);
        try {
            const res = await api.put(`/api/admin/affiliates/${id}/approve`, {});
            if (res.success) {
                setFeedback({ type: "success", message: "Affiliate approved successfully!" });
                fetchAffiliates();
                fetchCounts();
                if (selectedAffiliateId === id) handleViewAffiliate(id);
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Approval failed" });
        } finally {
            setActionLoading(false);
        }
    };

    const handleConfirmReasonAction = async () => {
        if (!reasonModal) return;
        setActionLoading(true);
        try {
            if (reasonModal.type === "suspend") {
                await api.put(`/api/admin/affiliates/${reasonModal.id}/suspend`, { reason: reasonText });
                setFeedback({ type: "success", message: "Affiliate suspended" });
                fetchAffiliates();
                fetchCounts();
            } else if (reasonModal.type === "reject") {
                await api.put(`/api/admin/affiliates/${reasonModal.id}/reject`, { reason: reasonText });
                setFeedback({ type: "success", message: "Application rejected" });
                fetchAffiliates();
                fetchCounts();
            } else if (reasonModal.type === "reject_withdrawal") {
                await api.put(`/api/admin/affiliates/withdrawals/${reasonModal.id}/reject`, { reason: reasonText });
                setFeedback({ type: "success", message: "Withdrawal rejected and funds refunded" });
                fetchWithdrawals();
                fetchCounts();
            }
            setReasonModal(null);
            setReasonText("");
            if (selectedAffiliateId) handleViewAffiliate(selectedAffiliateId);
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Action failed" });
        } finally {
            setActionLoading(false);
        }
    };

    const handleCompletePayout = async () => {
        if (!payoutModal) return;
        setActionLoading(true);
        try {
            const res = await api.put(`/api/admin/affiliates/withdrawals/${payoutModal.withdrawal._id}/complete`, {
                paymentReference: paymentReference.trim() || undefined
            });
            if (res.success) {
                setFeedback({ type: "success", message: "Payout marked as completed!" });
                setPayoutModal(null);
                setPaymentReference("");
                fetchWithdrawals();
                fetchCounts();
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to mark payout completed" });
        } finally {
            setActionLoading(false);
        }
    };

    const handleSaveSettings = async () => {
        setSettingsSaving(true);
        try {
            const res = await api.put("/api/admin/settings/affiliate", settings);
            if (res.success) {
                setFeedback({ type: "success", message: "Affiliate settings updated successfully!" });
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to save settings" });
        } finally {
            setSettingsSaving(false);
        }
    };

    // Filtered affiliates by search query
    const filteredAffiliates = affiliates.filter((a) => {
        if (!affiliateSearch.trim()) return true;
        const q = affiliateSearch.toLowerCase();
        return (
            a.user?.name?.toLowerCase().includes(q) ||
            a.user?.email?.toLowerCase().includes(q) ||
            a.user?.referralCode?.toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-6">
            {/* Header & Status Indicator */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Affiliate Management</h1>
                        <span
                            className={cn(
                                "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold",
                                settings.enabled
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-100 text-gray-800"
                            )}
                        >
                            {settings.enabled ? "Active" : "Disabled"}
                        </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                        Review affiliate applications, process bank & crypto withdrawals, and manage commission rules.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleTriggerAutoReview}
                        disabled={isAutoReviewing}
                        className={cn(
                            "inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium shadow-sm transition",
                            "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50"
                        )}
                        title="Run AI review on pending applications"
                    >
                        <Sparkles className={cn("mr-2 h-4 w-4", isAutoReviewing && "animate-spin")} />
                        {isAutoReviewing ? "AI Reviewing..." : "AI Auto-Review"}
                    </button>
                    <button
                        onClick={() => {
                            fetchCounts();
                            if (activeTab === "affiliates") fetchAffiliates();
                            if (activeTab === "withdrawals") fetchWithdrawals();
                            if (activeTab === "settings") fetchSettings();
                        }}
                        className="inline-flex items-center rounded-xl bg-white border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition"
                    >
                        <RefreshCw className="mr-2 h-4 w-4 text-gray-500" />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Notification Feedback Banner */}
            {feedback && (
                <div
                    className={cn(
                        "p-4 rounded-xl flex items-center justify-between text-sm transition-all",
                        feedback.type === "success"
                            ? "bg-green-50 text-green-800 border border-green-200"
                            : "bg-red-50 text-red-800 border border-red-200"
                    )}
                >
                    <div className="flex items-center gap-2">
                        {feedback.type === "success" ? (
                            <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : (
                            <AlertCircle className="h-5 w-5 text-red-600" />
                        )}
                        <span>{feedback.message}</span>
                    </div>
                    <button onClick={() => setFeedback(null)} className="text-gray-400 hover:text-gray-600">
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* Summary Stat Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Approved Affiliates</p>
                        <p className="text-2xl font-bold text-gray-900 mt-1">{totalApprovedCount}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Active partners sharing links</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                        <Users className="h-6 w-6" />
                    </div>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Pending Applications</p>
                        <p className="text-2xl font-bold text-amber-600 mt-1">{pendingAffiliatesCount}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Awaiting manual approval</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                        <Clock className="h-6 w-6" />
                    </div>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Pending Payouts</p>
                        <p className="text-2xl font-bold text-purple-600 mt-1">{pendingWithdrawalsCount}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Bank / Crypto transfer requests</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                        <CreditCard className="h-6 w-6" />
                    </div>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Commission Rules</p>
                        <p className="text-2xl font-bold text-emerald-600 mt-1">
                            {settings.depositCommissionPct}% + {settings.purchaseCommissionPct}%
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">Deposits + First 3 Purchases</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                        <TrendingUp className="h-6 w-6" />
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-6">
                    <button
                        onClick={() => setActiveTab("affiliates")}
                        className={cn(
                            "py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition",
                            activeTab === "affiliates"
                                ? "border-blue-600 text-blue-600"
                                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                        )}
                    >
                        <Users className="h-4 w-4" />
                        Affiliates & Applications
                        {pendingAffiliatesCount > 0 && (
                            <span className="ml-1.5 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
                                {pendingAffiliatesCount}
                            </span>
                        )}
                    </button>

                    <button
                        onClick={() => setActiveTab("withdrawals")}
                        className={cn(
                            "py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition",
                            activeTab === "withdrawals"
                                ? "border-blue-600 text-blue-600"
                                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                        )}
                    >
                        <CreditCard className="h-4 w-4" />
                        Payout Queue
                        {pendingWithdrawalsCount > 0 && (
                            <span className="ml-1.5 px-2 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-800">
                                {pendingWithdrawalsCount}
                            </span>
                        )}
                    </button>

                    <button
                        onClick={() => setActiveTab("settings")}
                        className={cn(
                            "py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition",
                            activeTab === "settings"
                                ? "border-blue-600 text-blue-600"
                                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                        )}
                    >
                        <Sliders className="h-4 w-4" />
                        Commission Settings
                    </button>
                </nav>
            </div>

            {/* ═══════════════════════════════════════════════════════════════════
                TAB 1: AFFILIATES LIST & APPLICATIONS
               ═══════════════════════════════════════════════════════════════════ */}
            {activeTab === "affiliates" && (
                <div className="rounded-2xl bg-white shadow-sm border border-gray-100 overflow-hidden">
                    {/* Filter & Search Bar */}
                    <div className="p-4 border-b border-gray-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
                            {[
                                { key: "all", label: "All Affiliates" },
                                { key: "pending", label: `Pending (${pendingAffiliatesCount})` },
                                { key: "approved", label: "Approved" },
                                { key: "suspended", label: "Suspended" },
                                { key: "rejected", label: "Rejected" }
                            ].map((f) => (
                                <button
                                    key={f.key}
                                    onClick={() => {
                                        setAffiliateStatus(f.key);
                                        setAffiliatePage(1);
                                    }}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap",
                                        affiliateStatus === f.key
                                            ? "bg-gray-900 text-white"
                                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                    )}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full md:w-72">
                            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search by name, email, code..."
                                value={affiliateSearch}
                                onChange={(e) => setAffiliateSearch(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                        </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        {isLoading ? (
                            <div className="py-16 text-center text-gray-500">
                                <RefreshCw className="h-6 w-6 animate-spin mx-auto text-blue-600 mb-2" />
                                Loading affiliates...
                            </div>
                        ) : filteredAffiliates.length === 0 ? (
                            <div className="py-16 text-center text-gray-500">
                                <Users className="h-10 w-10 mx-auto text-gray-300 mb-2" />
                                <p className="font-medium text-gray-700">No affiliates found</p>
                                <p className="text-xs text-gray-400 mt-1">
                                    {affiliateStatus !== "all"
                                        ? `No affiliates currently with status "${affiliateStatus}".`
                                        : "No users have submitted affiliate applications yet."}
                                </p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm text-gray-600">
                                <thead className="bg-gray-50/75 text-xs uppercase font-semibold text-gray-500 border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-3.5">User</th>
                                        <th className="px-6 py-3.5">Status</th>
                                        <th className="px-6 py-3.5">Referrals</th>
                                        <th className="px-6 py-3.5">Earned (NGN / USD)</th>
                                        <th className="px-6 py-3.5">Withdrawn</th>
                                        <th className="px-6 py-3.5">Applied / Approved</th>
                                        <th className="px-6 py-3.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredAffiliates.map((aff) => {
                                        const user = aff.user || {};
                                        return (
                                            <tr key={aff._id} className="hover:bg-gray-50/50 transition">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
                                                            {(user.name || "A").charAt(0).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-gray-900">{user.name || "Anonymous"}</p>
                                                            <p className="text-xs text-gray-500">{user.email}</p>
                                                            {user.referralCode && (
                                                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded mt-0.5">
                                                                    code: {user.referralCode}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-6 py-4">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold capitalize",
                                                            aff.status === "approved" && "bg-green-100 text-green-800",
                                                            aff.status === "pending" && "bg-amber-100 text-amber-800",
                                                            aff.status === "suspended" && "bg-gray-100 text-gray-800",
                                                            aff.status === "rejected" && "bg-red-100 text-red-800"
                                                        )}
                                                    >
                                                        {aff.status}
                                                    </span>
                                                </td>

                                                <td className="px-6 py-4 font-medium text-gray-900">
                                                    {aff.stats?.totalReferredUsers || 0}
                                                </td>

                                                <td className="px-6 py-4">
                                                    <p className="text-xs font-semibold text-gray-900">
                                                        ₦{(aff.stats?.totalEarningsNGN || 0).toLocaleString()}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500">
                                                        ${(aff.stats?.totalEarningsUSD || 0).toFixed(2)}
                                                    </p>
                                                </td>

                                                <td className="px-6 py-4">
                                                    <p className="text-xs text-gray-700">
                                                        ₦{(aff.stats?.totalWithdrawnNGN || 0).toLocaleString()}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500">
                                                        ${(aff.stats?.totalWithdrawnUSD || 0).toFixed(2)}
                                                    </p>
                                                </td>

                                                <td className="px-6 py-4 text-xs text-gray-500">
                                                    {aff.approvedAt ? (
                                                        <div>
                                                            <p className="font-medium text-gray-900">
                                                                {new Date(aff.approvedAt).toLocaleDateString()}
                                                            </p>
                                                            <p className="text-[11px] text-gray-400">
                                                                by {aff.approvedBy?.name || "Admin"}
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        new Date(aff.createdAt).toLocaleDateString()
                                                    )}
                                                </td>

                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {aff.status === "pending" && (
                                                            <>
                                                                <button
                                                                    onClick={() => handleApproveAffiliate(aff._id)}
                                                                    disabled={actionLoading}
                                                                    title="Approve Affiliate"
                                                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition"
                                                                >
                                                                    <Check className="h-4 w-4" />
                                                                </button>
                                                                <button
                                                                    onClick={() =>
                                                                        setReasonModal({
                                                                            isOpen: true,
                                                                            type: "reject",
                                                                            id: aff._id,
                                                                            title: `Reject Application: ${user.name}`,
                                                                            label: "Rejection Reason (visible to applicant):"
                                                                        })
                                                                    }
                                                                    disabled={actionLoading}
                                                                    title="Reject Application"
                                                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition"
                                                                >
                                                                    <X className="h-4 w-4" />
                                                                </button>
                                                            </>
                                                        )}

                                                        {aff.status === "approved" && (
                                                            <button
                                                                onClick={() =>
                                                                    setReasonModal({
                                                                        isOpen: true,
                                                                        type: "suspend",
                                                                        id: aff._id,
                                                                        title: `Suspend Affiliate: ${user.name}`,
                                                                        label: "Suspension Reason:"
                                                                    })
                                                                }
                                                                disabled={actionLoading}
                                                                title="Suspend Affiliate"
                                                                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition"
                                                            >
                                                                <PauseCircle className="h-4 w-4" />
                                                            </button>
                                                        )}

                                                        {aff.status === "suspended" && (
                                                            <button
                                                                onClick={() => handleApproveAffiliate(aff._id)}
                                                                disabled={actionLoading}
                                                                title="Reactivate Affiliate"
                                                                className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition"
                                                            >
                                                                <Check className="h-4 w-4" />
                                                            </button>
                                                        )}

                                                        <button
                                                            onClick={() => handleViewAffiliate(aff._id)}
                                                            className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition"
                                                        >
                                                            <Eye className="mr-1 h-3.5 w-3.5" />
                                                            Details
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Pagination */}
                    {affiliateTotalPages > 1 && (
                        <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                            <span>
                                Showing {affiliates.length} of {affiliateTotal} affiliates
                            </span>
                            <div className="flex gap-1">
                                <button
                                    onClick={() => setAffiliatePage((p) => Math.max(1, p - 1))}
                                    disabled={affiliatePage <= 1}
                                    className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Previous
                                </button>
                                <span className="px-3 py-1.5 font-semibold text-gray-700">
                                    Page {affiliatePage} of {affiliateTotalPages}
                                </span>
                                <button
                                    onClick={() => setAffiliatePage((p) => Math.min(affiliateTotalPages, p + 1))}
                                    disabled={affiliatePage >= affiliateTotalPages}
                                    className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════
                TAB 2: PAYOUT REQUESTS QUEUE
               ═══════════════════════════════════════════════════════════════════ */}
            {activeTab === "withdrawals" && (
                <div className="rounded-2xl bg-white shadow-sm border border-gray-100 overflow-hidden">
                    {/* Status Tabs */}
                    <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            {[
                                { key: "pending", label: `Pending Payouts (${pendingWithdrawalsCount})` },
                                { key: "completed", label: "Completed" },
                                { key: "failed", label: "Rejected / Refunded" },
                                { key: "all", label: "All Payouts" }
                            ].map((s) => (
                                <button
                                    key={s.key}
                                    onClick={() => {
                                        setWithdrawalStatus(s.key);
                                        setWithdrawalPage(1);
                                    }}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-medium transition",
                                        withdrawalStatus === s.key
                                            ? "bg-purple-600 text-white shadow-sm"
                                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                    )}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        {isLoading ? (
                            <div className="py-16 text-center text-gray-500">
                                <RefreshCw className="h-6 w-6 animate-spin mx-auto text-purple-600 mb-2" />
                                Loading payout queue...
                            </div>
                        ) : withdrawals.length === 0 ? (
                            <div className="py-16 text-center text-gray-500">
                                <CreditCard className="h-10 w-10 mx-auto text-gray-300 mb-2" />
                                <p className="font-medium text-gray-700">No payout requests in this view</p>
                                <p className="text-xs text-gray-400 mt-1">
                                    When affiliates request external bank or crypto withdrawals, they will appear here.
                                </p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm text-gray-600">
                                <thead className="bg-gray-50/75 text-xs uppercase font-semibold text-gray-500 border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-3.5">Affiliate</th>
                                        <th className="px-6 py-3.5">Amount</th>
                                        <th className="px-6 py-3.5">Destination Details</th>
                                        <th className="px-6 py-3.5">Requested Date</th>
                                        <th className="px-6 py-3.5">Status</th>
                                        <th className="px-6 py-3.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {withdrawals.map((w) => {
                                        const p = w.metadata?.payoutDetails || {};
                                        const isBank = p.type === "bank" || w.currency === "NGN";
                                        return (
                                            <tr key={w._id} className="hover:bg-gray-50/50 transition">
                                                <td className="px-6 py-4">
                                                    <p className="font-semibold text-gray-900">{w.user?.name || "Affiliate"}</p>
                                                    <p className="text-xs text-gray-500">{w.user?.email}</p>
                                                </td>

                                                <td className="px-6 py-4">
                                                    <span className="text-base font-bold text-gray-900">
                                                        {w.currency === "NGN" ? "₦" : "$"}
                                                        {w.amount.toLocaleString()}
                                                    </span>
                                                    <span className="text-xs text-gray-400 ml-1">({w.currency})</span>
                                                </td>

                                                <td className="px-6 py-4">
                                                    {isBank ? (
                                                        <div className="space-y-1">
                                                            <div className="flex items-center gap-1.5 text-xs text-gray-800">
                                                                <Building2 className="h-3.5 w-3.5 text-emerald-600" />
                                                                <span className="font-semibold">{p.bankName || "Bank Transfer"}</span>
                                                                {p.bankCode && (
                                                                    <span className="text-gray-400 font-mono text-[10px]">
                                                                        ({p.bankCode})
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-mono text-xs font-bold text-gray-900 bg-gray-100 px-1.5 py-0.5 rounded">
                                                                    {p.accountNumber || "N/A"}
                                                                </span>
                                                                {p.accountNumber && (
                                                                    <button
                                                                        onClick={() =>
                                                                            copyToClipboard(p.accountNumber, `acct-${w._id}`)
                                                                        }
                                                                        title="Copy Account Number"
                                                                        className="text-gray-400 hover:text-gray-600"
                                                                    >
                                                                        {copiedKey === `acct-${w._id}` ? (
                                                                            <Check className="h-3.5 w-3.5 text-green-600" />
                                                                        ) : (
                                                                            <Copy className="h-3.5 w-3.5" />
                                                                        )}
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <p className="text-[11px] text-gray-500">{p.accountName}</p>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-1">
                                                            <div className="flex items-center gap-1.5 text-xs text-gray-800">
                                                                <Coins className="h-3.5 w-3.5 text-amber-600" />
                                                                <span className="font-semibold">
                                                                    {p.cryptoCurrency || "USDT"} ({p.network || "TRON TRC20"})
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-mono text-[11px] text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded truncate max-w-[200px]">
                                                                    {p.address || "N/A"}
                                                                </span>
                                                                {p.address && (
                                                                    <button
                                                                        onClick={() =>
                                                                            copyToClipboard(p.address, `addr-${w._id}`)
                                                                        }
                                                                        title="Copy Wallet Address"
                                                                        className="text-gray-400 hover:text-gray-600"
                                                                    >
                                                                        {copiedKey === `addr-${w._id}` ? (
                                                                            <Check className="h-3.5 w-3.5 text-green-600" />
                                                                        ) : (
                                                                            <Copy className="h-3.5 w-3.5" />
                                                                        )}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-6 py-4 text-xs text-gray-500">
                                                    {new Date(w.createdAt).toLocaleString()}
                                                </td>

                                                <td className="px-6 py-4">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize",
                                                            w.status === "completed" && "bg-green-100 text-green-800",
                                                            w.status === "pending" && "bg-purple-100 text-purple-800",
                                                            w.status === "failed" && "bg-red-100 text-red-800"
                                                        )}
                                                    >
                                                        {w.status}
                                                    </span>
                                                    {w.metadata?.reference && (
                                                        <p className="text-[10px] font-mono text-gray-400 mt-1 truncate max-w-[140px]">
                                                            Ref: {w.metadata.reference}
                                                        </p>
                                                    )}
                                                </td>

                                                <td className="px-6 py-4 text-right">
                                                    {w.status === "pending" ? (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                onClick={() => setPayoutModal({ isOpen: true, withdrawal: w })}
                                                                className="inline-flex items-center px-3 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition"
                                                            >
                                                                <Check className="mr-1 h-3.5 w-3.5" />
                                                                Mark Paid
                                                            </button>
                                                            <button
                                                                onClick={() =>
                                                                    setReasonModal({
                                                                        isOpen: true,
                                                                        type: "reject_withdrawal",
                                                                        id: w._id,
                                                                        title: `Reject Payout (${w.currency} ${w.amount})`,
                                                                        label: "Reason for rejection (funds will be refunded to affiliate):"
                                                                    })
                                                                }
                                                                className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition"
                                                            >
                                                                <X className="mr-1 h-3.5 w-3.5" />
                                                                Reject
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">
                                                            {w.completedAt
                                                                ? new Date(w.completedAt).toLocaleDateString()
                                                                : "Settled"}
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════
                TAB 3: COMMISSION SETTINGS
               ═══════════════════════════════════════════════════════════════════ */}
            {activeTab === "settings" && (
                <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-6 max-w-4xl space-y-8">
                    {/* Master Switch */}
                    <div className="flex items-center justify-between pb-6 border-b border-gray-100">
                        <div>
                            <h3 className="text-base font-semibold text-gray-900">Affiliate Programme Status</h3>
                            <p className="text-sm text-gray-500">
                                Enable or disable new affiliate applications and automatic commission tracking.
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.enabled}
                                onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                                className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                        </label>
                    </div>

                    {/* Deposit Commission Rules */}
                    <div className="space-y-4">
                        <div>
                            <h3 className="text-sm font-bold uppercase tracking-wider text-gray-800">
                                💰 Deposit Commission
                            </h3>
                            <p className="text-xs text-gray-500">
                                Affiliates earn this percentage on every successful deposit made by their referred users.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Commission Percentage (%)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={settings.depositCommissionPct}
                                    onChange={(e) =>
                                        setSettings({ ...settings, depositCommissionPct: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Max Cap per Deposit (NGN)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={settings.maxDepositCommissionNGN}
                                    onChange={(e) =>
                                        setSettings({ ...settings, maxDepositCommissionNGN: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Max Cap per Deposit (USD)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={settings.maxDepositCommissionUSD}
                                    onChange={(e) =>
                                        setSettings({ ...settings, maxDepositCommissionUSD: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Purchase Commission Rules */}
                    <div className="space-y-4 pt-4 border-t border-gray-100">
                        <div>
                            <h3 className="text-sm font-bold uppercase tracking-wider text-gray-800">
                                🛒 First 3 Purchases Commission
                            </h3>
                            <p className="text-xs text-gray-500">
                                Affiliates earn this percentage on the first 3 purchases (numbers, eSIMs, proxies) of each referral.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-0.5">
                                    Purchase Commission (% of Net Profit)
                                </label>
                                <p className="text-[11px] text-gray-400 mb-1">Applied to platform margin on 1st 3 completed purchases</p>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={settings.purchaseCommissionPct}
                                    onChange={(e) =>
                                        setSettings({ ...settings, purchaseCommissionPct: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Max Cap per Purchase (NGN)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={settings.maxPurchaseCommissionNGN}
                                    onChange={(e) =>
                                        setSettings({ ...settings, maxPurchaseCommissionNGN: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Max Cap per Purchase (USD)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={settings.maxPurchaseCommissionUSD}
                                    onChange={(e) =>
                                        setSettings({ ...settings, maxPurchaseCommissionUSD: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Minimum Thresholds */}
                    <div className="space-y-4 pt-4 border-t border-gray-100">
                        <div>
                            <h3 className="text-sm font-bold uppercase tracking-wider text-gray-800">
                                ⚖️ Thresholds & Limits
                            </h3>
                            <p className="text-xs text-gray-500">
                                Controls minimum user actions required to trigger commissions or request external payouts.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Min Deposit (NGN)</label>
                                <input
                                    type="number"
                                    value={settings.minDepositNGN}
                                    onChange={(e) => setSettings({ ...settings, minDepositNGN: Number(e.target.value) })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Min Deposit (USD)</label>
                                <input
                                    type="number"
                                    value={settings.minDepositUSD}
                                    onChange={(e) => setSettings({ ...settings, minDepositUSD: Number(e.target.value) })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Min Withdrawal (NGN)</label>
                                <input
                                    type="number"
                                    value={settings.minWithdrawalNGN}
                                    onChange={(e) =>
                                        setSettings({ ...settings, minWithdrawalNGN: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Min Withdrawal (USD)</label>
                                <input
                                    type="number"
                                    value={settings.minWithdrawalUSD}
                                    onChange={(e) =>
                                        setSettings({ ...settings, minWithdrawalUSD: Number(e.target.value) })
                                    }
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                        <button
                            onClick={handleSaveSettings}
                            disabled={settingsSaving}
                            className="inline-flex items-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-sm transition disabled:opacity-50"
                        >
                            {settingsSaving ? (
                                <>
                                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                    Saving Settings...
                                </>
                            ) : (
                                "Save Affiliate Rules"
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════
                MODAL: SINGLE AFFILIATE FULL DETAILS & EARNINGS
               ═══════════════════════════════════════════════════════════════════ */}
            {selectedAffiliateId && affiliateDetail && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100">
                        {/* Modal Header */}
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                    {affiliateDetail.affiliate?.user?.name || "Affiliate Details"}
                                </h3>
                                <p className="text-xs text-gray-500">
                                    {affiliateDetail.affiliate?.user?.email} • Code:{" "}
                                    <span className="font-mono text-blue-600">
                                        {affiliateDetail.affiliate?.user?.referralCode}
                                    </span>
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    setSelectedAffiliateId(null);
                                    setAffiliateDetail(null);
                                }}
                                className="text-gray-400 hover:text-gray-600 p-1"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 space-y-6">
                            {/* Balances & Stats Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-100">
                                    <span className="text-[11px] font-medium text-blue-700">NGN Balance</span>
                                    <p className="text-base font-bold text-blue-900 mt-0.5">
                                        ₦{(affiliateDetail.affiliate?.user?.affiliateBalance?.ngn || 0).toLocaleString()}
                                    </p>
                                </div>
                                <div className="bg-purple-50/70 p-3 rounded-xl border border-purple-100">
                                    <span className="text-[11px] font-medium text-purple-700">USD Balance</span>
                                    <p className="text-base font-bold text-purple-900 mt-0.5">
                                        ${(affiliateDetail.affiliate?.user?.affiliateBalance?.usd || 0).toFixed(2)}
                                    </p>
                                </div>
                                <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-100">
                                    <span className="text-[11px] font-medium text-emerald-700">Total Referred</span>
                                    <p className="text-base font-bold text-emerald-900 mt-0.5">
                                        {affiliateDetail.referredCount || 0} users
                                    </p>
                                </div>
                                <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-100">
                                    <span className="text-[11px] font-medium text-amber-700">Total Withdrawn</span>
                                    <p className="text-base font-bold text-amber-900 mt-0.5">
                                        ₦{(affiliateDetail.affiliate?.stats?.totalWithdrawnNGN || 0).toLocaleString()}
                                    </p>
                                </div>
                            </div>

                            {/* Pitch / Message */}
                            {affiliateDetail.affiliate?.applicationMessage && (
                                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                                    <p className="text-xs font-semibold text-gray-700 mb-1">
                                        Application Statement / Promotion Strategy:
                                    </p>
                                    <p className="text-sm text-gray-800 italic">
                                        "{affiliateDetail.affiliate.applicationMessage}"
                                    </p>
                                </div>
                            )}

                            {/* Payout Information */}
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                    Configured Payout Destination
                                </h4>
                                {affiliateDetail.affiliate?.payoutDetails ? (
                                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-2 text-xs">
                                        {affiliateDetail.affiliate.payoutDetails.type === "bank" ? (
                                            <>
                                                <p className="font-semibold text-gray-900">
                                                    🏦 Bank: {affiliateDetail.affiliate.payoutDetails.bankName} (Code:{" "}
                                                    {affiliateDetail.affiliate.payoutDetails.bankCode})
                                                </p>
                                                <p className="text-gray-700 font-mono">
                                                    Account Number: {affiliateDetail.affiliate.payoutDetails.accountNumber}
                                                </p>
                                                <p className="text-gray-700">
                                                    Account Name: {affiliateDetail.affiliate.payoutDetails.accountName}
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <p className="font-semibold text-gray-900">
                                                    🪙 Crypto: {affiliateDetail.affiliate.payoutDetails.cryptoCurrency} (
                                                    {affiliateDetail.affiliate.payoutDetails.network})
                                                </p>
                                                <p className="text-gray-700 font-mono break-all">
                                                    Wallet: {affiliateDetail.affiliate.payoutDetails.address}
                                                </p>
                                            </>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-xs text-gray-400 italic">No payout details configured yet.</p>
                                )}
                            </div>

                            {/* Recent Commission Transactions */}
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                    Recent Commission Transactions ({affiliateDetail.recentEarnings?.length || 0})
                                </h4>
                                <div className="max-h-60 overflow-y-auto border border-gray-100 rounded-xl">
                                    {affiliateDetail.recentEarnings && affiliateDetail.recentEarnings.length > 0 ? (
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-gray-50 text-gray-500 font-medium">
                                                <tr>
                                                    <th className="px-3 py-2">Event</th>
                                                    <th className="px-3 py-2">Referred User</th>
                                                    <th className="px-3 py-2">Source Amount</th>
                                                    <th className="px-3 py-2">Commission</th>
                                                    <th className="px-3 py-2">Date</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {affiliateDetail.recentEarnings.map((e: any) => (
                                                    <tr key={e._id} className="hover:bg-gray-50">
                                                        <td className="px-3 py-2 font-semibold capitalize text-gray-800">
                                                            {e.event.replace("_", " ")}
                                                        </td>
                                                        <td className="px-3 py-2 text-gray-600">{e.referee?.email}</td>
                                                        <td className="px-3 py-2 text-gray-600">
                                                            {e.sourceCurrency} {e.sourceAmount}
                                                        </td>
                                                        <td className="px-3 py-2 font-bold text-emerald-600">
                                                            +{e.commissionCurrency} {e.commissionAmount}
                                                        </td>
                                                        <td className="px-3 py-2 text-gray-400">
                                                            {new Date(e.createdAt).toLocaleDateString()}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <div className="p-6 text-center text-xs text-gray-400">
                                            No commission events recorded yet.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between sticky bottom-0">
                            <span className="text-xs text-gray-400">Status: {affiliateDetail.affiliate?.status}</span>
                            <div className="flex gap-2">
                                {affiliateDetail.affiliate?.status === "pending" && (
                                    <>
                                        <button
                                            onClick={() => handleApproveAffiliate(affiliateDetail.affiliate._id)}
                                            className="px-4 py-2 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-xl"
                                        >
                                            Approve Affiliate
                                        </button>
                                        <button
                                            onClick={() =>
                                                setReasonModal({
                                                    isOpen: true,
                                                    type: "reject",
                                                    id: affiliateDetail.affiliate._id,
                                                    title: "Reject Affiliate Application",
                                                    label: "Rejection Reason:"
                                                })
                                            }
                                            className="px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl"
                                        >
                                            Reject
                                        </button>
                                    </>
                                )}
                                {affiliateDetail.affiliate?.status === "approved" && (
                                    <button
                                        onClick={() =>
                                            setReasonModal({
                                                isOpen: true,
                                                type: "suspend",
                                                id: affiliateDetail.affiliate._id,
                                                title: "Suspend Affiliate Account",
                                                label: "Suspension Reason:"
                                            })
                                        }
                                        className="px-4 py-2 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-xl"
                                    >
                                        Suspend Account
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════
                MODAL: ACTION REASON PROMPT (Suspend / Reject / Reject Payout)
               ═══════════════════════════════════════════════════════════════════ */}
            {reasonModal?.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-gray-900">{reasonModal.title}</h3>
                            <button onClick={() => setReasonModal(null)} className="text-gray-400 hover:text-gray-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">{reasonModal.label}</label>
                            <textarea
                                rows={3}
                                value={reasonText}
                                onChange={(e) => setReasonText(e.target.value)}
                                placeholder="Enter note or reason..."
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setReasonModal(null)}
                                className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmReasonAction}
                                disabled={actionLoading}
                                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm disabled:opacity-50"
                            >
                                {actionLoading ? "Processing..." : "Confirm Action"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════
                MODAL: COMPLETE PAYOUT WITH REFERENCE / RECEIPT
               ═══════════════════════════════════════════════════════════════════ */}
            {payoutModal?.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-gray-900">Complete Payout Transfer</h3>
                            <button onClick={() => setPayoutModal(null)} className="text-gray-400 hover:text-gray-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="bg-purple-50 p-4 rounded-xl border border-purple-100 space-y-1 text-xs">
                            <p className="text-purple-900 font-semibold">
                                Affiliate: {payoutModal.withdrawal.user?.name} ({payoutModal.withdrawal.user?.email})
                            </p>
                            <p className="text-purple-800 font-bold text-sm">
                                Payout Amount: {payoutModal.withdrawal.currency} {payoutModal.withdrawal.amount.toLocaleString()}
                            </p>
                            <p className="text-purple-700 mt-1">
                                Confirm that you have transferred the funds via Bank Transfer or Crypto before completing this step.
                            </p>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                Payment Reference / Bank Session ID / TX Hash (Optional)
                            </label>
                            <input
                                type="text"
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder="e.g. 000013248929 or 0x7b84..."
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setPayoutModal(null)}
                                className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCompletePayout}
                                disabled={actionLoading}
                                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm disabled:opacity-50"
                            >
                                {actionLoading ? "Completing..." : "Confirm Payout Settled"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function AffiliatesPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
                <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading affiliate program...</p>
            </div>
        }>
            <AffiliatesContent />
        </Suspense>
    );
}
