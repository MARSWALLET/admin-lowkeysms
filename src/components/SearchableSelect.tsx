"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SearchableSelectOption = {
    value: string;
    label: string;
    searchText?: string;
};

interface SearchableSelectProps {
    value: string;
    onChange: (value: string) => void;
    options: SearchableSelectOption[];
    placeholder?: string;
    disabled?: boolean;
    className?: string;
}

export function SearchableSelect({
    value,
    onChange,
    options,
    placeholder = "Select...",
    disabled,
    className,
}: SearchableSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const triggerRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const [pos, setPos] = useState({ top: 0, left: 0, width: 0, maxHeight: 280 });

    const selected = options.find((o) => String(o.value) === String(value));
    const display = selected?.label || (value ? String(value) : "");

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return options;
        return options.filter((o) =>
            (o.searchText || `${o.label} ${o.value}`).toLowerCase().includes(q)
        );
    }, [options, query]);

    const close = () => {
        setOpen(false);
        setQuery("");
    };

    const updatePos = () => {
        const el = triggerRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const panelHeight = 280;
        const gap = 4;
        const spaceBelow = window.innerHeight - r.bottom - 8;
        const spaceAbove = r.top - 8;
        const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
        const maxHeight = Math.max(140, Math.min(panelHeight, openUp ? spaceAbove : spaceBelow));
        setPos({
            top: openUp ? r.top - maxHeight - gap : r.bottom + gap,
            left: r.left,
            width: Math.max(r.width, 220),
            maxHeight,
        });
    };

    useEffect(() => {
        if (!open) return;
        updatePos();
        const onMove = () => updatePos();
        window.addEventListener("resize", onMove);
        window.addEventListener("scroll", onMove, true);
        requestAnimationFrame(() => inputRef.current?.focus());
        return () => {
            window.removeEventListener("resize", onMove);
            window.removeEventListener("scroll", onMove, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onDoc = (e: MouseEvent) => {
            const t = e.target as Node;
            if (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
            close();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
        };
        document.addEventListener("mousedown", onDoc);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDoc);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    return (
        <>
            <button
                type="button"
                ref={triggerRef}
                disabled={disabled}
                onClick={() => {
                    if (disabled) return;
                    if (open) close();
                    else setOpen(true);
                }}
                className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg p-2.5 text-sm bg-gray-50 text-left",
                    "focus:outline-none focus:bg-gray-100",
                    disabled && "bg-gray-100 text-gray-400 cursor-not-allowed",
                    className
                )}
            >
                <span className={cn("truncate", !display && "text-gray-400")}>
                    {display || placeholder}
                </span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-gray-400 transition-transform", open && "rotate-180")} />
            </button>
            {open && createPortal(
                <div
                    ref={panelRef}
                    className="fixed z-[200] rounded-xl border border-gray-200 bg-white shadow-xl overflow-hidden"
                    style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
                    onMouseDown={(e) => e.stopPropagation()}
                >
                    <div className="relative border-b border-gray-100 p-2">
                        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                            ref={inputRef}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Type to search..."
                            className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-8 text-sm outline-none focus:border-blue-500"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>
                    <div className="overflow-y-auto" style={{ maxHeight: pos.maxHeight - 52 }}>
                        {filtered.length === 0 ? (
                            <div className="px-3 py-6 text-center text-sm text-gray-500">No matches</div>
                        ) : (
                            filtered.map((o, i) => (
                                <button
                                    key={`${o.value}-${i}`}
                                    type="button"
                                    onClick={() => {
                                        onChange(o.value);
                                        close();
                                    }}
                                    className={cn(
                                        "w-full text-left px-3 py-2 text-sm hover:bg-gray-50",
                                        String(o.value) === String(value) && "bg-blue-50 text-blue-700 font-medium"
                                    )}
                                >
                                    {o.label}
                                </button>
                            ))
                        )}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
