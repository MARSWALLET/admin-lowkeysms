"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft, Shield, Eye, EyeOff, Copy, Check, RefreshCw, Power, Trash2, KeyRound, Lock
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface McpSessionItem {
    _id: string;
    clientId: string;
    clientName: string;
    scope: string;
    lastUsedAt?: string;
    lastIp?: string;
    accessExpiresAt?: string;
    refreshExpiresAt?: string;
    createdAt?: string;
}

export default function AdminBlogMcpPage() {
    const [loading, setLoading] = useState(true);
    const [enabled, setEnabled] = useState(true);
    const [mcpUrl, setMcpUrl] = useState("");
    const [rotatedAt, setRotatedAt] = useState("");
    const [sessions, setSessions] = useState<McpSessionItem[]>([]);
    const [revealed, setRevealed] = useState(false);
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const loadStatus = useCallback(async () => {
        try {
            const res = await api.get("/api/admin/mcp/blog/status");
            setEnabled(Boolean(res?.enabled));
            setMcpUrl(res?.mcpUrl || "");
            setRotatedAt(res?.rotatedAt || "");
            setSessions(Array.isArray(res?.activeSessions) ? res.activeSessions : []);
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to load MCP server configuration." });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    const handleCopy = () => {
        if (!mcpUrl) return;
        navigator.clipboard.writeText(mcpUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleToggle = async () => {
        setBusy(true);
        setFeedback(null);
        try {
            const res = await api.put("/api/admin/mcp/blog/toggle", { enabled: !enabled });
            setEnabled(Boolean(res?.enabled));
            setFeedback({ type: "success", text: res?.message || "MCP status updated." });
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to toggle MCP server." });
        } finally {
            setBusy(false);
        }
    };

    const handleRotate = async () => {
        if (!window.confirm("Rotate the hidden MCP URL and revoke all existing OAuth sessions? You will need to reconnect MCP clients with the new URL.")) {
            return;
        }
        setBusy(true);
        setFeedback(null);
        try {
            const res = await api.post("/api/admin/mcp/blog/rotate-secret", { revokeExisting: true });
            setMcpUrl(res?.mcpUrl || "");
            setRotatedAt(res?.rotatedAt || "");
            setSessions([]);
            setRevealed(true);
            setFeedback({ type: "success", text: res?.message || "Hidden URL rotated." });
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to rotate secret path." });
        } finally {
            setBusy(false);
        }
    };

    const handleRevokeSession = async (sessionId?: string, revokeAll = false) => {
        setBusy(true);
        setFeedback(null);
        try {
            const res = await api.post("/api/admin/mcp/blog/revoke-session", { sessionId, revokeAll });
            setFeedback({ type: "success", text: res?.message || "Session revoked." });
            await loadStatus();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to revoke session." });
        } finally {
            setBusy(false);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading Blog MCP server...</div>;

    const maskedUrl = mcpUrl ? mcpUrl.replace(/\/mcp\/b\/(.+)$/, "/mcp/b/••••••••••••••••••••••••••••") : "";

    return (
        <div className="space-y-6 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <Link href="/blog" className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900">
                        <ArrowLeft className="h-4 w-4" /> Back to blog
                    </Link>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Blog MCP Server (Stealth OAuth 2.1)</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Expose LowkeySMS blog management to Claude, ChatGPT, or IDE agents via a non-discoverable URL gated behind Admin OAuth 2.1 + PKCE.
                    </p>
                </div>
                <button
                    type="button"
                    disabled={busy}
                    onClick={handleToggle}
                    className={cn(
                        "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50",
                        enabled ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                    )}
                >
                    <Power className="h-4 w-4" />
                    {enabled ? "Server Active" : "Server Disabled (404)"}
                </button>
            </div>

            {feedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium",
                    feedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    {feedback.text}
                </div>
            )}

            {/* Stealth Endpoint Box */}
            <div className="rounded-2xl bg-white p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <Shield className="h-5 w-5 text-blue-600" />
                        <div>
                            <h2 className="text-base font-semibold text-gray-900">Hidden Streamable HTTP Endpoint</h2>
                            <p className="text-xs text-gray-500">
                                Scanners hitting /mcp or root .well-known receive HTTP 404. Only this exact path responds.
                            </p>
                        </div>
                    </div>
                    {rotatedAt && (
                        <span className="text-xs text-gray-400">
                            Last rotated: {new Date(rotatedAt).toLocaleString()}
                        </span>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                        type="text"
                        readOnly
                        value={revealed ? mcpUrl : maskedUrl}
                        className="flex-1 rounded-xl bg-gray-50 px-3.5 py-2.5 font-mono text-xs text-gray-800 outline-none"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setRevealed((r) => !r)}
                            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-800 cursor-pointer"
                        >
                            {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            {revealed ? "Hide" : "Reveal"}
                        </button>
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white cursor-pointer"
                        >
                            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copied ? "Copied!" : "Copy URL"}
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={handleRotate}
                            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-800 cursor-pointer disabled:opacity-50"
                        >
                            <RefreshCw className="h-3.5 w-3.5" /> Rotate URL
                        </button>
                    </div>
                </div>

                <div className="rounded-xl bg-gray-50 p-4 text-xs text-gray-600 space-y-1.5">
                    <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-blue-600" /> How OAuth Connection Works
                    </div>
                    <p>1. In Claude, ChatGPT Connectors, Cursor, or Antigravity, add a new remote MCP Server with <strong>Auth: OAuth</strong> and paste the Hidden Endpoint URL above.</p>
                    <p>2. Your browser will open <code className="text-gray-900">/oauth/mcp-authorize</code> on this Admin Portal. Sign in with your Admin password, Turnstile, and OTP if not logged in, then click <strong>Approve Access</strong>.</p>
                    <p>3. Tools exposed: <code>list_blog_posts</code>, <code>get_blog_post</code>, <code>create_blog_post</code>, <code>update_blog_post</code>, <code>publish_or_unpublish_post</code>, <code>delete_blog_post</code>, <code>upload_blog_image</code>, <code>upload_blog_image_chunk</code>, <code>create_blog_image_upload_url</code>, <code>generate_ai_blog_cover</code>, <code>get_blog_analytics_and_categories</code>, and <code>sync_blog_sitemap_and_indexnow</code>.</p>
                </div>
            </div>

            {/* Active OAuth Sessions */}
            <div className="rounded-2xl bg-white overflow-hidden">
                <div className="px-6 py-4 flex items-center justify-between border-b border-gray-100">
                    <div className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-gray-500" />
                        <h2 className="text-sm font-semibold text-gray-900">Active Admin OAuth Sessions ({sessions.length})</h2>
                    </div>
                    {sessions.length > 0 && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRevokeSession(undefined, true)}
                            className="text-xs font-semibold text-red-600 hover:underline cursor-pointer disabled:opacity-50"
                        >
                            Revoke All
                        </button>
                    )}
                </div>
                <table className="min-w-full">
                    <thead className="text-xs uppercase text-gray-400">
                        <tr>
                            <th className="px-6 py-3 text-left font-medium">Client</th>
                            <th className="px-6 py-3 text-left font-medium">Scope</th>
                            <th className="px-6 py-3 text-left font-medium">Last Used</th>
                            <th className="px-6 py-3 text-left font-medium">Last IP</th>
                            <th className="px-6 py-3 text-right font-medium">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sessions.map((s) => (
                            <tr key={s._id} className="hover:bg-gray-50 text-sm">
                                <td className="px-6 py-3.5 font-medium text-gray-900">{s.clientName}</td>
                                <td className="px-6 py-3.5 font-mono text-xs text-gray-600">{s.scope}</td>
                                <td className="px-6 py-3.5 text-xs text-gray-500">
                                    {s.lastUsedAt ? new Date(s.lastUsedAt).toLocaleString() : "Never"}
                                </td>
                                <td className="px-6 py-3.5 font-mono text-xs text-gray-500">{s.lastIp || "Unknown"}</td>
                                <td className="px-6 py-3.5 text-right">
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleRevokeSession(s._id)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" /> Revoke
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {sessions.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-6 py-10 text-center text-xs text-gray-400">
                                    No active MCP OAuth tokens issued yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
