"use client";

import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";

export type AdminFact = { label: string; value: string; tone?: "ok" | "low" | "empty" | "off" };
export type AdminItem = {
    title: string;
    meta?: string;
    detail?: string;
    extra?: string;
    status?: string;
    href?: string;
};
export type AdminReceipt = { title: string; detail?: string; href?: string };

export type AdminAiResultPayload = {
    ok?: boolean;
    kind?: string;
    summary?: string;
    facts?: AdminFact[];
    items?: AdminItem[];
    receipts?: AdminReceipt[];
    href?: string | null;
};

const toneDot: Record<string, string> = {
    ok: "bg-emerald-500",
    low: "bg-amber-500",
    empty: "bg-rose-500",
    off: "bg-gray-300",
    on: "bg-emerald-500"
};

function TonePip({ tone }: { tone?: string }) {
    return (
        <span
            className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${toneDot[tone || "ok"] || toneDot.ok}`}
            aria-hidden
        />
    );
}

function PanelLink({ href, label }: { href?: string | null; label: string }) {
    if (!href) return null;
    return (
        <Link
            href={href}
            className="inline-flex items-center gap-0.5 text-[12px] font-medium text-indigo-600 hover:text-indigo-800 underline-offset-2 hover:underline"
        >
            {label}
            <ArrowUpRight size={12} />
        </Link>
    );
}

function FactList({ facts }: { facts: AdminFact[] }) {
    if (!facts.length) return null;
    return (
        <dl className="divide-y divide-gray-100">
            {facts.map((f, i) => (
                <div key={`${f.label}-${i}`} className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
                    <dt className="flex items-center gap-2 text-[13px] text-gray-600 min-w-0">
                        <TonePip tone={f.tone} />
                        <span className="truncate">{f.label}</span>
                    </dt>
                    <dd className="text-[13px] font-medium text-gray-950 tabular-nums text-right shrink-0">
                        {f.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function ItemList({ items }: { items: AdminItem[] }) {
    if (!items.length) return null;
    return (
        <ul className="divide-y divide-gray-100">
            {items.map((item, i) => {
                const row = (
                    <div className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <TonePip tone={item.status === "off" ? "off" : item.status === "low" ? "low" : "ok"} />
                                <p className="text-[13.5px] font-medium text-gray-950 truncate">{item.title}</p>
                            </div>
                            {(item.detail || item.extra) && (
                                <p className="pl-3.5 mt-0.5 text-[12.5px] text-gray-500 truncate">
                                    {[item.detail, item.extra].filter(Boolean).join(" · ")}
                                </p>
                            )}
                        </div>
                        {item.meta && (
                            <span className="text-[12px] text-gray-400 tabular-nums shrink-0 pt-0.5">{item.meta}</span>
                        )}
                    </div>
                );
                return (
                    <li key={`${item.title}-${i}`}>
                        {item.href ? (
                            <Link href={item.href} className="block hover:bg-gray-50/80 -mx-1 px-1 rounded-lg">
                                {row}
                            </Link>
                        ) : row}
                    </li>
                );
            })}
        </ul>
    );
}

function ReceiptList({ receipts }: { receipts: AdminReceipt[] }) {
    if (!receipts.length) return null;
    return (
        <ul className="space-y-2">
            {receipts.map((r, i) => (
                <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Check size={12} strokeWidth={2.5} />
                    </span>
                    <div className="min-w-0">
                        <p className="text-[13.5px] text-gray-900 leading-snug">{r.title}</p>
                        {r.detail && <p className="text-[12.5px] text-gray-500 mt-0.5">{r.detail}</p>}
                        <PanelLink href={r.href} label="Open" />
                    </div>
                </li>
            ))}
        </ul>
    );
}

export function AdminAiResult({ result }: { result: AdminAiResultPayload | null | undefined }) {
    if (!result) return null;
    const facts = result.facts || [];
    const items = result.items || [];
    const receipts = result.receipts || [];
    if (!facts.length && !items.length && !receipts.length) return null;

    const kind = result.kind || "text";
    const title =
        kind === "balances" ? "Provider remaining" :
        kind === "health" ? "Operations" :
        kind === "offers" ? "Offers" :
        kind === "coupons" ? "Offer coupons" :
        kind === "tickets" ? "Tickets" :
        kind === "ticket" ? "Support chat" :
        kind === "logs" ? "Logs" :
        kind === "notifications" ? "Notifications" :
        kind === "orders" ? "Orders" :
        kind === "tasks" ? "Scheduled tasks" :
        kind === "receipt" ? "Done" :
        kind === "secret" ? "Credentials" :
        kind === "anomalies" ? "Transaction anomalies" :
        kind === "audit" ? "User audit" :
        kind === "mixed" ? "Result" :
        null;

    const linkLabel =
        kind === "balances" ? "Settings" :
        kind === "offers" ? "View offers" :
        kind === "coupons" ? "View coupons" :
        kind === "tickets" || kind === "ticket" ? "Inbox" :
        kind === "logs" ? "Logs" :
        kind === "orders" ? "Numbers" :
        kind === "tasks" ? "Settings" :
        kind === "notifications" ? "Users" :
        kind === "health" ? "Dashboard" :
        kind === "anomalies" ? "Transactions" :
        kind === "audit" ? "Open user" :
        result.href ? "Open" : "";

    return (
        <div className="mt-4 max-w-xl">
            {(title || result.href) && (
                <div className="flex items-baseline justify-between gap-3 mb-2">
                    {title && <h4 className="text-[15px] font-semibold text-gray-950 tracking-tight">{title}</h4>}
                    <PanelLink href={result.href} label={linkLabel} />
                </div>
            )}
            {receipts.length > 0 && (
                <div className="mb-3">
                    <ReceiptList receipts={receipts} />
                </div>
            )}
            {facts.length > 0 && <FactList facts={facts} />}
            {items.length > 0 && (
                <div className={facts.length ? "mt-3 pt-3 border-t border-gray-100" : ""}>
                    <ItemList items={items} />
                </div>
            )}
        </div>
    );
}
