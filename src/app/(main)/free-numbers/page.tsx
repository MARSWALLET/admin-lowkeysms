"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Loader2, Globe } from "lucide-react";
import { api } from "@/lib/api";

interface FreeNumberItem {
    _id: string;
    phoneNumber: string;
    countryCode?: string;
    countryName?: string;
    status?: string;
    provider?: string;
    createdAt?: string;
}

interface FreeNumberGroup {
    countryCode: string;
    countryName?: string;
    numbers: FreeNumberItem[];
}

export default function FreeNumbersPage() {
    const [groupedNumbers, setGroupedNumbers] = useState<FreeNumberGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [newPhone, setNewPhone] = useState("");

    const fetchNumbers = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/api/admin/free-numbers`);
            if (res.success) {
                const nums: FreeNumberItem[] = (res.numbers || []) as FreeNumberItem[];
                
                // Group by country
                const grouped = nums.reduce((acc: Record<string, FreeNumberGroup>, num: FreeNumberItem) => {
                    const countryCode = num.countryCode || 'US';
                    if (!acc[countryCode]) {
                        acc[countryCode] = {
                            countryCode: countryCode,
                            countryName: num.countryName || countryCode,
                            numbers: []
                        };
                    }
                    acc[countryCode].numbers.push(num);
                    return acc;
                }, {});

                setGroupedNumbers(Object.values(grouped));
            }
        } catch (error) {
            console.error("Failed to fetch free numbers", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNumbers();
    }, []);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPhone) return;

        setIsAdding(true);
        try {
            await api.post(`/api/admin/free-numbers`, { phoneNumber: newPhone });
            alert("Number purchased and added to pool successfully!");
            setNewPhone("");
            fetchNumbers();
        } catch (error: any) {
            alert(error.message || "Failed to add number.");
        } finally {
            setIsAdding(false);
        }
    };

    const handleRemove = async (id: string, phone: string) => {
        if (!confirm(`Are you sure you want to permanently delete and release ${phone} from Telnyx?`)) return;

        try {
            await api.delete(`/api/admin/free-numbers/${id}`);
            alert("Number removed and released.");
            fetchNumbers();
        } catch (error: any) {
            alert(error.message || "Failed to remove number.");
        }
    };

    const handleReassign = async (id: string, phone: string) => {
        const userId = prompt(`Enter User ID or Email to assign ${phone} to:`);
        if (!userId) return;

        try {
            await api.put(`/api/admin/free-numbers/${id}/reassign`, { userId: userId.trim() });
            alert("Number successfully assigned to user!");
            fetchNumbers();
        } catch (error: any) {
            alert(error.message || "Failed to reassign number.");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Free Number Pool</h1>
                    <p className="text-sm text-gray-500 mt-1">Manage public numbers available for anyone to use.</p>
                </div>
            </div>

            {/* Add New Number Form */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Add Number to Pool</h3>
                <form onSubmit={handleAdd} className="flex gap-3 max-w-lg">
                    <input
                        type="text"
                        placeholder="e.g. +1234567890"
                        className="flex-1 rounded-md border-0 py-2 px-3 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-blue-600 sm:text-sm sm:leading-6 bg-white"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        required
                    />
                    <button
                        type="submit"
                        disabled={isAdding || !newPhone}
                        className="inline-flex items-center gap-x-2 rounded-md bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50"
                    >
                        {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        Add Number
                    </button>
                </form>
                <p className="text-xs text-gray-500 mt-2">
                    Note: This will instantly purchase the number from Telnyx using the main account balance.
                </p>
            </div>

            {/* List by Country */}
            {loading ? (
                <div className="flex justify-center p-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                </div>
            ) : groupedNumbers.length === 0 ? (
                <div className="text-center p-12 bg-white rounded-xl shadow-sm border border-gray-200">
                    <Globe className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-sm font-medium text-gray-900">No Free Numbers</h3>
                    <p className="text-sm text-gray-500 mt-1">Add a number above to start building the public pool.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {groupedNumbers.map((group) => (
                        <div key={group.countryCode} className="bg-white shadow-sm ring-1 ring-gray-900/5 rounded-xl overflow-hidden">
                            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                                    <span className="text-2xl">{group.countryCode === 'US' ? '🇺🇸' : group.countryCode === 'GB' ? '🇬🇧' : '🌐'}</span>
                                    {group.countryName}
                                    <span className="ml-2 inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                                        {group.numbers.length} {group.numbers.length === 1 ? 'Number' : 'Numbers'}
                                    </span>
                                </h3>
                            </div>
                            <ul className="divide-y divide-gray-100">
                                {group.numbers.map((num) => (
                                    <li key={num._id} className="flex items-center justify-between gap-x-6 py-4 px-4 sm:px-6 hover:bg-gray-50">
                                        <div className="min-w-0">
                                            <div className="flex items-start gap-x-3">
                                                <p className="text-sm font-semibold leading-6 text-gray-900">{num.phoneNumber}</p>
                                                <p className={`rounded-md whitespace-nowrap mt-0.5 px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                                                    num.status === 'active' ? 'text-green-700 bg-green-50 ring-green-600/20' : 'text-gray-600 bg-gray-50 ring-gray-500/10'
                                                }`}>
                                                    {num.status}
                                                </p>
                                            </div>
                                            <div className="mt-1 flex items-center gap-x-2 text-xs leading-5 text-gray-500">
                                                <p className="truncate">Added {num.createdAt ? new Date(num.createdAt).toLocaleDateString() : 'recently'}</p>
                                                <svg viewBox="0 0 2 2" className="h-0.5 w-0.5 fill-current">
                                                    <circle cx={1} cy={1} r={1} />
                                                </svg>
                                                <p>Provider: <span className="capitalize">{num.provider || 'telnyx'}</span></p>
                                            </div>
                                        </div>
                                        <div className="flex flex-none items-center gap-x-4">
                                            <button
                                                onClick={() => handleReassign(num._id, num.phoneNumber)}
                                                className="rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold text-blue-600 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-blue-50 mr-2"
                                            >
                                                Assign to User
                                            </button>
                                            <button
                                                onClick={() => handleRemove(num._id, num.phoneNumber)}
                                                className="rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold text-red-600 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-red-50"
                                            >
                                                Delete & Release
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
