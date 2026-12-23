export interface ParsedVideoMedia {
    kind: "iframe" | "video";
    src: string;
    provider: string;
    poster?: string;
}

export function parseVideoUrl(rawInput: string): ParsedVideoMedia | null {
    const raw = String(rawInput || "").trim();
    if (!raw) return null;

    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        return null;
    }

    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname;

    // YouTube (watch, shorts, live, embed, youtu.be)
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be") {
        let videoId = "";
        if (host === "youtu.be") {
            videoId = path.replace(/^\/+/, "").split("/")[0] || "";
        } else if (path.startsWith("/watch")) {
            videoId = url.searchParams.get("v") || "";
        } else if (path.startsWith("/shorts/") || path.startsWith("/embed/") || path.startsWith("/live/")) {
            videoId = path.split("/")[2] || "";
        }
        videoId = videoId.replace(/[^a-zA-Z0-9_-]/g, "");
        if (videoId) {
            return {
                kind: "iframe",
                src: `https://www.youtube-nocookie.com/embed/${videoId}`,
                provider: "YouTube",
                poster: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
            };
        }
    }

    // Vimeo
    if (host === "vimeo.com" || host === "player.vimeo.com") {
        const match = path.match(/\/(?:video\/)?(\d+)/);
        if (match?.[1]) {
            return {
                kind: "iframe",
                src: `https://player.vimeo.com/video/${match[1]}`,
                provider: "Vimeo"
            };
        }
    }

    // Loom
    if (host === "loom.com") {
        const match = path.match(/\/(?:share|embed)\/([a-zA-Z0-9]+)/);
        if (match?.[1]) {
            return {
                kind: "iframe",
                src: `https://www.loom.com/embed/${match[1]}`,
                provider: "Loom"
            };
        }
    }

    // TikTok
    if (host === "tiktok.com" || host === "m.tiktok.com") {
        const match = path.match(/\/video\/(\d+)/) || path.match(/\/embed\/(?:v2\/)?(\d+)/);
        if (match?.[1]) {
            return {
                kind: "iframe",
                src: `https://www.tiktok.com/embed/v2/${match[1]}`,
                provider: "TikTok"
            };
        }
    }

    // Dailymotion
    if (host === "dailymotion.com" || host === "dai.ly" || host === "geo.dailymotion.com") {
        const match = host === "dai.ly" ? path.match(/^\/([a-zA-Z0-9]+)/) : path.match(/\/video\/([a-zA-Z0-9]+)/);
        if (match?.[1]) {
            return {
                kind: "iframe",
                src: `https://geo.dailymotion.com/player.html?video=${match[1]}`,
                provider: "Dailymotion"
            };
        }
    }

    // Streamable
    if (host === "streamable.com") {
        const match = path.match(/^\/(?:e\/)?([a-zA-Z0-9]+)/);
        if (match?.[1]) {
            return {
                kind: "iframe",
                src: `https://streamable.com/e/${match[1]}`,
                provider: "Streamable"
            };
        }
    }

    // Known direct embed players
    if (
        host === "player.twitch.tv" ||
        host === "fast.wistia.net" ||
        host === "iframe.mediadelivery.net" ||
        host === "player.cloudinary.com" ||
        host.endsWith(".cloudflarestream.com") ||
        (host === "facebook.com" && path.includes("/plugins/video.php"))
    ) {
        return {
            kind: "iframe",
            src: raw,
            provider: "Video Embed"
        };
    }

    // Direct video file URL (MP4 / WebM / MOV / OGG / Cloudinary video upload)
    if (/\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(path) || path.includes("/video/upload/")) {
        return {
            kind: "video",
            src: raw,
            provider: "Direct Video",
            poster: path.includes("/video/upload/")
                ? raw.replace(/\.[a-z0-9]+(\?.*)?$/i, ".jpg")
                : undefined
        };
    }

    return null;
}
