"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, ArrowLeft, Briefcase, HelpCircle } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100";
const labelCls = "block text-sm text-gray-600 mb-1.5";

function InfoTip({ text }: { text: string }) {
    return (
        <span className="relative inline-flex items-center group ml-1 align-middle">
            <HelpCircle className="h-3.5 w-3.5 text-gray-400 hover:text-blue-600 cursor-help transition-colors" />
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 rounded-xl bg-gray-900 text-white text-xs font-normal leading-relaxed px-3 py-2 shadow-xl z-50 text-left">
                {text}
                <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
            </span>
        </span>
    );
}

interface ResellerUser {
    _id: string;
    name?: string;
    email: string;
    currency?: string;
    apiTier?: string;
    reseller?: {
        status: "none" | "pending" | "invited" | "active" | "rejected" | "suspended";
        mode: "discount" | "cost_plus";
        discountPercent: number;
        markupPercent: number;
        bypassApiTier: boolean;
        minProfitMarginPercent: number;
        channels?: { dashboard: boolean; api: boolean; whitelabel: boolean };
        businessName?: string;
        useCase?: string;
        expectedMonthlyVolume?: string;
        inviteNote?: string;
        requestedAt?: string;
        invitedAt?: string;
        approvedAt?: string;
    };
}

const emptyForm = {
    email: "",
    mode: "discount" as "discount" | "cost_plus",
    discountPercent: "15",
    markupPercent: "5",
    minProfitMarginPercent: "3",
    bypassApiTier: true,
    activateImmediately: false,
    dashboard: true,
    api: true,
    whitelabel: true,
    inviteNote: ""
};

