"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft, User, DollarSign, Ban, CheckCircle2, Shield, Calendar,
    Skull, RefreshCw, Copy, Check, ExternalLink, AlertTriangle, AlertCircle,
    Lock, Unlock, Smartphone, Globe, CreditCard, Sparkles, Terminal,
    Activity, ArrowUpRight, ArrowDownLeft, ShieldCheck, ShieldAlert,
    Key, UserCheck, UserX, Trash2, ChevronRight, ArrowRight, Crown, Layers, Flame, FileText,
    XCircle, Clock, Zap, Percent, Sliders, Eye, Share2, HelpCircle, Mail
} from "lucide-react";
import { api } from "@/lib/api";
import { formatCurrency, cn } from "@/lib/utils";
import { StatCard } from "@/components/StatCard";
import { AdminUserVirtualAccountCard } from "@/components/AdminUserVirtualAccountCard";
import { PlatformSourceBadge } from "@/components/PlatformSourceBadge";

type TabType = "overview" | "wallet" | "developer" | "fraud";

export default function UserDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const userId = params?.id as string;

    const [user, setUser] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabType>("overview");

    // Copy to clipboard state
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    // Balance Adjustment Modal / Form State
    const [balanceModalOpen, setBalanceModalOpen] = useState(false);
    const [balanceAmount, setBalanceAmount] = useState("");
    const [balanceType, setBalanceType] = useState<"add" | "deduct">("add");
    const [balanceReason, setBalanceReason] = useState("");
    const [isUpdatingBalance, setIsUpdatingBalance] = useState(false);

    // Status Change Modal State
    const [statusModalOpen, setStatusModalOpen] = useState(false);
    const [newStatus, setNewStatus] = useState<"active" | "suspended" | "banned">("active");
    const [statusReason, setStatusReason] = useState("");
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    // Delete Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);

    // Telecom Credits Refund State
    const [isRefundingCredits, setIsRefundingCredits] = useState(false);
    const [creditRefundReason, setCreditRefundReason] = useState("");

    // Pricing Discount State
    const [pricingDiscount, setPricingDiscount] = useState<number>(0);
    const [isUpdatingPricing, setIsUpdatingPricing] = useState(false);

    // Card Access & Payment Overrides
    const [cardAccess, setCardAccess] = useState<boolean | null>(null);
    const [fiatOverride, setFiatOverride] = useState<boolean | null>(null);
    const [cryptoOverride, setCryptoOverride] = useState<boolean | null>(null);
    const [isSavingOverrides, setIsSavingOverrides] = useState(false);

    const [tempPassModalOpen, setTempPassModalOpen] = useState(false);
    const [tempPassReason, setTempPassReason] = useState("");
    const [isIssuingTempPass, setIsIssuingTempPass] = useState(false);
    const [issuedTempPass, setIssuedTempPass] = useState<null | {
        password: string;
        email: string;
        expiresAt: string;
        ttlMinutes: number;
        maxUses: number;
    }>(null);

    // Fraud Trap (Honeypot) state
    const [trap, setTrap] = useState<any>(null);
    const [trapLoading, setTrapLoading] = useState(true);
    const [trapForm, setTrapForm] = useState({
        isActive: false,
        triggerAmount: "",
        currency: "NGN",
        adminNote: "",
    });
    const [trapSaving, setTrapSaving] = useState(false);

    // Send Full Account Data Export state
    const [exportPanelOpen, setExportPanelOpen] = useState(false);
    const [exportEmail, setExportEmail] = useState("");
    const [exportFormat, setExportFormat] = useState<"pdf" | "csv" | "json" | "both">("pdf");
    const [isSendingExport, setIsSendingExport] = useState(false);
    const [exportFeedback, setExportFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Fetch user & stats
    const fetchUserData = useCallback(async () => {
        if (!userId) return;
        setIsLoading(true);
        try {
            const res = await api.get(`/api/admin/users/${userId}`);
            setUser(res.user);
            setStats(res.stats);
            setPricingDiscount(res.user?.pricingDiscount ?? 0);
            setCardAccess(res.user?.cardAccessOverride ?? null);
            setFiatOverride(res.user?.paymentMethodOverrides?.fiat ?? null);
            setCryptoOverride(res.user?.paymentMethodOverrides?.crypto ?? null);
        } catch (error) {
            console.error("Failed to fetch user:", error);
        } finally {
            setIsLoading(false);
        }
    }, [userId]);

    // Fetch fraud trap status separately
    const fetchTrapData = useCallback(async () => {
        if (!userId) return;
        setTrapLoading(true);
        try {
            const res = await api.get(`/api/admin/users/${userId}/fraud-trap`);
            setTrap(res.trap);
            setTrapForm({
                isActive: res.trap?.isActive || false,
                triggerAmount: res.trap?.triggerAmount?.toString() || "",
                currency: res.trap?.currency || user?.currency || "NGN",
                adminNote: res.trap?.adminNote || "",
            });
        } catch {
            setTrap(null);
        } finally {
            setTrapLoading(false);
        }
    }, [userId, user?.currency]);

    useEffect(() => {
        fetchUserData();
    }, [fetchUserData]);

    useEffect(() => {
        if (userId) {
            fetchTrapData();
        }
    }, [userId, fetchTrapData]);

    const handleCopy = (text: string, key: string) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    const openExportPanel = () => {
        if (!user) return;
        setExportEmail(user.email || "");
        setExportFormat("pdf");
        setExportFeedback(null);
        setExportPanelOpen((prev) => !prev);
    };

    const handleSendAccountData = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        const trimmed = exportEmail.trim();
        if (!trimmed) return;

        setIsSendingExport(true);
        setExportFeedback(null);
        try {
            const res = await api.post(`/api/admin/users/${user._id}/send-account-data`, {
                recipientEmail: trimmed,
                format: exportFormat
            });
            setExportFeedback({
                type: "success",
                text: res?.message || `Account data & activity report (${exportFormat.toUpperCase()}) sent to ${trimmed}.`
            });
            setExportPanelOpen(false);
        } catch (err: any) {
            setExportFeedback({
                type: "error",
                text: err?.response?.data?.message || err?.message || "Failed to send account data email."
            });
        } finally {
            setIsSendingExport(false);
        }
    };

    // Update Status
    const handleSaveStatus = async () => {
        if (!user) return;
        setIsUpdatingStatus(true);
        try {
            await api.put(`/api/admin/users/${user._id}/status`, {
                status: newStatus,
                reason: statusReason.trim() || undefined,
            });
            setUser((prev: any) => ({
                ...prev,
                status: newStatus,
                statusReason: newStatus === "active" ? "" : statusReason.trim(),
                failedLoginAttempts: newStatus === "active" ? 0 : prev.failedLoginAttempts
            }));
            setStatusModalOpen(false);
            setStatusReason("");
            alert(`User status successfully changed to ${newStatus.toUpperCase()}`);
        } catch (error: any) {
            alert(error.message || "Failed to update status");
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    const handleIssueTempPassword = async () => {
        if (!user) return;
        setIsIssuingTempPass(true);
        try {
            const res = await api.post(`/api/admin/users/${user._id}/temp-password`, {
                ttlMinutes: 60,
                maxUses: 5,
                reason: tempPassReason.trim() || "Admin panel temp password",
            });
            setIssuedTempPass({
                password: res.password,
                email: res.email || user.email,
                expiresAt: res.expiresAt,
                ttlMinutes: res.ttlMinutes,
                maxUses: res.maxUses,
            });
        } catch (error: any) {
            alert(error.message || "Failed to generate temp password");
        } finally {
            setIsIssuingTempPass(false);
        }
    };

    const handleRevokeTempPasswords = async () => {
        if (!user) return;
        if (!confirm("Revoke all active temp passwords for this user?")) return;
        try {
            const res = await api.delete(`/api/admin/users/${user._id}/temp-password`);
            setIssuedTempPass(null);
            alert(res.message || "Temp passwords revoked");
        } catch (error: any) {
            alert(error.message || "Failed to revoke temp passwords");
        }
    };

    // Balance Adjustment
    const handleSaveBalance = async () => {
        if (!user || !balanceAmount || isNaN(Number(balanceAmount)) || Number(balanceAmount) <= 0) {
            alert("Please enter a valid amount greater than 0");
            return;
        }

        setIsUpdatingBalance(true);
        try {
            await api.put(`/api/admin/users/${user._id}/balance`, {
                amount: Number(balanceAmount),
                type: balanceType,
                reason: balanceReason.trim() || `Admin manual ${balanceType}`,
            });

            // Refetch fresh data
            await fetchUserData();
            setBalanceModalOpen(false);
            setBalanceAmount("");
            setBalanceReason("");
            alert(`Successfully ${balanceType === "add" ? "credited" : "debited"} user wallet.`);
        } catch (error: any) {
            alert(error.message || "Failed to update balance");
        } finally {
            setIsUpdatingBalance(false);
        }
    };

    // Telecom Credits Refund
    const handleRefundTelecomCredits = async () => {
        if (!user || (user.balances?.credits || 0) <= 0) return;
        if (!confirm(`Are you sure you want to refund all ${user.balances.credits} telecom credits back to the user's primary wallet?`)) return;

        setIsRefundingCredits(true);
        try {
            const res = await api.post(`/api/admin/users/${user._id}/refund-telecom-credits`, {
                amount: "all",
                reason: creditRefundReason.trim() || "Admin refunded telecom credits to wallet",
            });
            alert(res.message || "Telecom credits refunded successfully.");
            await fetchUserData();
            setCreditRefundReason("");
        } catch (error: any) {
            alert(error.message || "Failed to refund telecom credits");
        } finally {
            setIsRefundingCredits(false);
        }
    };

    // Rental API status update
    const handleRentalApiStatusChange = async (status: string) => {
        if (!user) return;
        if (!confirm(`Change Rental API Status to "${status.toUpperCase()}"?`)) return;

        try {
            await api.put(`/api/admin/users/${user._id}/rental-api-status`, { status });
            setUser((prev: any) => ({
                ...prev,
                developerSettings: {
                    ...(prev.developerSettings || {}),
                    rentalApiStatus: status,
                },
            }));
            alert(`Rental API status updated to ${status}`);
        } catch (err: any) {
            alert(err.message || "Failed to update rental API status");
        }
    };

    // Save Pricing Discount
    const handleSavePricingDiscount = async () => {
        if (!user) return;
        setIsUpdatingPricing(true);
        try {
            await api.put(`/api/admin/users/${user._id}/pricing`, { discount: Number(pricingDiscount) });
            setUser((prev: any) => ({ ...prev, pricingDiscount: Number(pricingDiscount) }));
            alert("Pricing discount updated successfully");
        } catch (err: any) {
            alert(err.message || "Failed to update pricing");
        } finally {
            setIsUpdatingPricing(false);
        }
    };

    // Save Overrides
    const handleSaveOverrides = async () => {
        if (!user) return;
        setIsSavingOverrides(true);
        try {
            // Save card access
            await api.put(`/api/admin/users/${user._id}/card-access`, { access: cardAccess });
            // Save payment method overrides
            await api.put(`/api/admin/users/${user._id}/payment-overrides`, {
                fiat: fiatOverride,
                crypto: cryptoOverride,
            });
            setUser((prev: any) => ({
                ...prev,
                cardAccessOverride: cardAccess,
                paymentMethodOverrides: {
                    fiat: fiatOverride,
                    crypto: cryptoOverride,
                },
            }));
            alert("Payment and virtual card overrides saved successfully.");
        } catch (err: any) {
            alert(err.message || "Failed to save overrides");
        } finally {
            setIsSavingOverrides(false);
        }
    };

    // Fraud Trap save
    const handleSaveTrap = async () => {
        if (!trapForm.triggerAmount || isNaN(Number(trapForm.triggerAmount))) {
            return alert("Please enter a valid trigger amount.");
        }
        setTrapSaving(true);
        try {
            const res = await api.post(`/api/admin/users/${user._id}/fraud-trap`, {
                isActive: trapForm.isActive,
                triggerAmount: Number(trapForm.triggerAmount),
                currency: trapForm.currency,
                adminNote: trapForm.adminNote,
            });
            setTrap(res.trap);
            alert(`✅ Fraud trap ${trapForm.isActive ? "armed" : "updated"} successfully.`);
        } catch (e: any) {
            alert("Failed to save trap: " + e.message);
        } finally {
            setTrapSaving(false);
        }
    };

    // Fraud Trap reset
    const handleResetTrap = async () => {
        if (!confirm("Reset accumulated spend and de-flag this user? The trap will remain armed.")) return;
        setTrapSaving(true);
        try {
            const res = await api.post(`/api/admin/users/${user._id}/fraud-trap`, {
                resetAccumulated: true,
            });
            setTrap(res.trap);
            alert("✅ Trap reset. Accumulated spend is now 0.");
        } catch (e: any) {
            alert("Failed to reset: " + e.message);
        } finally {
            setTrapSaving(false);
        }
    };

    // Deletion Request Handling
    const handleApproveDeletion = async () => {
        if (!confirm("Are you sure you want to approve this soft deletion? The user will be banned and unable to log in.")) return;
        try {
            await api.post(`/api/admin/users/${user._id}/approve-deletion`, {});
            alert("Deletion approved.");
            fetchUserData();
        } catch (err: any) {
            alert(err.message || "Failed to approve deletion");
        }
    };

    const handleRejectDeletion = async () => {
        if (!confirm("Are you sure you want to reject this request? The account will remain active.")) return;
        try {
            await api.post(`/api/admin/users/${user._id}/reject-deletion`, {});
            alert("Deletion rejected.");
            fetchUserData();
        } catch (err: any) {
            alert(err.message || "Failed to reject deletion");
        }
    };

    // Permanent hard delete
    const handlePermanentDelete = async () => {
        if (!user) return;
        if (deleteConfirmText.toLowerCase() !== user.email.toLowerCase()) {
            alert(`Please type "${user.email}" to confirm deletion.`);
            return;
        }

        setIsDeleting(true);
        try {
            await api.delete(`/api/admin/users/${user._id}`);
            alert("User and all associated data permanently deleted.");
            router.push("/users");
        } catch (err: any) {
            alert(err.message || "Failed to delete user");
            setIsDeleting(false);
        }
    };

    // Calculated refund percentage
    const refundRatio = useMemo(() => {
        if (!stats?.grossSpent || stats.grossSpent <= 0) return 0;
        return Math.min(100, (stats.totalRefunded / stats.grossSpent) * 100);
    }, [stats]);

    if (isLoading) {
        return (
            <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4">
                <div className="relative">
                    <div className="w-12 h-12 rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
                    <Sparkles className="w-4 h-4 text-indigo-500 absolute inset-0 m-auto animate-pulse" />
                </div>
                <p className="text-sm font-medium text-gray-500">Loading comprehensive user dossier...</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="p-12 text-center max-w-md mx-auto">
                <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-rose-100">
                    <UserX className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">User Not Found</h2>
                <p className="text-sm text-gray-500 mb-6">The specified user ID does not exist or has been permanently removed.</p>
                <Link
                    href="/users"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors shadow-sm"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to All Users
                </Link>
            </div>
        );
    }

    const primaryCurrency = user.currency || "NGN";
    const primaryBalanceAmount = primaryCurrency === "NGN" ? (user.balances?.ngn ?? user.balance ?? 0) : (user.balances?.usd ?? 0);
    const secondaryBalanceAmount = primaryCurrency === "NGN" ? (user.balances?.usd ?? 0) : (user.balances?.ngn ?? 0);
    const secondaryCurrency = primaryCurrency === "NGN" ? "USD" : "NGN";

    return (
        <div className="space-y-6 pb-16">
            {/* Top Navigation & Breadcrumbs */}
            {exportFeedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between gap-2",
                    exportFeedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    <span>{exportFeedback.text}</span>
                    <button type="button" onClick={() => setExportFeedback(null)} className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer">
                        Dismiss
                    </button>
                </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/users"
                        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors shrink-0"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            <Link href="/users" className="hover:text-indigo-600 transition-colors">Users</Link>
                            <span>/</span>
                            <span className="text-gray-700">Dossier</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                                {user.name || "Unnamed User"}
                            </h1>
                            <button
                                onClick={() => handleCopy(user._id, "header-id")}
                                className="inline-flex items-center gap-1 font-mono text-[11px] text-gray-500 bg-gray-100 hover:bg-gray-200 px-2 py-0.5 rounded-lg transition-colors"
                                title="Click to copy ID"
                            >
                                #{user._id.slice(0, 8)}...
                                {copiedKey === "header-id" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-gray-400" />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Quick Action Ribbon */}
                <div className="flex items-center flex-wrap gap-2.5">
                    {/* View Transactions Link */}
                    <Link
                        href={`/transactions?search=${encodeURIComponent(user.email || user._id)}`}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white text-gray-700 text-xs font-bold hover:bg-gray-50 hover:border-gray-300 transition-colors"
                    >
                        <Activity className="w-3.5 h-3.5 text-indigo-600" />
                        Audit Ledger
                        <ExternalLink className="w-3 h-3 text-gray-400" />
                    </Link>

                    {/* Send Account Data Email Trigger */}
                    <button
                        type="button"
                        disabled={isSendingExport}
                        onClick={openExportPanel}
                        className={cn(
                            "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer",
                            exportPanelOpen ? "bg-blue-600 text-white" : "bg-white text-blue-700 hover:bg-blue-50"
                        )}
                        title="Generate full account data & activity report and email to user"
                    >
                        <Mail className={cn("w-3.5 h-3.5", exportPanelOpen ? "text-white" : "text-blue-600")} />
                        {isSendingExport ? "Sending..." : "Send Account Data"}
                    </button>

                    {/* Adjust Balance Trigger */}
                    <button
                        onClick={() => {
                            setBalanceModalOpen(true);
                            setBalanceType("add");
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-emerald-200/80 text-emerald-700 text-xs font-bold hover:bg-emerald-50 hover:border-emerald-300 transition-colors"
                    >
                        <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                        Adjust Funds
                    </button>

                    {/* Manage Status Trigger */}
                    <button
                        onClick={() => {
                            setNewStatus(user.status || "active");
                            setStatusReason(user.statusReason || "");
                            setStatusModalOpen(true);
                        }}
                        className={cn(
                            "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors",
                            user.status === "active"
                                ? "bg-white border-amber-200 text-amber-700 hover:bg-amber-50"
                                : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                        )}
                    >
                        {user.status === "active" ? <Ban className="w-3.5 h-3.5 text-amber-600" /> : <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                        {user.status === "active" ? "Change Status" : "Re-Activate User"}
                    </button>

                    <button
                        onClick={() => {
                            setIssuedTempPass(null);
                            setTempPassReason("");
                            setTempPassModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-indigo-200/80 text-indigo-700 text-xs font-bold hover:bg-indigo-50 hover:border-indigo-300 transition-colors"
                    >
                        <Key className="w-3.5 h-3.5 text-indigo-600" />
                        Temp Password
                    </button>

                    {/* Refresh Data */}
                    <button
                        onClick={fetchUserData}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors"
                        title="Reload user details"
                    >
                        <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin text-indigo-600")} />
                    </button>
                </div>
            </div>

            {/* Deletion Request Alert Banner (If pending) */}
            {exportPanelOpen && (
                <form onSubmit={handleSendAccountData} className="rounded-2xl bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900">Send Account Data &amp; Activity Report</h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Exports profile, virtual accounts, transactions, numbers, orders, API keys metadata, and login history (secrets excluded).
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setExportPanelOpen(false)}
                            className="text-xs font-medium text-gray-500 hover:text-gray-900 cursor-pointer"
                        >
                            Close
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Recipient email</label>
                            <input
                                type="email"
                                required
                                value={exportEmail}
                                onChange={(e) => setExportEmail(e.target.value)}
                                placeholder="user@example.com"
                                className="w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:bg-gray-100"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">Output format</label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {[
                                    { id: "pdf", label: "PDF" },
                                    { id: "csv", label: "CSV" },
                                    { id: "json", label: "JSON" },
                                    { id: "both", label: "PDF + JSON" }
                                ].map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setExportFormat(opt.id as any)}
                                        className={cn(
                                            "px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                                            exportFormat === opt.id
                                                ? "bg-gray-900 text-white"
                                                : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                                        )}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setExportPanelOpen(false)}
                            className="px-4 py-2 rounded-xl text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSendingExport}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                            {isSendingExport ? "Generating & Sending..." : `Send ${exportFormat === "both" ? "PDF + JSON" : exportFormat.toUpperCase()} Report`}
                        </button>
                    </div>
                </form>
            )}

            {user.accountDeletion?.status === "pending" && (
                <div className="rounded-2xl border border-rose-300 bg-rose-50/90 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-xl bg-rose-100 text-rose-700 shrink-0">
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-rose-950">Account Deletion Requested</h4>
                            <p className="text-xs text-rose-700 mt-0.5">
                                User requested account deletion on {user.accountDeletion?.requestedAt ? new Date(user.accountDeletion.requestedAt).toLocaleString() : "recently"}.
                                {user.accountDeletion?.reason && <span className="italic block mt-0.5 font-medium">"{user.accountDeletion.reason}"</span>}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={handleApproveDeletion}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors"
                        >
                            Approve Deletion
                        </button>
                        <button
                            onClick={handleRejectDeletion}
                            className="px-3.5 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-700 text-xs font-bold hover:bg-rose-50 transition-colors"
                        >
                            Reject
                        </button>
                    </div>
                </div>
            )}

            {/* Profile Hero Header Card */}
            <div className="bg-white rounded-2xl p-6 relative overflow-hidden">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    {/* Left: Avatar & Identity Details */}
                    <div className="flex items-start sm:items-center gap-4">
                        {user.googleProfilePicture ? (
                            <img
                                src={user.googleProfilePicture}
                                alt={user.name}
                                className="w-16 h-16 rounded-2xl object-cover border-2 border-indigo-100 shrink-0"
                            />
                        ) : (
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center font-black text-2xl shadow-md shrink-0">
                                {user.name ? user.name.slice(0, 2).toUpperCase() : "U"}
                            </div>
                        )}

                        <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center flex-wrap gap-2">
                                <h2 className="text-xl font-black text-gray-900 tracking-tight truncate">
                                    {user.name || "No Name Provided"}
                                </h2>

                                {/* Status Badge */}
                                <span className={cn(
                                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border",
                                    user.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                    user.status === "banned" ? "bg-rose-50 text-rose-700 border-rose-200" :
                                    "bg-amber-50 text-amber-700 border-amber-200"
                                )}>
                                    <span className={cn(
                                        "w-1.5 h-1.5 rounded-full",
                                        user.status === "active" ? "bg-emerald-500" :
                                        user.status === "banned" ? "bg-rose-500" : "bg-amber-500"
                                    )} />
                                    {user.status?.toUpperCase() || "ACTIVE"}
                                </span>

                                {/* Role Badge */}
                                <span className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                    user.role === "superadmin" ? "bg-amber-50 text-amber-800 border-amber-200" :
                                    user.role === "admin" ? "bg-purple-50 text-purple-700 border-purple-200" :
                                    "bg-indigo-50 text-indigo-700 border-indigo-200"
                                )}>
                                    {user.role === "superadmin" && <Crown className="w-3 h-3 text-amber-600" />}
                                    {user.role?.toUpperCase() || "USER"}
                                </span>

                                {/* Email Verified */}
                                {user.isVerified ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                        <CheckCircle2 className="w-3 h-3 text-blue-600" />
                                        VERIFIED EMAIL
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                        <AlertCircle className="w-3 h-3 text-amber-600" />
                                        UNVERIFIED
                                    </span>
                                )}

                                {/* Fraud Trap Monitor Pill */}
                                {trap?.isActive && (
                                    <span className={cn(
                                        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border",
                                        trap.isFullyFlagged
                                            ? "bg-rose-100 text-rose-800 border-rose-300 animate-pulse"
                                            : "bg-orange-100 text-orange-800 border-orange-300"
                                    )}>
                                        <Skull className="w-3 h-3 text-orange-600" />
                                        {trap.isFullyFlagged ? "HONEYPOT TRIGGERED" : "HONEYPOT ARMED"}
                                    </span>
                                )}
                            </div>

                            {/* Email & Phone Contact Bar */}
                            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                <button
                                    onClick={() => handleCopy(user.email, "email")}
                                    className="flex items-center gap-1.5 hover:text-indigo-600 transition-colors font-medium"
                                    title="Click to copy email"
                                >
                                    <MailIcon className="w-3.5 h-3.5 text-gray-400" />
                                    <span>{user.email}</span>
                                    {copiedKey === "email" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-2.5 h-2.5 text-gray-400" />}
                                </button>

                                {user.phoneNumber && (
                                    <button
                                        onClick={() => handleCopy(user.phoneNumber, "phone")}
                                        className="flex items-center gap-1.5 hover:text-indigo-600 transition-colors font-medium"
                                        title="Click to copy phone"
                                    >
                                        <Smartphone className="w-3.5 h-3.5 text-gray-400" />
                                        <span>{user.phoneNumber}</span>
                                        {copiedKey === "phone" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-2.5 h-2.5 text-gray-400" />}
                                    </button>
                                )}

                                <div className="flex items-center gap-1 font-medium text-gray-400">
                                    <Globe className="w-3.5 h-3.5 text-gray-400" />
                                    <span>{user.countryCode || "NG"} · {user.currency || "NGN"}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Quick Metadata Specs */}
                    <div className="flex items-center flex-wrap gap-3 border-t lg:border-t-0 pt-4 lg:pt-0 border-gray-100">
                        <div className="px-3.5 py-2 rounded-2xl bg-gray-50 border border-gray-200/60">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Member Since</span>
                            <span className="text-xs font-bold text-gray-900">
                                {new Date(user.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                            </span>
                        </div>
                        <div className="px-3.5 py-2 rounded-2xl bg-gray-50 border border-gray-200/60">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Signed Up / Last Seen</span>
                            <div className="flex items-center gap-1.5">
                                <PlatformSourceBadge source={user.signupSource} platform={user.signupPlatform} />
                                {user.lastActivePlatform && user.lastActivePlatform !== "unknown" && user.lastActivePlatform !== user.signupPlatform && (
                                    <PlatformSourceBadge platform={user.lastActivePlatform} compact />
                                )}
                            </div>
                        </div>

                        <div className="px-3.5 py-2 rounded-2xl bg-gray-50 border border-gray-200/60">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Last Active</span>
                            <span className="text-xs font-bold text-gray-900">
                                {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Never"}
                            </span>
                        </div>

                        <div className="px-3.5 py-2 rounded-2xl bg-gray-50 border border-gray-200/60">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Auth Method</span>
                            <span className="text-xs font-bold text-gray-900 capitalize">
                                {user.authProvider === "google" ? "Google OAuth" : "Local Password"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Status Reason Callout (if suspended/banned) */}
                {user.statusReason && (
                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-2 text-xs text-rose-700 bg-rose-50/60 px-3 py-2 rounded-xl">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                        <span className="font-semibold">Status Reason:</span>
                        <span>{user.statusReason}</span>
                    </div>
                )}
            </div>

            {/* Flat Borderless Financial Metrics Strip */}
            <div className="rounded-2xl bg-white grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-gray-100">
                <div className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-gray-400">Main Wallet</span>
                    <p className="text-xl font-bold text-gray-900 mt-1 break-all">
                        {formatCurrency(primaryBalanceAmount, primaryCurrency)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                        {secondaryCurrency}: {formatCurrency(secondaryBalanceAmount, secondaryCurrency)} · {user.balances?.credits || 0} cr
                    </p>
                </div>

                <div className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-gray-400">Affiliate Earnings</span>
                    <p className="text-xl font-bold text-gray-900 mt-1 break-all">
                        {formatCurrency(user.affiliateBalance?.ngn || 0, "NGN")}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                        USD: {formatCurrency(user.affiliateBalance?.usd || 0, "USD")}
                    </p>
                </div>

                <div className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-gray-400">Net Spent</span>
                    <p className="text-xl font-bold text-gray-900 mt-1 break-all">
                        {formatCurrency(stats?.totalSpent || 0, primaryCurrency)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">After refunds</p>
                </div>

                <div className="p-4 sm:p-5">
                    <span className="text-xs font-medium text-gray-400">Gross Volume</span>
                    <p className="text-xl font-bold text-gray-900 mt-1 break-all">
                        {formatCurrency(stats?.grossSpent || 0, primaryCurrency)}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">{stats?.totalTransactions || 0} transactions</p>
                </div>

                <div className="p-4 sm:p-5 col-span-2 sm:col-span-1">
                    <span className="text-xs font-medium text-gray-400">Total Refunded</span>
                    <p className="text-xl font-bold text-gray-900 mt-1 break-all">
                        {formatCurrency(stats?.totalRefunded || 0, primaryCurrency)}
                    </p>
                    <p className={cn("text-xs mt-1 font-medium", refundRatio > 50 ? "text-amber-600" : "text-gray-400")}>
                        {refundRatio.toFixed(0)}% refund rate
                    </p>
                </div>
            </div>

            {/* Borderless Pill Navigation Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {[
                    { id: "overview" as TabType, label: "Overview & Security", icon: User },
                    { id: "wallet" as TabType, label: "Wallet & Funds", icon: DollarSign },
                    { id: "developer" as TabType, label: "Developer & Pricing", icon: Terminal },
                    { id: "fraud" as TabType, label: "Fraud Trap", icon: Skull, pulse: Boolean(trap?.isActive) }
                ].map((t) => {
                    const Icon = t.icon;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={cn(
                                "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
                                activeTab === t.id
                                    ? "bg-gray-900 text-white"
                                    : "bg-white text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            <Icon className="w-4 h-4" />
                            {t.label}
                            {t.pulse && <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />}
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: OVERVIEW & SECURITY AUDIT */}
            {activeTab === "overview" && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column (2 Cols): Core Audit & System Information */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Account & Identity Dossier */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                                        <User className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-bold text-gray-900">Identity & Account Attributes</h3>
                                </div>
                                <span className="text-[11px] font-semibold text-gray-400">Database Record</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">User ObjectId</span>
                                    <div className="flex items-center justify-between font-mono font-medium text-gray-900">
                                        <span>{user._id}</span>
                                        <button onClick={() => handleCopy(user._id, "id")} className="p-1 hover:bg-gray-200 rounded">
                                            {copiedKey === "id" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Display Name</span>
                                    <span className="font-semibold text-gray-900">{user.name || "N/A"}</span>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Primary Email</span>
                                    <div className="flex items-center justify-between font-medium text-gray-900">
                                        <span>{user.email}</span>
                                        <button onClick={() => handleCopy(user.email, "email-body")} className="p-1 hover:bg-gray-200 rounded">
                                            {copiedKey === "email-body" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Phone Number</span>
                                    <div className="flex items-center justify-between font-medium text-gray-900">
                                        <span>{user.phoneNumber || "Not registered"}</span>
                                        {user.phoneNumber && (
                                            <button onClick={() => handleCopy(user.phoneNumber, "phone-body")} className="p-1 hover:bg-gray-200 rounded">
                                                {copiedKey === "phone-body" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Country & Currency</span>
                                    <span className="font-semibold text-gray-900">{user.countryCode || "NG"} · {user.currency || "NGN"}</span>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Auth Provider</span>
                                    <span className="font-semibold text-gray-900 capitalize">{user.authProvider || "local"}</span>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Service Display & Theme</span>
                                    <span className="font-semibold text-gray-900 capitalize">
                                        {user.preferences?.serviceDisplay || "grid"} view · {user.preferences?.theme || "system"} theme
                                    </span>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Marketing Opt-Out</span>
                                    <span className="font-semibold text-gray-900">{user.marketingOptOut ? "Opted Out" : "Subscribed"}</span>
                                </div>
                            </div>
                        </div>

                        {/* Security, Device & Fingerprint Audit */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-violet-50 text-violet-600">
                                        <ShieldCheck className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-bold text-gray-900">Security & Device Fingerprint</h3>
                                </div>
                                <span className="text-[11px] font-semibold text-gray-400">Forensics</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Registration IP</span>
                                    <div className="flex items-center justify-between font-mono font-medium text-gray-900">
                                        <span>{user.ipAddress || "Not captured"}</span>
                                        {user.ipAddress && (
                                            <button onClick={() => handleCopy(user.ipAddress, "ip")} className="p-1 hover:bg-gray-200 rounded">
                                                {copiedKey === "ip" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Last Login IP / Location</span>
                                    <span className="font-mono font-medium text-gray-900">
                                        {user.lastLoginIp || user.ipAddress || "::1"} {user.lastLoginLocation ? `(${user.lastLoginLocation})` : ""}
                                    </span>
                                </div>

                                <div className="col-span-full p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">User Agent Fingerprint</span>
                                    <p className="font-mono text-[11px] text-gray-700 break-all select-all leading-relaxed">
                                        {user.userAgent || "No user-agent string recorded"}
                                    </p>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Two-Factor Authentication</span>
                                    <span className="font-semibold text-gray-900">
                                        {user.twoFactorEnabled ? `Enabled (${user.twoFactorMethod || "Email"})` : "Disabled (None)"}
                                    </span>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Failed Login Attempts</span>
                                    <div className="flex items-center justify-between">
                                        <span className={cn(
                                            "font-bold",
                                            user.failedLoginAttempts > 0 ? "text-rose-600" : "text-gray-900"
                                        )}>
                                            {user.failedLoginAttempts || 0} attempts
                                        </span>
                                        {user.failedLoginAttempts > 0 && (
                                            <button
                                                onClick={() => handleSaveStatus()}
                                                className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800"
                                            >
                                                Reset Counter
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Terms Accepted At</span>
                                    <span className="font-semibold text-gray-900">
                                        {user.termsAcceptedAt ? new Date(user.termsAcceptedAt).toLocaleString() : "Not recorded"}
                                    </span>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">KYC Status</span>
                                    <span className="font-semibold text-gray-900 capitalize">
                                        {user.kyc?.status || "none"} ({user.kyc?.attemptCount || 0} attempts)
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column (1 Col): Referral & Affiliate Network & Danger Zone */}
                    <div className="space-y-6">
                        {/* Referral & Affiliate Network Card */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                                        <Share2 className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-bold text-gray-900">Referrals & Affiliation</h3>
                                </div>
                            </div>

                            <div className="space-y-3 text-xs">
                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">User's Referral Code</span>
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono font-bold text-indigo-600 text-sm">{user.referralCode || "NONE"}</span>
                                        {user.referralCode && (
                                            <button onClick={() => handleCopy(user.referralCode, "refCode")} className="p-1 hover:bg-gray-200 rounded">
                                                {copiedKey === "refCode" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Referred By (Standard)</span>
                                    {user.referredBy ? (
                                        typeof user.referredBy === "object" ? (
                                            <Link href={`/users/${user.referredBy._id}`} className="font-bold text-indigo-600 hover:underline flex items-center gap-1">
                                                {user.referredBy.name || user.referredBy.email}
                                                <ExternalLink className="w-3 h-3" />
                                            </Link>
                                        ) : (
                                            <Link href={`/users/${user.referredBy}`} className="font-mono text-indigo-600 hover:underline flex items-center gap-1">
                                                {String(user.referredBy).slice(0, 10)}...
                                                <ExternalLink className="w-3 h-3" />
                                            </Link>
                                        )
                                    ) : (
                                        <span className="font-semibold text-gray-500">None (Direct Registration)</span>
                                    )}
                                </div>

                                <div className="p-3 rounded-2xl bg-violet-50/70 border border-violet-100">
                                    <span className="text-[10px] font-bold text-violet-700 uppercase tracking-wider block mb-1">Referred By Affiliate</span>
                                    {user.referredByAffiliate ? (
                                        typeof user.referredByAffiliate === "object" ? (
                                            <div>
                                                <Link href={`/users/${user.referredByAffiliate._id}`} className="font-bold text-violet-700 hover:underline flex items-center gap-1">
                                                    {user.referredByAffiliate.name || user.referredByAffiliate.email}
                                                    <ExternalLink className="w-3 h-3" />
                                                </Link>
                                                <span className="text-[10px] text-violet-500 font-mono mt-0.5 block">
                                                    Code: {user.referredByAffiliate.referralCode || "N/A"}
                                                </span>
                                            </div>
                                        ) : (
                                            <Link href={`/users/${user.referredByAffiliate}`} className="font-mono text-violet-700 hover:underline flex items-center gap-1">
                                                Affiliate ID: {String(user.referredByAffiliate).slice(0, 10)}...
                                                <ExternalLink className="w-3 h-3" />
                                            </Link>
                                        )
                                    ) : (
                                        <span className="font-semibold text-gray-500">No Affiliate Inviter</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Danger Zone: Permanent Deletion */}
                        <div className="bg-white rounded-3xl border border-rose-200/80 p-6 space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                                <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
                                    <Trash2 className="w-4 h-4" />
                                </div>
                                <h3 className="text-sm font-bold text-rose-950">Administrative Actions</h3>
                            </div>

                            <p className="text-xs text-gray-500">
                                Permanently wipe this user account and cascade-delete all transactions, orders, and logs from the system.
                            </p>

                            <button
                                onClick={() => setDeleteModalOpen(true)}
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 hover:border-rose-300 transition-colors"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                Purge User Account
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: WALLET & FUNDS MANAGEMENT */}
            {activeTab === "wallet" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="lg:col-span-2">
                        <AdminUserVirtualAccountCard userId={userId} userCurrency={user?.currency} />
                    </div>

                    {/* Direct Wallet Balance Adjustment Form */}
                    <div className="bg-white rounded-2xl p-6 space-y-6">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                                    <DollarSign className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-gray-900">Credit / Debit Main Wallet</h3>
                                    <p className="text-xs text-gray-500">Instantly modify customer balance with automated transaction logging</p>
                                </div>
                            </div>
                        </div>

                        {/* Current Status Pill */}
                        <div className="p-4 rounded-2xl bg-gray-50 flex items-center justify-between">
                            <div>
                                <span className="text-xs text-gray-500 font-semibold block">Active Available Balance</span>
                                <span className="text-xl font-black text-gray-900">{formatCurrency(primaryBalanceAmount, primaryCurrency)}</span>
                            </div>
                            <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-white border border-gray-200 text-gray-700">
                                Currency: {primaryCurrency}
                            </span>
                        </div>

                        {/* Add vs Deduct Toggle */}
                        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-gray-100">
                            <button
                                type="button"
                                onClick={() => setBalanceType("add")}
                                className={cn(
                                    "flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all",
                                    balanceType === "add"
                                        ? "bg-white text-emerald-700"
                                        : "text-gray-500 hover:text-gray-900"
                                )}
                            >
                                <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                                Credit (Add Funds)
                            </button>
                            <button
                                type="button"
                                onClick={() => setBalanceType("deduct")}
                                className={cn(
                                    "flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all",
                                    balanceType === "deduct"
                                        ? "bg-white text-rose-700"
                                        : "text-gray-500 hover:text-gray-900"
                                )}
                            >
                                <ArrowDownLeft className="w-4 h-4 text-rose-600" />
                                Debit (Deduct Funds)
                            </button>
                        </div>

                        {/* Amount Input */}
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-700">Amount ({primaryCurrency})</label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-sm">
                                    {primaryCurrency === "NGN" ? "₦" : "$"}
                                </span>
                                <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    placeholder="0.00"
                                    value={balanceAmount}
                                    onChange={(e) => setBalanceAmount(e.target.value)}
                                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                                />
                            </div>

                            {/* Quick Presets */}
                            <div className="flex items-center gap-2 pt-1 flex-wrap">
                                {primaryCurrency === "NGN" ? (
                                    [1000, 5000, 10000, 50000].map(val => (
                                        <button
                                            key={val}
                                            type="button"
                                            onClick={() => setBalanceAmount(String(val))}
                                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-[11px] font-bold text-gray-600 transition-colors"
                                        >
                                            +₦{val.toLocaleString()}
                                        </button>
                                    ))
                                ) : (
                                    [5, 10, 25, 50, 100].map(val => (
                                        <button
                                            key={val}
                                            type="button"
                                            onClick={() => setBalanceAmount(String(val))}
                                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-[11px] font-bold text-gray-600 transition-colors"
                                        >
                                            +${val}
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Reason / Audit Note */}
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-700">Audit / Ledger Reason (Optional)</label>
                            <input
                                type="text"
                                placeholder="e.g. Compensation for failed SMS order, manual top-up"
                                value={balanceReason}
                                onChange={(e) => setBalanceReason(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                            />
                        </div>

                        {/* Calculated Preview */}
                        {balanceAmount && !isNaN(Number(balanceAmount)) && (
                            <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-xs flex items-center justify-between">
                                <span className="text-indigo-900 font-medium">Projected New Balance:</span>
                                <span className="font-bold text-indigo-700">
                                    {formatCurrency(
                                        balanceType === "add"
                                            ? primaryBalanceAmount + Number(balanceAmount)
                                            : Math.max(0, primaryBalanceAmount - Number(balanceAmount)),
                                        primaryCurrency
                                    )}
                                </span>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={handleSaveBalance}
                            disabled={isUpdatingBalance || !balanceAmount}
                            className={cn(
                                "w-full py-3 rounded-2xl text-xs font-bold text-white transition-all shadow-sm flex items-center justify-center gap-2",
                                balanceType === "add"
                                    ? "bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                                    : "bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
                            )}
                        >
                            {isUpdatingBalance && <RefreshCw className="w-4 h-4 animate-spin" />}
                            {balanceType === "add" ? "Execute Credit Deposit" : "Execute Balance Deduction"}
                        </button>
                    </div>

                    {/* Telecom Credits & Ledger Shortcut */}
                    <div className="space-y-6">
                        {/* Telecom Credits Recovery Card */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-900">Telecom Credits Recovery</h3>
                                        <p className="text-xs text-gray-500">Unfulfilled SMS / telecom balances conversion</p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 flex items-center justify-between">
                                <div>
                                    <span className="text-xs text-sky-900 font-semibold block">Available Telecom Credits</span>
                                    <span className="text-2xl font-black text-sky-950">{user.balances?.credits || 0}</span>
                                </div>
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-white border border-sky-200 text-sky-700">
                                    Stranded Credits
                                </span>
                            </div>

                            <p className="text-xs text-gray-500">
                                If a customer has unused or stranded telecom credits from cancelled number activations, you can convert them directly back into their primary wallet balance.
                            </p>

                            <div className="space-y-2">
                                <input
                                    type="text"
                                    placeholder="Optional note (e.g. Unfulfilled OTP order refund)"
                                    value={creditRefundReason}
                                    onChange={(e) => setCreditRefundReason(e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-medium placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                />

                                <button
                                    onClick={handleRefundTelecomCredits}
                                    disabled={isRefundingCredits || (user.balances?.credits || 0) <= 0}
                                    className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2"
                                >
                                    {isRefundingCredits ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                                    Convert All Credits to Main Balance
                                </button>
                            </div>
                        </div>

                        {/* Audit Ledger Direct Jump */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-gray-100 text-gray-700">
                                        <Activity className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-900">User's Financial Ledger</h3>
                                        <p className="text-xs text-gray-500">Inspect all {stats?.totalTransactions || 0} deposits, refunds & charges</p>
                                    </div>
                                </div>
                            </div>

                            <p className="text-xs text-gray-500">
                                Filter and inspect this exact user's complete financial journal with transaction hashes, timestamps, and balance deltas.
                            </p>

                            <Link
                                href={`/transactions?search=${encodeURIComponent(user.email || user._id)}`}
                                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-2xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 transition-colors"
                            >
                                <Activity className="w-4 h-4" />
                                Open Filtered Transactions Ledger
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: DEVELOPER, API & PRICING */}
            {activeTab === "developer" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Developer & Rental API Access */}
                    <div className="bg-white rounded-2xl p-6 space-y-5">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                                    <Terminal className="w-4 h-4" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">API Access & Developer Tiers</h3>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-xs">
                            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Developer Status</span>
                                <span className={cn(
                                    "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold",
                                    user.developerStatus === "approved" ? "bg-emerald-50 text-emerald-700" :
                                    user.developerStatus === "pending" ? "bg-amber-50 text-amber-700" :
                                    user.developerStatus === "rejected" ? "bg-rose-50 text-rose-700" : "bg-gray-100 text-gray-700"
                                )}>
                                    {(user.developerStatus || "none").toUpperCase()}
                                </span>
                            </div>

                            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">API Tier</span>
                                <span className="font-mono font-bold text-indigo-700 text-sm">
                                    {(user.apiTier || "free").toUpperCase()}
                                </span>
                            </div>

                            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Monthly API Requests</span>
                                <span className="font-bold text-gray-900 text-sm">
                                    {user.apiUsage?.monthlyRequests || 0} calls
                                </span>
                            </div>

                            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Tier Last Evaluated</span>
                                <span className="font-medium text-gray-700">
                                    {user.apiTierLastEvaluated ? new Date(user.apiTierLastEvaluated).toLocaleDateString() : "Never"}
                                </span>
                            </div>
                        </div>

                        {/* Rental API Status Selector */}
                        <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-2">
                            <label className="text-xs font-bold text-indigo-950 block">Rental API Authorization</label>
                            <p className="text-xs text-indigo-700">
                                Grants access to dedicated long-term phone number lease APIs. Approving triggers notification email.
                            </p>
                            <select
                                className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-bold text-gray-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                                value={user.developerSettings?.rentalApiStatus || "none"}
                                onChange={(e) => handleRentalApiStatusChange(e.target.value)}
                            >
                                <option value="none">None (Disabled)</option>
                                <option value="pending">Pending Review</option>
                                <option value="approved">Approved (Active)</option>
                                <option value="rejected">Rejected (Denied)</option>
                            </select>
                        </div>

                        {/* Developer Use Case (if submitted) */}
                        {user.developerUseCase && (
                            <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 text-xs">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Developer Use Case</span>
                                <p className="text-gray-800">{user.developerUseCase}</p>
                            </div>
                        )}
                    </div>

                    {/* Pricing Discount & Overrides */}
                    <div className="space-y-6">
                        {/* Custom Pricing Discount */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                                        <Percent className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-bold text-gray-900">Custom Margin / Discount</h3>
                                </div>
                            </div>

                            <p className="text-xs text-gray-500">
                                Apply custom discount or surcharge for this specific user across all services.
                                <br />
                                <span className="font-semibold text-emerald-600">Positive value (+5%)</span> = Discount (cheaper).
                                <br />
                                <span className="font-semibold text-rose-600">Negative value (-5%)</span> = Surcharge (markup).
                            </p>

                            <div className="flex items-center gap-3">
                                <div className="relative flex-1">
                                    <input
                                        type="number"
                                        step="1"
                                        placeholder="0"
                                        value={pricingDiscount}
                                        onChange={(e) => setPricingDiscount(Number(e.target.value))}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                    />
                                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-sm">%</span>
                                </div>

                                <button
                                    onClick={handleSavePricingDiscount}
                                    disabled={isUpdatingPricing}
                                    className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-50 transition-colors"
                                >
                                    {isUpdatingPricing ? "Saving..." : "Save Discount"}
                                </button>
                            </div>
                        </div>

                        {/* Payment & Virtual Card Overrides */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2">
                                    <div className="p-2 rounded-xl bg-violet-50 text-violet-600">
                                        <CreditCard className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-bold text-gray-900">Payment & Card Overrides</h3>
                                </div>
                            </div>

                            <div className="space-y-3 text-xs">
                                <div>
                                    <label className="text-xs font-bold text-gray-700 block mb-1">Virtual Card Issuance Access</label>
                                    <select
                                        value={cardAccess === null ? "null" : cardAccess ? "true" : "false"}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setCardAccess(val === "null" ? null : val === "true");
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                    >
                                        <option value="null">Default (Follow platform global card policy)</option>
                                        <option value="true">Force Allowed (Grant virtual card issuance)</option>
                                        <option value="false">Force Blocked (Deny virtual card issuance)</option>
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    <div>
                                        <label className="text-xs font-bold text-gray-700 block mb-1">Fiat Gateway</label>
                                        <select
                                            value={fiatOverride === null ? "null" : fiatOverride ? "true" : "false"}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setFiatOverride(val === "null" ? null : val === "true");
                                            }}
                                            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                        >
                                            <option value="null">Global</option>
                                            <option value="true">Allowed</option>
                                            <option value="false">Blocked</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-gray-700 block mb-1">Crypto Gateway</label>
                                        <select
                                            value={cryptoOverride === null ? "null" : cryptoOverride ? "true" : "false"}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setCryptoOverride(val === "null" ? null : val === "true");
                                            }}
                                            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                        >
                                            <option value="null">Global</option>
                                            <option value="true">Allowed</option>
                                            <option value="false">Blocked</option>
                                        </select>
                                    </div>
                                </div>

                                <button
                                    onClick={handleSaveOverrides}
                                    disabled={isSavingOverrides}
                                    className="w-full py-2.5 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 disabled:opacity-50 transition-colors mt-2"
                                >
                                    {isSavingOverrides ? "Saving..." : "Apply Gateway Overrides"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 4: FRAUD TRAP (HONEYPOT) */}
            {activeTab === "fraud" && (
                <div className="bg-white rounded-3xl border border-orange-200 p-6 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-orange-100">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-2xl bg-orange-100 text-orange-600 shrink-0">
                                <Skull className="w-6 h-6" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-base font-bold text-gray-900">Fraud Trap — Honeypot Defense</h3>
                                    {trap?.isFullyFlagged ? (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                            🚨 HARD BLOCKED
                                        </span>
                                    ) : trap?.isActive ? (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-200">
                                            👁 SILENT MONITORING
                                        </span>
                                    ) : (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
                                            INACTIVE
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Silently track and automatically block fraudulent users who exceed spend thresholds
                                </p>
                            </div>
                        </div>

                        {trap?.isActive && (
                            <button
                                onClick={handleResetTrap}
                                disabled={trapSaving}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold hover:bg-orange-100 transition-colors"
                            >
                                <RefreshCw className="w-3.5 h-3.5" />
                                Reset Accumulated Spend
                            </button>
                        )}
                    </div>

                    <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 text-xs text-orange-800 leading-relaxed">
                        <strong>Security Protocol:</strong> The user is <strong>completely unaware</strong> of this monitor. Deposits will be accepted normally.
                        Once the user's cumulative spend reaches the trigger amount, all service purchases are instantly and silently hard-blocked.
                    </div>

                    {trapLoading ? (
                        <p className="text-xs text-gray-400 py-4">Checking honeypot status...</p>
                    ) : (
                        <div className="space-y-6">
                            {/* Live Monitor Progress (if armed) */}
                            {trap?.isActive && (
                                <div className="p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-4">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Accumulated Spend</span>
                                            <span className="text-sm font-bold text-gray-900">
                                                {formatCurrency(trap.accumulatedSpend || 0, trap.currency)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Trigger Threshold</span>
                                            <span className="text-sm font-bold text-gray-900">
                                                {formatCurrency(trap.triggerAmount || 0, trap.currency)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Trap Armed Date</span>
                                            <span className="font-medium text-gray-700">
                                                {trap.activatedAt ? new Date(trap.activatedAt).toLocaleDateString() : "N/A"}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Flag Status</span>
                                            <span className={cn(
                                                "font-bold",
                                                trap.isFullyFlagged ? "text-rose-600" : "text-orange-600"
                                            )}>
                                                {trap.isFullyFlagged ? "TRIGGERED (BLOCKED)" : "MONITORING"}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Visual Progress Bar */}
                                    <div>
                                        <div className="flex justify-between text-xs text-gray-500 font-semibold mb-1.5">
                                            <span>Spend Progress to Trap</span>
                                            <span>
                                                {Math.min(100, Math.round(((trap.accumulatedSpend || 0) / (trap.triggerAmount || 1)) * 100))}%
                                            </span>
                                        </div>
                                        <div className="h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                            <div
                                                className={cn(
                                                    "h-full rounded-full transition-all duration-300",
                                                    trap.isFullyFlagged ? "bg-rose-500" : "bg-orange-500"
                                                )}
                                                style={{ width: `${Math.min(100, Math.round(((trap.accumulatedSpend || 0) / (trap.triggerAmount || 1)) * 100))}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Configuration Form */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="col-span-full flex items-center gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-200">
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="sr-only peer"
                                            checked={trapForm.isActive}
                                            onChange={(e) => setTrapForm((f) => ({ ...f, isActive: e.target.checked }))}
                                        />
                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600" />
                                    </label>
                                    <div>
                                        <span className="text-xs font-bold text-gray-900 block">
                                            {trapForm.isActive ? "🔴 Honeypot is Armed & Active" : "⚪ Honeypot is Disarmed"}
                                        </span>
                                        <span className="text-[11px] text-gray-500">
                                            Enable to automatically trigger lockouts once spend exceeds threshold.
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700">Trigger Threshold Amount</label>
                                    <input
                                        type="number"
                                        placeholder="e.g. 5000"
                                        value={trapForm.triggerAmount}
                                        onChange={(e) => setTrapForm((f) => ({ ...f, triggerAmount: e.target.value }))}
                                        className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-semibold focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700">Currency</label>
                                    <select
                                        value={trapForm.currency}
                                        onChange={(e) => setTrapForm((f) => ({ ...f, currency: e.target.value }))}
                                        className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                                    >
                                        <option value="NGN">NGN (₦)</option>
                                        <option value="USD">USD ($)</option>
                                        <option value="USDT">USDT</option>
                                        <option value="USDC">USDC</option>
                                        <option value="TRX">TRX</option>
                                    </select>
                                </div>

                                <div className="col-span-full space-y-1.5">
                                    <label className="text-xs font-bold text-gray-700">Internal Admin Reason / Note</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Suspected chargeback fraud, multiple card attempts"
                                        value={trapForm.adminNote}
                                        onChange={(e) => setTrapForm((f) => ({ ...f, adminNote: e.target.value }))}
                                        className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-medium focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleSaveTrap}
                                disabled={trapSaving}
                                className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2"
                            >
                                {trapSaving && <RefreshCw className="w-4 h-4 animate-spin" />}
                                {trapForm.isActive ? "Save & Arm Honeypot" : "Save Honeypot Configuration"}
                            </button>
                        </div>
                    )}
                </div>
            )}

            {tempPassModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4 animate-in fade-in-50 zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Temporary Password</h3>
                                <p className="text-xs text-gray-500">Does not change the user&apos;s real password</p>
                            </div>
                            <button onClick={() => setTempPassModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-1">
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>

                        {issuedTempPass ? (
                            <div className="space-y-3">
                                <p className="text-xs text-gray-600">
                                    Log in on web or the app with <span className="font-semibold">{issuedTempPass.email}</span> and this password. Copy it now — it is only shown once.
                                </p>
                                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-2">
                                    <code className="text-sm font-bold text-gray-900 tracking-wide break-all">{issuedTempPass.password}</code>
                                    <button
                                        onClick={() => handleCopy(issuedTempPass.password, "temp-pass")}
                                        className="shrink-0 p-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-100"
                                    >
                                        {copiedKey === "temp-pass" ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-gray-500" />}
                                    </button>
                                </div>
                                <p className="text-[11px] text-gray-500">
                                    Expires in {issuedTempPass.ttlMinutes} minutes · {issuedTempPass.maxUses} uses · {new Date(issuedTempPass.expiresAt).toLocaleString()}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <p className="text-xs text-gray-600">
                                    Generates a random password like <code className="font-mono">gv-xk7mN2pqR4ab</code>. Valid 60 minutes, 5 logins. Works even if the account is locked or 2FA is on.
                                </p>
                                <textarea
                                    rows={2}
                                    placeholder="Reason (optional, stored in admin logs)"
                                    value={tempPassReason}
                                    onChange={(e) => setTempPassReason(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-gray-200 text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                />
                            </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                            <button
                                onClick={handleRevokeTempPasswords}
                                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
                            >
                                Revoke
                            </button>
                            {!issuedTempPass && (
                                <button
                                    onClick={handleIssueTempPassword}
                                    disabled={isIssuingTempPass}
                                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isIssuingTempPass && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                                    Generate
                                </button>
                            )}
                            {issuedTempPass && (
                                <button
                                    onClick={() => setTempPassModalOpen(false)}
                                    className="flex-1 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800"
                                >
                                    Done
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* STATUS UPDATE MODAL */}
            {statusModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4 animate-in fade-in-50 zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="text-base font-bold text-gray-900">Update User Status</h3>
                            <button onClick={() => setStatusModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-1">
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <label className="text-xs font-bold text-gray-700 block">Select Account Status</label>
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setNewStatus("active")}
                                    className={cn(
                                        "py-2.5 rounded-xl text-xs font-bold border transition-all",
                                        newStatus === "active"
                                            ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                                    )}
                                >
                                    Active
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setNewStatus("suspended")}
                                    className={cn(
                                        "py-2.5 rounded-xl text-xs font-bold border transition-all",
                                        newStatus === "suspended"
                                            ? "bg-amber-50 border-amber-300 text-amber-800"
                                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                                    )}
                                >
                                    Suspended
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setNewStatus("banned")}
                                    className={cn(
                                        "py-2.5 rounded-xl text-xs font-bold border transition-all",
                                        newStatus === "banned"
                                            ? "bg-rose-50 border-rose-300 text-rose-800"
                                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                                    )}
                                >
                                    Banned
                                </button>
                            </div>

                            <div className="space-y-1 pt-1">
                                <label className="text-xs font-bold text-gray-700 block">Reason for Status Change</label>
                                <textarea
                                    rows={3}
                                    placeholder={newStatus === "active" ? "Reason is optional for unbanning" : "State clear violation or reason"}
                                    value={statusReason}
                                    onChange={(e) => setStatusReason(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-gray-200 text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <button
                                onClick={() => setStatusModalOpen(false)}
                                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveStatus}
                                disabled={isUpdatingStatus}
                                className="flex-1 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isUpdatingStatus && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                                Confirm Status
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* BALANCE ADJUST MODAL (Quick Trigger) */}
            {balanceModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-gray-100 space-y-4 animate-in fade-in-50 zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Adjust Funds</h3>
                                <p className="text-xs text-gray-500">Target: {user.email}</p>
                            </div>
                            <button onClick={() => setBalanceModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-1">
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Add vs Deduct Toggle */}
                        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-gray-100">
                            <button
                                type="button"
                                onClick={() => setBalanceType("add")}
                                className={cn(
                                    "flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all",
                                    balanceType === "add" ? "bg-white text-emerald-700" : "text-gray-500"
                                )}
                            >
                                <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                                Credit (Deposit)
                            </button>
                            <button
                                type="button"
                                onClick={() => setBalanceType("deduct")}
                                className={cn(
                                    "flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all",
                                    balanceType === "deduct" ? "bg-white text-rose-700" : "text-gray-500"
                                )}
                            >
                                <ArrowDownLeft className="w-4 h-4 text-rose-600" />
                                Debit (Deduct)
                            </button>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-700">Amount ({primaryCurrency})</label>
                            <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-sm">
                                    {primaryCurrency === "NGN" ? "₦" : "$"}
                                </span>
                                <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    placeholder="0.00"
                                    value={balanceAmount}
                                    onChange={(e) => setBalanceAmount(e.target.value)}
                                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-700">Reason</label>
                            <input
                                type="text"
                                placeholder="Audit note / reason"
                                value={balanceReason}
                                onChange={(e) => setBalanceReason(e.target.value)}
                                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs"
                            />
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <button
                                onClick={() => setBalanceModalOpen(false)}
                                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveBalance}
                                disabled={isUpdatingBalance || !balanceAmount}
                                className={cn(
                                    "flex-1 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-2",
                                    balanceType === "add" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                                )}
                            >
                                {isUpdatingBalance && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                                Confirm Adjustment
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* PERMANENT PURGE CONFIRMATION MODAL */}
            {deleteModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl border border-rose-200 space-y-4 animate-in fade-in-50 zoom-in-95 duration-150">
                        <div className="flex items-center gap-3 pb-3 border-b border-rose-100">
                            <div className="p-2.5 rounded-2xl bg-rose-100 text-rose-700">
                                <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-rose-950">Permanent Account Purge</h3>
                                <p className="text-xs text-rose-700">Irreversible superadmin action</p>
                            </div>
                        </div>

                        <p className="text-xs text-gray-600 leading-relaxed">
                            This will <strong>permanently destroy</strong> user <span className="font-mono font-bold text-gray-900">{user.email}</span>,
                            all transaction histories, deposit records, virtual cards, and affiliate referral trees.
                        </p>

                        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2">
                            <span className="font-semibold block">To confirm, type user email below:</span>
                            <span className="font-mono font-bold text-rose-950 select-all block text-[11px]">{user.email}</span>
                            <input
                                type="text"
                                placeholder={`Type ${user.email} here`}
                                value={deleteConfirmText}
                                onChange={(e) => setDeleteConfirmText(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white text-xs font-mono font-semibold"
                            />
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <button
                                onClick={() => {
                                    setDeleteModalOpen(false);
                                    setDeleteConfirmText("");
                                }}
                                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handlePermanentDelete}
                                disabled={isDeleting || deleteConfirmText.toLowerCase() !== user.email.toLowerCase()}
                                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-40 flex items-center justify-center gap-2"
                            >
                                {isDeleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                                Permanently Destroy
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function MailIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <rect width="20" height="16" x="2" y="4" rx="2" />
            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
    );
}
