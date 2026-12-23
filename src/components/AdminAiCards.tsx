"use client";

import React, { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import {
    User as UserIcon,
    ArrowUpRight,
    KeyRound,
    Wallet,
    Shield,
    Check,
    Copy,
    Loader2,
    Receipt,
    RotateCcw
} from "lucide-react";

export type UserProfileCardData = {
    id: string;
    name: string;
    email: string;
    status: "active" | "suspended" | "banned" | string;
    role?: string;
    currency?: string;
    balances?: { usd?: number; ngn?: number };
    phoneNumber?: string;
    isVerified?: boolean;
    createdAt?: string | null;
};

export type TransactionCardData = {
    id: string;
    reference?: string;
    type: string;
    amount: number;
    currency: string;
    status: string;
    description?: string;
    userId?: string;
    userEmail?: string;
    createdAt?: string | null;
};

function formatMoney(amount: number, currency = "USD") {
    const n = Number(amount || 0);
    if (String(currency).toUpperCase() === "NGN") {
        return `₦${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${n.toFixed(2)}`;
}

const statusColors: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    suspended: "bg-amber-50 text-amber-700 border-amber-200",
    banned: "bg-rose-50 text-rose-700 border-rose-200",
    failed: "bg-rose-50 text-rose-700 border-rose-200",
    cancelled: "bg-gray-100 text-gray-600 border-gray-200"
};

export function UserProfileCard({ data }: { data: UserProfileCardData }) {
    const [status, setStatus] = useState(data.status || "active");
    const [balances, setBalances] = useState({
        usd: Number(data.balances?.usd || 0),
        ngn: Number(data.balances?.ngn || 0)
    });
    const [editMode, setEditMode] = useState<"none" | "status" | "balance">("none");
    const [nextStatus, setNextStatus] = useState(status);
    const [statusReason, setStatusReason] = useState("");
    const [balAction, setBalAction] = useState<"add" | "deduct">("add");
    const [balCurrency, setBalCurrency] = useState<"NGN" | "USD">(
        String(data.currency || "NGN").toUpperCase() === "USD" ? "USD" : "NGN"
    );
    const [balAmount, setBalAmount] = useState("");
    const [balReason, setBalReason] = useState("");
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
    const [tempPass, setTempPass] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const handleSaveStatus = async () => {
        if (!data.id || saving) return;
        setSaving(true);
        setFeedback(null);
        try {
            await api.put(`/api/admin/users/${data.id}/status`, {
                status: nextStatus,
                reason: statusReason.trim() || `Updated from Admin AI card`
            });
            setStatus(nextStatus);
            setEditMode("none");
            setStatusReason("");
            setFeedback({ ok: true, text: `Status updated to ${nextStatus}.` });
        } catch (err: any) {
            setFeedback({ ok: false, text: err?.message || "Failed to update status." });
        } finally {
            setSaving(false);
        }
    };

    const handleSaveBalance = async () => {
        const amt = parseFloat(balAmount);
        if (!data.id || !Number.isFinite(amt) || amt <= 0 || saving) return;
        setSaving(true);
        setFeedback(null);
        try {
            const signed = balAction === "deduct" ? -amt : amt;
            const res = await api.put(`/api/admin/users/${data.id}/balance`, {
                amount: signed,
                currency: balCurrency,
                type: balAction,
                reason: balReason.trim() || "Adjusted via Admin AI card"
            });
            const updatedBalances = res?.user?.balances || res?.balances;
            if (updatedBalances) {
                setBalances({
                    usd: Number(updatedBalances.usd ?? balances.usd),
                    ngn: Number(updatedBalances.ngn ?? balances.ngn)
                });
            } else {
                setBalances((prev) => ({
                    ...prev,
                    [balCurrency.toLowerCase()]: Math.max(
                        0,
                        prev[balCurrency.toLowerCase() as "usd" | "ngn"] + signed
                    )
                }));
            }
            setEditMode("none");
            setBalAmount("");
            setBalReason("");
            setFeedback({
                ok: true,
                text: `${balAction === "add" ? "Added" : "Deducted"} ${formatMoney(amt, balCurrency)}.`
            });
        } catch (err: any) {
            setFeedback({ ok: false, text: err?.message || "Failed to adjust balance." });
        } finally {
            setSaving(false);
        }
    };

    const handleGenerateTempPassword = async () => {
        if (!data.id || saving) return;
        setSaving(true);
        setFeedback(null);
        try {
            const res = await api.post(`/api/admin/users/${data.id}/temp-password`, {
                reason: "Issued from Admin AI card"
            });
            const pw = res?.tempPassword || res?.password || res?.data?.tempPassword;
            if (pw) {
                setTempPass(pw);
                setFeedback({ ok: true, text: "Temporary password generated." });
            } else {
                setFeedback({ ok: true, text: res?.message || "Temp password issued." });
            }
        } catch (err: any) {
            setFeedback({ ok: false, text: err?.message || "Failed to generate temp password." });
        } finally {
            setSaving(false);
        }
    };

    const copyTempPass = () => {
        if (!tempPass) return;
        navigator.clipboard.writeText(tempPass);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    const badgeClass = statusColors[status?.toLowerCase()] || statusColors.active;

    return (
        <div className="my-2.5 max-w-xl rounded-xl border border-gray-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <UserIcon size={17} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13.5px] font-semibold text-gray-900 truncate">
                                {data.name || "User"}
                            </span>
                            <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md border font-medium capitalize ${badgeClass}`}>
                                {status}
                            </span>
                        </div>
                        <p className="text-[12px] text-gray-500 truncate">{data.email}</p>
                    </div>
                </div>
                {data.id && (
                    <Link
                        href={`/users/${data.id}`}
                        className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-indigo-600 hover:text-indigo-800 shrink-0"
                    >
                        Profile
                        <ArrowUpRight size={12} />
                    </Link>
                )}
            </div>

            {/* Balances strip */}
            <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-gray-50/90 border border-gray-100 px-2.5 py-1.5">
                    <div className="text-[10.5px] text-gray-400 uppercase font-medium">NGN Wallet</div>
                    <div className="text-[13px] font-semibold text-gray-900 tabular-nums">
                        {formatMoney(balances.ngn, "NGN")}
                    </div>
                </div>
                <div className="rounded-lg bg-gray-50/90 border border-gray-100 px-2.5 py-1.5">
                    <div className="text-[10.5px] text-gray-400 uppercase font-medium">USD Wallet</div>
                    <div className="text-[13px] font-semibold text-gray-900 tabular-nums">
                        {formatMoney(balances.usd, "USD")}
                    </div>
                </div>
            </div>

            {/* Quick edit action buttons */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button
                    type="button"
                    onClick={() => {
                        setNextStatus(status);
                        setEditMode(editMode === "status" ? "none" : "status");
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium transition cursor-pointer ${
                        editMode === "status"
                            ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                            : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                    }`}
                >
                    <Shield size={12} />
                    Status
                </button>
                <button
                    type="button"
                    onClick={() => setEditMode(editMode === "balance" ? "none" : "balance")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium transition cursor-pointer ${
                        editMode === "balance"
                            ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                            : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                    }`}
                >
                    <Wallet size={12} />
                    Adjust Balance
                </button>
                <button
                    type="button"
                    disabled={saving}
                    onClick={handleGenerateTempPassword}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[11.5px] font-medium text-gray-700 transition cursor-pointer disabled:opacity-50"
                >
                    <KeyRound size={12} />
                    Temp Password
                </button>
            </div>

            {/* Inline Status Editor */}
            {editMode === "status" && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-gray-50 border border-gray-200 space-y-2">
                    <div className="flex items-center gap-2">
                        <select
                            value={nextStatus}
                            onChange={(e) => setNextStatus(e.target.value)}
                            className="px-2 py-1 rounded-md border border-gray-300 bg-white text-[12px] text-gray-800"
                        >
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                            <option value="banned">Banned</option>
                        </select>
                        <input
                            type="text"
                            value={statusReason}
                            onChange={(e) => setStatusReason(e.target.value)}
                            placeholder="Reason (optional)"
                            className="flex-1 px-2 py-1 rounded-md border border-gray-300 bg-white text-[12px] text-gray-800"
                        />
                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleSaveStatus}
                            className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                        >
                            {saving ? <Loader2 size={12} className="animate-spin" /> : "Save"}
                        </button>
                    </div>
                </div>
            )}

            {/* Inline Balance Editor */}
            {editMode === "balance" && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-gray-50 border border-gray-200 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <select
                            value={balAction}
                            onChange={(e) => setBalAction(e.target.value as "add" | "deduct")}
                            className="px-2 py-1 rounded-md border border-gray-300 bg-white text-[12px] text-gray-800"
                        >
                            <option value="add">Credit (+)</option>
                            <option value="deduct">Deduct (-)</option>
                        </select>
                        <select
                            value={balCurrency}
                            onChange={(e) => setBalCurrency(e.target.value as "NGN" | "USD")}
                            className="px-2 py-1 rounded-md border border-gray-300 bg-white text-[12px] text-gray-800"
                        >
                            <option value="NGN">NGN</option>
                            <option value="USD">USD</option>
                        </select>
                        <input
                            type="number"
                            min="0"
                            step="any"
                            value={balAmount}
                            onChange={(e) => setBalAmount(e.target.value)}
                            placeholder="Amount"
                            className="w-24 px-2 py-1 rounded-md border border-gray-300 bg-white text-[12px] text-gray-800"
                        />
                        <input
                            type="text"
                            value={balReason}
                            onChange={(e) => setBalReason(e.target.value)}
                            placeholder="Reason"
                            className="flex-1 min-w-[120px] px-2 py-1 rounded-md border border-gray-300 bg-white text-[12px] text-gray-800"
                        />
                        <button
                            type="button"
                            disabled={saving || !balAmount}
                            onClick={handleSaveBalance}
                            className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                        >
                            {saving ? <Loader2 size={12} className="animate-spin" /> : "Apply"}
                        </button>
                    </div>
                </div>
            )}

            {/* Generated Temp Password */}
            {tempPass && (
                <div className="mt-2 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[12px]">
                    <span className="font-mono text-emerald-900 font-semibold">{tempPass}</span>
                    <button
                        type="button"
                        onClick={copyTempPass}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        {copied ? "Copied" : "Copy"}
                    </button>
                </div>
            )}

            {feedback && (
                <p className={`mt-2 text-[11.5px] font-medium ${feedback.ok ? "text-emerald-600" : "text-rose-600"}`}>
                    {feedback.text}
                </p>
            )}
        </div>
    );
}

export function TransactionCard({
    data,
    onQuickPrompt
}: {
    data: TransactionCardData;
    onQuickPrompt?: (prompt: string) => void;
}) {
    const badgeClass = statusColors[data.status?.toLowerCase()] || statusColors.pending;
    const readableType = String(data.type || "transaction").replace(/_/g, " ");

    return (
        <div className="my-2 max-w-xl rounded-xl border border-gray-200 bg-white p-3 shadow-xs">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                        <Receipt size={15} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-semibold text-gray-900 capitalize">
                                {readableType}
                            </span>
                            <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md border font-medium capitalize ${badgeClass}`}>
                                {data.status}
                            </span>
                        </div>
                        {data.description && (
                            <p className="text-[12px] text-gray-600 truncate mt-0.5">{data.description}</p>
                        )}
                        <div className="flex items-center gap-2 text-[11px] text-gray-400 mt-0.5 flex-wrap">
                            {data.reference && <span className="font-mono">{data.reference}</span>}
                            {data.userEmail && <span>· {data.userEmail}</span>}
                            {data.createdAt && (
                                <span>· {new Date(data.createdAt).toLocaleString()}</span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="text-[13.5px] font-semibold text-gray-950 tabular-nums shrink-0">
                    {formatMoney(data.amount, data.currency)}
                </div>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
                {data.userId && (
                    <Link
                        href={`/users/${data.userId}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[11.5px] font-medium text-gray-700"
                    >
                        View User
                        <ArrowUpRight size={11} />
                    </Link>
                )}
                {onQuickPrompt && data.id && data.status === "completed" && (
                    <button
                        type="button"
                        onClick={() =>
                            onQuickPrompt(`Reverse transaction ${data.id} (${data.reference || readableType})`)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 text-[11.5px] font-medium text-amber-800 cursor-pointer transition"
                    >
                        <RotateCcw size={11} />
                        Reverse / Refund
                    </button>
                )}
            </div>
        </div>
    );
}
