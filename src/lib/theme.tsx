"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type AdminTheme = "light" | "dark";

export const ADMIN_THEME_KEY = "lowkeysms_admin_theme";

type ThemeContextValue = {
    theme: AdminTheme;
    setTheme: (theme: AdminTheme) => void;
    toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
    theme: "light",
    setTheme: () => {},
    toggleTheme: () => {}
});

export function applyAdminTheme(theme: AdminTheme) {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    try {
        localStorage.setItem(ADMIN_THEME_KEY, theme);
    } catch {
        // ignore quota / private mode
    }
}

export function readStoredAdminTheme(): AdminTheme {
    try {
        return localStorage.getItem(ADMIN_THEME_KEY) === "dark" ? "dark" : "light";
    } catch {
        return "light";
    }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setThemeState] = useState<AdminTheme>("light");

    useEffect(() => {
        const stored = readStoredAdminTheme();
        setThemeState(stored);
        applyAdminTheme(stored);
    }, []);

    const setTheme = useCallback((next: AdminTheme) => {
        setThemeState(next);
        applyAdminTheme(next);
    }, []);

    const toggleTheme = useCallback(() => {
        setTheme(theme === "dark" ? "light" : "dark");
    }, [setTheme, theme]);

    const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    return useContext(ThemeContext);
}
