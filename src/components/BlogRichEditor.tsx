"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import LinkExtension from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import {
    Bold, Italic, Underline as UnderlineIcon, Heading2, Heading3,
    List, ListOrdered, Quote, Code, Link as LinkIcon, ImagePlus, Undo2, Redo2, Loader2, Sparkles, Video, Upload, X
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { parseVideoUrl } from "@/lib/videoEmbed";

const VideoEmbedNode = Node.create({
    name: "videoEmbed",
    group: "block",
    atom: true,
    draggable: true,

    addAttributes() {
        return {
            src: { default: null },
            kind: { default: "iframe" }
        };
    },

    parseHTML() {
        return [
            {
                tag: "div[data-video-embed]",
                getAttrs: (el) => {
                    const node = el as HTMLElement;
                    const iframe = node.querySelector("iframe");
                    if (iframe?.getAttribute("src")) {
                        return { src: iframe.getAttribute("src"), kind: "iframe" };
                    }
                    const video = node.querySelector("video");
                    if (video?.getAttribute("src")) {
                        return { src: video.getAttribute("src"), kind: "video" };
                    }
                    return false;
                }
            },
            {
                tag: "iframe[src]",
                getAttrs: (el) => ({ src: (el as HTMLElement).getAttribute("src"), kind: "iframe" })
            },
            {
                tag: "video[src]",
                getAttrs: (el) => ({ src: (el as HTMLElement).getAttribute("src"), kind: "video" })
            }
        ];
    },

    renderHTML({ HTMLAttributes }) {
        const src = String(HTMLAttributes.src || "");
        const kind = HTMLAttributes.kind === "video" ? "video" : "iframe";
        if (kind === "video") {
            return [
                "div",
                mergeAttributes({ class: "gv-video-embed", "data-video-embed": "video" }),
                ["video", { src, controls: "true", playsinline: "true", preload: "metadata" }]
            ];
        }
        return [
            "div",
            mergeAttributes({ class: "gv-video-embed", "data-video-embed": "iframe" }),
            [
                "iframe",
                {
                    src,
                    allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
                    allowfullscreen: "true",
                    loading: "lazy",
                    referrerpolicy: "strict-origin-when-cross-origin"
                }
            ]
        ];
    }
});

