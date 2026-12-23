"use client";

import React, { useEffect, useRef, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { getApiUrl, api } from "@/lib/api";
import {
    MessageSquare, Send, RefreshCw, X, Loader2, CheckCircle2,
    Bot, User, DollarSign, Search, Bell, BellOff, ArrowLeft,
    Check, Copy, Sparkles, Hash, CreditCard, ShieldAlert,
    PanelLeftClose, PanelLeftOpen, Columns, Maximize2, Minimize2,
    ChevronLeft, ChevronRight, Clock, AlarmClock
} from "lucide-react";
import { cn } from "@/lib/utils";
import { io as socketIO, Socket } from "socket.io-client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// ─────────────────────────────────────────────────────────────
//  Interfaces
// ─────────────────────────────────────────────────────────────
interface SupportSession {
    sessionId: string;
    ticketId: string;
    subject: string;
    user: {
        id: string;
        name: string;
        email: string;
        status?: string;
        currency?: string;
    };
    status: "open" | "escalated" | "admin_joined" | "closed";
    reason: string;
    lastActivity: string;
    messageCount: number;
    lastMessage?: string;
    lastSenderRole?: string | null;
    hasUnread?: boolean;
    needsReply?: boolean;
    followUpAt?: string | null;
    followUpNote?: string;
}

import AdminVoiceNotePlayer, { type VoiceNoteAudio } from "@/components/support/AdminVoiceNotePlayer";

interface ChatMessage {
    role: "user" | "assistant" | "system" | "admin";
    content: string;
    timestamp: string;
    senderName?: string;
    audio?: VoiceNoteAudio;
}

interface UserContext {
    user: {
        id: string;
        name: string;
        email: string;
        currency?: string;
        status?: string;
        balances?: { usd?: number; ngn?: number; credits?: number };
        isVerified?: boolean;
        twoFactorEnabled?: boolean;
        memberSince?: string;
    };
    transactions: Array<{
        id: string;
        type: string;
        amount: number;
        currency: string;
        status: string;
        description: string;
        date: string;
    }>;
    numbers: Array<{
        id: string;
        phone: string;
        service: string;
        status: string;
        otpCount: number;
        purchasedAt: string;
    }>;
    esims: Array<{
        id: string;
        plan: string;
        status: string;
        purchasedAt: string;
    }>;
}

// ─────────────────────────────────────────────────────────────
//  Markdown & Code Block Components
// ─────────────────────────────────────────────────────────────
const CodeBlock = ({ inline, className, children, ...props }: any) => {
    const [copied, setCopied] = useState(false);
    const match = /language-(\w+)/.exec(className || '');
    const codeString = String(children).replace(/\n$/, '');

    const handleCopy = () => {
        navigator.clipboard.writeText(codeString);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (!inline && (match || codeString.includes('\n'))) {
        return (
            <div className="my-2 rounded-xl overflow-hidden border border-white/10 bg-[#0f172a] shadow-xs text-xs">
                <div className="flex items-center justify-between px-3 py-1.5 bg-[#1e293b] border-b border-white/10 text-white/60">
                    <span className="font-mono text-white/80 uppercase text-[10px] tracking-wider font-semibold">
                        {match ? match[1] : 'code'}
                    </span>
                    <button
                        onClick={handleCopy}
                        className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                        title="Copy code"
                    >
                        {copied ? (
                            <>
                                <Check size={11} className="text-emerald-400" />
                                <span className="text-emerald-400 font-medium">Copied</span>
                            </>
                        ) : (
                            <>
                                <Copy size={11} />
                                <span>Copy</span>
                            </>
                        )}
                    </button>
                </div>
                <div className="p-3 overflow-x-auto text-[12.5px] font-mono text-white leading-relaxed">
                    <pre className="!bg-transparent !p-0 !m-0 font-mono">
                        <code>{codeString}</code>
                    </pre>
                </div>
            </div>
        );
    }

    return (
        <code className="px-1.5 py-0.5 mx-0.5 rounded bg-gray-100 text-indigo-700 font-mono text-[12.5px] border border-gray-200/80 font-medium" {...props}>
            {children}
        </code>
    );
};

const MarkdownRenderer = ({ content }: { content: string }) => {
    return (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
                code: CodeBlock,
                h1: ({ children }) => <h1 className="text-lg font-bold text-gray-900 mt-3 mb-1.5 pb-1 border-b border-gray-200">{children}</h1>,
                h2: ({ children }) => <h2 className="text-base font-bold text-gray-900 mt-2.5 mb-1 pb-0.5 border-b border-gray-100">{children}</h2>,
                h3: ({ children }) => <h3 className="text-sm font-semibold text-gray-900 mt-2 mb-1">{children}</h3>,
                p: ({ children }) => <p className="my-1.5 text-[14px] leading-relaxed text-gray-800 font-normal">{children}</p>,
                ul: ({ children }) => <ul className="list-disc pl-5 my-1.5 space-y-0.5 text-[14px] text-gray-800">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-5 my-1.5 space-y-0.5 text-[14px] text-gray-800">{children}</ol>,
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                blockquote: ({ children }) => (
                    <blockquote className="border-l-3 border-indigo-400 bg-indigo-50/40 pl-3 py-1 my-2 rounded-r text-gray-700 italic text-[13.5px]">
                        {children}
                    </blockquote>
                ),
                table: ({ children }) => (
                    <div className="overflow-x-auto my-2 rounded-lg border border-gray-200 shadow-2xs">
                        <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
                            {children}
                        </table>
                    </div>
                ),
                thead: ({ children }) => <thead className="bg-gray-50 text-gray-700 font-semibold">{children}</thead>,
                th: ({ children }) => <th className="px-3 py-1.5 border-b border-gray-200 font-semibold">{children}</th>,
                td: ({ children }) => <td className="px-3 py-1.5 border-b border-gray-100 text-gray-800">{children}</td>,
                hr: () => <hr className="my-2.5 border-gray-200" />,
                a: ({ href, children }) => (
                    <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:text-indigo-800 underline decoration-indigo-200 underline-offset-2 transition"
                    >
                        {children}
                    </a>
                ),
                strong: ({ children }) => <strong className="font-semibold text-gray-950">{children}</strong>,
                em: ({ children }) => <em className="italic text-gray-900">{children}</em>,
            }}
        >
            {content}
        </ReactMarkdown>
    );
};

