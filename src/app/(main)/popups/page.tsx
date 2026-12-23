"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
    Plus, Trash2, Edit3, CheckCircle, XCircle,
    Megaphone, Info, AlertTriangle, Tag, Loader2, X, Save
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────
interface Popup {
    _id: string;
    title: string;
    content: string;
    type: "info" | "warning" | "promo" | "success" | "announcement";
    link?: string;
    linkText?: string;
    isActive: boolean;
    targetUser?: { _id: string; name: string; email: string } | null;
    createdAt: string;
}

type PopupType = "info" | "warning" | "promo" | "success" | "announcement";

const TYPE_CONFIG: Record<PopupType, { label: string; color: string; icon: any }> = {
    info: { label: "Info", color: "bg-blue-100 text-blue-700", icon: Info },
    warning: { label: "Warning", color: "bg-amber-100 text-amber-700", icon: AlertTriangle },
    promo: { label: "Promo", color: "bg-purple-100 text-purple-700", icon: Tag },
    success: { label: "Success", color: "bg-green-100 text-green-700", icon: CheckCircle },
    announcement: { label: "Announcement", color: "bg-pink-100 text-pink-700", icon: Megaphone },
};

const EMPTY_FORM = {
    title: "",
    content: "",
    type: "info" as PopupType,
    link: "",
    linkText: "",
    targetUserId: "",
    isActive: true,
};

