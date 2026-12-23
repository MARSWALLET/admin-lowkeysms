"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
    Key,
    CheckCircle,
    XCircle,
    Search,
    Clock,
    Shield,
    Sparkles,
    Copy,
    Check,
    Eye,
    EyeOff,
    Sliders,
    Trash2,
    Plus,
    AlertCircle,
    RefreshCw,
    ExternalLink,
    UserCheck,
    Activity,
    ChevronLeft,
    ChevronRight,
    Lock,
    X,
    Coins,
    FileText
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────────────

interface ApiKeyItem {
    _id: string;
    user?: {
        _id: string;
        name: string;
        email: string;
        balance?: number;
        balances?: {
            ngn?: number;
            usd?: number;
            credits?: number;
        };
        apiTier?: string;
        developerStatus?: string;
    };
    key: string;
    name: string;
    isActive: boolean;
    lastUsedAt?: string;
    usageCount: number;
    rateLimit?: {
        requestsPerHour?: number;
        requestsPerDay?: number;
    };
    permissions?: {
        canPurchaseNumbers?: boolean;
        canPurchaseEsim?: boolean;
        canAccessOTP?: boolean;
        canCheckBalance?: boolean;
        canViewHistory?: boolean;
    };
    createdAt: string;
    expiresAt?: string;
}

interface DeveloperRequest {
    _id: string;
    name: string;
    email: string;
    developerUseCase?: string;
    developerStatus: string;
    createdAt: string;
    balance?: number;
    balances?: {
        ngn?: number;
        usd?: number;
        credits?: number;
    };
}

interface ApiStats {
    totalKeys: number;
    activeKeys: number;
    inactiveKeys: number;
    totalUsage: number;
    pendingRequests: number;
    approvedDevelopers: number;
}