// ─────────────────────────────────────────────────────────────
//  Main Support Page Component
// ─────────────────────────────────────────────────────────────
function SupportContent() {
    const searchParams = useSearchParams();
    const sessionParam = searchParams.get("session") || searchParams.get("id");
    const ticketParam = searchParams.get("ticket") || searchParams.get("search");

    const [sessions, setSessions] = useState<SupportSession[]>([]);
    const [activeSession, setActiveSession] = useState<SupportSession | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState("");
    const [isConnected, setIsConnected] = useState(false);
    const [isJoining, setIsJoining] = useState(false);
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get("search") || "");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalSessions, setTotalSessions] = useState(0);
    const [counts, setCounts] = useState({ open: 0, escalated: 0, admin_joined: 0, closed: 0, followUp: 0, unread: 0, totalAll: 0 });
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [supportBanner, setSupportBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Follow-up reminder popover state
    const [showFollowUpMenu, setShowFollowUpMenu] = useState(false);
    const [followUpNoteInput, setFollowUpNoteInput] = useState("");
    const [isDesktop, setIsDesktop] = useState(true);

    // AI Drafting state
    const [isDraftingAI, setIsDraftingAI] = useState(false);
    const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);

    // Right Side-Drawer for Customer Balance & Transactions
    const [showUserDrawer, setShowUserDrawer] = useState(false);
    const [copiedText, setCopiedText] = useState<string | null>(null);

    // Mobile view state
    const [mobileChatOpen, setMobileChatOpen] = useState(false);

    // User Context & Balances
    const [userCtx, setUserCtx] = useState<UserContext | null>(null);

    // Credit Balance Modal
    const [showCreditModal, setShowCreditModal] = useState(false);
    const [creditAmount, setCreditAmount] = useState("");
    const [creditCurrency, setCreditCurrency] = useState("USD");
    const [creditReason, setCreditReason] = useState("Support refund / compensation");
    const [isSubmittingCredit, setIsSubmittingCredit] = useState(false);

    // Layout customization: expandable / collapsible sidebar & resizable width
    const [sidebarWidth, setSidebarWidth] = useState(380);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isResizing, setIsResizing] = useState(false);

    const socketRef = useRef<Socket | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const soundEnabledRef = useRef(soundEnabled);
    const statusFilterRef = useRef(statusFilter);
    const pageRef = useRef(page);
    const debouncedSearchRef = useRef(debouncedSearch);
    const activeSessionIdRef = useRef<string | null>(null);

    useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
    useEffect(() => { statusFilterRef.current = statusFilter; }, [statusFilter]);
    useEffect(() => { pageRef.current = page; }, [page]);
    useEffect(() => { debouncedSearchRef.current = debouncedSearch; }, [debouncedSearch]);
    useEffect(() => { activeSessionIdRef.current = activeSession?.sessionId || null; }, [activeSession]);

    useEffect(() => {
        const updateViewport = () => setIsDesktop(window.innerWidth >= 768);
        updateViewport();
        window.addEventListener("resize", updateViewport);
        return () => window.removeEventListener("resize", updateViewport);
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Draggable resize handler for sidebar
    const startResizing = (e: React.MouseEvent) => {
        e.preventDefault();
        setIsResizing(true);
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isResizing) return;
            const maxW = Math.min(760, window.innerWidth * 0.7);
            const newWidth = Math.max(280, Math.min(e.clientX, maxW));
            setSidebarWidth(newWidth);
        };

        const handleMouseUp = () => {
            if (isResizing) setIsResizing(false);
        };

        if (isResizing) {
            window.addEventListener("mousemove", handleMouseMove);
            window.addEventListener("mouseup", handleMouseUp);
            document.body.style.userSelect = "none";
            document.body.style.cursor = "col-resize";
        }

        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
            document.body.style.userSelect = "";
            document.body.style.cursor = "";
        };
    }, [isResizing]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    // Sound chime for new escalations
    const playChime = () => {
        if (!soundEnabledRef.current) return;
        try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.type = "sine";
            osc.frequency.setValueAtTime(587.33, ctx.currentTime);
            osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        } catch {}
    };

    const copyToClipboard = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedText(id);
        setTimeout(() => setCopiedText(null), 2000);
    };

    const mapRawSession = (s: any): SupportSession => ({
        sessionId: s.sessionId,
        ticketId: s.ticketId || `TKT-${s.sessionId?.substring(0, 5).toUpperCase()}`,
        subject: s.subject || "Support Ticket",
        user: {
            id: s.user?.id || s.user?._id,
            name: s.user?.name || "Anonymous User",
            email: s.user?.email || "",
            status: s.user?.status || "active",
            currency: s.user?.currency || "NGN"
        },
        status: s.status,
        reason: s.escalationReason || s.reason || "",
        lastActivity: s.lastActivity || new Date().toISOString(),
        messageCount: s.messageCount || 0,
        lastMessage: s.lastMessage || "",
        lastSenderRole: s.lastSenderRole || null,
        hasUnread: Boolean(s.hasUnread),
        needsReply: Boolean(s.needsReply),
        followUpAt: s.followUpAt || null,
        followUpNote: s.followUpNote || ""
    });

    // Socket Connection (never tears down on sound toggle or filter change)
    useEffect(() => {
        const token = localStorage.getItem("adminToken");
        if (!token) return;

        const backendUrl = getApiUrl();
        const socket = socketIO(`${backendUrl}/support`, {
            auth: { token },
            transports: ["websocket", "polling"],
        });
        socketRef.current = socket;

        socket.on("connect", () => {
            setIsConnected(true);
            socket.emit("support:get_sessions", {
                status: statusFilterRef.current,
                page: pageRef.current,
                limit: 20,
                search: debouncedSearchRef.current
            });
            if (activeSessionIdRef.current) {
                socket.emit("support:admin_join", { sessionId: activeSessionIdRef.current });
            }
        });

        socket.on("connect_error", () => setIsConnected(false));
        socket.on("disconnect", () => setIsConnected(false));

        socket.on("support:sessions_list", ({ sessions: list, total, page: curPage, totalPages: pages, counts: nextCounts }: any) => {
            setSessions((list || []).map(mapRawSession));
            if (typeof total === "number") setTotalSessions(total);
            if (typeof curPage === "number") setPage(curPage);
            if (typeof pages === "number") setTotalPages(pages || 1);
            if (nextCounts) setCounts(nextCounts);
        });

        socket.on("support:counts", (nextCounts: any) => {
            if (nextCounts) setCounts(nextCounts);
        });

        socket.on("support:inbox_update", ({ session: raw, counts: nextCounts, event }: any) => {
            if (nextCounts) setCounts(prev => ({ ...prev, ...nextCounts }));
            if (!raw?.sessionId) return;
            const mapped = mapRawSession(raw);
            if (mapped.status === "open") {
                setSessions(prev => prev.filter(s => s.sessionId !== mapped.sessionId));
                return;
            }
            const isCurrentlyOpen = activeSessionIdRef.current === mapped.sessionId;
            if (event === "user_message" && !isCurrentlyOpen) {
                playChime();
            }
            if (isCurrentlyOpen) {
                mapped.hasUnread = false;
                setActiveSession(prev => prev && prev.sessionId === mapped.sessionId ? { ...prev, ...mapped } : prev);
            }
            setSessions(prev => {
                const exists = prev.some(s => s.sessionId === mapped.sessionId);
                const matchesFilter =
                    statusFilterRef.current === "all" ||
                    (statusFilterRef.current === "escalated" && (mapped.status === "escalated" || mapped.status === "admin_joined")) ||
                    (statusFilterRef.current === "followup" && Boolean(mapped.followUpAt)) ||
                    (statusFilterRef.current === "unread" && Boolean(mapped.hasUnread)) ||
                    mapped.status === statusFilterRef.current;

                if (!exists) {
                    if (!matchesFilter || pageRef.current !== 1 || debouncedSearchRef.current) return prev;
                    return [mapped, ...prev].slice(0, 20);
                }
                if (!matchesFilter && statusFilterRef.current !== "all") {
                    return prev.filter(s => s.sessionId !== mapped.sessionId);
                }
                const updatedList = prev.map(s => (s.sessionId === mapped.sessionId ? mapped : s));
                return updatedList.sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime());
            });
        });

        socket.on("support:followup_saved", ({ sessionId, followUpAt, followUpNote }: any) => {
            setSessions(prev => prev.map(s => s.sessionId === sessionId ? { ...s, followUpAt, followUpNote } : s));
            setActiveSession(prev => prev && prev.sessionId === sessionId ? { ...prev, followUpAt, followUpNote } : prev);
        });

        socket.on("support:new_escalation", (data: any) => {
            playChime();
            setSessions(prev => {
                const existing = prev.find(s => s.sessionId === data.sessionId);
                if (existing) {
                    return prev.map(s => s.sessionId === data.sessionId ? { ...s, status: "escalated", reason: data.reason } : s);
                }
                return [{
                    sessionId: data.sessionId,
                    ticketId: data.ticketId || `TKT-${data.sessionId?.substring(0, 5).toUpperCase()}`,
                    subject: data.subject || "Support Request",
                    user: { id: data.userId, name: data.userName, email: data.userEmail, status: "active" },
                    status: "escalated",
                    reason: data.reason,
                    lastActivity: data.timestamp || new Date().toISOString(),
                    messageCount: 1,
                    lastMessage: data.reason
                }, ...prev];
            });
        });

        socket.on("support:session_history", ({ messages: history }: any) => {
            setMessages((history || []).map((m: any) => {
                let role: ChatMessage["role"] = m.role;
                let rawContent = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
                let content = rawContent;
                let senderName = m.senderName;

                // Check for [Agent Name]: message prefix in DB
                const agentMatch = typeof rawContent === "string" && rawContent.match(/^\[Agent\s+([^\]]+)\]:\s*([\s\S]*)$/);
                if (agentMatch) {
                    role = "admin";
                    senderName = `${agentMatch[1]} (Support Agent)`;
                    content = agentMatch[2];
                } else if (m.role === "admin" || m.from === "admin") {
                    role = "admin";
                    senderName = m.senderName || "Admin";
                } else if (m.role === "user" || m.from === "user") {
                    role = "user";
                    senderName = "Customer";
                } else if (m.role === "system" || m.from === "system") {
                    role = "system";
                } else {
                    role = "assistant";
                    senderName = "Vera (AI Support)";
                }

                return {
                    role,
                    content,
                    timestamp: m.timestamp || m.createdAt || new Date().toISOString(),
                    senderName,
                    ...(m.audio?.url ? { audio: m.audio } : {})
                };
            }));
            setIsJoining(false);
        });

        socket.on("support:admin_joined", ({ sessionId, message }: any) => {
            setSessions(prev => prev.map(s => s.sessionId === sessionId ? { ...s, status: "admin_joined" } : s));
            setMessages(prev => [...prev, { role: "system", content: message, timestamp: new Date().toISOString() }]);
        });

        socket.on("support:message_relay", ({ from, userName, adminName, message, audio, timestamp }: any) => {
            if (from === "system") {
                setMessages(prev => [...prev, { role: "system", content: message, timestamp: timestamp || new Date().toISOString() }]);
                return;
            }
            const isAdmin = from === "admin";
            const role: ChatMessage["role"] = isAdmin ? "admin" : "user";
            setMessages(prev => [...prev, {
                role,
                content: message,
                timestamp: timestamp || new Date().toISOString(),
                senderName: isAdmin ? (adminName ? `${adminName} (Support Agent)` : "Admin") : (userName || "Customer"),
                ...(audio?.url ? { audio } : {})
            }]);
        });

        socket.on("support:closed", () => {
            setMessages(prev => [...prev, { role: "system", content: "🔒 Ticket has been closed.", timestamp: new Date().toISOString() }]);
            setActiveSession(prev => prev ? { ...prev, status: "closed" } : null);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    useEffect(() => {
        if (socketRef.current?.connected) {
            socketRef.current.emit("support:get_sessions", {
                status: statusFilter,
                page,
                limit: 20,
                search: debouncedSearch
            });
        }
    }, [statusFilter, page, debouncedSearch]);

    // Join Session
    const handleJoinSession = async (session: SupportSession) => {
        if (!socketRef.current?.connected) return;
        setActiveSession({ ...session, hasUnread: false });
        setSessions(prev => prev.map(s => s.sessionId === session.sessionId ? { ...s, hasUnread: false } : s));
        setFollowUpNoteInput(session.followUpNote || "");
        setShowFollowUpMenu(false);
        setMessages([]);
        setUserCtx(null);
        setAiSuggestions([]);
        setIsJoining(true);
        setMobileChatOpen(true);

        socketRef.current.emit("support:admin_join", { sessionId: session.sessionId });

        if (session.user?.id) {
            try {
                const res = await api.get(`/api/support/user-context/${session.user.id}`);
                if (res.success) {
                    setUserCtx(res);
                    if (res.user?.currency) setCreditCurrency(res.user.currency.toUpperCase());
                }
            } catch {}
        }
    };

    // Auto-join session when URL sessionParam or ticketParam is present
    useEffect(() => {
        if (!sessionParam && !ticketParam) return;
        if (sessions.length > 0) {
            const target = sessions.find(s => 
                (sessionParam && (s.sessionId === sessionParam || s.sessionId?.toLowerCase() === sessionParam.toLowerCase())) ||
                (ticketParam && (s.ticketId === ticketParam || s.ticketId?.toLowerCase() === ticketParam.toLowerCase() || s.subject?.toLowerCase().includes(ticketParam.toLowerCase())))
            );
            if (target && (!activeSession || activeSession.sessionId !== target.sessionId)) {
                handleJoinSession(target);
            }
        }
    }, [sessions, sessionParam, ticketParam, isConnected]);

    // Send Message
    const handleSendMessage = () => {
        const msg = inputValue.trim();
        if (!msg || !socketRef.current?.connected || !activeSession) return;

        socketRef.current.emit("support:admin_message", { message: msg });
        setInputValue("");
        setAiSuggestions([]);
        if (textareaRef.current) textareaRef.current.style.height = "auto";
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInputValue(e.target.value);
        e.target.style.height = "auto";
        e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
    };

    // Hand Back to AI
    const handleHandToAI = () => {
        if (!activeSession || !socketRef.current?.connected) return;
        socketRef.current.emit("support:hand_to_ai", { sessionId: activeSession.sessionId });
        setActiveSession(prev => prev ? { ...prev, status: "open" } : null);
        setSessions(prev => prev.map(s => s.sessionId === activeSession.sessionId ? { ...s, status: "open" } : s));
    };

    // Close Ticket
    const handleCloseTicket = () => {
        if (!activeSession || !socketRef.current?.connected) return;
        socketRef.current.emit("support:close");
        setActiveSession(prev => prev ? { ...prev, status: "closed" } : null);
        setSessions(prev => prev.map(s => s.sessionId === activeSession.sessionId ? { ...s, status: "closed" } : s));
    };

    // Draft or Enhance AI Reply (enhances existing typed input if present, otherwise generates fresh response)
    const handleDraftAIReply = async () => {
        if (!activeSession || isDraftingAI) return;
        const typedDraft = inputValue.trim();
        setIsDraftingAI(true);
        try {
            const res = await api.post("/api/support/analyze", {
                messages,
                userContext: userCtx || {},
                draftText: typedDraft
            });
            const cleanText = (val: string) =>
                String(val || "")
                    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
                    .replace(/\s*--+\s*/g, ", ")
                    .trim();

            if (res.success && Array.isArray(res.suggestions) && res.suggestions.length > 0) {
                const cleaned = res.suggestions.map(cleanText).filter(Boolean);
                if (cleaned.length > 0) {
                    setInputValue(cleaned[0]);
                    setAiSuggestions(cleaned.slice(1));
                }
            } else if (!typedDraft && res.analysis?.summary) {
                setInputValue(cleanText(`Hello ${activeSession.user.name}, I am reviewing your issue regarding "${res.analysis.summary}". Let me assist you with this right away.`));
            } else if (!typedDraft) {
                setInputValue(`Hello ${activeSession.user.name}, thank you for waiting. I am looking into your account now.`);
            }
        } catch {
            if (!typedDraft) {
                setInputValue(`Hello ${activeSession.user.name}, thank you for reaching out. How can I assist you with this today?`);
            }
        } finally {
            setIsDraftingAI(false);
            if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.style.height = "auto";
                textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + "px";
            }
        }
    };

    // Credit User Balance
    const handleCreditUser = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!userCtx?.user?.id || !creditAmount) return;

        setIsSubmittingCredit(true);
        try {
            await api.put(`/api/admin/users/${userCtx.user.id}/balance`, {
                amount: parseFloat(creditAmount),
                type: "credit",
                currency: creditCurrency,
                reason: creditReason
            });

            socketRef.current?.emit("support:admin_message", {
                message: `✅ Your wallet balance has been credited with ${creditCurrency === "NGN" ? "₦" : "$"}${parseFloat(creditAmount).toFixed(2)} (${creditReason}).`
            });

            setShowCreditModal(false);
            setCreditAmount("");

            const res = await api.get(`/api/support/user-context/${userCtx.user.id}`);
            if (res.success) setUserCtx(res);
        } catch (err: any) {
            setSupportBanner({ type: "error", text: err?.message || "Failed to adjust balance" });
        } finally {
            setIsSubmittingCredit(false);
        }
    };

    const handleSetFollowUp = (hoursFromNow: number | null, noteOverride?: string) => {
        if (!activeSession || !socketRef.current?.connected) return;
        let followUpAt: string | null = null;
        if (hoursFromNow !== null) {
            if (hoursFromNow === 24) {
                const d = new Date();
                d.setDate(d.getDate() + 1);
                d.setHours(9, 0, 0, 0);
                followUpAt = d.toISOString();
            } else {
                followUpAt = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
            }
        }
        const note = followUpAt ? (noteOverride !== undefined ? noteOverride : followUpNoteInput).trim() : "";
        socketRef.current.emit("support:set_followup", {
            sessionId: activeSession.sessionId,
            followUpAt,
            followUpNote: note
        });
        setShowFollowUpMenu(false);
        setSupportBanner({
            type: "success",
            text: followUpAt ? "Follow-up reminder saved." : "Follow-up reminder cleared."
        });
        setTimeout(() => setSupportBanner(null), 2500);
    };

    const filteredSessions = sessions;
    const escalatedCount = counts.escalated || sessions.filter(s => s.status === "escalated").length;

    return (
        <div className="flex h-full w-full relative bg-gray-50 overflow-hidden">
            {/* ══════════════════════════════════════════════════════════════
                LEFT PANEL: Tickets List (Inbox)
               ══════════════════════════════════════════════════════════════ */}
            <div
                style={isDesktop ? (!isSidebarCollapsed ? { width: `${sidebarWidth}px` } : { width: 0 }) : undefined}
                className={cn(
                    "flex flex-col border-r border-gray-200 bg-white shrink-0 z-10 overflow-hidden w-full md:w-auto",
                    !isResizing && "transition-[width] duration-200 ease-out",
                    mobileChatOpen ? "hidden md:flex" : "flex",
                    isSidebarCollapsed && isDesktop && "md:hidden w-0 border-r-0"
                )}
            >
                {/* Inbox Header (Responsive clearance for floating menu & search buttons) */}
                <div className="p-3 sm:p-3.5 border-b border-gray-100 flex items-center justify-between gap-2 pl-12 md:pl-3.5">
                    <div className="flex items-center gap-2">
                        <h2 className="font-bold text-sm text-gray-900">Support Inbox</h2>
                        {escalatedCount > 0 && (
                            <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse border border-amber-200">
                                {escalatedCount} escalated
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-1">
                        {/* Expand / Compact list width toggle */}
                        <button
                            onClick={() => {
                                if (sidebarWidth >= 480) {
                                    setSidebarWidth(360);
                                } else {
                                    setSidebarWidth(540);
                                }
                            }}
                            className={cn(
                                "p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer hidden md:inline-flex items-center",
                                sidebarWidth >= 480 && "text-indigo-600 bg-indigo-50 hover:bg-indigo-100"
                            )}
                            title={sidebarWidth >= 480 ? "Compact ticket list (360px)" : "Expand ticket list width (540px)"}
                        >
                            <Columns size={14} />
                        </button>
                        <button
                            onClick={() => setSoundEnabled(!soundEnabled)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                            title={soundEnabled ? "Mute chimes" : "Enable chimes"}
                        >
                            {soundEnabled ? <Bell size={14} className="text-indigo-600" /> : <BellOff size={14} />}
                        </button>
                        <button
                            onClick={() => socketRef.current?.emit("support:get_sessions", { status: statusFilter, page, limit: 20, search: debouncedSearch })}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                            title="Refresh tickets"
                        >
                            <RefreshCw size={14} className={cn(!isConnected && "animate-spin text-amber-500")} />
                        </button>
                        {/* Collapse Sidebar / Expand Chat */}
                        <button
                            onClick={() => setIsSidebarCollapsed(true)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer hidden md:inline-flex items-center"
                            title="Collapse sidebar & expand chat"
                        >
                            <PanelLeftClose size={14} />
                        </button>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="p-2.5 pb-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition">
                        <Search size={14} className="text-gray-400 shrink-0" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search user, email, ticket..."
                            className="bg-transparent border-none outline-none text-xs text-gray-800 w-full placeholder:text-gray-400"
                        />
                        {searchQuery && (
                            <button onClick={() => setSearchQuery("")} className="text-gray-400 hover:text-gray-600">
                                <X size={12} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Filter Tabs */}
                <div className="px-2.5 pb-2 flex gap-1 overflow-x-auto no-scrollbar border-b border-gray-100">
                    {[
                        { id: "all", label: "All", count: counts.totalAll },
                        { id: "unread", label: "Unread", count: counts.unread || 0 },
                        { id: "followup", label: "Follow-Ups", count: counts.followUp || 0 },
                        { id: "escalated", label: "Escalated", count: counts.escalated },
                        { id: "admin_joined", label: "Live", count: counts.admin_joined },
                        { id: "closed", label: "Closed", count: counts.closed },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => { setStatusFilter(tab.id); setPage(1); }}
                            className={cn(
                                "px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer inline-flex items-center gap-1",
                                statusFilter === tab.id
                                    ? "bg-indigo-600 text-white shadow-2xs"
                                    : "text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                            )}
                        >
                            <span>{tab.label}</span>
                            {tab.count > 0 && (
                                <span className={cn(
                                    "px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                                    statusFilter === tab.id ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                                )}>
                                    {tab.count}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                {/* Tickets List */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                    {!isConnected && sessions.length === 0 && (
                        <div className="p-10 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                            <Loader2 size={16} className="animate-spin text-indigo-600" />
                            Connecting to support service...
                        </div>
                    )}

                    {isConnected && filteredSessions.length === 0 && (
                        <div className="p-10 text-center text-gray-400 flex flex-col items-center gap-2">
                            <CheckCircle2 size={24} className="text-emerald-500/60" />
                            <p className="text-xs font-medium text-gray-600">No tickets found</p>
                        </div>
                    )}

                    {filteredSessions.map(session => {
                        const isSelected = activeSession?.sessionId === session.sessionId;
                        const isEscalated = session.status === "escalated";
                        const isLive = session.status === "admin_joined";
                        const isClosed = session.status === "closed";
                        const hasUnread = Boolean(session.hasUnread && !isSelected);
                        const followUpDate = session.followUpAt ? new Date(session.followUpAt) : null;
                        const isFollowUpOverdue = Boolean(followUpDate && followUpDate.getTime() <= Date.now());

                        return (
                            <div
                                key={session.sessionId}
                                onClick={() => handleJoinSession(session)}
                                className={cn(
                                    "p-3 rounded-xl border transition cursor-pointer text-left relative",
                                    isSelected
                                        ? "border-indigo-500 bg-indigo-50/50 shadow-xs"
                                        : hasUnread
                                            ? "border-blue-400 bg-blue-50/40 hover:bg-blue-50/70"
                                            : "border-gray-200/80 bg-white hover:border-gray-300 hover:bg-gray-50/80",
                                    isEscalated && !isSelected && !hasUnread && "border-amber-300 bg-amber-50/30"
                                )}
                            >
                                <div className="flex items-start justify-between gap-1.5">
                                    <div className="min-w-0 flex items-center gap-1.5">
                                        {hasUnread && (
                                            <span
                                                className="w-2 h-2 rounded-full bg-blue-600 shrink-0 animate-pulse"
                                                title="New unread message from user"
                                            />
                                        )}
                                        <div className="min-w-0">
                                            <p className={cn("text-xs text-gray-900 truncate", hasUnread ? "font-bold" : "font-semibold")}>
                                                {session.user.name}
                                            </p>
                                            <p className="text-[11px] text-gray-500 truncate">{session.user.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {hasUnread && (
                                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600 text-white tracking-wide">
                                                NEW
                                            </span>
                                        )}
                                        <span className={cn(
                                            "text-[9.5px] font-bold px-1.5 py-0.5 rounded-full shrink-0 tracking-wide",
                                            isEscalated ? "bg-amber-100 text-amber-800 animate-pulse border border-amber-200" :
                                            isLive ? "bg-emerald-100 text-emerald-800 border border-emerald-200" :
                                            isClosed ? "bg-gray-100 text-gray-500" :
                                            "bg-blue-100 text-blue-700"
                                        )}>
                                            {isEscalated ? "ESCALATED" : isLive ? "LIVE AGENT" : isClosed ? "CLOSED" : "AI"}
                                        </span>
                                    </div>
                                </div>

                                {followUpDate && !isClosed && (
                                    <div className={cn(
                                        "mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border max-w-full",
                                        isFollowUpOverdue
                                            ? "bg-rose-50 text-rose-700 border-rose-200"
                                            : "bg-purple-50 text-purple-700 border-purple-200"
                                    )}>
                                        <AlarmClock size={11} className="shrink-0" />
                                        <span className="truncate">
                                            {isFollowUpOverdue ? "OVERDUE" : `Follow up ${followUpDate.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                                            {session.followUpNote ? ` · ${session.followUpNote}` : ""}
                                        </span>
                                    </div>
                                )}

                                {session.lastMessage && (
                                    <p className={cn(
                                        "mt-1.5 text-[11.5px] line-clamp-2 leading-snug",
                                        hasUnread ? "text-gray-900 font-medium" : "text-gray-600"
                                    )}>
                                        {session.lastSenderRole === "admin" ? "You: " : ""}
                                        {session.lastMessage}
                                    </p>
                                )}

                                {session.reason && !session.lastMessage && (
                                    <p className="mt-1 text-[11px] font-medium text-amber-900 bg-amber-50/80 rounded px-1.5 py-0.5 line-clamp-1 border border-amber-200/70">
                                        {session.reason}
                                    </p>
                                )}

                                <div className="mt-2 flex items-center justify-between text-[10px] text-gray-400">
                                    <span className="font-mono">{session.ticketId}</span>
                                    <span>{new Date(session.lastActivity).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Inbox Pagination Footer */}
                <div className="px-3 py-2 border-t border-gray-100 bg-gray-50/70 flex items-center justify-between text-[11px] text-gray-600 shrink-0">
                    <span>
                        Page {page}/{totalPages} ({totalSessions})
                    </span>
                    <div className="flex items-center gap-1">
                        <button
                            disabled={page <= 1}
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-white border border-gray-200 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                        >
                            <ChevronLeft size={12} /> Prev
                        </button>
                        <button
                            disabled={page >= totalPages}
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-white border border-gray-200 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                        >
                            Next <ChevronRight size={12} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Draggable Divider (Desktop) */}
            {!isSidebarCollapsed && (
                <div
                    onMouseDown={startResizing}
                    onDoubleClick={() => {
                        if (sidebarWidth >= 480) {
                            setSidebarWidth(360);
                        } else {
                            setSidebarWidth(540);
                        }
                    }}
                    className={cn(
                        "hidden md:flex items-center justify-center w-1 hover:w-1.5 bg-gray-200 hover:bg-indigo-500 transition-all cursor-col-resize select-none shrink-0 group relative z-20",
                        isResizing && "w-1.5 bg-indigo-600"
                    )}
                    title="Drag to resize ticket list • Double-click to toggle wide/compact"
                />
            )}

            {/* ══════════════════════════════════════════════════════════════
                RIGHT PANEL: Conversation Canvas (The Wall)
               ══════════════════════════════════════════════════════════════ */}
            <div className={cn(
                "flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-gray-50",
                mobileChatOpen ? "flex" : "hidden md:flex"
            )}>
                {!activeSession ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center my-auto">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 ring-4 ring-indigo-500/15 mb-3">
                            <MessageSquare size={26} />
                        </div>
                        <h3 className="text-base font-semibold text-gray-900">Select a Ticket</h3>
                        <p className="text-xs text-gray-500 max-w-sm mt-1">
                            Choose an active or escalated conversation from the left to review messages, assist customers, or credit wallet balances.
                        </p>
                        {isSidebarCollapsed && (
                            <button
                                onClick={() => setIsSidebarCollapsed(false)}
                                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer shadow-sm"
                            >
                                <PanelLeftOpen size={15} />
                                <span>Show Tickets ({sessions.length})</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Chat Header Bar */}
                        <div className="px-4 py-3 border-b border-gray-200 bg-white flex items-center justify-between shrink-0 z-10 shadow-2xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                    onClick={() => setMobileChatOpen(false)}
                                    className="md:hidden p-1 rounded-lg text-gray-500 hover:bg-gray-100 flex items-center gap-1 text-xs font-semibold"
                                    title="Back to tickets list"
                                >
                                    <ArrowLeft size={16} />
                                </button>

                                {/* Desktop Toggle Sidebar Button */}
                                <button
                                    onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                                    className="hidden md:inline-flex items-center justify-center p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition cursor-pointer"
                                    title={isSidebarCollapsed ? "Show ticket list" : "Collapse ticket list & expand chat"}
                                >
                                    {isSidebarCollapsed ? <PanelLeftOpen size={16} className="text-indigo-600" /> : <PanelLeftClose size={16} />}
                                </button>

                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center uppercase shrink-0 shadow-xs">
                                    {activeSession.user.name?.[0] || "U"}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="font-semibold text-xs sm:text-sm text-gray-900 truncate">{activeSession.user.name}</p>
                                        <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded shrink-0">
                                            {activeSession.ticketId}
                                        </span>
                                        {userCtx?.user?.balances && (
                                            <span className="hidden sm:inline text-[11px] text-emerald-600 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded shrink-0">
                                                ${userCtx.user.balances.usd?.toFixed(2) || "0.00"} • ₦{userCtx.user.balances.ngn?.toLocaleString() || "0"}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-gray-500 truncate">
                                        {activeSession.user.email}
                                    </p>
                                </div>
                            </div>

                            {/* Header Actions */}
                            <div className="flex items-center gap-1.5 shrink-0">
                                {/* Expand / Split View Chat Toggle */}
                                <button
                                    onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                                    className={cn(
                                        "hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer shadow-2xs",
                                        isSidebarCollapsed
                                            ? "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                                            : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                                    )}
                                    title={isSidebarCollapsed ? "Restore split view with tickets" : "Expand chat canvas to 100% full width"}
                                >
                                    {isSidebarCollapsed ? (
                                        <>
                                            <Minimize2 size={13} />
                                            <span className="hidden xl:inline">Split View</span>
                                        </>
                                    ) : (
                                        <>
                                            <Maximize2 size={13} />
                                            <span className="hidden xl:inline">Expand Chat</span>
                                        </>
                                    )}
                                </button>
                                {/* Follow-Up Reminder Button + Popover */}
                                {activeSession.status !== "closed" && (
                                    <div className="relative">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFollowUpNoteInput(activeSession.followUpNote || "");
                                                setShowFollowUpMenu((v) => !v);
                                            }}
                                            className={cn(
                                                "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer shadow-2xs",
                                                activeSession.followUpAt
                                                    ? "bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100"
                                                    : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                                            )}
                                            title="Set a follow-up reminder so you don't forget to get back to this user"
                                        >
                                            <Clock size={13} />
                                            <span className="hidden sm:inline">{activeSession.followUpAt ? "Follow-Up Set" : "Follow Up"}</span>
                                        </button>
                                        {showFollowUpMenu && (
                                            <div className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white border border-gray-200 shadow-lg p-3 z-50 space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-gray-900">Remind me to follow up</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowFollowUpMenu(false)}
                                                        className="text-gray-400 hover:text-gray-700"
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                </div>
                                                <input
                                                    type="text"
                                                    value={followUpNoteInput}
                                                    onChange={(e) => setFollowUpNoteInput(e.target.value)}
                                                    placeholder="Note (e.g. Check bank transfer)"
                                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 focus:border-indigo-400 outline-none"
                                                />
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetFollowUp(1)}
                                                        className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
                                                    >
                                                        In 1 hour
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetFollowUp(3)}
                                                        className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
                                                    >
                                                        In 3 hours
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetFollowUp(24)}
                                                        className="col-span-2 px-2 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold cursor-pointer"
                                                    >
                                                        Tomorrow at 9:00 AM
                                                    </button>
                                                </div>
                                                {activeSession.followUpAt && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetFollowUp(null)}
                                                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 hover:bg-rose-50 hover:text-rose-600 text-xs font-medium text-gray-600 cursor-pointer"
                                                    >
                                                        Clear reminder
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <button
                                    onClick={() => setShowUserDrawer(true)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-medium transition cursor-pointer shadow-2xs"
                                    title="Customer context & orders"
                                >
                                    <User size={13} className="text-indigo-600" />
                                    <span className="hidden sm:inline">Details</span>
                                </button>

                                <button
                                    onClick={() => setShowCreditModal(true)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-medium transition cursor-pointer shadow-2xs"
                                    title="Credit user wallet"
                                >
                                    <DollarSign size={13} />
                                    <span className="hidden sm:inline">Credit</span>
                                </button>

                                {activeSession.status === "admin_joined" && (
                                    <button
                                        onClick={handleHandToAI}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-medium transition cursor-pointer shadow-2xs"
                                        title="Hand conversation back to AI"
                                    >
                                        <Bot size={13} />
                                        <span className="hidden sm:inline">Hand to AI</span>
                                    </button>
                                )}

                                {activeSession.status !== "closed" && (
                                    <button
                                        onClick={handleCloseTicket}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 hover:bg-rose-50 text-gray-600 hover:text-rose-600 border border-gray-200 hover:border-rose-200 text-xs font-medium transition cursor-pointer shadow-2xs"
                                        title="Close ticket"
                                    >
                                        <X size={13} />
                                        <span className="hidden sm:inline">Close</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Messages Canvas (The Wall) */}
                        <div className="flex-1 overflow-y-auto px-4 sm:px-6">
                            <div className={cn("mx-auto w-full py-6 flex flex-col gap-4 transition-all duration-200", isSidebarCollapsed ? "max-w-4xl" : "max-w-3xl")}>
                                {isJoining && (
                                    <div className="p-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
                                        <Loader2 size={16} className="animate-spin text-indigo-600" />
                                        <span>Loading conversation history...</span>
                                    </div>
                                )}

                                {messages.map((msg, i) => {
                                    if (msg.role === "system") {
                                        return (
                                            <div key={i} className="flex justify-center my-1.5">
                                                <span className="text-[11px] text-gray-500 bg-gray-100 rounded-full px-3 py-0.5 border border-gray-200 font-medium">
                                                    {msg.content}
                                                </span>
                                            </div>
                                        );
                                    }

                                    const isAdmin = msg.role === "admin" || (msg.role === "assistant" && (msg.senderName === "Admin" || msg.senderName?.includes("Support Agent") || msg.senderName?.includes("Agent")));
                                    const isVeraAI = msg.role === "assistant" && !isAdmin;

                                    // Admin (You): Container bubble on the right
                                    if (isAdmin) {
                                        return (
                                            <div key={i} className="flex justify-end items-end gap-2.5 my-1 pl-10">
                                                <div className="max-w-[82%] sm:max-w-[72%] bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-4 py-2.5 rounded-2xl rounded-br-xs shadow-xs text-[14px] leading-relaxed break-words">
                                                    <div className="whitespace-pre-wrap">{msg.content}</div>
                                                    <div className="text-[10px] text-white/80 mt-1 text-right font-medium">
                                                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                    </div>
                                                </div>
                                                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs" title="You (Admin)">
                                                    <ShieldAlert size={14} className="text-indigo-600" />
                                                </div>
                                            </div>
                                        );
                                    }

                                    // Customer or Vera AI: Separate distinct bubbles
                                    return (
                                        <div key={i} className="flex justify-start items-start gap-2.5 pr-10 my-1">
                                            <div className={cn(
                                                "w-7 h-7 rounded-xl text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs",
                                                isVeraAI
                                                    ? "bg-gradient-to-br from-purple-500 to-indigo-600"
                                                    : "bg-gray-200 text-gray-700"
                                            )}>
                                                {isVeraAI ? <Bot size={15} /> : <User size={14} className="text-gray-700" />}
                                            </div>
                                            <div className={cn(
                                                "max-w-[82%] sm:max-w-[75%] rounded-2xl rounded-tl-sm px-4 py-2.5 border shadow-2xs",
                                                isVeraAI
                                                    ? "bg-indigo-50/90 border-indigo-200/70"
                                                    : "bg-white border-gray-200"
                                            )}>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className={cn(
                                                        "font-semibold text-[12px]",
                                                        isVeraAI ? "text-indigo-900" : "text-gray-900"
                                                    )}>
                                                        {isVeraAI ? "Vera (AI Support)" : (msg.senderName || activeSession.user.name)}
                                                    </span>
                                                    <span className={cn(
                                                        "px-1.5 py-0.2 rounded text-[9.5px] font-bold uppercase",
                                                        isVeraAI ? "bg-indigo-100 text-indigo-700" : "bg-gray-100 text-gray-600"
                                                    )}>
                                                        {isVeraAI ? "AI" : "Customer"}
                                                    </span>
                                                    <span className="text-[10px] text-gray-400 font-normal ml-auto">
                                                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                    </span>
                                                </div>
                                                <div className="text-[14px] text-gray-800 leading-relaxed font-normal">
                                                    {msg.audio?.url ? (
                                                        <AdminVoiceNotePlayer audio={msg.audio} />
                                                    ) : (
                                                        <MarkdownRenderer content={msg.content} />
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                <div ref={messagesEndRef} />
                            </div>
                        </div>

                        {supportBanner && (
                            <div className={cn(
                                "mx-4 mt-2 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between",
                                supportBanner.type === "error" ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            )}>
                                <span>{supportBanner.text}</span>
                                <button onClick={() => setSupportBanner(null)} className="font-bold opacity-70">×</button>
                            </div>
                        )}

                        {/* AI Alternative Draft Chips */}
                        {aiSuggestions.length > 0 && (
                            <div className="px-4 py-2 bg-purple-50/60 border-t border-purple-100 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
                                <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wide flex items-center gap-1 shrink-0">
                                    <Sparkles size={11} /> AI Suggestions:
                                </span>
                                {aiSuggestions.map((suggestion, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => { setInputValue(suggestion); textareaRef.current?.focus(); }}
                                        className="text-xs bg-white hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg px-2.5 py-1 whitespace-nowrap truncate max-w-xs transition cursor-pointer shadow-2xs"
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Input Area (Docked at Bottom) */}
                        <div className="p-3 sm:p-4 bg-white border-t border-gray-200 shrink-0 z-10 shadow-2xs">
                            <div className={cn("mx-auto w-full flex flex-col gap-2 transition-all duration-200", isSidebarCollapsed ? "max-w-4xl" : "max-w-3xl")}>
                                <div className="flex items-end gap-2 bg-gray-50/90 border border-gray-200 rounded-2xl p-2 pl-3 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition shadow-2xs">
                                    <button
                                        type="button"
                                        onClick={handleDraftAIReply}
                                        disabled={isDraftingAI}
                                        className="shrink-0 h-8 px-2.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 mb-0.5 shadow-2xs"
                                        title={inputValue.trim() ? "Enhance your typed reply cleanly with site rules" : "Generate contextual admin response"}
                                    >
                                        <Sparkles size={13} className={cn("text-purple-600", isDraftingAI && "animate-spin")} />
                                        <span className="hidden sm:inline">
                                            {isDraftingAI
                                                ? (inputValue.trim() ? "Enhancing..." : "Generating...")
                                                : (inputValue.trim() ? "Enhance Draft" : "Generate Response")}
                                        </span>
                                    </button>
                                    <textarea
                                        ref={textareaRef}
                                        placeholder="Type your response to customer..."
                                        value={inputValue}
                                        onChange={handleInput}
                                        onKeyDown={handleKeyDown}
                                        rows={1}
                                        className="flex-1 bg-transparent border-none outline-none resize-none text-[14px] text-gray-900 leading-relaxed py-1.5 min-h-[34px] max-h-[140px] placeholder:text-gray-400 font-normal"
                                    />
                                    <button
                                        onClick={handleSendMessage}
                                        disabled={!inputValue.trim()}
                                        className={cn(
                                            "shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition mb-0.5",
                                            inputValue.trim()
                                                ? "bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shadow-xs"
                                                : "bg-gray-200 text-gray-400 cursor-not-allowed"
                                        )}
                                        title="Send response"
                                    >
                                        <Send size={15} className="translate-x-[1px]" />
                                    </button>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-gray-400 px-1">
                                    <span>Press Enter to send, Shift + Enter for new line</span>
                                    {activeSession.status === "admin_joined" && (
                                        <span className="text-emerald-600 font-medium">You are in direct live control</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* ══════════════════════════════════════════════════════════════
                SLIDE-OVER DRAWER: Customer Financial Context
               ══════════════════════════════════════════════════════════════ */}
            {showUserDrawer && (
                <div 
                    className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] transition-opacity"
                    onClick={() => setShowUserDrawer(false)}
                />
            )}

            <div className={cn(
                "fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white shadow-2xl border-l border-gray-200 transform transition-transform duration-300 ease-in-out flex flex-col",
                showUserDrawer ? "translate-x-0" : "translate-x-full pointer-events-none"
            )}>
                {/* Drawer Header */}
                <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center uppercase">
                            {activeSession?.user.name?.[0] || "U"}
                        </div>
                        <div>
                            <h3 className="font-bold text-sm text-gray-900">{activeSession?.user.name}</h3>
                            <p className="text-xs text-gray-500">{activeSession?.user.email}</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowUserDrawer(false)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {!userCtx ? (
                        <div className="py-20 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                            <Loader2 size={18} className="animate-spin text-indigo-600" />
                            Loading customer context...
                        </div>
                    ) : (
                        <>
                            {/* Balances Card */}
                            <div className="rounded-xl border border-gray-200 bg-gradient-to-br from-indigo-50/40 via-white to-gray-50/60 p-3.5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Wallet Balances</span>
                                    <span className={cn(
                                        "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                                        userCtx.user.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                                    )}>
                                        {userCtx.user.status}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                    <div className="bg-white rounded-lg p-2.5 border border-gray-200 shadow-2xs">
                                        <p className="text-[10px] font-medium text-gray-400">USD Balance</p>
                                        <p className="text-base font-bold text-emerald-600 mt-0.5">
                                            ${userCtx.user.balances?.usd?.toFixed(2) ?? "0.00"}
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-lg p-2.5 border border-gray-200 shadow-2xs">
                                        <p className="text-[10px] font-medium text-gray-400">NGN Balance</p>
                                        <p className="text-base font-bold text-indigo-600 mt-0.5">
                                            ₦{userCtx.user.balances?.ngn?.toLocaleString() ?? "0.00"}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    onClick={() => {
                                        setShowUserDrawer(false);
                                        setShowCreditModal(true);
                                    }}
                                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer"
                                >
                                    <DollarSign size={14} />
                                    Credit / Adjust Balance
                                </button>
                            </div>

                            {/* Recent Numbers */}
                            <div>
                                <div className="flex items-center justify-between text-xs font-bold text-gray-800 mb-2">
                                    <span className="flex items-center gap-1.5">
                                        <Hash size={14} className="text-indigo-600" /> Recent Numbers ({userCtx.numbers?.length || 0})
                                    </span>
                                </div>

                                <div className="space-y-1.5">
                                    {(!userCtx.numbers || userCtx.numbers.length === 0) ? (
                                        <p className="text-xs text-gray-400 italic bg-gray-50 p-3 rounded-lg border border-gray-100">No number purchases</p>
                                    ) : (
                                        userCtx.numbers.map((num) => (
                                            <div key={num.id} className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between text-xs">
                                                <div>
                                                    <div className="flex items-center gap-1 font-mono font-semibold text-gray-900">
                                                        {num.phone}
                                                        <button
                                                            onClick={() => copyToClipboard(num.phone, num.id)}
                                                            className="text-gray-400 hover:text-gray-600 ml-1 cursor-pointer"
                                                            title="Copy phone"
                                                        >
                                                            {copiedText === num.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                                                        </button>
                                                    </div>
                                                    <p className="text-[11px] text-gray-500 mt-0.5">{num.service} · {num.otpCount} OTPs received</p>
                                                </div>
                                                <span className={cn(
                                                    "text-[10px] font-bold px-1.5 py-0.5 rounded",
                                                    num.status === "completed" ? "bg-emerald-100 text-emerald-800" :
                                                    num.status === "active" ? "bg-blue-100 text-blue-800" : "bg-gray-200 text-gray-600"
                                                )}>
                                                    {num.status}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Recent Transactions */}
                            <div>
                                <div className="flex items-center justify-between text-xs font-bold text-gray-800 mb-2">
                                    <span className="flex items-center gap-1.5">
                                        <CreditCard size={14} className="text-emerald-600" /> Recent Transactions
                                    </span>
                                </div>

                                <div className="space-y-1.5">
                                    {(!userCtx.transactions || userCtx.transactions.length === 0) ? (
                                        <p className="text-xs text-gray-400 italic bg-gray-50 p-3 rounded-lg border border-gray-100">No transaction history</p>
                                    ) : (
                                        userCtx.transactions.slice(0, 8).map((tx) => (
                                            <div key={tx.id} className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between text-xs">
                                                <div className="min-w-0 pr-2">
                                                    <p className="font-medium text-gray-800 truncate">{tx.description || tx.type}</p>
                                                    <p className="text-[10px] text-gray-400">{new Date(tx.date).toLocaleDateString()}</p>
                                                </div>
                                                <span className={cn(
                                                    "font-bold font-mono text-xs shrink-0",
                                                    tx.type === "deposit" || tx.type === "refund" ? "text-emerald-600" : "text-rose-600"
                                                )}>
                                                    {tx.type === "deposit" || tx.type === "refund" ? "+" : "-"}
                                                    {tx.currency === "NGN" ? "₦" : "$"}{tx.amount?.toFixed(2)}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                MODAL: Credit Wallet
               ══════════════════════════════════════════════════════════════ */}
            {showCreditModal && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl shadow-xl p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <h3 className="font-bold text-gray-900 text-sm flex items-center gap-1.5">
                                <DollarSign size={16} className="text-emerald-600" /> Credit Customer Wallet
                            </h3>
                            <button onClick={() => setShowCreditModal(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleCreditUser} className="space-y-3">
                            <div>
                                <label className="text-xs font-semibold text-gray-700 block mb-1">Customer</label>
                                <input
                                    type="text"
                                    disabled
                                    value={`${userCtx?.user?.name || activeSession?.user.name} (${userCtx?.user?.email || activeSession?.user.email})`}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-600"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-xs font-semibold text-gray-700 block mb-1">Currency</label>
                                    <select
                                        value={creditCurrency}
                                        onChange={(e) => setCreditCurrency(e.target.value)}
                                        className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-900"
                                    >
                                        <option value="USD">USD ($)</option>
                                        <option value="NGN">NGN (₦)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-gray-700 block mb-1">Amount</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        placeholder="0.00"
                                        value={creditAmount}
                                        onChange={(e) => setCreditAmount(e.target.value)}
                                        className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-900"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-gray-700 block mb-1">Reason</label>
                                <input
                                    type="text"
                                    required
                                    value={creditReason}
                                    onChange={(e) => setCreditReason(e.target.value)}
                                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-900"
                                />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreditModal(false)}
                                    className="flex-1 rounded-xl border border-gray-200 bg-gray-50 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingCredit}
                                    className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer transition shadow-2xs"
                                >
                                    {isSubmittingCredit ? "Processing..." : "Credit Funds"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function SupportPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading support desk...</p>
            </div>
        }>
            <SupportContent />
        </Suspense>
    );
}