const MARKDOWN_HINT_RE = /(^|\n)\s*(#{1,3}\s+|[-*]\s+|\d+\.\s+|>\s+|```)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(`[^`\n]+`)|(\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/;

function escapeHtml(str: string): string {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function formatInlineMarkdown(text: string): string {
    let out = escapeHtml(text);
    // Inline code
    out = out.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    // Links [label](https://...)
    out = out.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
    // Bold **text** or __text__
    out = out.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    // Italic *text* or _text_
    out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    out = out.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, "$1<em>$2</em>");
    return out;
}

function markdownToHtml(md: string): string {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    const html: string[] = [];
    let inUl = false;
    let inOl = false;
    let inCode = false;
    let codeLines: string[] = [];

    const closeLists = () => {
        if (inUl) { html.push("</ul>"); inUl = false; }
        if (inOl) { html.push("</ol>"); inOl = false; }
    };

    for (const rawLine of lines) {
        const line = rawLine;
        if (line.trim().startsWith("```")) {
            closeLists();
            if (!inCode) {
                inCode = true;
                codeLines = [];
            } else {
                html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
                inCode = false;
            }
            continue;
        }
        if (inCode) {
            codeLines.push(line);
            continue;
        }

        const trimmed = line.trim();
        if (!trimmed) {
            closeLists();
            continue;
        }

        const h3 = trimmed.match(/^###\s+(.+)$/);
        if (h3) { closeLists(); html.push(`<h3>${formatInlineMarkdown(h3[1])}</h3>`); continue; }

        const h2 = trimmed.match(/^#{1,2}\s+(.+)$/);
        if (h2) { closeLists(); html.push(`<h2>${formatInlineMarkdown(h2[1])}</h2>`); continue; }

        const quote = trimmed.match(/^>\s+(.+)$/);
        if (quote) { closeLists(); html.push(`<blockquote><p>${formatInlineMarkdown(quote[1])}</p></blockquote>`); continue; }

        const ul = trimmed.match(/^[-*]\s+(.+)$/);
        if (ul) {
            if (inOl) { html.push("</ol>"); inOl = false; }
            if (!inUl) { html.push("<ul>"); inUl = true; }
            html.push(`<li>${formatInlineMarkdown(ul[1])}</li>`);
            continue;
        }

        const ol = trimmed.match(/^\d+\.\s+(.+)$/);
        if (ol) {
            if (inUl) { html.push("</ul>"); inUl = false; }
            if (!inOl) { html.push("<ol>"); inOl = true; }
            html.push(`<li>${formatInlineMarkdown(ol[1])}</li>`);
            continue;
        }

        closeLists();
        html.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
    }

    if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    }
    closeLists();
    return html.join("");
}

interface BlogRichEditorProps {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
}

export function BlogRichEditor({ value, onChange, placeholder = "Write your article here..." }: BlogRichEditorProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const videoInputRef = useRef<HTMLInputElement | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadingVideo, setUploadingVideo] = useState(false);
    const [showVideoBar, setShowVideoBar] = useState(false);
    const [videoUrlInput, setVideoUrlInput] = useState("");
    const [videoError, setVideoError] = useState("");

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3] }
            }),
            Underline,
            LinkExtension.configure({
                openOnClick: false,
                HTMLAttributes: {
                    class: "text-blue-600 underline"
                }
            }),
            Image.configure({
                HTMLAttributes: {
                    class: "rounded-xl max-w-full h-auto my-4"
                }
            }),
            VideoEmbedNode,
            Placeholder.configure({ placeholder })
        ],
        content: value,
        editorProps: {
            attributes: {
                class: "min-h-[340px] px-4 py-3.5 text-sm text-gray-900 outline-none leading-relaxed [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_blockquote]:border-l-4 [&_blockquote]:border-blue-500 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-3 [&_pre]:bg-gray-900 [&_pre]:text-gray-100 [&_pre]:rounded-xl [&_pre]:p-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_code]:bg-gray-200/70 [&_code]:px-1 [&_code]:rounded [&_p]:my-2 [&_.gv-video-embed]:my-4 [&_.gv-video-embed]:rounded-xl [&_.gv-video-embed]:overflow-hidden [&_.gv-video-embed]:bg-black [&_.gv-video-embed]:aspect-video [&_.gv-video-embed_iframe]:w-full [&_.gv-video-embed_iframe]:h-full [&_.gv-video-embed_iframe]:border-0 [&_.gv-video-embed_video]:w-full [&_.gv-video-embed_video]:h-full"
            },
            handlePaste: (_view, event) => {
                const htmlData = event.clipboardData?.getData("text/html");
                const plainText = event.clipboardData?.getData("text/plain") || "";
                // If user pastes plain text containing Markdown (**, ##, -, [link](url), etc.), auto-format it!
                if (!htmlData && plainText && MARKDOWN_HINT_RE.test(plainText)) {
                    event.preventDefault();
                    const converted = markdownToHtml(plainText);
                    editor?.chain().focus().insertContent(converted).run();
                    return true;
                }
                return false;
            }
        },
        onUpdate: ({ editor: ed }) => {
            onChange(ed.getHTML());
        }
    });

    // Keep editor synced when switching between posts
    useEffect(() => {
        if (!editor) return;
        if (value !== editor.getHTML()) {
            editor.commands.setContent(value || "", { emitUpdate: false });
        }
    }, [value, editor]);

    const handleInsertImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !editor) return;
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("image", file);
            const data = await api.upload("/api/admin/blog/upload-image", formData);
            if (data?.success && data.url) {
                editor.chain().focus().setImage({ src: data.url, alt: file.name }).run();
            } else {
                alert(data?.message || "Failed to upload image.");
            }
        } catch (err: any) {
            alert(err?.message || "Failed to upload image.");
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleInsertVideoUrl = () => {
        if (!editor) return;
        setVideoError("");
        const parsed = parseVideoUrl(videoUrlInput);
        if (!parsed) {
            setVideoError("Paste a valid YouTube, Vimeo, Loom, TikTok, Streamable, or direct .mp4/.webm video URL.");
            return;
        }
        editor
            .chain()
            .focus()
            .insertContent({ type: "videoEmbed", attrs: { src: parsed.src, kind: parsed.kind } })
            .run();
        setVideoUrlInput("");
        setShowVideoBar(false);
    };

    const handleUploadInlineVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !editor) return;
        setUploadingVideo(true);
        setVideoError("");
        try {
            const formData = new FormData();
            formData.append("video", file);
            const data = await api.upload("/api/admin/blog/upload-video", formData);
            if (data?.success && data.url) {
                editor
                    .chain()
                    .focus()
                    .insertContent({ type: "videoEmbed", attrs: { src: data.url, kind: "video" } })
                    .run();
                setShowVideoBar(false);
            } else {
                setVideoError(data?.message || "Failed to upload video.");
            }
        } catch (err: any) {
            setVideoError(err?.message || "Failed to upload video.");
        } finally {
            setUploadingVideo(false);
            if (videoInputRef.current) videoInputRef.current.value = "";
        }
    };

    const handleFormatMarkdown = () => {
        if (!editor) return;
        const plain = editor.getText({ blockSeparator: "\n\n" });
        if (!plain.trim() || !MARKDOWN_HINT_RE.test(plain)) return;
        const converted = markdownToHtml(plain);
        editor.commands.setContent(converted);
        onChange(editor.getHTML());
    };

    const handleSetLink = () => {
        if (!editor) return;
        const previousUrl = editor.getAttributes("link").href || "";
        const url = window.prompt("Enter link URL (https://...):", previousUrl);
        if (url === null) return;
        if (!url.trim()) {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            return;
        }
        editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
    };

    if (!editor) {
        return <div className="rounded-xl bg-gray-50 min-h-[380px] p-4 text-sm text-gray-400">Loading editor...</div>;
    }

    const ToolBtn = ({
        active,
        onClick,
        title,
        children,
        disabled
    }: {
        active?: boolean;
        onClick: () => void;
        title: string;
        children: React.ReactNode;
        disabled?: boolean;
    }) => (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            title={title}
            className={cn(
                "inline-flex items-center justify-center h-8 min-w-8 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-40",
                active ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-200/70 hover:text-gray-900"
            )}
        >
            {children}
        </button>
    );

    return (
        <div className="rounded-xl bg-gray-50 overflow-hidden">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 border-b border-gray-200/70 bg-gray-100/70">
                <ToolBtn active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">
                    <Heading2 size={15} />
                </ToolBtn>
                <ToolBtn active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3">
                    <Heading3 size={15} />
                </ToolBtn>
                <span className="w-px h-5 bg-gray-300/70 mx-1" />
                <ToolBtn active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold">
                    <Bold size={14} />
                </ToolBtn>
                <ToolBtn active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic">
                    <Italic size={14} />
                </ToolBtn>
                <ToolBtn active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Underline">
                    <UnderlineIcon size={14} />
                </ToolBtn>
                <span className="w-px h-5 bg-gray-300/70 mx-1" />
                <ToolBtn active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet List">
                    <List size={15} />
                </ToolBtn>
                <ToolBtn active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered List">
                    <ListOrdered size={15} />
                </ToolBtn>
                <ToolBtn active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Quote">
                    <Quote size={14} />
                </ToolBtn>
                <ToolBtn active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()} title="Code Block">
                    <Code size={15} />
                </ToolBtn>
                <span className="w-px h-5 bg-gray-300/70 mx-1" />
                <ToolBtn active={editor.isActive("link")} onClick={handleSetLink} title="Insert Link">
                    <LinkIcon size={14} />
                </ToolBtn>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleInsertImage}
                    className="hidden"
                />
                <ToolBtn
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload & Insert Image"
                >
                    {uploading ? <Loader2 size={14} className="animate-spin text-blue-600" /> : <ImagePlus size={15} />}
                    <span className="ml-1 hidden sm:inline">Image</span>
                </ToolBtn>
                <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={handleUploadInlineVideo}
                    className="hidden"
                />
                <ToolBtn
                    active={showVideoBar}
                    disabled={uploadingVideo}
                    onClick={() => {
                        setShowVideoBar((v) => !v);
                        setVideoError("");
                    }}
                    title="Embed YouTube, Vimeo, Loom, TikTok, or Upload Video"
                >
                    {uploadingVideo ? <Loader2 size={14} className="animate-spin text-blue-600" /> : <Video size={15} />}
                    <span className="ml-1 hidden sm:inline">Video</span>
                </ToolBtn>
                <ToolBtn
                    onClick={handleFormatMarkdown}
                    title="Auto-format Markdown syntax (**, ##, lists, links)"
                >
                    <Sparkles size={14} className="text-blue-600" />
                    <span className="ml-1 hidden sm:inline">Format MD</span>
                </ToolBtn>
                <span className="w-px h-5 bg-gray-300/70 mx-1" />
                <ToolBtn onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title="Undo">
                    <Undo2 size={14} />
                </ToolBtn>
                <ToolBtn onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title="Redo">
                    <Redo2 size={14} />
                </ToolBtn>
            </div>

            {/* Inline Video Embed Bar */}
            {showVideoBar && (
                <div className="px-3 py-2.5 bg-white border-b border-gray-200/80 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="url"
                            value={videoUrlInput}
                            onChange={(e) => setVideoUrlInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleInsertVideoUrl();
                                }
                            }}
                            placeholder="Paste YouTube, Vimeo, Loom, TikTok, or .mp4/.webm URL..."
                            className="flex-1 min-w-[220px] rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-900 outline-none focus:bg-gray-100"
                        />
                        <button
                            type="button"
                            onClick={handleInsertVideoUrl}
                            className="px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium cursor-pointer"
                        >
                            Embed URL
                        </button>
                        <button
                            type="button"
                            disabled={uploadingVideo}
                            onClick={() => videoInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                            {uploadingVideo ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                            {uploadingVideo ? "Uploading..." : "Upload Video"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowVideoBar(false)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
                            title="Close"
                        >
                            <X size={14} />
                        </button>
                    </div>
                    {videoError && <p className="text-xs text-red-600">{videoError}</p>}
                </div>
            )}

            {/* Editor Surface */}
            <EditorContent editor={editor} />
        </div>
    );
}
