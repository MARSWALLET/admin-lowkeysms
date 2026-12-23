"use client";

import { Globe, Smartphone, Terminal, Sparkles, Send } from "lucide-react";

interface PlatformSourceBadgeProps {
    source?: string | null;
    platform?: string | null;
    orderSource?: string | null;
    compact?: boolean;
}

export function PlatformSourceBadge({
    source,
    platform,
    orderSource,
    compact = false
}: PlatformSourceBadgeProps) {
    const p = String(platform || "").toLowerCase();
    const s = String(source || "").toLowerCase();
    const o = String(orderSource || "").toLowerCase();

    let label = "Web";
    let style = "bg-blue-50 text-blue-700 border-blue-200";
    let Icon = Globe;

    if (p === "api" || s === "api" || o === "api") {
        label = "API";
        style = "bg-purple-50 text-purple-700 border-purple-200";
        Icon = Terminal;
    } else if (p === "ai" || s === "ai" || o === "ai") {
        label = "AI";
        style = "bg-amber-50 text-amber-700 border-amber-200";
        Icon = Sparkles;
    } else if (p === "android") {
        label = compact ? "Android" : "Android App";
        style = "bg-emerald-50 text-emerald-700 border-emerald-200";
        Icon = Smartphone;
    } else if (p === "ios") {
        label = compact ? "iOS" : "iOS App";
        style = "bg-slate-100 text-slate-800 border-slate-300";
        Icon = Smartphone;
    } else if (s === "app" || p === "app") {
        label = "App";
        style = "bg-emerald-50 text-emerald-700 border-emerald-200";
        Icon = Smartphone;
    } else if (p === "telegram" || s === "telegram") {
        label = "Telegram";
        style = "bg-sky-50 text-sky-700 border-sky-200";
        Icon = Send;
    } else if (p === "web" || s === "web") {
        label = "Web";
        style = "bg-blue-50 text-blue-700 border-blue-200";
        Icon = Globe;
    } else {
        // Legacy records created before tracking was added
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-gray-50 text-gray-500 border-gray-200">
                Legacy
            </span>
        );
    }

    return (
        <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${style}`}
        >
            <Icon size={10} />
            {label}
        </span>
    );
}
