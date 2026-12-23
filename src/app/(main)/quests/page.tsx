"use client";

import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import { Plus, Search, ArrowLeft, Gamepad2 } from "lucide-react";
import { QuestModal } from "./components/QuestModal";
import { cn } from "@/lib/utils";

export default function QuestsPage() {
    const [quests, setQuests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingQuest, setEditingQuest] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
    const [rewardFilter, setRewardFilter] = useState<string>("all");

    const fetchQuests = async () => {
        try {
            setLoading(true);
            const res = await api.get("/api/admin/quests");
            const list = res.quests || res.data?.quests || (Array.isArray(res) ? res : []);
            setQuests(list);
        } catch (error: any) {
            console.error("Failed to fetch quests:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQuests();
    }, []);

    const handleToggleActive = async (quest: any) => {
        const nextStatus = !quest.isActive;
        setQuests((prev) => prev.map((q) => (q._id === quest._id ? { ...q, isActive: nextStatus } : q)));
        try {
            await api.put(`/api/admin/quests/${quest._id}`, { isActive: nextStatus });
        } catch {
            fetchQuests();
        }
    };

    const handleToggleAutoActivate = async (quest: any) => {
        const nextStatus = !quest.autoActivate;
        setQuests((prev) => prev.map((q) => (q._id === quest._id ? { ...q, autoActivate: nextStatus } : q)));
        try {
            await api.put(`/api/admin/quests/${quest._id}`, { autoActivate: nextStatus });
        } catch {
            fetchQuests();
        }
    };

    const handleDelete = async (quest: any) => {
        if (!window.confirm(`Delete "${quest.title}"?`)) return;
        try {
            await api.delete(`/api/admin/quests/${quest._id}`);
            setQuests((prev) => prev.filter((q) => q._id !== quest._id));
        } catch (error: any) {
            console.error("Failed to delete quest:", error);
        }
    };

    const openEdit = (quest: any) => {
        setEditingQuest(quest);
        setIsModalOpen(true);
    };

    const openCreate = () => {
        setEditingQuest(null);
        setIsModalOpen(true);
    };

    const onModalClose = (refresh: boolean) => {
        setIsModalOpen(false);
        setEditingQuest(null);
        if (refresh) fetchQuests();
    };

    const activeCount = useMemo(() => quests.filter((q) => q.isActive).length, [quests]);

    const filteredQuests = useMemo(() => {
        return quests.filter((quest) => {
            const matchesStatus =
                statusFilter === "all" ||
                (statusFilter === "active" && quest.isActive) ||
                (statusFilter === "inactive" && !quest.isActive);
            const matchesReward = rewardFilter === "all" || quest.rewardType === rewardFilter;
            const q = searchQuery.toLowerCase().trim();
            const matchesSearch =
                !q ||
                quest.title?.toLowerCase().includes(q) ||
                quest.description?.toLowerCase().includes(q) ||
                quest._id?.toLowerCase().includes(q) ||
                quest.requirementType?.toLowerCase().includes(q);
            return matchesStatus && matchesReward && matchesSearch;
        });
    }, [quests, searchQuery, statusFilter, rewardFilter]);

    const formatRequirement = (type: string, target: number) => {
        switch (type) {
            case "total_spend":
                return `Spend ${Number(target).toLocaleString()}`;
            case "login_giveaway":
                return "Login / Signup giveaway";
            case "manual_whatsapp_submission":
                return "WhatsApp proof submission";
            case "deposit_milestone":
                return `Deposit ${Number(target).toLocaleString()}`;
            case "specific_service_purchases":
                return `Buy ${target} numbers`;
            case "active_referrals":
                return `Refer ${target} active users`;
            default:
                return `${type} (${target})`;
        }
    };

    const formatReward = (quest: any) => {
        if (quest.rewardType === "free_number") {
            const svc = typeof quest.rewardValue === "object" ? quest.rewardValue.service : "Number";
            const country = typeof quest.rewardValue === "object" ? quest.rewardValue.country : "";
            return `Free ${svc}${country ? ` (${country})` : ""}`;
        }
        if (quest.rewardType === "free_proxy") return `Free Proxy (${quest.rewardValue || 1})`;
        if (quest.rewardType === "coupon") return "Offer coupon";
        if (quest.rewardType === "offer_unlock") return "Offer unlock";
        const isUSD = quest.rewardCurrency === "USD";
        const num = Number(quest.rewardValue || 0);
        return isUSD ? `$${num.toFixed(2)}` : `₦${num.toLocaleString()}`;
    };

    if (loading && quests.length === 0) {
        return <div className="p-8 text-center text-gray-500">Loading quests...</div>;
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    {isModalOpen && (
                        <button type="button" onClick={() => onModalClose(false)} className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 cursor-pointer">
                            <ArrowLeft className="h-4 w-4" /> Back to quests
                        </button>
                    )}
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        {isModalOpen ? (editingQuest ? "Edit quest" : "Create quest") : "Quests"}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {isModalOpen
                            ? "Set requirements, rewards, coupon or offer unlock, then save."
                            : "Configure spend milestones, giveaways, and unlockable rewards."}
                    </p>
                </div>
                {!isModalOpen && (
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
                    >
                        <Plus className="mr-2 h-4 w-4" /> Create Quest
                    </button>
                )}
            </div>

            {isModalOpen ? (
                <QuestModal quest={editingQuest} onClose={onModalClose} />
            ) : (
                <>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search quest title, description, or ID..."
                                className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm outline-none"
                            />
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {[
                                { key: "all", label: `All (${quests.length})` },
                                { key: "active", label: `Active (${activeCount})` },
                                { key: "inactive", label: `Inactive (${quests.length - activeCount})` }
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.key as any)}
                                    className={cn(
                                        "px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors",
                                        statusFilter === tab.key ? "bg-gray-900 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                            <select
                                value={rewardFilter}
                                onChange={(e) => setRewardFilter(e.target.value)}
                                className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-gray-700 outline-none"
                            >
                                <option value="all">All rewards</option>
                                <option value="wallet_balance">Wallet balance</option>
                                <option value="free_number">Free number</option>
                                <option value="free_proxy">Free proxy</option>
                                <option value="coupon">Offer coupon</option>
                                <option value="offer_unlock">Offer unlock</option>
                            </select>
                        </div>
                    </div>

                    <div className="rounded-2xl bg-white overflow-x-auto">
                        <table className="min-w-full">
                            <thead className="text-xs uppercase text-gray-400">
                                <tr>
                                    <th className="px-6 py-3 text-left font-medium">Quest</th>
                                    <th className="px-6 py-3 text-left font-medium">Requirement</th>
                                    <th className="px-6 py-3 text-left font-medium">Reward</th>
                                    <th className="px-6 py-3 text-left font-medium">Claim</th>
                                    <th className="px-6 py-3 text-left font-medium">Status</th>
                                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredQuests.map((quest) => (
                                    <tr key={quest._id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 text-sm max-w-sm">
                                            <div className="font-medium text-gray-900">{quest.title}</div>
                                            {quest.description && (
                                                <div className="text-xs text-gray-400 line-clamp-1 mt-0.5">{quest.description}</div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-700">
                                            {formatRequirement(quest.requirementType, quest.requirementTarget)}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-medium text-gray-900">
                                            {formatReward(quest)}
                                        </td>
                                        <td className="px-6 py-4 text-sm">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleAutoActivate(quest)}
                                                className={cn(
                                                    "px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer",
                                                    quest.autoActivate ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"
                                                )}
                                            >
                                                {quest.autoActivate ? "Auto-claim" : "Manual"}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleActive(quest)}
                                                className={cn(
                                                    "px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer",
                                                    quest.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"
                                                )}
                                            >
                                                {quest.isActive ? "Live" : "Off"}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 text-right text-sm whitespace-nowrap space-x-3">
                                            <button type="button" onClick={() => openEdit(quest)} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                                Edit
                                            </button>
                                            <button type="button" onClick={() => handleDelete(quest)} className="text-red-600 font-semibold hover:underline cursor-pointer">
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {filteredQuests.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-500">
                                            <Gamepad2 className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                                            No quests match your filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
