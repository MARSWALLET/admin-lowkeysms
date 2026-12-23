import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface StatCardProps {
    label: string;
    value: string;
    change?: string;
    trend?: "up" | "down" | "neutral";
    icon: LucideIcon;
    iconBg?: string;
    iconColor?: string;
    subtext?: string;
    href?: string;
}

export function StatCard({ 
    label, 
    value, 
    change, 
    trend, 
    icon: Icon,
    iconBg = "bg-indigo-50",
    iconColor = "text-indigo-600",
    subtext,
    href
}: StatCardProps) {
    const Content = (
        <div className={cn(
            "rounded-2xl bg-white p-5 shadow-2xs border border-gray-200/80 transition-all duration-200 overflow-hidden flex flex-col justify-between h-full",
            href && "hover:shadow-md hover:border-indigo-300 cursor-pointer group"
        )}>
            <div>
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate">{label}</span>
                    <span className={cn("rounded-xl p-2.5 shadow-2xs transition-transform duration-200 shrink-0", iconBg, iconColor, href && "group-hover:scale-105")}>
                        <Icon className="h-4 w-4" />
                    </span>
                </div>
                
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1.5">
                    <p className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight leading-none break-all">{value}</p>
                    {change && (
                        <span
                            className={cn(
                                "text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap",
                                trend === "up" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : 
                                trend === "down" ? "bg-rose-50 text-rose-700 border-rose-200" : 
                                "bg-gray-50 text-gray-600 border-gray-200"
                            )}
                        >
                            {change}
                        </span>
                    )}
                </div>
            </div>

            {subtext && (
                <p className="text-[11px] text-gray-400 mt-2 font-medium truncate" title={subtext}>
                    {subtext}
                </p>
            )}
        </div>
    );

    if (href) {
        return <Link href={href} className="block h-full">{Content}</Link>;
    }

    return Content;
}
