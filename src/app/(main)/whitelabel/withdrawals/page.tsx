"use client";

import React, { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import {
    Wallet,
    RefreshCw,
    CheckCircle2,
    AlertTriangle,
    Search,
    Send,
    XCircle,
    Check,
    Zap,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

export default function WhitelabelWithdrawalsPage() {
    const [withdrawals, setWithdrawals] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [actionTarget, setActionTarget] = useState<{ item: any; mode: "approve" | "reject" | "settle" } | null>(null);
    const [adminNote, setAdminNote] = useState("");

    const formatNaira = (val: number) =>
        `₦${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

    const fetchWithdrawals = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                status: statusFilter,
                page: String(page),
                limit: "25",
            });
            if (searchQuery.trim()) params.set("search", searchQuery.trim());
            const res = await api.get(`/api/admin/whitelabel/withdrawals?${params.toString()}`);
            const payload = res.data || res;
            setWithdrawals(payload.withdrawals || []);
            setTotalPages(payload.pages || 1);
            setTotalCount(payload.total ?? (payload.withdrawals || []).length);
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to load owner withdrawals." });
        } finally {
            setLoading(false);
        }
    }, [statusFilter, searchQuery, page]);

    useEffect(() => {
        fetchWithdrawals();
    }, [fetchWithdrawals]);

    const handleSubmitModalAction = async () => {
        if (!actionTarget) return;
        const { item, mode } = actionTarget;
        setBusyId(item._id);
        setBanner(null);
        try {
            if (mode === "approve" || mode === "reject") {
                const res = await api.put(`/api/admin/whitelabel/withdrawals/${item._id}`, {
                    action: mode,
                    adminNote: adminNote.trim() || undefined,
                });
                setBanner({
                    type: "success",
                    text: res?.message || `Withdrawal ${mode === "approve" ? "approved" : "rejected"}.`,
                });
            } else if (mode === "settle") {
                const res = await api.put(`/api/admin/whitelabel/withdrawals/${item._id}/settle`, {
                    adminNote: adminNote.trim() || undefined,
                });
                setBanner({ type: "success", text: res?.message || "Withdrawal marked manually settled." });
            }
            setActionTarget(null);
            setAdminNote("");
            fetchWithdrawals();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to process withdrawal action." });
        } finally {
            setBusyId(null);
        }
    };

    const handleExpedite = async (id: string) => {
        setBusyId(id);
        setBanner(null);
        try {
            const res = await api.post(`/api/admin/whitelabel/withdrawals/${id}/expedite`, {});
            setBanner({ type: "success", text: res?.message || "Withdrawal expedited via payout gateway." });
            fetchWithdrawals();
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to expedite withdrawal." });
        } finally {
            setBusyId(null);
        }
    };

    const statusBadge = (status?: string) => {
        const s = (status || "").toLowerCase();
        if (s === "approved" || s === "settled" || s === "paid")
            return "bg-emerald-50 text-emerald-700";
        if (s === "rejected" || s === "failed") return "bg-red-50 text-red-700";
        if (s === "manual_pending") return "bg-amber-50 text-amber-700";
        return "bg-indigo-50 text-indigo-700";
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                        White-Label Owner Withdrawals
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Approve or reject partner payouts, manually mark bank transfers settled, or expedite gateway transfers.
                    </p>
                </div>
                <button
                    onClick={() => fetchWithdrawals()}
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

            {/* Action Confirmation Drawer */}
            {actionTarget && (
                <div className="bg-white rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-gray-900 capitalize">
                            {actionTarget.mode} Withdrawal ({formatNaira(actionTarget.item.amount)})
                        </p>
                        <button
                            onClick={() => {
                                setActionTarget(null);
                                setAdminNote("");
                            }}
                            className="text-xs font-semibold text-gray-500"
                        >
                            Cancel
                        </button>
                    </div>
                    <p className="text-xs text-gray-500">
                        Owner: {actionTarget.item.ownerId?.email || "—"} • Bank:{" "}
                        {actionTarget.item.bankDetails?.bankName || "—"} (
                        {actionTarget.item.bankDetails?.accountNumber || "—"})
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            type="text"
                            placeholder={
                                actionTarget.mode === "reject"
                                    ? "Rejection reason (sent/shown to owner)..."
                                    : "Optional admin note or payout reference..."
                            }
                            value={adminNote}
                            onChange={(e) => setAdminNote(e.target.value)}
                            className="flex-1 px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                        />
                        <button
                            disabled={busyId !== null}
                            onClick={handleSubmitModalAction}
                            className={`px-5 py-2.5 rounded-xl text-white text-sm font-semibold ${
                                actionTarget.mode === "reject"
                                    ? "bg-red-600 hover:bg-red-700"
                                    : "bg-gray-900 hover:bg-gray-800"
                            }`}
                        >
                            Confirm {actionTarget.mode}
                        </button>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="bg-white rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by account number, bank name, owner email, or reference..."
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setPage(1);
                        }}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-xl text-sm outline-none"
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {["all", "pending", "manual_pending", "approved", "rejected"].map((st) => (
                        <button
                            key={st}
                            onClick={() => {
                                setStatusFilter(st);
                                setPage(1);
                            }}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize transition-colors ${
                                statusFilter === st
                                    ? "bg-gray-900 text-white"
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                        >
                            {st.replace("_", " ")}
                        </button>
                    ))}
                    <span className="text-xs text-gray-500 pl-2">{totalCount} total</span>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50/80 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-5 py-3.5 font-semibold">Owner & Site</th>
                                <th className="px-5 py-3.5 font-semibold">Bank Account</th>
                                <th className="px-5 py-3.5 font-semibold">Amount</th>
                                <th className="px-5 py-3.5 font-semibold">Status</th>
                                <th className="px-5 py-3.5 font-semibold">Requested</th>
                                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                                        Loading withdrawals...
                                    </td>
                                </tr>
                            ) : withdrawals.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                                        No withdrawal requests found.
                                    </td>
                                </tr>
                            ) : (
                                withdrawals.map((w: any) => {
                                    const st = (w.status || "pending").toLowerCase();
                                    const canReview = st === "pending" || st === "manual_pending";
                                    return (
                                        <tr key={w._id} className="hover:bg-gray-50/50">
                                            <td className="px-5 py-3.5">
                                                <p className="font-medium text-gray-900 text-xs">
                                                    {w.ownerId?.email || "Unknown Owner"}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {w.siteId?.siteName || w.siteId?.domain || "—"}
                                                </p>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <p className="text-xs font-medium text-gray-800">
                                                    {w.bankDetails?.bankName || "—"}
                                                </p>
                                                <p className="text-xs font-mono text-gray-500">
                                                    {w.bankDetails?.accountNumber || "—"} •{" "}
                                                    {w.bankDetails?.accountName || ""}
                                                </p>
                                            </td>
                                            <td className="px-5 py-3.5 font-mono text-xs font-bold text-gray-900">
                                                {formatNaira(w.amount)}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span
                                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusBadge(
                                                        w.status
                                                    )}`}
                                                >
                                                    {w.status}
                                                </span>
                                                {w.adminNote && (
                                                    <p className="text-[11px] text-gray-400 mt-1 max-w-[180px] truncate">
                                                        {w.adminNote}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-xs text-gray-500">
                                                {w.createdAt ? new Date(w.createdAt).toLocaleString() : "—"}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                                    {canReview && (
                                                        <>
                                                            <button
                                                                disabled={busyId === w._id}
                                                                onClick={() =>
                                                                    setActionTarget({ item: w, mode: "approve" })
                                                                }
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                                                            >
                                                                <Check className="h-3.5 w-3.5" /> Approve
                                                            </button>
                                                            <button
                                                                disabled={busyId === w._id}
                                                                onClick={() =>
                                                                    setActionTarget({ item: w, mode: "reject" })
                                                                }
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                                                            >
                                                                <XCircle className="h-3.5 w-3.5" /> Reject
                                                            </button>
                                                        </>
                                                    )}
                                                    {st !== "approved" && st !== "rejected" && (
                                                        <>
                                                            <button
                                                                disabled={busyId === w._id}
                                                                onClick={() =>
                                                                    setActionTarget({ item: w, mode: "settle" })
                                                                }
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold"
                                                            >
                                                                <Send className="h-3 w-3" /> Settle
                                                            </button>
                                                            <button
                                                                disabled={busyId === w._id}
                                                                onClick={() => handleExpedite(w._id)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold"
                                                            >
                                                                <Zap className="h-3 w-3" /> Expedite
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 text-xs text-gray-600">
                        <span>
                            Page {page} of {totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40"
                            >
                                <ChevronLeft className="h-3.5 w-3.5" /> Prev
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 disabled:opacity-40"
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
