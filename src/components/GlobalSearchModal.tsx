"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
    Search,
    X,
    Key,
    User,
    CreditCard,
    Phone,
    Compass,
    ArrowRight,
    ArrowLeft,
    CornerDownLeft,
    RefreshCw,
    MessageSquare,
    Coins,
    Smartphone,
    Globe,
    BarChart3
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────────────

interface SearchResults {
    pages: any[];
    users: any[];
    whitelabelUsers?: any[];
    whitelabelSites?: any[];
    transactions: any[];
    numbers: any[];
    polls?: any[];
    apiKeys: any[];
    support: any[];
    affiliates: any[];
    esims: any[];
}

interface FlatResultItem {
    id: string;
    category: "pages" | "users" | "whitelabelUsers" | "whitelabelSites" | "transactions" | "numbers" | "polls" | "apiKeys" | "support" | "affiliates" | "esims";
    categoryLabel: string;
    title: string;
    subtitle?: string;
    badge?: string;
    badgeColor?: string;
    meta?: string;
    url: string;
    icon: any;
    raw: any;
}

export function GlobalSearchModal({
    isOpen,
    onClose
}: {
    isOpen: boolean;
    onClose: () => void;
}) {
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const [query, setQuery] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<string>("all");
    const [selectedIndex, setSelectedIndex] = useState(0);

    const [results, setResults] = useState<SearchResults>({
        pages: [],
        users: [],
        whitelabelUsers: [],
        whitelabelSites: [],
        transactions: [],
        numbers: [],
        polls: [],
        apiKeys: [],
        support: [],
        affiliates: [],
        esims: []
    });

    // Auto-focus input when opened
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => {
                inputRef.current?.focus();
            }, 60);
            setSelectedIndex(0);
        } else {
            setQuery("");
            setSelectedIndex(0);
        }
    }, [isOpen]);

    // Close on Escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!isOpen) return;

            if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    // Fetch search results (debounced)
    const performSearch = useCallback(async (q: string) => {
        setIsLoading(true);
        try {
            const res = await api.get(`/api/admin/global-search?q=${encodeURIComponent(q.trim())}`);
            if (res.success && res.categories) {
                setResults(res.categories);
            }
        } catch (err) {
            console.error("Global search error:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!isOpen) return;

        const timer = setTimeout(() => {
            performSearch(query);
            setSelectedIndex(0);
        }, 220);

        return () => clearTimeout(timer);
    }, [query, isOpen, performSearch]);

    // Flatten results into a single navigable list
    const flatItems: FlatResultItem[] = useMemo(() => {
        const items: FlatResultItem[] = [];

        // 1. Pages
        if (selectedCategory === "all" || selectedCategory === "pages") {
            (results.pages || []).forEach((p) => {
                items.push({
                    id: `page-${p.path}`,
                    category: "pages",
                    categoryLabel: "Navigation",
                    title: p.title,
                    subtitle: p.description,
                    badge: p.path,
                    badgeColor: "bg-blue-50 text-blue-700 border-blue-100",
                    url: p.path,
                    icon: Compass,
                    raw: p
                });
            });
        }

        // 2. Users
        if (selectedCategory === "all" || selectedCategory === "users") {
            (results.users || []).forEach((u) => {
                const balNGN = u.balances?.ngn ?? (u.balance || 0);
                items.push({
                    id: `user-${u._id}`,
                    category: "users",
                    categoryLabel: "User",
                    title: u.name || "Unnamed User",
                    subtitle: `${u.email} ${u.phoneNumber ? `• ${u.phoneNumber}` : ""}`,
                    badge: `₦${balNGN.toLocaleString()}`,
                    badgeColor: u.status === "banned" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700",
                    meta: u.apiTier ? `${u.apiTier.toUpperCase()} TIER` : (u.role || "USER"),
                    url: `/users/${u._id}`,
                    icon: User,
                    raw: u
                });
            });
        }

        // 2b. White-Label Users
        if (selectedCategory === "all" || selectedCategory === "whitelabelUsers") {
            (results.whitelabelUsers || []).forEach((u) => {
                const fullName = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.name || "WL User";
                const balNGN = Number(u.balance ?? u.walletBalance ?? 0);
                items.push({
                    id: `wl-user-${u._id || u.id || u.email}`,
                    category: "whitelabelUsers",
                    categoryLabel: "WL User",
                    title: fullName,
                    subtitle: `${u.email || ""} ${u.siteName || u.domain ? `• ${u.siteName || u.domain}` : ""}`,
                    badge: `₦${balNGN.toLocaleString()}`,
                    badgeColor: u.isLocked || u.status === "banned" ? "bg-red-50 text-red-700" : "bg-purple-50 text-purple-700",
                    meta: "WHITE-LABEL",
                    url: `/whitelabel/users?search=${encodeURIComponent(u.email || fullName)}`,
                    icon: User,
                    raw: u
                });
            });
        }

        // 2c. White-Label Sites
        if (selectedCategory === "all" || selectedCategory === "whitelabelSites") {
            (results.whitelabelSites || []).forEach((s) => {
                items.push({
                    id: `wl-site-${s._id || s.id || s.domain}`,
                    category: "whitelabelSites",
                    categoryLabel: "WL Site",
                    title: s.siteName || s.domain || "White-Label Site",
                    subtitle: `${s.domain || ""} ${s.ownerEmail ? `• Owner: ${s.ownerEmail}` : ""}`,
                    badge: (s.tier || "WL").toUpperCase(),
                    badgeColor: "bg-indigo-50 text-indigo-700",
                    meta: s.status ? String(s.status).toUpperCase() : "ACTIVE",
                    url: `/whitelabel/sites?search=${encodeURIComponent(s.domain || s.siteName || "")}`,
                    icon: Globe,
                    raw: s
                });
            });
        }

        // 2d. Polls
        if (selectedCategory === "all" || selectedCategory === "polls") {
            (results.polls || []).forEach((p) => {
                items.push({
                    id: `poll-${p._id}`,
                    category: "polls",
                    categoryLabel: "Poll",
                    title: p.title || "Community Poll",
                    subtitle: p.question || p.description || "",
                    badge: `${p.totalVotes || 0} votes`,
                    badgeColor: p.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600",
                    meta: (p.status || "active").toUpperCase(),
                    url: `/polls`,
                    icon: BarChart3,
                    raw: p
                });
            });
        }

        // 3. Transactions
        if (selectedCategory === "all" || selectedCategory === "transactions") {
            (results.transactions || []).forEach((tx) => {
                const ref = tx.metadata?.reference || tx._id;
                items.push({
                    id: `tx-${tx._id}`,
                    category: "transactions",
                    categoryLabel: "Transaction",
                    title: `${(tx.type || "Transaction").replace(/_/g, " ").toUpperCase()} • ${tx.currency === "NGN" ? "₦" : "$"}${Number(tx.amount || 0).toLocaleString()}`,
                    subtitle: `Ref: ${ref} ${tx.user?.email ? `• ${tx.user.email}` : ""} ${tx.description ? `• ${tx.description}` : ""}`,
                    badge: tx.status?.toUpperCase() || "PENDING",
                    badgeColor: tx.status === "completed" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : tx.status === "failed" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700",
                    meta: new Date(tx.createdAt).toLocaleDateString(),
                    url: `/transactions?search=${encodeURIComponent(tx._id)}&id=${tx._id}`,
                    icon: CreditCard,
                    raw: tx
                });
            });
        }

        // 4. Numbers & SMS Orders
        if (selectedCategory === "all" || selectedCategory === "numbers") {
            (results.numbers || []).forEach((n) => {
                const otpCode = n.otps?.[0]?.code;
                items.push({
                    id: `num-${n._id}`,
                    category: "numbers",
                    categoryLabel: "Number Order",
                    title: `${n.phoneNumber} • ${n.serviceName || "Service"} (${n.countryName || n.countryCode || ""})`,
                    subtitle: `${n.user?.email || "User"} ${otpCode ? `• OTP: [ ${otpCode} ]` : "• Awaiting OTP"}`,
                    badge: n.status?.toUpperCase() || "ACTIVE",
                    badgeColor: n.status === "completed" ? "bg-green-50 text-green-700" : "bg-blue-50 text-blue-700",
                    meta: new Date(n.createdAt).toLocaleDateString(),
                    url: `/numbers?search=${encodeURIComponent(n.phoneNumber)}&id=${n._id}`,
                    icon: Phone,
                    raw: n
                });
            });
        }

        // 5. API Keys
        if (selectedCategory === "all" || selectedCategory === "apiKeys") {
            (results.apiKeys || []).forEach((k) => {
                items.push({
                    id: `key-${k._id}`,
                    category: "apiKeys",
                    categoryLabel: "API Key",
                    title: `${k.name} • ${k.key ? `${k.key.slice(0, 10)}...${k.key.slice(-4)}` : "sk_live_..."}`,
                    subtitle: `Developer: ${k.user?.name || k.user?.email || "User"} • ${k.usageCount || 0} calls`,
                    badge: k.isActive ? "ACTIVE" : "INACTIVE",
                    badgeColor: k.isActive ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600",
                    meta: `${k.rateLimit?.requestsPerHour ?? 100}/hr`,
                    url: `/api-keys?search=${encodeURIComponent(k.key || k.name || k._id)}&id=${k._id}`,
                    icon: Key,
                    raw: k
                });
            });
        }

        // 6. Support Tickets
        if (selectedCategory === "all" || selectedCategory === "support") {
            (results.support || []).forEach((s) => {
                items.push({
                    id: `support-${s._id}`,
                    category: "support",
                    categoryLabel: "Support Ticket",
                    title: `[${s.ticketId || "Ticket"}] ${s.subject || "Customer Inquiry"}`,
                    subtitle: `User: ${s.user?.name || s.user?.email || "Customer"} • Category: ${s.category || "General"}`,
                    badge: s.status?.toUpperCase() || "OPEN",
                    badgeColor: s.status === "open" ? "bg-blue-50 text-blue-700" : s.status === "escalated" ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-700",
                    meta: s.priority?.toUpperCase() || "MEDIUM",
                    url: `/support?session=${encodeURIComponent(s.sessionId || s._id)}&ticket=${encodeURIComponent(s.ticketId || '')}`,
                    icon: MessageSquare,
                    raw: s
                });
            });
        }

        // 7. Affiliates
        if (selectedCategory === "all" || selectedCategory === "affiliates") {
            (results.affiliates || []).forEach((aff) => {
                items.push({
                    id: `aff-${aff._id}`,
                    category: "affiliates",
                    categoryLabel: "Affiliate",
                    title: `Partner: ${aff.user?.name || "Affiliate"} • Code: ${aff.user?.referralCode || "NONE"}`,
                    subtitle: `${aff.user?.email || ""} • Bank: ${aff.payoutDetails?.accountNumber || aff.payoutDetails?.address || "Pending setup"}`,
                    badge: aff.status?.toUpperCase() || "PENDING",
                    badgeColor: aff.status === "approved" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700",
                    meta: `₦${Number(aff.stats?.totalEarningsNGN || 0).toLocaleString()} Earned`,
                    url: `/affiliates?id=${aff._id}&search=${encodeURIComponent(aff.user?.email || aff.user?.referralCode || aff._id)}`,
                    icon: Coins,
                    raw: aff
                });
            });
        }

        // 8. eSIMs
        if (selectedCategory === "all" || selectedCategory === "esims") {
            (results.esims || []).forEach((e) => {
                items.push({
                    id: `esim-${e._id}`,
                    category: "esims",
                    categoryLabel: "eSIM",
                    title: `eSIM ${e.planName || "Data Plan"} (${e.region || "Global"})`,
                    subtitle: `ICCID: ${e.iccid} • User: ${e.user?.email || "User"}`,
                    badge: e.status?.toUpperCase() || "ACTIVE",
                    badgeColor: "bg-teal-50 text-teal-700",
                    meta: `$${e.cost || 0}`,
                    url: `/whale-search?q=${encodeURIComponent(e.user?.email || e.iccid)}`,
                    icon: Smartphone,
                    raw: e
                });
            });
        }

        return items;
    }, [results, selectedCategory]);

    // Handle Item Selection / Click
    const handleSelect = (item: FlatResultItem) => {
        onClose();
        router.push(item.url);
    };

    // Keyboard navigation within list
    const handleInputKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIndex((prev) => (flatItems.length === 0 ? 0 : (prev + 1) % flatItems.length));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIndex((prev) => (flatItems.length === 0 ? 0 : (prev - 1 + flatItems.length) % flatItems.length));
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (flatItems[selectedIndex]) {
                handleSelect(flatItems[selectedIndex]);
            }
        }
    };

    // Auto-scroll into view when selectedIndex changes
    useEffect(() => {
        const activeElement = scrollContainerRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
        if (activeElement) {
            activeElement.scrollIntoView({ block: "nearest" });
        }
    }, [selectedIndex]);

    if (!isOpen) return null;

    // Counts for Category Pills
    const counts = {
        all:
            (results.pages?.length || 0) +
            (results.users?.length || 0) +
            (results.whitelabelUsers?.length || 0) +
            (results.whitelabelSites?.length || 0) +
            (results.transactions?.length || 0) +
            (results.numbers?.length || 0) +
            (results.polls?.length || 0) +
            (results.apiKeys?.length || 0) +
            (results.support?.length || 0) +
            (results.affiliates?.length || 0) +
            (results.esims?.length || 0),
        pages: results.pages?.length || 0,
        users: results.users?.length || 0,
        whitelabelUsers: results.whitelabelUsers?.length || 0,
        whitelabelSites: results.whitelabelSites?.length || 0,
        transactions: results.transactions?.length || 0,
        numbers: results.numbers?.length || 0,
        polls: results.polls?.length || 0,
        apiKeys: results.apiKeys?.length || 0,
        support: results.support?.length || 0,
        affiliates: results.affiliates?.length || 0
    };

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-0 sm:pt-20 sm:px-4 bg-black/60 sm:backdrop-blur-sm animate-in fade-in duration-150">
            {/* Modal Dialog Card: full-screen on mobile, sleek floating card on desktop */}
            <div
                className="w-full h-full sm:h-auto sm:max-h-[85vh] sm:max-w-3xl bg-white sm:rounded-2xl shadow-2xl sm:border border-gray-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Search Bar Input */}
                <div className="relative flex items-center px-4 py-3 sm:py-3.5 border-b border-gray-100 bg-gray-50/70">
                    {/* Mobile Back Button */}
                    <button
                        onClick={onClose}
                        className="p-1 -ml-1 mr-2.5 text-gray-500 hover:text-gray-800 sm:hidden transition"
                        title="Back"
                        aria-label="Back"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </button>

                    <Search className="h-5 w-5 text-gray-400 mr-2.5 flex-shrink-0 hidden sm:block" />
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="Search users, WL users, numbers, whales, polls, tickets..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        className="w-full bg-transparent text-sm sm:text-base text-gray-900 placeholder-gray-400 outline-none"
                    />

                    {isLoading ? (
                        <RefreshCw className="h-4 w-4 animate-spin text-blue-500 mr-2 flex-shrink-0" />
                    ) : query ? (
                        <button
                            onClick={() => {
                                setQuery("");
                                inputRef.current?.focus();
                            }}
                            className="p-1 text-gray-400 hover:text-gray-600 mr-1 sm:mr-2 rounded-full hover:bg-gray-200/60"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    ) : null}

                    <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-semibold text-gray-400 bg-white border border-gray-200 rounded-md shadow-xs">
                        ESC
                    </kbd>
                </div>

                {/* Category Filters Bar */}
                <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-gray-100 overflow-x-auto bg-white text-xs scrollbar-none">
                    <button
                        onClick={() => setSelectedCategory("all")}
                        className={cn(
                            "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                            selectedCategory === "all"
                                ? "bg-gray-900 text-white"
                                : "text-gray-600 hover:bg-gray-100"
                        )}
                    >
                        All ({counts.all})
                    </button>
                    {counts.users > 0 && (
                        <button
                            onClick={() => setSelectedCategory("users")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "users"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Users ({counts.users})
                        </button>
                    )}
                    {counts.whitelabelUsers > 0 && (
                        <button
                            onClick={() => setSelectedCategory("whitelabelUsers")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "whitelabelUsers"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            WL Users ({counts.whitelabelUsers})
                        </button>
                    )}
                    {counts.whitelabelSites > 0 && (
                        <button
                            onClick={() => setSelectedCategory("whitelabelSites")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "whitelabelSites"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            WL Sites ({counts.whitelabelSites})
                        </button>
                    )}
                    {counts.polls > 0 && (
                        <button
                            onClick={() => setSelectedCategory("polls")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "polls"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Polls ({counts.polls})
                        </button>
                    )}
                    {counts.transactions > 0 && (
                        <button
                            onClick={() => setSelectedCategory("transactions")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "transactions"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Transactions ({counts.transactions})
                        </button>
                    )}
                    {counts.numbers > 0 && (
                        <button
                            onClick={() => setSelectedCategory("numbers")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "numbers"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Numbers & SMS ({counts.numbers})
                        </button>
                    )}
                    {counts.apiKeys > 0 && (
                        <button
                            onClick={() => setSelectedCategory("apiKeys")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "apiKeys"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            API Keys ({counts.apiKeys})
                        </button>
                    )}
                    {counts.support > 0 && (
                        <button
                            onClick={() => setSelectedCategory("support")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "support"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Support ({counts.support})
                        </button>
                    )}
                    {counts.affiliates > 0 && (
                        <button
                            onClick={() => setSelectedCategory("affiliates")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "affiliates"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Affiliates ({counts.affiliates})
                        </button>
                    )}
                    {counts.pages > 0 && (
                        <button
                            onClick={() => setSelectedCategory("pages")}
                            className={cn(
                                "px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap",
                                selectedCategory === "pages"
                                    ? "bg-gray-900 text-white"
                                    : "text-gray-600 hover:bg-gray-100"
                            )}
                        >
                            Pages ({counts.pages})
                        </button>
                    )}
                </div>

                {/* Results List */}
                <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-2 space-y-1 divide-y divide-gray-50">
                    {flatItems.length === 0 ? (
                        <div className="p-8 sm:p-10 text-center text-gray-500">
                            {isLoading ? (
                                <div className="space-y-2">
                                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-blue-500" />
                                    <p className="text-sm">Searching across all platform data...</p>
                                </div>
                            ) : query ? (
                                <div>
                                    <Search className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                                    <p className="text-sm font-semibold text-gray-900">No records found for &quot;{query}&quot;</p>
                                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                                        Try searching by phone number (+234...), email address, transaction reference (ORD-...), or section name.
                                    </p>
                                </div>
                            ) : (
                                <div className="text-left space-y-3 p-1 sm:p-2">
                                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                                        Popular Shortcuts & Pages
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                        {results.pages?.slice(0, 6).map((p) => (
                                            <div
                                                key={p.path}
                                                onClick={() => {
                                                    onClose();
                                                    router.push(p.path);
                                                }}
                                                className="p-2.5 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 cursor-pointer flex items-center justify-between transition"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <Compass className="h-4 w-4 text-blue-500" />
                                                    <span className="font-medium text-gray-900">{p.title}</span>
                                                </div>
                                                <ArrowRight className="h-3 w-3 text-gray-400" />
                                            </div>
                                        ))}
                                    </div>
                                    <p className="text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                                        💡 <strong>Tip:</strong> You can paste any phone number, 24-character MongoDB ID, or reference code directly into this box.
                                    </p>
                                </div>
                            )}
                        </div>
                    ) : (
                        flatItems.map((item, idx) => {
                            const IconComponent = item.icon;
                            const isSelected = selectedIndex === idx;

                            return (
                                <div
                                    key={item.id}
                                    data-index={idx}
                                    onClick={() => handleSelect(item)}
                                    onMouseEnter={() => setSelectedIndex(idx)}
                                    className={cn(
                                        "flex items-center justify-between p-2.5 sm:p-3 rounded-xl cursor-pointer transition-all",
                                        isSelected
                                            ? "bg-blue-50/80 border border-blue-200 shadow-xs"
                                            : "hover:bg-gray-50 border border-transparent"
                                    )}
                                >
                                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 pr-2">
                                        <div
                                            className={cn(
                                                "h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center flex-shrink-0 transition",
                                                isSelected ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-500"
                                            )}
                                        >
                                            <IconComponent className="h-4 w-4" />
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 sm:gap-2">
                                                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                                                    {item.categoryLabel}
                                                </span>
                                                {item.meta && (
                                                    <span className="text-[10px] text-gray-400 truncate hidden xs:inline">
                                                        • {item.meta}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                                                {item.title}
                                            </div>

                                            {item.subtitle && (
                                                <div className="text-[11px] sm:text-xs text-gray-500 truncate">
                                                    {item.subtitle}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                                        {item.badge && (
                                            <span
                                                className={cn(
                                                    "px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold border max-w-[120px] truncate",
                                                    item.badgeColor || "bg-gray-100 text-gray-700 border-gray-200"
                                                )}
                                            >
                                                {item.badge}
                                            </span>
                                        )}
                                        <CornerDownLeft
                                            className={cn(
                                                "h-3.5 w-3.5 transition hidden sm:block",
                                                isSelected ? "text-blue-600 opacity-100" : "opacity-0"
                                            )}
                                        />
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer Toolbar: hidden on mobile, visible on desktop */}
                <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t border-gray-100 bg-gray-50/50 text-[11px] text-gray-400">
                    <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 shadow-xs">↑</kbd>
                            <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 shadow-xs">↓</kbd>
                            to navigate
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 shadow-xs">↵</kbd>
                            to select
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 shadow-xs">ESC</kbd>
                            to close
                        </span>
                    </div>

                    <span>
                        Global Omni-Search • LowkeySMS
                    </span>
                </div>
            </div>
        </div>
    );
}
