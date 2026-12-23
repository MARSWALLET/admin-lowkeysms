"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Tag, Percent, Activity } from "lucide-react";
import { api } from "@/lib/api";

export default function WhitelabelCouponsPage() {
    const [coupons, setCoupons] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [newCoupon, setNewCoupon] = useState({
        code: "",
        discountPercentage: 10,
        maxUses: "",
        expiresAt: ""
    });

    const fetchCoupons = async () => {
        setIsLoading(true);
        try {
            const res = await api.get(`/api/admin/whitelabel/coupons`);
            setCoupons(res.data || []);
        } catch (error) {
            console.error("Failed to fetch coupons:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchCoupons();
    }, []);

    const handleCreateCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const payload = {
                code: newCoupon.code,
                discountPercentage: newCoupon.discountPercentage,
                ...(newCoupon.maxUses && { maxUses: parseInt(newCoupon.maxUses) }),
                ...(newCoupon.expiresAt && { expiresAt: new Date(newCoupon.expiresAt).toISOString() }),
            };
            await api.post('/api/admin/whitelabel/coupons', payload);
            setIsModalOpen(false);
            setNewCoupon({ code: "", discountPercentage: 10, maxUses: "", expiresAt: "" });
            fetchCoupons();
        } catch (error: any) {
            console.error('Failed to create coupon:', error);
            alert(error.message || 'Failed to create coupon');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteCoupon = async (id: string, code: string) => {
        if (!window.confirm(`Are you sure you want to revoke coupon code "${code}"?`)) return;

        try {
            await api.delete(`/api/admin/whitelabel/coupons/${id}`);
            fetchCoupons();
        } catch (error: any) {
            alert(error.message || 'Failed to delete coupon');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Discount Coupons</h1>
                    <p className="text-sm text-gray-500 mt-1">Manage promotional discount codes for White-Label checkouts.</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="inline-flex items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 shadow-sm transition-colors"
                >
                    <Plus className="mr-2 h-4 w-4" />
                    New Coupon
                </button>
            </div>

            <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-1">
                <div className="relative overflow-x-auto">
                    {isLoading ? (
                        <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                            <Activity className="h-8 w-8 animate-pulse text-blue-500 mb-2" />
                            Loading coupons...
                        </div>
                    ) : coupons.length === 0 ? (
                        <div className="p-12 text-center text-gray-500">
                            No coupons have been created yet.
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm text-gray-600">
                            <thead className="bg-gray-50/80 text-xs uppercase text-gray-500 border-b border-gray-100">
                                <tr>
                                    <th scope="col" className="px-6 py-4 font-semibold">Code</th>
                                    <th scope="col" className="px-6 py-4 font-semibold">Discount</th>
                                    <th scope="col" className="px-6 py-4 font-semibold">Uses</th>
                                    <th scope="col" className="px-6 py-4 font-semibold">Status</th>
                                    <th scope="col" className="px-6 py-4 font-semibold">Expiry</th>
                                    <th scope="col" className="px-6 py-4 font-semibold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {coupons.map((coupon) => {
                                    const isExpired = coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
                                    const maxedOut = coupon.maxUses && coupon.currentUses >= coupon.maxUses;
                                    const active = coupon.isActive && !isExpired && !maxedOut;

                                    return (
                                        <tr key={coupon._id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center">
                                                    <Tag className="h-4 w-4 text-gray-400 mr-2" />
                                                    <span className="font-mono font-bold text-gray-900 tracking-wide">{coupon.code}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center text-emerald-600 font-bold">
                                                    <Percent className="h-3.5 w-3.5 mr-1" />
                                                    {coupon.discountPercentage}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-medium text-gray-700">
                                                {coupon.currentUses} {coupon.maxUses ? `/ ${coupon.maxUses}` : 'uses'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold
                                                    ${active ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                                    {active ? 'Active' : isExpired ? 'Expired' : maxedOut ? 'Depleted' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-500">
                                                {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString() : 'Never'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => handleDeleteCoupon(coupon._id, coupon.code)}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-transparent shadow-sm hover:border-red-100 hover:shadow-md"
                                                    title="Revoke / Delete"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Create Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100">
                            <h3 className="text-lg font-bold text-gray-900">Create New Coupon</h3>
                        </div>
                        <form onSubmit={handleCreateCoupon} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Coupon Code</label>
                                <input
                                    type="text"
                                    required
                                    value={newCoupon.code}
                                    onChange={e => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                                    placeholder="e.g. SUMMER50"
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-mono font-bold text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Discount Percentage (%)</label>
                                <input
                                    type="number"
                                    required
                                    min="1"
                                    max="100"
                                    value={newCoupon.discountPercentage}
                                    onChange={e => setNewCoupon({ ...newCoupon, discountPercentage: parseInt(e.target.value) || 0 })}
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Max Uses (Optional)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={newCoupon.maxUses}
                                        onChange={e => setNewCoupon({ ...newCoupon, maxUses: e.target.value })}
                                        placeholder="Unlimited"
                                        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Expiry Date (Optional)</label>
                                    <input
                                        type="date"
                                        value={newCoupon.expiresAt}
                                        onChange={e => setNewCoupon({ ...newCoupon, expiresAt: e.target.value })}
                                        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    />
                                </div>
                            </div>

                            <div className="pt-4 flex items-center justify-end space-x-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="px-6 py-2 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50"
                                >
                                    {isSubmitting ? 'Creating...' : 'Create Coupon'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
