"use client";

import React, { useEffect, useRef, useState } from "react";
import { API_URL, api } from "@/lib/api";
import { io as socketIO, Socket } from "socket.io-client";
import {
    Bot, Send, Loader2, Zap, CheckCircle, ShieldAlert,
    Trash2, ChevronUp, X, Square, Copy, Check, SlidersHorizontal,
    Radio, Pause, Play, Activity, Mic, MicOff, Volume2, VolumeX, AudioLines, Paperclip, CornerDownLeft
} from "lucide-react";
import { useAdminLiveVoice, VoiceNoiseMode } from "@/hooks/useAdminLiveVoice";
import { AdminPwaControls } from "@/components/AdminPwaControls";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
    AdminAiTimeline,
    AdminStreamBlock,
    AdminStreamLink
} from "@/components/AdminAiTimeline";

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
            <div className="my-3 rounded-xl overflow-hidden border border-white/10 bg-[#0f172a] shadow-sm text-sm">
                <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#1e293b] border-b border-white/10 text-xs text-white/60">
                    <span className="font-mono text-white/80 uppercase text-[11px] tracking-wider font-semibold">
                        {match ? match[1] : 'code'}
                    </span>
                    <button
                        onClick={handleCopy}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded text-xs text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                        title="Copy code"
                    >
                        {copied ? (
                            <>
                                <Check size={12} className="text-emerald-400" />
                                <span className="text-emerald-400 font-medium">Copied!</span>
                            </>
                        ) : (
                            <>
                                <Copy size={12} />
                                <span>Copy</span>
                            </>
                        )}
                    </button>
                </div>
                <div className="p-3.5 overflow-x-auto text-[13px] font-mono text-gray-100 leading-relaxed">
                    <pre className="!bg-transparent !p-0 !m-0 font-mono">
                        <code>{codeString}</code>
                    </pre>
                </div>
            </div>
        );
    }

    return (
        <code className="px-1.5 py-0.5 mx-0.5 rounded bg-gray-100 text-indigo-700 font-mono text-[13px] border border-gray-200/80 font-medium" {...props}>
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
                h1: ({ children }) => <h1 className="text-xl font-bold text-gray-900 mt-4 mb-2 pb-1 border-b border-gray-200">{children}</h1>,
                h2: ({ children }) => <h2 className="text-lg font-bold text-gray-900 mt-3.5 mb-2 pb-1 border-b border-gray-100">{children}</h2>,
                h3: ({ children }) => <h3 className="text-base font-semibold text-gray-900 mt-3 mb-1.5">{children}</h3>,
                h4: ({ children }) => <h4 className="text-sm font-semibold text-gray-800 mt-2 mb-1">{children}</h4>,
                p: ({ children }) => <p className="my-2 text-[14.5px] leading-relaxed text-gray-800 font-normal">{children}</p>,
                ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1 text-[14.5px] text-gray-800">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1 text-[14.5px] text-gray-800">{children}</ol>,
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                blockquote: ({ children }) => (
                    <blockquote className="border-l-4 border-indigo-500 bg-indigo-50/40 pl-3.5 py-1.5 my-2.5 rounded-r text-gray-700 italic text-[14px]">
                        {children}
                    </blockquote>
                ),
                table: ({ children }) => (
                    <div className="overflow-x-auto my-3 rounded-lg border border-gray-200 shadow-xs">
                        <table className="min-w-full divide-y divide-gray-200 text-left text-xs sm:text-sm">
                            {children}
                        </table>
                    </div>
                ),
                thead: ({ children }) => <thead className="bg-gray-50 text-gray-700 font-semibold">{children}</thead>,
                th: ({ children }) => <th className="px-3.5 py-2 border-b border-gray-200 font-semibold text-gray-800">{children}</th>,
                td: ({ children }) => <td className="px-3.5 py-2 border-b border-gray-100 text-gray-800">{children}</td>,
                hr: () => <hr className="my-3 border-gray-200" />,
                a: ({ href, children }) => (
                    <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:text-indigo-800 underline decoration-indigo-200 hover:decoration-indigo-400 underline-offset-2 transition"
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

interface TriggerMeta {
    proactive?: boolean;
    ruleId?: string;
    ruleName?: string;
    eventType?: string;
    summary?: string;
    userEmail?: string;
    triggeredAt?: string;
}

interface WatchRuleItem {
    _id: string;
    name: string;
    status: string;
    targetScope: string;
    targetUserEmail?: string;
    events: string[];
    instruction: string;
    triggerCount?: number;
    triggerLimit?: number;
    lastTriggeredAt?: string;
    lastRunStatus?: string;
}

interface WatchLogItem {
    _id: string;
    ruleName?: string;
    eventType: string;
    targetUserEmail?: string;
    status: string;
    adminOnline?: boolean;
    deliveredLive?: boolean;
    emailSent?: boolean;
    deferredActions?: any[];
    createdAt: string;
}

interface AttachmentMeta {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
}

interface PendingQuestionOption {
    key: string;
    label: string;
    description?: string;
}

interface PendingQuestion {
    questionId: string;
    question: string;
    multiSelect: boolean;
    allowCustom: boolean;
    options: PendingQuestionOption[];
}

interface ChatMessage {
    role: "admin" | "assistant" | "system";
    content: string;
    timestamp: string;
    turnId?: string;
    attachments?: AttachmentMeta[];
    blocks?: AdminStreamBlock[];
    links?: AdminStreamLink[];
    proactive?: boolean;
    triggerMeta?: TriggerMeta;
}

interface ActiveTurn {
    turnId: string;
    blocks: AdminStreamBlock[];
    links: AdminStreamLink[];
    proactive?: boolean;
    triggerMeta?: TriggerMeta;
}

type ApprovalMode = "confirm_high_risk" | "confirm_all_writes" | "autonomous";
type VoiceModel = "eleven_v3" | "eleven_flash_v2_5";

interface AiSettings {
    approvalMode: ApprovalMode;
    interactiveCards: boolean;
    autoFoldSteps: boolean;
    voiceMode: boolean;
    voiceModel: VoiceModel;
    voiceNoiseMode: VoiceNoiseMode;
}

const DEFAULT_AI_SETTINGS: AiSettings = {
    approvalMode: "confirm_high_risk",
    interactiveCards: false,
    autoFoldSteps: true,
    voiceMode: false,
    voiceModel: "eleven_v3",
    voiceNoiseMode: "auto"
};

const SETTINGS_STORAGE_KEY = "admin_ai_settings_v1";

function loadAiSettings(): AiSettings {
    if (typeof window === "undefined") return DEFAULT_AI_SETTINGS;
    try {
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!raw) return DEFAULT_AI_SETTINGS;
        const parsed = JSON.parse(raw);
        return {
            approvalMode: ["confirm_high_risk", "confirm_all_writes", "autonomous"].includes(parsed?.approvalMode)
                ? parsed.approvalMode
                : DEFAULT_AI_SETTINGS.approvalMode,
            interactiveCards: typeof parsed?.interactiveCards === "boolean"
                ? parsed.interactiveCards
                : DEFAULT_AI_SETTINGS.interactiveCards,
            autoFoldSteps: typeof parsed?.autoFoldSteps === "boolean"
                ? parsed.autoFoldSteps
                : DEFAULT_AI_SETTINGS.autoFoldSteps,
            voiceMode: false, // Always start off on fresh reload until admin enables mic
            voiceModel: ["eleven_v3", "eleven_flash_v2_5"].includes(parsed?.voiceModel)
                ? parsed.voiceModel
                : DEFAULT_AI_SETTINGS.voiceModel,
            voiceNoiseMode: ["auto", "noisy_ptt"].includes(parsed?.voiceNoiseMode)
                ? parsed.voiceNoiseMode
                : DEFAULT_AI_SETTINGS.voiceNoiseMode
        };
    } catch {
        return DEFAULT_AI_SETTINGS;
    }
}

const QUICK_PROMPTS = [
    { label: "Platform health", value: "Give me a full platform health summary.", category: "investigate" },
    { label: "Admin dashboard", value: "Show the admin dashboard snapshot.", category: "investigate" },
    { label: "Who is online", value: "Who is online right now on live sockets?", category: "investigate" },
    { label: "Provider balances", value: "Show remaining balances on all providers.", category: "investigate" },
    { label: "Current offers", value: "List the current offers.", category: "investigate" },
    { label: "Open tickets", value: "Show open support tickets.", category: "investigate" },
    { label: "Read ticket", value: "Read support ticket {ticketId} and summarize the conversation.", category: "investigate" },
    { label: "User tickets", value: "List support tickets for {email}.", category: "investigate" },
    { label: "Brief chats", value: "Read the open support chats and brief me on each one.", category: "investigate" },
    { label: "Search chats", value: "Find support tickets mentioning {query}.", category: "investigate" },
    { label: "Audit user", value: "Audit user {userId} for financial discrepancies.", category: "investigate" },
    { label: "24h anomalies", value: "Check for transaction anomalies in the last 24 hours.", category: "investigate" },
    { label: "Pool routing", value: "What are our current SMSPool default carrier pool routing settings?", category: "investigate" },
    { label: "Pending affiliates", value: "List all pending affiliate applications waiting for review.", category: "investigate" },
    { label: "Affiliate payouts", value: "Show me all pending affiliate withdrawal requests.", category: "action" },
    { label: "Ban user", value: "Ban user {userId} for fraudulent activity.", category: "action" },
    { label: "Trap user", value: "Trap user {userId} due to suspicious behavior.", category: "action" },
    { label: "Reply to ticket", value: "Reply to support ticket {ticketId} with a polite refund explanation.", category: "comms" },
    { label: "Active monitors", value: "List all active user monitors.", category: "investigate" },
    { label: "Watch deposits", value: "Watch {email} when they deposit above 50000 NGN and audit their account.", category: "action" },
];

export default function AdminAIPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState("");
    const [attachedFiles, setAttachedFiles] = useState<Array<{ id: string; filename: string; mimeType: string; size: number }>>([]);
    const [uploadingFiles, setUploadingFiles] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isTyping, setIsTyping] = useState(false);
    const [showPrompts, setShowPrompts] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [showMonitors, setShowMonitors] = useState(false);
    const [monitorTab, setMonitorTab] = useState<"rules" | "logs">("rules");
    const [watchRules, setWatchRules] = useState<WatchRuleItem[]>([]);
    const [watchLogs, setWatchLogs] = useState<WatchLogItem[]>([]);
    const [aiSettings, setAiSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
    const [activeTurn, setActiveTurn] = useState<ActiveTurn | null>(null);
    const [pendingQuestion, setPendingQuestion] = useState<PendingQuestion | null>(null);
    const [selectedQuestionKeys, setSelectedQuestionKeys] = useState<string[]>([]);
    const [questionCustomText, setQuestionCustomText] = useState("");
    const [queuedCount, setQueuedCount] = useState(0);

    const socketRef = useRef<Socket | null>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const activeTurnRef = useRef<ActiveTurn | null>(null);
    const lastCommittedTurnIdRef = useRef<string | null>(null);
    const aiSettingsRef = useRef<AiSettings>(DEFAULT_AI_SETTINGS);

    useEffect(() => {
        const loaded = loadAiSettings();
        setAiSettings(loaded);
        aiSettingsRef.current = loaded;
    }, []);

    const updateAiSettings = (patch: Partial<AiSettings>) => {
        setAiSettings((prev) => {
            const next = { ...prev, ...patch };
            aiSettingsRef.current = next;
            try {
                localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
            } catch {}
            if (socketRef.current?.connected) {
                socketRef.current.emit("admin-ai:settings", next);
            }
            return next;
        });
    };

    const liveVoice = useAdminLiveVoice({
        socketRef,
        enabled: aiSettings.voiceMode && isConnected,
        noiseMode: aiSettings.voiceNoiseMode,
        isAiWorking: isTyping || Boolean(activeTurn),
        onTranscript: (text, meta) => {
            if (meta?.handledAs === "confirmation") {
                setMessages((prev) => [
                    ...prev,
                    { role: "system", content: `Voice confirmation: "${text}"`, timestamp: new Date().toISOString() }
                ]);
                return;
            }
            lastCommittedTurnIdRef.current = null;
            setMessages((prev) => [
                ...prev,
                { role: "admin", content: text, timestamp: new Date().toISOString() }
            ]);
            setTimeout(() => scrollToBottomIfNear(true), 20);
        }
    });

    const scrollToBottomIfNear = (force = false) => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (force || distanceFromBottom < 360) {
            messagesEndRef.current?.scrollIntoView({ behavior: force ? "smooth" : "auto" });
        }
    };

    useEffect(() => {
        scrollToBottomIfNear(false);
    }, [messages, activeTurn, isTyping]);

    useEffect(() => {
        const token = localStorage.getItem("adminToken");
        if (!token) return;

        const socket = socketIO(`${API_URL}/admin-ai`, {
            auth: { token },
            transports: ["polling", "websocket"],
        });
        socketRef.current = socket;

        const updateActiveTurn = (updater: (prev: ActiveTurn | null) => ActiveTurn | null) => {
            const next = updater(activeTurnRef.current);
            activeTurnRef.current = next;
            setActiveTurn(next);
        };

        socket.on("connect", () => {
            setIsConnected(true);
            socket.emit("admin-ai:settings", aiSettingsRef.current);
            socket.emit("admin-ai:watchers:list");
        });
        socket.on("connect_error", () => setIsConnected(false));
        socket.on("disconnect", () => setIsConnected(false));

        socket.on("admin-ai:watchers:data", (data: { rules?: WatchRuleItem[]; logs?: WatchLogItem[] }) => {
            if (Array.isArray(data?.rules)) setWatchRules(data.rules);
            if (Array.isArray(data?.logs)) setWatchLogs(data.logs);
        });

        socket.on("admin-ai:watchers:updated", () => {
            socket.emit("admin-ai:watchers:list");
        });

        socket.on("admin-ai:proactive-start", (meta: TriggerMeta) => {
            lastCommittedTurnIdRef.current = null;
            setIsTyping(true);
            updateActiveTurn(() => ({
                turnId: `proactive_${Date.now()}`,
                blocks: [],
                links: [],
                proactive: true,
                triggerMeta: meta
            }));
            socket.emit("admin-ai:watchers:list");
            setTimeout(() => scrollToBottomIfNear(true), 20);
        });

        socket.on("admin-ai:welcome", (data: {
            message: string;
            history: any[];
            isBusy?: boolean;
            activeTurn?: ActiveTurn | null;
            pendingQuestion?: PendingQuestion | null;
        }) => {
            const msgs: ChatMessage[] = [];
            if (data.history && data.history.length > 0) {
                data.history.forEach((h: any) => {
                    // Skip raw proactive system prompt entries; the assistant turn shows the clean trigger banner
                    if (h.role === "user" && h.proactive) return;
                    const cleanText = String(h.displayContent || h.content || "")
                        .replace(/\n\n\[Attached Files[\s\S]*$/, "")
                        .trim();
                    msgs.push({
                        role: h.role === "user" ? "admin" : "assistant",
                        content: cleanText,
                        timestamp: h.timestamp || new Date().toISOString(),
                        attachments: Array.isArray(h.attachments) ? h.attachments : undefined,
                        blocks: Array.isArray(h.blocks) ? h.blocks : undefined,
                        proactive: Boolean(h.proactive),
                        triggerMeta: h.triggerMeta || undefined,
                    });
                });
            } else if (!data.isBusy) {
                msgs.push({ role: "assistant", content: data.message, timestamp: new Date().toISOString() });
            }
            setMessages(msgs);
            if (data.isBusy || data.activeTurn) {
                setIsTyping(true);
                updateActiveTurn(() => data.activeTurn || { turnId: `reattach_${Date.now()}`, blocks: [], links: [] });
                setTimeout(() => scrollToBottomIfNear(true), 40);
            }
            if (data.pendingQuestion) {
                setPendingQuestion(data.pendingQuestion);
                setSelectedQuestionKeys([]);
                setQuestionCustomText("");
            } else {
                setPendingQuestion(null);
            }
        });

        socket.on("admin-ai:queued", (data: { queueLength?: number; message?: string }) => {
            setQueuedCount(data.queueLength || 1);
            const queuedMsg = data.message;
            if (queuedMsg) {
                setMessages(prev => [...prev, {
                    role: "system",
                    content: queuedMsg,
                    timestamp: new Date().toISOString()
                }]);
            }
        });

        // Cursor-style interleaved stream protocol
        socket.on("admin-ai:stream", (evt: any) => {
            if (!evt || !evt.type) return;

            if (evt.type === "turn_start") {
                setIsTyping(true);
                updateActiveTurn((prev) => ({
                    turnId: evt.turnId || `turn_${Date.now()}`,
                    blocks: [],
                    links: [],
                    proactive: Boolean(evt.proactive || prev?.proactive),
                    triggerMeta: evt.triggerMeta || prev?.triggerMeta
                }));
                return;
            }

            if (evt.type === "text_start") {
                updateActiveTurn((prev) => {
                    const base = prev || { turnId: evt.turnId || `turn_${Date.now()}`, blocks: [], links: [] };
                    return {
                        ...base,
                        blocks: [
                            ...base.blocks,
                            {
                                id: evt.blockId,
                                type: "text",
                                phase: evt.phase,
                                content: "",
                                streaming: true
                            }
                        ]
                    };
                });
                return;
            }

            if (evt.type === "text_delta") {
                updateActiveTurn((prev) => {
                    const base = prev || { turnId: evt.turnId || `turn_${Date.now()}`, blocks: [], links: [] };
                    const exists = base.blocks.some((b) => b.id === evt.blockId);
                    const blocks = exists
                        ? base.blocks.map((b) =>
                            b.id === evt.blockId && b.type === "text"
                                ? { ...b, content: b.content + (evt.delta || ""), streaming: true }
                                : b
                        )
                        : [
                            ...base.blocks,
                            {
                                id: evt.blockId,
                                type: "text" as const,
                                phase: evt.phase,
                                content: evt.delta || "",
                                streaming: true
                            }
                        ];
                    return { ...base, blocks };
                });
                return;
            }

            if (evt.type === "text_end") {
                updateActiveTurn((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        blocks: prev.blocks.map((b) =>
                            b.id === evt.blockId && b.type === "text"
                                ? { ...b, content: evt.text ?? b.content, streaming: false }
                                : b
                        )
                    };
                });
                return;
            }

            if (evt.type === "text_replace") {
                updateActiveTurn((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        blocks: prev.blocks.map((b) =>
                            b.id === evt.blockId && b.type === "text"
                                ? { ...b, phase: evt.phase || b.phase, content: evt.text ?? b.content, streaming: false }
                                : b
                        )
                    };
                });
                return;
            }

            if (evt.type === "text_remove") {
                updateActiveTurn((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        blocks: prev.blocks.filter((b) => b.id !== evt.blockId)
                    };
                });
                return;
            }

            if (evt.type === "step_start") {
                updateActiveTurn((prev) => {
                    const base = prev || { turnId: evt.turnId || `turn_${Date.now()}`, blocks: [], links: [] };
                    return {
                        ...base,
                        blocks: [
                            ...base.blocks,
                            {
                                id: evt.stepId,
                                type: "step",
                                agent: evt.agent,
                                tool: evt.tool,
                                label: evt.label || "Working...",
                                detail: evt.detail,
                                status: "running"
                            }
                        ]
                    };
                });
                return;
            }

            if (evt.type === "step_end") {
                updateActiveTurn((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        blocks: prev.blocks.map((b) =>
                            b.id === evt.stepId && b.type === "step"
                                ? {
                                    ...b,
                                    status: evt.ok === false ? "error" : "done",
                                    summary: evt.summary,
                                    durationMs: evt.durationMs
                                }
                                : b
                        )
                    };
                });
                return;
            }

            if (evt.type === "handoff") {
                updateActiveTurn((prev) => {
                    const base = prev || { turnId: evt.turnId || `turn_${Date.now()}`, blocks: [], links: [] };
                    return {
                        ...base,
                        blocks: [
                            ...base.blocks,
                            {
                                id: evt.blockId || `handoff_${Date.now()}`,
                                type: "handoff",
                                from: evt.from || "Specialist",
                                to: evt.to || "Specialist",
                                summary: evt.summary || ""
                            }
                        ]
                    };
                });
                return;
            }

            if (evt.type === "confirm_required") {
                updateActiveTurn((prev) => {
                    const base = prev || { turnId: evt.turnId || `turn_${Date.now()}`, blocks: [], links: [] };
                    return {
                        ...base,
                        blocks: [
                            ...base.blocks,
                            {
                                id: evt.confirmId,
                                type: "confirm",
                                agent: evt.agent,
                                tool: evt.tool,
                                title: evt.title || "Confirm Action",
                                preview: evt.preview || "",
                                args: evt.args,
                                status: "pending"
                            }
                        ]
                    };
                });
                return;
            }

            if (evt.type === "confirm_resolved") {
                updateActiveTurn((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        blocks: prev.blocks.map((b) =>
                            b.id === evt.confirmId && b.type === "confirm"
                                ? {
                                    ...b,
                                    status: evt.approved ? "approved" : "declined",
                                    reason: evt.reason
                                }
                                : b
                        )
                    };
                });
                return;
            }

            if (evt.type === "card" && evt.cardType && evt.data) {
                updateActiveTurn((prev) => {
                    const base = prev || { turnId: evt.turnId || `turn_${Date.now()}`, blocks: [], links: [] };
                    return {
                        ...base,
                        blocks: [
                            ...base.blocks,
                            {
                                id: evt.blockId || `card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                type: "card",
                                cardType: evt.cardType,
                                data: evt.data
                            }
                        ]
                    };
                });
                return;
            }

            if (evt.type === "question_required") {
                setPendingQuestion({
                    questionId: evt.questionId,
                    question: evt.question || "How would you like to proceed?",
                    multiSelect: Boolean(evt.multiSelect),
                    allowCustom: evt.allowCustom !== false,
                    options: Array.isArray(evt.options) ? evt.options : []
                });
                setSelectedQuestionKeys([]);
                setQuestionCustomText("");
                return;
            }

            if (evt.type === "question_resolved") {
                setPendingQuestion((prev) =>
                    prev && prev.questionId === evt.questionId ? null : prev
                );
                setSelectedQuestionKeys([]);
                setQuestionCustomText("");
                return;
            }

            if (evt.type === "turn_end") {
                const current = activeTurnRef.current;
                const turnId = evt.turnId || current?.turnId || `turn_${Date.now()}`;
                const finalBlocks: AdminStreamBlock[] = (
                    Array.isArray(evt.blocks) && evt.blocks.length > 0
                        ? evt.blocks
                        : (current?.blocks || [])
                ).map((b: any) => (b.type === "text" ? { ...b, streaming: false } : b));

                const isProactive = Boolean(evt.proactive || current?.proactive);
                const triggerMeta = evt.triggerMeta || current?.triggerMeta;
                lastCommittedTurnIdRef.current = turnId;
                setMessages((prev) => [
                    ...prev,
                    {
                        role: "assistant",
                        content: evt.message || "",
                        timestamp: new Date().toISOString(),
                        turnId,
                        blocks: finalBlocks,
                        links: Array.isArray(evt.links) ? evt.links : [],
                        proactive: isProactive,
                        triggerMeta
                    }
                ]);
                updateActiveTurn(() => null);
                setPendingQuestion(null);
                setIsTyping(false);
                if (isProactive) {
                    socket.emit("admin-ai:watchers:list");
                }
            }
        });

        socket.on("admin-ai:response", (data: {
            message: string;
            error?: boolean;
            blocks?: AdminStreamBlock[];
        }) => {
            // If turn_end already committed this turn, do not duplicate
            if (!data.error && lastCommittedTurnIdRef.current) {
                const targetTurnId = lastCommittedTurnIdRef.current;
                lastCommittedTurnIdRef.current = null;
                setMessages((prev) =>
                    prev.map((m) =>
                        m.turnId === targetTurnId
                            ? {
                                ...m,
                                content: m.content || data.message,
                                blocks: m.blocks?.length ? m.blocks : data.blocks
                            }
                            : m
                    )
                );
                updateActiveTurn(() => null);
                setPendingQuestion(null);
                setIsTyping(false);
                return;
            }

            setMessages((prev) => [
                ...prev,
                {
                    role: data.error ? "system" : "assistant",
                    content: data.message,
                    timestamp: new Date().toISOString(),
                    blocks: data.error ? undefined : data.blocks
                }
            ]);
            updateActiveTurn(() => null);
            setIsTyping(false);
        });

        socket.on("admin-ai:typing", (data: { typing: boolean }) => {
            setIsTyping(data.typing);
            if (!data.typing) setQueuedCount(0);
        });

        socket.on("admin-ai:error", (data: { message: string }) => {
            setIsTyping(false);
            updateActiveTurn(() => null);
            setPendingQuestion(null);
            setMessages(prev => [...prev, { role: "system", content: data.message, timestamp: new Date().toISOString() }]);
        });

        return () => { socket.disconnect(); };
    }, []);

    // Mobile virtual keyboard responsiveness: scroll to latest message when keyboard opens
    useEffect(() => {
        if (typeof window === "undefined" || !window.visualViewport) return;

        const handleViewportResize = () => {
            scrollToBottomIfNear(true);
        };

        window.visualViewport.addEventListener("resize", handleViewportResize);
        return () => {
            window.visualViewport?.removeEventListener("resize", handleViewportResize);
        };
    }, []);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        setUploadingFiles(true);
        try {
            const formData = new FormData();
            Array.from(files).slice(0, 5).forEach((f) => formData.append("files", f));
            const data = await api.upload("/api/admin/ai/upload", formData);
            if (data?.success && Array.isArray(data.attachments)) {
                setAttachedFiles((prev) => [...prev, ...data.attachments].slice(0, 5));
            } else {
                setMessages((prev) => [...prev, { role: "system", content: data?.message || "Failed to upload file(s).", timestamp: new Date().toISOString() }]);
            }
        } catch (err: any) {
            setMessages((prev) => [...prev, { role: "system", content: err?.message || "Failed to upload file(s).", timestamp: new Date().toISOString() }]);
        } finally {
            setUploadingFiles(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const sendMessage = () => {
        if ((!inputValue.trim() && attachedFiles.length === 0) || !socketRef.current?.connected) return;
        const msg = inputValue.trim();
        const filesToSend = attachedFiles;

        // If an interactive question popup is active and the admin hits Send in the chat box, treat it as custom answer!
        if (pendingQuestion && msg && filesToSend.length === 0) {
            submitQuestionAnswer(selectedQuestionKeys, msg);
            setInputValue("");
            if (textareaRef.current) textareaRef.current.style.height = "auto";
            return;
        }

        lastCommittedTurnIdRef.current = null;
        setMessages(prev => [
            ...prev,
            {
                role: "admin",
                content: msg || "Attached file(s)",
                attachments: filesToSend.length > 0 ? filesToSend : undefined,
                timestamp: new Date().toISOString()
            }
        ]);
        socketRef.current.emit("admin-ai:message", {
            message: msg,
            attachments: filesToSend.length > 0 ? filesToSend : undefined
        });
        setInputValue("");
        setAttachedFiles([]);
        if (textareaRef.current) textareaRef.current.style.height = "auto";
        setTimeout(() => scrollToBottomIfNear(true), 20);
    };

    const toggleQuestionKey = (key: string) => {
        if (!pendingQuestion) return;
        if (!pendingQuestion.multiSelect) {
            submitQuestionAnswer([key], questionCustomText.trim());
            return;
        }
        setSelectedQuestionKeys((prev) =>
            prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
        );
    };

    const submitQuestionAnswer = (keys: string[], custom: string, cancelled = false) => {
        if (!pendingQuestion || !socketRef.current?.connected) return;
        const chosenLabels = pendingQuestion.options
            .filter((o) => keys.includes(o.key))
            .map((o) => `${o.key}: ${o.label}`);
        const answerSummary = cancelled
            ? "Skipped question"
            : [...chosenLabels, custom].filter(Boolean).join(" · ");
        if (answerSummary) {
            setMessages((prev) => [
                ...prev,
                { role: "admin", content: answerSummary, timestamp: new Date().toISOString() }
            ]);
        }
        socketRef.current.emit("admin-ai:question-response", {
            questionId: pendingQuestion.questionId,
            selectedKeys: keys,
            customText: custom,
            cancelled
        });
        setPendingQuestion(null);
        setSelectedQuestionKeys([]);
        setQuestionCustomText("");
    };

    const handleConfirm = (confirmId: string, approved: boolean) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("admin-ai:confirm", { confirmId, approved });
    };

    const handleConfirmAll = (approved: boolean) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("admin-ai:confirm-all", { approved });
    };

    const handleQuickPrompt = (prompt: string) => {
        setInputValue(prompt);
        textareaRef.current?.focus();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInputValue(e.target.value);
        e.target.style.height = "auto";
        e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
    };

    const clearChat = () => {
        setMessages([]);
        activeTurnRef.current = null;
        lastCommittedTurnIdRef.current = null;
        setActiveTurn(null);
        setPendingQuestion(null);
        socketRef.current?.emit("admin-ai:clear");
    };

    const interruptChat = () => {
        if (!socketRef.current?.connected) return;
        setPendingQuestion(null);
        socketRef.current.emit("admin-ai:interrupt");
    };

    return (
        <div className="flex flex-col h-full w-full relative bg-gray-50 overflow-hidden selection:bg-indigo-100 selection:text-indigo-950">
            {/* Clean Non-Overlapping In-Page Toolbar (never covered by global search bar) */}
            <div className="shrink-0 z-20 px-4 sm:px-6 py-2.5 bg-white/95 backdrop-blur-md border-b border-gray-200/80 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-gray-200/80 shadow-xs select-none">
                    <div className={`w-2 h-2 rounded-full ${isConnected ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                    <span className="text-[11px] font-semibold text-gray-700">
                        {isConnected ? (queuedCount > 0 ? `Supervisor AI · ${queuedCount} queued` : "Supervisor AI") : "Connecting..."}
                    </span>
                </div>

                <div className="relative">
                    <button
                        type="button"
                        onClick={() => { setShowMonitors(false); setShowSettings((v) => !v); }}
                        title="AI Settings"
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition shadow-xs cursor-pointer ${
                            showSettings
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white/95 backdrop-blur-md border-gray-200/80 text-gray-600 hover:text-gray-900 hover:border-gray-300"
                        }`}
                    >
                        <SlidersHorizontal size={12} />
                        <span className="hidden sm:inline">Settings</span>
                    </button>

                    {showSettings && (
                        <>
                            <div
                                className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
                                onClick={() => setShowSettings(false)}
                            />
                            <div className="fixed top-16 sm:top-20 left-3 right-3 sm:left-auto sm:right-6 sm:w-96 max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl bg-white border border-gray-200 shadow-2xl p-4 z-50 space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-[13px] font-semibold text-gray-900">AI Co-Pilot Settings</span>
                                    <button
                                        type="button"
                                        onClick={() => setShowSettings(false)}
                                        className="text-gray-400 hover:text-gray-600 cursor-pointer"
                                    >
                                        <X size={15} />
                                    </button>
                                </div>

                                {/* Approval Mode */}
                                <div className="space-y-1.5">
                                    <label className="block text-[11.5px] font-semibold text-gray-700">
                                        Action Approval Mode
                                    </label>
                                    <div className="grid grid-cols-1 gap-1.5">
                                        {[
                                            {
                                                value: "confirm_high_risk" as ApprovalMode,
                                                title: "Approve high-risk (Default)",
                                                desc: "Ask before bans, refunds, deductions, bulk sends, maintenance"
                                            },
                                            {
                                                value: "confirm_all_writes" as ApprovalMode,
                                                title: "Approve all writes",
                                                desc: "Ask before any database change or message send"
                                            },
                                            {
                                                value: "autonomous" as ApprovalMode,
                                                title: "Autonomous",
                                                desc: "Run actions immediately without confirmation cards"
                                            }
                                        ].map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => updateAiSettings({ approvalMode: opt.value })}
                                                className={`text-left px-2.5 py-2 rounded-xl border transition cursor-pointer ${
                                                    aiSettings.approvalMode === opt.value
                                                        ? "border-indigo-500 bg-indigo-50/70"
                                                        : "border-gray-200 hover:bg-gray-50"
                                                }`}
                                            >
                                                <div className="text-[12px] font-semibold text-gray-900">{opt.title}</div>
                                                <div className="text-[11px] text-gray-500">{opt.desc}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Interactive Cards Toggle */}
                                <div className="flex items-center justify-between gap-3 pt-1 border-t border-gray-100">
                                    <div>
                                        <div className="text-[12px] font-semibold text-gray-900">
                                            Interactive Profile &amp; Tx Cards
                                        </div>
                                        <div className="text-[11px] text-gray-500">
                                            Show editable user &amp; transaction cards inline
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => updateAiSettings({ interactiveCards: !aiSettings.interactiveCards })}
                                        className={`w-10 h-5.5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                                            aiSettings.interactiveCards ? "bg-indigo-600" : "bg-gray-300"
                                        }`}
                                        aria-pressed={aiSettings.interactiveCards}
                                    >
                                        <span
                                            className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                                                aiSettings.interactiveCards ? "translate-x-5" : "translate-x-0.5"
                                            }`}
                                        />
                                    </button>
                                </div>

                                {/* Auto-Fold Steps Toggle */}
                                <div className="flex items-center justify-between gap-3 pt-1 border-t border-gray-100">
                                    <div>
                                        <div className="text-[12px] font-semibold text-gray-900">
                                            Auto-fold steps on new text
                                        </div>
                                        <div className="text-[11px] text-gray-500">
                                            Fold step groups under a single &gt; when AI talks
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => updateAiSettings({ autoFoldSteps: !aiSettings.autoFoldSteps })}
                                        className={`w-10 h-5.5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                                            aiSettings.autoFoldSteps ? "bg-indigo-600" : "bg-gray-300"
                                        }`}
                                        aria-pressed={aiSettings.autoFoldSteps}
                                    >
                                        <span
                                            className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                                                aiSettings.autoFoldSteps ? "translate-x-5" : "translate-x-0.5"
                                            }`}
                                        />
                                    </button>
                                </div>

                                {/* ElevenLabs Voice Engine */}
                                <div className="space-y-1.5 pt-1 border-t border-gray-100">
                                    <label className="block text-[11.5px] font-semibold text-gray-700">
                                        Live Voice Model (ElevenLabs)
                                    </label>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {[
                                            { value: "eleven_v3" as VoiceModel, title: "Expressive v3", desc: "Laughs & emotion" },
                                            { value: "eleven_flash_v2_5" as VoiceModel, title: "Flash v2.5", desc: "Ultra-fast ~75ms" }
                                        ].map((m) => (
                                            <button
                                                key={m.value}
                                                type="button"
                                                onClick={() => updateAiSettings({ voiceModel: m.value })}
                                                className={`text-left px-2.5 py-1.5 rounded-xl border transition cursor-pointer ${
                                                    aiSettings.voiceModel === m.value
                                                        ? "border-indigo-500 bg-indigo-50/70"
                                                        : "border-gray-200 hover:bg-gray-50"
                                                }`}
                                            >
                                                <div className="text-[11.5px] font-semibold text-gray-900">{m.title}</div>
                                                <div className="text-[10px] text-gray-500">{m.desc}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Active User Monitors Toggle & Panel */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => {
                            setShowSettings(false);
                            const next = !showMonitors;
                            setShowMonitors(next);
                            if (next && socketRef.current?.connected) {
                                socketRef.current.emit("admin-ai:watchers:list");
                            }
                        }}
                        title="User Activity Monitors"
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition shadow-xs cursor-pointer ${
                            showMonitors
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white/95 backdrop-blur-md border-gray-200/80 text-gray-600 hover:text-gray-900 hover:border-gray-300"
                        }`}
                    >
                        <Radio size={12} className={watchRules.some((r) => r.status === "active") ? "text-emerald-500" : ""} />
                        <span className="hidden sm:inline">Monitors</span>
                        {watchRules.filter((r) => r.status === "active").length > 0 && (
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${showMonitors ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700"}`}>
                                {watchRules.filter((r) => r.status === "active").length}
                            </span>
                        )}
                    </button>

                    {showMonitors && (
                        <>
                            <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]" onClick={() => setShowMonitors(false)} />
                            <div className="fixed top-16 sm:top-20 left-3 right-3 sm:left-auto sm:right-6 sm:w-96 max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl bg-white border border-gray-200 shadow-2xl p-4 z-50 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Activity size={14} className="text-indigo-600" />
                                        <span className="text-[13px] font-semibold text-gray-900">User Activity Monitors</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowMonitors(false)}
                                        className="text-gray-400 hover:text-gray-600 cursor-pointer"
                                    >
                                        <X size={15} />
                                    </button>
                                </div>

                                <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-[11.5px] font-medium">
                                    <button
                                        type="button"
                                        onClick={() => setMonitorTab("rules")}
                                        className={`flex-1 py-1 rounded-lg transition cursor-pointer ${monitorTab === "rules" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-800"}`}
                                    >
                                        Rules ({watchRules.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setMonitorTab("logs")}
                                        className={`flex-1 py-1 rounded-lg transition cursor-pointer ${monitorTab === "logs" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-800"}`}
                                    >
                                        Recent Triggers ({watchLogs.length})
                                    </button>
                                </div>

                                <div className="max-h-72 overflow-y-auto space-y-2 pr-0.5">
                                    {monitorTab === "rules" ? (
                                        watchRules.length === 0 ? (
                                            <div className="text-center py-6 px-3 text-xs text-gray-500 space-y-2">
                                                <p>No active monitors yet.</p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setShowMonitors(false);
                                                        handleQuickPrompt("Watch {email} when they deposit above 50000 NGN and audit their account.");
                                                    }}
                                                    className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 font-medium hover:bg-indigo-100 transition cursor-pointer"
                                                >
                                                    + Create a monitor in chat
                                                </button>
                                            </div>
                                        ) : (
                                            watchRules.map((rule) => (
                                                <div key={rule._id} className="p-2.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-1.5">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <div className="text-[12px] font-semibold text-gray-900 truncate">{rule.name}</div>
                                                            <div className="text-[10.5px] text-gray-500 truncate">
                                                                {rule.targetScope === "any_user" ? "All users" : (rule.targetUserEmail || "Specific user")} · {rule.events.join(", ")}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                title={rule.status === "active" ? "Pause monitor" : "Resume monitor"}
                                                                onClick={() => socketRef.current?.emit("admin-ai:watchers:toggle", { ruleId: rule._id })}
                                                                className="p-1 rounded-md border border-gray-200 bg-white text-gray-600 hover:text-indigo-600 cursor-pointer"
                                                            >
                                                                {rule.status === "active" ? <Pause size={11} /> : <Play size={11} />}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                title="Delete monitor"
                                                                onClick={() => socketRef.current?.emit("admin-ai:watchers:delete", { ruleId: rule._id })}
                                                                className="p-1 rounded-md border border-gray-200 bg-white text-gray-500 hover:text-rose-600 cursor-pointer"
                                                            >
                                                                <Trash2 size={11} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <p className="text-[11px] text-gray-600 line-clamp-2">{rule.instruction}</p>
                                                    <div className="flex items-center justify-between text-[10px] text-gray-400">
                                                        <span className={`px-1.5 py-0.5 rounded font-semibold uppercase ${rule.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-gray-200 text-gray-600"}`}>
                                                            {rule.status}
                                                        </span>
                                                        <span>Fired {rule.triggerCount || 0}{rule.triggerLimit ? ` / ${rule.triggerLimit}` : ""} times</span>
                                                    </div>
                                                </div>
                                            ))
                                        )
                                    ) : (
                                        watchLogs.length === 0 ? (
                                            <div className="text-center py-6 text-xs text-gray-500">No trigger runs recorded yet.</div>
                                        ) : (
                                            watchLogs.map((log) => (
                                                <div key={log._id} className="p-2.5 rounded-xl border border-gray-200 bg-gray-50/70 space-y-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[11.5px] font-semibold text-gray-900 truncate">{log.ruleName || log.eventType}</span>
                                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${log.status === "completed" ? "bg-emerald-100 text-emerald-700" : log.status === "needs_approval" ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}>
                                                            {log.status}
                                                        </span>
                                                    </div>
                                                    <div className="text-[10.5px] text-gray-500 flex items-center justify-between">
                                                        <span className="truncate">{log.targetUserEmail || log.eventType}</span>
                                                        <span>{log.deliveredLive ? "Live UI" : (log.emailSent ? "Offline · Emailed" : "Offline")}</span>
                                                    </div>
                                                </div>
                                            ))
                                        )
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
                </div>
                <AdminPwaControls />
            </div>

            {/* Minimal Gemini-Style Live Voice View */}
            {aiSettings.voiceMode ? (
                <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 relative">
                    {/* Top / Main Transcript & Live Cards Area */}
                    <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 z-10">
                        <div className="max-w-2xl mx-auto w-full flex flex-col gap-5 pb-16">
                            {messages.length === 0 && !activeTurn && !isTyping && (
                                <div className="pt-16 text-center space-y-1.5">
                                    <p className="text-base font-medium text-gray-800">
                                        {liveVoice.voiceError
                                            ? liveVoice.voiceError
                                            : aiSettings.voiceNoiseMode === "noisy_ptt"
                                                ? "Hold Talk or Spacebar to speak"
                                                : "Listening..."}
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Speak naturally — your words, short answers, and live cards appear here.
                                    </p>
                                </div>
                            )}

                            {messages.slice(-8).map((msg, idx) => {
                                if (msg.role === "system") {
                                    return (
                                        <div key={idx} className="text-center">
                                            <span className="text-[11px] text-gray-400">{msg.content}</span>
                                        </div>
                                    );
                                }
                                if (msg.role === "admin") {
                                    return (
                                        <div key={idx} className="flex flex-col items-end">
                                            <span className="text-[10px] uppercase tracking-wider text-gray-400 mb-1">You</span>
                                            <p className="text-[15px] font-medium text-gray-900 text-right max-w-[85%] leading-snug">
                                                {msg.content}
                                            </p>
                                        </div>
                                    );
                                }
                                return (
                                    <div key={idx} className="flex flex-col items-start">
                                        <span className="text-[10px] uppercase tracking-wider text-blue-600 font-semibold mb-1">Co-Pilot</span>
                                        <div className="w-full text-[15px] text-gray-800 leading-relaxed">
                                            {msg.blocks && msg.blocks.length > 0 ? (
                                                <AdminAiTimeline
                                                    blocks={msg.blocks}
                                                    links={msg.links}
                                                    autoFoldSteps={aiSettings.autoFoldSteps}
                                                    renderMarkdown={(text) => <MarkdownRenderer content={text} />}
                                                    onConfirm={handleConfirm}
                                                    onConfirmAll={handleConfirmAll}
                                                    onQuickPrompt={handleQuickPrompt}
                                                />
                                            ) : (
                                                <MarkdownRenderer content={msg.content} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Live Streaming Turn (steps, cards, spoken reply) */}
                            {(isTyping || activeTurn) && (
                                <div className="flex flex-col items-start">
                                    <span className="text-[10px] uppercase tracking-wider text-blue-600 font-semibold mb-1">Co-Pilot</span>
                                    <div className="w-full text-[15px] text-gray-800 leading-relaxed">
                                        {activeTurn && activeTurn.blocks.length > 0 ? (
                                            <AdminAiTimeline
                                                blocks={activeTurn.blocks}
                                                links={activeTurn.links}
                                                autoFoldSteps={aiSettings.autoFoldSteps}
                                                renderMarkdown={(text) => <MarkdownRenderer content={text} />}
                                                onConfirm={handleConfirm}
                                                onConfirmAll={handleConfirmAll}
                                                onQuickPrompt={handleQuickPrompt}
                                            />
                                        ) : (
                                            <span className="text-sm text-gray-400">Thinking...</span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Live Interim Speech Caption (Browser STT) */}
                            {liveVoice.interimTranscript && (
                                <div className="flex flex-col items-end opacity-75">
                                    <span className="text-[10px] uppercase tracking-wider text-blue-500 mb-1">Listening...</span>
                                    <p className="text-[15px] italic text-gray-600 text-right max-w-[85%] leading-snug">
                                        {liveVoice.interimTranscript}...
                                    </p>
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>
                    </div>

                    {/* Gemini-Style Soft Blue Bottom-Edge Glow */}
                    <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 transition-all duration-200 z-10"
                        style={{
                            height: liveVoice.isSpeaking || liveVoice.isRecordingSpeech
                                ? `${140 + Math.round(liveVoice.micLevel * 70)}px`
                                : "96px",
                            background: liveVoice.isSpeaking
                                ? "linear-gradient(to top, rgba(37, 99, 235, 0.32), rgba(59, 130, 246, 0.12) 50%, transparent)"
                                : liveVoice.isRecordingSpeech
                                    ? "linear-gradient(to top, rgba(37, 99, 235, 0.38), rgba(96, 165, 250, 0.16) 55%, transparent)"
                                    : "linear-gradient(to top, rgba(59, 130, 246, 0.16), rgba(59, 130, 246, 0.04) 55%, transparent)"
                        }}
                    />
                    <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-blue-500 transition-opacity duration-200 z-20"
                        style={{
                            opacity: liveVoice.isSpeaking || liveVoice.isRecordingSpeech || isTyping ? 0.95 : 0.45
                        }}
                    />

                    {/* Minimal Bottom Controls */}
                    <div className="shrink-0 relative z-20 px-4 py-4 flex flex-col items-center gap-2.5">
                        <div className="text-[11.5px] font-medium text-gray-500">
                            {liveVoice.voiceError
                                ? liveVoice.voiceError
                                : liveVoice.isTranscribing
                                    ? "Listening..."
                                    : liveVoice.isRecordingSpeech
                                        ? "Hearing you..."
                                        : liveVoice.isSpeaking
                                            ? "Speaking · Tap stop to interrupt"
                                            : isTyping
                                                ? "Working..."
                                                : aiSettings.voiceNoiseMode === "noisy_ptt"
                                                    ? "Noisy Room · Hold Talk or Spacebar"
                                                    : liveVoice.micReady
                                                        ? "Listening"
                                                        : "Connecting mic..."}
                        </div>

                        <div className="flex items-center justify-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => updateAiSettings({ voiceNoiseMode: aiSettings.voiceNoiseMode === "auto" ? "noisy_ptt" : "auto" })}
                                className="px-3.5 py-2 rounded-full text-xs font-medium bg-white/90 border border-gray-200 text-gray-700 hover:bg-white transition cursor-pointer shadow-xs"
                                title="Switch between Hands-Free and Noisy Room Push-to-Talk"
                            >
                                {aiSettings.voiceNoiseMode === "noisy_ptt" ? "Noisy Room (PTT)" : "Hands-Free"}
                            </button>

                            {aiSettings.voiceNoiseMode === "noisy_ptt" && (
                                <button
                                    type="button"
                                    onMouseDown={liveVoice.startPtt}
                                    onMouseUp={liveVoice.stopPtt}
                                    onMouseLeave={() => { if (liveVoice.isPttPressed) liveVoice.stopPtt(); }}
                                    onTouchStart={(e) => { e.preventDefault(); liveVoice.startPtt(); }}
                                    onTouchEnd={(e) => { e.preventDefault(); liveVoice.stopPtt(); }}
                                    className={`px-5 py-2 rounded-full text-xs font-semibold transition cursor-pointer select-none shadow-xs flex items-center gap-1.5 ${
                                        liveVoice.isPttPressed
                                            ? "bg-blue-600 text-white"
                                            : "bg-gray-900 text-white hover:bg-blue-600"
                                    }`}
                                >
                                    <Mic size={14} />
                                    <span>{liveVoice.isPttPressed ? "Listening..." : "Hold to Talk"}</span>
                                </button>
                            )}

                            {liveVoice.isSpeaking && (
                                <button
                                    type="button"
                                    onClick={() => liveVoice.stopPlayback(true)}
                                    title="Stop speaking"
                                    className="w-9 h-9 rounded-full bg-white/90 border border-gray-200 text-gray-700 hover:bg-white flex items-center justify-center transition cursor-pointer shadow-xs"
                                >
                                    <VolumeX size={16} />
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => updateAiSettings({ voiceMode: false })}
                                title="End voice mode"
                                className="w-9 h-9 rounded-full bg-gray-900 hover:bg-gray-800 text-white flex items-center justify-center transition cursor-pointer shadow-xs"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
            <>
            {/* Chat Canvas (The Wall) */}
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-4">
                <div className="max-w-4xl mx-auto w-full py-6 flex flex-col gap-6">
                    {messages.length === 0 && !isConnected && (
                        <div className="flex flex-col items-center justify-center flex-1 py-20 gap-3 text-gray-400">
                            <Loader2 size={28} className="animate-spin text-indigo-600" />
                            <p className="text-xs font-medium">Connecting to AI Swarm...</p>
                        </div>
                    )}

                    {messages.length === 0 && isConnected && (
                        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center my-auto">
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 ring-4 ring-indigo-500/15">
                                <Bot size={28} />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-base font-semibold text-gray-900">LowkeySMS Admin Co-Pilot</h3>
                                <p className="text-xs sm:text-sm text-gray-500 max-w-sm">
                                    Autonomous multi-agent platform supervisor. Ask questions, audit accounts, adjust finances, or configure routing.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg mt-2">
                                {QUICK_PROMPTS.slice(0, 4).map((p, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => { setInputValue(p.value); textareaRef.current?.focus(); }}
                                        className="px-3 py-1.5 rounded-full border border-gray-200 bg-white hover:border-indigo-400 hover:text-indigo-600 text-xs text-gray-600 font-medium transition shadow-xs cursor-pointer"
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((msg, i) => {
                        if (msg.role === "system") {
                            return (
                                <div key={i} className="flex justify-center my-1">
                                    <span className="inline-block text-[11px] text-gray-500 bg-gray-100 rounded-full px-3 py-0.5 font-medium">
                                        {msg.content}
                                    </span>
                                </div>
                            );
                        }

                        const isAdmin = msg.role === "admin";

                        if (isAdmin) {
                            // User/Admin message: inside container bubble on the right with clean attachment cards
                            return (
                                <div key={i} className="flex justify-end items-end gap-2.5 my-1 pl-6 sm:pl-10">
                                    <div className="max-w-[85%] sm:max-w-[74%] bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-4 py-2.5 rounded-2xl rounded-br-xs shadow-xs text-[14px] leading-relaxed break-words space-y-2">
                                        {msg.content && <div className="whitespace-pre-wrap">{msg.content}</div>}
                                        {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {msg.attachments.map((att, aIdx) => (
                                                    <div
                                                        key={att.id || aIdx}
                                                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/20 px-2.5 py-1 text-xs text-white"
                                                    >
                                                        <Paperclip size={11} className="shrink-0 opacity-90" />
                                                        <span className="max-w-[170px] truncate font-medium">{att.filename}</span>
                                                        <span className="text-[10px] opacity-75">
                                                            {Math.max(1, Math.round((att.size || 0) / 1024))}KB
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        <div className="text-[10px] text-white/80 text-right font-medium">
                                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                        </div>
                                    </div>
                                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs" title="Admin">
                                        <ShieldAlert size={14} className="text-indigo-600" />
                                    </div>
                                </div>
                            );
                        }

                        // Assistant (AI) message: directly ON THE WALL without container/bubble
                        return (
                            <div key={i} className="w-full my-2">
                                {/* AI Header sitting on the wall */}
                                <div className="flex items-center gap-2.5 mb-1.5">
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                        <Bot size={15} />
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-semibold text-[13.5px] text-gray-900">LowkeySMS Co-Pilot</span>
                                        {msg.proactive && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                                <Radio size={10} />
                                                Auto-Triggered Monitor
                                            </span>
                                        )}
                                        <span className="text-[10px] text-gray-400 font-normal">
                                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                        </span>
                                    </div>
                                </div>
                                {msg.proactive && msg.triggerMeta?.summary && (
                                    <div className="ml-9.5 mb-2 px-3 py-1.5 rounded-lg bg-amber-50/80 border border-amber-200/80 text-[12px] text-amber-900 flex items-center gap-2">
                                        <Zap size={12} className="text-amber-600 shrink-0" />
                                        <span className="font-medium">{msg.triggerMeta.ruleName ? `${msg.triggerMeta.ruleName}: ` : ""}{msg.triggerMeta.summary}</span>
                                    </div>
                                )}

                                {/* Content directly ON THE WALL: Cursor-style interleaved timeline or plain markdown */}
                                <div className="pl-9 sm:pl-9.5 min-w-0 max-w-full overflow-x-auto text-[14.5px] text-gray-800 leading-relaxed font-normal">
                                    {msg.blocks && msg.blocks.length > 0 ? (
                                        <AdminAiTimeline
                                            blocks={msg.blocks}
                                            links={msg.links}
                                            autoFoldSteps={aiSettings.autoFoldSteps}
                                            renderMarkdown={(text) => <MarkdownRenderer content={text} />}
                                            onConfirm={handleConfirm}
                                            onConfirmAll={handleConfirmAll}
                                            onQuickPrompt={handleQuickPrompt}
                                        />
                                    ) : (
                                        <MarkdownRenderer content={msg.content} />
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {/* Live Cursor-style interleaved streaming turn directly on the wall */}
                    {(isTyping || activeTurn) && (
                        <div className="w-full my-2">
                            <div className="flex items-center gap-2.5 mb-1.5">
                                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                    <Bot size={15} />
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-[13.5px] text-gray-900">LowkeySMS Co-Pilot</span>
                                    {activeTurn?.proactive && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                            <Radio size={10} className="animate-pulse" />
                                            Auto-Triggered Monitor
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 font-medium">
                                        <Loader2 size={11} className="animate-spin" />
                                        Working
                                    </span>
                                </div>
                            </div>
                            {activeTurn?.proactive && activeTurn?.triggerMeta?.summary && (
                                <div className="ml-9.5 mb-2 px-3 py-1.5 rounded-lg bg-amber-50/80 border border-amber-200/80 text-[12px] text-amber-900 flex items-center gap-2">
                                    <Zap size={12} className="text-amber-600 shrink-0" />
                                    <span className="font-medium">{activeTurn.triggerMeta.ruleName ? `${activeTurn.triggerMeta.ruleName}: ` : ""}{activeTurn.triggerMeta.summary}</span>
                                </div>
                            )}
                            <div className="pl-9.5">
                                {activeTurn && activeTurn.blocks.length > 0 ? (
                                    <AdminAiTimeline
                                        blocks={activeTurn.blocks}
                                        links={activeTurn.links}
                                        autoFoldSteps={aiSettings.autoFoldSteps}
                                        renderMarkdown={(text) => <MarkdownRenderer content={text} />}
                                        onConfirm={handleConfirm}
                                        onConfirmAll={handleConfirmAll}
                                        onQuickPrompt={handleQuickPrompt}
                                    />
                                ) : (
                                    <div className="flex items-center gap-2 text-gray-500 text-[13px] py-1">
                                        <Loader2 size={13} className="animate-spin text-indigo-500 shrink-0" />
                                        <span>Thinking...</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>
            </div>

            {/* Quick prompts bottom drawer */}
            {showPrompts && (
                <>
                    <div
                        onClick={() => setShowPrompts(false)}
                        className="absolute inset-0 bg-black/20 z-20 backdrop-blur-[1px]"
                    />
                    <div className="absolute bottom-0 left-0 right-0 z-30 bg-white rounded-t-2xl shadow-2xl max-h-[60vh] overflow-y-auto border-t border-gray-200">
                        <div className="p-3.5 px-5 flex items-center justify-between border-b border-gray-100 sticky top-0 bg-white">
                            <span className="font-semibold text-sm text-gray-900">Quick Operations Prompts</span>
                            <button onClick={() => setShowPrompts(false)} className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-4xl mx-auto">
                            {QUICK_PROMPTS.map((p, i) => (
                                <button
                                    key={i}
                                    onClick={() => { setInputValue(p.value); setShowPrompts(false); textareaRef.current?.focus(); }}
                                    className="text-left p-3 rounded-xl border border-gray-200/80 bg-gray-50/70 hover:bg-indigo-50/50 hover:border-indigo-200 text-xs text-gray-700 font-medium cursor-pointer transition flex flex-col gap-1"
                                >
                                    <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
                                        {p.category}
                                    </span>
                                    <span className="text-[13px] text-gray-800 font-medium">{p.label}</span>
                                    <span className="text-[11.5px] text-gray-500 line-clamp-1">{p.value}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {/* Floating 'On Air' Message Input + Interactive Question Popup + Attached Files */}
            <div className="sticky bottom-0 z-20 w-full px-3 sm:px-6 pb-2.5 sm:pb-5 pt-2 bg-gradient-to-t from-gray-50 via-gray-50/90 to-transparent pointer-events-none">
                <div className="max-w-3xl mx-auto w-full pointer-events-auto space-y-2">
                    {/* Interactive AI Question Card docked neatly above input */}
                    {pendingQuestion && (
                        <div className="bg-white/95 backdrop-blur-xl border border-gray-200/80 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] overflow-hidden">
                            <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2 border-b border-gray-100/80">
                                <div className="min-w-0">
                                    <p className="text-[13.5px] font-medium text-gray-900 leading-snug">
                                        {pendingQuestion.question}
                                    </p>
                                    {pendingQuestion.multiSelect && (
                                        <p className="text-[11px] text-gray-400 mt-0.5">
                                            Select one or more options, then continue
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => submitQuestionAnswer([], "", true)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-400 hover:text-gray-700 px-2 py-1 rounded-full hover:bg-gray-100 transition cursor-pointer shrink-0"
                                    title="Dismiss question"
                                >
                                    <span>Skip</span>
                                    <X className="w-3 h-3" />
                                </button>
                            </div>

                            {pendingQuestion.options.length > 0 && (
                                <div className="p-1.5 flex flex-col gap-0.5">
                                    {pendingQuestion.options.map((opt) => {
                                        const isPicked = selectedQuestionKeys.includes(opt.key);
                                        return (
                                            <button
                                                key={opt.key}
                                                type="button"
                                                onClick={() => toggleQuestionKey(opt.key)}
                                                className={`group w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-3 ${
                                                    isPicked
                                                        ? "bg-indigo-50/80 text-indigo-950"
                                                        : "hover:bg-gray-100/80 text-gray-800"
                                                }`}
                                            >
                                                {pendingQuestion.multiSelect ? (
                                                    <span
                                                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition ${
                                                            isPicked
                                                                ? "bg-indigo-600 border-indigo-600 text-white"
                                                                : "border-gray-300 bg-white group-hover:border-gray-400"
                                                        }`}
                                                    >
                                                        {isPicked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                                    </span>
                                                ) : (
                                                    <span className="w-5 h-5 rounded-full text-[11px] font-medium flex items-center justify-center shrink-0 transition bg-gray-100 text-gray-500 group-hover:bg-gray-900 group-hover:text-white">
                                                        {opt.key}
                                                    </span>
                                                )}

                                                <div className="flex-1 min-w-0">
                                                    <div className="text-[13px] font-medium leading-snug text-gray-900">
                                                        {opt.label}
                                                    </div>
                                                    {opt.description && (
                                                        <div className="text-[11.5px] text-gray-500 leading-snug mt-0.5 line-clamp-2">
                                                            {opt.description}
                                                        </div>
                                                    )}
                                                </div>

                                                {!pendingQuestion.multiSelect && (
                                                    <CornerDownLeft className="w-3.5 h-3.5 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {(pendingQuestion.allowCustom || pendingQuestion.multiSelect) && (
                                <div className="border-t border-gray-100/80 px-2.5 py-2 flex items-center gap-2 bg-gray-50/40">
                                    {pendingQuestion.allowCustom && (
                                        <input
                                            type="text"
                                            value={questionCustomText}
                                            onChange={(e) => setQuestionCustomText(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    if (selectedQuestionKeys.length > 0 || questionCustomText.trim()) {
                                                        submitQuestionAnswer(selectedQuestionKeys, questionCustomText.trim());
                                                    }
                                                }
                                            }}
                                            placeholder="Other — type your own answer..."
                                            className="flex-1 px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-white/80 focus:bg-white border border-transparent focus:border-gray-200 text-[12.5px] text-gray-900 placeholder:text-gray-400 outline-none transition"
                                        />
                                    )}
                                    {(pendingQuestion.multiSelect || questionCustomText.trim()) && (
                                        <button
                                            type="button"
                                            disabled={selectedQuestionKeys.length === 0 && !questionCustomText.trim()}
                                            onClick={() => submitQuestionAnswer(selectedQuestionKeys, questionCustomText.trim())}
                                            className="ml-auto px-3.5 py-1.5 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-[11.5px] font-medium disabled:opacity-35 cursor-pointer shrink-0 transition"
                                        >
                                            Continue{selectedQuestionKeys.length > 0 ? ` (${selectedQuestionKeys.length})` : ""}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Queued File Attachments Preview Above Input */}
                    {attachedFiles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 bg-white/95 backdrop-blur-md border border-gray-200 rounded-xl px-3 py-2 shadow-xs">
                            {attachedFiles.map((f) => (
                                <span key={f.id} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 text-indigo-900 px-2.5 py-1 text-xs font-medium">
                                    <Paperclip size={12} className="text-indigo-600" />
                                    <span className="max-w-[180px] truncate">{f.filename}</span>
                                    <span className="text-[10px] text-indigo-500">({Math.max(1, Math.round(f.size / 1024))} KB)</span>
                                    <button
                                        type="button"
                                        onClick={() => setAttachedFiles((prev) => prev.filter((x) => x.id !== f.id))}
                                        className="text-indigo-500 hover:text-red-600 cursor-pointer"
                                    >
                                        <X size={12} />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex items-end gap-1.5 sm:gap-2 bg-white/95 backdrop-blur-xl border border-gray-200/90 rounded-2xl p-1.5 sm:p-2 pl-2.5 sm:pl-3 shadow-lg shadow-gray-900/5 focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/10 focus-within:shadow-xl transition-all">
                        {/* Quick Prompts Drawer Toggle */}
                        <button
                            onClick={() => setShowPrompts(true)}
                            title="Quick Prompts"
                            className="shrink-0 w-8 h-8 rounded-xl bg-gray-100/80 hover:bg-indigo-50 hover:text-indigo-600 text-gray-500 flex items-center justify-center transition cursor-pointer mb-0.5"
                        >
                            <ChevronUp size={16} />
                        </button>

                        {/* Attach Files Button */}
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            onChange={handleFileUpload}
                            className="hidden"
                        />
                        <button
                            type="button"
                            disabled={uploadingFiles || !isConnected}
                            onClick={() => fileInputRef.current?.click()}
                            title="Attach files (PDF, CSV, JSON, images, docs) for Admin AI to read or email"
                            className="shrink-0 w-8 h-8 rounded-xl bg-gray-100/80 hover:bg-blue-50 hover:text-blue-600 text-gray-500 flex items-center justify-center transition cursor-pointer mb-0.5 disabled:opacity-50"
                        >
                            {uploadingFiles ? <Loader2 size={14} className="animate-spin text-blue-600" /> : <Paperclip size={15} />}
                        </button>

                        {/* Clear Chat Button */}
                        {messages.length > 0 && (
                            <button
                                onClick={clearChat}
                                title="Clear conversation"
                                className="shrink-0 w-8 h-8 rounded-xl bg-gray-100/80 hover:bg-rose-50 hover:text-rose-600 text-gray-400 flex items-center justify-center transition cursor-pointer mb-0.5"
                            >
                                <Trash2 size={14} />
                            </button>
                        )}

                        <textarea
                            ref={textareaRef}
                            value={inputValue}
                            onChange={handleInput}
                            onKeyDown={handleKeyDown}
                            onFocus={() => {
                                setTimeout(() => {
                                    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
                                }, 250);
                            }}
                            placeholder="Instruct the AI Swarm (e.g. 'Audit user John', 'Show pool routing')..."
                            rows={1}
                            className="flex-1 bg-transparent border-none outline-none resize-none text-[14px] text-gray-900 leading-relaxed py-1.5 min-h-[34px] max-h-[140px] placeholder:text-gray-400 font-normal"
                        />
                        {/* ChatGPT-Style Voice Mode Button Inside Input Box */}
                        <button
                            type="button"
                            onClick={() => {
                                liveVoice.unlockAudio();
                                updateAiSettings({ voiceMode: true });
                            }}
                            disabled={!isConnected}
                            title="Start Live Voice Mode"
                            className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition mb-0.5 ${
                                isConnected
                                    ? "bg-gray-900 text-white hover:bg-indigo-600 cursor-pointer shadow-xs"
                                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                            }`}
                        >
                            <AudioLines size={16} />
                        </button>
                        <button
                            onClick={() => {
                                if (isTyping && inputValue.trim()) sendMessage();
                                else if (isTyping) interruptChat();
                                else sendMessage();
                            }}
                            disabled={(!inputValue.trim() && attachedFiles.length === 0 && !isTyping) || !isConnected}
                            className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition mb-0.5 ${
                                (inputValue.trim() || attachedFiles.length > 0 || isTyping) && isConnected
                                    ? isTyping && !inputValue.trim()
                                        ? "bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shadow-xs"
                                        : "bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shadow-xs"
                                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                            }`}
                            title={isTyping && !inputValue.trim() ? "Stop current run" : isTyping ? "Queue message" : "Send message"}
                        >
                            {isTyping && !inputValue.trim()
                                ? <Square size={13} fill="currentColor" />
                                : <Send size={15} className="translate-x-[1px]" />}
                        </button>
                    </div>
                    <div className="hidden sm:flex items-center justify-center gap-6 mt-1.5 text-[10.5px] text-gray-400 font-medium">
                        <span className="flex items-center gap-1.5">
                            <Zap size={11} className="text-amber-500" /> Real-time tool execution
                        </span>
                        <span className="flex items-center gap-1.5">
                            <CheckCircle size={11} className="text-emerald-500" /> Audited operations
                        </span>
                    </div>
                </div>
            </div>
            </>
            )}
        </div>
    );
}
