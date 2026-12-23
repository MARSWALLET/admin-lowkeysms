"use client";

import { Bell, Search, Menu } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export function Header({
    onMenuClick,
    onSearchClick,
    isWorkspace = false,
}: {
    onMenuClick: () => void;
    onSearchClick?: () => void;
    isWorkspace?: boolean;
}) {
    return (
        <>
            {/* Floating Mobile Hamburger Button (Only on mobile < lg) */}
            <div className="fixed top-3 sm:top-3.5 left-3.5 sm:left-4 z-40 flex lg:hidden">
                <button
                    onClick={onMenuClick}
                    className="p-2 sm:p-2.5 rounded-full bg-white/95 backdrop-blur-md shadow-md border border-gray-200/80 text-gray-700 hover:bg-white flex transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    aria-label="Open menu"
                >
                    <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </button>
            </div>

            {/* Floating Top-Right Controls — hidden on full-screen workspaces like /admin-ai and /support */}
            {!isWorkspace && (
                <div className="fixed top-3 sm:top-3.5 right-3.5 sm:right-6 z-40 flex items-center gap-2 sm:gap-2.5 pointer-events-auto">
                    {/* Floating 'Show Search' Pill */}
                    <button
                        onClick={onSearchClick}
                        className="flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-white/95 backdrop-blur-md shadow-md border border-gray-200/80 hover:bg-white text-xs font-semibold text-gray-700 hover:text-blue-600 hover:border-blue-200 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer group"
                        title="Open Omni-Search (Ctrl+K)"
                        aria-label="Show Search"
                    >
                        <Search className="h-3.5 w-3.5 text-blue-600 group-hover:scale-110 transition-transform flex-shrink-0" />
                        <span className="hidden xs:inline sm:inline">Show Search</span>
                        <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold text-gray-400 bg-gray-100 border border-gray-200 rounded">
                            Ctrl K
                        </kbd>
                    </button>

                    <ThemeToggle />

                    {/* Floating Bell Icon */}
                    <button
                        className="p-2 sm:p-2.5 rounded-full bg-white/95 backdrop-blur-md shadow-md border border-gray-200/80 hover:bg-white text-gray-600 hover:text-blue-600 transition-all hover:scale-[1.03] active:scale-95 cursor-pointer"
                        title="Notifications"
                        aria-label="Notifications"
                    >
                        <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                    </button>
                </div>
            )}
        </>
    );
}
