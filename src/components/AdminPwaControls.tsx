"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, Download, Loader2 } from "lucide-react";
import { API_URL } from "@/lib/api";

function urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export function AdminPwaControls() {
    const [pushSupported, setPushSupported] = useState(false);
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [installPrompt, setInstallPrompt] = useState<any>(null);
    const [isInstalled, setIsInstalled] = useState(false);

    useEffect(() => {
        if (typeof window === "undefined") return;

        if (window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone) {
            setIsInstalled(true);
        }

        const onBeforeInstall = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e);
        };
        const onInstalled = () => {
            setIsInstalled(true);
            setInstallPrompt(null);
        };
        window.addEventListener("beforeinstallprompt", onBeforeInstall);
        window.addEventListener("appinstalled", onInstalled);

        const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
        setPushSupported(supported);

        if ("serviceWorker" in navigator) {
            navigator.serviceWorker
                .register("/sw.js")
                .then(async (reg) => {
                    if (supported) {
                        const existing = await reg.pushManager.getSubscription();
                        setIsSubscribed(Boolean(existing));
                    }
                })
                .catch((err) => {
                    console.warn("[Admin PWA] SW registration failed:", err);
                });
        }

        return () => {
            window.removeEventListener("beforeinstallprompt", onBeforeInstall);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);

    const handleTogglePush = async () => {
        if (!pushSupported || busy) return;
        const token = localStorage.getItem("adminToken");
        if (!token) return;

        setBusy(true);
        try {
            const reg = await navigator.serviceWorker.ready;
            const existing = await reg.pushManager.getSubscription();

            if (existing) {
                await fetch(`${API_URL}/api/push/unsubscribe`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ endpoint: existing.endpoint })
                }).catch(() => {});
                await existing.unsubscribe();
                setIsSubscribed(false);
                return;
            }

            const permission = await Notification.requestPermission();
            if (permission !== "granted") {
                return;
            }

            const cfgRes = await fetch(`${API_URL}/api/push/config`);
            const cfg = await cfgRes.json();
            if (!cfg?.vapidPublicKey) {
                console.warn("[Admin Push] VAPID public key not configured on backend.");
                return;
            }

            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(cfg.vapidPublicKey)
            });

            const json = sub.toJSON();
            const saveRes = await fetch(`${API_URL}/api/push/subscribe`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    endpoint: json.endpoint,
                    keys: json.keys
                })
            });

            if (saveRes.ok) {
                setIsSubscribed(true);
            }
        } catch (err) {
            console.error("[Admin Push] Toggle error:", err);
        } finally {
            setBusy(false);
        }
    };

    const handleInstallPwa = async () => {
        if (!installPrompt) return;
        try {
            await installPrompt.prompt();
            const choice = await installPrompt.userChoice;
            if (choice?.outcome === "accepted") {
                setInstallPrompt(null);
            }
        } catch {
            // ignore
        }
    };

    return (
        <div className="flex items-center gap-1.5">
            {pushSupported && (
                <button
                    type="button"
                    onClick={handleTogglePush}
                    disabled={busy}
                    title={isSubscribed ? "Push notifications enabled (click to disable)" : "Enable push notifications"}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition shadow-xs cursor-pointer ${
                        isSubscribed
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                            : "bg-white/95 backdrop-blur-md border-gray-200/80 text-gray-600 hover:text-gray-900 hover:border-gray-300"
                    }`}
                >
                    {busy ? (
                        <Loader2 size={12} className="animate-spin" />
                    ) : isSubscribed ? (
                        <Bell size={12} />
                    ) : (
                        <BellOff size={12} />
                    )}
                    <span className="hidden sm:inline">{isSubscribed ? "Alerts On" : "Enable Alerts"}</span>
                </button>
            )}

            {!isInstalled && installPrompt && (
                <button
                    type="button"
                    onClick={handleInstallPwa}
                    title="Install LowkeySMS Admin App"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-medium transition shadow-xs cursor-pointer"
                >
                    <Download size={12} />
                    <span className="hidden sm:inline">Install App</span>
                </button>
            )}
        </div>
    );
}
