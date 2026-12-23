"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
    Plus, Search, ArrowLeft, FileText, ImagePlus, Trash2, Loader2, ExternalLink,
    Sparkles, CheckSquare, Square, StopCircle, Upload, Shield, ChevronLeft, ChevronRight, Video, ImageOff
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { BlogRichEditor } from "@/components/BlogRichEditor";
import { parseVideoUrl } from "@/lib/videoEmbed";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100";
const labelCls = "block text-sm text-gray-600 mb-1.5";
const DEFAULT_BRAND_LOGO_URL = "https://www.lowkeysms.com/LowkeySmsLogo.png";

interface BlogPostItem {
    _id: string;
    title: string;
    slug: string;
    excerpt?: string;
    contentHtml: string;
    coverImage?: string;
    coverVideo?: string;
    category?: string;
    tags?: string[];
    status: "draft" | "published";
    publishedAt?: string;
    readingTimeMinutes?: number;
    views?: number;
    seo?: {
        metaTitle?: string;
        metaDescription?: string;
        ogImage?: string;
        keywords?: string;
    };
    updatedAt?: string;
}

const emptyForm = {
    title: "",
    slug: "",
    excerpt: "",
    contentHtml: "",
    coverImage: "",
    coverVideo: "",
    category: "Virtual Number Education",
    tags: "",
    status: "draft" as "draft" | "published",
    metaTitle: "",
    metaDescription: "",
    keywords: ""
};

const toSlug = (text: string) =>
    text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

