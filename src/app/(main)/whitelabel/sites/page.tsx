"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import {
    Globe,
    Search,
    Plus,
    RefreshCw,
    ExternalLink,
    CheckCircle2,
    AlertTriangle,
    ChevronLeft,
    ChevronRight,
    X,
    ArrowUpRight,
} from "lucide-react";

interface WhitelabelSite {
    _id: string;
    siteName: string;
    domain: string;
    tier?: string;
    status?: string;
    adminMaintenance?: boolean;
    walletBalance?: number;
    pricing?: {
        marginType?: string;
        marginValue?: number;
    };
    ownerId?: {
        _id: string;
        email?: string;
        firstName?: string;
        lastName?: string;
        isBanned?: boolean;
        pendingEarnings?: number;
        availableEarnings?: number;
    } | string;
    createdAt?: string;
}

export default function WhiteLabelSitesPage() {
    const [sites, setSites] = useState<WhitelabelSite[]>([]);
    const [ownersMatch, setOwnersMatch] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [tierFilter, setTierFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalSites, setTotalSites] = useState(0);

    const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [showCreate, setShowCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState({
        siteName: "",
        domain: "",
        tier: "pro",
        ownerFirstName: "",
        ownerLastName: "",
        ownerEmail: "",
        ownerPassword: "",
        ownerPhone: "",
        marginType: "percent",
        marginValue: "20",
    });

    const loadDirectory = useCallback(async (targetPage = page) => {
        setLoading(true);
        try {
            if (searchQuery.trim().length >= 2) {
                const res = await api.get(
                    `/api/admin/whitelabel/search?q=${encodeURIComponent(searchQuery.trim())}&types=site,owner`
                );
                const payload = res.data || res;
                setSites(payload.sites || []);
                setOwnersMatch(payload.owners || []);
                setTotalSites((payload.sites || []).length);
                setTotalPages(1);
            } else {
                const params = new URLSearchParams({
                    page: String(targetPage),
                    limit: "20",
                });
                if (tierFilter !== "all") params.set("tier", tierFilter);
                if (statusFilter !== "all") params.set("status", statusFilter);

                const res = await api.get(`/api/admin/whitelabel/sites?${params.toString()}`);
                const payload = res.data || res;
                setSites(payload.sites || []);
                setOwnersMatch([]);
                setTotalSites(payload.total ?? (payload.sites || []).length);
                setTotalPages(payload.pages || 1);
            }
        } catch (err: any) {
            setBanner({
                type: "error",
                text: err?.message || "Failed to fetch white-label sites.",
            });
        } finally {
            setLoading(false);
        }
    }, [page, searchQuery, tierFilter, statusFilter]);

    useEffect(() => {
        loadDirectory(page);
    }, [loadDirectory, page]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        loadDirectory(1);
    };

    const handleCreateSite = async (e: React.FormEvent) => {
        e.preventDefault();
        setBanner(null);
        setCreating(true);
        try {
            const payload = {
                siteName: form.siteName.trim(),
                domain: form.domain.trim().toLowerCase(),
                tier: form.tier,
                ownerFirstName: form.ownerFirstName.trim(),
                ownerLastName: form.ownerLastName.trim(),
                ownerEmail: form.ownerEmail.trim().toLowerCase(),
                ownerPassword: form.ownerPassword,
                ownerPhone: form.ownerPhone.trim() || undefined,
                marginType: form.marginType,
                marginValue: Number(form.marginValue) || 0,
            };
            const res = await api.post("/api/admin/whitelabel/sites", payload);
            const createdSite = res?.data?.site || res?.site;
            setBanner({
                type: "success",
                text: `Created white-label site "${createdSite?.siteName || payload.siteName}" (${payload.domain}).`,
            });
            setForm({
                siteName: "",
                domain: "",
                tier: "pro",
                ownerFirstName: "",
                ownerLastName: "",
                ownerEmail: "",
                ownerPassword: "",
                ownerPhone: "",
                marginType: "percent",
                marginValue: "20",
            });
            setShowCreate(false);
            setPage(1);
            loadDirectory(1);
        } catch (err: any) {
            setBanner({
                type: "error",
                text: err?.message || "Failed to provision white-label site.",
            });
        } finally {
            setCreating(false);
        }
    };

    const formatNaira = (val: number) =>
        `₦${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                        White-Label Sites
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Provision new partner platforms, filter by tier or status, and open any site&apos;s command center.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => loadDirectory(page)}
                        disabled={loading}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium transition-colors"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                    <button
                        onClick={() => setShowCreate((v) => !v)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold transition-colors"
                    >
                        {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        {showCreate ? "Close Form" : "Provision Site"}
                    </button>
                </div>
            </div>

            {/* Inline Status Banner */}
            {banner && (
                <div
                    className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm ${
                        banner.type === "success"
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-red-50 text-red-700"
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
                    <button
                        onClick={() => setBanner(null)}
                        className="text-xs font-semibold opacity-70 hover:opacity-100"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Create Site Panel */}
            {showCreate && (
                <form
                    onSubmit={handleCreateSite}
                    className="bg-white rounded-2xl p-6 space-y-5"
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-semibold text-gray-900">
                                Provision New White-Label Site
                            </h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Creates both the platform tenant and its owner account (or links to an existing owner email).
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Site Name *
                            </label>
                            <input
                                required
                                type="text"
                                value={form.siteName}
                                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                                placeholder="Acme SMS"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Domain (no https://) *
                            </label>
                            <input
                                required
                                type="text"
                                value={form.domain}
                                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                                placeholder="acmesms.com"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Tier
                            </label>
                            <select
                                value={form.tier}
                                onChange={(e) => setForm({ ...form, tier: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none"
                            >
                                <option value="mini">Mini</option>
                                <option value="pro">Pro</option>
                                <option value="max">Max</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Owner First Name *
                            </label>
                            <input
                                required
                                type="text"
                                value={form.ownerFirstName}
                                onChange={(e) => setForm({ ...form, ownerFirstName: e.target.value })}
                                placeholder="John"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Owner Last Name *
                            </label>
                            <input
                                required
                                type="text"
                                value={form.ownerLastName}
                                onChange={(e) => setForm({ ...form, ownerLastName: e.target.value })}
                                placeholder="Doe"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Owner Email *
                            </label>
                            <input
                                required
                                type="email"
                                value={form.ownerEmail}
                                onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                                placeholder="owner@acmesms.com"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Owner Password *
                            </label>
                            <input
                                required
                                type="password"
                                minLength={6}
                                value={form.ownerPassword}
                                onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                                placeholder="Min 6 characters"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                Owner Phone (optional)
                            </label>
                            <input
                                type="text"
                                value={form.ownerPhone}
                                onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
                                placeholder="+2348000000000"
                                className="w-full px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                    Margin Type
                                </label>
                                <select
                                    value={form.marginType}
                                    onChange={(e) => setForm({ ...form, marginType: e.target.value })}
                                    className="w-full px-3 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none"
                                >
                                    <option value="percent">Percent (%)</option>
                                    <option value="fixed">Fixed (₦)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                    Margin Value
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={form.marginValue}
                                    onChange={(e) => setForm({ ...form, marginValue: e.target.value })}
                                    className="w-full px-3 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => setShowCreate(false)}
                            className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={creating}
                            className="px-5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold disabled:opacity-50"
                        >
                            {creating ? "Provisioning..." : "Create Site & Owner"}
                        </button>
                    </div>
                </form>
            )}

            {/* Search & Filters */}
            <div className="bg-white rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                <form onSubmit={handleSearchSubmit} className="relative flex-1 flex items-center gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by site name, domain, or owner email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-900 outline-none focus:ring-2 focus:ring-gray-900/10"
                        />
                    </div>
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setPage(1);
                            }}
                            className="px-3 py-2.5 rounded-xl bg-gray-100 text-xs font-medium text-gray-600 hover:bg-gray-200"
                        >
                            Clear
                        </button>
                    )}
                    <button
                        type="submit"
                        className="px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-medium"
                    >
                        Search
                    </button>
                </form>

                <div className="flex items-center gap-2 flex-wrap">
                    <select
                        value={tierFilter}
                        onChange={(e) => {
                            setTierFilter(e.target.value);
                            setPage(1);
                        }}
                        disabled={searchQuery.trim().length >= 2}
                        className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-700 outline-none disabled:opacity-50"
                    >
                        <option value="all">All Tiers</option>
                        <option value="mini">Mini</option>
                        <option value="pro">Pro</option>
                        <option value="max">Max</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                        }}
                        disabled={searchQuery.trim().length >= 2}
                        className="px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-700 outline-none disabled:opacity-50"
                    >
                        <option value="all">All Statuses</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                    </select>

                    <span className="text-xs font-medium text-gray-500 px-2">
                        {totalSites} site{totalSites === 1 ? "" : "s"}
                    </span>
                </div>
            </div>

            {/* Owner matches if search returned owners directly */}
            {ownersMatch.length > 0 && (
                <div className="bg-white rounded-2xl p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                        Matching Owners ({ownersMatch.length})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {ownersMatch.map((o: any) => (
                            <span
                                key={o._id}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-50 text-xs text-gray-700"
                            >
                                <span className="font-semibold">
                                    {o.firstName} {o.lastName}
                                </span>
                                <span className="text-gray-500">{o.email}</span>
                                <span className="font-mono text-emerald-700">
                                    Avail: {formatNaira(o.availableEarnings || 0)}
                                </span>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Sites Table */}
            <div className="bg-white rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50/70 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-5 py-3.5 font-semibold">Platform</th>
                                <th className="px-5 py-3.5 font-semibold">Owner</th>
                                <th className="px-5 py-3.5 font-semibold">Tier</th>
                                <th className="px-5 py-3.5 font-semibold">Margin</th>
                                <th className="px-5 py-3.5 font-semibold">Wallet</th>
                                <th className="px-5 py-3.5 font-semibold">Status</th>
                                <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-12 text-center text-gray-400">
                                        Loading white-label sites...
                                    </td>
                                </tr>
                            ) : sites.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-12 text-center text-gray-400">
                                        No white-label sites matched your filters.
                                    </td>
                                </tr>
                            ) : (
                                sites.map((site) => {
                                    const ownerObj =
                                        typeof site.ownerId === "object" && site.ownerId !== null
                                            ? site.ownerId
                                            : null;
                                    const status = (site.status || "active").toLowerCase();
                                    return (
                                        <tr key={site._id} className="hover:bg-gray-50/60 transition-colors">
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-9 w-9 rounded-xl bg-gray-100 flex items-center justify-center text-gray-700 shrink-0">
                                                        <Globe className="h-4 w-4" />
                                                    </div>
                                                    <div>
                                                        <Link
                                                            href={`/whitelabel/sites/${site._id}`}
                                                            className="font-semibold text-gray-900 hover:underline block"
                                                        >
                                                            {site.siteName || "Unnamed Site"}
                                                        </Link>
                                                        <a
                                                            href={`https://${site.domain}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-xs text-gray-500 hover:text-gray-800 inline-flex items-center gap-1"
                                                        >
                                                            {site.domain}
                                                            <ExternalLink className="h-3 w-3" />
                                                        </a>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                {ownerObj ? (
                                                    <div>
                                                        <p className="font-medium text-gray-800 text-xs">
                                                            {[ownerObj.firstName, ownerObj.lastName]
                                                                .filter(Boolean)
                                                                .join(" ") || "Owner"}
                                                        </p>
                                                        <p className="text-xs text-gray-500">
                                                            {ownerObj.email}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-400">—</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-semibold uppercase">
                                                    {site.tier || "mini"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-xs font-mono text-gray-700">
                                                {site.pricing?.marginType === "fixed"
                                                    ? formatNaira(site.pricing?.marginValue || 0)
                                                    : `${site.pricing?.marginValue ?? 0}%`}
                                            </td>
                                            <td className="px-5 py-3.5 text-xs font-mono text-gray-900">
                                                {formatNaira(site.walletBalance || 0)}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span
                                                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                            status === "active"
                                                                ? "bg-emerald-50 text-emerald-700"
                                                                : "bg-red-50 text-red-700"
                                                        }`}
                                                    >
                                                        {status}
                                                    </span>
                                                    {site.adminMaintenance && (
                                                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                                                            Maint
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <Link
                                                    href={`/whitelabel/sites/${site._id}`}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-900 hover:text-white text-gray-800 text-xs font-semibold transition-colors"
                                                >
                                                    Control
                                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 text-xs text-gray-600">
                        <span>
                            Page {page} of {totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-40"
                            >
                                <ChevronLeft className="h-3.5 w-3.5" /> Prev
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-40"
                            >
                                Next <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
