"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import {
    ArrowLeft,
    Globe,
    CheckCircle2,
    AlertTriangle,
    RefreshCw,
    Wallet,
    ShieldAlert,
    Wrench,
    KeyRound,
    Users,
    UserCog,
    Sliders,
    Receipt,
    Trash2,
    ExternalLink,
    LogOut,
    Snowflake,
    Landmark,
    ArrowRightLeft,
    Copy,
    Plus,
} from "lucide-react";

type TabKey = "overview" | "pricing" | "users" | "owner" | "transactions";

export default function WhitelabelSiteDetailPage() {
    const params = useParams();
    const router = useRouter();
    const siteId = params.id as string;

    const [activeTab, setActiveTab] = useState<TabKey>("overview");
    const [site, setSite] = useState<any>(null);
    const [owner, setOwner] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [ghostResult, setGhostResult] = useState<{ label: string; token: string; domain?: string; launchUrl?: string } | null>(null);

    const openGhostSession = (role: "owner" | "user", label: string, token: string, domainOverride?: string) => {
        const rawDomain = String(domainOverride || site?.domain || "").trim();
        const baseHost = rawDomain
            ? (rawDomain.startsWith("http") ? rawDomain : `https://${rawDomain}`).replace(/\/+$/, "")
            : "";
        const loginPath = role === "owner" ? "/owner/login" : "/login";
        const launchUrl = baseHost
            ? `${baseHost}${loginPath}?ghost_token=${encodeURIComponent(token)}&role=${role}`
            : "";
        setGhostResult({ label, token, domain: rawDomain || undefined, launchUrl: launchUrl || undefined });
        if (launchUrl) {
            window.open(launchUrl, "_blank", "noopener,noreferrer");
        }
    };

    // Overview state
    const [siteWalletAmount, setSiteWalletAmount] = useState("");
    const [siteWalletReason, setSiteWalletReason] = useState("Super admin manual wallet adjustment");
    const [purgeConfirmText, setPurgeConfirmText] = useState("");
    const [purgeRelatedData, setPurgeRelatedData] = useState(true);

    // Pricing & Features state
    const [marginType, setMarginType] = useState<"percent" | "fixed">("percent");
    const [marginValue, setMarginValue] = useState("20");
    const [referralEnabled, setReferralEnabled] = useState(false);
    const [refRewardType, setRefRewardType] = useState<"percent" | "fixed">("percent");
    const [refRewardValue, setRefRewardValue] = useState("5");
    const [dailyBonusLimit, setDailyBonusLimit] = useState("0");
    const [blockedInput, setBlockedInput] = useState("");
    const [serviceMarkups, setServiceMarkups] = useState<any[]>([]);
    const [newMarkup, setNewMarkup] = useState({
        service: "",
        serviceName: "",
        country: "*",
        countryName: "",
        marginType: "percent",
        marginValue: "25",
    });

    // Users tab state
    const [users, setUsers] = useState<any[]>([]);
    const [usersTotal, setUsersTotal] = useState(0);
    const [userSearch, setUserSearch] = useState("");
    const [usersPage, setUsersPage] = useState(1);
    const [usersTotalPages, setUsersTotalPages] = useState(1);
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [userWalletAmt, setUserWalletAmt] = useState("");
    const [userWalletReason, setUserWalletReason] = useState("Super admin balance adjustment");
    const [userNewPass, setUserNewPass] = useState("");
    const [userSendResetEmail, setUserSendResetEmail] = useState(false);
    const [transferTargetSiteId, setTransferTargetSiteId] = useState("");
    const [allSitesList, setAllSitesList] = useState<any[]>([]);

    // Owner tab state
    const [bankDetails, setBankDetails] = useState<any>({
        bankName: "",
        accountNumber: "",
        accountName: "",
        bankCode: "",
    });
    const [ownerOverride, setOwnerOverride] = useState({ email: "", phone: "", password: "" });
    const [transferOwnerForm, setTransferOwnerForm] = useState({
        newOwnerEmail: "",
        newOwnerFirstName: "",
        newOwnerLastName: "",
        newOwnerPhone: "",
        newOwnerPassword: "",
    });

    // Transactions tab state
    const [transactions, setTransactions] = useState<any[]>([]);
    const [txTotal, setTxTotal] = useState(0);
    const [txPage, setTxPage] = useState(1);
    const [txTotalPages, setTxTotalPages] = useState(1);
    const [txTypeFilter, setTxTypeFilter] = useState("");
    const [voidTargetTx, setVoidTargetTx] = useState<any>(null);
    const [voidReason, setVoidReason] = useState("");

    const formatNaira = (val: number) =>
        `₦${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

    const fetchSiteCore = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`/api/admin/whitelabel/sites/${siteId}`);
            const payload = res.data || res;
            const s = payload.site || payload;
            setSite(s);
            const o = typeof s?.ownerId === "object" && s?.ownerId !== null ? s.ownerId : payload.owner || null;
            setOwner(o);

            // Hydrate Pricing & Features
            if (s?.pricing) {
                setMarginType(s.pricing.marginType === "fixed" ? "fixed" : "percent");
                setMarginValue(String(s.pricing.marginValue ?? 0));
            }
            setReferralEnabled(Boolean(s?.referralEnabled));
            if (s?.referralReward) {
                setRefRewardType(s.referralReward.type === "fixed" ? "fixed" : "percent");
                setRefRewardValue(String(s.referralReward.value ?? 0));
            }
            setDailyBonusLimit(String(s?.dailyBonusLimit ?? 0));
            setBlockedInput(Array.isArray(s?.blockedServices) ? s.blockedServices.join(", ") : "");
            setServiceMarkups(Array.isArray(s?.serviceMarkups) ? s.serviceMarkups : []);

            if (o) {
                setOwnerOverride({ email: o.email || "", phone: o.phone || "", password: "" });
                const oid = o._id || o.id;
                if (oid) {
                    try {
                        const bankRes = await api.get(`/api/admin/whitelabel/owners/${oid}/bank-details`);
                        const bd = bankRes?.data?.bankDetails || bankRes?.bankDetails || {};
                        setBankDetails({
                            bankName: bd.bankName || "",
                            accountNumber: bd.accountNumber || "",
                            accountName: bd.accountName || "",
                            bankCode: bd.bankCode || "",
                        });
                    } catch {
                        // non-fatal
                    }
                }
            }
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load white-label site details." });
        } finally {
            setLoading(false);
        }
    }, [siteId]);

    const fetchSiteUsers = useCallback(async () => {
        try {
            const q = new URLSearchParams({ page: String(usersPage), limit: "25" });
            if (userSearch.trim()) q.set("search", userSearch.trim());
            const res = await api.get(`/api/admin/whitelabel/sites/${siteId}/users?${q.toString()}`);
            const payload = res.data || res;
            const list = payload.users || [];
            setUsers(list);
            setUsersTotal(payload.total ?? list.length);
            setUsersTotalPages(payload.pages || 1);
            setSelectedUser((prev: any) => (prev ? list.find((u: any) => u._id === prev._id) || prev : null));
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load site users." });
        }
    }, [siteId, usersPage, userSearch]);

    const fetchSiteMarkups = useCallback(async () => {
        try {
            const res = await api.get(`/api/admin/whitelabel/sites/${siteId}/service-markup`);
            const payload = res.data || res;
            setServiceMarkups(payload.serviceMarkups || []);
        } catch {
            // fallback to site.serviceMarkups
        }
    }, [siteId]);

    const fetchSiteTransactions = useCallback(async () => {
        try {
            const q = new URLSearchParams({ page: String(txPage), limit: "30" });
            if (txTypeFilter) q.set("type", txTypeFilter);
            const res = await api.get(`/api/admin/whitelabel/sites/${siteId}/transactions?${q.toString()}`);
            const payload = res.data || res;
            setTransactions(payload.transactions || []);
            setTxTotal(payload.total ?? (payload.transactions || []).length);
            setTxTotalPages(payload.pages || 1);
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load transactions." });
        }
    }, [siteId, txPage, txTypeFilter]);

    useEffect(() => {
        fetchSiteCore();
        fetchSiteUsers();
    }, [fetchSiteCore, fetchSiteUsers]);

    useEffect(() => {
        if (activeTab === "pricing") fetchSiteMarkups();
        if (activeTab === "transactions") fetchSiteTransactions();
        if (activeTab === "users" && allSitesList.length === 0) {
            api.get("/api/admin/whitelabel/sites?limit=100")
                .then((res) => setAllSitesList(res?.data?.sites || res?.sites || []))
                .catch(() => {});
        }
    }, [activeTab, fetchSiteMarkups, fetchSiteTransactions, allSitesList.length]);

    const runAction = async (
        key: string,
        fn: () => Promise<any>,
        successMessage: string,
        reloadAfter: "core" | "users" | "markups" | "tx" | "both" = "core"
    ) => {
        setBusyAction(key);
        setBanner(null);
        try {
            const result = await fn();
            setBanner({ type: "success", text: result?.message || successMessage });
            if (reloadAfter === "core" || reloadAfter === "both") await fetchSiteCore();
            if (reloadAfter === "users" || reloadAfter === "both") await fetchSiteUsers();
            if (reloadAfter === "markups") await fetchSiteMarkups();
            if (reloadAfter === "tx") await fetchSiteTransactions();
            return result;
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Action failed." });
            return null;
        } finally {
            setBusyAction(null);
        }
    };

    const ownerId = owner?._id || owner?.id || (typeof site?.ownerId === "string" ? site.ownerId : null);

    if (loading && !site) {
        return <div className="p-10 text-center text-sm text-gray-500">Loading site command center...</div>;
    }

    if (!site) {
        return (
            <div className="p-10 text-center space-y-3">
                <p className="text-red-600 font-medium">White-label site not found.</p>
                <Link href="/whitelabel/sites" className="text-sm font-semibold text-gray-800 underline">
                    Return to White-Label Sites
                </Link>
            </div>
        );
    }

    const tabs: { id: TabKey; label: string; icon: any }[] = [
        { id: "overview", label: "Overview & Controls", icon: Globe },
        { id: "pricing", label: "Pricing & Markups", icon: Sliders },
        { id: "users", label: `End-Users (${usersTotal})`, icon: Users },
        { id: "owner", label: "Owner & Banking", icon: UserCog },
        { id: "transactions", label: "Ledger & Void", icon: Receipt },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/whitelabel/sites"
                        className="p-2.5 rounded-xl bg-white hover:bg-gray-100 text-gray-700 transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h1 className="text-2xl font-bold text-gray-900">{site.siteName}</h1>
                            <span className="px-2.5 py-0.5 rounded-lg bg-gray-900 text-white text-xs font-semibold uppercase">
                                {site.tier || "mini"}
                            </span>
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                    site.status === "active"
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-red-50 text-red-700"
                                }`}
                            >
                                {site.status || "active"}
                            </span>
                            {site.adminMaintenance && (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                                    Force Maintenance ON
                                </span>
                            )}
                        </div>
                        <a
                            href={`https://${site.domain}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-gray-500 hover:text-gray-800 inline-flex items-center gap-1 mt-0.5"
                        >
                            {site.domain} <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                    </div>
                </div>

                <button
                    onClick={() => fetchSiteCore()}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium self-start"
                >
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {/* Banner */}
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
                    <button onClick={() => setBanner(null)} className="text-xs font-semibold opacity-70 hover:opacity-100">
                        Dismiss
                    </button>
                </div>
            )}

            {/* Ghost Token Display */}
            {ghostResult && (
                <div className="bg-indigo-50 text-indigo-950 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                            {ghostResult.label} Token Ready (1h expiry)
                        </p>
                        <p className="text-xs font-mono truncate mt-1 bg-white/80 px-2.5 py-1.5 rounded-lg">
                            {ghostResult.token}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {ghostResult.launchUrl && (
                            <a
                                href={ghostResult.launchUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold"
                            >
                                <ExternalLink className="h-3.5 w-3.5" /> Open Session
                            </a>
                        )}
                        <button
                            onClick={() => {
                                navigator.clipboard?.writeText(ghostResult.token);
                                setBanner({ type: "success", text: "Ghost JWT copied to clipboard." });
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                        >
                            <Copy className="h-3.5 w-3.5" /> Copy Token
                        </button>
                        <button
                            onClick={() => setGhostResult(null)}
                            className="px-3 py-1.5 rounded-xl bg-white text-xs font-semibold text-gray-700"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs font-medium text-gray-500">Site Operational Wallet</p>
                    <p className="text-xl font-bold text-gray-900 mt-1 font-mono">
                        {formatNaira(site.walletBalance || 0)}
                    </p>
                </div>
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs font-medium text-gray-500">Default Margin</p>
                    <p className="text-xl font-bold text-gray-900 mt-1 font-mono">
                        {site.pricing?.marginType === "fixed"
                            ? formatNaira(site.pricing?.marginValue || 0)
                            : `${site.pricing?.marginValue ?? 0}%`}
                    </p>
                </div>
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs font-medium text-gray-500">Owner Available / Pending</p>
                    <p className="text-sm font-bold text-gray-900 mt-1.5 font-mono">
                        {owner
                            ? `${formatNaira(owner.availableEarnings || 0)} / ${formatNaira(owner.pendingEarnings || 0)}`
                            : "—"}
                    </p>
                </div>
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs font-medium text-gray-500">End-Users</p>
                    <p className="text-xl font-bold text-gray-900 mt-1">{usersTotal}</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="bg-white rounded-2xl p-1.5 flex items-center gap-1 overflow-x-auto">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                                active
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: OVERVIEW & CONTROLS */}
            {activeTab === "overview" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Operational Controls */}
                    <div className="bg-white rounded-2xl p-6 space-y-5">
                        <h2 className="text-base font-semibold text-gray-900">Site Governance</h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runAction(
                                        "maint",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/force-maintenance`, {
                                                adminMaintenance: !site.adminMaintenance,
                                            }),
                                        `Force maintenance set to ${!site.adminMaintenance}`
                                    )
                                }
                                className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 hover:bg-amber-50 text-sm font-medium text-gray-800 transition-colors"
                            >
                                <span className="flex items-center gap-2">
                                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                                    Force Maintenance
                                </span>
                                <span className="text-xs font-bold uppercase">
                                    {site.adminMaintenance ? "ON" : "OFF"}
                                </span>
                            </button>

                            <button
                                disabled={busyAction !== null}
                                onClick={() => {
                                    const nextStatus = site.status === "active" ? "suspended" : "active";
                                    runAction(
                                        "status",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/status`, {
                                                status: nextStatus,
                                            }),
                                        `Site status changed to ${nextStatus}`
                                    );
                                }}
                                className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 hover:bg-gray-100 text-sm font-medium text-gray-800 transition-colors"
                            >
                                <span>Site Status</span>
                                <span className="text-xs font-bold uppercase text-indigo-700">
                                    {site.status === "active" ? "Suspend" : "Activate"}
                                </span>
                            </button>

                            <button
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runAction(
                                        "wipe",
                                        () => api.put(`/api/admin/whitelabel/sites/${siteId}/wipe-branding`, {}),
                                        "Site branding reset to defaults."
                                    )
                                }
                                className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 hover:bg-red-50 text-sm font-medium text-gray-800 transition-colors"
                            >
                                <span className="flex items-center gap-2">
                                    <Wrench className="h-4 w-4 text-gray-600" />
                                    Wipe Custom Branding
                                </span>
                                <span className="text-xs text-gray-400">Reset</span>
                            </button>

                            {ownerId && (
                                <button
                                    disabled={busyAction !== null}
                                    onClick={async () => {
                                        const res = await runAction(
                                            "ghostOwner",
                                            () => api.post(`/api/admin/whitelabel/owners/${ownerId}/ghost-login`, {}),
                                            "Generated owner ghost login token.",
                                            "core"
                                        );
                                        const token = res?.data?.token || res?.token;
                                        if (token) {
                                            openGhostSession("owner", "Owner Ghost Login", token, res?.data?.domain || res?.domain);
                                        }
                                    }}
                                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-sm font-medium text-indigo-900 transition-colors"
                                >
                                    <span className="flex items-center gap-2">
                                        <KeyRound className="h-4 w-4" />
                                        Ghost Login as Owner
                                    </span>
                                    <span className="text-xs font-semibold">1h JWT</span>
                                </button>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Force Subscription Tier
                            </label>
                            <select
                                value={site.tier || "mini"}
                                disabled={busyAction !== null}
                                onChange={(e) =>
                                    runAction(
                                        "tier",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/tier`, {
                                                tier: e.target.value,
                                            }),
                                        `Tier updated to ${e.target.value}`
                                    )
                                }
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm font-medium text-gray-900 outline-none"
                            >
                                <option value="mini">Mini</option>
                                <option value="pro">Pro</option>
                                <option value="max">Max</option>
                            </select>
                        </div>
                    </div>

                    {/* Adjust Site Wallet + Danger Zone */}
                    <div className="space-y-6">
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                                <Wallet className="h-4 w-4 text-emerald-600" />
                                Adjust Site Operational Wallet
                            </h2>
                            <p className="text-xs text-gray-500">
                                Credit or debit (negative number) the white-label tenant&apos;s operational wallet balance.
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input
                                    type="number"
                                    step="any"
                                    placeholder="Amount (e.g. 5000 or -2000)"
                                    value={siteWalletAmount}
                                    onChange={(e) => setSiteWalletAmount(e.target.value)}
                                    className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                                <input
                                    type="text"
                                    placeholder="Audit reason"
                                    value={siteWalletReason}
                                    onChange={(e) => setSiteWalletReason(e.target.value)}
                                    className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                            </div>
                            <button
                                disabled={busyAction !== null || !siteWalletAmount}
                                onClick={async () => {
                                    const amt = Number(siteWalletAmount);
                                    if (!amt || Number.isNaN(amt)) {
                                        setBanner({ type: "error", text: "Enter a non-zero wallet adjustment amount." });
                                        return;
                                    }
                                    await runAction(
                                        "siteWallet",
                                        () =>
                                            api.post(`/api/admin/whitelabel/sites/${siteId}/wallet/adjust`, {
                                                amount: amt,
                                                reason: siteWalletReason || "Manual adjustment",
                                            }),
                                        "Site wallet adjusted."
                                    );
                                    setSiteWalletAmount("");
                                }}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
                            >
                                Apply Site Wallet Adjustment
                            </button>
                        </div>

                        {/* Danger Zone */}
                        <div className="bg-red-50/70 rounded-2xl p-6 space-y-4">
                            <h2 className="text-base font-semibold text-red-900 flex items-center gap-2">
                                <Trash2 className="h-4 w-4" />
                                Danger Zone (Super Admin Only)
                            </h2>
                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    disabled={busyAction !== null}
                                    onClick={() =>
                                        runAction(
                                            "softDelete",
                                            () => api.delete(`/api/admin/whitelabel/sites/${siteId}`),
                                            "Site soft-deleted and suspended."
                                        )
                                    }
                                    className="px-4 py-2 rounded-xl bg-white text-red-700 hover:bg-red-100 text-xs font-semibold"
                                >
                                    Soft Delete & Suspend Site
                                </button>
                            </div>

                            <div className="pt-3 border-t border-red-200/70 space-y-2.5">
                                <p className="text-xs text-red-800">
                                    Permanent Purge deletes this tenant record permanently. Type{" "}
                                    <span className="font-mono font-bold">PURGE</span> to enable.
                                </p>
                                <label className="flex items-center gap-2 text-xs text-red-900">
                                    <input
                                        type="checkbox"
                                        checked={purgeRelatedData}
                                        onChange={(e) => setPurgeRelatedData(e.target.checked)}
                                    />
                                    Also purge related users, orders, transactions & support tickets
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={purgeConfirmText}
                                        onChange={(e) => setPurgeConfirmText(e.target.value)}
                                        placeholder="Type PURGE"
                                        className="px-3 py-2 rounded-xl bg-white text-xs font-mono outline-none flex-1"
                                    />
                                    <button
                                        disabled={purgeConfirmText !== "PURGE" || busyAction !== null}
                                        onClick={async () => {
                                            const res = await runAction(
                                                "purge",
                                                () =>
                                                    api.delete(`/api/admin/whitelabel/sites/${siteId}/purge`, {
                                                        confirmPurge: true,
                                                        purgeRelatedData,
                                                    }),
                                                "Site permanently purged."
                                            );
                                            if (res) router.push("/whitelabel/sites");
                                        }}
                                        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-40"
                                    >
                                        Purge Forever
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: PRICING, FEATURES, BLOCKED SERVICES & MARKUPS */}
            {activeTab === "pricing" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Default Pricing & Features */}
                    <div className="space-y-6">
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <h2 className="text-base font-semibold text-gray-900">Global Site Pricing Margin</h2>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Margin Type</label>
                                    <select
                                        value={marginType}
                                        onChange={(e) => setMarginType(e.target.value as "percent" | "fixed")}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    >
                                        <option value="percent">Percent (%)</option>
                                        <option value="fixed">Fixed (₦)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Margin Value</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={marginValue}
                                        onChange={(e) => setMarginValue(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                </div>
                            </div>
                            <button
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runAction(
                                        "pricing",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/pricing`, {
                                                marginType,
                                                marginValue: Number(marginValue) || 0,
                                            }),
                                        "Site pricing margin updated."
                                    )
                                }
                                className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold"
                            >
                                Save Pricing Margin
                            </button>
                        </div>

                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <h2 className="text-base font-semibold text-gray-900">Site Feature Flags</h2>
                            <label className="flex items-center gap-2.5 text-sm text-gray-800">
                                <input
                                    type="checkbox"
                                    checked={referralEnabled}
                                    onChange={(e) => setReferralEnabled(e.target.checked)}
                                />
                                Enable User Referral Rewards
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Reward Type</label>
                                    <select
                                        value={refRewardType}
                                        onChange={(e) => setRefRewardType(e.target.value as "percent" | "fixed")}
                                        className="w-full px-3 py-2 bg-gray-50 rounded-xl text-sm outline-none"
                                    >
                                        <option value="percent">Percent</option>
                                        <option value="fixed">Fixed</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Reward Value</label>
                                    <input
                                        type="number"
                                        step="any"
                                        value={refRewardValue}
                                        onChange={(e) => setRefRewardValue(e.target.value)}
                                        className="w-full px-3 py-2 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Daily Bonus Limit</label>
                                    <input
                                        type="number"
                                        step="any"
                                        value={dailyBonusLimit}
                                        onChange={(e) => setDailyBonusLimit(e.target.value)}
                                        className="w-full px-3 py-2 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                </div>
                            </div>
                            <button
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runAction(
                                        "features",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/features`, {
                                                referralEnabled,
                                                referralReward: {
                                                    type: refRewardType,
                                                    value: Number(refRewardValue) || 0,
                                                },
                                                dailyBonusLimit: Number(dailyBonusLimit) || 0,
                                            }),
                                        "Site features saved."
                                    )
                                }
                                className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold"
                            >
                                Save Feature Flags
                            </button>
                        </div>

                        <div className="bg-white rounded-2xl p-6 space-y-3">
                            <h2 className="text-base font-semibold text-gray-900">Blocked Service IDs</h2>
                            <p className="text-xs text-gray-500">
                                Comma-separated service codes hidden from this tenant&apos;s end-users (e.g. wa, tg, ig).
                            </p>
                            <textarea
                                rows={3}
                                value={blockedInput}
                                onChange={(e) => setBlockedInput(e.target.value)}
                                placeholder="e.g. wa, tg, openai"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm font-mono outline-none"
                            />
                            <button
                                disabled={busyAction !== null}
                                onClick={() => {
                                    const list = blockedInput
                                        .split(",")
                                        .map((x) => x.trim())
                                        .filter(Boolean);
                                    runAction(
                                        "blockedServices",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/blocked-services`, {
                                                blockedServices: list,
                                            }),
                                        `Updated ${list.length} blocked service(s).`
                                    );
                                }}
                                className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold"
                            >
                                Save Blocked Services
                            </button>
                        </div>
                    </div>

                    {/* Per-Service Markups */}
                    <div className="bg-white rounded-2xl p-6 space-y-5">
                        <div>
                            <h2 className="text-base font-semibold text-gray-900">Per-Service Markup Overrides</h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Override profit margin for a specific service ID (and optional country). Use * for all countries.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-gray-50 p-4 rounded-xl">
                            <input
                                type="text"
                                placeholder="Service ID (e.g. wa) *"
                                value={newMarkup.service}
                                onChange={(e) => setNewMarkup({ ...newMarkup, service: e.target.value })}
                                className="px-3 py-2 bg-white rounded-lg text-xs outline-none"
                            />
                            <input
                                type="text"
                                placeholder="Service Label (WhatsApp)"
                                value={newMarkup.serviceName}
                                onChange={(e) => setNewMarkup({ ...newMarkup, serviceName: e.target.value })}
                                className="px-3 py-2 bg-white rounded-lg text-xs outline-none"
                            />
                            <input
                                type="text"
                                placeholder="Country (* or 1)"
                                value={newMarkup.country}
                                onChange={(e) => setNewMarkup({ ...newMarkup, country: e.target.value })}
                                className="px-3 py-2 bg-white rounded-lg text-xs outline-none"
                            />
                            <select
                                value={newMarkup.marginType}
                                onChange={(e) => setNewMarkup({ ...newMarkup, marginType: e.target.value })}
                                className="px-3 py-2 bg-white rounded-lg text-xs outline-none"
                            >
                                <option value="percent">Percent (%)</option>
                                <option value="fixed">Fixed (₦)</option>
                            </select>
                            <input
                                type="number"
                                step="any"
                                placeholder="Value"
                                value={newMarkup.marginValue}
                                onChange={(e) => setNewMarkup({ ...newMarkup, marginValue: e.target.value })}
                                className="px-3 py-2 bg-white rounded-lg text-xs outline-none"
                            />
                            <button
                                disabled={busyAction !== null || !newMarkup.service.trim()}
                                onClick={() =>
                                    runAction(
                                        "addMarkup",
                                        () =>
                                            api.put(`/api/admin/whitelabel/sites/${siteId}/service-markup`, {
                                                service: newMarkup.service.trim(),
                                                serviceName: newMarkup.serviceName.trim() || undefined,
                                                country: newMarkup.country.trim() || "*",
                                                marginType: newMarkup.marginType,
                                                marginValue: Number(newMarkup.marginValue) || 0,
                                            }),
                                        "Service markup rule saved.",
                                        "markups"
                                    )
                                }
                                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold disabled:opacity-40"
                            >
                                <Plus className="h-3.5 w-3.5" /> Upsert Rule
                            </button>
                        </div>

                        <div className="divide-y divide-gray-100">
                            {serviceMarkups.length === 0 ? (
                                <p className="text-xs text-gray-400 py-6 text-center">
                                    No custom per-service markup rules on this site yet.
                                </p>
                            ) : (
                                serviceMarkups.map((rule: any) => (
                                    <div key={rule._id} className="py-3 flex items-center justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-semibold text-gray-900">
                                                {rule.serviceName || rule.service}{" "}
                                                <span className="text-xs font-mono text-gray-500">
                                                    ({rule.service} • country: {rule.country || "*"})
                                                </span>
                                            </p>
                                            <p className="text-xs text-gray-500 font-mono">
                                                {rule.marginType === "fixed"
                                                    ? formatNaira(rule.marginValue)
                                                    : `${rule.marginValue}%`}
                                            </p>
                                        </div>
                                        <button
                                            disabled={busyAction !== null}
                                            onClick={() =>
                                                runAction(
                                                    `delMarkup_${rule._id}`,
                                                    () =>
                                                        api.delete(
                                                            `/api/admin/whitelabel/sites/${siteId}/service-markup/${rule._id}`
                                                        ),
                                                    "Markup rule removed.",
                                                    "markups"
                                                )
                                            }
                                            className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: END-USERS */}
            {activeTab === "users" && (
                <div className="space-y-4">
                    {selectedUser ? (
                        <div className="bg-white rounded-2xl p-6 space-y-6">
                            {/* Dedicated Single-User Detail View (hides remaining users table) */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setSelectedUser(null)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-800"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" /> Back to Users
                                    </button>
                                    <div>
                                        <h3 className="text-base font-bold text-gray-900">
                                            {[selectedUser.firstName, selectedUser.lastName].filter(Boolean).join(" ") ||
                                                selectedUser.name ||
                                                selectedUser.email}
                                        </h3>
                                        <p className="text-xs text-gray-500">
                                            {selectedUser.email} {selectedUser.phone ? `• ${selectedUser.phone}` : ""}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="text-right">
                                        <p className="text-[11px] text-gray-400">Wallet Balance (NGN)</p>
                                        <p className="text-lg font-bold font-mono text-gray-900">
                                            {formatNaira(selectedUser.walletBalance ?? selectedUser.balance ?? 0)}
                                        </p>
                                    </div>
                                    <span
                                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                            selectedUser.isBanned
                                                ? "bg-red-50 text-red-700"
                                                : "bg-emerald-50 text-emerald-700"
                                        }`}
                                    >
                                        {selectedUser.isBanned ? "BANNED" : "ACTIVE"}
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 rounded-xl p-4 text-xs">
                                <div>
                                    <p className="text-gray-400">User ID</p>
                                    <p className="font-mono font-semibold text-gray-800 truncate">{selectedUser._id}</p>
                                </div>
                                <div>
                                    <p className="text-gray-400">Phone</p>
                                    <p className="font-semibold text-gray-800">{selectedUser.phone || "—"}</p>
                                </div>
                                <div>
                                    <p className="text-gray-400">Joined</p>
                                    <p className="font-semibold text-gray-800">
                                        {selectedUser.createdAt
                                            ? new Date(selectedUser.createdAt).toLocaleDateString()
                                            : "—"}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-gray-400">Referral</p>
                                    <p className="font-semibold text-gray-800">
                                        {selectedUser.referralCode || "None"}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-gray-50 rounded-xl p-4 space-y-2.5">
                                    <p className="text-xs font-semibold text-gray-700">Adjust Wallet (₦)</p>
                                    <input
                                        type="number"
                                        step="any"
                                        placeholder="Amount in NGN (+/-)"
                                        value={userWalletAmt}
                                        onChange={(e) => setUserWalletAmt(e.target.value)}
                                        className="w-full px-3 py-2 bg-white rounded-lg text-xs outline-none"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Reason"
                                        value={userWalletReason}
                                        onChange={(e) => setUserWalletReason(e.target.value)}
                                        className="w-full px-3 py-2 bg-white rounded-lg text-xs outline-none"
                                    />
                                    <button
                                        disabled={busyAction !== null || !userWalletAmt}
                                        onClick={async () => {
                                            await runAction(
                                                "uWallet",
                                                () =>
                                                    api.post(
                                                        `/api/admin/whitelabel/wl-users/${selectedUser._id}/wallet/adjust`,
                                                        {
                                                            amount: Number(userWalletAmt),
                                                            reason: userWalletReason || "Admin adjustment",
                                                        }
                                                    ),
                                                "User wallet adjusted.",
                                                "users"
                                            );
                                            setUserWalletAmt("");
                                        }}
                                        className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40"
                                    >
                                        Apply Wallet Change
                                    </button>
                                </div>

                                <div className="bg-gray-50 rounded-xl p-4 space-y-2.5">
                                    <p className="text-xs font-semibold text-gray-700">Reset Password</p>
                                    <input
                                        type="text"
                                        placeholder="New password (optional if sending email)"
                                        value={userNewPass}
                                        onChange={(e) => setUserNewPass(e.target.value)}
                                        className="w-full px-3 py-2 bg-white rounded-lg text-xs outline-none"
                                    />
                                    <label className="flex items-center gap-2 text-xs text-gray-600">
                                        <input
                                            type="checkbox"
                                            checked={userSendResetEmail}
                                            onChange={(e) => setUserSendResetEmail(e.target.checked)}
                                        />
                                        Also send password reset email
                                    </label>
                                    <button
                                        disabled={busyAction !== null || (!userNewPass && !userSendResetEmail)}
                                        onClick={async () => {
                                            await runAction(
                                                "uPass",
                                                () =>
                                                    api.post(
                                                        `/api/admin/whitelabel/wl-users/${selectedUser._id}/reset-password`,
                                                        {
                                                            newPassword: userNewPass || undefined,
                                                            sendEmail: userSendResetEmail,
                                                        }
                                                    ),
                                                "User password reset completed.",
                                                "users"
                                            );
                                            setUserNewPass("");
                                        }}
                                        className="w-full py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold disabled:opacity-40"
                                    >
                                        Reset Password
                                    </button>
                                </div>

                                <div className="bg-gray-50 rounded-xl p-4 space-y-2.5">
                                    <p className="text-xs font-semibold text-gray-700">Transfer to Another Site</p>
                                    <select
                                        value={transferTargetSiteId}
                                        onChange={(e) => setTransferTargetSiteId(e.target.value)}
                                        className="w-full px-3 py-2 bg-white rounded-lg text-xs outline-none"
                                    >
                                        <option value="">Select destination site...</option>
                                        {allSitesList
                                            .filter((s) => s._id !== siteId)
                                            .map((s) => (
                                                <option key={s._id} value={s._id}>
                                                    {s.siteName} ({s.domain})
                                                </option>
                                            ))}
                                    </select>
                                    <button
                                        disabled={busyAction !== null || !transferTargetSiteId}
                                        onClick={async () => {
                                            await runAction(
                                                "uTransfer",
                                                () =>
                                                    api.post(
                                                        `/api/admin/whitelabel/wl-users/${selectedUser._id}/transfer-site`,
                                                        { targetSiteId: transferTargetSiteId }
                                                    ),
                                                "User transferred to target site.",
                                                "users"
                                            );
                                            setSelectedUser(null);
                                            setTransferTargetSiteId("");
                                        }}
                                        className="w-full py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-40"
                                    >
                                        Transfer User Site
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                    disabled={busyAction !== null}
                                    onClick={() =>
                                        runAction(
                                            "uBan",
                                            () =>
                                                api.put(`/api/admin/whitelabel/wl-users/${selectedUser._id}/ban`, {
                                                    isBanned: !selectedUser.isBanned,
                                                }),
                                            selectedUser.isBanned ? "User unbanned." : "User banned.",
                                            "users"
                                        )
                                    }
                                    className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                                >
                                    {selectedUser.isBanned ? "Unban User" : "Ban User"}
                                </button>
                                <button
                                    disabled={busyAction !== null}
                                    onClick={() =>
                                        runAction(
                                            "uLogout",
                                            () =>
                                                api.post(
                                                    `/api/admin/whitelabel/wl-users/${selectedUser._id}/force-logout`,
                                                    {}
                                                ),
                                            "All user JWT sessions invalidated.",
                                            "users"
                                        )
                                    }
                                    className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold"
                                >
                                    Force Logout Sessions
                                </button>
                                <button
                                    disabled={busyAction !== null}
                                    onClick={async () => {
                                        const res = await runAction(
                                            "uGhost",
                                            () =>
                                                api.post(
                                                    `/api/admin/whitelabel/wl-users/${selectedUser._id}/ghost-login`,
                                                    {}
                                                ),
                                            "Generated end-user ghost login token.",
                                            "users"
                                        );
                                        const token = res?.data?.token || res?.token;
                                        if (token) {
                                            openGhostSession(
                                                "user",
                                                `User Ghost (${selectedUser.email})`,
                                                token,
                                                res?.data?.domain || res?.domain
                                            );
                                        }
                                    }}
                                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold"
                                >
                                    Ghost Login as User
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="bg-white rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
                                <input
                                    type="text"
                                    placeholder="Search users on this site by email, name, or phone..."
                                    value={userSearch}
                                    onChange={(e) => {
                                        setUserSearch(e.target.value);
                                        setUsersPage(1);
                                    }}
                                    className="w-full sm:max-w-md px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                                <button
                                    onClick={() => fetchSiteUsers()}
                                    className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700"
                                >
                                    Reload Users
                                </button>
                            </div>

                            <div className="bg-white rounded-2xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-gray-50/80 text-xs uppercase text-gray-500">
                                            <tr>
                                                <th className="px-5 py-3.5 font-semibold">User</th>
                                                <th className="px-5 py-3.5 font-semibold">Email</th>
                                                <th className="px-5 py-3.5 font-semibold">Wallet (NGN)</th>
                                                <th className="px-5 py-3.5 font-semibold">Status</th>
                                                <th className="px-5 py-3.5 font-semibold text-right">Manage</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {users.length === 0 ? (
                                                <tr>
                                                    <td colSpan={5} className="px-5 py-10 text-center text-gray-400">
                                                        No end-users found on this white-label site.
                                                    </td>
                                                </tr>
                                            ) : (
                                                users.map((u: any) => (
                                                    <tr key={u._id} className="hover:bg-gray-50/50">
                                                        <td className="px-5 py-3 font-medium text-gray-900">
                                                            {[u.firstName, u.lastName].filter(Boolean).join(" ") ||
                                                                u.name ||
                                                                "User"}
                                                        </td>
                                                        <td className="px-5 py-3 text-gray-600">{u.email}</td>
                                                        <td className="px-5 py-3 font-mono text-gray-900">
                                                            {formatNaira(u.walletBalance ?? u.balance ?? 0)}
                                                        </td>
                                                        <td className="px-5 py-3">
                                                            <span
                                                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                                    u.isBanned
                                                                        ? "bg-red-50 text-red-700"
                                                                        : "bg-emerald-50 text-emerald-700"
                                                                }`}
                                                            >
                                                                {u.isBanned ? "BANNED" : "ACTIVE"}
                                                            </span>
                                                        </td>
                                                        <td className="px-5 py-3 text-right">
                                                            <button
                                                                onClick={() => setSelectedUser(u)}
                                                                className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-900 hover:text-white text-xs font-semibold transition-colors"
                                                            >
                                                                View Details
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                {usersTotalPages > 1 && (
                                    <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 text-xs text-gray-600">
                                        <span>
                                            Page {usersPage} of {usersTotalPages} ({usersTotal} users)
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                disabled={usersPage <= 1}
                                                onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                                                className="px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40 font-medium"
                                            >
                                                Prev
                                            </button>
                                            <button
                                                disabled={usersPage >= usersTotalPages}
                                                onClick={() => setUsersPage((p) => Math.min(usersTotalPages, p + 1))}
                                                className="px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40 font-medium"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* TAB 4: OWNER & BANKING */}
            {activeTab === "owner" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-6">
                        {/* Owner Controls */}
                        <div className="bg-white rounded-2xl p-6 space-y-4">
                            <h2 className="text-base font-semibold text-gray-900">Owner Account Controls</h2>
                            {owner ? (
                                <>
                                    <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-1">
                                        <p className="font-semibold text-gray-900">
                                            {[owner.firstName, owner.lastName].filter(Boolean).join(" ") || "Owner"}
                                        </p>
                                        <p className="text-xs text-gray-600">{owner.email}</p>
                                        <p className="text-xs text-gray-500">
                                            Available:{" "}
                                            <span className="font-mono font-semibold text-gray-900">
                                                {formatNaira(owner.availableEarnings || 0)}
                                            </span>{" "}
                                            • Pending:{" "}
                                            <span className="font-mono font-semibold text-gray-900">
                                                {formatNaira(owner.pendingEarnings || 0)}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <button
                                            disabled={busyAction !== null || !ownerId}
                                            onClick={() =>
                                                runAction(
                                                    "ownerFreeze",
                                                    () =>
                                                        api.put(
                                                            `/api/admin/whitelabel/owners/${ownerId}/freeze-earnings`,
                                                            { frozen: !owner.earningsFrozen }
                                                        ),
                                                    owner.earningsFrozen
                                                        ? "Owner earnings unfrozen."
                                                        : "Owner earnings frozen."
                                                )
                                            }
                                            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold"
                                        >
                                            <Snowflake className="h-4 w-4" />
                                            {owner.earningsFrozen ? "Unfreeze Earnings" : "Freeze Earnings"}
                                        </button>

                                        <button
                                            disabled={busyAction !== null || !ownerId}
                                            onClick={() =>
                                                runAction(
                                                    "ownerLogout",
                                                    () =>
                                                        api.post(
                                                            `/api/admin/whitelabel/owners/${ownerId}/force-logout`,
                                                            {}
                                                        ),
                                                    "Owner sessions revoked."
                                                )
                                            }
                                            className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold"
                                        >
                                            <LogOut className="h-4 w-4" />
                                            Force Logout Owner
                                        </button>

                                        <button
                                            disabled={busyAction !== null || !ownerId}
                                            onClick={() =>
                                                runAction(
                                                    "ownerBan",
                                                    () =>
                                                        api.put(`/api/admin/whitelabel/owners/${ownerId}/ban`, {
                                                            isBanned: !owner.isBanned,
                                                        }),
                                                    owner.isBanned ? "Owner unbanned." : "Owner banned."
                                                )
                                            }
                                            className="col-span-2 px-3 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                                        >
                                            {owner.isBanned ? "Unban Owner Account" : "Ban Owner Account"}
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <p className="text-xs text-gray-400">No owner profile linked to this site.</p>
                            )}
                        </div>

                        {/* Override Owner Credentials */}
                        {ownerId && (
                            <div className="bg-white rounded-2xl p-6 space-y-3">
                                <h2 className="text-base font-semibold text-gray-900">
                                    Override Owner Credentials
                                </h2>
                                <div className="space-y-2.5">
                                    <input
                                        type="email"
                                        placeholder="Owner Email"
                                        value={ownerOverride.email}
                                        onChange={(e) =>
                                            setOwnerOverride({ ...ownerOverride, email: e.target.value })
                                        }
                                        className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Phone"
                                        value={ownerOverride.phone}
                                        onChange={(e) =>
                                            setOwnerOverride({ ...ownerOverride, phone: e.target.value })
                                        }
                                        className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                    <input
                                        type="password"
                                        placeholder="New Password (leave blank to keep current)"
                                        value={ownerOverride.password}
                                        onChange={(e) =>
                                            setOwnerOverride({ ...ownerOverride, password: e.target.value })
                                        }
                                        className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                </div>
                                <button
                                    disabled={busyAction !== null}
                                    onClick={() => {
                                        const payload: any = {
                                            email: ownerOverride.email.trim() || undefined,
                                            phone: ownerOverride.phone.trim() || undefined,
                                        };
                                        if (ownerOverride.password.trim()) payload.password = ownerOverride.password.trim();
                                        runAction(
                                            "ownerCreds",
                                            () => api.put(`/api/admin/whitelabel/owners/${ownerId}/override`, payload),
                                            "Owner credentials updated."
                                        );
                                    }}
                                    className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold"
                                >
                                    Save Owner Credentials
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="space-y-6">
                        {/* Unmasked Bank Details Override */}
                        {ownerId && (
                            <div className="bg-white rounded-2xl p-6 space-y-3">
                                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                                    <Landmark className="h-4 w-4 text-gray-700" />
                                    Owner Payout Bank Details
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <input
                                        type="text"
                                        placeholder="Bank Name *"
                                        value={bankDetails.bankName}
                                        onChange={(e) =>
                                            setBankDetails({ ...bankDetails, bankName: e.target.value })
                                        }
                                        className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Bank Code *"
                                        value={bankDetails.bankCode}
                                        onChange={(e) =>
                                            setBankDetails({ ...bankDetails, bankCode: e.target.value })
                                        }
                                        className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Account Number *"
                                        value={bankDetails.accountNumber}
                                        onChange={(e) =>
                                            setBankDetails({ ...bankDetails, accountNumber: e.target.value })
                                        }
                                        className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Account Name"
                                        value={bankDetails.accountName}
                                        onChange={(e) =>
                                            setBankDetails({ ...bankDetails, accountName: e.target.value })
                                        }
                                        className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                    />
                                </div>
                                <button
                                    disabled={
                                        busyAction !== null ||
                                        !bankDetails.bankName ||
                                        !bankDetails.accountNumber ||
                                        !bankDetails.bankCode
                                    }
                                    onClick={() =>
                                        runAction(
                                            "bankOverride",
                                            () =>
                                                api.put(`/api/admin/whitelabel/owners/${ownerId}/bank-details`, bankDetails),
                                            "Owner bank details overridden."
                                        )
                                    }
                                    className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold disabled:opacity-40"
                                >
                                    Override Bank Details
                                </button>
                            </div>
                        )}

                        {/* Transfer Site Ownership */}
                        <div className="bg-white rounded-2xl p-6 space-y-3">
                            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                                <ArrowRightLeft className="h-4 w-4 text-indigo-600" />
                                Transfer Site Ownership
                            </h2>
                            <p className="text-xs text-gray-500">
                                Transfer this site to an existing owner email or provide password details to create a new owner.
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input
                                    type="email"
                                    placeholder="New Owner Email *"
                                    value={transferOwnerForm.newOwnerEmail}
                                    onChange={(e) =>
                                        setTransferOwnerForm({ ...transferOwnerForm, newOwnerEmail: e.target.value })
                                    }
                                    className="sm:col-span-2 px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                                <input
                                    type="text"
                                    placeholder="First Name (if new)"
                                    value={transferOwnerForm.newOwnerFirstName}
                                    onChange={(e) =>
                                        setTransferOwnerForm({ ...transferOwnerForm, newOwnerFirstName: e.target.value })
                                    }
                                    className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                                <input
                                    type="text"
                                    placeholder="Last Name (if new)"
                                    value={transferOwnerForm.newOwnerLastName}
                                    onChange={(e) =>
                                        setTransferOwnerForm({ ...transferOwnerForm, newOwnerLastName: e.target.value })
                                    }
                                    className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                                <input
                                    type="password"
                                    placeholder="Password (required if new email)"
                                    value={transferOwnerForm.newOwnerPassword}
                                    onChange={(e) =>
                                        setTransferOwnerForm({ ...transferOwnerForm, newOwnerPassword: e.target.value })
                                    }
                                    className="sm:col-span-2 px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                                />
                            </div>
                            <button
                                disabled={busyAction !== null || !transferOwnerForm.newOwnerEmail.trim()}
                                onClick={() =>
                                    runAction(
                                        "transferOwner",
                                        () =>
                                            api.post(`/api/admin/whitelabel/sites/${siteId}/transfer-owner`, {
                                                newOwnerEmail: transferOwnerForm.newOwnerEmail.trim(),
                                                newOwnerFirstName: transferOwnerForm.newOwnerFirstName.trim() || undefined,
                                                newOwnerLastName: transferOwnerForm.newOwnerLastName.trim() || undefined,
                                                newOwnerPassword: transferOwnerForm.newOwnerPassword || undefined,
                                            }),
                                        "Site ownership transferred."
                                    )
                                }
                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-40"
                            >
                                Transfer Ownership
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 5: TRANSACTIONS & VOID */}
            {activeTab === "transactions" && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <select
                                value={txTypeFilter}
                                onChange={(e) => {
                                    setTxTypeFilter(e.target.value);
                                    setTxPage(1);
                                }}
                                className="px-3.5 py-2 bg-gray-50 rounded-xl text-sm outline-none"
                            >
                                <option value="">All Types</option>
                                <option value="deposit">Deposit</option>
                                <option value="order_charge">Order Charge</option>
                                <option value="order_refund">Order Refund</option>
                                <option value="admin_override">Admin Override</option>
                                <option value="void_reversal">Void Reversal</option>
                            </select>
                            <span className="text-xs text-gray-500">{txTotal} transaction(s)</span>
                        </div>
                        <button
                            onClick={() => fetchSiteTransactions()}
                            className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold"
                        >
                            Refresh
                        </button>
                    </div>

                    {voidTargetTx && (
                        <div className="bg-red-50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-red-900">
                                    Void & Reverse Transaction {voidTargetTx.reference} ({formatNaira(voidTargetTx.amount)})
                                </p>
                                <input
                                    type="text"
                                    placeholder="Required reason for audit log..."
                                    value={voidReason}
                                    onChange={(e) => setVoidReason(e.target.value)}
                                    className="w-full mt-2 px-3 py-2 bg-white rounded-lg text-xs outline-none"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    disabled={busyAction !== null || !voidReason.trim()}
                                    onClick={async () => {
                                        await runAction(
                                            "voidTx",
                                            () =>
                                                api.post(
                                                    `/api/admin/whitelabel/transactions/${voidTargetTx._id}/void`,
                                                    { reason: voidReason.trim() }
                                                ),
                                            "Transaction voided and reversed.",
                                            "tx"
                                        );
                                        setVoidTargetTx(null);
                                        setVoidReason("");
                                    }}
                                    className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold disabled:opacity-40"
                                >
                                    Confirm Void
                                </button>
                                <button
                                    onClick={() => {
                                        setVoidTargetTx(null);
                                        setVoidReason("");
                                    }}
                                    className="px-3 py-2 rounded-xl bg-white text-xs font-semibold text-gray-600"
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
                                        <th className="px-5 py-3.5 font-semibold">Type</th>
                                        <th className="px-5 py-3.5 font-semibold">Amount</th>
                                        <th className="px-5 py-3.5 font-semibold">Date</th>
                                        <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {transactions.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-10 text-center text-gray-400">
                                                No transactions found for this site.
                                            </td>
                                        </tr>
                                    ) : (
                                        transactions.map((tx: any) => (
                                            <tr key={tx._id} className="hover:bg-gray-50/50">
                                                <td className="px-5 py-3">
                                                    <p className="text-xs font-mono text-gray-800">{tx.reference}</p>
                                                    <p className="text-xs text-gray-500">{tx.description}</p>
                                                </td>
                                                <td className="px-5 py-3 text-xs font-medium text-gray-700">
                                                    {tx.type}
                                                </td>
                                                <td className="px-5 py-3 font-mono text-xs font-semibold text-gray-900">
                                                    {formatNaira(tx.amount)}
                                                </td>
                                                <td className="px-5 py-3 text-xs text-gray-500">
                                                    {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : "—"}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    {tx.type !== "void_reversal" && !tx.isVoided ? (
                                                        <button
                                                            onClick={() => setVoidTargetTx(tx)}
                                                            className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                                                        >
                                                            Void
                                                        </button>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">Reversed</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {txTotalPages > 1 && (
                            <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 text-xs text-gray-600">
                                <span>
                                    Page {txPage} of {txTotalPages} ({txTotal} transactions)
                                </span>
                                <div className="flex items-center gap-2">
                                    <button
                                        disabled={txPage <= 1}
                                        onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                                        className="px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40 font-medium"
                                    >
                                        Prev
                                    </button>
                                    <button
                                        disabled={txPage >= txTotalPages}
                                        onClick={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                                        className="px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40 font-medium"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