export default function AdminBlogPage() {
    const [posts, setPosts] = useState<BlogPostItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [uploadingCoverVideo, setUploadingCoverVideo] = useState(false);
    const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
    const [coverFilter, setCoverFilter] = useState<"all" | "shared" | "unique" | "none">("all");
    const [removingCovers, setRemovingCovers] = useState(false);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [serverCoverCounts, setServerCoverCounts] = useState<Record<string, number>>({});
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<BlogPostItem | null>(null);
    const [form, setForm] = useState(emptyForm);
    const [slugTouched, setSlugTouched] = useState(false);
    const [showSeo, setShowSeo] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Selection & AI Batch Cover State
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [showAiPanel, setShowAiPanel] = useState(false);
    const [useLogoRef, setUseLogoRef] = useState(true);
    const [logoRefUrl, setLogoRefUrl] = useState(DEFAULT_BRAND_LOGO_URL);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const [aiModel, setAiModel] = useState<string>("gpt-image-2.6-flare");
    const [aiQuality, setAiQuality] = useState<"low" | "medium" | "high">("medium");
    const [aiInstructions, setAiInstructions] = useState("");

    // Single-post AI cover loading state inside editor
    const [generatingSingleCover, setGeneratingSingleCover] = useState(false);

    // Batch run progress state
    const [batchRunning, setBatchRunning] = useState(false);
    const [batchProgress, setBatchProgress] = useState<{
        total: number;
        done: number;
        succeeded: number;
        failed: number;
        currentTitle: string;
        errors: Array<{ title: string; error: string }>;
    } | null>(null);
    const batchCancelRef = useRef(false);

    const coverInputRef = useRef<HTMLInputElement | null>(null);
    const coverVideoInputRef = useRef<HTMLInputElement | null>(null);
    const logoInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchPosts = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.append("page", String(page));
            params.append("limit", String(limit));
            if (statusFilter !== "all") params.append("status", statusFilter);
            if (coverFilter !== "all") params.append("coverFilter", coverFilter);
            if (debouncedSearch) params.append("search", debouncedSearch);
            const res = await api.get(`/api/admin/blog?${params.toString()}`);
            const rows = Array.isArray(res?.data) ? res.data : [];
            setPosts(rows);
            setTotal(Number(res?.pagination?.total ?? rows.length));
            setTotalPages(Math.max(1, Number(res?.pagination?.totalPages ?? 1)));
            if (res?.coverUsageCounts && typeof res.coverUsageCounts === "object") {
                setServerCoverCounts(res.coverUsageCounts);
            }
        } catch (err) {
            console.error("Failed to fetch blog posts:", err);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, coverFilter, debouncedSearch, page, limit]);

    useEffect(() => {
        fetchPosts();
    }, [fetchPosts]);

    // Use global cover usage counts from server (falling back to current page if needed)
    const coverUsageCounts = useMemo(() => {
        if (Object.keys(serverCoverCounts).length > 0) return serverCoverCounts;
        const counts: Record<string, number> = {};
        for (const p of posts) {
            if (p.coverImage) {
                counts[p.coverImage] = (counts[p.coverImage] || 0) + 1;
            }
        }
        return counts;
    }, [serverCoverCounts, posts]);

    const visiblePosts = posts;

    const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
    const allVisibleSelected = visiblePosts.length > 0 && visiblePosts.every((p) => selectedSet.has(p._id));

    const toggleSelectAllVisible = () => {
        if (allVisibleSelected) {
            const visibleSet = new Set(visiblePosts.map((p) => p._id));
            setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
        } else {
            const merged = new Set(selectedIds);
            for (const p of visiblePosts) merged.add(p._id);
            setSelectedIds(Array.from(merged));
            setShowAiPanel(true);
        }
    };

    const toggleSelectOne = (id: string) => {
        setSelectedIds((prev) => {
            if (prev.includes(id)) return prev.filter((x) => x !== id);
            return [...prev, id];
        });
    };

    const openCreate = () => {
        setFeedback(null);
        setEditing(null);
        setForm(emptyForm);
        setSlugTouched(false);
        setShowSeo(false);
        setShowForm(true);
    };

    const openEdit = (post: BlogPostItem) => {
        setFeedback(null);
        setEditing(post);
        setForm({
            title: post.title || "",
            slug: post.slug || "",
            excerpt: post.excerpt || "",
            contentHtml: post.contentHtml || "",
            coverImage: post.coverImage || "",
            coverVideo: post.coverVideo || "",
            category: post.category || "Virtual Number Education",
            tags: Array.isArray(post.tags) ? post.tags.join(", ") : "",
            status: post.status || "draft",
            metaTitle: post.seo?.metaTitle || "",
            metaDescription: post.seo?.metaDescription || "",
            keywords: post.seo?.keywords || ""
        });
        setSlugTouched(true);
        setShowSeo(Boolean(post.seo?.metaTitle || post.seo?.metaDescription || post.seo?.keywords));
        setShowForm(true);
    };

    const closeForm = () => {
        setShowForm(false);
        setEditing(null);
        setForm(emptyForm);
    };

    const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingCover(true);
        setFeedback(null);
        try {
            const formData = new FormData();
            formData.append("image", file);
            const data = await api.upload("/api/admin/blog/upload-image", formData);
            if (data?.success && data.url) {
                setForm((prev) => ({ ...prev, coverImage: data.url }));
            } else {
                setFeedback({ type: "error", text: data?.message || "Failed to upload cover image." });
            }
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to upload cover image." });
        } finally {
            setUploadingCover(false);
            if (coverInputRef.current) coverInputRef.current.value = "";
        }
    };

    const handleCoverVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingCoverVideo(true);
        setFeedback(null);
        try {
            const formData = new FormData();
            formData.append("video", file);
            const data = await api.upload("/api/admin/blog/upload-video", formData);
            if (data?.success && data.url) {
                setForm((prev) => ({
                    ...prev,
                    coverVideo: data.url,
                    coverImage: prev.coverImage || data.posterUrl || ""
                }));
                setFeedback({ type: "success", text: "Cover video uploaded cleanly." });
            } else {
                setFeedback({ type: "error", text: data?.message || "Failed to upload cover video." });
            }
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to upload cover video." });
        } finally {
            setUploadingCoverVideo(false);
            if (coverVideoInputRef.current) coverVideoInputRef.current.value = "";
        }
    };

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingLogo(true);
        setFeedback(null);
        try {
            const formData = new FormData();
            formData.append("image", file);
            const data = await api.upload("/api/admin/blog/upload-image", formData);
            if (data?.success && data.url) {
                setLogoRefUrl(data.url);
                setUseLogoRef(true);
                setFeedback({ type: "success", text: "Reference logo uploaded and ready for AI cover generation." });
            } else {
                setFeedback({ type: "error", text: data?.message || "Failed to upload reference logo." });
            }
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to upload reference logo." });
        } finally {
            setUploadingLogo(false);
            if (logoInputRef.current) logoInputRef.current.value = "";
        }
    };

    const handleGenerateSingleCover = async () => {
        if (!form.title.trim()) {
            setFeedback({ type: "error", text: "Enter a post title first so ChatGPT knows what visual cover to create." });
            return;
        }
        setGeneratingSingleCover(true);
        setFeedback(null);
        try {
            const data = await api.post("/api/admin/blog/generate-cover", {
                postId: editing?._id || undefined,
                title: form.title.trim(),
                category: form.category.trim(),
                excerpt: form.excerpt.trim(),
                contentHtml: form.contentHtml,
                logoUrl: useLogoRef ? logoRefUrl.trim() : "",
                customInstructions: aiInstructions.trim(),
                model: aiModel,
                quality: aiQuality,
                skipRebuild: true
            });
            if (data?.success && data.url) {
                setForm((prev) => ({ ...prev, coverImage: data.url }));
                if (editing?._id) {
                    setPosts((prev) =>
                        prev.map((p) => (p._id === editing._id ? { ...p, coverImage: data.url } : p))
                    );
                }
                setFeedback({
                    type: "success",
                    text: data.note
                        ? `Cover generated (${data.modelUsed}). ${data.note}`
                        : `AI cover generated with ${data.modelUsed}${data.usedLogoReference ? " using your logo reference" : ""}.`
                });
            } else {
                setFeedback({ type: "error", text: data?.message || "Failed to generate cover image." });
            }
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to generate AI cover image." });
        } finally {
            setGeneratingSingleCover(false);
        }
    };

    const handleRunBatchCovers = async () => {
        const targets = posts.filter((p) => selectedSet.has(p._id));
        if (targets.length === 0) {
            setFeedback({ type: "error", text: "Select one or more articles first using the checkboxes." });
            return;
        }

        batchCancelRef.current = false;
        setBatchRunning(true);
        setFeedback(null);
        setBatchProgress({
            total: targets.length,
            done: 0,
            succeeded: 0,
            failed: 0,
            currentTitle: targets[0].title,
            errors: []
        });

        const updatedIds: string[] = [];
        let succeeded = 0;
        let failed = 0;
        const errors: Array<{ title: string; error: string }> = [];

        for (let i = 0; i < targets.length; i++) {
            if (batchCancelRef.current) break;
            const post = targets[i];
            setBatchProgress({
                total: targets.length,
                done: i,
                succeeded,
                failed,
                currentTitle: post.title,
                errors: [...errors]
            });

            try {
                const res = await api.post("/api/admin/blog/generate-cover", {
                    postId: post._id,
                    logoUrl: useLogoRef ? logoRefUrl.trim() : "",
                    customInstructions: aiInstructions.trim(),
                    model: aiModel,
                    quality: aiQuality,
                    skipRebuild: true
                });
                if (res?.success && res.url) {
                    succeeded += 1;
                    updatedIds.push(post._id);
                    setPosts((prev) =>
                        prev.map((row) =>
                            row._id === post._id
                                ? { ...row, coverImage: res.url, seo: { ...(row.seo || {}), ogImage: res.url } }
                                : row
                        )
                    );
                } else {
                    failed += 1;
                    errors.push({ title: post.title, error: res?.message || "Generation failed" });
                }
            } catch (err: any) {
                failed += 1;
                errors.push({ title: post.title, error: err?.message || "Request failed" });
            }
        }

        setBatchProgress({
            total: targets.length,
            done: succeeded + failed,
            succeeded,
            failed,
            currentTitle: batchCancelRef.current ? "Stopped by user" : "Syncing sitemap & static pages...",
            errors
        });

        if (updatedIds.length > 0) {
            try {
                await api.post("/api/admin/blog/batch-sync", { postIds: updatedIds });
            } catch (syncErr) {
                console.warn("Batch sync trigger skipped:", syncErr);
            }
        }

        setBatchRunning(false);
        setFeedback({
            type: succeeded > 0 ? "success" : "error",
            text: batchCancelRef.current
                ? `Batch stopped after ${succeeded} updated covers (${failed} failed).`
                : `AI cover batch complete: ${succeeded} updated, ${failed} failed. Static pages rebuild & IndexNow sync triggered.`
        });
    };

    const handleSave = async (targetStatus: "draft" | "published") => {
        if (!form.title.trim()) {
            setFeedback({ type: "error", text: "Enter a blog post title." });
            return;
        }
        if (!form.contentHtml.trim() || form.contentHtml === "<p></p>") {
            setFeedback({ type: "error", text: "Write some content for your post." });
            return;
        }
        setSaving(true);
        setFeedback(null);
        try {
            const payload = {
                title: form.title.trim(),
                slug: form.slug.trim() || toSlug(form.title),
                excerpt: form.excerpt.trim(),
                contentHtml: form.contentHtml,
                coverImage: form.coverImage.trim(),
                coverVideo: form.coverVideo.trim(),
                category: form.category.trim() || "Virtual Number Education",
                tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
                status: targetStatus,
                seo: {
                    metaTitle: form.metaTitle.trim(),
                    metaDescription: form.metaDescription.trim(),
                    ogImage: form.coverImage.trim(),
                    keywords: form.keywords.trim()
                }
            };

            if (editing?._id) {
                await api.put(`/api/admin/blog/${editing._id}`, payload);
                setFeedback({ type: "success", text: targetStatus === "published" ? "Blog post published." : "Draft updated." });
            } else {
                await api.post("/api/admin/blog", payload);
                setFeedback({ type: "success", text: targetStatus === "published" ? "Blog post published." : "Draft saved." });
            }
            closeForm();
            await fetchPosts();
        } catch (err: any) {
            setFeedback({
                type: "error",
                text: err?.response?.data?.message || err?.message || "Failed to save blog post."
            });
        } finally {
            setSaving(false);
        }
    };

    const handleBulkRemoveCovers = async (applyToAll: boolean) => {
        if (!applyToAll && selectedIds.length === 0) return;
        const msg = applyToAll
            ? "Remove cover images from ALL blog posts? Posts without images will render cleanly without a cover box."
            : `Remove cover images from ${selectedIds.length} selected blog post(s)?`;
        if (!window.confirm(msg)) return;

        setRemovingCovers(true);
        setFeedback(null);
        try {
            const res = await api.post("/api/admin/blog/bulk-remove-covers", {
                postIds: applyToAll ? [] : selectedIds,
                applyToAll
            });
            if (res?.success) {
                setSelectedIds([]);
                setFeedback({ type: "success", text: res.message || "Cover images removed." });
                await fetchPosts();
            } else {
                setFeedback({ type: "error", text: res?.message || "Failed to remove cover images." });
            }
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.message || "Failed to remove cover images." });
        } finally {
            setRemovingCovers(false);
        }
    };

    const handleDelete = async (post: BlogPostItem) => {
        if (!window.confirm(`Delete "${post.title}" permanently?`)) return;
        try {
            await api.delete(`/api/admin/blog/${post._id}`);
            setSelectedIds((prev) => prev.filter((id) => id !== post._id));
            setFeedback({ type: "success", text: "Blog post deleted." });
            await fetchPosts();
        } catch (err: any) {
            setFeedback({ type: "error", text: err?.response?.data?.message || "Failed to delete post." });
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading blog posts...</div>;

    return (
        <div className="space-y-6 pb-12">
            {/* Hidden shared file input for Reference Logo upload */}
            <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
            />

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    {showForm && (
                        <button type="button" onClick={closeForm} className="mb-2 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 cursor-pointer">
                            <ArrowLeft className="h-4 w-4" /> Back to blog
                        </button>
                    )}
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        {showForm ? (editing ? "Edit post" : "New blog post") : "Blog"}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {showForm
                            ? "Write SEO-optimized articles with rich formatting, AI-generated cover images, and inline media."
                            : `Manage ${posts.length} articles or batch-generate unique ChatGPT cover images per post.`}
                    </p>
                </div>
                {!showForm && (
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/blog/mcp"
                            className="inline-flex items-center justify-center rounded-md bg-white px-3.5 py-2 text-sm font-medium text-gray-800 hover:bg-gray-100"
                        >
                            <Shield className="mr-1.5 h-4 w-4 text-blue-600" />
                            MCP Server
                        </Link>
                        <button
                            type="button"
                            onClick={() => setShowAiPanel((v) => !v)}
                            className={cn(
                                "inline-flex items-center justify-center rounded-md px-3.5 py-2 text-sm font-medium cursor-pointer transition-colors",
                                showAiPanel
                                    ? "bg-purple-600 text-white hover:bg-purple-700"
                                    : "bg-gray-900 text-white hover:bg-gray-800"
                            )}
                        >
                            <Sparkles className="mr-2 h-4 w-4" />
                            AI Cover Studio {selectedIds.length > 0 ? `(${selectedIds.length})` : ""}
                        </button>
                        <button
                            type="button"
                            onClick={openCreate}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
                        >
                            <Plus className="mr-2 h-4 w-4" /> New Post
                        </button>
                    </div>
                )}
            </div>

            {feedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium",
                    feedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    {feedback.text}
                </div>
            )}

            {showForm ? (
                <div className="bg-white rounded-2xl px-5 py-6 sm:px-6 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <label className={labelCls}>Title</label>
                            <input
                                type="text"
                                className={field}
                                placeholder="e.g. How to Verify WhatsApp Safely with a Virtual Number"
                                value={form.title}
                                onChange={(e) => {
                                    const nextTitle = e.target.value;
                                    setForm((prev) => ({
                                        ...prev,
                                        title: nextTitle,
                                        slug: slugTouched ? prev.slug : toSlug(nextTitle)
                                    }));
                                }}
                            />
                        </div>

                        <div>
                            <label className={labelCls}>URL Slug</label>
                            <input
                                type="text"
                                className={`${field} font-mono text-xs`}
                                placeholder="how-to-verify-whatsapp"
                                value={form.slug}
                                onChange={(e) => {
                                    setSlugTouched(true);
                                    setForm({ ...form, slug: e.target.value });
                                }}
                            />
                        </div>

                        <div>
                            <label className={labelCls}>Category</label>
                            <select
                                className={field}
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            >
                                <option value="SMS Technology & Privacy">SMS Technology &amp; Privacy</option>
                                <option value="Virtual Number Education">Virtual Number Education</option>
                                <option value="eSIM Education">eSIM Education</option>
                                <option value="International Connectivity">International Connectivity</option>
                                <option value="Developer API Tutorials">Developer API Tutorials</option>
                                <option value="Troubleshooting">Troubleshooting</option>
                                <option value="Product Updates">Product Updates</option>
                                <option value="Business & Integration Guides">Business &amp; Integration Guides</option>
                            </select>
                        </div>

                        <div className="sm:col-span-2">
                            <label className={labelCls}>Excerpt (short summary)</label>
                            <textarea
                                rows={2}
                                className={field}
                                placeholder="A 1-2 sentence summary shown on the blog index and social previews..."
                                value={form.excerpt}
                                onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className={labelCls}>Tags (comma separated)</label>
                            <input
                                type="text"
                                className={field}
                                placeholder="whatsapp, virtual numbers, otp, nigeria"
                                value={form.tags}
                                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                            />
                        </div>
                    </div>

                    {/* Cover Image Uploader + Single-Post AI Cover Generator */}
                    <div className="space-y-3">
                        <label className={labelCls}>Cover image</label>
                        <input
                            ref={coverInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleCoverUpload}
                            className="hidden"
                        />
                        {form.coverImage ? (
                            <div className="relative rounded-xl overflow-hidden bg-gray-50 max-w-xl">
                                <img src={form.coverImage} alt="Cover preview" className="w-full h-52 object-cover" />
                                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={generatingSingleCover}
                                        onClick={handleGenerateSingleCover}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                        {generatingSingleCover ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                                        {generatingSingleCover ? "Generating..." : "AI Regenerate"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => coverInputRef.current?.click()}
                                        className="px-2.5 py-1 rounded-lg bg-white/95 text-gray-900 text-xs font-semibold cursor-pointer"
                                    >
                                        Replace
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setForm({ ...form, coverImage: "" })}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                                        title="Disable / remove cover image"
                                    >
                                        <ImageOff size={12} /> Remove Image
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <button
                                        type="button"
                                        disabled={uploadingCover}
                                        onClick={() => coverInputRef.current?.click()}
                                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gray-50 hover:bg-gray-100 text-sm font-medium text-gray-700 cursor-pointer disabled:opacity-50"
                                    >
                                        {uploadingCover ? <Loader2 size={16} className="animate-spin text-blue-600" /> : <ImagePlus size={16} className="text-blue-600" />}
                                        <span>{uploadingCover ? "Uploading cover image..." : "Upload cover image"}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={generatingSingleCover}
                                        onClick={handleGenerateSingleCover}
                                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-sm font-medium text-purple-800 cursor-pointer disabled:opacity-50"
                                    >
                                        {generatingSingleCover ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                        <span>{generatingSingleCover ? "Generating AI cover..." : "Generate Cover With ChatGPT AI"}</span>
                                    </button>
                                </div>
                                <p className="text-xs text-gray-400">
                                    No cover image set — this post will display cleanly as a text-only article (unless you add a cover video below).
                                </p>
                            </div>
                        )}

                        {/* Compact Model, Quality, Logo Reference & Prompt Bar for Single-Post AI Generation */}
                        <div className="rounded-xl bg-gray-50 p-3 space-y-2.5 max-w-2xl text-xs">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <select
                                    value={aiModel}
                                    disabled={generatingSingleCover}
                                    onChange={(e) => setAiModel(e.target.value)}
                                    aria-label="AI Image Model"
                                    className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-gray-800 outline-none cursor-pointer"
                                >
                                    <option value="gpt-image-2.6-flare">gpt-image-2.6-flare (Recommended)</option>
                                    <option value="gpt-image-2.6-sunburst">gpt-image-2.6-sunburst (Highest Precision)</option>
                                    <option value="chatgpt-image-latest">chatgpt-image-latest</option>
                                    <option value="gpt-image-2.5-flare">gpt-image-2.5-flare</option>
                                    <option value="gpt-image-2.5-sunburst">gpt-image-2.5-sunburst</option>
                                    <option value="gpt-image-1.5">gpt-image-1.5</option>
                                    <option value="gpt-image-1-mini">gpt-image-1-mini (Budget)</option>
                                </select>
                                <select
                                    value={aiQuality}
                                    disabled={generatingSingleCover}
                                    onChange={(e) => setAiQuality(e.target.value as "low" | "medium" | "high")}
                                    aria-label="AI Image Quality"
                                    className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-gray-800 outline-none cursor-pointer"
                                >
                                    <option value="low">Low quality</option>
                                    <option value="medium">Medium quality</option>
                                    <option value="high">High quality</option>
                                </select>
                                <label className="inline-flex items-center gap-1.5 font-medium text-gray-700 shrink-0 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={useLogoRef}
                                        onChange={(e) => setUseLogoRef(e.target.checked)}
                                        className="rounded border-gray-300"
                                    />
                                    Include Logo Ref
                                </label>
                                {useLogoRef && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {logoRefUrl && <img src={logoRefUrl} alt="Logo" className="w-6 h-6 rounded object-contain bg-gray-900 p-0.5" />}
                                        <button
                                            type="button"
                                            disabled={uploadingLogo}
                                            onClick={() => logoInputRef.current?.click()}
                                            className="px-2 py-1 rounded bg-white text-gray-700 hover:bg-gray-100 font-medium cursor-pointer"
                                        >
                                            {uploadingLogo ? "Uploading..." : "Change Logo"}
                                        </button>
                                    </div>
                                )}
                            </div>
                            <input
                                type="text"
                                className="w-full rounded-lg bg-white px-2.5 py-1.5 text-xs text-gray-800 outline-none placeholder:text-gray-400"
                                placeholder="Optional art direction (e.g. clean off-white corporate style with minimal blue icon)"
                                value={aiInstructions}
                                onChange={(e) => setAiInstructions(e.target.value)}
                            />
                        </div>

                        {/* Optional Cover Video (YouTube, Vimeo, Loom, TikTok, or Uploaded MP4/WebM) */}
                        <div className="pt-2 space-y-2.5">
                            <label className={labelCls}>
                                Cover video <span className="text-gray-400 font-normal">(optional — displays video as hero cover instead of image; keep cover image as SEO thumbnail)</span>
                            </label>
                            <input
                                ref={coverVideoInputRef}
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime,video/*"
                                onChange={handleCoverVideoUpload}
                                className="hidden"
                            />
                            <div className="flex flex-wrap items-center gap-2 max-w-2xl">
                                <input
                                    type="url"
                                    className={`${field} flex-1 min-w-[220px]`}
                                    placeholder="Paste YouTube, Vimeo, Loom, TikTok, or .mp4/.webm URL..."
                                    value={form.coverVideo}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const parsed = parseVideoUrl(val);
                                        setForm((prev) => ({
                                            ...prev,
                                            coverVideo: val,
                                            coverImage: prev.coverImage || parsed?.poster || ""
                                        }));
                                    }}
                                />
                                <button
                                    type="button"
                                    disabled={uploadingCoverVideo}
                                    onClick={() => coverVideoInputRef.current?.click()}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-medium text-gray-800 cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                    {uploadingCoverVideo ? <Loader2 size={14} className="animate-spin text-blue-600" /> : <Video size={14} className="text-blue-600" />}
                                    {uploadingCoverVideo ? "Uploading..." : "Upload Video"}
                                </button>
                                {form.coverVideo && (
                                    <button
                                        type="button"
                                        onClick={() => setForm((prev) => ({ ...prev, coverVideo: "" }))}
                                        className="p-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                                        title="Remove cover video"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                            {form.coverVideo && (() => {
                                const parsed = parseVideoUrl(form.coverVideo);
                                if (!parsed) {
                                    return <p className="text-xs text-amber-700">Enter a valid YouTube, Vimeo, Loom, TikTok, or direct MP4/WebM video URL.</p>;
                                }
                                return (
                                    <div className="rounded-xl overflow-hidden bg-black aspect-video max-w-xl">
                                        {parsed.kind === "video" ? (
                                            <video src={parsed.src} poster={form.coverImage || parsed.poster} controls playsInline preload="metadata" className="w-full h-full" />
                                        ) : (
                                            <iframe
                                                src={parsed.src}
                                                className="w-full h-full border-0"
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                                allowFullScreen
                                            />
                                        )}
                                    </div>
                                );
                            })()}
                        </div>
                    </div>

                    {/* Rich Text Editor */}
                    <div>
                        <label className={labelCls}>Article content (use the Image button in the toolbar to embed inline images)</label>
                        <BlogRichEditor
                            value={form.contentHtml}
                            onChange={(html) => setForm((prev) => ({ ...prev, contentHtml: html }))}
                        />
                    </div>

                    {/* Collapsible SEO Overrides */}
                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={() => setShowSeo((s) => !s)}
                            className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                            {showSeo ? "Hide SEO settings" : "Customize SEO meta title, description & keywords"}
                        </button>
                        {showSeo && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3 pt-3 border-t border-gray-100">
                                <div>
                                    <label className={labelCls}>Meta title (optional)</label>
                                    <input
                                        type="text"
                                        className={field}
                                        placeholder={form.title || "Defaults to post title"}
                                        value={form.metaTitle}
                                        onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>SEO keywords (optional)</label>
                                    <input
                                        type="text"
                                        className={field}
                                        placeholder="virtual number, sms verification, globe verify"
                                        value={form.keywords}
                                        onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>Meta description (optional)</label>
                                    <textarea
                                        rows={2}
                                        className={field}
                                        placeholder={form.excerpt || "Defaults to post excerpt"}
                                        value={form.metaDescription}
                                        onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-gray-100">
                        <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50 cursor-pointer">
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSave("draft")}
                            className="px-5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-medium disabled:opacity-50 cursor-pointer"
                        >
                            {saving ? "Saving..." : "Save Draft"}
                        </button>
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSave("published")}
                            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                        >
                            {saving ? "Publishing..." : editing?.status === "published" ? "Update Published Post" : "Publish Post"}
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    {/* Batch AI Cover Studio Panel */}
                    {showAiPanel && (
                        <div className="rounded-2xl bg-white p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                                <div>
                                    <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-purple-600" />
                                        Batch ChatGPT Cover Generator
                                    </h2>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Select articles in the table below. Each selected article gets its own custom visual cover generated from its title &amp; content and uploaded to Cloudinary.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const sharedIds = posts
                                                .filter((p) => !p.coverImage || (coverUsageCounts[p.coverImage] || 0) > 1)
                                                .map((p) => p._id);
                                            setSelectedIds(sharedIds);
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium cursor-pointer"
                                    >
                                        Select Shared Covers ({posts.filter((p) => !p.coverImage || (coverUsageCounts[p.coverImage] || 0) > 1).length})
                                    </button>
                                    {selectedIds.length > 0 && (
                                        <button
                                            type="button"
                                            disabled={batchRunning}
                                            onClick={() => setSelectedIds([])}
                                            className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 font-medium cursor-pointer disabled:opacity-50"
                                        >
                                            Clear ({selectedIds.length})
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                                {/* Logo Reference Block */}
                                <div className="md:col-span-4 rounded-xl bg-gray-50 p-3.5 space-y-2.5">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-gray-800 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={useLogoRef}
                                            onChange={(e) => setUseLogoRef(e.target.checked)}
                                            className="rounded border-gray-300"
                                        />
                                        Use brand logo as reference image
                                    </label>
                                    {useLogoRef && (
                                        <div className="flex items-center gap-3">
                                            {logoRefUrl ? (
                                                <img src={logoRefUrl} alt="Brand logo ref" className="w-11 h-11 rounded-lg object-contain bg-gray-950 p-1 shrink-0" />
                                            ) : (
                                                <div className="w-11 h-11 rounded-lg bg-gray-200 shrink-0" />
                                            )}
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <button
                                                    type="button"
                                                    disabled={uploadingLogo || batchRunning}
                                                    onClick={() => logoInputRef.current?.click()}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-xs font-semibold text-gray-800 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
                                                >
                                                    <Upload size={12} />
                                                    {uploadingLogo ? "Uploading..." : "Upload Custom Logo"}
                                                </button>
                                                <input
                                                    type="text"
                                                    value={logoRefUrl}
                                                    onChange={(e) => setLogoRefUrl(e.target.value)}
                                                    placeholder="https://..."
                                                    className="w-full rounded bg-white px-2 py-1 text-[11px] font-mono text-gray-600 outline-none"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Model + Quality + Prompt */}
                                <div className="md:col-span-8 space-y-3">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs text-gray-600 mb-1">ChatGPT Image Model</label>
                                            <select
                                                value={aiModel}
                                                disabled={batchRunning}
                                                onChange={(e) => setAiModel(e.target.value as any)}
                                                className={field}
                                            >
                                                <option value="gpt-image-2.6-flare">gpt-image-2.6-flare (Recommended + Logo Ref)</option>
                                                <option value="gpt-image-2.6-sunburst">gpt-image-2.6-sunburst (Highest Precision &amp; Edits)</option>
                                                <option value="chatgpt-image-latest">chatgpt-image-latest</option>
                                                <option value="gpt-image-2.5-flare">gpt-image-2.5-flare</option>
                                                <option value="gpt-image-2.5-sunburst">gpt-image-2.5-sunburst</option>
                                                <option value="gpt-image-1.5">gpt-image-1.5</option>
                                                <option value="gpt-image-1-mini">gpt-image-1-mini (Budget)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs text-gray-600 mb-1">Image Quality</label>
                                            <select
                                                value={aiQuality}
                                                disabled={batchRunning}
                                                onChange={(e) => setAiQuality(e.target.value as any)}
                                                className={field}
                                            >
                                                <option value="low">Low (Fastest batch)</option>
                                                <option value="medium">Medium (Balanced &amp; crisp)</option>
                                                <option value="high">High (Maximum detail)</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Custom style instructions for ChatGPT (optional)</label>
                                        <input
                                            type="text"
                                            disabled={batchRunning}
                                            value={aiInstructions}
                                            onChange={(e) => setAiInstructions(e.target.value)}
                                            placeholder="e.g. Clean minimalist off-white & slate corporate SaaS style, subtle blue accent, logo in top-left, no bright neon"
                                            className={field}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Action & Progress Footer */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-gray-100">
                                <div className="text-xs text-gray-500">
                                    {batchProgress ? (
                                        <span>
                                            Progress: <strong className="text-gray-900">{batchProgress.done} / {batchProgress.total}</strong> ({batchProgress.succeeded} ok, {batchProgress.failed} failed) · <span className="truncate">{batchProgress.currentTitle}</span>
                                        </span>
                                    ) : (
                                        <span>Ready: <strong>{selectedIds.length}</strong> article(s) selected</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    {batchRunning ? (
                                        <button
                                            type="button"
                                            onClick={() => { batchCancelRef.current = true; }}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                                        >
                                            <StopCircle size={14} /> Stop Batch
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={selectedIds.length === 0}
                                            onClick={handleRunBatchCovers}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                        >
                                            <Sparkles size={14} />
                                            Generate Unique AI Covers for {selectedIds.length} Selected
                                        </button>
                                    )}
                                </div>
                            </div>

                            {batchProgress && batchProgress.total > 0 && (
                                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-purple-600 transition-all duration-300"
                                        style={{ width: `${Math.round((batchProgress.done / batchProgress.total) * 100)}%` }}
                                    />
                                </div>
                            )}

                            {batchProgress && batchProgress.errors.length > 0 && (
                                <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700 space-y-1 max-h-32 overflow-y-auto">
                                    {batchProgress.errors.map((e, i) => (
                                        <div key={i}><strong>{e.title}:</strong> {e.error}</div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Search & Filters */}
                    <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search title, slug, category, tag..."
                                className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm outline-none"
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {(["all", "published", "draft"] as const).map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => {
                                        setStatusFilter(st);
                                        setPage(1);
                                    }}
                                    className={cn(
                                        "px-3 py-2 rounded-xl text-xs font-medium capitalize cursor-pointer transition-colors",
                                        statusFilter === st ? "bg-gray-900 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
                                    )}
                                >
                                    {st}
                                </button>
                            ))}
                            <span className="text-gray-300 px-1">|</span>
                            {([
                                { id: "all", label: "All Covers" },
                                { id: "shared", label: "Shared/Default" },
                                { id: "unique", label: "Unique Covers" },
                                { id: "none", label: "No Image" }
                            ] as const).map((cf) => (
                                <button
                                    key={cf.id}
                                    type="button"
                                    onClick={() => {
                                        setCoverFilter(cf.id);
                                        setPage(1);
                                    }}
                                    className={cn(
                                        "px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors",
                                        coverFilter === cf.id ? "bg-purple-600 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
                                    )}
                                >
                                    {cf.label}
                                </button>
                            ))}
                            <button
                                type="button"
                                disabled={removingCovers || total === 0}
                                onClick={() => handleBulkRemoveCovers(true)}
                                title="Remove cover images from all blog posts"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium cursor-pointer disabled:opacity-40 transition-colors"
                            >
                                {removingCovers ? <Loader2 size={13} className="animate-spin" /> : <ImageOff size={13} />}
                                Remove All Images
                            </button>
                            <select
                                value={limit}
                                onChange={(e) => {
                                    setLimit(Number(e.target.value));
                                    setPage(1);
                                }}
                                aria-label="Posts per page"
                                className="px-3 py-2 rounded-xl bg-white text-xs font-medium text-gray-700 outline-none cursor-pointer"
                            >
                                <option value={10}>10 / page</option>
                                <option value={20}>20 / page</option>
                                <option value={50}>50 / page</option>
                                <option value={100}>100 / page</option>
                            </select>
                        </div>
                    </div>

                    {/* Bulk Selection Action Bar */}
                    {selectedIds.length > 0 && (
                        <div className="rounded-xl bg-gray-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium">
                                <strong>{selectedIds.length}</strong> article{selectedIds.length === 1 ? "" : "s"} selected
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={removingCovers}
                                    onClick={() => handleBulkRemoveCovers(false)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                                >
                                    {removingCovers ? <Loader2 size={13} className="animate-spin" /> : <ImageOff size={13} />}
                                    Remove Cover Images ({selectedIds.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowAiPanel(true)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold cursor-pointer"
                                >
                                    <Sparkles size={13} /> AI Cover Studio
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Posts Table */}
                    <div className="rounded-2xl bg-white overflow-x-auto">
                        <table className="min-w-full">
                            <thead className="text-xs uppercase text-gray-400">
                                <tr>
                                    <th className="pl-5 pr-2 py-3 text-left w-10">
                                        <button
                                            type="button"
                                            onClick={toggleSelectAllVisible}
                                            title={allVisibleSelected ? "Unselect all visible" : "Select all visible"}
                                            className="text-gray-500 hover:text-gray-900 cursor-pointer"
                                        >
                                            {allVisibleSelected ? <CheckSquare size={16} className="text-purple-600" /> : <Square size={16} />}
                                        </button>
                                    </th>
                                    <th className="px-4 py-3 text-left font-medium">Article ({total})</th>
                                    <th className="px-4 py-3 text-left font-medium">Category</th>
                                    <th className="px-4 py-3 text-left font-medium">Status</th>
                                    <th className="px-4 py-3 text-left font-medium">Views</th>
                                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visiblePosts.map((post) => {
                                    const isSelected = selectedSet.has(post._id);
                                    const hasNoImage = !post.coverImage;
                                    const isSharedCover = Boolean(post.coverImage) && (coverUsageCounts[post.coverImage!] || 0) > 1;
                                    return (
                                        <tr key={post._id} className={cn("hover:bg-gray-50", isSelected && "bg-purple-50/40")}>
                                            <td className="pl-5 pr-2 py-4">
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSelectOne(post._id)}
                                                    className="text-gray-500 hover:text-gray-900 cursor-pointer"
                                                    aria-label={`Select ${post.title}`}
                                                >
                                                    {isSelected ? <CheckSquare size={16} className="text-purple-600" /> : <Square size={16} />}
                                                </button>
                                            </td>
                                            <td className="px-4 py-4 text-sm">
                                                <div className="flex items-center gap-3">
                                                    {post.coverImage ? (
                                                        <img src={post.coverImage} alt="" className="w-12 h-9 rounded-lg object-cover shrink-0 bg-gray-100" />
                                                    ) : (
                                                        <div className="w-12 h-9 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-gray-400">
                                                            <FileText size={15} />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <div className="font-medium text-gray-900 truncate max-w-md">{post.title}</div>
                                                        <div className="text-xs text-gray-400 font-mono truncate max-w-md flex items-center gap-2">
                                                            <span>/blog/{post.slug}</span>
                                                            {post.coverVideo && (
                                                                <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium inline-flex items-center gap-1">
                                                                    <Video size={10} /> video cover
                                                                </span>
                                                            )}
                                                            {hasNoImage && !post.coverVideo && (
                                                                <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-medium">
                                                                    no image
                                                                </span>
                                                            )}
                                                            {isSharedCover && (
                                                                <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                                                                    shared cover
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-sm text-gray-600">{post.category || "Virtual Number Education"}</td>
                                            <td className="px-4 py-4">
                                                <span className={cn(
                                                    "px-2.5 py-1 rounded-full text-xs font-medium capitalize",
                                                    post.status === "published" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"
                                                )}>
                                                    {post.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4 text-sm text-gray-600">{post.views || 0}</td>
                                            <td className="px-6 py-4 text-right text-sm whitespace-nowrap space-x-3">
                                                {post.status === "published" && (
                                                    <a
                                                        href={`https://www.lowkeysms.com/blog/${post.slug}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-900 font-medium"
                                                    >
                                                        View <ExternalLink size={12} />
                                                    </a>
                                                )}
                                                <button type="button" onClick={() => openEdit(post)} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                                    Edit
                                                </button>
                                                <button type="button" onClick={() => handleDelete(post)} className="text-red-600 font-semibold hover:underline cursor-pointer">
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {visiblePosts.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-500">
                                            <FileText className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                                            No blog posts match the current filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>

                        {/* Pagination Footer */}
                        {total > 0 && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-t border-gray-100 text-xs text-gray-500">
                                <div>
                                    Showing{" "}
                                    <strong className="text-gray-900">
                                        {(page - 1) * limit + 1}–{Math.min(page * limit, total)}
                                    </strong>{" "}
                                    of <strong className="text-gray-900">{total}</strong> articles
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={page <= 1 || loading}
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium disabled:opacity-40 cursor-pointer"
                                    >
                                        <ChevronLeft size={14} /> Prev
                                    </button>
                                    <span className="px-2.5 py-1 text-gray-700 font-medium">
                                        Page {page} of {totalPages}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={page >= totalPages || loading}
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium disabled:opacity-40 cursor-pointer"
                                    >
                                        Next <ChevronRight size={14} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
