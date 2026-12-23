"use client";

import { useState, useEffect } from "react";
import { Search, CheckCircle2, AlertCircle, ShieldCheck, LogOut, RefreshCw, Database, Download, HardDrive, Lock, RotateCcw, Upload, X } from "lucide-react";
import { api, getApiUrl, getHeaders } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AppearancePicker } from "@/components/AppearancePicker";

const field = "w-full rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:bg-gray-100 transition-colors";
const labelCls = "block text-sm text-gray-600 mb-1.5";

interface CountryItem {
    code: string;
    name: string;
    flag: string;
    dialCode?: string;
}

const ALL_RENTAL_COUNTRIES: CountryItem[] = [
    { code: 'US', name: 'United States', flag: '🇺🇸', dialCode: '+1' },
    { code: 'CA', name: 'Canada', flag: '🇨🇦', dialCode: '+1' },
    { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', dialCode: '+44' },
    { code: 'BR', name: 'Brazil', flag: '🇧🇷', dialCode: '+55' },
    { code: 'MX', name: 'Mexico', flag: '🇲🇽', dialCode: '+52' },
    { code: 'AU', name: 'Australia', flag: '🇦🇺', dialCode: '+61' },
    { code: 'DE', name: 'Germany', flag: '🇩🇪', dialCode: '+49' },
    { code: 'FR', name: 'France', flag: '🇫🇷', dialCode: '+33' },
    { code: 'NL', name: 'Netherlands', flag: '🇳🇱', dialCode: '+31' },
    { code: 'SE', name: 'Sweden', flag: '🇸🇪', dialCode: '+46' },
    { code: 'ES', name: 'Spain', flag: '🇪🇸', dialCode: '+34' },
    { code: 'IT', name: 'Italy', flag: '🇮🇹', dialCode: '+39' },
    { code: 'IE', name: 'Ireland', flag: '🇮🇪', dialCode: '+353' },
    { code: 'PT', name: 'Portugal', flag: '🇵🇹', dialCode: '+351' },
    { code: 'PL', name: 'Poland', flag: '🇵🇱', dialCode: '+48' },
    { code: 'CO', name: 'Colombia', flag: '🇨🇴', dialCode: '+57' },
    { code: 'AR', name: 'Argentina', flag: '🇦🇷', dialCode: '+54' },
    { code: 'CL', name: 'Chile', flag: '🇨🇱', dialCode: '+56' },
    { code: 'ZA', name: 'South Africa', flag: '🇿🇦', dialCode: '+27' },
    { code: 'NG', name: 'Nigeria', flag: '🇳🇬', dialCode: '+234' },
    { code: 'KE', name: 'Kenya', flag: '🇰🇪', dialCode: '+254' },
    { code: 'IN', name: 'India', flag: '🇮🇳', dialCode: '+91' },
    { code: 'SG', name: 'Singapore', flag: '🇸🇬', dialCode: '+65' },
    { code: 'JP', name: 'Japan', flag: '🇯🇵', dialCode: '+81' },
    { code: 'IL', name: 'Israel', flag: '🇮🇱', dialCode: '+972' },
    { code: 'NZ', name: 'New Zealand', flag: '🇳🇿', dialCode: '+64' },
    { code: 'BE', name: 'Belgium', flag: '🇧🇪', dialCode: '+32' },
    { code: 'CH', name: 'Switzerland', flag: '🇨🇭', dialCode: '+41' },
    { code: 'AT', name: 'Austria', flag: '🇦🇹', dialCode: '+43' },
    { code: 'DK', name: 'Denmark', flag: '🇩🇰', dialCode: '+45' },
    { code: 'NO', name: 'Norway', flag: '🇳🇴', dialCode: '+47' },
    { code: 'FI', name: 'Finland', flag: '🇫🇮', dialCode: '+358' },
    { code: 'CZ', name: 'Czech Republic', flag: '🇨🇿', dialCode: '+420' },
    { code: 'RO', name: 'Romania', flag: '🇷🇴', dialCode: '+40' },
    { code: 'HU', name: 'Hungary', flag: '🇭🇺', dialCode: '+36' },
    { code: 'PH', name: 'Philippines', flag: '🇵🇭', dialCode: '+63' },
    { code: 'MY', name: 'Malaysia', flag: '🇲🇾', dialCode: '+60' },
    { code: 'ID', name: 'Indonesia', flag: '🇮🇩', dialCode: '+62' },
    { code: 'TH', name: 'Thailand', flag: '🇹🇭', dialCode: '+66' },
    { code: 'VN', name: 'Vietnam', flag: '🇻🇳', dialCode: '+84' }
];

function Toggle({ checked, onChange, danger }: { checked: boolean; onChange: (val: boolean) => void; danger?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200",
                checked ? (danger ? "bg-red-600" : "bg-blue-600") : "bg-gray-200"
            )}
        >
            <span
                className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition duration-200 mt-0.5",
                    checked ? "translate-x-5.5" : "translate-x-0.5"
                )}
            />
        </button>
    );
}

const TABS = [
    { id: "general", label: "General" },
    { id: "fees", label: "Exchange & Fees" },
    { id: "referral", label: "Referral" },
    { id: "telnyx", label: "Telnyx & Rentals" },
    { id: "pools", label: "Pool Routing" },
    { id: "security", label: "Security & Audit" }
];

