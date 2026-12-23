"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Building2, RefreshCw, Copy, Check, AlertTriangle, ExternalLink, History, CheckCircle2
} from "lucide-react";
import { api } from "@/lib/api";

interface VirtualBankAccountRecord {
    _id: string;
    accountNumber: string;
    accountName: string;
    bankName: string;
    bankCode?: string | null;
    reference?: string;
    provider?: string;
    paymentType: "flexible" | "fixed";
    currency: string;
    status: "active" | "inactive" | "replaced";
    createdBy?: "user" | "admin";
    createdAt: string;
    replacedAt?: string | null;
}

interface AdminUserVirtualAccountCardProps {
    userId: string;
    userCurrency?: string;
}

export function AdminUserVirtualAccountCard({ userId, userCurrency }: AdminUserVirtualAccountCardProps) {
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [eligible, setEligible] = useState<boolean>((userCurrency || "USD").toUpperCase() === "NGN");
    const [activeAccount, setActiveAccount] = useState<VirtualBankAccountRecord | null>(null);
    const [history, setHistory] = useState<VirtualBankAccountRecord[]>([]);
    const [showHistory, setShowHistory] = useState(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error" | "kyc"; text: string; kycUrl?: string } | null>(null);

    const fetchVba = useCallback(async () => {
        if (!userId) return;
        setLoading(true);
        try {
            const res = await api.get(`/api/admin/users/${userId}/virtual-account`);
            const data = res?.data || {};
            setEligible(Boolean(data.eligible));
            setActiveAccount(data.activeAccount || null);
            setHistory(Array.isArray(data.history) ? data.history : []);
        } catch (err: any) {
            console.error("Failed to fetch user VBA:", err);
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchVba();
    }, [fetchVba]);

    const handleCopy = (text: string, key: string) => {
        navigator.clipboard.writeText(text);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    const handleGenerate = async () => {
        if (activeAccount) {
            const ok = window.confirm(
                `Replace ${activeAccount.bankName} (${activeAccount.accountNumber}) with a newly generated dedicated Naira bank account for this user?`
            );
            if (!ok) return;
        }
        setGenerating(true);
        setStatusMsg(null);
        try {
            const res = await api.post(`/api/admin/users/${userId}/virtual-account/generate`, {});
            if (res?.kycRequired && res?.kycUrl) {
                setStatusMsg({
                    type: "kyc",
                    text: res.message || "User must complete BVN/NIN KYC before a dedicated account number can be generated.",
                    kycUrl: res.kycUrl
                });
            } else if (res?.success) {
                setStatusMsg({
                    type: "success",
                    text: res.message || "New dedicated Naira bank account generated."
                });
                await fetchVba();
            } else {
                setStatusMsg({
                    type: "error",
                    text: res?.message || "Failed to generate virtual bank account."
                });
            }
        } catch (err: any) {
            const errData = err?.response?.data || {};
            if (errData?.kycRequired && errData?.kycUrl) {
                setStatusMsg({
                    type: "kyc",
                    text: errData.message || "User must complete BVN/NIN KYC first.",
                    kycUrl: errData.kycUrl
                });
            } else {
                setStatusMsg({
                    type: "error",
                    text: errData?.message || err?.message || "Failed to generate virtual bank account."
                });
            }
        } finally {
            setGenerating(false);
        }
    };

    const pastAccounts = history.filter((h) => !activeAccount || h._id !== activeAccount._id);

    return (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                        <Building2 size={18} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-gray-900">Dedicated Naira Bank Account (VBA)</h3>
                        <p className="text-xs text-gray-500">Permanent bank transfer account · Stored in VirtualBankAccount model</p>
                    </div>
                </div>

                {eligible && (
                    <button
                        type="button"
                        onClick={handleGenerate}
                        disabled={generating || loading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50 transition cursor-pointer"
                    >
                        <RefreshCw size={13} className={generating ? "animate-spin" : ""} />
                        {generating ? "Generating..." : activeAccount ? "Generate New Account" : "Generate Bank Account"}
                    </button>
                )}
            </div>

            {statusMsg && (
                <div
                    className={`rounded-xl p-3 text-xs border ${
                        statusMsg.type === "success"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : statusMsg.type === "kyc"
                                ? "bg-amber-50 border-amber-200 text-amber-900"
                                : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                >
                    <div className="flex items-start gap-2">
                        {statusMsg.type === "success" ? (
                            <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                        ) : (
                            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 space-y-2">
                            <p className="font-medium">{statusMsg.text}</p>
                            {statusMsg.kycUrl && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(statusMsg.kycUrl!, "kyc_url")}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-900 text-white font-semibold hover:bg-amber-800 cursor-pointer"
                                    >
                                        {copiedKey === "kyc_url" ? <Check size={12} /> : <Copy size={12} />}
                                        {copiedKey === "kyc_url" ? "Copied KYC Link" : "Copy KYC Link for User"}
                                    </button>
                                    <a
                                        href={statusMsg.kycUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-medium hover:bg-amber-100"
                                    >
                                        Open Link <ExternalLink size={11} />
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="py-6 text-center text-xs text-gray-400">Loading bank account details...</div>
            ) : !eligible ? (
                <div className="rounded-xl bg-gray-50 border border-gray-200 px-4 py-3 text-xs text-gray-500">
                    Dedicated virtual bank accounts are available to <strong>Naira (NGN)</strong> users only. This user&apos;s wallet currency is <strong>{(userCurrency || "USD").toUpperCase()}</strong>.
                </div>
            ) : activeAccount ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700">
                                Active
                            </span>
                            <span className="text-xs font-semibold text-gray-700">{activeAccount.bankName}</span>
                            {activeAccount.provider && (
                                <span className="text-[11px] text-gray-400">({activeAccount.provider})</span>
                            )}
                        </div>
                        <span className="text-[11px] text-gray-500">
                            Created by <strong>{activeAccount.createdBy || "user"}</strong> · {new Date(activeAccount.createdAt).toLocaleDateString()}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-emerald-100 px-3.5 py-2.5">
                        <div>
                            <div className="text-[11px] text-gray-400 uppercase tracking-wider">Account Number</div>
                            <div className="text-lg font-mono font-bold text-gray-900 tracking-wide">
                                {activeAccount.accountNumber}
                            </div>
                            <div className="text-xs text-gray-600">{activeAccount.accountName}</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleCopy(activeAccount.accountNumber, "acct_num")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-medium text-gray-700 cursor-pointer"
                        >
                            {copiedKey === "acct_num" ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                            {copiedKey === "acct_num" ? "Copied" : "Copy"}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="rounded-xl bg-gray-50 border border-dashed border-gray-300 px-4 py-5 text-center space-y-1">
                    <p className="text-xs font-medium text-gray-700">No dedicated Naira bank account generated yet.</p>
                    <p className="text-[11px] text-gray-500">Click &ldquo;Generate Bank Account&rdquo; above to provision one for this user.</p>
                </div>
            )}

            {pastAccounts.length > 0 && (
                <div className="pt-1">
                    <button
                        type="button"
                        onClick={() => setShowHistory((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                        <History size={13} />
                        {showHistory ? "Hide" : "Show"} previous / replaced accounts ({pastAccounts.length})
                    </button>
                    {showHistory && (
                        <div className="mt-2 space-y-1.5">
                            {pastAccounts.map((acc) => (
                                <div key={acc._id} className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-gray-50 border border-gray-200">
                                    <div>
                                        <span className="font-mono font-semibold text-gray-800">{acc.accountNumber}</span>
                                        <span className="text-gray-500 ml-2">{acc.bankName} · {acc.accountName}</span>
                                    </div>
                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-gray-200 text-gray-600">
                                        {acc.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
