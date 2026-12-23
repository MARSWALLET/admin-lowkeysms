"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    ChevronRight,
    Loader2,
    Check,
    XCircle,
    ArrowRight,
    ShieldAlert,
    ArrowUpRight,
    CheckCheck
} from "lucide-react";
import {
    UserProfileCard,
    TransactionCard,
    UserProfileCardData,
    TransactionCardData
} from "./AdminAiCards";

export type AdminTextBlock = {
    id: string;
    type: "text";
    phase?: "progress" | "final" | "stream";
    content: string;
    streaming?: boolean;
};

export type AdminStepBlock = {
    id: string;
    type: "step";
    agent?: string;
    tool?: string;
    label: string;
    detail?: string;
    summary?: string;
    status: "running" | "done" | "error";
    durationMs?: number;
};

export type AdminHandoffBlock = {
    id: string;
    type: "handoff";
    from: string;
    to: string;
    summary: string;
};

export type AdminConfirmBlock = {
    id: string;
    type: "confirm";
    agent?: string;
    tool?: string;
    title: string;
    preview: string;
    args?: Record<string, any>;
    status: "pending" | "approved" | "declined";
    reason?: string;
};

export type AdminCardBlock = {
    id: string;
    type: "card";
    cardType: "user_profile" | "transaction";
    data: UserProfileCardData | TransactionCardData;
};

export type AdminStreamBlock =
    | AdminTextBlock
    | AdminStepBlock
    | AdminHandoffBlock
    | AdminConfirmBlock
    | AdminCardBlock;

export type AdminStreamLink = {
    label: string;
    href: string;
};

function formatDuration(ms?: number) {
    if (!ms || ms < 1) return "";
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
}

