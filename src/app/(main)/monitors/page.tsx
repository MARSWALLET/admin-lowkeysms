"use client";

import { useEffect, useState } from "react";
import { Activity, Plus, Pause, Play, Repeat, Trash2, X, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const WATCH_EVENTS = [
    { id: "deposit_completed", label: "Deposit Completed" },
    { id: "deposit_initiated", label: "Deposit Initiated" },
    { id: "deposit_failed", label: "Deposit Failed" },
    { id: "number_purchased", label: "Number Purchased" },
    { id: "cheap_number_purchased", label: "USA Server 1 Purchased" },
    { id: "rental_purchased", label: "Rental Purchased" },
    { id: "offer_purchased", label: "Offer Purchased" },
    { id: "esim_purchased", label: "eSIM Purchased" },
    { id: "any_purchase", label: "Any Purchase" },
    { id: "withdrawal_requested", label: "Withdrawal Requested" }
];

const field = "w-full rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 transition-colors";
const labelCls = "block text-xs font-medium text-gray-600 mb-1";

export default function MonitorsPage() {
    const [rules, setRules] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [showCreate, setShowCreate] = useState(false);

    // Create form state
    const [name, setName] = useState("");
    const [targetScope, setTargetScope] = useState<"any_user" | "specific_user">("any_user");
    const [targetUserEmail, setTargetUserEmail] = useState("");
    const [selectedEvents, setSelectedEvents] = useState<string[]>(["deposit_completed"]);
    const [amountOperator, setAmountOperator] = useState("any");
    const [amountValue, setAmountValue] = useState("");
    const [currency, setCurrency] = useState("ANY");
    const [repeatMode, setRepeatMode] = useState<"once" | "forever" | "custom">("forever");
    const [customLimit, setCustomLimit] = useState(5);
    const [cooldownSeconds, setCooldownSeconds] = useState(60);
    const [approvalPolicyOffline, setApprovalPolicyOffline] = useState<"autonomous" | "defer_and_email">("autonomous");
    const [instruction, setInstruction] = useState("");
    const [creating, setCreating] = useState(false);

    const notify = (type: "success" | "error", text: string) => {
        setFeedback({ type, text });
        setTimeout(() => setFeedback((p) => (p?.text === text ? null : p)), 4000);
    };

    const fetchRules = async () => {
        setLoading(true);
        try {
            const res = await api.get("/api/admin/watch-rules");
            setRules(Array.isArray(res?.rules) ? res.rules : []);
        } catch (err: any) {
            notify("error", err?.message || "Failed to load monitor rules.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRules();
    }, []);

    const toggleEvent = (ev: string) => {
        setSelectedEvents((prev) =>
            prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]
        );
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreating(true);
        try {
            const triggerLimit = repeatMode === "once" ? 1 : repeatMode === "forever" ? 0 : Math.max(2, Number(customLimit) || 2);
            await api.post("/api/admin/watch-rules", {
                name,
                targetScope,
                targetUserEmail,
                events: selectedEvents,
                conditions: {
                    amountOperator,
                    amountValue: amountOperator === "any" ? null : Number(amountValue),
                    currency
                },
                triggerLimit,
                cooldownSeconds: Math.max(0, Number(cooldownSeconds) || 0),
                approvalPolicyOffline,
                instruction
            });
            notify("success", "Monitor rule created.");
            setShowCreate(false);
            setName("");
            setTargetUserEmail("");
            setInstruction("");
            await fetchRules();
        } catch (err: any) {
            notify("error", err?.response?.data?.message || err?.message || "Could not create monitor.");
        } finally {
            setCreating(false);
        }
    };

    const handlePatch = async (id: string, body: Record<string, any>, successMsg: string) => {
        setBusyId(id);
        try {
            await api.patch(`/api/admin/watch-rules/${id}`, body);
            notify("success", successMsg);
            await fetchRules();
        } catch (err: any) {
            notify("error", err?.response?.data?.message || err?.message || "Update failed.");
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Delete this monitor rule permanently?")) return;
        setBusyId(id);
        try {
            await api.delete(`/api/admin/watch-rules/${id}`);
            notify("success", "Monitor rule deleted.");
            setRules((prev) => prev.filter((r) => r._id !== id));
        } catch (err: any) {
            notify("error", err?.message || "Delete failed.");
        } finally {
            setBusyId(null);
        }
    };

    const formatRepeatBadge = (limit: number) => {
        if (limit === 0) return "Repeats continuously";
        if (limit === 1) return "One-time";
        return `Repeats up to ${limit}x`;
    };

    return (
        <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        <Activity size={20} className="text-blue-600" />
                        Live Monitors &amp; Watch Rules
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Trigger automated Admin AI actions on deposits, purchases, or withdrawals — set any monitor to run once or repeat continuously.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={fetchRules}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-medium text-gray-700 cursor-pointer"
                    >
                        <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowCreate(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-xs font-semibold text-white cursor-pointer"
                    >
                        <Plus size={14} /> New Monitor
                    </button>
                </div>
            </div>

            {feedback && (
                <div className={cn(
                    "flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-medium border",
                    feedback.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                )}>
                    {feedback.type === "success" ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                    <span>{feedback.text}</span>
                </div>
            )}

            {loading ? (
                <div className="py-16 text-center text-sm text-gray-500">Loading monitor rules...</div>
            ) : rules.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-white p-10 text-center space-y-2">
                    <Activity size={28} className="mx-auto text-gray-300" />
                    <p className="text-sm font-semibold text-gray-800">No monitor rules yet</p>
                    <p className="text-xs text-gray-500">Create a monitor to watch deposits, purchases, or specific users automatically.</p>
                </div>
            ) : (
                <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white overflow-hidden">
                    {rules.map((rule) => {
                        const isRepeating = rule.triggerLimit === 0;
                        const isActive = rule.status === "active";
                        return (
                            <div key={rule._id} className="p-4 sm:p-5 flex flex-col gap-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-sm font-semibold text-gray-900">{rule.name}</h3>
                                            <span className={cn(
                                                "px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize",
                                                isActive
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : rule.status === "paused"
                                                        ? "bg-amber-50 text-amber-700"
                                                        : "bg-gray-100 text-gray-600"
                                            )}>
                                                {rule.status}
                                            </span>
                                            <span className={cn(
                                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium",
                                                isRepeating ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-600"
                                            )}>
                                                <Repeat size={10} />
                                                {formatRepeatBadge(Number(rule.triggerLimit ?? 1))}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                                            <span>
                                                Target: <strong className="text-gray-700">{rule.targetScope === "specific_user" ? (rule.targetUser?.email || rule.targetUserEmail || "Specific user") : "Any user"}</strong>
                                            </span>
                                            <span>Events: <strong className="text-gray-700">{(rule.events || []).join(", ")}</strong></span>
                                            <span>Triggered: <strong className="text-gray-700">{rule.triggerCount || 0}x</strong></span>
                                            <span>Cooldown: <strong className="text-gray-700">{rule.cooldownSeconds ?? 60}s</strong></span>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <button
                                            type="button"
                                            disabled={busyId === rule._id}
                                            onClick={() =>
                                                handlePatch(
                                                    rule._id,
                                                    { triggerLimit: isRepeating ? 1 : 0 },
                                                    isRepeating ? "Switched to one-time trigger." : "Set monitor to repeat continuously."
                                                )
                                            }
                                            className={cn(
                                                "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors",
                                                isRepeating
                                                    ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                                                    : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                                            )}
                                            title="Toggle continuous repeat"
                                        >
                                            <Repeat size={12} />
                                            {isRepeating ? "Repeat: ON" : "Set Repeat"}
                                        </button>

                                        <button
                                            type="button"
                                            disabled={busyId === rule._id}
                                            onClick={() =>
                                                handlePatch(
                                                    rule._id,
                                                    { status: isActive ? "paused" : "active" },
                                                    isActive ? "Monitor paused." : "Monitor resumed."
                                                )
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 cursor-pointer"
                                        >
                                            {isActive ? <><Pause size={12} /> Pause</> : <><Play size={12} /> Resume</>}
                                        </button>

                                        <button
                                            type="button"
                                            disabled={busyId === rule._id}
                                            onClick={() => handleDelete(rule._id)}
                                            className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                                            title="Delete monitor"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </div>

                                <p className="text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2 leading-relaxed">
                                    {rule.instruction}
                                </p>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create Monitor Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
                    <div className="bg-white rounded-xl border border-gray-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h2 className="text-base font-bold text-gray-900">Create Monitor Rule</h2>
                            <button type="button" onClick={() => setShowCreate(false)} className="p-1 rounded-lg hover:bg-gray-100 text-gray-500">
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label className={labelCls}>Monitor Name</label>
                                <input className={field} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alert on large NGN deposits" />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelCls}>Target Scope</label>
                                    <select className={field} value={targetScope} onChange={(e) => setTargetScope(e.target.value as any)}>
                                        <option value="any_user">Any User</option>
                                        <option value="specific_user">Specific User Email</option>
                                    </select>
                                </div>
                                {targetScope === "specific_user" && (
                                    <div>
                                        <label className={labelCls}>User Email</label>
                                        <input type="email" required className={field} value={targetUserEmail} onChange={(e) => setTargetUserEmail(e.target.value)} placeholder="user@example.com" />
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className={labelCls}>Trigger Events</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {WATCH_EVENTS.map((ev) => {
                                        const active = selectedEvents.includes(ev.id);
                                        return (
                                            <button
                                                key={ev.id}
                                                type="button"
                                                onClick={() => toggleEvent(ev.id)}
                                                className={cn(
                                                    "px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer",
                                                    active ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-gray-50 border-gray-200 text-gray-600"
                                                )}
                                            >
                                                {ev.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                                <div>
                                    <label className={labelCls}>Amount Filter</label>
                                    <select className={field} value={amountOperator} onChange={(e) => setAmountOperator(e.target.value)}>
                                        <option value="any">Any amount</option>
                                        <option value="gte">At least (&gt;=)</option>
                                        <option value="gt">Greater than (&gt;)</option>
                                        <option value="lte">At most (&lt;=)</option>
                                        <option value="eq">Exact (=)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>Amount</label>
                                    <input type="number" disabled={amountOperator === "any"} className={field} value={amountValue} onChange={(e) => setAmountValue(e.target.value)} placeholder="50000" />
                                </div>
                                <div>
                                    <label className={labelCls}>Currency</label>
                                    <select className={field} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                                        <option value="ANY">Any</option>
                                        <option value="NGN">NGN</option>
                                        <option value="USD">USD</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                <div>
                                    <label className={labelCls}>Repeat Mode</label>
                                    <select className={field} value={repeatMode} onChange={(e) => setRepeatMode(e.target.value as any)}>
                                        <option value="forever">Repeat continuously</option>
                                        <option value="once">One-time only</option>
                                        <option value="custom">Custom count</option>
                                    </select>
                                </div>
                                {repeatMode === "custom" && (
                                    <div>
                                        <label className={labelCls}>Max Triggers</label>
                                        <input type="number" min={2} className={field} value={customLimit} onChange={(e) => setCustomLimit(Number(e.target.value))} />
                                    </div>
                                )}
                                <div>
                                    <label className={labelCls}>Cooldown (sec)</label>
                                    <input type="number" min={0} className={field} value={cooldownSeconds} onChange={(e) => setCooldownSeconds(Number(e.target.value))} />
                                </div>
                            </div>

                            <div>
                                <label className={labelCls}>When Triggered, Instruct Admin AI To:</label>
                                <textarea rows={3} required className={field} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="e.g. Email the admin immediately with the user's name, deposit amount, and current balance." />
                            </div>

                            <div>
                                <label className={labelCls}>Offline Execution Policy</label>
                                <select className={field} value={approvalPolicyOffline} onChange={(e) => setApprovalPolicyOffline(e.target.value as any)}>
                                    <option value="autonomous">Run autonomously</option>
                                    <option value="defer_and_email">Defer &amp; email admin for approval</option>
                                </select>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setShowCreate(false)} className="px-3.5 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 cursor-pointer">
                                    Cancel
                                </button>
                                <button type="submit" disabled={creating} className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-50">
                                    {creating ? "Creating..." : "Create Monitor"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
