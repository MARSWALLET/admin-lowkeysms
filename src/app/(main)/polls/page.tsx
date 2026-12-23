"use client";

import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import {
    Vote, Plus, Trash2, Edit3, CheckCircle2, XCircle, Search,
    BarChart3, MessageSquare, Users, AlertCircle, Loader2, X,
    Save, RefreshCw, Eye, Sparkles, Filter, Check, ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PollOption {
    id: string;
    text: string;
    votesCount: number;
    percentage?: number;
}

interface Poll {
    _id: string;
    id: string;
    title: string;
    question: string;
    description?: string;
    type: "single_choice" | "multiple_choice";
    options: PollOption[];
    allowTextInput: boolean;
    textInputLabel?: string;
    textInputPlaceholder?: string;
    textInputRequired: boolean;
    maxCharacters: number;
    isActive: boolean;
    showResultsAfterVote: boolean;
    displayStyle: "card" | "modal" | "banner";
    targetAudience: "all" | "specific_users";
    targetUsers?: string[];
    totalVotes: number;
    textResponsesCount?: number;
    createdAt: string;
    expiresAt?: string | null;
    createdBy?: { name: string; email: string };
}

interface PollResponseItem {
    _id: string;
    user?: { _id: string; name: string; email: string };
    selectedOptions: string[];
    textResponse: string;
    createdAt: string;
}

const DEFAULT_FORM = {
    title: "",
    question: "",
    description: "",
    type: "single_choice" as "single_choice" | "multiple_choice",
    options: ["Option 1", "Option 2"],
    allowTextInput: false,
    textInputLabel: "Additional feedback or comments",
    textInputPlaceholder: "Share your thoughts...",
    textInputRequired: false,
    maxCharacters: 250,
    isActive: true,
    showResultsAfterVote: true,
    displayStyle: "card" as "card" | "modal" | "banner",
    targetAudience: "all" as "all" | "specific_users",
    targetUsersText: "",
    expiresAt: "",
};

export default function PollsPage() {
    const [polls, setPopups] = useState<Poll[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

    // Modal States
    const [showFormModal, setShowFormModal] = useState(false);
    const [editingPollId, setEditingPollId] = useState<string | null>(null);
    const [form, setForm] = useState(DEFAULT_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState("");

    // Results / Feedback Drawer State
    const [activeResultPoll, setActiveResultPoll] = useState<Poll | null>(null);
    const [resultsLoading, setResultsLoading] = useState(false);
    const [responsesList, setResponsesList] = useState<PollResponseItem[]>([]);
    const [responseSearch, setResponseSearch] = useState("");
    const [resultsTab, setResultsTab] = useState<"breakdown" | "responses">("breakdown");

    // Action loading states
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Fetch Polls
    const fetchPolls = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/api/admin/polls?search=${encodeURIComponent(search)}&status=${statusFilter}`);
            if (res?.success) {
                setPopups(res.data || []);
            }
        } catch (err) {
            console.error("Failed to load polls:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPolls();
    }, [statusFilter]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        fetchPolls();
    };

    // Open Create Modal
    const openCreate = () => {
        setEditingPollId(null);
        setForm(DEFAULT_FORM);
        setFormError("");
        setShowFormModal(true);
    };

    // Open Edit Modal
    const openEdit = (poll: Poll) => {
        setEditingPollId(poll._id || poll.id);
        setForm({
            title: poll.title,
            question: poll.question,
            description: poll.description || "",
            type: poll.type || "single_choice",
            options: poll.options.map(o => o.text),
            allowTextInput: Boolean(poll.allowTextInput),
            textInputLabel: poll.textInputLabel || "Additional feedback or comments",
            textInputPlaceholder: poll.textInputPlaceholder || "Share your thoughts...",
            textInputRequired: Boolean(poll.textInputRequired),
            maxCharacters: poll.maxCharacters || 250,
            isActive: poll.isActive,
            showResultsAfterVote: poll.showResultsAfterVote !== false,
            displayStyle: poll.displayStyle || "card",
            targetAudience: poll.targetAudience || "all",
            targetUsersText: Array.isArray(poll.targetUsers) ? poll.targetUsers.join(", ") : "",
            expiresAt: poll.expiresAt ? new Date(poll.expiresAt).toISOString().slice(0, 16) : "",
        });
        setFormError("");
        setShowFormModal(true);
    };

    // Save (Create or Update)
    const handleSavePoll = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setFormError("");

        const cleanOptions = form.options.map(o => o.trim()).filter(Boolean);
        if (cleanOptions.length < 2) {
            setFormError("At least 2 non-empty options are required.");
            setSaving(false);
            return;
        }

        const payload: any = {
            title: form.title.trim(),
            question: form.question.trim(),
            description: form.description.trim(),
            type: form.type,
            options: cleanOptions,
            allowTextInput: form.allowTextInput,
            textInputLabel: form.textInputLabel.trim(),
            textInputPlaceholder: form.textInputPlaceholder.trim(),
            textInputRequired: form.textInputRequired,
            maxCharacters: Number(form.maxCharacters) || 250,
            isActive: form.isActive,
            showResultsAfterVote: form.showResultsAfterVote,
            displayStyle: form.displayStyle,
            targetAudience: form.targetAudience,
            expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        };

        if (form.targetAudience === "specific_users" && form.targetUsersText.trim()) {
            payload.targetUsers = form.targetUsersText.split(",").map(s => s.trim()).filter(Boolean);
        }

        try {
            if (editingPollId) {
                await api.put(`/api/admin/polls/${editingPollId}`, payload);
            } else {
                await api.post(`/api/admin/polls`, payload);
            }
            setShowFormModal(false);
            fetchPolls();
        } catch (err: any) {
            console.error("Save error:", err);
            setFormError(err.message || "Failed to save poll");
        } finally {
            setSaving(false);
        }
    };

    // Toggle Active Status
    const handleToggleStatus = async (pollId: string) => {
        try {
            setTogglingId(pollId);
            await api.patch(`/api/admin/polls/${pollId}/toggle`, {});
            setPopups(prev =>
                prev.map(p => ((p._id || p.id) === pollId ? { ...p, isActive: !p.isActive } : p))
            );
        } catch (err) {
            console.error("Toggle error:", err);
        } finally {
            setTogglingId(null);
        }
    };

    // Delete Poll
    const handleDelete = async (pollId: string, title: string) => {
        if (!confirm(`Are you sure you want to delete poll "${title}" and all its recorded responses?`)) return;
        try {
            setDeletingId(pollId);
            await api.delete(`/api/admin/polls/${pollId}`);
            setPopups(prev => prev.filter(p => (p._id || p.id) !== pollId));
            if (activeResultPoll && (activeResultPoll._id || activeResultPoll.id) === pollId) {
                setActiveResultPoll(null);
            }
        } catch (err) {
            console.error("Delete error:", err);
        } finally {
            setDeletingId(null);
        }
    };

    // Open Results & Feedback Drawer
    const handleViewResults = async (poll: Poll) => {
        setActiveResultPoll(poll);
        setResultsTab("breakdown");
        setResponseSearch("");
        setResultsLoading(true);

        try {
            const [detailRes, respRes] = await Promise.all([
                api.get(`/api/admin/polls/${poll._id || poll.id}`),
                api.get(`/api/admin/polls/${poll._id || poll.id}/responses?limit=100`)
            ]);

            if (detailRes?.success && detailRes.data) {
                setActiveResultPoll(detailRes.data);
            }
            if (respRes?.success && respRes.data) {
                setResponsesList(respRes.data);
            }
        } catch (err) {
            console.error("Error loading results:", err);
        } finally {
            setResultsLoading(false);
        }
    };

    // Filter responses by search term
    const filteredResponses = useMemo(() => {
        if (!responseSearch.trim()) return responsesList;
        const q = responseSearch.toLowerCase();
        return responsesList.filter(r =>
            r.textResponse?.toLowerCase().includes(q) ||
            r.user?.name?.toLowerCase().includes(q) ||
            r.user?.email?.toLowerCase().includes(q)
        );
    }, [responsesList, responseSearch]);

    return (
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
                <div>
                    <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                            <Vote className="w-6 h-6" />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                            Polls & User Feedback
                        </h1>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                        Create targeted questions, gather votes, and collect user input with custom character limits.
                    </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                        onClick={openCreate}
                        className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition shadow-sm w-full sm:w-auto"
                    >
                        <Plus className="w-4 h-4" />
                        Create New Poll
                    </button>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
                <form onSubmit={handleSearchSubmit} className="relative flex-1">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Search polls by title or question prompt..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                </form>

                <div className="flex items-center gap-2">
                    <div className="flex bg-gray-100 p-1 rounded-lg text-xs font-medium text-gray-600">
                        {(["all", "active", "inactive"] as const).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setStatusFilter(tab)}
                                className={cn(
                                    "px-3 py-1.5 rounded-md capitalize transition",
                                    statusFilter === tab
                                        ? "bg-white text-gray-900 shadow-sm font-semibold"
                                        : "hover:text-gray-900"
                                )}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={fetchPolls}
                        disabled={loading}
                        className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition"
                        title="Refresh"
                    >
                        <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Polls Listing */}
            {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-2" />
                    <p className="text-sm">Loading polls...</p>
                </div>
            ) : polls.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
                    <div className="mx-auto w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 mb-3">
                        <Vote className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-semibold text-gray-900">No polls found</h3>
                    <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                        {search || statusFilter !== "all"
                            ? "No polls match your search or filter criteria."
                            : "Create your first interactive poll to start gathering feedback from your users."}
                    </p>
                    <button
                        onClick={openCreate}
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition"
                    >
                        <Plus className="w-4 h-4" />
                        Create Poll
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {polls.map((poll) => {
                        const pollId = poll._id || poll.id;
                        return (
                            <div
                                key={pollId}
                                className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col justify-between overflow-hidden"
                            >
                                <div className="p-5 space-y-4">
                                    {/* Top badges */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span
                                                className={cn(
                                                    "px-2.5 py-0.5 text-xs font-semibold rounded-full",
                                                    poll.isActive
                                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                        : "bg-gray-100 text-gray-600 border border-gray-200"
                                                )}
                                            >
                                                {poll.isActive ? "Active" : "Inactive"}
                                            </span>
                                            <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-blue-700 rounded-md">
                                                {poll.type === "multiple_choice" ? "Multi Choice" : "Single Choice"}
                                            </span>
                                            {poll.allowTextInput && (
                                                <span className="px-2 py-0.5 text-[11px] font-medium bg-purple-50 text-purple-700 rounded-md">
                                                    Max {poll.maxCharacters} chars
                                                </span>
                                            )}
                                        </div>

                                        <button
                                            onClick={() => handleToggleStatus(pollId)}
                                            disabled={togglingId === pollId}
                                            className="text-xs text-gray-500 hover:text-indigo-600 transition"
                                            title="Toggle Active/Inactive"
                                        >
                                            {togglingId === pollId ? (
                                                <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                                            ) : poll.isActive ? (
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            ) : (
                                                <XCircle className="w-4 h-4 text-gray-400" />
                                            )}
                                        </button>
                                    </div>

                                    {/* Content */}
                                    <div>
                                        <h3 className="font-semibold text-gray-900 text-base line-clamp-1">
                                            {poll.title}
                                        </h3>
                                        <p className="text-sm font-medium text-gray-700 mt-1 line-clamp-2">
                                            "{poll.question}"
                                        </p>
                                        {poll.description && (
                                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                                                {poll.description}
                                            </p>
                                        )}
                                    </div>

                                    {/* Options summary */}
                                    <div className="space-y-1.5 pt-1">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                                            Options ({poll.options.length})
                                        </p>
                                        <div className="space-y-1">
                                            {poll.options.slice(0, 3).map((opt) => (
                                                <div
                                                    key={opt.id}
                                                    className="flex items-center justify-between text-xs py-1 px-2.5 bg-gray-50 rounded-md text-gray-700"
                                                >
                                                    <span className="truncate">{opt.text}</span>
                                                    <span className="font-medium text-gray-500 ml-2">
                                                        {opt.votesCount || 0} votes
                                                    </span>
                                                </div>
                                            ))}
                                            {poll.options.length > 3 && (
                                                <p className="text-[11px] text-gray-400 italic pl-1">
                                                    +{poll.options.length - 3} more options
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Stats Strip */}
                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-xs text-gray-500">
                                        <div className="flex items-center gap-1.5">
                                            <Users className="w-3.5 h-3.5 text-gray-400" />
                                            <span>
                                                <strong className="text-gray-900">{poll.totalVotes || 0}</strong> votes
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
                                            <span>
                                                <strong className="text-gray-900">{poll.textResponsesCount || 0}</strong> feedback
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Footer actions */}
                                <div className="p-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
                                    <button
                                        onClick={() => handleViewResults(poll)}
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition"
                                    >
                                        <BarChart3 className="w-3.5 h-3.5" />
                                        Results & Feedback
                                    </button>

                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => openEdit(poll)}
                                            className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-white rounded-md transition"
                                            title="Edit Poll"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(pollId, poll.title)}
                                            disabled={deletingId === pollId}
                                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-white rounded-md transition"
                                            title="Delete Poll"
                                        >
                                            {deletingId === pollId ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            ) : (
                                                <Trash2 className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* CREATE / EDIT POLL MODAL */}
            {showFormModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50/50">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-lg bg-indigo-100 text-indigo-700">
                                    <Vote className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900">
                                        {editingPollId ? "Edit Poll" : "Create New Poll"}
                                    </h2>
                                    <p className="text-xs text-gray-500">
                                        Configure questions, multi-choice options, and open-ended feedback limits.
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowFormModal(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleSavePoll} className="flex-1 overflow-y-auto p-6 space-y-6">
                            {formError && (
                                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs text-red-700">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                    <span>{formError}</span>
                                </div>
                            )}

                            {/* Section 1: Basic Information */}
                            <div className="space-y-4">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                    1. Poll Details
                                </h4>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Poll Title <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Next Feature Feedback, New Payment Methods..."
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Question / Prompt <span className="text-red-500">*</span>
                                    </label>
                                    <textarea
                                        required
                                        rows={2}
                                        placeholder="e.g. Which of these new features would help your workflow the most?"
                                        value={form.question}
                                        onChange={(e) => setForm({ ...form, question: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Description (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Brief context for users on the dashboard..."
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Selection Type
                                        </label>
                                        <select
                                            value={form.type}
                                            onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                                        >
                                            <option value="single_choice">Single Choice (Radio)</option>
                                            <option value="multiple_choice">Multiple Choice (Checkboxes)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Display Style
                                        </label>
                                        <select
                                            value={form.displayStyle}
                                            onChange={(e) => setForm({ ...form, displayStyle: e.target.value as any })}
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                                        >
                                            <option value="card">Dashboard Card</option>
                                            <option value="modal">Popup Modal</option>
                                            <option value="banner">Top Banner</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Poll Options */}
                            <div className="space-y-3 pt-4 border-t border-gray-100">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                        2. Voting Options (Min 2)
                                    </h4>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setForm({
                                                ...form,
                                                options: [...form.options, `Option ${form.options.length + 1}`],
                                            })
                                        }
                                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        Add Option
                                    </button>
                                </div>

                                <div className="space-y-2">
                                    {form.options.map((opt, index) => (
                                        <div key={index} className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-gray-400 w-5 text-center">
                                                {index + 1}.
                                            </span>
                                            <input
                                                type="text"
                                                required
                                                placeholder={`Option ${index + 1}`}
                                                value={opt}
                                                onChange={(e) => {
                                                    const nextOpts = [...form.options];
                                                    nextOpts[index] = e.target.value;
                                                    setForm({ ...form, options: nextOpts });
                                                }}
                                                className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                            />
                                            {form.options.length > 2 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const nextOpts = form.options.filter((_, i) => i !== index);
                                                        setForm({ ...form, options: nextOpts });
                                                    }}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 transition"
                                                    title="Remove option"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Section 3: Open-Ended Text Input & Character Limit */}
                            <div className="space-y-4 pt-4 border-t border-gray-100">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                            3. User Feedback & Character Limit
                                        </h4>
                                        <p className="text-xs text-gray-500">
                                            Allow or ask users to provide a written explanation or comments.
                                        </p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={form.allowTextInput}
                                            onChange={(e) => setForm({ ...form, allowTextInput: e.target.checked })}
                                            className="sr-only peer"
                                        />
                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                                    </label>
                                </div>

                                {form.allowTextInput && (
                                    <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-4 animate-in fade-in duration-150">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                    Input Box Label
                                                </label>
                                                <input
                                                    type="text"
                                                    value={form.textInputLabel}
                                                    onChange={(e) =>
                                                        setForm({ ...form, textInputLabel: e.target.value })
                                                    }
                                                    placeholder="e.g. Why did you choose this option?"
                                                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                    Placeholder Text
                                                </label>
                                                <input
                                                    type="text"
                                                    value={form.textInputPlaceholder}
                                                    onChange={(e) =>
                                                        setForm({ ...form, textInputPlaceholder: e.target.value })
                                                    }
                                                    placeholder="e.g. Type your explanation here..."
                                                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="block text-xs font-semibold text-gray-700">
                                                Max Character Limit: <span className="font-bold text-indigo-600">{form.maxCharacters}</span>
                                            </label>
                                            <div className="flex items-center gap-2">
                                                {[100, 250, 500, 1000].map((limit) => (
                                                    <button
                                                        key={limit}
                                                        type="button"
                                                        onClick={() => setForm({ ...form, maxCharacters: limit })}
                                                        className={cn(
                                                            "px-3 py-1 text-xs font-semibold rounded-lg border transition",
                                                            form.maxCharacters === limit
                                                                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                                                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-100"
                                                        )}
                                                    >
                                                        {limit} chars
                                                    </button>
                                                ))}
                                                <input
                                                    type="number"
                                                    min={10}
                                                    max={2000}
                                                    value={form.maxCharacters}
                                                    onChange={(e) =>
                                                        setForm({ ...form, maxCharacters: Number(e.target.value) || 250 })
                                                    }
                                                    className="w-24 px-2 py-1 text-xs rounded-lg border border-gray-300 bg-white text-center focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                                    title="Custom Character Limit"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                id="textInputRequired"
                                                checked={form.textInputRequired}
                                                onChange={(e) =>
                                                    setForm({ ...form, textInputRequired: e.target.checked })
                                                }
                                                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-gray-300"
                                            />
                                            <label
                                                htmlFor="textInputRequired"
                                                className="text-xs font-medium text-gray-700 cursor-pointer"
                                            >
                                                Require user to write text feedback before submitting
                                            </label>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Section 4: Targeting & Visibility */}
                            <div className="space-y-4 pt-4 border-t border-gray-100">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                    4. Audience & Settings
                                </h4>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Target Audience
                                        </label>
                                        <select
                                            value={form.targetAudience}
                                            onChange={(e) =>
                                                setForm({ ...form, targetAudience: e.target.value as any })
                                            }
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                                        >
                                            <option value="all">All Registered Users</option>
                                            <option value="specific_users">Specific Users Only (By Email or ID)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Expires At (Optional)
                                        </label>
                                        <input
                                            type="datetime-local"
                                            value={form.expiresAt}
                                            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                                            className="w-full px-3 py-1.5 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                                        />
                                    </div>
                                </div>

                                {form.targetAudience === "specific_users" && (
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Target User Emails or IDs (comma-separated)
                                        </label>
                                        <textarea
                                            rows={2}
                                            placeholder="user1@example.com, user2@example.com, 64df..."
                                            value={form.targetUsersText}
                                            onChange={(e) => setForm({ ...form, targetUsersText: e.target.value })}
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none"
                                        />
                                    </div>
                                )}

                                <div className="flex flex-col sm:flex-row gap-4 pt-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={form.isActive}
                                            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-gray-300"
                                        />
                                        <span className="text-xs font-semibold text-gray-700">
                                            Active (Visible on Dashboard)
                                        </span>
                                    </label>

                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={form.showResultsAfterVote}
                                            onChange={(e) =>
                                                setForm({ ...form, showResultsAfterVote: e.target.checked })
                                            }
                                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-gray-300"
                                        />
                                        <span className="text-xs font-semibold text-gray-700">
                                            Show Vote Percentages to User After Voting
                                        </span>
                                    </label>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                                <button
                                    type="button"
                                    onClick={() => setShowFormModal(false)}
                                    className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 shadow-sm"
                                >
                                    {saving ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <Save className="w-4 h-4" />
                                            {editingPollId ? "Update Poll" : "Publish Poll"}
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* RESULTS & FEEDBACK DRAWER / MODAL */}
            {activeResultPoll && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        {/* Drawer Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                                    <BarChart3 className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900">
                                        Poll Analytics & Responses
                                    </h2>
                                    <p className="text-xs text-gray-500 truncate max-w-md">
                                        {activeResultPoll.title} — "{activeResultPoll.question}"
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setActiveResultPoll(null)}
                                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Tabs Bar */}
                        <div className="flex items-center justify-between px-6 border-b border-gray-200 bg-white">
                            <div className="flex gap-4">
                                <button
                                    onClick={() => setResultsTab("breakdown")}
                                    className={cn(
                                        "py-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition",
                                        resultsTab === "breakdown"
                                            ? "border-indigo-600 text-indigo-600"
                                            : "border-transparent text-gray-500 hover:text-gray-900"
                                    )}
                                >
                                    <BarChart3 className="w-4 h-4" />
                                    Vote Breakdown
                                </button>
                                <button
                                    onClick={() => setResultsTab("responses")}
                                    className={cn(
                                        "py-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition",
                                        resultsTab === "responses"
                                            ? "border-indigo-600 text-indigo-600"
                                            : "border-transparent text-gray-500 hover:text-gray-900"
                                    )}
                                >
                                    <MessageSquare className="w-4 h-4" />
                                    User Text Feedback ({responsesList.filter(r => r.textResponse).length})
                                </button>
                            </div>

                            <div className="text-xs text-gray-500">
                                Total Votes: <strong className="text-gray-900">{activeResultPoll.totalVotes || 0}</strong>
                            </div>
                        </div>

                        {/* Content Area */}
                        <div className="flex-1 overflow-y-auto p-6">
                            {resultsLoading ? (
                                <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                                    <p className="text-xs">Loading analytics...</p>
                                </div>
                            ) : resultsTab === "breakdown" ? (
                                <div className="space-y-5">
                                    {/* Option Progress Bars */}
                                    <div className="space-y-4">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                            Votes Distribution
                                        </h4>
                                        <div className="space-y-3">
                                            {activeResultPoll.options.map((opt) => {
                                                const total = activeResultPoll.totalVotes || 0;
                                                const pct =
                                                    total > 0
                                                        ? Math.round(((opt.votesCount || 0) / total) * 100)
                                                        : 0;

                                                return (
                                                    <div
                                                        key={opt.id}
                                                        className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-2"
                                                    >
                                                        <div className="flex items-center justify-between text-sm">
                                                            <span className="font-semibold text-gray-800">
                                                                {opt.text}
                                                            </span>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-bold text-gray-500">
                                                                    {opt.votesCount || 0} votes
                                                                </span>
                                                                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                                                                    {pct}%
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Animated Bar */}
                                                        <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                                                            <div
                                                                className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Summary Cards */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                                        <div className="p-3 bg-white rounded-lg border border-gray-200 text-center">
                                            <p className="text-[11px] font-semibold text-gray-400 uppercase">
                                                Total Respondents
                                            </p>
                                            <p className="text-xl font-bold text-gray-900 mt-1">
                                                {activeResultPoll.totalVotes || 0}
                                            </p>
                                        </div>
                                        <div className="p-3 bg-white rounded-lg border border-gray-200 text-center">
                                            <p className="text-[11px] font-semibold text-gray-400 uppercase">
                                                Feedback Received
                                            </p>
                                            <p className="text-xl font-bold text-indigo-600 mt-1">
                                                {responsesList.filter(r => r.textResponse).length}
                                            </p>
                                        </div>
                                        <div className="p-3 bg-white rounded-lg border border-gray-200 text-center">
                                            <p className="text-[11px] font-semibold text-gray-400 uppercase">
                                                Status
                                            </p>
                                            <p className="text-sm font-bold text-emerald-600 mt-1.5">
                                                {activeResultPoll.isActive ? "Live" : "Inactive"}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                /* Written Feedback Tab */
                                <div className="space-y-4">
                                    <div className="relative">
                                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            placeholder="Search feedback text, user name, or email..."
                                            value={responseSearch}
                                            onChange={(e) => setResponseSearch(e.target.value)}
                                            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                                        />
                                    </div>

                                    {filteredResponses.length === 0 ? (
                                        <div className="text-center py-12 text-gray-400">
                                            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                            <p className="text-xs">No text feedback responses found.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {filteredResponses.map((item) => {
                                                const optNames = (item.selectedOptions || [])
                                                    .map(optId => activeResultPoll.options.find(o => o.id === optId)?.text || optId)
                                                    .join(", ");

                                                return (
                                                    <div
                                                        key={item._id}
                                                        className="p-4 bg-gray-50 rounded-xl border border-gray-200/80 space-y-2 hover:border-indigo-200 transition"
                                                    >
                                                        <div className="flex items-center justify-between text-xs text-gray-500">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-semibold text-gray-900">
                                                                    {item.user?.name || "User"}
                                                                </span>
                                                                <span className="text-gray-400">
                                                                    ({item.user?.email || "No email"})
                                                                </span>
                                                            </div>
                                                            <span>
                                                                {new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                        </div>

                                                        {/* Choice Badge */}
                                                        <div className="flex items-center gap-1.5 text-[11px]">
                                                            <span className="text-gray-400 font-medium">Chose:</span>
                                                            <span className="px-2 py-0.5 font-semibold bg-indigo-50 text-indigo-700 rounded-md">
                                                                {optNames || "N/A"}
                                                            </span>
                                                        </div>

                                                        {/* Feedback Text */}
                                                        {item.textResponse ? (
                                                            <div className="bg-white p-3 rounded-lg border border-gray-100 text-xs text-gray-800 leading-relaxed font-sans">
                                                                "{item.textResponse}"
                                                            </div>
                                                        ) : (
                                                            <p className="text-[11px] text-gray-400 italic">
                                                                No written text provided with vote.
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Drawer Footer */}
                        <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex justify-end">
                            <button
                                onClick={() => setActiveResultPoll(null)}
                                className="px-4 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