// ─────────────────────────────────────────────────────────────
//  Component
// ─────────────────────────────────────────────────────────────
export default function PopupsPage() {
    const [popups, setPopups] = useState<Popup[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const fetchPopups = async () => {
        try {
            const data = await api.get("/api/notifications/popups");
            setPopups(Array.isArray(data) ? data : data.data || []);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchPopups(); }, []);

    const openCreate = () => {
        setEditingId(null);
        setForm(EMPTY_FORM);
        setError("");
        setShowForm(true);
    };

    const openEdit = (popup: Popup) => {
        setEditingId(popup._id);
        setForm({
            title: popup.title,
            content: popup.content,
            type: popup.type,
            link: popup.link || "",
            linkText: popup.linkText || "",
            targetUserId: popup.targetUser?._id || "",
            isActive: popup.isActive,
        });
        setError("");
        setShowForm(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
            const payload = {
                title: form.title,
                content: form.content,
                type: form.type,
                link: form.link || undefined,
                linkText: form.linkText || undefined,
                targetUser: form.targetUserId || undefined,
                isActive: form.isActive,
            };
            if (editingId) {
                await api.put(`/api/notifications/popups/${editingId}`, payload);
            } else {
                await api.post("/api/notifications/popups", payload);
            }
            setShowForm(false);
            fetchPopups();
        } catch (err: any) {
            setError(err.message || "Failed to save popup");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this popup?")) return;
        try {
            await api.delete(`/api/notifications/popups/${id}`);
            setPopups((prev) => prev.filter((p) => p._id !== id));
        } catch (err: any) {
            alert(err.message || "Failed to delete");
        }
    };

    const handleToggleActive = async (popup: Popup) => {
        try {
            await api.put(`/api/notifications/popups/${popup._id}`, {
                ...popup,
                targetUser: popup.targetUser?._id,
                isActive: !popup.isActive,
            });
            setPopups((prev) =>
                prev.map((p) => (p._id === popup._id ? { ...p, isActive: !p.isActive } : p))
            );
        } catch (err: any) {
            alert(err.message || "Failed to update");
        }
    };

    // ─────────────────────────────────────────────────────────────
    //  Render
    // ─────────────────────────────────────────────────────────────
    return (
        <div className="space-y-6">
            {/* Page header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Dashboard Popups</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Manage announcements shown to users on their dashboard. Target all users or a specific user.
                    </p>
                </div>
                <button
                    onClick={openCreate}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors"
                >
                    <Plus className="h-4 w-4" /> New Popup
                </button>
            </div>

            {/* Popup list */}
            {loading ? (
                <div className="flex justify-center py-16">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
                </div>
            ) : popups.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
                    <Megaphone className="h-12 w-12 text-gray-200 mx-auto mb-3" />
                    <p className="text-gray-400 font-medium">No popups yet</p>
                    <p className="text-sm text-gray-300 mt-1">Create your first popup to get started.</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {popups.map((popup) => {
                        const cfg = TYPE_CONFIG[popup.type] || TYPE_CONFIG.info;
                        const Icon = cfg.icon;
                        return (
                            <div
                                key={popup._id}
                                className={cn(
                                    "bg-white rounded-2xl border p-5 transition-all",
                                    popup.isActive ? "border-gray-100" : "border-dashed border-gray-200 opacity-60"
                                )}
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className={cn("p-2 rounded-lg flex-shrink-0", cfg.color)}>
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <p className="font-semibold text-gray-900">{popup.title}</p>
                                                <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", cfg.color)}>
                                                    {cfg.label}
                                                </span>
                                                {popup.targetUser && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                                                        → {popup.targetUser.name}
                                                    </span>
                                                )}
                                                {!popup.targetUser && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
                                                        GLOBAL
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-sm text-gray-500 mt-1 line-clamp-2">{popup.content}</p>
                                            {popup.link && (
                                                <p className="text-xs text-blue-500 mt-1 truncate">{popup.link}</p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        {/* Active toggle */}
                                        <button
                                            onClick={() => handleToggleActive(popup)}
                                            className={cn(
                                                "p-1.5 rounded-lg transition-colors",
                                                popup.isActive
                                                    ? "text-green-500 hover:bg-green-50"
                                                    : "text-gray-300 hover:bg-gray-100"
                                            )}
                                            title={popup.isActive ? "Deactivate" : "Activate"}
                                        >
                                            {popup.isActive ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                        </button>
                                        <button
                                            onClick={() => openEdit(popup)}
                                            className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-600 rounded-lg transition-colors"
                                        >
                                            <Edit3 className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(popup._id)}
                                            className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ── Form Modal ── */}
            {showForm && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
                        <div className="flex items-center justify-between p-5 border-b border-gray-100">
                            <h2 className="font-bold text-gray-900">{editingId ? "Edit Popup" : "New Popup"}</h2>
                            <button onClick={() => setShowForm(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                                <X className="h-4 w-4 text-gray-400" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="p-5 space-y-4">
                            {error && (
                                <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                                <input
                                    required
                                    value={form.title}
                                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                                    placeholder="What's new"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Content *</label>
                                <textarea
                                    required
                                    rows={3}
                                    value={form.content}
                                    onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400 resize-none"
                                    placeholder="Describe the announcement…"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                                    <select
                                        value={form.type}
                                        onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PopupType }))}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                                    >
                                        {Object.entries(TYPE_CONFIG).map(([val, cfg]) => (
                                            <option key={val} value={val}>{cfg.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                                    <select
                                        value={form.isActive ? "active" : "inactive"}
                                        onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === "active" }))}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                                    >
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Link <span className="text-gray-400 font-normal">(optional)</span>
                                </label>
                                <input
                                    value={form.link}
                                    onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                                    placeholder="https://... or /dashboard/numbers"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Link Text <span className="text-gray-400 font-normal">(optional)</span>
                                </label>
                                <input
                                    value={form.linkText}
                                    onChange={(e) => setForm((f) => ({ ...f, linkText: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                                    placeholder="Learn more"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Target User ID <span className="text-gray-400 font-normal">(leave empty for all users)</span>
                                </label>
                                <input
                                    value={form.targetUserId}
                                    onChange={(e) => setForm((f) => ({ ...f, targetUserId: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400 font-mono"
                                    placeholder="MongoDB user _id"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl transition-colors">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold disabled:opacity-50 hover:bg-blue-700 transition-colors"
                                >
                                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                    {saving ? "Saving…" : "Save Popup"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
