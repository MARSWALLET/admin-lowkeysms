"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { api, getApiUrl } from "@/lib/api";
import { io as socketIO, Socket } from "socket.io-client";
import {
    LayoutDashboard,
    Users,
    CreditCard,
    Settings,
    Activity,
    Key,
    LogOut,
    Store,
    Layers,
    Tag,
    Sliders,
    Clock,
    MessageSquare,
    Megaphone,
    SearchCheck,
    Wifi,
    Map,
    Phone,
    ShieldAlert,
    Globe,
    Bot,
    TerminalSquare,
    Gamepad2,
    TrendingUp,
    PanelLeftClose,
    X,
    Sparkles,
    Vote,
    Wallet,
    LifeBuoy,
    Briefcase,
    BookOpen,
    Eye
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
    name: string;
    href: string;
    icon: any;
    exact?: boolean;
    badge?: string;
    isAi?: boolean;
};

type NavGroup = {
    title?: string;
    items: NavItem[];
};

const navigation: NavGroup[] = [
    {
        items: [
            { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, exact: true },
            { name: "AI Co-Pilot", href: "/admin-ai", icon: Bot, isAi: true },
            { name: "Live Visitors", href: "/visitors", icon: Eye },
            { name: "Monitors", href: "/monitors", icon: Activity },
            { name: "Support Inbox", href: "/support", icon: MessageSquare },
        ]
    },
    {
        title: "Numbers & Orders",
        items: [
            { name: "Orders Queue", href: "/orders/queue", icon: Clock },
            { name: "All Numbers", href: "/numbers", icon: Layers },
            { name: "Free Number Pool", href: "/free-numbers", icon: Globe },
            { name: "Cheap Service", href: "/cheap", icon: Tag },
            { name: "Proxy Service", href: "/proxy", icon: Wifi },
            { name: "Whale Search", href: "/whale-search", icon: SearchCheck },
        ]
    },
    {
        title: "Users & Developers",
        items: [
            { name: "Users", href: "/users", icon: Users },
            { name: "API Keys", href: "/api-keys", icon: Key },
            { name: "Affiliates", href: "/affiliates", icon: TrendingUp },
            { name: "Resellers", href: "/resellers", icon: Briefcase },
            { name: "Polls & Feedback", href: "/polls", icon: Vote },
            { name: "Gamification", href: "/quests", icon: Gamepad2 },
            { name: "Offers", href: "/offers", icon: Sparkles },
            { name: "Offer Coupons", href: "/offer-coupons", icon: Tag },
            { name: "Blog", href: "/blog", icon: BookOpen },
            { name: "Deletion Requests", href: "/users/deletion-requests", icon: ShieldAlert },
        ]
    },
    {
        title: "Finance & Config",
        items: [
            { name: "Transactions", href: "/transactions", icon: CreditCard },
            { name: "Pricing Rules", href: "/pricing-rules", icon: Sliders },
            { name: "Hero Mappings", href: "/hero-mappings", icon: Map },
            { name: "FoxSims Mappings", href: "/foxsims-mappings", icon: Phone },
            { name: "Emstar Mappings", href: "/emstar-mappings", icon: Phone },
            { name: "Popups", href: "/popups", icon: Megaphone },
            { name: "Logs & Auditing", href: "/logs", icon: TerminalSquare },
            { name: "Settings", href: "/settings", icon: Settings },
        ]
    },
    {
        title: "White-Label",
        items: [
            { name: "Financials", href: "/whitelabel/financials", icon: Activity },
            { name: "Sites", href: "/whitelabel/sites", icon: Globe },
            { name: "Orders & Ledger", href: "/whitelabel/orders", icon: Store },
            { name: "Withdrawals", href: "/whitelabel/withdrawals", icon: Wallet },
            { name: "WL Support", href: "/whitelabel/support", icon: LifeBuoy },
            { name: "Plans", href: "/whitelabel/plans", icon: Layers },
            { name: "Coupons", href: "/whitelabel/coupons", icon: Tag },
            { name: "Settings", href: "/whitelabel/settings", icon: Sliders },
        ]
    }
];