function StepRow({ block }: { block: AdminStepBlock }) {
    const [open, setOpen] = useState(false);
    const hasDetails = Boolean(block.detail || block.summary || block.agent);
    const duration = formatDuration(block.durationMs);

    return (
        <div className="my-0.5">
            <button
                type="button"
                onClick={() => hasDetails && setOpen((v) => !v)}
                className={`group flex items-center gap-1.5 text-left text-[12.5px] leading-snug py-0.5 rounded-md transition ${
                    hasDetails ? "cursor-pointer hover:text-gray-900" : "cursor-default"
                } ${
                    block.status === "error"
                        ? "text-rose-600"
                        : block.status === "running"
                            ? "text-gray-600"
                            : "text-gray-500"
                }`}
            >
                <ChevronRight
                    size={13}
                    className={`shrink-0 text-gray-400 transition-transform duration-150 ${
                        open ? "rotate-90 text-gray-600" : ""
                    } ${hasDetails ? "opacity-100" : "opacity-30"}`}
                />
                {block.status === "running" ? (
                    <Loader2 size={12} className="shrink-0 animate-spin text-indigo-500" />
                ) : block.status === "error" ? (
                    <XCircle size={12} className="shrink-0 text-rose-500" />
                ) : (
                    <Check size={12} className="shrink-0 text-emerald-500" strokeWidth={2.5} />
                )}
                <span className="font-medium truncate max-w-[520px]">{block.label}</span>
                {block.agent && (
                    <span className="hidden sm:inline-block text-[10.5px] px-1.5 py-0.25 rounded bg-gray-100 text-gray-500 font-normal">
                        {block.agent}
                    </span>
                )}
                {duration && block.status !== "running" && (
                    <span className="text-[11px] text-gray-400 tabular-nums shrink-0">{duration}</span>
                )}
            </button>

            {open && hasDetails && (
                <div className="ml-4 mt-1 mb-1.5 pl-3 border-l-2 border-gray-200/90 space-y-1 text-[12px] text-gray-600">
                    {block.tool && (
                        <div className="text-[11px] text-gray-400 font-mono">
                            {block.agent ? `${block.agent} · ` : ""}
                            {block.tool}
                        </div>
                    )}
                    {block.detail && (
                        <div className="text-gray-500 font-mono text-[11.5px] break-all">
                            {block.detail}
                        </div>
                    )}
                    {block.summary && (
                        <div className={block.status === "error" ? "text-rose-600" : "text-gray-700"}>
                            {block.summary}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function HandoffRow({ block }: { block: AdminHandoffBlock }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="my-0.5">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="flex items-center gap-1.5 text-[12px] text-indigo-600/85 hover:text-indigo-800 py-0.5 cursor-pointer transition text-left"
            >
                <ChevronRight
                    size={13}
                    className={`shrink-0 transition-transform duration-150 ${open ? "rotate-90" : ""}`}
                />
                <span className="font-medium">{block.from}</span>
                <ArrowRight size={11} className="shrink-0 opacity-70" />
                <span className="font-medium">{block.to}</span>
                <span className="text-[11px] text-gray-400 font-normal">handoff notes</span>
            </button>
            {open && block.summary && (
                <div className="ml-4 mt-1 mb-1.5 pl-3 border-l-2 border-indigo-200 text-[12.5px] text-gray-600 leading-relaxed">
                    {block.summary}
                </div>
            )}
        </div>
    );
}

/**
 * Outer collapsible `>` group wrapping consecutive step/handoff blocks between text blocks.
 * Auto-folds cleanly the moment the agent starts speaking new text, while preserving each
 * individual step's own `>` fold inside when expanded.
 */
function StepGroup({
    items,
    hasFollowingText,
    autoFoldSteps
}: {
    items: (AdminStepBlock | AdminHandoffBlock)[];
    hasFollowingText: boolean;
    autoFoldSteps: boolean;
}) {
    const anyRunning = items.some((it) => it.type === "step" && it.status === "running");
    const anyError = items.some((it) => it.type === "step" && it.status === "error");
    const shouldFold = autoFoldSteps && hasFollowingText && !anyRunning;

    const [open, setOpen] = useState(!shouldFold);
    const userToggledRef = useRef(false);

    useEffect(() => {
        if (!userToggledRef.current) {
            setOpen(!shouldFold);
        }
    }, [shouldFold]);

    const stepItems = items.filter((it): it is AdminStepBlock => it.type === "step");
    const totalDuration = stepItems.reduce((acc, s) => acc + (s.durationMs || 0), 0);
    const durationText = formatDuration(totalDuration);

    // If there is only 1 step and no following text yet, just render it directly without redundant wrapper
    if (items.length === 1 && !hasFollowingText) {
        const single = items[0];
        return single.type === "step" ? <StepRow block={single} /> : <HandoffRow block={single} />;
    }

    const headerLabel =
        stepItems.length === 1
            ? stepItems[0].label
            : `${stepItems.length} ${stepItems.length === 1 ? "step" : "steps"}${
                  items.length > stepItems.length ? ` · ${items.length - stepItems.length} handoff` : ""
              }`;

    return (
        <div className="my-1.5">
            <button
                type="button"
                onClick={() => {
                    userToggledRef.current = true;
                    setOpen((v) => !v);
                }}
                className="flex items-center gap-1.5 text-[12.5px] text-gray-500 hover:text-gray-900 py-0.5 cursor-pointer transition text-left"
            >
                <ChevronRight
                    size={13}
                    className={`shrink-0 text-gray-400 transition-transform duration-150 ${
                        open ? "rotate-90 text-gray-600" : ""
                    }`}
                />
                {anyRunning ? (
                    <Loader2 size={12} className="shrink-0 animate-spin text-indigo-500" />
                ) : anyError ? (
                    <XCircle size={12} className="shrink-0 text-rose-500" />
                ) : (
                    <Check size={12} className="shrink-0 text-emerald-500" strokeWidth={2.5} />
                )}
                <span className="font-medium truncate max-w-[480px]">{headerLabel}</span>
                {durationText && !anyRunning && (
                    <span className="text-[11px] text-gray-400 tabular-nums shrink-0">{durationText}</span>
                )}
            </button>

            {open && (
                <div className="ml-2.5 pl-3 border-l border-gray-200/90 mt-0.5 space-y-0.5">
                    {items.map((item) =>
                        item.type === "step" ? (
                            <StepRow key={item.id} block={item} />
                        ) : (
                            <HandoffRow key={item.id} block={item} />
                        )
                    )}
                </div>
            )}
        </div>
    );
}

function ConfirmCard({
    block,
    onConfirm
}: {
    block: AdminConfirmBlock;
    onConfirm?: (confirmId: string, approved: boolean) => void;
}) {
    const [showArgs, setShowArgs] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleDecision = (approved: boolean) => {
        if (submitting || block.status !== "pending" || !onConfirm) return;
        setSubmitting(true);
        onConfirm(block.id, approved);
    };

    if (block.status !== "pending") {
        const approved = block.status === "approved";
        return (
            <div className="my-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[12px] font-medium bg-white border-gray-200 text-gray-600">
                {approved ? (
                    <Check size={13} className="text-emerald-600" strokeWidth={2.5} />
                ) : (
                    <XCircle size={13} className="text-rose-500" />
                )}
                <span>
                    {block.title}:{" "}
                    <strong className={approved ? "text-emerald-700" : "text-rose-600"}>
                        {approved ? "Approved" : "Declined"}
                    </strong>
                </span>
            </div>
        );
    }

    return (
        <div className="my-2 max-w-xl rounded-xl border border-amber-300/90 bg-amber-50/50 p-3.5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <ShieldAlert size={15} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-semibold text-gray-900">
                                Confirm: {block.title}
                            </span>
                            {block.agent && (
                                <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-white/80 border border-amber-200 text-amber-800 font-medium">
                                    {block.agent}
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-[13px] text-gray-700 leading-relaxed">
                            {block.preview}
                        </p>
                    </div>
                </div>
            </div>

            {block.args && Object.keys(block.args).length > 0 && (
                <div className="mt-2 ml-9">
                    <button
                        type="button"
                        onClick={() => setShowArgs((v) => !v)}
                        className="flex items-center gap-1 text-[11.5px] text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                        <ChevronRight
                            size={12}
                            className={`transition-transform ${showArgs ? "rotate-90" : ""}`}
                        />
                        <span>Inspect parameters</span>
                    </button>
                    {showArgs && (
                        <pre className="mt-1.5 p-2 rounded-lg bg-white/90 border border-amber-200/70 text-[11px] font-mono text-gray-700 overflow-x-auto">
                            {JSON.stringify(block.args, null, 2)}
                        </pre>
                    )}
                </div>
            )}

            <div className="mt-3 ml-9 flex items-center gap-2">
                <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDecision(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[12.5px] font-medium transition cursor-pointer disabled:opacity-50"
                >
                    Approve &amp; Run
                </button>
                <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDecision(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-[12.5px] font-medium transition cursor-pointer disabled:opacity-50"
                >
                    Cancel
                </button>
            </div>
        </div>
    );
}

type TimelineSegment =
    | { kind: "single"; block: AdminTextBlock | AdminConfirmBlock | AdminCardBlock }
    | { kind: "step_group"; id: string; items: (AdminStepBlock | AdminHandoffBlock)[]; hasFollowingText: boolean };

function buildSegments(blocks: AdminStreamBlock[]): TimelineSegment[] {
    const segments: TimelineSegment[] = [];
    let currentSteps: (AdminStepBlock | AdminHandoffBlock)[] = [];

    const flushSteps = (hasFollowingText: boolean) => {
        if (!currentSteps.length) return;
        segments.push({
            kind: "step_group",
            id: `grp_${currentSteps[0].id}`,
            items: currentSteps,
            hasFollowingText
        });
        currentSteps = [];
    };

    for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.type === "step" || b.type === "handoff") {
            currentSteps.push(b);
        } else {
            const hasTextAfter =
                b.type === "text" ||
                blocks.slice(i + 1).some((later) => later.type === "text" && (later.content || later.streaming));
            flushSteps(hasTextAfter);
            segments.push({ kind: "single", block: b });
        }
    }
    flushSteps(false);
    return segments;
}

export function AdminAiTimeline({
    blocks,
    links,
    autoFoldSteps = true,
    renderMarkdown,
    onConfirm,
    onConfirmAll,
    onQuickPrompt
}: {
    blocks: AdminStreamBlock[];
    links?: AdminStreamLink[];
    autoFoldSteps?: boolean;
    renderMarkdown: (content: string) => React.ReactNode;
    onConfirm?: (confirmId: string, approved: boolean) => void;
    onConfirmAll?: (approved: boolean) => void;
    onQuickPrompt?: (prompt: string) => void;
}) {
    if (!blocks || blocks.length === 0) return null;

    const segments = buildSegments(blocks);
    const pendingConfirms = blocks.filter(
        (b): b is AdminConfirmBlock => b.type === "confirm" && b.status === "pending"
    );

    return (
        <div className="space-y-1">
            {segments.map((seg) => {
                if (seg.kind === "step_group") {
                    return (
                        <StepGroup
                            key={seg.id}
                            items={seg.items}
                            hasFollowingText={seg.hasFollowingText}
                            autoFoldSteps={autoFoldSteps}
                        />
                    );
                }

                const block = seg.block;
                if (block.type === "text") {
                    if (!block.content && !block.streaming) return null;
                    return (
                        <div key={block.id} className="text-[14.5px] text-gray-800 leading-relaxed">
                            {renderMarkdown(block.content)}
                            {block.streaming && (
                                <span
                                    className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-indigo-500 animate-pulse rounded-xs"
                                    aria-hidden
                                />
                            )}
                        </div>
                    );
                }

                if (block.type === "confirm") {
                    return <ConfirmCard key={block.id} block={block} onConfirm={onConfirm} />;
                }

                if (block.type === "card") {
                    if (block.cardType === "user_profile") {
                        return <UserProfileCard key={block.id} data={block.data as UserProfileCardData} />;
                    }
                    if (block.cardType === "transaction") {
                        return (
                            <TransactionCard
                                key={block.id}
                                data={block.data as TransactionCardData}
                                onQuickPrompt={onQuickPrompt}
                            />
                        );
                    }
                }

                return null;
            })}

            {/* Batch Approve All / Cancel All bar when 2+ confirmations are pending */}
            {pendingConfirms.length >= 2 && onConfirmAll && (
                <div className="my-2 max-w-xl flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70">
                    <span className="text-[12.5px] font-medium text-indigo-900">
                        {pendingConfirms.length} actions awaiting your approval
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => onConfirmAll(true)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-medium transition cursor-pointer"
                        >
                            <CheckCheck size={13} />
                            Approve All ({pendingConfirms.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => onConfirmAll(false)}
                            className="px-3 py-1 rounded-lg bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-[12px] font-medium transition cursor-pointer"
                        >
                            Cancel All
                        </button>
                    </div>
                </div>
            )}

            {links && links.length > 0 && (
                <div className="pt-1.5 flex flex-wrap items-center gap-3">
                    {links.map((link, idx) => (
                        <Link
                            key={`${link.href}-${idx}`}
                            href={link.href}
                            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-indigo-600 hover:text-indigo-800 hover:underline underline-offset-2"
                        >
                            {link.label}
                            <ArrowUpRight size={13} />
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
