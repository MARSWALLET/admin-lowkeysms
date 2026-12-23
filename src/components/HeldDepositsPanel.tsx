"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert, CheckCircle2, XCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";

interface HeldDeposit {
    _id: string;
    amount: number;
    currency: string;
    createdAt: string;
    user?: {
        _id: string;
        name?: string;
        email?: string;
        currency?: string;
    };
    metadata?: {
        reference?: string;
        providerReference?: string;
        accountNumber?: string;
        bankName?: string;
        holdCategory?: "maintenance" | "velocity_glitch" | "high_value" | string;
        holdReason?: string;
        heldAt?: string;
    };
}

interface HeldDepositsPanelProps {
    onResolved?: () => void;
}

export function HeldDepositsPanel({ onResolved }: HeldDepositsPanelProps) {
    const [heldDeposits, setHeldDeposits] = useState<HeldDeposit[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [bannerMsg, setBannerMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const fetchHeld = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get("/api/admin/held-deposits");
            setHeldDeposits(Array.isArray(res?.data) ? res.data : []);
        } catch (err) {
            console.error("Failed to fetch held deposits:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchHeld();
    }, [fetchHeld]);

    const handleApprove = async (tx: HeldDeposit) => {
        const ok = window.confirm(
            `Approve and credit ₦${Number(tx.amount).toLocaleString()} to ${tx.user?.email || "this user"}? Make sure you verified this transfer is NOT a duplicate glitch.`
        );
        if (!ok) return;
        setBusyId(tx._id);
        setBannerMsg(null);
        try {
            const res = await api.post(`/api/admin/held-deposits/${tx._id}/approve`, {});
            setBannerMsg({ type: "success", text: res?.message || "Deposit approved and credited." });
            await fetchHeld();
            onResolved?.();
        } catch (err: any) {
            setBannerMsg({ type: "error", text: err?.response?.data?.message || err?.message || "Failed to approve deposit." });
        } finally {
            setBusyId(null);
        }
    };

    const handleReject = async (tx: HeldDeposit) => {
        const reason = window.prompt(
            `Reject ₦${Number(tx.amount).toLocaleString()} deposit from ${tx.user?.email || "user"} (NO balance will be credited). Enter reason:`,
            tx.metadata?.holdCategory === "velocity_glitch"
                ? "Rejected by admin (duplicate/glitch transfer)"
                : "Rejected by admin after review"
        );
        if (reason === null) return;
        setBusyId(tx._id);
        setBannerMsg(null);
        try {
            const res = await api.post(`/api/admin/held-deposits/${tx._id}/reject`, { reason });
            setBannerMsg({ type: "success", text: res?.message || "Held deposit rejected." });
            await fetchHeld();
            onResolved?.();
        } catch (err: any) {
            setBannerMsg({ type: "error", text: err?.response?.data?.message || err?.message || "Failed to reject deposit." });
        } finally {
            setBusyId(null);
        }
    };

    const getCategoryBadge = (cat?: string) => {
        if (cat === "velocity_glitch") {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-100 text-rose-700">Duplicate Glitch</span>;
        }
        if (cat === "maintenance") {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">Maintenance Mode</span>;
        }
        if (cat === "high_value") {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-100 text-indigo-700">High Value</span>;
        }
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-700">Under Review</span>;
    };

    if (!loading && heldDeposits.length === 0 && !bannerMsg) {
        return (
            <div className="mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-800">
                <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
                    <span>
                        <strong>Bank Deposit Safeguards Active:</strong> 0 held/flagged deposits pending review.
                    </span>
                </div>
                <button
                    type="button"
                    onClick={fetchHeld}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                    <RefreshCw size={12} /> Refresh
                </button>
            </div>
        );
    }

    return (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <ShieldAlert size={18} className="text-amber-700 shrink-0" />
                    <div>
                        <h2 className="text-sm font-bold text-amber-950">
                            Held Bank Deposits Pending Review ({heldDeposits.length})
                        </h2>
                        <p className="text-xs text-amber-800">
                            Paused automatically by Maintenance Mode, Duplicate Glitch Protection, or High-Value Cap. No balance has been credited yet.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={fetchHeld}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                    <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
                </button>
            </div>

            {bannerMsg && (
                <div className={`px-3 py-2 rounded-xl text-xs font-medium border ${
                    bannerMsg.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                }`}>
                    {bannerMsg.text}
                </div>
            )}

            {heldDeposits.length > 0 && (
                <div className="space-y-2">
                    {heldDeposits.map((tx) => (
                        <div
                            key={tx._id}
                            className="bg-white rounded-xl border border-amber-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-bold text-gray-900">
                                        {tx.currency === "NGN" ? "₦" : "$"}{Number(tx.amount).toLocaleString()}
                                    </span>
                                    {getCategoryBadge(tx.metadata?.holdCategory)}
                                    {tx.user?._id ? (
                                        <Link
                                            href={`/users/${tx.user._id}`}
                                            className="text-xs font-semibold text-blue-600 hover:underline truncate"
                                        >
                                            {tx.user.email || tx.user.name}
                                        </Link>
                                    ) : null}
                                </div>
                                <p className="text-xs text-gray-600">{tx.metadata?.holdReason || "Held for admin verification"}</p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-400 font-mono">
                                    {tx.metadata?.accountNumber && (
                                        <span>Acct: {tx.metadata.bankName ? `${tx.metadata.bankName} ` : ""}{tx.metadata.accountNumber}</span>
                                    )}
                                    {tx.metadata?.reference && <span>Ref: {tx.metadata.reference}</span>}
                                    {tx.metadata?.providerReference && <span>ProvRef: {tx.metadata.providerReference}</span>}
                                    <span>{new Date(tx.createdAt).toLocaleString()}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    disabled={busyId === tx._id}
                                    onClick={() => handleApprove(tx)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                    <CheckCircle2 size={13} />
                                    Approve &amp; Credit
                                </button>
                                <button
                                    type="button"
                                    disabled={busyId === tx._id}
                                    onClick={() => handleReject(tx)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                    <XCircle size={13} />
                                    Reject
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