export default function ResellersPage() {
    const [resellers, setResellers] = useState<ResellerUser[]>([]);
    const [counts, setCounts] = useState({ active: 0, pending: 0, invited: 0, suspended: 0 });
    const [statusFilter, setStatusFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<ResellerUser | null>(null);
    const [approving, setApproving] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const fetchResellers = useCallback(async () => {
        try {
            const params = new URLSearchParams();
            if (statusFilter !== "all") params.append("status", statusFilter);
            if (search.trim()) params.append("search", search.trim());
            const res = await api.get(`/api/admin/resellers?${params.toString()}`);
            setResellers(Array.isArray(res?.data) ? res.data : []);
            if (res?.counts) setCounts(res.counts);
        } catch (err) {
            console.error("Failed to fetch resellers:", err);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, search]);

    useEffect(() => {
        fetchResellers();
    }, [fetchResellers]);

    const openInvite = () => {
        setFeedback(null);
        setEditing(null);
        setApproving(false);
        setForm(emptyForm);
        setShowForm(true);
    };

    const openEdit = (u: ResellerUser, isApprove = false) => {
        const r = u.reseller;
        setFeedback(null);
        setEditing(u);
        setApproving(isApprove);
        setForm({
            email: u.email,
            mode: r?.mode === "cost_plus" ? "cost_plus" : "discount",
            discountPercent: String(r?.discountPercent ?? 15),
            markupPercent: String(r?.markupPercent ?? 5),
            minProfitMarginPercent: String(r?.minProfitMarginPercent ?? 3),
            bypassApiTier: r?.bypassApiTier !== false,
            activateImmediately: false,
            dashboard: r?.channels?.dashboard !== false,
            api: r?.channels?.api !== false,
            whitelabel: r?.channels?.whitelabel !== false,
            inviteNote: r?.inviteNote || ""
        });
        setShowForm(true);
    };

    const closeForm = () => {
        setShowForm(false);
        setEditing(null);
        setApproving(false);
        setForm(emptyForm);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setFeedback(null);
        try {
            const channels = {
                dashboard: form.dashboard,
                api: form.api,
                whitelabel: form.whitelabel
            };

            if (editing && approving) {
                const res = await api.post(`/api/admin/resellers/${editing._id}/approve`, {
                    mode: form.mode,
                    discountPercent: form.mode === "discount" ? Number(form.discountPercent) || 0 : 0,
                    markupPercent: form.mode === "cost_plus" ? Number(form.markupPercent) || 5 : 5,
                    minProfitMarginPercent: Number(form.minProfitMarginPercent) || 3,
                    bypassApiTier: form.bypassApiTier,
                    channels
                });
                setFeedback({ type: "success", text: res?.message || `Approved ${editing.email} as reseller.` });
            } else if (editing) {
                const res = await api.put(`/api/admin/users/${editing._id}/reseller`, {
                    mode: form.mode,
                    discountPercent: Number(form.discountPercent) || 0,
                    markupPercent: Number(form.markupPercent) || 5,
                    minProfitMarginPercent: Number(form.minProfitMarginPercent) || 3,
                    bypassApiTier: form.bypassApiTier,
                    channels
                });
                setFeedback({ type: "success", text: res?.message || `Updated reseller pricing for ${editing.email}.` });
            } else {
                if (!form.email.trim()) {
                    setFeedback({ type: "error", text: "Enter a user email." });
                    setSaving(false);
                    return;
                }
                const res = await api.post("/api/admin/resellers/invite", {
                    email: form.email.trim(),
                    mode: form.mode,
                    discountPercent: Number(form.discountPercent) || 0,
                    markupPercent: Number(form.markupPercent) || 5,
                    minProfitMarginPercent: Number(form.minProfitMarginPercent) || 3,
                    bypassApiTier: form.bypassApiTier,
                    activateImmediately: form.activateImmediately,
                    channels,
                    inviteNote: form.inviteNote.trim() || undefined
                });
                setFeedback({ type: "success", text: res?.message || "Reseller invite sent." });
            }
            closeForm();
            await fetchResellers();
        } catch (err: any) {
            setFeedback({
                type: "error",
                text: err?.response?.data?.message || err?.message || "Failed to save reseller."
            });
        } finally {
            setSaving(false);
        }
    };

    const handleReject = async (u: ResellerUser) => {
        const reason = window.prompt(`Reason for rejecting ${u.email}:`, "Does not meet reseller volume criteria yet.");
        if (reason === null) return;
        setBusyId(u._id);
        setFeedback(null);
        try {
            const res = await api.post(`/api/admin/resellers/${u._id}/reject`, { reason });
            setFeedback({ type: "success", text: res?.message || "Request rejected." });
            await fetchResellers();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.response?.data?.message || "Failed to reject." });
        } finally {
            setBusyId(null);
        }
    };

    const handleToggleSuspend = async (u: ResellerUser) => {
        const nextStatus = u.reseller?.status === "active" ? "suspended" : "active";
        setBusyId(u._id);
        setFeedback(null);
        try {
            const res = await api.put(`/api/admin/users/${u._id}/reseller`, { status: nextStatus });
            setFeedback({ type: "success", text: res?.message || `Reseller marked ${nextStatus}.` });
            await fetchResellers();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.response?.data?.message || "Failed to update status." });
        } finally {
            setBusyId(null);
        }
    };

    const handleRemove = async (u: ResellerUser) => {
        if (!window.confirm(`Remove ${u.email} from the Reseller Program? They will immediately return to normal retail pricing.`)) return;
        setBusyId(u._id);
        setFeedback(null);
        try {
            const res = await api.put(`/api/admin/users/${u._id}/reseller`, { status: "none", discountPercent: 0 });
            setFeedback({ type: "success", text: res?.message || `${u.email} removed from Reseller Program.` });
            await fetchResellers();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.response?.data?.message || "Failed to remove reseller." });
        } finally {
            setBusyId(null);
        }
    };

    const statusPill = (status?: string) => {
        const map: Record<string, string> = {
            active: "bg-green-100 text-green-800",
            pending: "bg-amber-100 text-amber-800",
            invited: "bg-blue-100 text-blue-800",
            suspended: "bg-red-100 text-red-700",
            rejected: "bg-gray-100 text-gray-600"
        };
        return (
            <span className={cn("px-2.5 py-1 rounded-full text-xs font-medium capitalize", map[status || ""] || "bg-gray-100 text-gray-700")}>
                {status || "None"}
            </span>
        );
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading resellers...</div>;

    return (
        <div className="space-y-6">
            {/* Header — matches Offers page */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    {showForm && (
                        <button type="button" onClick={closeForm} className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 cursor-pointer">
                            <ArrowLeft className="h-4 w-4" /> Back to resellers
                        </button>
                    )}
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        {showForm
                            ? (approving ? "Approve reseller request" : editing ? "Edit reseller pricing" : "Invite reseller")
                            : "Resellers"}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {showForm
                            ? "Set wholesale Discount or Cost-Plus pricing, profit floor protection, and active channels."
                            : "Manage wholesale resellers, review incoming requests, and control Dashboard, API, and Whitelabel pricing."}
                    </p>
                </div>
                {!showForm && (
                    <button
                        type="button"
                        onClick={openInvite}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
                    >
                        <Plus className="mr-2 h-4 w-4" /> Invite Reseller
                    </button>
                )}
            </div>

            {feedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium",
                    feedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    {feedback.text}
                </div>
            )}

            {showForm ? (
                <form onSubmit={handleSave} className="bg-white rounded-2xl px-5 py-6 sm:px-6 space-y-5">
                    {editing && (
                        <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
                            <span className="font-semibold text-gray-900">{editing.name || editing.email}</span>
                            <span className="text-gray-500"> · {editing.email}</span>
                            {editing.reseller?.businessName && <span className="text-gray-500"> · {editing.reseller.businessName}</span>}
                            {editing.reseller?.useCase && (
                                <p className="text-xs text-gray-500 mt-1">{editing.reseller.useCase}</p>
                            )}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {!editing && (
                            <div className="sm:col-span-2">
                                <label className={labelCls}>
                                    User email
                                    <InfoTip text="LowkeySMS account email of the user, API developer, or Whitelabel owner." />
                                </label>
                                <input
                                    type="email"
                                    required
                                    placeholder="user@example.com"
                                    className={field}
                                    value={form.email}
                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                />
                            </div>
                        )}

                        <div>
                            <label className={labelCls}>
                                Pricing mode
                                <InfoTip text="Discount takes a % off normal retail price (never below provider cost + floor). Cost-Plus charges Supplier Wholesale Cost + your fixed % markup." />
                            </label>
                            <select
                                className={field}
                                value={form.mode}
                                onChange={(e) => setForm({ ...form, mode: e.target.value as "discount" | "cost_plus" })}
                            >
                                <option value="discount">Discount (% off retail)</option>
                                <option value="cost_plus">Cost-Plus (wholesale + %)</option>
                            </select>
                        </div>

                        {form.mode === "discount" ? (
                            <div>
                                <label className={labelCls}>
                                    Discount % off retail
                                    <InfoTip text="Percentage taken off normal retail price. Automatically clamped so it NEVER drops below provider cost + Min Profit Floor %." />
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={50}
                                    step="0.5"
                                    className={field}
                                    value={form.discountPercent}
                                    onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                                />
                            </div>
                        ) : (
                            <div>
                                <label className={labelCls}>
                                    Markup % above cost
                                    <InfoTip text="Fixed profit margin added directly on top of supplier wholesale cost. Ideal for Whitelabel storefronts." />
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="0.5"
                                    className={field}
                                    value={form.markupPercent}
                                    onChange={(e) => setForm({ ...form, markupPercent: e.target.value })}
                                />
                            </div>
                        )}

                        <div>
                            <label className={labelCls}>
                                Min profit floor %
                                <InfoTip text="Hard safety floor: LowkeySMS will NEVER sell below your provider buying cost + this % (default 3%)." />
                            </label>
                            <input
                                type="number"
                                min={0}
                                max={50}
                                step="0.5"
                                className={field}
                                value={form.minProfitMarginPercent}
                                onChange={(e) => setForm({ ...form, minProfitMarginPercent: e.target.value })}
                            />
                        </div>

                        {!editing && (
                            <div>
                                <label className={labelCls}>
                                    Invite note (optional)
                                    <InfoTip text="Short message shown to the user on their Reseller invitation banner." />
                                </label>
                                <input
                                    type="text"
                                    placeholder="Welcome to LowkeySMS wholesale pricing!"
                                    className={field}
                                    value={form.inviteNote}
                                    onChange={(e) => setForm({ ...form, inviteNote: e.target.value })}
                                />
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-1 text-sm text-gray-700">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={form.bypassApiTier} onChange={(e) => setForm({ ...form, bypassApiTier: e.target.checked })} />
                            <span>Bypass API tier</span>
                            <InfoTip text="Ignores standard API Tier discounts so reseller pricing never double-stacks." />
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={form.dashboard} onChange={(e) => setForm({ ...form, dashboard: e.target.checked })} />
                            <span>Dashboard</span>
                            <InfoTip text="Apply reseller pricing on Web & Mobile App purchases." />
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={form.api} onChange={(e) => setForm({ ...form, api: e.target.checked })} />
                            <span>API</span>
                            <InfoTip text="Apply reseller pricing on /v1 Developer API orders." />
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={form.whitelabel} onChange={(e) => setForm({ ...form, whitelabel: e.target.checked })} />
                            <span>Whitelabel</span>
                            <InfoTip text="Apply reseller pricing to orders placed by this owner's Whitelabel storefront." />
                        </label>
                        {!editing && (
                            <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-blue-700">
                                <input type="checkbox" checked={form.activateImmediately} onChange={(e) => setForm({ ...form, activateImmediately: e.target.checked })} />
                                <span>Activate immediately</span>
                                <InfoTip text="Skip the invite banner and turn on reseller pricing right away." />
                            </label>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50 cursor-pointer">
                            Cancel
                        </button>
                        <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
                            {saving ? "Saving..." : approving ? "Approve Reseller" : editing ? "Save Changes" : form.activateImmediately ? "Activate Reseller" : "Send Invite"}
                        </button>
                    </div>
                </form>
            ) : (
                <>
                    {/* Search & Filter Row — borderless like Offers */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search email or business..."
                                className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm outline-none"
                            />
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {[
                                { key: "all", label: "All" },
                                { key: "active", label: `Active (${counts.active})` },
                                { key: "pending", label: `Pending (${counts.pending})` },
                                { key: "invited", label: `Invited (${counts.invited})` },
                                { key: "suspended", label: `Suspended (${counts.suspended})` }
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.key)}
                                    className={cn(
                                        "px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer",
                                        statusFilter === tab.key
                                            ? "bg-gray-900 text-white"
                                            : "bg-white text-gray-600 hover:bg-gray-100"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Clean Borderless Table — matches Offers page */}
                    <div className="rounded-2xl bg-white overflow-x-auto">
                        <table className="min-w-full">
                            <thead className="text-xs uppercase text-gray-400">
                                <tr>
                                    <th className="px-6 py-3 text-left font-medium">User</th>
                                    <th className="px-6 py-3 text-left font-medium">Pricing</th>
                                    <th className="px-6 py-3 text-left font-medium">Channels</th>
                                    <th className="px-6 py-3 text-left font-medium">Status</th>
                                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {resellers.map((u) => {
                                    const r = u.reseller;
                                    const rateSummary = r?.mode === "cost_plus"
                                        ? `Cost + ${r.markupPercent ?? 5}%`
                                        : `${r?.discountPercent ?? 0}% off retail`;
                                    const activeChannels = [
                                        r?.channels?.dashboard !== false && "Web",
                                        r?.channels?.api !== false && "API",
                                        r?.channels?.whitelabel !== false && "WL"
                                    ].filter(Boolean).join(" · ");

                                    return (
                                        <tr key={u._id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 text-sm">
                                                <Link href={`/users/${u._id}`} className="font-medium text-gray-900 hover:text-blue-600">
                                                    {u.name || u.email}
                                                </Link>
                                                <div className="text-xs text-gray-400">
                                                    {u.email}
                                                    {r?.businessName ? ` · ${r.businessName}` : ""}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm">
                                                <div className="font-medium text-gray-900">{rateSummary}</div>
                                                <div className="text-xs text-gray-400">
                                                    Floor +{r?.minProfitMarginPercent ?? 3}%{r?.bypassApiTier !== false ? " · Tier bypass" : ""}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {activeChannels || "—"}
                                            </td>
                                            <td className="px-6 py-4">
                                                {statusPill(r?.status)}
                                            </td>
                                            <td className="px-6 py-4 text-right text-sm whitespace-nowrap space-x-3">
                                                {r?.status === "pending" && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === u._id}
                                                            onClick={() => openEdit(u, true)}
                                                            className="text-emerald-600 font-semibold hover:underline cursor-pointer"
                                                        >
                                                            Approve
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === u._id}
                                                            onClick={() => handleReject(u)}
                                                            className="text-red-600 font-semibold hover:underline cursor-pointer"
                                                        >
                                                            Reject
                                                        </button>
                                                    </>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={busyId === u._id}
                                                    onClick={() => openEdit(u, false)}
                                                    className="text-blue-600 font-semibold hover:underline cursor-pointer"
                                                >
                                                    Edit
                                                </button>
                                                {(r?.status === "active" || r?.status === "suspended") && (
                                                    <button
                                                        type="button"
                                                        disabled={busyId === u._id}
                                                        onClick={() => handleToggleSuspend(u)}
                                                        className="text-gray-600 font-semibold hover:underline cursor-pointer"
                                                    >
                                                        {r.status === "active" ? "Suspend" : "Reactivate"}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={busyId === u._id}
                                                    onClick={() => handleRemove(u)}
                                                    className="text-red-600 font-semibold hover:underline cursor-pointer"
                                                >
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {resellers.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                                            <Briefcase className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                                            No resellers match this filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
