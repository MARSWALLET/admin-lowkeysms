"use client";

import { useEffect, useState } from "react";
import { Check, X, ShieldAlert, Trash2 } from "lucide-react";
import { api } from "@/lib/api";

export default function DeletionRequestsPage() {
    const [requests, setRequests] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchRequests = async () => {
        setIsLoading(true);
        try {
            const data = await api.get('/api/admin/users/deletion-requests');
            setRequests(data || []);
        } catch (error) {
            console.error("Failed to fetch deletion requests:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchRequests();
    }, []);

    const handleApprove = async (id: string) => {
        if (!confirm("Are you sure you want to approve this soft deletion? The user will be banned and unable to log in.")) return;
        try {
            await api.post(`/api/admin/users/${id}/approve-deletion`, {});
            alert("Deletion approved successfully.");
            fetchRequests();
        } catch (error: any) {
            alert(error.response?.data?.message || "Error approving deletion.");
        }
    };

    const handleReject = async (id: string) => {
        if (!confirm("Are you sure you want to reject this request? The user's account will remain active.")) return;
        try {
            await api.post(`/api/admin/users/${id}/reject-deletion`, {});
            alert("Deletion rejected successfully.");
            fetchRequests();
        } catch (error: any) {
            alert(error.response?.data?.message || "Error rejecting deletion.");
        }
    };

    const handleHardDelete = async (id: string) => {
        if (!confirm("WARNING: Are you absolutely sure you want to PERMANENTLY DELETE this user and all their related data from the database? This action CANNOT be undone.")) return;
        try {
            await api.delete(`/api/admin/users/${id}`);
            alert("User permanently deleted.");
            fetchRequests();
        } catch (error: any) {
            alert(error.response?.data?.message || "Error permanently deleting user.");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Deletion Requests</h1>
                    <p className="mt-1 text-sm text-gray-500">Manage user account deletion requests and AI soft-delete requests.</p>
                </div>
            </div>

            <div className="rounded-2xl bg-white shadow-sm p-1">
                <div className="relative overflow-x-auto">
                    {isLoading ? (
                        <div className="p-8 text-center text-gray-500">Loading requests...</div>
                    ) : requests.length === 0 ? (
                        <div className="p-12 text-center">
                            <ShieldAlert className="mx-auto h-12 w-12 text-gray-300" />
                            <h3 className="mt-2 text-sm font-semibold text-gray-900">No pending requests</h3>
                            <p className="mt-1 text-sm text-gray-500">There are no pending account deletion requests to review.</p>
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm text-gray-500">
                            <thead className="bg-gray-50/50 text-xs uppercase text-gray-700">
                                <tr>
                                    <th scope="col" className="px-6 py-3 font-medium">User</th>
                                    <th scope="col" className="px-6 py-3 font-medium">Source</th>
                                    <th scope="col" className="px-6 py-3 font-medium">Reason</th>
                                    <th scope="col" className="px-6 py-3 font-medium">Requested At</th>
                                    <th scope="col" className="px-6 py-3 font-medium text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {requests.map((user) => (
                                    <tr key={user._id} className="hover:bg-gray-50/50 border-t border-gray-100">
                                        <td className="px-6 py-4">
                                            <div className="font-medium text-gray-900">{user.name}</div>
                                            <div className="text-xs text-gray-500">{user.email}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {user.accountDeletion?.status === 'admin_requested' ? (
                                                <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700 ring-1 ring-inset ring-purple-700/10">
                                                    AI Requested
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center rounded-md bg-yellow-50 px-2 py-1 text-xs font-medium text-yellow-800 ring-1 ring-inset ring-yellow-600/20">
                                                    User Requested
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 max-w-xs truncate" title={user.accountDeletion?.reason}>
                                            {user.accountDeletion?.reason || 'No reason provided'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {user.accountDeletion?.requestedAt ? new Date(user.accountDeletion.requestedAt).toLocaleDateString() : 'Unknown'}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex justify-end space-x-2">
                                                <button
                                                    onClick={() => handleApprove(user._id)}
                                                    className="inline-flex items-center rounded bg-green-50 px-2 py-1 text-xs font-semibold text-green-700 hover:bg-green-100"
                                                >
                                                    <Check className="mr-1 h-3 w-3" /> Approve
                                                </button>
                                                <button
                                                    onClick={() => handleReject(user._id)}
                                                    className="inline-flex items-center rounded bg-gray-50 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                                                >
                                                    <X className="mr-1 h-3 w-3" /> Reject
                                                </button>
                                                <button
                                                    onClick={() => handleHardDelete(user._id)}
                                                    className="inline-flex items-center rounded bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700 ml-2"
                                                >
                                                    <Trash2 className="mr-1 h-3 w-3" /> Hard Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
