"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme, type AdminTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS: { id: AdminTheme; label: string; hint: string; icon: typeof Sun }[] = [
    { id: "light", label: "Light", hint: "Bright workspace", icon: Sun },
    { id: "dark", label: "Dark", hint: "Low-light workspace", icon: Moon }
];

export function AppearancePicker() {
    const { theme, setTheme } = useTheme();

    return (
        <div className="bg-gray-50 p-4 rounded-md border border-gray-200">
            <h4 className="text-md font-medium text-gray-900">Appearance</h4>
            <p className="mt-1 text-sm text-gray-500">
                Switch the admin between light and dark. This is saved on this browser only.
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const selected = theme === option.id;
                    return (
                        <button
                            key={option.id}
                            type="button"
                            onClick={() => setTheme(option.id)}
                            aria-pressed={selected}
                            className={cn(
                                "flex items-start gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer",
                                selected
                                    ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/20"
                                    : "border-gray-200 bg-white hover:border-gray-300"
                            )}
                        >
                            <span
                                className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border shrink-0"
                                style={
                                    option.id === "dark"
                                        ? { backgroundColor: "#0b0d12", color: "#f8fafc", borderColor: "#2a3040" }
                                        : { backgroundColor: "#ffffff", color: "#374151", borderColor: "#e5e7eb" }
                                }
                            >
                                <Icon size={16} />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-sm font-semibold text-gray-900">{option.label}</span>
                                <span className="block text-xs text-gray-500 mt-0.5">{option.hint}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