function ApiKeysContent() {
    const searchParams = useSearchParams();
    const [activeTab, setActiveTab] = useState<"active" | "requests">("active");
    const [isLoading, setIsLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [isAutoReviewing, setIsAutoReviewing] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    // Stats
    const [stats, setStats] = useState<ApiStats>({
        totalKeys: 0,
        activeKeys: 0,
        inactiveKeys: 0,
        totalUsage: 0,
        pendingRequests: 0,
        approvedDevelopers: 0
    });

    // Active Keys State
    const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState<string>(searchParams.get("search") || searchParams.get("id") || "");
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalKeysCount, setTotalKeysCount] = useState<number>(0);

    // Key Visibility Toggle & Copy
    const [revealedKeys, setRevealedKeys] = useState<{ [id: string]: boolean }>({});
    const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

    // Sync when searchParams change in URL
    useEffect(() => {
        const q = searchParams.get("search") || searchParams.get("id");
        if (q !== null && q !== searchQuery) {
            setSearchQuery(q);
            setCurrentPage(1);
        }
    }, [searchParams]);

    // Auto-reveal matching key
    useEffect(() => {
        const targetId = searchParams.get("id");
        if (targetId && apiKeys.length > 0) {
            setRevealedKeys(prev => ({ ...prev, [targetId]: true }));
        }
    }, [searchParams, apiKeys]);

    // Requests State
    const [requests, setRequests] = useState<DeveloperRequest[]>([]);
    const [requestSearch, setRequestSearch] = useState<string>("");

    // Modals
    const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
    const [editingKey, setEditingKey] = useState<ApiKeyItem | null>(null);
    const [viewingRequest, setViewingRequest] = useState<DeveloperRequest | null>(null);
    const [keyToDelete, setKeyToDelete] = useState<ApiKeyItem | null>(null);
    const [newlyCreatedKey, setNewlyCreatedKey] = useState<{ name: string; key: string } | null>(null);

    // Issue Key Form State
    const [userSearchText, setUserSearchText] = useState("");
    const [userSearchResults, setUserSearchResults] = useState<any[]>([]);
    const [selectedUser, setSelectedUser] = useState<any | null>(null);
    const [isSearchingUsers, setIsSearchingUsers] = useState(false);
    const [newKeyName, setNewKeyName] = useState("Production API Key");
    const [newKeyRateLimit, setNewKeyRateLimit] = useState({ requestsPerHour: 100, requestsPerDay: 1000 });
    const [newKeyPermissions, setNewKeyPermissions] = useState({
        canPurchaseNumbers: true,
        canPurchaseEsim: true,
        canAccessOTP: true,
        canCheckBalance: true,
        canViewHistory: true
    });

    // Request Decision State
    const [decisionModal, setDecisionModal] = useState<{
        request: DeveloperRequest;
        type: "approve" | "reject";
    } | null>(null);
    const [approvalTier, setApprovalTier] = useState<string>("free");
    const [rejectionReason, setRejectionReason] = useState<string>("");

    // Auto-clear feedback banner
    useEffect(() => {
        if (feedback) {
            const timer = setTimeout(() => setFeedback(null), 6000);
            return () => clearTimeout(timer);
        }
    }, [feedback]);

    // ── Fetch Functions ───────────────────────────────────────────────────────

    const fetchStats = useCallback(async () => {
        try {
            const res = await api.get("/api/admin/api-keys/stats");
            if (res.success && res.stats) {
                setStats(res.stats);
            }
        } catch (err) {
            console.error("fetchStats error:", err);
        }
    }, []);

    const fetchApiKeys = useCallback(async () => {
        try {
            setIsLoading(true);
            const statusParam = statusFilter !== "all" ? `&status=${statusFilter}` : "";
            const searchParam = searchQuery.trim() ? `&search=${encodeURIComponent(searchQuery.trim())}` : "";
            const res = await api.get(`/api/admin/api-keys?page=${currentPage}&limit=20${statusParam}${searchParam}`);
            if (res.success || Array.isArray(res.apiKeys)) {
                setApiKeys(res.apiKeys || []);
                setTotalPages(res.totalPages || 1);
                setTotalKeysCount(res.total || 0);
            }
        } catch (err: any) {
            console.error("fetchApiKeys error:", err);
            setFeedback({ type: "error", message: err.message || "Failed to load API keys" });
        } finally {
            setIsLoading(false);
        }
    }, [currentPage, statusFilter, searchQuery]);

    const fetchRequests = useCallback(async () => {
        try {
            setIsLoading(true);
            const res = await api.get("/api/admin/api-keys/requests");
            const data = Array.isArray(res) ? res : (res.requests || []);
            setRequests(data);
        } catch (err: any) {
            console.error("fetchRequests error:", err);
            setFeedback({ type: "error", message: err.message || "Failed to load requests" });
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Load data upon tab change
    useEffect(() => {
        fetchStats();
        if (activeTab === "active") {
            fetchApiKeys();
        } else {
            fetchRequests();
        }
    }, [activeTab, fetchStats, fetchApiKeys, fetchRequests]);

    // Search user for Issue Key Modal
    useEffect(() => {
        if (!userSearchText.trim() || userSearchText.length < 2) {
            setUserSearchResults([]);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                setIsSearchingUsers(true);
                const res = await api.get(`/api/admin/users?search=${encodeURIComponent(userSearchText.trim())}&limit=5`);
                setUserSearchResults(res.users || []);
            } catch (err) {
                console.error("Search user error:", err);
            } finally {
                setIsSearchingUsers(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [userSearchText]);

    // ── Key Actions ──────────────────────────────────────────────────────────

    const handleCopy = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedKeyId(id);
        setTimeout(() => setCopiedKeyId(null), 2000);
    };

    const toggleRevealKey = (id: string) => {
        setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const toggleKeyStatus = async (keyItem: ApiKeyItem) => {
        const nextStatus = !keyItem.isActive;
        if (!confirm(`Are you sure you want to ${nextStatus ? "activate" : "deactivate"} this API key?`)) return;

        setIsActionLoading(true);
        try {
            const res = await api.put(`/api/admin/api-keys/${keyItem._id}`, { status: nextStatus ? "active" : "inactive" });
            if (res.success || res.apiKey) {
                setFeedback({
                    type: "success",
                    message: `API key "${keyItem.name}" is now ${nextStatus ? "Active" : "Inactive"}`
                });
                fetchApiKeys();
                fetchStats();
            }
        } catch (err: any) {
            console.error("toggleKeyStatus error:", err);
            setFeedback({ type: "error", message: err.message || "Failed to update key status" });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleSaveKeyEdit = async () => {
        if (!editingKey) return;
        setIsActionLoading(true);
        try {
            const res = await api.put(`/api/admin/api-keys/${editingKey._id}`, {
                name: editingKey.name,
                status: editingKey.isActive ? "active" : "inactive",
                rateLimit: editingKey.rateLimit,
                permissions: editingKey.permissions
            });
            if (res.success || res.apiKey) {
                setFeedback({ type: "success", message: "API key updated successfully!" });
                setEditingKey(null);
                fetchApiKeys();
                fetchStats();
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to update key" });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleDeleteKey = async () => {
        if (!keyToDelete) return;
        setIsActionLoading(true);
        try {
            const res = await api.delete(`/api/admin/api-keys/${keyToDelete._id}`);
            if (res.success) {
                setFeedback({ type: "success", message: `API key "${keyToDelete.name}" revoked and deleted.` });
                setKeyToDelete(null);
                fetchApiKeys();
                fetchStats();
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to delete API key" });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleCreateKey = async () => {
        if (!selectedUser) {
            setFeedback({ type: "error", message: "Please select a user to receive the API key" });
            return;
        }

        setIsActionLoading(true);
        try {
            const res = await api.post("/api/admin/api-keys", {
                userId: selectedUser._id,
                name: newKeyName.trim() || "Production API Key",
                rateLimit: newKeyRateLimit,
                permissions: newKeyPermissions
            });

            if (res.success && res.apiKey) {
                setIsIssueModalOpen(false);
                setSelectedUser(null);
                setUserSearchText("");
                setNewlyCreatedKey({
                    name: res.apiKey.name,
                    key: res.apiKey.key
                });
                fetchApiKeys();
                fetchStats();
            } else {
                setFeedback({ type: "error", message: res.message || "Failed to issue key" });
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to issue key" });
        } finally {
            setIsActionLoading(false);
        }
    };

    // ── Request Actions ──────────────────────────────────────────────────────

    const handleConfirmDecision = async () => {
        if (!decisionModal) return;
        const { request, type } = decisionModal;

        setIsActionLoading(true);
        try {
            const res = await api.post(`/api/admin/api-keys/requests/${request._id}/handle`, {
                status: type === "approve" ? "approved" : "rejected",
                tier: approvalTier,
                reason: rejectionReason
            });

            if (res.success) {
                setDecisionModal(null);
                setViewingRequest(null);
                setFeedback({
                    type: "success",
                    message: `Request for ${request.name} ${type === "approve" ? "APPROVED on tier " + approvalTier : "REJECTED"}.`
                });

                if (type === "approve" && res.apiKey) {
                    setNewlyCreatedKey({
                        name: res.apiKey.name || "Live API Key",
                        key: res.apiKey.key
                    });
                }

                fetchRequests();
                fetchStats();
            } else {
                setFeedback({ type: "error", message: res.message || "Action failed" });
            }
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to process request" });
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleAutoReviewRequests = async () => {
        setIsAutoReviewing(true);
        try {
            const res = await api.post("/api/admin/api-keys/requests/auto-review", { limit: 20 });
            if (res.success) {
                const results = res.results || {};
                setFeedback({
                    type: "success",
                    message: `AI Evaluation Completed: ${results.approved || 0} approved, ${results.rejected || 0} rejected, ${results.flagged || 0} flagged.`
                });
                fetchRequests();
                fetchStats();
            } else {
                setFeedback({ type: "error", message: res.message || "Auto-review encountered an error" });
            }
        } catch (error: any) {
            setFeedback({ type: "error", message: error.message || "Failed to run AI auto-review" });
        } finally {
            setIsAutoReviewing(false);
        }
    };

    // Filter requests by local search
    const filteredRequests = requests.filter((req) => {
        if (!requestSearch.trim()) return true;
        const s = requestSearch.toLowerCase();
        return (
            req.name?.toLowerCase().includes(s) ||
            req.email?.toLowerCase().includes(s) ||
            req.developerUseCase?.toLowerCase().includes(s)
        );
    });

    // Helper: Mask API Key
    const maskKey = (k: string) => {
        if (!k || k.length <= 12) return k;
        return `${k.slice(0, 8)}...${k.slice(-4)}`;
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900">API & Developer Management</h1>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                            v1 REST API
                        </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                        Monitor production credentials, issue keys, configure granular permissions & rate limits, and evaluate developer use cases.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={handleAutoReviewRequests}
                        disabled={isAutoReviewing || stats.pendingRequests === 0}
                        className={cn(
                            "inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium shadow-sm transition",
                            "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50"
                        )}
                        title="Evaluate pending developer requests using AI"
                    >
                        <Sparkles className={cn("mr-2 h-4 w-4", isAutoReviewing && "animate-spin")} />
                        {isAutoReviewing ? "AI Evaluating..." : "AI Auto-Review"}
                    </button>

                    <button
                        onClick={() => setIsIssueModalOpen(true)}
                        className="inline-flex items-center rounded-xl bg-gray-900 text-white px-4 py-2 text-sm font-medium hover:bg-gray-800 shadow-sm transition"
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        Issue API Key
                    </button>

                    <button
                        onClick={() => {
                            fetchStats();
                            if (activeTab === "active") fetchApiKeys();
                            else fetchRequests();
                        }}
                        className="inline-flex items-center rounded-xl bg-white border border-gray-200 px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition"
                        title="Refresh data"
                    >
                        <RefreshCw className="h-4 w-4 text-gray-500" />
                    </button>
                </div>
            </div>

            {/* Notification Feedback Banner */}
            {feedback && (
                <div
                    className={cn(
                        "p-4 rounded-xl flex items-center justify-between text-sm transition-all shadow-sm",
                        feedback.type === "success"
                            ? "bg-green-50 text-green-800 border border-green-200"
                            : "bg-red-50 text-red-800 border border-red-200"
                    )}
                >
                    <div className="flex items-center gap-2">
                        {feedback.type === "success" ? (
                            <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                        ) : (
                            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                        )}
                        <span>{feedback.message}</span>
                    </div>
                    <button onClick={() => setFeedback(null)} className="text-gray-400 hover:text-gray-600">
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* Metric Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Active API Keys</p>
                        <p className="text-2xl font-bold text-gray-900 mt-1">{stats.activeKeys}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{stats.totalKeys} total registered keys</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
                        <Key className="h-6 w-6" />
                    </div>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Total API Requests</p>
                        <p className="text-2xl font-bold text-blue-600 mt-1">{stats.totalUsage.toLocaleString()}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Cumulative lifetime calls</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                        <Activity className="h-6 w-6" />
                    </div>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Access Requests</p>
                        <p className="text-2xl font-bold text-amber-600 mt-1">{stats.pendingRequests}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Awaiting use-case review</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                        <Clock className="h-6 w-6" />
                    </div>
                </div>

                <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Approved Developers</p>
                        <p className="text-2xl font-bold text-purple-600 mt-1">{stats.approvedDevelopers}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Verified integration accounts</p>
                    </div>
                    <div className="h-12 w-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                        <UserCheck className="h-6 w-6" />
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-6">
                    <button
                        onClick={() => setActiveTab("active")}
                        className={cn(
                            "py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition",
                            activeTab === "active"
                                ? "border-blue-600 text-blue-600"
                                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                        )}
                    >
                        <Key className="h-4 w-4" />
                        Active Credentials
                        {stats.activeKeys > 0 && (
                            <span className="ml-1.5 px-2 py-0.5 text-xs font-bold rounded-full bg-blue-100 text-blue-800">
                                {stats.activeKeys}
                            </span>
                        )}
                    </button>

                    <button
                        onClick={() => setActiveTab("requests")}
                        className={cn(
                            "py-3 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition",
                            activeTab === "requests"
                                ? "border-blue-600 text-blue-600"
                                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                        )}
                    >
                        <Clock className="h-4 w-4" />
                        Access Requests
                        {stats.pendingRequests > 0 && (
                            <span className="ml-1.5 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 animate-pulse">
                                {stats.pendingRequests}
                            </span>
                        )}
                    </button>
                </nav>
            </div>

            {/* ── Tab Content: ACTIVE KEYS ────────────────────────────────────────── */}
            {activeTab === "active" && (
                <div className="space-y-4">
                    {/* Filter & Search Toolbar */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                        <div className="relative w-full sm:w-96">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search by key name, token, user or email..."
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <span className="text-xs text-gray-500 font-medium">Status:</span>
                            <select
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="all">All Keys ({stats.totalKeys})</option>
                                <option value="active">Active Only ({stats.activeKeys})</option>
                                <option value="inactive">Inactive / Suspended ({stats.inactiveKeys})</option>
                            </select>
                        </div>
                    </div>

                    {/* Keys Table */}
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                        {isLoading ? (
                            <div className="p-12 text-center text-gray-500">
                                <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-500" />
                                Loading credentials...
                            </div>
                        ) : apiKeys.length === 0 ? (
                            <div className="p-12 text-center">
                                <Key className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                                <h3 className="text-base font-semibold text-gray-900">No API keys found</h3>
                                <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                                    No API keys match your filter criteria. Issue a new key or wait for developer applications.
                                </p>
                                <button
                                    onClick={() => setIsIssueModalOpen(true)}
                                    className="mt-4 inline-flex items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                                >
                                    <Plus className="mr-2 h-4 w-4" />
                                    Issue Key Now
                                </button>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm text-gray-600">
                                    <thead className="bg-gray-50/75 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500">
                                        <tr>
                                            <th className="px-6 py-3.5 font-medium">Key Details</th>
                                            <th className="px-6 py-3.5 font-medium">Developer User</th>
                                            <th className="px-6 py-3.5 font-medium">Rate Limits</th>
                                            <th className="px-6 py-3.5 font-medium">Capabilities</th>
                                            <th className="px-6 py-3.5 font-medium">Usage & Activity</th>
                                            <th className="px-6 py-3.5 font-medium">Status</th>
                                            <th className="px-6 py-3.5 font-medium text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {apiKeys.map((item) => {
                                            const isRevealed = revealedKeys[item._id];
                                            const isCopied = copiedKeyId === item._id;
                                            const isTarget = searchParams.get("id") === item._id || (searchParams.get("search") && (item._id === searchParams.get("search") || item.key === searchParams.get("search") || item.name === searchParams.get("search")));

                                            return (
                                                <tr key={item._id} className={cn("hover:bg-gray-50/70 transition", isTarget && "bg-blue-50/80 font-medium ring-1 ring-inset ring-blue-300")}>
                                                    {/* Key Details */}
                                                    <td className="px-6 py-4">
                                                        <div className="font-semibold text-gray-900">{item.name}</div>
                                                        <div className="flex items-center gap-1.5 mt-1 font-mono text-xs bg-gray-50 border border-gray-200 px-2 py-1 rounded-lg w-fit">
                                                            <span className="text-gray-700 select-all">
                                                                {isRevealed ? item.key : maskKey(item.key)}
                                                            </span>
                                                            <button
                                                                onClick={() => toggleRevealKey(item._id)}
                                                                className="text-gray-400 hover:text-gray-600 p-0.5"
                                                                title={isRevealed ? "Hide Key" : "Reveal Key"}
                                                            >
                                                                {isRevealed ? (
                                                                    <EyeOff className="h-3.5 w-3.5" />
                                                                ) : (
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                            <button
                                                                onClick={() => handleCopy(item.key, item._id)}
                                                                className="text-gray-400 hover:text-gray-600 p-0.5"
                                                                title="Copy Key to Clipboard"
                                                            >
                                                                {isCopied ? (
                                                                    <Check className="h-3.5 w-3.5 text-green-600" />
                                                                ) : (
                                                                    <Copy className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                        </div>
                                                        <div className="text-[11px] text-gray-400 mt-1">
                                                            Created {new Date(item.createdAt).toLocaleDateString()}
                                                        </div>
                                                    </td>

                                                    {/* Developer User */}
                                                    <td className="px-6 py-4">
                                                        {item.user ? (
                                                            <div>
                                                                <Link
                                                                    href={`/users/${item.user._id}`}
                                                                    className="font-medium text-gray-900 hover:text-blue-600 inline-flex items-center gap-1"
                                                                >
                                                                    {item.user.name || "Anonymous User"}
                                                                    <ExternalLink className="h-3 w-3 text-gray-400" />
                                                                </Link>
                                                                <div className="text-xs text-gray-500">{item.user.email}</div>
                                                                {item.user.apiTier && (
                                                                    <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-indigo-50 text-indigo-700">
                                                                        {item.user.apiTier} Tier
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-gray-400 italic">User deleted</span>
                                                        )}
                                                    </td>

                                                    {/* Rate Limits */}
                                                    <td className="px-6 py-4 text-xs text-gray-700">
                                                        <div className="font-medium">
                                                            {item.rateLimit?.requestsPerHour ?? 100} / hr
                                                        </div>
                                                        <div className="text-gray-400">
                                                            {item.rateLimit?.requestsPerDay ?? 1000} / day
                                                        </div>
                                                    </td>

                                                    {/* Permissions */}
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-wrap gap-1 max-w-xs">
                                                            {item.permissions?.canPurchaseNumbers && (
                                                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                                                                    Numbers
                                                                </span>
                                                            )}
                                                            {item.permissions?.canPurchaseEsim && (
                                                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-teal-50 text-teal-700 border border-teal-100">
                                                                    eSIM
                                                                </span>
                                                            )}
                                                            {item.permissions?.canAccessOTP && (
                                                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-50 text-amber-700 border border-amber-100">
                                                                    OTP
                                                                </span>
                                                            )}
                                                            {item.permissions?.canCheckBalance && (
                                                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-blue-50 text-blue-700 border border-blue-100">
                                                                    Balance
                                                                </span>
                                                            )}
                                                            {item.permissions?.canViewHistory && (
                                                                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-purple-50 text-purple-700 border border-purple-100">
                                                                    History
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Usage & Activity */}
                                                    <td className="px-6 py-4">
                                                        <div className="font-semibold text-gray-900">
                                                            {item.usageCount.toLocaleString()} requests
                                                        </div>
                                                        <div className="text-xs text-gray-400 mt-0.5">
                                                            {item.lastUsedAt
                                                                ? `Last used: ${new Date(item.lastUsedAt).toLocaleDateString()}`
                                                                : "Never used"}
                                                        </div>
                                                    </td>

                                                    {/* Status Toggle */}
                                                    <td className="px-6 py-4">
                                                        <button
                                                            onClick={() => toggleKeyStatus(item)}
                                                            disabled={isActionLoading}
                                                            className={cn(
                                                                "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition",
                                                                item.isActive
                                                                    ? "bg-green-100 text-green-800 hover:bg-green-200"
                                                                    : "bg-red-100 text-red-800 hover:bg-red-200"
                                                            )}
                                                            title="Click to toggle active status"
                                                        >
                                                            <span
                                                                className={cn(
                                                                    "h-1.5 w-1.5 rounded-full mr-1.5",
                                                                    item.isActive ? "bg-green-500" : "bg-red-500"
                                                                )}
                                                            />
                                                            {item.isActive ? "Active" : "Inactive"}
                                                        </button>
                                                    </td>

                                                    {/* Actions */}
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button
                                                                onClick={() => setEditingKey(JSON.parse(JSON.stringify(item)))}
                                                                className="p-1.5 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition"
                                                                title="Configure permissions & limits"
                                                            >
                                                                <Sliders className="h-4 w-4" />
                                                            </button>
                                                            <button
                                                                onClick={() => setKeyToDelete(item)}
                                                                className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                                                                title="Revoke and delete permanently"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Pagination Bar */}
                        {totalPages > 1 && (
                            <div className="flex items-center justify-between border-t border-gray-200 px-6 py-3.5 bg-gray-50/50">
                                <div className="text-xs text-gray-500">
                                    Page <span className="font-semibold text-gray-900">{currentPage}</span> of{" "}
                                    <span className="font-semibold text-gray-900">{totalPages}</span> ({totalKeysCount} keys)
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                        disabled={currentPage === 1}
                                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                                        Previous
                                    </button>
                                    <button
                                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={currentPage === totalPages}
                                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40"
                                    >
                                        Next
                                        <ChevronRight className="h-3.5 w-3.5 ml-1" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── Tab Content: ACCESS REQUESTS ──────────────────────────────────── */}
            {activeTab === "requests" && (
                <div className="space-y-4">
                    {/* Search & AI trigger bar */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                        <div className="relative w-full sm:w-96">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search applicant name, email, or use case..."
                                value={requestSearch}
                                onChange={(e) => setRequestSearch(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">
                                {filteredRequests.length} pending application{filteredRequests.length === 1 ? "" : "s"}
                            </span>
                        </div>
                    </div>

                    {/* Requests Table */}
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                        {isLoading ? (
                            <div className="p-12 text-center text-gray-500">
                                <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-500" />
                                Loading developer requests...
                            </div>
                        ) : filteredRequests.length === 0 ? (
                            <div className="p-12 text-center">
                                <CheckCircle className="h-10 w-10 text-green-500 mx-auto mb-3" />
                                <h3 className="text-base font-semibold text-gray-900">Queue is Clear!</h3>
                                <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                                    All developer access requests have been evaluated and handled.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm text-gray-600">
                                    <thead className="bg-gray-50/75 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500">
                                        <tr>
                                            <th className="px-6 py-3.5 font-medium">Applicant</th>
                                            <th className="px-6 py-3.5 font-medium">Use Case Preview</th>
                                            <th className="px-6 py-3.5 font-medium">Requested</th>
                                            <th className="px-6 py-3.5 font-medium text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {filteredRequests.map((req) => (
                                            <tr key={req._id} className="hover:bg-gray-50/70 transition">
                                                {/* Applicant */}
                                                <td className="px-6 py-4">
                                                    <Link
                                                        href={`/users/${req._id}`}
                                                        className="font-medium text-gray-900 hover:text-blue-600 inline-flex items-center gap-1"
                                                    >
                                                        {req.name}
                                                        <ExternalLink className="h-3 w-3 text-gray-400" />
                                                    </Link>
                                                    <div className="text-xs text-gray-500">{req.email}</div>
                                                    <div className="text-[11px] text-gray-400 mt-1">
                                                        Wallet Balance: ₦{req.balances?.ngn?.toLocaleString() ?? 0}
                                                    </div>
                                                </td>

                                                {/* Use Case Preview */}
                                                <td className="px-6 py-4 max-w-md">
                                                    <div className="text-gray-800 text-xs line-clamp-2">
                                                        {req.developerUseCase || "No use case description provided."}
                                                    </div>
                                                    <button
                                                        onClick={() => setViewingRequest(req)}
                                                        className="mt-1 text-xs text-blue-600 font-medium hover:text-blue-800 inline-flex items-center gap-1"
                                                    >
                                                        <FileText className="h-3 w-3" />
                                                        Read Full Application
                                                    </button>
                                                </td>

                                                {/* Date */}
                                                <td className="px-6 py-4 text-xs text-gray-500">
                                                    {new Date(req.createdAt).toLocaleDateString(undefined, {
                                                        year: "numeric",
                                                        month: "short",
                                                        day: "numeric"
                                                    })}
                                                </td>

                                                {/* Actions */}
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            onClick={() => {
                                                                setApprovalTier("free");
                                                                setDecisionModal({ request: req, type: "approve" });
                                                            }}
                                                            disabled={isActionLoading}
                                                            className="inline-flex items-center rounded-lg bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100 disabled:opacity-50 border border-green-200 shadow-sm transition"
                                                        >
                                                            <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
                                                            Approve
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setRejectionReason("");
                                                                setDecisionModal({ request: req, type: "reject" });
                                                            }}
                                                            disabled={isActionLoading}
                                                            className="inline-flex items-center rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 border border-red-200 shadow-sm transition"
                                                        >
                                                            <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                                            Reject
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── MODAL: Issue New API Key ────────────────────────────────────────── */}
            {isIssueModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <div className="h-9 w-9 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                                    <Key className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-gray-900">Issue API Key</h3>
                                    <p className="text-xs text-gray-500">Provision live credentials directly to any user</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsIssueModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 p-1"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            {/* User Selection */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                    Select User Account *
                                </label>
                                {selectedUser ? (
                                    <div className="flex items-center justify-between p-3 rounded-xl border border-blue-200 bg-blue-50/60">
                                        <div>
                                            <div className="text-sm font-semibold text-gray-900">{selectedUser.name}</div>
                                            <div className="text-xs text-gray-600">{selectedUser.email}</div>
                                        </div>
                                        <button
                                            onClick={() => setSelectedUser(null)}
                                            className="text-xs text-red-600 font-medium hover:underline"
                                        >
                                            Change
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <input
                                            type="text"
                                            placeholder="Type user name or email to search..."
                                            value={userSearchText}
                                            onChange={(e) => setUserSearchText(e.target.value)}
                                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        {isSearchingUsers && (
                                            <RefreshCw className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />
                                        )}
                                        {userSearchResults.length > 0 && (
                                            <div className="absolute z-10 mt-1 w-full rounded-xl border border-gray-200 bg-white shadow-lg max-h-48 overflow-y-auto">
                                                {userSearchResults.map((u) => (
                                                    <div
                                                        key={u._id}
                                                        onClick={() => {
                                                            setSelectedUser(u);
                                                            setUserSearchResults([]);
                                                        }}
                                                        className="p-2.5 hover:bg-gray-50 cursor-pointer border-b border-gray-50 last:border-0"
                                                    >
                                                        <div className="text-sm font-medium text-gray-900">{u.name}</div>
                                                        <div className="text-xs text-gray-500">{u.email}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Key Name */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                    Key Label / Name
                                </label>
                                <input
                                    type="text"
                                    value={newKeyName}
                                    onChange={(e) => setNewKeyName(e.target.value)}
                                    placeholder="e.g. Production Server Key"
                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            {/* Permissions */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                                    Endpoint Permissions
                                </label>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={newKeyPermissions.canPurchaseNumbers}
                                            onChange={(e) =>
                                                setNewKeyPermissions({ ...newKeyPermissions, canPurchaseNumbers: e.target.checked })
                                            }
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>Buy Numbers</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={newKeyPermissions.canPurchaseEsim}
                                            onChange={(e) =>
                                                setNewKeyPermissions({ ...newKeyPermissions, canPurchaseEsim: e.target.checked })
                                            }
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>Buy eSIM</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={newKeyPermissions.canAccessOTP}
                                            onChange={(e) =>
                                                setNewKeyPermissions({ ...newKeyPermissions, canAccessOTP: e.target.checked })
                                            }
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>Fetch OTPs</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={newKeyPermissions.canCheckBalance}
                                            onChange={(e) =>
                                                setNewKeyPermissions({ ...newKeyPermissions, canCheckBalance: e.target.checked })
                                            }
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>Check Balance</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 col-span-2">
                                        <input
                                            type="checkbox"
                                            checked={newKeyPermissions.canViewHistory}
                                            onChange={(e) =>
                                                setNewKeyPermissions({ ...newKeyPermissions, canViewHistory: e.target.checked })
                                            }
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>View Order History</span>
                                    </label>
                                </div>
                            </div>

                            {/* Rate Limits */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                        Requests / Hour
                                    </label>
                                    <input
                                        type="number"
                                        value={newKeyRateLimit.requestsPerHour}
                                        onChange={(e) =>
                                            setNewKeyRateLimit({
                                                ...newKeyRateLimit,
                                                requestsPerHour: parseInt(e.target.value) || 100
                                            })
                                        }
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                        Requests / Day
                                    </label>
                                    <input
                                        type="number"
                                        value={newKeyRateLimit.requestsPerDay}
                                        onChange={(e) =>
                                            setNewKeyRateLimit({
                                                ...newKeyRateLimit,
                                                requestsPerDay: parseInt(e.target.value) || 1000
                                            })
                                        }
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                            <button
                                onClick={() => setIsIssueModalOpen(false)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateKey}
                                disabled={isActionLoading || !selectedUser}
                                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50 transition"
                            >
                                {isActionLoading ? "Generating..." : "Generate Key"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL: Newly Created Key Reveal ─────────────────────────────────── */}
            {newlyCreatedKey && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-green-200 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="h-12 w-12 rounded-2xl bg-green-100 flex items-center justify-center text-green-600">
                                <CheckCircle className="h-6 w-6" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">API Key Generated!</h3>
                                <p className="text-xs text-gray-500">{newlyCreatedKey.name}</p>
                            </div>
                        </div>

                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 mb-4">
                            <strong>Important:</strong> Copy this secret key now. For security purposes, this is the only time the unmasked key is exposed in plaintext.
                        </div>

                        <div className="relative flex items-center justify-between p-3.5 bg-gray-900 rounded-xl text-green-400 font-mono text-xs select-all break-all">
                            <span>{newlyCreatedKey.key}</span>
                            <button
                                onClick={() => handleCopy(newlyCreatedKey.key, "newly-created")}
                                className="ml-2 flex-shrink-0 p-1.5 rounded-lg bg-gray-800 text-gray-300 hover:text-white transition"
                                title="Copy Key"
                            >
                                {copiedKeyId === "newly-created" ? (
                                    <Check className="h-4 w-4 text-green-400" />
                                ) : (
                                    <Copy className="h-4 w-4" />
                                )}
                            </button>
                        </div>

                        <div className="mt-6 flex justify-end">
                            <button
                                onClick={() => setNewlyCreatedKey(null)}
                                className="px-5 py-2 text-sm font-semibold text-white bg-gray-900 hover:bg-gray-800 rounded-xl shadow-sm transition"
                            >
                                I Have Saved This Key
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL: Configure Key ────────────────────────────────────────────── */}
            {editingKey && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <Sliders className="h-5 w-5 text-blue-600" />
                                <h3 className="text-base font-bold text-gray-900">Configure Key Limits & Permissions</h3>
                            </div>
                            <button onClick={() => setEditingKey(null)} className="text-gray-400 hover:text-gray-600 p-1">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                    Key Label
                                </label>
                                <input
                                    type="text"
                                    value={editingKey.name}
                                    onChange={(e) => setEditingKey({ ...editingKey, name: e.target.value })}
                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                    Status
                                </label>
                                <select
                                    value={editingKey.isActive ? "active" : "inactive"}
                                    onChange={(e) => setEditingKey({ ...editingKey, isActive: e.target.value === "active" })}
                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                                >
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>

                            {/* Permissions */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                                    Permissions
                                </label>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={editingKey.permissions?.canPurchaseNumbers ?? true}
                                            onChange={(e) =>
                                                setEditingKey({
                                                    ...editingKey,
                                                    permissions: { ...editingKey.permissions, canPurchaseNumbers: e.target.checked }
                                                })
                                            }
                                            className="rounded text-blue-600"
                                        />
                                        <span>Buy Numbers</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={editingKey.permissions?.canPurchaseEsim ?? true}
                                            onChange={(e) =>
                                                setEditingKey({
                                                    ...editingKey,
                                                    permissions: { ...editingKey.permissions, canPurchaseEsim: e.target.checked }
                                                })
                                            }
                                            className="rounded text-blue-600"
                                        />
                                        <span>Buy eSIM</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={editingKey.permissions?.canAccessOTP ?? true}
                                            onChange={(e) =>
                                                setEditingKey({
                                                    ...editingKey,
                                                    permissions: { ...editingKey.permissions, canAccessOTP: e.target.checked }
                                                })
                                            }
                                            className="rounded text-blue-600"
                                        />
                                        <span>Fetch OTP</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={editingKey.permissions?.canCheckBalance ?? true}
                                            onChange={(e) =>
                                                setEditingKey({
                                                    ...editingKey,
                                                    permissions: { ...editingKey.permissions, canCheckBalance: e.target.checked }
                                                })
                                            }
                                            className="rounded text-blue-600"
                                        />
                                        <span>Check Balance</span>
                                    </label>
                                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 col-span-2">
                                        <input
                                            type="checkbox"
                                            checked={editingKey.permissions?.canViewHistory ?? true}
                                            onChange={(e) =>
                                                setEditingKey({
                                                    ...editingKey,
                                                    permissions: { ...editingKey.permissions, canViewHistory: e.target.checked }
                                                })
                                            }
                                            className="rounded text-blue-600"
                                        />
                                        <span>View Order History</span>
                                    </label>
                                </div>
                            </div>

                            {/* Rate limits */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                        Requests / Hour
                                    </label>
                                    <input
                                        type="number"
                                        value={editingKey.rateLimit?.requestsPerHour ?? 100}
                                        onChange={(e) =>
                                            setEditingKey({
                                                ...editingKey,
                                                rateLimit: {
                                                    ...editingKey.rateLimit,
                                                    requestsPerHour: parseInt(e.target.value) || 100
                                                }
                                            })
                                        }
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                        Requests / Day
                                    </label>
                                    <input
                                        type="number"
                                        value={editingKey.rateLimit?.requestsPerDay ?? 1000}
                                        onChange={(e) =>
                                            setEditingKey({
                                                ...editingKey,
                                                rateLimit: {
                                                    ...editingKey.rateLimit,
                                                    requestsPerDay: parseInt(e.target.value) || 1000
                                                }
                                            })
                                        }
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                            <button
                                onClick={() => setEditingKey(null)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveKeyEdit}
                                disabled={isActionLoading}
                                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50 transition"
                            >
                                {isActionLoading ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL: Full Use Case Reader ─────────────────────────────────────── */}
            {viewingRequest && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div className="flex items-center gap-2">
                                <div className="h-9 w-9 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                                    <FileText className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-gray-900">Developer Application Details</h3>
                                    <p className="text-xs text-gray-500">Submitted by {viewingRequest.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setViewingRequest(null)} className="text-gray-400 hover:text-gray-600 p-1">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            {/* Applicant Quick Stats */}
                            <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                                <div>
                                    <span className="text-gray-400 block">Applicant Email</span>
                                    <span className="font-semibold text-gray-800 break-all">{viewingRequest.email}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block">Date Submitted</span>
                                    <span className="font-semibold text-gray-800">
                                        {new Date(viewingRequest.createdAt).toLocaleDateString()}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block">Wallet Balance</span>
                                    <span className="font-semibold text-emerald-600">
                                        ₦{viewingRequest.balances?.ngn?.toLocaleString() ?? 0}
                                    </span>
                                </div>
                            </div>

                            {/* Full Use Case Body */}
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                        Software Architecture & Use Case
                                    </label>
                                    <span className="text-[11px] text-gray-400">
                                        {(viewingRequest.developerUseCase || "").length} characters
                                    </span>
                                </div>
                                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-800 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed font-sans">
                                    {viewingRequest.developerUseCase || "No use case description was provided with this application."}
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex items-center justify-between pt-3 border-t border-gray-100">
                            <button
                                onClick={() => handleCopy(viewingRequest.developerUseCase || "", "req-uc")}
                                className="text-xs text-gray-500 hover:text-gray-800 inline-flex items-center gap-1 font-medium"
                            >
                                {copiedKeyId === "req-uc" ? (
                                    <Check className="h-3.5 w-3.5 text-green-600" />
                                ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                )}
                                Copy Text
                            </button>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => {
                                        setRejectionReason("");
                                        setDecisionModal({ request: viewingRequest, type: "reject" });
                                    }}
                                    className="px-3.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition"
                                >
                                    Reject Application
                                </button>
                                <button
                                    onClick={() => {
                                        setApprovalTier("free");
                                        setDecisionModal({ request: viewingRequest, type: "approve" });
                                    }}
                                    className="px-4 py-1.5 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-sm transition"
                                >
                                    Approve & Issue Key
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL: Decision (Approve / Reject) ───────────────────────────────── */}
            {decisionModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="text-base font-bold text-gray-900">
                                {decisionModal.type === "approve" ? "Approve Developer Access" : "Reject Developer Access"}
                            </h3>
                            <button onClick={() => setDecisionModal(null)} className="text-gray-400 hover:text-gray-600 p-1">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            <p className="text-sm text-gray-600">
                                You are about to {decisionModal.type === "approve" ? "grant API access to" : "decline the application for"}{" "}
                                <strong className="text-gray-900">{decisionModal.request.name}</strong> ({decisionModal.request.email}).
                            </p>

                            {decisionModal.type === "approve" ? (
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                        Assign API Tier
                                    </label>
                                    <select
                                        value={approvalTier}
                                        onChange={(e) => setApprovalTier(e.target.value)}
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="free">Free Tier (100 req/hr • Standard Rates)</option>
                                        <option value="tier1">Tier 1 (250 req/hr • 2% Volume Discount)</option>
                                        <option value="tier2">Tier 2 (500 req/hr • 5% Volume Discount)</option>
                                        <option value="tier3">Tier 3 (1,000 req/hr • 8% Volume Discount)</option>
                                        <option value="enterprise">Enterprise (Unlimited • Custom Pricing)</option>
                                    </select>
                                    <p className="text-xs text-gray-400 mt-1">
                                        An in-app notification with their provisioned API key will be delivered automatically.
                                    </p>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                        Rejection Reason (Optional note for user)
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={rejectionReason}
                                        onChange={(e) => setRejectionReason(e.target.value)}
                                        placeholder="e.g. Insufficient software integration details provided..."
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="mt-6 flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                            <button
                                onClick={() => setDecisionModal(null)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDecision}
                                disabled={isActionLoading}
                                className={cn(
                                    "px-4 py-2 text-sm font-medium text-white rounded-xl shadow-sm disabled:opacity-50 transition",
                                    decisionModal.type === "approve"
                                        ? "bg-green-600 hover:bg-green-700"
                                        : "bg-red-600 hover:bg-red-700"
                                )}
                            >
                                {isActionLoading
                                    ? "Processing..."
                                    : decisionModal.type === "approve"
                                    ? "Approve & Issue Key"
                                    : "Confirm Rejection"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL: Delete Key Confirmation ──────────────────────────────────── */}
            {keyToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="h-10 w-10 rounded-xl bg-red-100 flex items-center justify-center text-red-600">
                                <Trash2 className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Revoke & Delete API Key</h3>
                                <p className="text-xs text-gray-500">This action cannot be undone</p>
                            </div>
                        </div>

                        <p className="text-sm text-gray-600 mb-4">
                            Are you sure you want to permanently delete the API key <strong className="text-gray-900">&quot;{keyToDelete.name}&quot;</strong>?
                            Any automated bots or services using this credential will immediately be rejected with 401 Unauthorized.
                        </p>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                            <button
                                onClick={() => setKeyToDelete(null)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDeleteKey}
                                disabled={isActionLoading}
                                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm disabled:opacity-50 transition"
                            >
                                {isActionLoading ? "Revoking..." : "Revoke Key"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function ApiKeysPage() {
    return (
        <Suspense fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
                <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading API keys and developer settings...</p>
            </div>
        }>
            <ApiKeysContent />
        </Suspense>
    );
}
