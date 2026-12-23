"use client";

import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { GlobalSearchModal } from "@/components/GlobalSearchModal";
import { cn } from "@/lib/utils";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const isWorkspace = pathname?.startsWith("/support") || pathname?.startsWith("/admin-ai");

    // Mobile drawer state
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    // Desktop sidebar visibility (persisted in localStorage)
    const [isDesktopSidebarVisible, setIsDesktopSidebarVisible] = useState(true);

    // Omni-Search command palette modal state
    const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

    // Restore preferences from localStorage on mount
    useEffect(() => {
        try {
            const savedSidebar = localStorage.getItem("lowkeysms_admin_sidebar_visible");
            if (savedSidebar !== null) {
                setIsDesktopSidebarVisible(savedSidebar === "true");
            }
        } catch {
            // LocalStorage fallback
        }
    }, []);

    // Toggle desktop sidebar and save preference
    const handleToggleDesktopSidebar = useCallback(() => {
        setIsDesktopSidebarVisible((prev) => {
            const next = !prev;
            try {
                localStorage.setItem("lowkeysms_admin_sidebar_visible", String(next));
            } catch {}
            return next;
        });
    }, []);

    // Reveal desktop sidebar on edge hover and keep it
    const handleRevealSidebar = useCallback(() => {
        setIsDesktopSidebarVisible(true);
        try {
            localStorage.setItem("lowkeysms_admin_sidebar_visible", "true");
        } catch {}
    }, []);

    // Keyboard shortcuts:
    // Ctrl+K or Cmd+K -> Toggle Omni-Search
    // Ctrl+B or Cmd+B -> Toggle Sidebar
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const isCtrlOrCmd = e.metaKey || e.ctrlKey;
            if (!isCtrlOrCmd) return;

            if (e.key.toLowerCase() === "k") {
                e.preventDefault();
                setIsSearchModalOpen((prev) => !prev);
            } else if (e.key.toLowerCase() === "b") {
                e.preventDefault();
                if (window.innerWidth < 1024) {
                    setIsMobileSidebarOpen((prev) => !prev);
                } else {
                    handleToggleDesktopSidebar();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [handleToggleDesktopSidebar]);

    return (
        <div className="flex h-screen h-[100dvh] overflow-hidden bg-gray-50 relative">
            {/* Desktop Left-Edge Hover Sensor: Invisible edge zone to reveal sidebar on hover */}
            {!isDesktopSidebarVisible && (
                <div
                    onMouseEnter={handleRevealSidebar}
                    className="hidden lg:block fixed left-0 top-0 bottom-0 w-3 z-40"
                    title="Move cursor to left edge to reveal sidebar"
                />
            )}

            {/* Sidebar with responsive mobile drawer & desktop collapse */}
            <Sidebar
                isOpen={isMobileSidebarOpen}
                setIsOpen={setIsMobileSidebarOpen}
                isDesktopVisible={isDesktopSidebarVisible}
                setIsDesktopVisible={(val) => {
                    setIsDesktopSidebarVisible(val);
                    try {
                        localStorage.setItem("lowkeysms_admin_sidebar_visible", String(val));
                    } catch {}
                }}
            />

            {/* Main Content Area */}
            <div className="flex flex-1 flex-col overflow-hidden w-full transition-all duration-300 relative">
                <Header
                    onMenuClick={() => setIsMobileSidebarOpen(true)}
                    onSearchClick={() => setIsSearchModalOpen(true)}
                    isWorkspace={isWorkspace}
                />
                <main
                    className={cn(
                        "flex-1",
                        isWorkspace
                            ? "h-full w-full overflow-hidden p-0 relative"
                            : "overflow-y-auto px-4 sm:px-6 lg:px-8 pb-8 pt-20 sm:pt-20 lg:pt-22"
                    )}
                >
                    {children}
                </main>
            </div>

            {/* Global Omni-Search Command Palette */}
            <GlobalSearchModal
                isOpen={isSearchModalOpen}
                onClose={() => setIsSearchModalOpen(false)}
            />
        </div>
    );
}