export default function SettingsPage() {
    const [activeTab, setActiveTab] = useState("general");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Security & Audit tab state
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [loadingAudit, setLoadingAudit] = useState(false);
    const [revokingSessions, setRevokingSessions] = useState(false);
    const [backups, setBackups] = useState<any[]>([]);
    const [backupConfig, setBackupConfig] = useState<any>(null);
    const [loadingBackups, setLoadingBackups] = useState(false);
    const [runningBackup, setRunningBackup] = useState(false);
    const [downloadingBackupId, setDownloadingBackupId] = useState<string | null>(null);
    const [restoreModal, setRestoreModal] = useState<{ type: "id" | "upload"; id?: string; filename?: string } | null>(null);
    const [restoreMode, setRestoreMode] = useState<"upsert" | "replace">("upsert");
    const [restoreConfirmText, setRestoreConfirmText] = useState("");
    const [restoreFile, setRestoreFile] = useState<File | null>(null);
    const [restoringBackup, setRestoringBackup] = useState(false);
    const [oauthApps, setOauthApps] = useState<any[]>([]);
    const [loadingOauthApps, setLoadingOauthApps] = useState(false);

    // Exchange & Fees
    const [exchangeRate, setExchangeRate] = useState<number>(1500);
    const [exchangeMargin, setExchangeMargin] = useState<number>(0);
    const [transactionFee, setTransactionFee] = useState<number>(0);

    // General
    const [maintenance, setMaintenance] = useState({
        fullSite: false,
        login: false,
        purchases: false,
        deposits: false,
        api: false,
        proxy: false,
        message: "Platform is under maintenance. Please check back soon."
    });
    const [numberReuse, setNumberReuse] = useState({
        enabled: true,
        pauseReason: "Number resend is temporarily unavailable. Please try again later."
    });
    const [paymentMethods, setPaymentMethods] = useState({
        fiat: { enabled: true, disabledReason: "" },
        crypto: { enabled: true, disabledReason: "", supportedCurrencies: ["USDT", "USDC", "TRX"] }
    });

    // Telnyx & FoxSims Rentals
    const [telnyxConfig, setTelnyxConfig] = useState({
        outboundVoicePerMinuteUSD: 0.10,
        inboundVoicePerMinuteUSD: 0.05,
        outboundSmsPriceUSD: 0.05,
        inboundSmsPriceUSD: 0.01,
        disabledCountries: [] as string[]
    });
    const [countrySearch, setCountrySearch] = useState("");
    const [foxSimsRentals, setFoxSimsRentals] = useState({
        enabled: false,
        apiKey: "",
        markupType: "percent",
        markupValue: 20
    });

    // Referral
    const [referral, setReferral] = useState({
        enabled: true,
        bonusType: "percentage",
        bonusAmount: 0,
        bonusPercentage: 5,
        minDeposit: 1000,
        currency: "NGN"
    });

    // Pool Routing
    const [poolSettings, setPoolSettings] = useState({
        premiumDefaultPool: "auto",
        economyDefaultPool: "auto"
    });
    const [availablePools, setAvailablePools] = useState<{ id: number; alias: string }[]>([]);

    // Quiet Provider Low-Balance Alerts
    const [balanceAlerts, setBalanceAlerts] = useState({
        enabled: true,
        thresholdUSD: 10,
        cooldownHours: 24,
        alertEmail: "",
        providers: {
            smspool: true,
            smshero: true,
            foxsims: true,
            emstar: true,
            telnyx: true
        }
    });
    const [savingAlerts, setSavingAlerts] = useState(false);

    const notify = (type: "success" | "error", text: string) => {
        setFeedback({ type, text });
        setTimeout(() => {
            setFeedback((prev) => (prev?.text === text ? null : prev));
        }, 4500);
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    useEffect(() => {
        if (activeTab === "pools") {
            fetchPoolSettings();
        }
        if (activeTab === "security") {
            fetchAuditLogs();
            fetchBackups();
            fetchOauthApps();
        }
    }, [activeTab]);

    const fetchAuditLogs = async () => {
        setLoadingAudit(true);
        try {
            const res = await api.get("/api/admin/security/audit-logs?limit=60");
            if (res?.success && Array.isArray(res.data)) {
                setAuditLogs(res.data);
            }
        } catch (err: any) {
            notify("error", err?.message || "Failed to load security audit logs.");
        } finally {
            setLoadingAudit(false);
        }
    };

    const fetchOauthApps = async () => {
        setLoadingOauthApps(true);
        try {
            const res = await api.get("/api/admin/oauth/apps");
            if (res?.success) setOauthApps(Array.isArray(res.data) ? res.data : []);
        } catch {
            // ignore
        } finally {
            setLoadingOauthApps(false);
        }
    };

    const handleUpdateOauthApp = async (id: string, patch: { isVerified?: boolean; status?: string }) => {
        try {
            await api.put(`/api/admin/oauth/apps/${id}`, patch);
            notify("success", "OAuth app updated.");
            await fetchOauthApps();
        } catch (err: any) {
            notify("error", err?.message || "Failed to update OAuth app.");
        }
    };

    const fetchBackups = async () => {
        setLoadingBackups(true);
        try {
            const res = await api.get("/api/admin/security/backups");
            if (res?.success) {
                setBackups(Array.isArray(res.backups) ? res.backups : []);
                setBackupConfig(res.config || null);
            }
        } catch (err: any) {
            notify("error", err?.message || "Failed to load encrypted backups.");
        } finally {
            setLoadingBackups(false);
        }
    };

    const handleRunEncryptedBackup = async () => {
        setRunningBackup(true);
        try {
            const res = await api.post("/api/admin/security/backups/run", {});
            notify("success", res?.message || "Encrypted backup created.");
            await fetchBackups();
        } catch (err: any) {
            notify("error", err?.message || "Encrypted backup failed.");
        } finally {
            setRunningBackup(false);
        }
    };

    const handleDownloadBackup = async (id: string, filename: string) => {
        setDownloadingBackupId(id);
        try {
            const headers = getHeaders();
            const res = await fetch(`${getApiUrl()}/api/admin/security/backups/${encodeURIComponent(id)}/download`, {
                method: "GET",
                headers: headers.Authorization ? { Authorization: headers.Authorization } : {}
            });
            if (!res.ok) throw new Error("Failed to download encrypted backup.");
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename || `${id}.gvenc`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch (err: any) {
            notify("error", err?.message || "Download failed.");
        } finally {
            setDownloadingBackupId(null);
        }
    };

    const formatBytes = (bytes?: number) => {
        const n = Number(bytes || 0);
        if (n < 1024) return `${n} B`;
        if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
        return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    };

    const openRestoreModal = (target: { type: "id" | "upload"; id?: string; filename?: string }) => {
        setRestoreModal(target);
        setRestoreMode("upsert");
        setRestoreConfirmText("");
        setRestoreFile(null);
    };

    const handleConfirmRestore = async () => {
        if (!restoreModal) return;
        if (restoreConfirmText.trim().toUpperCase() !== "RESTORE") {
            notify("error", "Type RESTORE to confirm.");
            return;
        }
        if (restoreModal.type === "upload" && !restoreFile) {
            notify("error", "Please select a .gvenc backup file first.");
            return;
        }

        setRestoringBackup(true);
        try {
            if (restoreModal.type === "id" && restoreModal.id) {
                const res = await api.post(`/api/admin/security/backups/${encodeURIComponent(restoreModal.id)}/restore`, {
                    mode: restoreMode,
                    confirmText: "RESTORE"
                });
                notify("success", res?.message || "Backup restored successfully.");
            } else if (restoreModal.type === "upload" && restoreFile) {
                const form = new FormData();
                form.append("backup", restoreFile);
                form.append("mode", restoreMode);
                form.append("confirmText", "RESTORE");
                const data = await api.upload("/api/admin/security/backups/restore-upload", form);
                notify("success", data?.message || "Uploaded backup restored successfully.");
            }
            setRestoreModal(null);
        } catch (err: any) {
            notify("error", err?.message || "Database restore failed.");
        } finally {
            setRestoringBackup(false);
        }
    };

    const handleRevokeAdminSessions = async (scope: "self" | "all") => {
        const confirmText =
            scope === "all"
                ? "Revoke ALL active admin sessions and disconnect all Admin AI sockets immediately? Everyone will need to log in again."
                : "Revoke all active sessions for your admin account? You will need to log in again.";
        if (!window.confirm(confirmText)) return;
        setRevokingSessions(true);
        try {
            const res = await api.post("/api/admin/security/revoke-all-sessions", { scope });
            notify("success", res?.message || "Admin sessions revoked.");
            setTimeout(() => {
                localStorage.removeItem("adminToken");
                window.location.href = "/";
            }, 1200);
        } catch (err: any) {
            notify("error", err?.message || "Failed to revoke sessions.");
        } finally {
            setRevokingSessions(false);
        }
    };

    const fetchSettings = async () => {
        try {
            const data = await api.get("/api/admin/settings");
            if (data) {
                if (data.exchangeRates) {
                    setExchangeRate(data.exchangeRates.USD_TO_NGN);
                    setExchangeMargin(data.exchangeRates.marginPercentage || 0);
                }
                if (data.platformFees) setTransactionFee(data.platformFees.transactionFeePercent);
                if (data.referral) setReferral(data.referral);
                if (data.maintenance) {
                    setMaintenance({
                        fullSite: data.maintenance.fullSite || data.maintenance.enabled || false,
                        login: data.maintenance.login || false,
                        purchases: data.maintenance.purchases || false,
                        deposits: data.maintenance.deposits || false,
                        api: data.maintenance.api || false,
                        proxy: data.maintenance.proxy || false,
                        message: data.maintenance.message || "Platform is under maintenance. Please check back soon."
                    });
                }
                if (data.numberReuse) setNumberReuse(data.numberReuse);
                if (data.paymentMethods) {
                    setPaymentMethods({
                        fiat: { enabled: true, disabledReason: "", ...data.paymentMethods.fiat },
                        crypto: { enabled: true, disabledReason: "", supportedCurrencies: ["USDT", "USDC", "TRX"], ...data.paymentMethods.crypto }
                    });
                }
                if (data.telnyxConfig) {
                    setTelnyxConfig({
                        outboundVoicePerMinuteUSD: data.telnyxConfig.outboundVoicePerMinuteUSD ?? 0.10,
                        inboundVoicePerMinuteUSD: data.telnyxConfig.inboundVoicePerMinuteUSD ?? 0.05,
                        outboundSmsPriceUSD: data.telnyxConfig.outboundSmsPriceUSD ?? 0.05,
                        inboundSmsPriceUSD: data.telnyxConfig.inboundSmsPriceUSD ?? 0.01,
                        disabledCountries: Array.isArray(data.telnyxConfig.disabledCountries) ? data.telnyxConfig.disabledCountries : []
                    });
                }
                if (data.poolSettings) {
                    setPoolSettings({
                        premiumDefaultPool: data.poolSettings.premiumDefaultPool || "auto",
                        economyDefaultPool: data.poolSettings.economyDefaultPool || "auto"
                    });
                }
                if (data.foxSimsRentals) {
                    setFoxSimsRentals({
                        enabled: !!data.foxSimsRentals.enabled,
                        apiKey: data.foxSimsRentals.apiKey || "",
                        markupType: data.foxSimsRentals.markupType || "percent",
                        markupValue: data.foxSimsRentals.markupValue !== undefined ? data.foxSimsRentals.markupValue : 20
                    });
                }
                if (data.providerBalanceAlerts) {
                    setBalanceAlerts({
                        enabled: data.providerBalanceAlerts.enabled !== false,
                        thresholdUSD: Number(data.providerBalanceAlerts.thresholdUSD ?? 10),
                        cooldownHours: Number(data.providerBalanceAlerts.cooldownHours ?? 24),
                        alertEmail: data.providerBalanceAlerts.alertEmail || "",
                        providers: {
                            smspool: data.providerBalanceAlerts.providers?.smspool !== false,
                            smshero: data.providerBalanceAlerts.providers?.smshero !== false,
                            foxsims: data.providerBalanceAlerts.providers?.foxsims !== false,
                            emstar: data.providerBalanceAlerts.providers?.emstar !== false,
                            telnyx: data.providerBalanceAlerts.providers?.telnyx !== false
                        }
                    });
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const saveBalanceAlerts = async () => {
        setSavingAlerts(true);
        try {
            const res = await api.put("/api/admin/settings/provider-balance-alerts", balanceAlerts);
            notify("success", res?.message || "Low-balance alert settings saved.");
        } catch (error: any) {
            notify("error", error?.response?.data?.message || error?.message || "Failed to save alert settings.");
        } finally {
            setSavingAlerts(false);
        }
    };

    const fetchPoolSettings = async () => {
        try {
            const data = await api.get("/api/admin/settings/pools");
            if (data?.success) {
                if (data.poolSettings) {
                    setPoolSettings({
                        premiumDefaultPool: data.poolSettings.premiumDefaultPool || "auto",
                        economyDefaultPool: data.poolSettings.economyDefaultPool || "auto"
                    });
                }
                if (Array.isArray(data.availablePools)) {
                    setAvailablePools(data.availablePools);
                }
            }
        } catch (error) {
            console.error("Failed to fetch pool settings", error);
        }
    };

    const saveGeneralSettings = async () => {
        setSaving(true);
        const errors: string[] = [];
        try {
            await api.put("/api/admin/settings/maintenance", { ...maintenance });
        } catch (error: any) {
            errors.push("Maintenance: " + (error.response?.data?.message || error.message));
        }
        try {
            await api.put("/api/admin/settings/number-reuse", {
                enabled: numberReuse.enabled,
                pauseReason: numberReuse.pauseReason
            });
        } catch (error: any) {
            errors.push("Number Reuse: " + (error.response?.data?.message || error.message));
        }
        await fetchSettings();
        setSaving(false);
        if (errors.length > 0) notify("error", errors.join(" · "));
        else notify("success", "General settings saved.");
    };

    const savePaymentMethod = async (method: "fiat" | "crypto") => {
        setSaving(true);
        try {
            const pmData = paymentMethods[method];
            await api.put("/api/admin/settings/payment-methods", {
                method,
                enabled: pmData.enabled,
                reason: pmData.disabledReason,
                ...(method === "crypto" ? { supportedCurrencies: (pmData as any).supportedCurrencies } : {})
            });
            notify("success", `${method === "fiat" ? "Fiat" : "Crypto"} payment settings updated.`);
        } catch (error: any) {
            notify("error", error.response?.data?.message || error.message || "Failed to update payment method.");
        } finally {
            setSaving(false);
        }
    };

    const saveExchangeAndFees = async () => {
        setSaving(true);
        try {
            await Promise.all([
                api.put("/api/admin/settings/exchange-rate", {
                    USD_TO_NGN: Number(exchangeRate),
                    marginPercentage: Number(exchangeMargin)
                }),
                api.put("/api/admin/settings/fees", {
                    transactionFeePercent: Number(transactionFee)
                })
            ]);
            notify("success", "Exchange rate and transaction fees saved.");
        } catch (error: any) {
            notify("error", error.message || "Failed to update exchange & fees.");
        } finally {
            setSaving(false);
        }
    };

    const saveReferral = async () => {
        setSaving(true);
        try {
            await api.put("/api/admin/settings/referral", referral);
            notify("success", "Referral settings updated.");
        } catch (error: any) {
            notify("error", error.message || "Failed to update referral settings.");
        } finally {
            setSaving(false);
        }
    };

    const saveTelnyxConfig = async () => {
        setSaving(true);
        try {
            await api.put("/api/admin/settings/telnyx", telnyxConfig);
            notify("success", "Telnyx voice & rental settings saved.");
        } catch (error: any) {
            notify("error", error.message || "Failed to update Telnyx settings.");
        } finally {
            setSaving(false);
        }
    };

    const saveFoxSimsRentals = async () => {
        setSaving(true);
        try {
            await api.put("/api/admin/settings/foxsims-rentals", foxSimsRentals);
            notify("success", "FoxSims Non-VoIP rental settings saved.");
        } catch (error: any) {
            notify("error", error.response?.data?.message || error.message || "Failed to update FoxSims settings.");
        } finally {
            setSaving(false);
        }
    };

    const savePoolSettings = async () => {
        setSaving(true);
        try {
            await api.put("/api/admin/settings/pools", poolSettings);
            notify("success", "Default pool routing updated.");
        } catch (error: any) {
            notify("error", error.message || "Failed to update pool settings.");
        } finally {
            setSaving(false);
        }
    };

    const toggleCountryStatus = (code: string) => {
        setTelnyxConfig((prev) => {
            const current = prev.disabledCountries || [];
            const next = current.includes(code)
                ? current.filter((c) => c !== code)
                : [...current, code];
            return { ...prev, disabledCountries: next };
        });
    };

    const isMaintenanceActive =
        maintenance.fullSite || maintenance.login || maintenance.purchases || maintenance.deposits || maintenance.api || maintenance.proxy;

    const effectiveRate = Number(exchangeRate) * (1 + (Number(exchangeMargin) || 0) / 100);

    if (loading) return <div className="p-8 text-center text-gray-500">Loading settings...</div>;

    return (
        <div className="space-y-6 pb-12">
            {/* Clean Page Header — matches Offers */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Settings</h1>
                <p className="text-sm text-gray-500 mt-1">
                    Configure platform controls, exchange rates, payment rails, rentals, and pool routing.
                </p>
            </div>

            {/* Live Maintenance Banner */}
            {isMaintenanceActive && (
                <div className="rounded-xl bg-red-600 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium">Maintenance mode is active — selected platform features are blocked for users.</span>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                            setSaving(true);
                            try {
                                await api.put("/api/admin/settings/maintenance", {
                                    fullSite: false, login: false, purchases: false, deposits: false, api: false, proxy: false,
                                    message: maintenance.message
                                });
                                await fetchSettings();
                                notify("success", "All maintenance blocks disabled.");
                            } catch {
                                notify("error", "Failed to disable maintenance.");
                            } finally {
                                setSaving(false);
                            }
                        }}
                        className="rounded-lg bg-white text-red-600 text-xs font-semibold px-3 py-1.5 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                    >
                        Disable All
                    </button>
                </div>
            )}

            {/* Inline Feedback */}
            {feedback && (
                <div className={cn(
                    "rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2",
                    feedback.type === "success" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
                )}>
                    {feedback.type === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                    {feedback.text}
                </div>
            )}

            {/* Borderless Pill Navigation */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                            "px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
                            activeTab === tab.id
                                ? "bg-gray-900 text-white"
                                : "bg-white text-gray-600 hover:bg-gray-100"
                        )}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Single Clean Borderless Surface */}
            <div className="rounded-2xl bg-white px-5 py-6 sm:px-8">
                {/* GENERAL TAB */}
                {activeTab === "general" && (
                    <div className="max-w-3xl divide-y divide-gray-100">
                        {/* Appearance */}
                        <div className="pb-6">
                            <AppearancePicker />
                        </div>

                        {/* Maintenance Controls */}
                        <div className="py-6 space-y-4">
                            <div>
                                <h2 className="text-base font-semibold text-gray-900">Platform Maintenance</h2>
                                <p className="text-xs text-gray-500 mt-0.5">Temporarily block specific areas of LowkeySMS during upgrades.</p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {[
                                    { key: "fullSite", label: "Full Site (Everything)" },
                                    { key: "login", label: "User Login" },
                                    { key: "purchases", label: "Number Purchases" },
                                    { key: "deposits", label: "Wallet Deposits" },
                                    { key: "api", label: "Public /v1 API" },
                                    { key: "proxy", label: "Proxy Services" }
                                ].map((item) => (
                                    <div key={item.key} className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
                                        <span className={cn("text-sm", (maintenance as any)[item.key] ? "font-semibold text-red-600" : "text-gray-700")}>
                                            Block {item.label}
                                        </span>
                                        <Toggle
                                            danger
                                            checked={Boolean((maintenance as any)[item.key])}
                                            onChange={(val) => setMaintenance({ ...maintenance, [item.key]: val })}
                                        />
                                    </div>
                                ))}
                            </div>
                            {isMaintenanceActive && (
                                <div>
                                    <label className={labelCls}>Maintenance message shown to users</label>
                                    <input
                                        type="text"
                                        className={field}
                                        value={maintenance.message || ""}
                                        onChange={(e) => setMaintenance({ ...maintenance, message: e.target.value })}
                                        placeholder="Platform is under maintenance..."
                                    />
                                </div>
                            )}
                        </div>

                        {/* Number Reuse */}
                        <div className="py-6 space-y-4">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-base font-semibold text-gray-900">Number Reuse</h2>
                                    <p className="text-xs text-gray-500 mt-0.5">Allow free SMS resends and number reactivations.</p>
                                </div>
                                <Toggle
                                    checked={numberReuse.enabled}
                                    onChange={(val) => setNumberReuse({ ...numberReuse, enabled: val })}
                                />
                            </div>
                            {!numberReuse.enabled && (
                                <div>
                                    <label className={labelCls}>Pause reason shown to users</label>
                                    <input
                                        type="text"
                                        className={field}
                                        value={numberReuse.pauseReason || ""}
                                        onChange={(e) => setNumberReuse({ ...numberReuse, pauseReason: e.target.value })}
                                        placeholder="Message to show users when reuse is paused..."
                                    />
                                </div>
                            )}
                            <div className="pt-1">
                                <button
                                    type="button"
                                    onClick={saveGeneralSettings}
                                    disabled={saving}
                                    className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {saving ? "Saving..." : "Save Maintenance & Reuse"}
                                </button>
                            </div>
                        </div>

                        {/* Payment Methods */}
                        <div className="pt-6 space-y-6">
                            <div>
                                <h2 className="text-base font-semibold text-gray-900">Deposit Payment Methods</h2>
                                <p className="text-xs text-gray-500 mt-0.5">Enable or pause Fiat and Crypto funding rails independently.</p>
                            </div>

                            {/* Fiat */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">Fiat Payments (Bank Transfer / Virtual Account)</p>
                                        <p className="text-xs text-gray-500">NGN bank transfers and checkout rails.</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Toggle
                                            checked={paymentMethods.fiat.enabled}
                                            onChange={(val) => setPaymentMethods({ ...paymentMethods, fiat: { ...paymentMethods.fiat, enabled: val } })}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => savePaymentMethod("fiat")}
                                            disabled={saving}
                                            className="px-3.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-800 cursor-pointer"
                                        >
                                            Save Fiat
                                        </button>
                                    </div>
                                </div>
                                {!paymentMethods.fiat.enabled && (
                                    <input
                                        type="text"
                                        className={field}
                                        value={paymentMethods.fiat.disabledReason || ""}
                                        onChange={(e) => setPaymentMethods({ ...paymentMethods, fiat: { ...paymentMethods.fiat, disabledReason: e.target.value } })}
                                        placeholder="Reason shown to users when fiat deposits are paused..."
                                    />
                                )}
                            </div>

                            {/* Crypto */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">Crypto Payments (USDT, USDC, TRX)</p>
                                        <p className="text-xs text-gray-500">On-chain stablecoin and crypto deposits.</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Toggle
                                            checked={paymentMethods.crypto.enabled}
                                            onChange={(val) => setPaymentMethods({ ...paymentMethods, crypto: { ...paymentMethods.crypto, enabled: val } })}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => savePaymentMethod("crypto")}
                                            disabled={saving}
                                            className="px-3.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-800 cursor-pointer"
                                        >
                                            Save Crypto
                                        </button>
                                    </div>
                                </div>
                                {!paymentMethods.crypto.enabled ? (
                                    <input
                                        type="text"
                                        className={field}
                                        value={paymentMethods.crypto.disabledReason || ""}
                                        onChange={(e) => setPaymentMethods({ ...paymentMethods, crypto: { ...paymentMethods.crypto, disabledReason: e.target.value } })}
                                        placeholder="Reason shown to users when crypto deposits are paused..."
                                    />
                                ) : (
                                    <div>
                                        <label className={labelCls}>Supported currencies (comma separated)</label>
                                        <input
                                            type="text"
                                            className={`${field} uppercase`}
                                            value={paymentMethods.crypto.supportedCurrencies.join(", ")}
                                            onChange={(e) => {
                                                const currs = e.target.value.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
                                                setPaymentMethods({ ...paymentMethods, crypto: { ...paymentMethods.crypto, supportedCurrencies: currs } });
                                            }}
                                            placeholder="USDT, USDC, TRX"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Quiet Provider Low-Balance Alerts */}
                            <div className="pt-6 space-y-4">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h2 className="text-base font-semibold text-gray-900">Provider Low-Balance Alerts</h2>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            Send at most one quiet email per cooldown window when a provider drops below your threshold.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Toggle
                                            checked={balanceAlerts.enabled}
                                            onChange={(val) => setBalanceAlerts({ ...balanceAlerts, enabled: val })}
                                        />
                                        <button
                                            type="button"
                                            onClick={saveBalanceAlerts}
                                            disabled={savingAlerts}
                                            className="px-3.5 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                                        >
                                            {savingAlerts ? "Saving..." : "Save Alerts"}
                                        </button>
                                    </div>
                                </div>

                                {balanceAlerts.enabled && (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div>
                                                <label className={labelCls}>Threshold (USD)</label>
                                                <input
                                                    type="number"
                                                    min={0.5}
                                                    step={0.5}
                                                    className={field}
                                                    value={balanceAlerts.thresholdUSD}
                                                    onChange={(e) => setBalanceAlerts({ ...balanceAlerts, thresholdUSD: Number(e.target.value) })}
                                                    placeholder="10"
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Quiet Cooldown (hours)</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={168}
                                                    className={field}
                                                    value={balanceAlerts.cooldownHours}
                                                    onChange={(e) => setBalanceAlerts({ ...balanceAlerts, cooldownHours: Number(e.target.value) })}
                                                    placeholder="24"
                                                />
                                            </div>
                                            <div>
                                                <label className={labelCls}>Alert Email (optional)</label>
                                                <input
                                                    type="email"
                                                    className={field}
                                                    value={balanceAlerts.alertEmail}
                                                    onChange={(e) => setBalanceAlerts({ ...balanceAlerts, alertEmail: e.target.value })}
                                                    placeholder="Defaults to ADMIN_EMAIL"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className={labelCls}>Providers to monitor</label>
                                            <div className="flex flex-wrap gap-2">
                                                {(
                                                    [
                                                        { key: "smspool", label: "SMSPool" },
                                                        { key: "smshero", label: "SMSHero" },
                                                        { key: "foxsims", label: "FoxSims" },
                                                        { key: "emstar", label: "EmstarOTP" },
                                                        { key: "telnyx", label: "Telnyx (Rentals)" }
                                                    ] as const
                                                ).map(({ key, label }) => {
                                                    const active = balanceAlerts.providers[key];
                                                    return (
                                                        <button
                                                            key={key}
                                                            type="button"
                                                            onClick={() =>
                                                                setBalanceAlerts({
                                                                    ...balanceAlerts,
                                                                    providers: {
                                                                        ...balanceAlerts.providers,
                                                                        [key]: !active
                                                                    }
                                                                })
                                                            }
                                                            className={cn(
                                                                "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer",
                                                                active
                                                                    ? "bg-blue-50 border-blue-200 text-blue-700"
                                                                    : "bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100"
                                                            )}
                                                        >
                                                            {label}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* EXCHANGE & FEES TAB */}
                {activeTab === "fees" && (
                    <div className="max-w-2xl space-y-6">
                        <div>
                            <h2 className="text-base font-semibold text-gray-900">Exchange Rates & Fees</h2>
                            <p className="text-xs text-gray-500 mt-0.5">Control USD to NGN conversion and platform transaction fees.</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={labelCls}>USD to NGN base rate</label>
                                <input
                                    type="number"
                                    className={field}
                                    value={exchangeRate}
                                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Exchange margin (%)</label>
                                <input
                                    type="number"
                                    className={field}
                                    value={exchangeMargin}
                                    onChange={(e) => setExchangeMargin(Number(e.target.value))}
                                    placeholder="e.g. 5"
                                />
                            </div>
                            <div className="sm:col-span-2 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600 flex items-center justify-between">
                                <span>Effective USD → NGN Rate</span>
                                <span className="font-semibold text-gray-900">₦{Number.isFinite(effectiveRate) ? effectiveRate.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}</span>
                            </div>
                            <div className="sm:col-span-2">
                                <label className={labelCls}>Transaction fee (%)</label>
                                <input
                                    type="number"
                                    className={field}
                                    value={transactionFee}
                                    onChange={(e) => setTransactionFee(Number(e.target.value))}
                                />
                            </div>
                        </div>

                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={saveExchangeAndFees}
                                disabled={saving}
                                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                                {saving ? "Saving..." : "Save Exchange & Fees"}
                            </button>
                        </div>
                    </div>
                )}

                {/* REFERRAL TAB */}
                {activeTab === "referral" && (
                    <div className="max-w-2xl space-y-6">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-semibold text-gray-900">Referral Program</h2>
                                <p className="text-xs text-gray-500 mt-0.5">Reward users when invited friends fund their wallets.</p>
                            </div>
                            <Toggle
                                checked={referral.enabled}
                                onChange={(val) => setReferral({ ...referral, enabled: val })}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={labelCls}>Bonus type</label>
                                <select
                                    className={field}
                                    value={referral.bonusType}
                                    onChange={(e) => setReferral({ ...referral, bonusType: e.target.value })}
                                >
                                    <option value="percentage">Percentage</option>
                                    <option value="fixed">Fixed Amount</option>
                                </select>
                            </div>

                            {referral.bonusType === "percentage" ? (
                                <div>
                                    <label className={labelCls}>Bonus percentage (%)</label>
                                    <input
                                        type="number"
                                        className={field}
                                        value={referral.bonusPercentage}
                                        onChange={(e) => setReferral({ ...referral, bonusPercentage: Number(e.target.value) })}
                                    />
                                </div>
                            ) : (
                                <div>
                                    <label className={labelCls}>Bonus amount</label>
                                    <input
                                        type="number"
                                        className={field}
                                        value={referral.bonusAmount}
                                        onChange={(e) => setReferral({ ...referral, bonusAmount: Number(e.target.value) })}
                                    />
                                </div>
                            )}

                            <div>
                                <label className={labelCls}>Minimum deposit to trigger</label>
                                <input
                                    type="number"
                                    className={field}
                                    value={referral.minDeposit}
                                    onChange={(e) => setReferral({ ...referral, minDeposit: Number(e.target.value) })}
                                />
                            </div>

                            <div>
                                <label className={labelCls}>Currency</label>
                                <select
                                    className={field}
                                    value={referral.currency}
                                    onChange={(e) => setReferral({ ...referral, currency: e.target.value })}
                                >
                                    <option value="NGN">NGN</option>
                                    <option value="USD">USD</option>
                                    <option value="USDT">USDT</option>
                                    <option value="USDC">USDC</option>
                                    <option value="TRX">TRX</option>
                                </select>
                            </div>
                        </div>

                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={saveReferral}
                                disabled={saving}
                                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                                {saving ? "Saving..." : "Save Referral Settings"}
                            </button>
                        </div>
                    </div>
                )}

                {/* TELNYX & RENTALS TAB */}
                {activeTab === "telnyx" && (
                    <div className="max-w-4xl divide-y divide-gray-100">
                        {/* Telnyx Rates & Countries */}
                        <div className="pb-8 space-y-6">
                            <div>
                                <h2 className="text-base font-semibold text-gray-900">Telnyx Telecom & VoIP Rentals</h2>
                                <p className="text-xs text-gray-500 mt-0.5">WebRTC call/SMS billing rates and supported rental countries.</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div>
                                    <label className={labelCls}>Outbound call ($/min)</label>
                                    <input
                                        type="number"
                                        step="0.001"
                                        className={field}
                                        value={telnyxConfig.outboundVoicePerMinuteUSD}
                                        onChange={(e) => setTelnyxConfig((p) => ({ ...p, outboundVoicePerMinuteUSD: Number(e.target.value) }))}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Inbound call ($/min)</label>
                                    <input
                                        type="number"
                                        step="0.001"
                                        className={field}
                                        value={telnyxConfig.inboundVoicePerMinuteUSD}
                                        onChange={(e) => setTelnyxConfig((p) => ({ ...p, inboundVoicePerMinuteUSD: Number(e.target.value) }))}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Outbound SMS ($/msg)</label>
                                    <input
                                        type="number"
                                        step="0.001"
                                        className={field}
                                        value={telnyxConfig.outboundSmsPriceUSD}
                                        onChange={(e) => setTelnyxConfig((p) => ({ ...p, outboundSmsPriceUSD: Number(e.target.value) }))}
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Inbound SMS ($/msg)</label>
                                    <input
                                        type="number"
                                        step="0.001"
                                        className={field}
                                        value={telnyxConfig.inboundSmsPriceUSD}
                                        onChange={(e) => setTelnyxConfig((p) => ({ ...p, inboundSmsPriceUSD: Number(e.target.value) }))}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-medium text-gray-900">
                                        Rental Countries ({ALL_RENTAL_COUNTRIES.length - (telnyxConfig.disabledCountries?.length || 0)}/{ALL_RENTAL_COUNTRIES.length} active)
                                    </span>
                                    <div className="flex items-center gap-2 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setTelnyxConfig((p) => ({ ...p, disabledCountries: [] }))}
                                            className="text-blue-600 font-semibold hover:underline cursor-pointer"
                                        >
                                            Enable all
                                        </button>
                                        <span className="text-gray-300">·</span>
                                        <button
                                            type="button"
                                            onClick={() => setTelnyxConfig((p) => ({ ...p, disabledCountries: ALL_RENTAL_COUNTRIES.map((c) => c.code) }))}
                                            className="text-red-600 font-semibold hover:underline cursor-pointer"
                                        >
                                            Disable all
                                        </button>
                                    </div>
                                </div>

                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Filter countries by name or code..."
                                        value={countrySearch}
                                        onChange={(e) => setCountrySearch(e.target.value)}
                                        className="w-full rounded-xl bg-gray-50 py-2 pl-9 pr-4 text-sm outline-none focus:bg-gray-100"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                                    {ALL_RENTAL_COUNTRIES.filter((c) => {
                                        if (!countrySearch.trim()) return true;
                                        const q = countrySearch.toLowerCase();
                                        return c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
                                    }).map((c) => {
                                        const isEnabled = !(telnyxConfig.disabledCountries || []).includes(c.code);
                                        return (
                                            <button
                                                key={c.code}
                                                type="button"
                                                onClick={() => toggleCountryStatus(c.code)}
                                                className={cn(
                                                    "flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer",
                                                    isEnabled ? "bg-gray-50 hover:bg-gray-100" : "bg-gray-50/40 opacity-50 hover:opacity-75"
                                                )}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-base">{c.flag}</span>
                                                    <div className="min-w-0">
                                                        <p className={cn("text-xs font-medium truncate", isEnabled ? "text-gray-900" : "text-gray-500 line-through")}>
                                                            {c.name}
                                                        </p>
                                                        <p className="text-[10px] text-gray-400">{c.code} {c.dialCode || ""}</p>
                                                    </div>
                                                </div>
                                                <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full", isEnabled ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-600")}>
                                                    {isEnabled ? "On" : "Off"}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <button
                                    type="button"
                                    onClick={saveTelnyxConfig}
                                    disabled={saving}
                                    className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {saving ? "Saving..." : "Save Telnyx Settings"}
                                </button>
                            </div>
                        </div>

                        {/* FoxSims Non-VoIP Rentals */}
                        <div className="pt-8 space-y-5">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-base font-semibold text-gray-900">FoxSims Non-VoIP Physical SIM Rentals</h2>
                                    <p className="text-xs text-gray-500 mt-0.5">30-day physical mobile SIM rentals (Single-Service and Full Rent).</p>
                                </div>
                                <Toggle
                                    checked={foxSimsRentals.enabled}
                                    onChange={(val) => setFoxSimsRentals({ ...foxSimsRentals, enabled: val })}
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <label className={labelCls}>FoxSims API key (x-api-key)</label>
                                    <input
                                        type="password"
                                        className={field}
                                        value={foxSimsRentals.apiKey}
                                        onChange={(e) => setFoxSimsRentals({ ...foxSimsRentals, apiKey: e.target.value })}
                                        placeholder="Leave blank to reuse Cheap Service key"
                                    />
                                </div>
                                <div>
                                    <label className={labelCls}>Markup type</label>
                                    <select
                                        className={field}
                                        value={foxSimsRentals.markupType}
                                        onChange={(e) => setFoxSimsRentals({ ...foxSimsRentals, markupType: e.target.value })}
                                    >
                                        <option value="percent">Percentage (%)</option>
                                        <option value="fixed">Fixed Amount (USD)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelCls}>
                                        {foxSimsRentals.markupType === "percent" ? "Markup percentage (%)" : "Markup amount (USD)"}
                                    </label>
                                    <input
                                        type="number"
                                        className={field}
                                        value={foxSimsRentals.markupValue}
                                        onChange={(e) => setFoxSimsRentals({ ...foxSimsRentals, markupValue: Number(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div>
                                <button
                                    type="button"
                                    onClick={saveFoxSimsRentals}
                                    disabled={saving}
                                    className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {saving ? "Saving..." : "Save FoxSims Settings"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* POOL ROUTING TAB */}
                {activeTab === "pools" && (
                    <div className="max-w-2xl space-y-6">
                        <div>
                            <h2 className="text-base font-semibold text-gray-900">SMSPool Default Routing</h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Choose default carrier pools when users do not manually pick a pool. Explicit user/API pool selections always take precedence.
                            </p>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className={labelCls}>Premium tier default pool (pricing_option = 1)</label>
                                <select
                                    className={field}
                                    value={poolSettings.premiumDefaultPool}
                                    onChange={(e) => setPoolSettings((p) => ({ ...p, premiumDefaultPool: e.target.value }))}
                                >
                                    <option value="auto">Auto — Dynamic Success-Rate Routing (Recommended)</option>
                                    {availablePools.map((pool) => (
                                        <option key={pool.id || pool.alias} value={pool.alias}>
                                            {pool.alias} (Pool #{pool.id})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className={labelCls}>Economy tier default pool (pricing_option = 0)</label>
                                <select
                                    className={field}
                                    value={poolSettings.economyDefaultPool}
                                    onChange={(e) => setPoolSettings((p) => ({ ...p, economyDefaultPool: e.target.value }))}
                                >
                                    <option value="auto">Auto — Cheapest Pool Algorithm (Recommended)</option>
                                    {availablePools.map((pool) => (
                                        <option key={pool.id || pool.alias} value={pool.alias}>
                                            {pool.alias} (Pool #{pool.id})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={savePoolSettings}
                                disabled={saving}
                                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                                {saving ? "Saving..." : "Save Pool Routing"}
                            </button>
                        </div>
                    </div>
                )}

                {activeTab === "security" && (
                    <div className="space-y-6">
                        {/* Active Defenses Summary */}
                        <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <ShieldCheck size={18} />
                                </div>
                                <div>
                                    <h2 className="text-base font-semibold text-gray-900">Admin &amp; Admin AI Security Protections</h2>
                                    <p className="text-xs text-gray-500">Enforced automatically at the backend layer.</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="rounded-xl bg-gray-50 p-3.5 border border-gray-100">
                                    <p className="font-semibold text-gray-900">8-Hour Admin Tokens + New-IP Alerts</p>
                                    <p className="text-gray-500 mt-1">Admin logins expire after 8 hours and email an instant alert whenever a login occurs from an unrecognized IP.</p>
                                </div>
                                <div className="rounded-xl bg-gray-50 p-3.5 border border-gray-100">
                                    <p className="font-semibold text-gray-900">Indirect Prompt-Injection Shield</p>
                                    <p className="text-gray-500 mt-1">Customer ticket text, names, and emails are scanned before reaching Admin AI so hidden user commands are neutralized.</p>
                                </div>
                                <div className="rounded-xl bg-gray-50 p-3.5 border border-gray-100">
                                    <p className="font-semibold text-gray-900">Hard Admin AI Financial Caps</p>
                                    <p className="text-gray-500 mt-1">Max single AI credit: ₦150,000 / $150 · 24h rolling cap: ₦500,000 / $500 · Email alerts above ₦50,000 / $50.</p>
                                </div>
                                <div className="rounded-xl bg-gray-50 p-3.5 border border-gray-100">
                                    <p className="font-semibold text-gray-900">Admin Account Lockout Protection</p>
                                    <p className="text-gray-500 mt-1">Admin AI is hard-blocked from banning, modifying, adjusting balances, or generating temp passwords for admin accounts.</p>
                                </div>
                            </div>
                        </div>

                        {/* Encrypted Backups (File + PostgreSQL) */}
                        <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                        <Lock size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Encrypted Backups (File + PostgreSQL)</h3>
                                        <p className="text-xs text-gray-500">
                                            AES-256-GCM + scrypt(N=16384) + gzip snapshots. Runs automatically daily at 02:00 UTC.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={fetchBackups}
                                        disabled={loadingBackups}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium cursor-pointer"
                                    >
                                        <RefreshCw size={13} className={cn(loadingBackups && "animate-spin")} />
                                        <span>Refresh</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openRestoreModal({ type: "upload" })}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-medium cursor-pointer"
                                    >
                                        <Upload size={13} />
                                        <span>Upload .gvenc</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleRunEncryptedBackup}
                                        disabled={runningBackup}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                        <Database size={13} />
                                        <span>{runningBackup ? "Backing up..." : "Run Backup Now"}</span>
                                    </button>
                                </div>
                            </div>

                            {backupConfig && (
                                <div className="flex flex-wrap gap-2 text-[11px]">
                                    <span className={cn(
                                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium",
                                        backupConfig.encryptionKeyConfigured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                                    )}>
                                        <Lock size={11} />
                                        {backupConfig.encryptionKeyConfigured ? "Dedicated BACKUP_ENCRYPTION_KEY set" : "Using fallback key (set BACKUP_ENCRYPTION_KEY)"}
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium bg-blue-50 text-blue-700">
                                        <HardDrive size={11} />
                                        Encrypted .gvenc files active (keeps last {backupConfig.retentionCount || 14})
                                    </span>
                                    <span className={cn(
                                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium",
                                        backupConfig.postgresHealthy
                                            ? "bg-emerald-50 text-emerald-700"
                                            : backupConfig.postgresConfigured
                                                ? "bg-rose-50 text-rose-700"
                                                : "bg-gray-100 text-gray-600"
                                    )}>
                                        <Database size={11} />
                                        {backupConfig.postgresHealthy
                                            ? "PostgreSQL mirror connected"
                                            : backupConfig.postgresConfigured
                                                ? `PostgreSQL error: ${backupConfig.postgresError || "connection failed"}`
                                                : "PostgreSQL not configured (set BACKUP_POSTGRES_URL)"}
                                    </span>
                                </div>
                            )}

                            {loadingBackups && backups.length === 0 ? (
                                <p className="text-xs text-gray-400 py-5 text-center">Loading encrypted backups...</p>
                            ) : backups.length === 0 ? (
                                <p className="text-xs text-gray-400 py-5 text-center">No encrypted backups yet. Click &ldquo;Run Backup Now&rdquo; to create your first snapshot.</p>
                            ) : (
                                <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
                                    {backups.map((b: any) => (
                                        <div key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                                            <div className="min-w-0 space-y-0.5">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-mono font-medium text-gray-900 truncate">{b.filename}</span>
                                                    {b.storedInFile && (
                                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">File</span>
                                                    )}
                                                    {b.storedInPostgres && (
                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">PostgreSQL</span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-gray-500">
                                                    {b.collectionsCount} collections · {Number(b.totalDocuments || 0).toLocaleString()} docs · {formatBytes(b.encryptedBytes)} encrypted ({formatBytes(b.rawBytes)} raw) · SHA-256 {String(b.sha256 || "").slice(0, 12)}…
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-3 shrink-0">
                                                <span className="text-[11px] text-gray-400">
                                                    {b.createdAt ? new Date(b.createdAt).toLocaleString() : ""}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={downloadingBackupId === b.id}
                                                    onClick={() => handleDownloadBackup(b.id, b.filename)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                                                >
                                                    <Download size={12} />
                                                    <span>{downloadingBackupId === b.id ? "Downloading..." : ".gvenc"}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => openRestoreModal({ type: "id", id: b.id, filename: b.filename })}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 text-amber-800 text-xs font-medium cursor-pointer"
                                                >
                                                    <RotateCcw size={12} />
                                                    <span>Restore</span>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* OAuth Apps ("Continue with LowkeySMS") Moderation */}
                        <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-semibold text-gray-900">OAuth Apps (&ldquo;Continue with LowkeySMS&rdquo;)</h3>
                                    <p className="text-xs text-gray-500">Approve verified partner badges or suspend abusive third-party apps.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={fetchOauthApps}
                                    disabled={loadingOauthApps}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium cursor-pointer"
                                >
                                    <RefreshCw size={13} className={cn(loadingOauthApps && "animate-spin")} />
                                    <span>Refresh</span>
                                </button>
                            </div>
                            {oauthApps.length === 0 ? (
                                <p className="text-xs text-gray-400 py-4 text-center">No registered OAuth apps yet.</p>
                            ) : (
                                <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                                    {oauthApps.map((app: any) => (
                                        <div key={app._id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-semibold text-gray-900">{app.name}</span>
                                                    <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold", app.isVerified ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-600")}>
                                                        {app.isVerified ? "Verified" : "Unverified"}
                                                    </span>
                                                    <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase", app.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                                                        {app.status}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-0.5">
                                                    {app.owner?.email || app.appType} · {app.clientId}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateOauthApp(app._id, { isVerified: !app.isVerified })}
                                                    className="px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-medium text-gray-700 cursor-pointer"
                                                >
                                                    {app.isVerified ? "Unverify" : "Verify"}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateOauthApp(app._id, { status: app.status === "active" ? "suspended" : "active" })}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer",
                                                        app.status === "active"
                                                            ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                                                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                    )}
                                                >
                                                    {app.status === "active" ? "Suspend" : "Activate"}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Emergency Session Kill Switch */}
                        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 space-y-3">
                            <h3 className="text-sm font-semibold text-rose-900">Emergency Session Kill Switch</h3>
                            <p className="text-xs text-rose-700 leading-relaxed">
                                Suspect a stolen token or unauthorized login? Revoking sessions immediately invalidates all active Admin JWTs and disconnects every live Admin AI socket.
                            </p>
                            <div className="flex flex-wrap gap-2.5 pt-1">
                                <button
                                    type="button"
                                    disabled={revokingSessions}
                                    onClick={() => handleRevokeAdminSessions("self")}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                    <LogOut size={14} />
                                    <span>Revoke My Sessions</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={revokingSessions}
                                    onClick={() => handleRevokeAdminSessions("all")}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                    <LogOut size={14} />
                                    <span>Emergency: Revoke ALL Admin Sessions</span>
                                </button>
                            </div>
                        </div>

                        {/* Live Security & Audit Log */}
                        <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-semibold text-gray-900">Recent Admin &amp; AI Security Audit Log</h3>
                                    <p className="text-xs text-gray-500">Immutable record of admin write actions, new-IP logins, and AI security events.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={fetchAuditLogs}
                                    disabled={loadingAudit}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium cursor-pointer"
                                >
                                    <RefreshCw size={13} className={cn(loadingAudit && "animate-spin")} />
                                    <span>Refresh</span>
                                </button>
                            </div>

                            {loadingAudit && auditLogs.length === 0 ? (
                                <p className="text-xs text-gray-400 py-6 text-center">Loading audit trail...</p>
                            ) : auditLogs.length === 0 ? (
                                <p className="text-xs text-gray-400 py-6 text-center">No recent security audit entries yet.</p>
                            ) : (
                                <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
                                    {auditLogs.map((entry: any) => (
                                        <div key={entry._id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className={cn(
                                                        "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                                                        entry.category === "admin_ai_security"
                                                            ? "bg-rose-100 text-rose-700"
                                                            : entry.category === "admin_audit"
                                                                ? "bg-indigo-100 text-indigo-700"
                                                                : "bg-gray-100 text-gray-700"
                                                    )}>
                                                        {entry.category || "audit"}
                                                    </span>
                                                    <span className="font-medium text-gray-900 truncate">{entry.message}</span>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                                                    {entry.userEmail ? `${entry.userEmail} · ` : ""}
                                                    {entry.ipAddress ? `IP ${entry.ipAddress}` : ""}
                                                </p>
                                            </div>
                                            <span className="text-[11px] text-gray-400 shrink-0">
                                                {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ""}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Restore Encrypted Backup Safety Modal */}
            {restoreModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 shadow-2xl p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-base font-semibold text-gray-900">Restore Encrypted Backup</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {restoreModal.type === "upload"
                                        ? "Upload a .gvenc snapshot encrypted with your BACKUP_ENCRYPTION_KEY."
                                        : `Snapshot: ${restoreModal.filename}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRestoreModal(null)}
                                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {restoreModal.type === "upload" && (
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1.5">Backup file (.gvenc)</label>
                                <input
                                    type="file"
                                    accept=".gvenc,application/octet-stream"
                                    onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
                                    className="block w-full text-xs text-gray-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                                />
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="block text-xs font-medium text-gray-700">Restore Mode</label>
                            <label className={cn(
                                "flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs",
                                restoreMode === "upsert" ? "border-blue-500 bg-blue-50/40" : "border-gray-200 hover:bg-gray-50"
                            )}>
                                <input
                                    type="radio"
                                    name="restoreMode"
                                    checked={restoreMode === "upsert"}
                                    onChange={() => setRestoreMode("upsert")}
                                    className="mt-0.5"
                                />
                                <div>
                                    <p className="font-semibold text-gray-900">Safe Merge (Upsert) — Recommended</p>
                                    <p className="text-gray-500 mt-0.5">Restores &amp; updates documents by _id without deleting newer records added after the backup.</p>
                                </div>
                            </label>
                            <label className={cn(
                                "flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs",
                                restoreMode === "replace" ? "border-rose-500 bg-rose-50/40" : "border-gray-200 hover:bg-gray-50"
                            )}>
                                <input
                                    type="radio"
                                    name="restoreMode"
                                    checked={restoreMode === "replace"}
                                    onChange={() => setRestoreMode("replace")}
                                    className="mt-0.5"
                                />
                                <div>
                                    <p className="font-semibold text-rose-800">Full Point-in-Time Replace</p>
                                    <p className="text-rose-700/80 mt-0.5">Clears each backed-up collection and replaces it with the exact snapshot contents.</p>
                                </div>
                            </label>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1.5">
                                Type <span className="font-mono font-bold text-gray-900">RESTORE</span> to confirm
                            </label>
                            <input
                                type="text"
                                value={restoreConfirmText}
                                onChange={(e) => setRestoreConfirmText(e.target.value)}
                                placeholder="RESTORE"
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-mono outline-none focus:bg-white focus:border-blue-500"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setRestoreModal(null)}
                                disabled={restoringBackup}
                                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={restoringBackup || restoreConfirmText.trim().toUpperCase() !== "RESTORE" || (restoreModal.type === "upload" && !restoreFile)}
                                onClick={handleConfirmRestore}
                                className={cn(
                                    "px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50",
                                    restoreMode === "replace" ? "bg-rose-600 hover:bg-rose-700" : "bg-blue-600 hover:bg-blue-700"
                                )}
                            >
                                {restoringBackup ? "Restoring..." : "Confirm Restore"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
