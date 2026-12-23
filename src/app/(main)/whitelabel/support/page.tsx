"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { api, getApiUrl } from "@/lib/api";
import { io as socketIO, Socket } from "socket.io-client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
    RefreshCw,
    CheckCircle2,
    AlertTriangle,
    Search,
    Send,
    Bot,
    UserCheck,
    User,
    Shield,
    Store,
    MessageSquare,
    ChevronLeft,
    ChevronRight,
    Wifi,
    WifiOff,
    ExternalLink,
    Sparkles,
} from "lucide-react";

const formatNaira = (val: number) =>
    `₦${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

function WlMarkdown({ content, dark = false }: { content: string; dark?: boolean }) {
    return (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
                p: ({ children }) => (
                    <p className={`my-1 text-[13.5px] leading-relaxed ${dark ? "text-white" : "text-gray-800"}`}>
                        {children}
                    </p>
                ),
                ul: ({ children }) => (
                    <ul className={`list-disc pl-5 my-1 space-y-0.5 text-[13.5px] ${dark ? "text-white" : "text-gray-800"}`}>
                        {children}
                    </ul>
                ),
                ol: ({ children }) => (
                    <ol className={`list-decimal pl-5 my-1 space-y-0.5 text-[13.5px] ${dark ? "text-white" : "text-gray-800"}`}>
                        {children}
                    </ol>
                ),
                code: ({ children }) => (
                    <code
                        className={`px-1.5 py-0.5 rounded font-mono text-xs ${
                            dark ? "bg-white/15 text-white" : "bg-gray-100 text-indigo-700"
                        }`}
                    >
                        {children}
                    </code>
                ),
                strong: ({ children }) => (
                    <strong className={`font-semibold ${dark ? "text-white" : "text-gray-950"}`}>
                        {children}
                    </strong>
                ),
                a: ({ href, children }) => (
                    <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className={`underline ${dark ? "text-indigo-200" : "text-indigo-600"}`}
                    >
                        {children}
                    </a>
                ),
            }}
        >
            {content || ""}
        </ReactMarkdown>
    );
}

export default function WhitelabelSupportPage() {
    const [stats, setStats] = useState<any>(null);
    const [tickets, setTickets] = useState<any[]>([]);
    const [selectedTicket, setSelectedTicket] = useState<any>(null);
    const [initialLoading, setInitialLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [threadLoading, setThreadLoading] = useState(false);

    // Filters + Pagination
    const [statusFilter, setStatusFilter] = useState("");
    const [ticketTypeFilter, setTicketTypeFilter] = useState("");
    const [escalatedOnly, setEscalatedOnly] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalTickets, setTotalTickets] = useState(0);

    // Realtime & Chat state
    const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
    const [replyText, setReplyText] = useState("");
    const [isDraftingAI, setIsDraftingAI] = useState(false);
    const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const socketRef = useRef<Socket | null>(null);
    const selectedTicketIdRef = useRef<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const prevMsgCountRef = useRef<number>(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setPage(1);
        }, 350);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchTicketsAndStats = useCallback(
        async ({ silent = false }: { silent?: boolean } = {}) => {
            if (!silent && tickets.length === 0) setInitialLoading(true);
            else if (!silent) setIsRefreshing(true);

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: "20",
                });
                if (statusFilter) params.set("status", statusFilter);
                if (ticketTypeFilter) params.set("ticketType", ticketTypeFilter);
                if (escalatedOnly) params.set("isAiEscalated", "true");
                if (debouncedSearch) params.set("search", debouncedSearch);

                const [statsRes, listRes] = await Promise.all([
                    api.get("/api/admin/whitelabel/support/stats").catch(() => null),
                    api.get(`/api/admin/whitelabel/support/tickets?${params.toString()}`),
                ]);

                if (statsRes) {
                    setStats(statsRes.data?.stats || statsRes.stats || statsRes.data || statsRes);
                }
                const listPayload = listRes.data || listRes;
                setTickets(listPayload.tickets || []);
                setTotalPages(listPayload.pages || 1);
                setTotalTickets(listPayload.total ?? (listPayload.tickets || []).length);
            } catch (err: any) {
                if (!silent) {
                    setBanner({
                        type: "error",
                        text: err?.message || "Failed to load white-label support tickets.",
                    });
                }
            } finally {
                setInitialLoading(false);
                setIsRefreshing(false);
            }
        },
        [page, statusFilter, ticketTypeFilter, escalatedOnly, debouncedSearch, tickets.length]
    );

    useEffect(() => {
        fetchTicketsAndStats({ silent: false });
    }, [page, statusFilter, ticketTypeFilter, escalatedOnly, debouncedSearch]);

    const openTicket = useCallback(async (id: string, { silent = false }: { silent?: boolean } = {}) => {
        const isSwitching = selectedTicketIdRef.current !== id;
        selectedTicketIdRef.current = id;
        if (isSwitching && !silent) setThreadLoading(true);

        try {
            const res = await api.get(`/api/admin/whitelabel/support/tickets/${id}`);
            const payload = res.data || res;
            const fresh = payload.ticket || payload;
            setSelectedTicket(fresh);
            socketRef.current?.emit("wl_support:subscribe_ticket", { ticketId: id });
        } catch (err: any) {
            if (!silent) {
                setBanner({ type: "error", text: err?.message || "Failed to load ticket thread." });
            }
        } finally {
            setThreadLoading(false);
        }
    }, []);

    // Keep ref to latest silent refresh so socket listeners don't reconnect on page/filter changes
    const silentRefreshRef = useRef<() => void>(() => {});
    useEffect(() => {
        silentRefreshRef.current = () => fetchTicketsAndStats({ silent: true });
    }, [fetchTicketsAndStats]);

    // Realtime Socket.IO connection
    useEffect(() => {
        const token = typeof window !== "undefined" ? localStorage.getItem("adminToken") : null;
        if (!token) return;

        const socket = socketIO(`${getApiUrl()}/support`, {
            auth: { token },
            transports: ["websocket", "polling"],
        });
        socketRef.current = socket;

        socket.on("connect", () => {
            setIsRealtimeConnected(true);
            socket.emit("wl_support:get_overview");
            if (selectedTicketIdRef.current) {
                socket.emit("wl_support:subscribe_ticket", { ticketId: selectedTicketIdRef.current });
            }
        });

        socket.on("disconnect", () => setIsRealtimeConnected(false));
        socket.on("connect_error", () => setIsRealtimeConnected(false));

        socket.on("wl_support:stats", ({ stats: liveStats }: any) => {
            if (liveStats) setStats(liveStats);
        });

        socket.on("wl_support:tickets_dirty", () => {
            silentRefreshRef.current();
        });

        socket.on("wl_support:ticket_update", ({ ticket: freshTicket }: any) => {
            if (!freshTicket) return;
            setTickets((prev) =>
                prev.map((t) =>
                    t._id === freshTicket._id
                        ? {
                              ...t,
                              status: freshTicket.status,
                              mode: freshTicket.mode,
                              isAiEscalated: freshTicket.isAiEscalated,
                              lastMessageAt: freshTicket.lastMessageAt,
                              messages: freshTicket.messages,
                          }
                        : t
                )
            );
            if (selectedTicketIdRef.current === freshTicket._id) {
                setSelectedTicket(freshTicket);
            }
        });

        return () => {
            socket.emit("wl_support:unsubscribe_ticket");
            socket.disconnect();
            socketRef.current = null;
        };
    }, []);

    // Smart auto-scroll when ticket changes or new messages arrive
    useEffect(() => {
        const len = selectedTicket?.messages?.length || 0;
        if (len !== prevMsgCountRef.current) {
            prevMsgCountRef.current = len;
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [selectedTicket?._id, selectedTicket?.messages?.length]);

    const handleSendReply = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!selectedTicket || !replyText.trim() || busy) return;
        const textToSend = replyText.trim();
        setBusy(true);
        setBanner(null);

        try {
            const res = await api.post(`/api/admin/whitelabel/support/tickets/${selectedTicket._id}/reply`, {
                text: textToSend,
            });
            setReplyText("");
            const updatedTicket = res?.data?.ticket || res?.ticket;
            if (updatedTicket) {
                setSelectedTicket(updatedTicket);
            } else {
                await openTicket(selectedTicket._id, { silent: true });
            }
            fetchTicketsAndStats({ silent: true });
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to send reply." });
        } finally {
            setBusy(false);
        }
    };

    const handleStatusChange = async (status: string) => {
        if (!selectedTicket) return;
        setBusy(true);
        try {
            await api.put(`/api/admin/whitelabel/support/tickets/${selectedTicket._id}/status`, { status });
            setBanner({ type: "success", text: `Ticket status updated to ${status}.` });
            await openTicket(selectedTicket._id, { silent: true });
            fetchTicketsAndStats({ silent: true });
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to update ticket status." });
        } finally {
            setBusy(false);
        }
    };

    const handleModeChange = async (mode: "ai" | "human") => {
        if (!selectedTicket) return;
        setBusy(true);
        try {
            await api.put(`/api/admin/whitelabel/support/tickets/${selectedTicket._id}/mode`, { mode });
            setBanner({ type: "success", text: `Support mode switched to ${mode.toUpperCase()}.` });
            await openTicket(selectedTicket._id, { silent: true });
            fetchTicketsAndStats({ silent: true });
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Failed to toggle AI/Human mode." });
        } finally {
            setBusy(false);
        }
    };

    const handleDraftOrEnhance = async () => {
        if (!selectedTicket || isDraftingAI) return;
        const typed = replyText.trim();
        setIsDraftingAI(true);
        try {
            const participant = selectedTicket.ownerId || selectedTicket.userId || {};
            const res = await api.post("/api/support/analyze", {
                messages: selectedTicket.messages || [],
                draftText: typed,
                userContext: {
                    name: [participant.firstName, participant.lastName].filter(Boolean).join(" ") || participant.email || "Partner",
                    email: participant.email || "",
                    balances: {
                        ngn: selectedTicket.userId?.walletBalance ?? selectedTicket.ownerId?.availableEarnings ?? 0,
                        usd: 0,
                    },
                },
                whitelabelContext: {
                    siteName: selectedTicket.siteId?.siteName || "",
                    domain: selectedTicket.siteId?.domain || "",
                    tier: selectedTicket.siteId?.tier || "",
                    ticketType: selectedTicket.ticketType || "user",
                    userWalletNGN: selectedTicket.userId?.walletBalance || 0,
                    ownerAvailableNGN: selectedTicket.ownerId?.availableEarnings || 0,
                    ownerPendingNGN: selectedTicket.ownerId?.pendingEarnings || 0,
                },
            });
            const cleanText = (val: string) =>
                String(val || "")
                    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
                    .replace(/\s*--+\s*/g, ", ")
                    .trim();
            if (res.success && Array.isArray(res.suggestions) && res.suggestions.length > 0) {
                const cleaned = res.suggestions.map(cleanText).filter(Boolean);
                if (cleaned.length > 0) {
                    setReplyText(cleaned[0]);
                    setAiSuggestions(cleaned.slice(1));
                }
            }
        } catch (err: any) {
            setBanner({ type: "error", text: err?.message || "Could not generate response." });
        } finally {
            setIsDraftingAI(false);
        }
    };

    const openCount = Number(stats?.open || 0);
    const inProgressCount = Number(stats?.inProgress || 0);
    const escalatedCount = Number(stats?.escalatedWaitingForHuman || 0);
    const resolvedCount = Number(stats?.resolved || 0);

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                            White-Label Support Desk
                        </h1>
                        <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                isRealtimeConnected
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                            }`}
                        >
                            {isRealtimeConnected ? (
                                <Wifi className="h-3 w-3" />
                            ) : (
                                <WifiOff className="h-3 w-3" />
                            )}
                            {isRealtimeConnected ? "Live Realtime" : "Connecting..."}
                        </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-0.5">
                        Live multi-tenant tickets across all white-label owners and end-users, with Vera AI / Human handoff.
                    </p>
                </div>

                <button
                    onClick={() => fetchTicketsAndStats({ silent: false })}
                    disabled={isRefreshing}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium self-start"
                >
                    <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    Sync Now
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

            {/* Stats Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs text-gray-500">Open Tickets</p>
                    <p className="text-xl font-bold text-gray-900 mt-1">{openCount}</p>
                </div>
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs text-gray-500">In Progress</p>
                    <p className="text-xl font-bold text-indigo-700 mt-1">{inProgressCount}</p>
                </div>
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs text-gray-500">Escalated Waiting</p>
                    <p className="text-xl font-bold text-amber-600 mt-1">{escalatedCount}</p>
                </div>
                <div className="bg-white rounded-2xl p-4">
                    <p className="text-xs text-gray-500">Resolved Total</p>
                    <p className="text-xl font-bold text-emerald-700 mt-1">{resolvedCount}</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search ticket number (#...) or subject..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 rounded-xl text-sm outline-none"
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                        }}
                        className="px-3.5 py-2 bg-gray-50 rounded-xl text-xs font-medium outline-none"
                    >
                        <option value="">All Statuses</option>
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                    </select>
                    <select
                        value={ticketTypeFilter}
                        onChange={(e) => {
                            setTicketTypeFilter(e.target.value);
                            setPage(1);
                        }}
                        className="px-3.5 py-2 bg-gray-50 rounded-xl text-xs font-medium outline-none"
                    >
                        <option value="">All Ticket Types</option>
                        <option value="owner">Site Owners</option>
                        <option value="user">End-Users</option>
                    </select>
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-gray-50 rounded-xl text-xs font-medium text-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={escalatedOnly}
                            onChange={(e) => {
                                setEscalatedOnly(e.target.checked);
                                setPage(1);
                            }}
                        />
                        AI Escalated Only
                    </label>
                    <span className="text-xs text-gray-500 px-2">{totalTickets} ticket(s)</span>
                </div>
            </div>

            {/* Split Ticket Inbox + Conversation */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left List with Pagination */}
                <div className="lg:col-span-4 bg-white rounded-2xl flex flex-col h-[680px] overflow-hidden">
                    <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                        {initialLoading ? (
                            <p className="p-8 text-center text-sm text-gray-400">Loading tickets...</p>
                        ) : tickets.length === 0 ? (
                            <p className="p-8 text-center text-sm text-gray-400">
                                No support tickets match these filters.
                            </p>
                        ) : (
                            tickets.map((t: any) => {
                                const active = selectedTicket?._id === t._id;
                                const lastMsg =
                                    Array.isArray(t.messages) && t.messages.length > 0
                                        ? t.messages[t.messages.length - 1]
                                        : null;
                                return (
                                    <button
                                        key={t._id}
                                        onClick={() => openTicket(t._id)}
                                        className={`w-full text-left p-4 transition-colors ${
                                            active ? "bg-gray-900 text-white" : "hover:bg-gray-50"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-mono opacity-75">
                                                #{t.ticketNumber || t._id.slice(-6)} •{" "}
                                                {t.ticketType === "owner" ? "Owner" : "User"}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                {t.isAiEscalated && (
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                                        ESCALATED
                                                    </span>
                                                )}
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                        active
                                                            ? "bg-white/20 text-white"
                                                            : "bg-gray-100 text-gray-700"
                                                    }`}
                                                >
                                                    {t.status}
                                                </span>
                                            </div>
                                        </div>
                                        <p className="font-semibold text-sm mt-1 truncate">
                                            {t.subject || "Support Ticket"}
                                        </p>
                                        {lastMsg?.text && (
                                            <p
                                                className={`text-xs mt-1 truncate ${
                                                    active ? "text-gray-300" : "text-gray-500"
                                                }`}
                                            >
                                                {lastMsg.senderType === "ai"
                                                    ? "Vera AI: "
                                                    : lastMsg.senderType === "admin"
                                                        ? "Admin: "
                                                        : ""}
                                                {lastMsg.text}
                                            </p>
                                        )}
                                        <p
                                            className={`text-[11px] mt-1.5 truncate ${
                                                active ? "text-gray-400" : "text-gray-400"
                                            }`}
                                        >
                                            {t.ownerId?.email || t.userId?.email || "—"} •{" "}
                                            {t.siteId?.domain || "Platform"}
                                        </p>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    {/* Pagination Controls */}
                    <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600 bg-gray-50/50 shrink-0">
                        <span>
                            Page {page} of {totalPages}
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 disabled:opacity-40 font-medium"
                            >
                                <ChevronLeft className="h-3.5 w-3.5" /> Prev
                            </button>
                            <button
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 disabled:opacity-40 font-medium"
                            >
                                Next <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Conversation Canvas */}
                <div className="lg:col-span-8 bg-white rounded-2xl flex flex-col h-[680px] overflow-hidden">
                    {!selectedTicket ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 text-sm p-8 text-center">
                            <MessageSquare className="h-10 w-10 mb-3 opacity-30" />
                            <p className="font-semibold text-gray-700">Select a White-Label Ticket</p>
                            <p className="text-xs text-gray-400 mt-1 max-w-sm">
                                Choose a conversation on the left to inspect user/owner, Vera AI, and Admin replies live in real time.
                            </p>
                        </div>
                    ) : threadLoading ? (
                        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
                            Loading ticket thread...
                        </div>
                    ) : (
                        <>
                            {/* Ticket Header Controls */}
                            <div className="p-4 border-b border-gray-100 space-y-2.5 shrink-0">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-base font-bold text-gray-900 truncate">
                                                {selectedTicket.subject}
                                            </h3>
                                            <span className="px-2 py-0.5 rounded-md bg-gray-100 font-mono text-[11px] font-semibold text-gray-700">
                                                #{selectedTicket.ticketNumber}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold capitalize">
                                                {selectedTicket.ticketType || "user"}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                                            {selectedTicket.ownerId?.email || selectedTicket.userId?.email || "—"} •{" "}
                                            {selectedTicket.siteId?.siteName || selectedTicket.siteId?.domain || "—"}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                                        <button
                                            disabled={busy}
                                            onClick={() =>
                                                handleModeChange(selectedTicket.mode === "human" ? "ai" : "human")
                                            }
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                                                selectedTicket.mode === "human"
                                                    ? "bg-indigo-600 text-white"
                                                    : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                                            }`}
                                        >
                                            {selectedTicket.mode === "human" ? (
                                                <UserCheck className="h-3.5 w-3.5" />
                                            ) : (
                                                <Bot className="h-3.5 w-3.5" />
                                            )}
                                            {selectedTicket.mode === "human" ? "Human Active" : "Vera AI Active"}
                                        </button>
                                        <select
                                            disabled={busy}
                                            value={selectedTicket.status || "open"}
                                            onChange={(e) => handleStatusChange(e.target.value)}
                                            className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-semibold outline-none"
                                        >
                                            <option value="open">Open</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="resolved">Resolved</option>
                                            <option value="closed">Closed</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Participant Financial Strip in NGN */}
                                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 bg-gray-50 rounded-xl px-3 py-2">
                                    {selectedTicket.userId && (
                                        <span>
                                            End-User Wallet:{" "}
                                            <strong className="font-mono text-gray-900">
                                                {formatNaira(selectedTicket.userId.walletBalance || 0)}
                                            </strong>
                                        </span>
                                    )}
                                    {selectedTicket.ownerId && (
                                        <span>
                                            Owner Earnings:{" "}
                                            <strong className="font-mono text-gray-900">
                                                {formatNaira(selectedTicket.ownerId.availableEarnings || 0)} avail
                                            </strong>{" "}
                                            / {formatNaira(selectedTicket.ownerId.pendingEarnings || 0)} pend
                                        </span>
                                    )}
                                    {selectedTicket.siteId?._id && (
                                        <Link
                                            href={`/whitelabel/sites/${selectedTicket.siteId._id}`}
                                            className="ml-auto inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                                        >
                                            Manage Site <ExternalLink className="h-3 w-3" />
                                        </Link>
                                    )}
                                </div>
                            </div>

                            {/* Messages Thread — Distinct Layout per senderType: admin | ai | owner | user */}
                            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-gray-50/60">
                                {(selectedTicket.messages || []).length === 0 ? (
                                    <p className="text-xs text-gray-400 text-center py-8">No messages in thread.</p>
                                ) : (
                                    (selectedTicket.messages || []).map((msg: any, idx: number) => {
                                        const senderType = (msg.senderType || "").toLowerCase();
                                        const isAdmin = senderType === "admin";
                                        const isAi = senderType === "ai";
                                        const isOwner = senderType === "owner";

                                        const msgText = msg.text || msg.message || msg.content || "";
                                        const msgTime = msg.createdAt
                                            ? new Date(msg.createdAt).toLocaleTimeString([], {
                                                  hour: "2-digit",
                                                  minute: "2-digit",
                                              })
                                            : "";

                                        if (isAdmin) {
                                            return (
                                                <div key={msg._id || idx} className="flex justify-end items-end gap-2.5 pl-10">
                                                    <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-gray-900 text-white px-4 py-3 shadow-xs">
                                                        <div className="flex items-center justify-between gap-4 mb-1">
                                                            <span className="text-[11px] font-semibold text-indigo-300">
                                                                {msg.senderName || "Super Admin"}
                                                            </span>
                                                            <span className="text-[10px] text-gray-400">{msgTime}</span>
                                                        </div>
                                                        <WlMarkdown content={msgText} dark />
                                                    </div>
                                                    <div
                                                        className="w-7 h-7 rounded-full bg-gray-900 text-white flex items-center justify-center shrink-0"
                                                        title="Super Admin"
                                                    >
                                                        <Shield className="h-3.5 w-3.5" />
                                                    </div>
                                                </div>
                                            );
                                        }

                                        if (isAi) {
                                            return (
                                                <div key={msg._id || idx} className="flex justify-start items-start gap-2.5 pr-10">
                                                    <div
                                                        className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shrink-0 mt-0.5"
                                                        title="Vera AI"
                                                    >
                                                        <Bot className="h-4 w-4" />
                                                    </div>
                                                    <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-indigo-50/90 border border-indigo-200/70 px-4 py-3">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span className="text-[11px] font-bold text-indigo-800">
                                                                {msg.senderName || "Vera AI"}
                                                            </span>
                                                            <span className="px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700 text-[9.5px] font-bold uppercase">
                                                                AI Assistant
                                                            </span>
                                                            <span className="text-[10px] text-indigo-400 ml-auto">
                                                                {msgTime}
                                                            </span>
                                                        </div>
                                                        <WlMarkdown content={msgText} />
                                                        {Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0 && (
                                                            <div className="mt-2 pt-1.5 border-t border-indigo-200/60 flex flex-wrap gap-1.5">
                                                                {msg.toolCalls.map((tc: any, tIdx: number) => (
                                                                    <span
                                                                        key={tIdx}
                                                                        className="text-[10px] font-mono bg-white/80 text-indigo-700 px-2 py-0.5 rounded"
                                                                    >
                                                                        tool: {tc.name}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // End-User or Site Owner (Left-aligned clean white card)
                                        return (
                                            <div key={msg._id || idx} className="flex justify-start items-start gap-2.5 pr-10">
                                                <div
                                                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                                        isOwner
                                                            ? "bg-amber-100 text-amber-800"
                                                            : "bg-gray-200 text-gray-700"
                                                    }`}
                                                >
                                                    {isOwner ? (
                                                        <Store className="h-3.5 w-3.5" />
                                                    ) : (
                                                        <User className="h-3.5 w-3.5" />
                                                    )}
                                                </div>
                                                <div
                                                    className={`max-w-[82%] rounded-2xl rounded-tl-sm bg-white px-4 py-3 border ${
                                                        isOwner ? "border-amber-200" : "border-gray-200"
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-[11px] font-bold text-gray-900">
                                                            {msg.senderName || (isOwner ? "Site Owner" : "End-User")}
                                                        </span>
                                                        <span
                                                            className={`px-1.5 py-0.2 rounded text-[9.5px] font-bold uppercase ${
                                                                isOwner
                                                                    ? "bg-amber-50 text-amber-800"
                                                                    : "bg-gray-100 text-gray-600"
                                                            }`}
                                                        >
                                                            {isOwner ? "Owner" : "Customer"}
                                                        </span>
                                                        <span className="text-[10px] text-gray-400 ml-auto">
                                                            {msgTime}
                                                        </span>
                                                    </div>
                                                    <WlMarkdown content={msgText} />
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            {/* Alternative Suggestions */}
                            {aiSuggestions.length > 0 && (
                                <div className="px-3.5 py-2 bg-indigo-50/70 border-t border-indigo-100 flex items-center gap-2 overflow-x-auto shrink-0">
                                    <span className="text-[10px] font-bold text-indigo-700 uppercase shrink-0">
                                        Options:
                                    </span>
                                    {aiSuggestions.map((s, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setReplyText(s)}
                                            className="text-xs bg-white hover:bg-indigo-100 text-indigo-900 rounded-lg px-2.5 py-1 whitespace-nowrap max-w-xs truncate cursor-pointer"
                                        >
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Reply Composer */}
                            <form
                                onSubmit={handleSendReply}
                                className="p-3.5 border-t border-gray-100 bg-white flex items-end gap-2 shrink-0"
                            >
                                <button
                                    type="button"
                                    disabled={isDraftingAI || busy}
                                    onClick={handleDraftOrEnhance}
                                    title={replyText.trim() ? "Enhance typed reply with site rules" : "Generate admin response"}
                                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-semibold disabled:opacity-50 shrink-0"
                                >
                                    <Sparkles className={`h-3.5 w-3.5 ${isDraftingAI ? "animate-spin" : ""}`} />
                                    <span className="hidden sm:inline">
                                        {isDraftingAI
                                            ? (replyText.trim() ? "Enhancing..." : "Generating...")
                                            : (replyText.trim() ? "Enhance Draft" : "Generate Response")}
                                    </span>
                                </button>
                                <textarea
                                    rows={2}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSendReply();
                                        }
                                    }}
                                    placeholder="Reply as Super Admin (Enter to send, Shift+Enter for new line)..."
                                    className="flex-1 px-3.5 py-2.5 bg-gray-50 rounded-xl text-sm outline-none resize-none"
                                />
                                <button
                                    type="submit"
                                    disabled={busy || !replyText.trim()}
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold disabled:opacity-40"
                                >
                                    <Send className="h-4 w-4" /> Reply
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