interface AdminProfile {
    _id?: string;
    name?: string;
    email?: string;
    role?: string;
}

export function Sidebar({
    isOpen,
    setIsOpen,
    isDesktopVisible = true,
    setIsDesktopVisible
}: {
    isOpen: boolean;
    setIsOpen: (val: boolean) => void;
    isDesktopVisible?: boolean;
    setIsDesktopVisible?: (val: boolean) => void;
}) {
    const pathname = usePathname();
    const [user, setUser] = useState<AdminProfile | null>(null);
    const [pendingRequests, setPendingRequests] = useState(0);
    const [escalatedCount, setEscalatedCount] = useState(0);
    const [mainActiveCount, setMainActiveCount] = useState(0);
    const [wlEscalatedCount, setWlEscalatedCount] = useState(0);
    const [wlOpenCount, setWlOpenCount] = useState(0);
    const [pendingAffiliates, setPendingAffiliates] = useState(0);
    const socketRef = useRef<Socket | null>(null);

    const fetchData = async () => {
        try {
            const [profileRes, requestsRes, supportRes, wlStatsRes, affRes, wdRes] = await Promise.allSettled([
                api.get('/api/auth/profile'),
                api.get('/api/admin/api-keys/requests'),
                api.get('/api/support/sessions?status=all&limit=1'),
                api.get('/api/admin/whitelabel/support/stats'),
                api.get('/api/admin/affiliates?status=pending&limit=1'),
                api.get('/api/admin/affiliates/withdrawals?status=pending&limit=1')
            ]);

            if (profileRes.status === 'fulfilled') setUser(profileRes.value);
            if (requestsRes.status === 'fulfilled') {
                setPendingRequests(Array.isArray(requestsRes.value) ? requestsRes.value.length : 0);
            }
            if (supportRes.status === 'fulfilled') {
                const d = supportRes.value;
                if (d?.counts) {
                    setEscalatedCount(Number(d.counts.escalated || 0));
                    setMainActiveCount(Number(d.counts.active || 0));
                } else {
                    const len = Array.isArray(d) ? d.length : (d?.sessions?.length ?? d?.data?.length ?? 0);
                    setMainActiveCount(len);
                }
            }
            if (wlStatsRes.status === 'fulfilled') {
                const stats = wlStatsRes.value?.data?.stats || wlStatsRes.value?.stats || null;
                if (stats) {
                    setWlEscalatedCount(Number(stats.escalatedWaitingForHuman || 0));
                    setWlOpenCount(Number(stats.open || 0) + Number(stats.inProgress || 0));
                }
            }
            let pendingTotal = 0;
            if (affRes.status === 'fulfilled' && affRes.value?.total) {
                pendingTotal += affRes.value.total;
            }
            if (wdRes.status === 'fulfilled' && wdRes.value?.total) {
                pendingTotal += wdRes.value.total;
            }
            setPendingAffiliates(pendingTotal);
        } catch (error) {
            console.error('Sidebar fetch error:', error);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 30000);

        const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
        if (token) {
            const socket = socketIO(`${getApiUrl()}/support`, {
                auth: { token },
                transports: ['websocket', 'polling'],
            });
            socketRef.current = socket;

            socket.on('connect', () => {
                socket.emit('wl_support:get_overview');
            });

            socket.on('support:counts', (counts: any) => {
                if (!counts) return;
                setEscalatedCount(Number(counts.escalated || 0));
                setMainActiveCount(Number(counts.active || 0));
            });

            socket.on('support:new_escalation', () => {
                fetchData();
            });

            socket.on('wl_support:stats', ({ stats }: any) => {
                if (!stats) return;
                setWlEscalatedCount(Number(stats.escalatedWaitingForHuman || 0));
                setWlOpenCount(Number(stats.open || 0) + Number(stats.inProgress || 0));
            });
        }

        return () => {
            clearInterval(interval);
            socketRef.current?.disconnect();
            socketRef.current = null;
        };
    }, []);

    return (
        <>
            {/* Mobile backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-40 bg-gray-950/40 backdrop-blur-xs lg:hidden transition-opacity"
                    onClick={() => setIsOpen(false)}
                />
            )}

            <aside
                className={cn(
                    "fixed z-50 flex flex-col bg-white/95 backdrop-blur-xl shadow-xl border border-gray-200/80 rounded-3xl overflow-hidden transform transition-all duration-300 ease-in-out select-none",
                    isOpen
                        ? "top-4 bottom-4 left-3.5 w-[272px] translate-x-0"
                        : "top-4 bottom-4 left-3.5 w-[272px] -translate-x-[125%]",
                    "lg:static lg:translate-x-0",
                    isDesktopVisible
                        ? "lg:w-[268px] lg:my-3.5 lg:ml-3.5 lg:mr-1 lg:h-[calc(100dvh-1.75rem)] lg:opacity-100"
                        : "lg:w-0 lg:m-0 lg:p-0 lg:h-0 lg:opacity-0 lg:pointer-events-none lg:border-0"
                )}
            >
                {/* ── Brand Header with Official LowkeySMS Logo ─────────────── */}
                <div className="flex h-16 shrink-0 items-center justify-between px-4.5 border-b border-gray-100 rounded-t-3xl">
                    <Link
                        href="/dashboard"
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-2.5 min-w-0 group"
                    >
                        <div className="w-[34px] h-[34px] rounded-xl bg-black border border-white/10 shadow-xs flex items-center justify-center overflow-hidden flex-shrink-0 group-hover:scale-105 transition-transform">
                            <img
                                src="/logo.png"
                                alt="LowkeySMS"
                                className="w-full h-full object-cover object-[center_36%] scale-[1.35]"
                            />
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[16px] font-bold text-gray-900 tracking-tight">LowkeySMS</span>
                            <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 rounded-md">
                                Admin
                            </span>
                        </div>
                    </Link>

                    {/* Desktop Collapse Button */}
                    {setIsDesktopVisible && (
                        <button
                            onClick={() => setIsDesktopVisible(false)}
                            className="hidden lg:flex p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                            title="Hide sidebar (Ctrl+B)"
                            aria-label="Hide sidebar"
                        >
                            <PanelLeftClose className="h-4.5 w-4.5" />
                        </button>
                    )}

                    {/* Mobile Close Button */}
                    <button
                        onClick={() => setIsOpen(false)}
                        className="flex lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                        title="Close sidebar"
                        aria-label="Close sidebar"
                    >
                        <X className="h-4.5 w-4.5" />
                    </button>
                </div>

                {/* ── Navigation Menu ─────────────────────────────────────────── */}
                <nav className="flex-1 space-y-3 px-3 py-2.5 overflow-y-auto">
                    {navigation.map((group, groupIdx) => (
                        <div key={groupIdx} className="space-y-0.5">
                            {group.title && (
                                <h3 className="px-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1 mt-2.5">
                                    {group.title}
                                </h3>
                            )}
                            {group.items.map((item) => {
                                const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);

                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={() => setIsOpen(false)}
                                        className={cn(
                                            "group flex items-center justify-between px-3 py-2 text-[13px] font-medium rounded-xl transition-all duration-150",
                                            isActive
                                                ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20 font-semibold"
                                                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                                        )}
                                    >
                                        <div className="flex items-center min-w-0">
                                            <item.icon
                                                className={cn(
                                                    "mr-2.5 h-[18px] w-[18px] flex-shrink-0 transition-colors",
                                                    isActive ? "text-white" : "text-gray-400 group-hover:text-gray-600"
                                                )}
                                            />
                                            <span className="truncate">{item.name}</span>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            {/* AI Special Tag */}
                                            {item.isAi && (
                                                <span className={cn(
                                                    "flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold uppercase tracking-wider",
                                                    isActive
                                                        ? "bg-white/20 text-white"
                                                        : "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-2xs"
                                                )}>
                                                    <Sparkles className="h-2.5 w-2.5" />
                                                    <span>AI</span>
                                                </span>
                                            )}

                                            {/* API Keys pending */}
                                            {item.name === "API Keys" && pendingRequests > 0 && (
                                                <span className={cn(
                                                    "flex h-4.5 min-w-4.5 px-1.5 items-center justify-center rounded-full text-[9.5px] font-bold",
                                                    isActive ? "bg-white text-blue-600" : "bg-red-100 text-red-600"
                                                )}>
                                                    {pendingRequests}
                                                </span>
                                            )}

                                            {/* Support Inbox ticket count (escalated or active open) */}
                                            {item.name === "Support Inbox" && (escalatedCount > 0 || mainActiveCount > 0) && (
                                                <span
                                                    title={`${escalatedCount} escalated • ${mainActiveCount} active`}
                                                    className={cn(
                                                        "flex h-4.5 min-w-4.5 px-1.5 items-center justify-center rounded-full text-[9.5px] font-bold",
                                                        escalatedCount > 0 && "animate-pulse",
                                                        isActive
                                                            ? "bg-white text-blue-600"
                                                            : escalatedCount > 0
                                                                ? "bg-orange-100 text-orange-700"
                                                                : "bg-indigo-100 text-indigo-700"
                                                    )}
                                                >
                                                    {escalatedCount > 0 ? escalatedCount : mainActiveCount}
                                                </span>
                                            )}

                                            {/* WL Support ticket count */}
                                            {item.name === "WL Support" && (wlEscalatedCount > 0 || wlOpenCount > 0) && (
                                                <span
                                                    title={`${wlEscalatedCount} escalated • ${wlOpenCount} open/in-progress`}
                                                    className={cn(
                                                        "flex h-4.5 min-w-4.5 px-1.5 items-center justify-center rounded-full text-[9.5px] font-bold",
                                                        wlEscalatedCount > 0 && "animate-pulse",
                                                        isActive
                                                            ? "bg-white text-blue-600"
                                                            : wlEscalatedCount > 0
                                                                ? "bg-amber-100 text-amber-800"
                                                                : "bg-emerald-100 text-emerald-700"
                                                    )}
                                                >
                                                    {wlEscalatedCount > 0 ? wlEscalatedCount : wlOpenCount}
                                                </span>
                                            )}

                                            {/* Affiliates pending */}
                                            {item.name === "Affiliates" && pendingAffiliates > 0 && (
                                                <span className={cn(
                                                    "flex h-4.5 min-w-4.5 px-1.5 items-center justify-center rounded-full text-[9.5px] font-bold",
                                                    isActive ? "bg-white text-blue-600" : "bg-purple-100 text-purple-700"
                                                )}>
                                                    {pendingAffiliates}
                                                </span>
                                            )}
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    ))}
                </nav>

                {/* ── Admin Profile Footer ────────────────────────────────────── */}
                <div className="p-3 border-t border-gray-100 rounded-b-3xl">
                    <div className="flex items-center p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="relative flex-shrink-0">
                            <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs uppercase">
                                {user?.name?.[0] || 'A'}
                            </div>
                            <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                        </div>
                        <div className="ml-2.5 overflow-hidden flex-1 min-w-0">
                            <p className="text-xs font-semibold text-gray-800 truncate">{user?.name || 'Admin User'}</p>
                            <p className="text-[10px] text-gray-400 truncate">{user?.email || 'admin@lowkeysms.com'}</p>
                        </div>
                        <button
                            onClick={() => {
                                if (window.confirm('Sign out?')) {
                                    localStorage.removeItem('adminToken');
                                    window.location.href = '/';
                                }
                            }}
                            className="ml-1 p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
                            title="Sign Out"
                        >
                            <LogOut className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </aside>
        </>
    );
}
