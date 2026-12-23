"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, AlertTriangle, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { api } from "@/lib/api";

interface OAuthInspectResult {
    validPath: boolean;
    validRedirect: boolean;
    pkceSupported: boolean;
    clientName: string;
    redirectUri: string;
    scope: string;
}

export default function McpOAuthAuthorizePage() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [adminEmail, setAdminEmail] = useState("");
    const [paramsObj, setParamsObj] = useState<{
        rp: string;
        client_id: string;
        redirect_uri: string;
        code_challenge: string;
        code_challenge_method: string;
        state: string;
        scope: string;
    } | null>(null);
    const [details, setDetails] = useState<OAuthInspectResult | null>(null);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const token = localStorage.getItem("adminToken");
        const fullNext = `${window.location.pathname}${window.location.search}`;
        if (!token) {
            router.replace(`/?next=${encodeURIComponent(fullNext)}`);
            return;
        }

        try {
            const u = JSON.parse(localStorage.getItem("adminUser") || "{}");
            setAdminEmail(u?.email || "Authenticated Admin");
        } catch {
            setAdminEmail("Authenticated Admin");
        }

        const qs = new URLSearchParams(window.location.search);
        const parsed = {
            rp: qs.get("rp") || "",
            client_id: qs.get("client_id") || "",
            redirect_uri: qs.get("redirect_uri") || "",
            code_challenge: qs.get("code_challenge") || "",
            code_challenge_method: qs.get("code_challenge_method") || "",
            state: qs.get("state") || "",
            scope: qs.get("scope") || "blog:read blog:write blog:ai"
        };
        setParamsObj(parsed);

        const inspect = async () => {
            try {
                const inspectQs = new URLSearchParams({
                    rp: parsed.rp,
                    client_id: parsed.client_id,
                    redirect_uri: parsed.redirect_uri,
                    code_challenge_method: parsed.code_challenge_method,
                    scope: parsed.scope
                });
                const res = await api.get(`/api/admin/mcp/blog/oauth/inspect?${inspectQs.toString()}`);
                setDetails(res);
            } catch (err: any) {
                setError(err?.message || "Failed to inspect OAuth authorization request.");
            } finally {
                setLoading(false);
            }
        };
        inspect();
    }, [router]);

    const handleApprove = async () => {
        if (!paramsObj) return;
        setSubmitting(true);
        setError("");
        try {
            const res = await api.post("/api/admin/mcp/blog/oauth/approve", paramsObj);
            if (res?.redirectTo) {
                window.location.href = res.redirectTo;
            } else {
                setError("Missing redirect URL from server.");
            }
        } catch (err: any) {
            setError(err?.message || "Authorization failed.");
            setSubmitting(false);
        }
    };

    const handleDeny = () => {
        if (!paramsObj?.redirect_uri) {
            router.push("/blog");
            return;
        }
        try {
            const url = new URL(paramsObj.redirect_uri);
            url.searchParams.set("error", "access_denied");
            if (paramsObj.state) url.searchParams.set("state", paramsObj.state);
            window.location.href = url.toString();
        } catch {
            router.push("/blog");
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
                <div className="flex items-center gap-2.5 text-sm text-gray-600">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    Verifying Admin OAuth 2.1 request...
                </div>
            </div>
        );
    }

    const canApprove = Boolean(details?.validPath && details?.validRedirect && details?.pkceSupported && paramsObj?.code_challenge);

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
            <div className="w-full max-w-md bg-white rounded-2xl p-6 sm:p-7 space-y-5">
                <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                        <ShieldCheck className="h-6 w-6" />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">Authorize Blog MCP Access</h1>
                        <p className="text-xs text-gray-500">Signed in as {adminEmail}</p>
                    </div>
                </div>

                {error && (
                    <div className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                        {error}
                    </div>
                )}

                {!canApprove && (
                    <div className="rounded-xl bg-amber-50 p-4 text-xs text-amber-800 space-y-1.5">
                        <div className="font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 shrink-0" /> Invalid or Incomplete OAuth Request
                        </div>
                        {!details?.validPath && <p>The stealth MCP endpoint token is missing, disabled, or rotated.</p>}
                        {!details?.validRedirect && <p>The requested redirect_uri is not a valid HTTPS or localhost callback.</p>}
                        {(!details?.pkceSupported || !paramsObj?.code_challenge) && <p>OAuth 2.1 requires PKCE with code_challenge_method=S256.</p>}
                    </div>
                )}

                {details && (
                    <div className="rounded-xl bg-gray-50 p-4 space-y-3 text-xs">
                        <div>
                            <span className="text-gray-400 uppercase tracking-wider text-[10px] font-semibold">Application</span>
                            <div className="font-semibold text-gray-900 text-sm mt-0.5">{details.clientName}</div>
                        </div>
                        <div>
                            <span className="text-gray-400 uppercase tracking-wider text-[10px] font-semibold">Callback URI</span>
                            <div className="font-mono text-gray-600 break-all mt-0.5">{details.redirectUri || "None provided"}</div>
                        </div>
                        <div>
                            <span className="text-gray-400 uppercase tracking-wider text-[10px] font-semibold">Requested Permissions</span>
                            <ul className="mt-1.5 space-y-1 text-gray-700">
                                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Read blog posts, categories &amp; analytics</li>
                                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Create, edit, publish &amp; delete articles</li>
                                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Generate AI covers &amp; trigger sitemap sync</li>
                            </ul>
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-2 text-[11px] text-gray-400">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>Protected by PKCE S256 &amp; revocable anytime under Blog &gt; MCP Server.</span>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={handleDeny}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium cursor-pointer disabled:opacity-50"
                    >
                        <XCircle className="h-4 w-4" /> Deny
                    </button>
                    <button
                        type="button"
                        disabled={!canApprove || submitting}
                        onClick={handleApprove}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                    >
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        {submitting ? "Authorizing..." : "Approve Access"}
                    </button>
                </div>
            </div>
        </div>
    );
}
