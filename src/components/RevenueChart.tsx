"use client";

import { ResponsiveContainer, XAxis, YAxis, Tooltip, AreaChart, Area, CartesianGrid } from "recharts";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

interface RevenueChartProps {
    data?: any[];
    period?: "7d" | "30d" | "90d";
    onPeriodChange?: (period: "7d" | "30d" | "90d") => void;
    periodTotalNGN?: number;
    periodTotalUSD?: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="rounded-2xl border border-gray-100 bg-white/95 p-3.5 shadow-xl backdrop-blur-md">
                <p className="mb-2 text-xs font-bold text-gray-500">{`Date: ${label}`}</p>
                <div className="space-y-1.5">
                    {payload.map((entry: any, index: number) => {
                        const isNGN = entry.name === 'totalNGN';
                        return (
                            <div key={index} className="flex items-center justify-between gap-4 text-xs font-semibold">
                                <div className="flex items-center gap-1.5">
                                    <div
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: entry.color }}
                                    />
                                    <span className="text-gray-600">{isNGN ? 'Naira (NGN)' : 'US Dollar (USD)'}</span>
                                </div>
                                <span className={cn("font-bold font-mono", isNGN ? "text-emerald-700" : "text-violet-700")}>
                                    {isNGN ? `₦${Number(entry.value).toLocaleString()}` : `$${Number(entry.value).toFixed(2)}`}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }
    return null;
};

export function RevenueChart({ 
    data, 
    period = "30d", 
    onPeriodChange,
    periodTotalNGN,
    periodTotalUSD 
}: RevenueChartProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const chartData = data && data.length > 0 ? data : [];
    const gridStroke = isDark ? "#272b36" : "#f1f5f9";
    const axisStroke = isDark ? "#8b93a7" : "#94a3b8";
    const cursorStroke = isDark ? "#4b5568" : "#cbd5e1";
    const dotStroke = isDark ? "#151821" : "#ffffff";

    const formatNGN = (value: number) => {
        if (value >= 1000000) return `₦${(value / 1000000).toFixed(1)}M`;
        if (value >= 1000) return `₦${(value / 1000).toFixed(0)}k`;
        return `₦${value}`;
    };

    const formatUSD = (value: number) => {
        if (value >= 1000) return `$${(value / 1000).toFixed(1)}k`;
        return `$${value}`;
    };

    return (
        <div className="h-[420px] w-full rounded-2xl bg-white p-6 shadow-2xs border border-gray-200/80 flex flex-col justify-between">
            {/* Header with Title and Period Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-gray-900 tracking-tight">Revenue Trajectory</h3>
                        {periodTotalNGN !== undefined && periodTotalUSD !== undefined && (
                            <span className="hidden xl:inline text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                Period: ₦{Math.round(periodTotalNGN).toLocaleString()} • ${periodTotalUSD.toFixed(2)}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">Daily cash flow breakdown across currencies</p>
                </div>

                <div className="flex items-center gap-3">
                    {/* Currency Legend */}
                    <div className="hidden md:flex items-center gap-3 pr-2 border-r border-gray-200">
                        <div className="flex items-center gap-1.5">
                            <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-100"></div>
                            <span className="text-[11px] font-semibold text-gray-600">NGN</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <div className="h-2.5 w-2.5 rounded-full bg-violet-500 ring-2 ring-violet-100"></div>
                            <span className="text-[11px] font-semibold text-gray-600">USD</span>
                        </div>
                    </div>

                    {/* Period Switcher */}
                    {onPeriodChange && (
                        <div className="flex items-center bg-gray-100 p-0.5 rounded-xl text-xs font-semibold text-gray-600">
                            <button
                                onClick={() => onPeriodChange("7d")}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg transition cursor-pointer",
                                    period === "7d" ? "bg-white text-gray-900 shadow-2xs font-bold" : "hover:text-gray-900"
                                )}
                            >
                                7D
                            </button>
                            <button
                                onClick={() => onPeriodChange("30d")}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg transition cursor-pointer",
                                    period === "30d" ? "bg-white text-gray-900 shadow-2xs font-bold" : "hover:text-gray-900"
                                )}
                            >
                                30D
                            </button>
                            <button
                                onClick={() => onPeriodChange("90d")}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg transition cursor-pointer",
                                    period === "90d" ? "bg-white text-gray-900 shadow-2xs font-bold" : "hover:text-gray-900"
                                )}
                            >
                                90D
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Chart Canvas */}
            <div className="flex-1 w-full min-h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorNGN" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                            </linearGradient>
                            <linearGradient id="colorUSD" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                        <XAxis
                            dataKey="name"
                            stroke={axisStroke}
                            fontSize={11}
                            fontWeight={500}
                            tickLine={false}
                            axisLine={false}
                            dy={10}
                            minTickGap={24}
                        />
                        <YAxis
                            yAxisId="left"
                            stroke="#10b981"
                            fontSize={10}
                            fontWeight={600}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={formatNGN}
                        />
                        <YAxis
                            yAxisId="right"
                            orientation="right"
                            stroke="#8b5cf6"
                            fontSize={10}
                            fontWeight={600}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={formatUSD}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: cursorStroke, strokeWidth: 1, strokeDasharray: '4 4' }} />
                        <Area
                            yAxisId="left"
                            type="monotone"
                            dataKey="totalNGN"
                            stroke="#10b981"
                            strokeWidth={2.5}
                            fillOpacity={1}
                            fill="url(#colorNGN)"
                            activeDot={{ r: 5, strokeWidth: 2, fill: '#10b981', stroke: dotStroke }}
                        />
                        <Area
                            yAxisId="right"
                            type="monotone"
                            dataKey="totalUSD"
                            stroke="#8b5cf6"
                            strokeWidth={2.5}
                            fillOpacity={1}
                            fill="url(#colorUSD)"
                            activeDot={{ r: 5, strokeWidth: 2, fill: '#8b5cf6', stroke: dotStroke }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
