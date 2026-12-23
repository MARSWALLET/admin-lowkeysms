"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === "dark";

    return (
        <button
            type="button"
            onClick={toggleTheme}
            className={cn(
                "p-2 sm:p-2.5 rounded-full bg-white/95 backdrop-blur-md shadow-md border border-gray-200/80 hover:bg-white text-gray-600 hover:text-blue-600 transition-all hover:scale-[1.03] active:scale-95 cursor-pointer",
                className
            )}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
            {isDark ? <Sun className="h-4 w-4 sm:h-4.5 sm:w-4.5" /> : <Moon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />}
        </button>
    );
}
