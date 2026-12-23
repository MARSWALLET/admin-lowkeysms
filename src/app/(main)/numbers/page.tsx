"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Loader2, ArrowRightLeft, PauseCircle, Globe } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PlatformSourceBadge } from "@/components/PlatformSourceBadge";

interface PurchasedNumberUser {
    _id: string;
    name?: string;
    email?: string;
}

interface PurchasedNumberItem {
    _id: string;
    phoneNumber: string;
    countryCode?: string;
    status: string;
    provider: string;
    user?: PurchasedNumberUser | null;
    purchasedAt?: string;
    createdAt?: string;
}

function NumbersContent() {
    const searchParams = useSearchParams();
    const [numbers, setNumbers] = useState<PurchasedNumberItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || searchParams.get("id") || "");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [countryFilter, setCountryFilter] = useState("");
    const [providerFilter, setProviderFilter] = useState("");
    const [sourceFilter, setSourceFilter] = useState("");

    // Sync when searchParams change in URL
    useEffect(() => {
        const query = searchParams.get("search") || searchParams.get("id");
        if (query !== null && query !== searchTerm) {
            setSearchTerm(query);
            setPage(1);
        }
    }, [searchParams]);

    const fetchNumbers = async () => {
        setLoading(true);
        try {
            let url = `/api/admin/numbers?page=${page}&limit=20&search=${searchTerm}`;
            if (countryFilter) url += `&country=${countryFilter}`;
            if (providerFilter) url += `&provider=${providerFilter}`;
            if (sourceFilter) url += `&source=${sourceFilter}`;
            
            const res = await api.get(url);
            if (res.success) {
                setNumbers(res.data);
                setTotalPages(res.pagination.pages);
            }
        } catch (error) {
            console.error("Failed to fetch numbers", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNumbers();
    }, [page, searchTerm, countryFilter, providerFilter, sourceFilter]);

    const handleReassign = async (id: string, currentUserId?: string | null) => {
        const newUserId = prompt("Enter the new User ID or Email to transfer ownership, or leave blank to place on HOLD:");
        if (newUserId === null) return; // User cancelled

        if (newUserId === currentUserId) {
            return alert("Number already belongs to this user.");
        }

        try {
            await api.put(`/api/admin/numbers/${id}/reassign`, { userId: newUserId.trim() || undefined });
            alert(newUserId ? "Number reassigned successfully." : "Number placed on hold.");
            fetchNumbers();
        } catch (error: unknown) {
            alert((error as Error).message || "Failed to update number.");
        }
    };

    const handleSendToPool = async (id: string) => {

        if (!confirm("Are you sure you want to permanently detach this number from its owner and make it a public FREE number?")) return;

        try {
            await api.post(`/api/admin/numbers/${id}/send-to-pool`, {});
            alert("Number successfully moved to the Free Number Pool!");
            fetchNumbers();
        } catch (error: unknown) {
            alert((error as Error).message || "Failed to move number to pool.");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">All Purchased Numbers</h1>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                    <select
                        value={countryFilter}
                        onChange={(e) => { setCountryFilter(e.target.value); setPage(1); }}
                        className="block w-full sm:w-auto rounded-md border-0 py-2 pl-3 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-blue-600 sm:text-sm sm:leading-6 bg-white"
                    >
                        <option value="">All Countries</option>
                        <option value="US">United States (US)</option>
                        <option value="GB">United Kingdom (GB)</option>
                        <option value="CA">Canada (CA)</option>
                        <option value="AU">Australia (AU)</option>
                        <option value="FR">France (FR)</option>
                        <option value="DE">Germany (DE)</option>
                        <option value="NL">Netherlands (NL)</option>
                        <option value="ES">Spain (ES)</option>
                        <option value="IT">Italy (IT)</option>
                    </select>
                    
                    <select
                        value={providerFilter}
                        onChange={(e) => { setProviderFilter(e.target.value); setPage(1); }}
                        className="block w-full sm:w-auto rounded-md border-0 py-2 pl-3 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-blue-600 sm:text-sm sm:leading-6 bg-white capitalize"
                    >
                        <option value="">All Providers</option>
                        <option value="telnyx">Telnyx</option>
                        <option value="twilio">Twilio</option>
                        <option value="sms-activate">SMS Activate</option>
                        <option value="5sim">5SIM</option>
                        <option value="smspool">SMSPool</option>
                    </select>
                    <select
                        value={sourceFilter}
                        onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none"
                    >
                        <option value="">All Sources</option>
                        <option value="web">Web</option>
                        <option value="app">Mobile App</option>
                        <option value="android">Android App</option>
                        <option value="ios">iOS App</option>
                        <option value="api">API</option>
                        <option value="ai">AI</option>
                    </select>

                    <div className="relative w-full sm:max-w-xs">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                            <Search className="h-4 w-4 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            className="block w-full rounded-md border-0 py-2 pl-10 pr-3 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-blue-600 sm:text-sm sm:leading-6 bg-white"
                            placeholder="Search phone number..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setPage(1); // Reset page on search
                            }}
                        />
                    </div>
                </div>
            </div>

            <div className="bg-white shadow-sm ring-1 ring-gray-900/5 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900">Phone Number</th>
                                <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">User / Owner</th>
                                <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Status</th>
                                <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Provider</th>
                                <th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Purchased At</th>
                                <th className="relative py-3.5 pl-3 pr-4 sm:pr-6 text-right">
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 bg-white">
                            {loading && numbers.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-10 text-center text-sm text-gray-500">
                                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-500" />
                                        Loading numbers...
                                    </td>
                                </tr>
                            ) : numbers.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-10 text-center text-sm text-gray-500">
                                        No numbers found.
                                    </td>
                                </tr>
                            ) : (
                                numbers.map((number) => {
                                    const isTarget = (searchParams.get("id") && number._id === searchParams.get("id")) || 
                                                     (searchParams.get("search") && number.phoneNumber.includes(searchParams.get("search")!));
                                    return (
                                        <tr key={number._id} className={cn("hover:bg-gray-50 transition-colors", isTarget && "bg-blue-50/80 font-medium")}>
                                            <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900">
                                                {number.phoneNumber}
                                                {number.countryCode && <span className="ml-2 text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{number.countryCode}</span>}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            {number.user ? (
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-gray-900">{number.user.name || "Unknown"}</span>
                                                    <span className="text-xs text-gray-400">{number.user._id}</span>
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center rounded-md bg-gray-50 px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-500/10">
                                                    System (Held)
                                                </span>
                                            )}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm">
                                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                number.status === 'active' ? 'bg-green-100 text-green-800' :
                                                number.status === 'held' ? 'bg-orange-100 text-orange-800' :
                                                'bg-gray-100 text-gray-800'
                                            }`}>
                                                {number.status.toUpperCase()}
                                            </span>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 capitalize">
                                            {number.provider}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                                            {new Date(number.purchasedAt || number.createdAt || Date.now()).toLocaleString()}
                                        </td>
                                        <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                                            <div className="flex items-center justify-end space-x-2">
                                                <button
                                                    onClick={() => handleReassign(number._id, number.user?._id)}
                                                    className="text-blue-600 hover:text-blue-900 p-1 bg-blue-50 rounded"
                                                    title={number.user ? "Reassign or Hold" : "Assign to User"}
                                                >
                                                    {number.user ? <ArrowRightLeft className="h-4 w-4" /> : <PauseCircle className="h-4 w-4 text-orange-600" />}
                                                </button>
                                                <button
                                                    onClick={() => handleSendToPool(number._id)}
                                                    className="text-purple-600 hover:text-purple-900 p-1 bg-purple-50 rounded"
                                                    title="Send to Free Number Pool"
                                                >
                                                    <Globe className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            }))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
                        <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                            <div>
                                <p className="text-sm text-gray-700">
                                    Page <span className="font-medium">{page}</span> of <span className="font-medium">{totalPages}</span>
                                </p>
                            </div>
                            <div>
                                <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                                    <button
                                        onClick={() => setPage(Math.max(1, page - 1))}
                                        disabled={page === 1}
                                        className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                    >
                                        <span className="sr-only">Previous</span>
                                        &larr;
                                    </button>
                                    <button
                                        onClick={() => setPage(Math.min(totalPages, page + 1))}
                                        disabled={page === totalPages}
                                        className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                    >
                                        <span className="sr-only">Next</span>
                                        &rarr;
                                    </button>
                                </nav>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function NumbersPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading virtual numbers...</p>
            </div>
        }>
            <NumbersContent />
        </Suspense>
    );
}
