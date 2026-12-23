"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { X, Save, Gamepad2, Gift, Sparkles, Smartphone, Shield, AlertCircle } from "lucide-react";

type QuestModalProps = {
    quest: any | null;
    onClose: (refresh: boolean) => void;
};

export function QuestModal({ quest, onClose }: QuestModalProps) {
    const isEditing = !!quest;
    const [saving, setSaving] = useState(false);
    
    // Form fields
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [requirementType, setRequirementType] = useState("total_spend");
    const [requirementTarget, setRequirementTarget] = useState<number>(1);
    const [rewardType, setRewardType] = useState("wallet_balance");
    const [rewardCurrency, setRewardCurrency] = useState("USD");
    const [rewardValueStr, setRewardValueStr] = useState("");
    const [freeNumCountry, setFreeNumCountry] = useState("United States");
    const [freeNumService, setFreeNumService] = useState("");
    const [windowHours, setWindowHours] = useState("");
    const [windowFrom, setWindowFrom] = useState("signup");
    const [startsAt, setStartsAt] = useState("");
    const [endsAt, setEndsAt] = useState("");
    const [couponId, setCouponId] = useState("");
    const [unlockOfferId, setUnlockOfferId] = useState("");
    const [unlockHours, setUnlockHours] = useState("");
    const [configService, setConfigService] = useState("");
    const [configCountry, setConfigCountry] = useState("");
    const [configOfferId, setConfigOfferId] = useState("");
    const [extraClauses, setExtraClauses] = useState<any[]>([]);
    const [coupons, setCoupons] = useState<any[]>([]);
    const [offers, setOffers] = useState<any[]>([]);
    const [isRepeatable, setIsRepeatable] = useState(false);
    const [autoActivate, setAutoActivate] = useState(false);
    const [isActive, setIsActive] = useState(true);
    const [expiresAt, setExpiresAt] = useState("");
    const [budgetCap, setBudgetCap] = useState("");

    useEffect(() => {
        api.get("/api/admin/offer-coupons").then((r) => setCoupons(r?.data || [])).catch(() => {});
        api.get("/api/admin/offers").then((r) => setOffers(r?.data || [])).catch(() => {});
    }, []);

    useEffect(() => {
        if (quest) {
            setTitle(quest.title || "");
            setDescription(quest.description || "");
            setRequirementType(quest.requirementType || "total_spend");
            setRequirementTarget(quest.requirementTarget !== undefined ? quest.requirementTarget : 1);
            setRewardType(quest.rewardType || "wallet_balance");
            setRewardCurrency(quest.rewardCurrency || "USD");
            setIsRepeatable(quest.isRepeatable || false);
            setAutoActivate(quest.autoActivate || false);
            setIsActive(quest.isActive !== undefined ? quest.isActive : true);
            setBudgetCap(quest.budgetCap !== null && quest.budgetCap !== undefined ? String(quest.budgetCap) : "");
            
            if (quest.expiresAt) {
                const d = new Date(quest.expiresAt);
                setExpiresAt(d.toISOString().split('T')[0]);
            } else {
                setExpiresAt("");
            }
            
            const firstReq = Array.isArray(quest.requirements) && quest.requirements[0] ? quest.requirements[0] : null;
            const cfg = firstReq?.requirementConfig || {};
            const readCfg = (key: string) => (typeof cfg.get === "function" ? cfg.get(key) : cfg[key]) || "";
            setWindowHours(firstReq?.windowHours ? String(firstReq.windowHours) : "");
            setWindowFrom(firstReq?.windowFrom || "signup");
            setConfigService(readCfg("serviceName") || readCfg("service") || "");
            setConfigCountry(readCfg("country") || readCfg("countryCode") || "");
            setConfigOfferId(readCfg("offerId") || "");
            setExtraClauses((quest.requirements || []).slice(1).map((c: any) => {
                const extraCfg = c.requirementConfig || {};
                const read = (key: string) => (typeof extraCfg.get === "function" ? extraCfg.get(key) : extraCfg[key]) || "";
                return {
                    requirementType: c.requirementType,
                    requirementTarget: c.requirementTarget,
                    windowHours: c.windowHours ? String(c.windowHours) : "",
                    windowFrom: c.windowFrom || "signup",
                    service: read("serviceName") || read("service") || "",
                    country: read("country") || read("countryCode") || "",
                    offerId: read("offerId") || ""
                };
            }));
            setStartsAt(quest.startsAt ? String(quest.startsAt).slice(0, 16) : "");
            setEndsAt(quest.endsAt ? String(quest.endsAt).slice(0, 16) : "");
            if (quest.rewardType === 'free_number' && typeof quest.rewardValue === 'object') {
                setFreeNumCountry(quest.rewardValue.country || "United States");
                setFreeNumService(quest.rewardValue.service || "");
            } else if (quest.rewardType === 'coupon') {
                setCouponId(quest.rewardValue?.couponId || quest.rewardValue || "");
            } else if (quest.rewardType === 'offer_unlock') {
                setUnlockOfferId(quest.rewardValue?.offerId || quest.rewardValue || "");
                setUnlockHours(quest.rewardValue?.expiresInHours ? String(quest.rewardValue.expiresInHours) : "");
            } else {
                setRewardValueStr(quest.rewardValue?.toString() || "");
            }
        } else {
            setExtraClauses([]);
            setConfigService("");
            setConfigCountry("");
            setConfigOfferId("");
            setCouponId("");
            setUnlockOfferId("");
            setUnlockHours("");
        }
    }, [quest]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        
        try {
            let parsedRewardValue: any = rewardValueStr;
            
            if (rewardType === 'free_number') {
                if (!freeNumCountry || !freeNumService) {
                    alert("Country and Service are required for Free Number rewards");
                    setSaving(false);
                    return;
                }
                parsedRewardValue = { 
                    country: freeNumCountry.trim(), 
                    service: freeNumService.trim() 
                };
            } else if (rewardType === 'wallet_balance') {
                parsedRewardValue = parseFloat(rewardValueStr);
                if (isNaN(parsedRewardValue) || parsedRewardValue <= 0) {
                    alert("Reward amount must be a positive number");
                    setSaving(false);
                    return;
                }
            } else if (rewardType === 'free_proxy') {
                parsedRewardValue = rewardValueStr ? parseInt(rewardValueStr) : 1;
            } else if (rewardType === 'coupon') {
                if (!couponId) {
                    alert("Select an offer coupon template");
                    setSaving(false);
                    return;
                }
                parsedRewardValue = { couponId };
            } else if (rewardType === 'offer_unlock') {
                if (!unlockOfferId) {
                    alert("Select an offer to unlock");
                    setSaving(false);
                    return;
                }
                parsedRewardValue = { offerId: unlockOfferId, expiresInHours: unlockHours ? Number(unlockHours) : null };
            }

            const buildConfig = (type: string, service: string, country: string, offer: string) => {
                const cfg: Record<string, string> = {};
                if (service && (type === "cheap_purchase" || type === "catalog_purchase" || type === "specific_service_purchases")) cfg.serviceName = service;
                if (country && (type === "cheap_purchase" || type === "catalog_purchase" || type === "specific_service_purchases")) cfg.country = country;
                if (offer && type === "offer_purchase") cfg.offerId = offer;
                return cfg;
            };

            const payload: any = {
                title: title.trim(),
                description: description.trim(),
                requirementType,
                requirementTarget: Number(requirementTarget),
                requirements: [{
                    requirementType,
                    requirementTarget: Number(requirementTarget),
                    requirementConfig: buildConfig(requirementType, configService, configCountry, configOfferId),
                    windowHours: windowHours ? Number(windowHours) : null,
                    windowFrom: windowHours ? windowFrom : null
                }, ...extraClauses.map((c) => ({
                    requirementType: c.requirementType,
                    requirementTarget: Number(c.requirementTarget) || 1,
                    requirementConfig: buildConfig(c.requirementType, c.service, c.country, c.offerId),
                    windowHours: c.windowHours ? Number(c.windowHours) : null,
                    windowFrom: c.windowHours ? c.windowFrom : null
                }))],
                rewardType,
                rewardValue: parsedRewardValue,
                rewardCurrency,
                isRepeatable,
                autoActivate,
                isActive,
                budgetCap: budgetCap ? parseFloat(budgetCap) : null,
                expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
                startsAt: startsAt ? new Date(startsAt).toISOString() : null,
                endsAt: endsAt ? new Date(endsAt).toISOString() : null
            };

            if (isEditing) {
                await api.put(`/api/admin/quests/${quest._id}`, payload);
            } else {
                await api.post(`/api/admin/quests`, payload);
            }
            alert(`Quest ${isEditing ? 'updated' : 'created'} successfully!`);
            onClose(true);
        } catch (error: any) {
            alert(error.message || `Failed to ${isEditing ? 'update' : 'create'} quest`);
        } finally {
            setSaving(false);
        }
    };

    const field = "block w-full rounded-lg bg-gray-50 px-3.5 py-2 text-sm outline-none focus:bg-gray-100";

    return (
        <div className="rounded-2xl bg-white px-5 py-5 sm:px-6">
            <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Basic Info */}
                    <div className="space-y-3">
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Basic Information</h3>
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Quest Title</label>
                            <input
                                type="text"
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className={field}
                                placeholder="e.g. Spend ₦20,000, Get a Free USA Discord Number"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
                            <textarea
                                required
                                rows={2}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className={`${field} resize-none`}
                                placeholder="Explain instructions or terms for the user clearly..."
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Requirement Card */}
                        <div className="space-y-3 p-4 rounded-xl bg-indigo-50/40">
                            <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-indigo-600"></span> Requirement
                            </h3>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Requirement Type</label>
                                <select
                                    value={requirementType}
                                    onChange={(e) => {
                                        setRequirementType(e.target.value);
                                        if (e.target.value === "login_giveaway") {
                                            setRequirementTarget(1);
                                            setAutoActivate(true);
                                        }
                                    }}
                                    className={field}
                                >
                                    <option value="total_spend">Total Spend (USD / NGN)</option>
                                    <option value="login_giveaway">Login Giveaway (Auto-Grant on Login)</option>
                                    <option value="manual_whatsapp_submission">Manual WhatsApp Proof Submission</option>
                                    <option value="specific_service_purchases">Catalog service purchases</option>
                                    <option value="catalog_purchase">Catalog purchase</option>
                                    <option value="cheap_purchase">Cheap service purchase</option>
                                    <option value="offer_purchase">Offer purchase</option>
                                    <option value="deposit_milestone">Deposit Milestone</option>
                                    <option value="active_referrals">Active Referrals</option>
                                    <option value="rental_purchase">Rental purchase</option>
                                    <option value="proxy_purchase">Proxy purchase</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    {requirementType === 'total_spend' || requirementType === 'deposit_milestone' 
                                        ? `Target Amount (${rewardCurrency})` 
                                        : 'Target Count / Units'}
                                </label>
                                <input
                                    type="number"
                                    required
                                    min="1"
                                    step="any"
                                    value={requirementTarget}
                                    onChange={(e) => setRequirementTarget(Number(e.target.value))}
                                    className={field}
                                    placeholder="e.g. 20000"
                                />
                                <p className="mt-1 text-[11px] text-gray-500">
                                    {requirementType === 'total_spend' ? 'Net spend after refunds, in the reward currency.' : 'Required threshold.'}
                                </p>
                            </div>
                            {(requirementType === 'cheap_purchase' || requirementType === 'catalog_purchase' || requirementType === 'specific_service_purchases') && (
                                <div className="grid grid-cols-1 gap-2">
                                    <input className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" placeholder="Service name (optional, any if empty)" value={configService} onChange={(e) => setConfigService(e.target.value)} />
                                    <input className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" placeholder="Country / code (optional)" value={configCountry} onChange={(e) => setConfigCountry(e.target.value)} />
                                </div>
                            )}
                            {requirementType === 'offer_purchase' && (
                                <select className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" value={configOfferId} onChange={(e) => setConfigOfferId(e.target.value)}>
                                    <option value="">Any offer</option>
                                    {offers.map((o) => <option key={o._id} value={o._id}>{o.foxServiceName}</option>)}
                                </select>
                            )}
                            <button type="button" className="text-[11px] font-semibold text-indigo-700" onClick={() => setExtraClauses((prev) => [...prev, { requirementType: "cheap_purchase", requirementTarget: 1, windowHours: "", windowFrom: "signup", service: "", country: "", offerId: "" }])}>
                                + Add AND requirement
                            </button>
                            {extraClauses.map((c, idx) => (
                                <div key={idx} className="rounded-lg bg-white/80 p-2 space-y-2">
                                    <div className="flex justify-between items-center">
                                        <p className="text-[11px] font-semibold">AND clause {idx + 1}</p>
                                        <button type="button" className="text-[11px] text-red-600" onClick={() => setExtraClauses((prev) => prev.filter((_, i) => i !== idx))}>Remove</button>
                                    </div>
                                    <select className="block w-full rounded-lg bg-gray-50 px-2 py-1.5 text-xs" value={c.requirementType} onChange={(e) => setExtraClauses((prev) => prev.map((x, i) => i === idx ? { ...x, requirementType: e.target.value } : x))}>
                                        <option value="total_spend">Total spend</option>
                                        <option value="deposit_milestone">Deposit milestone</option>
                                        <option value="cheap_purchase">Cheap purchase</option>
                                        <option value="catalog_purchase">Catalog purchase</option>
                                        <option value="offer_purchase">Offer purchase</option>
                                        <option value="rental_purchase">Rental purchase</option>
                                        <option value="proxy_purchase">Proxy purchase</option>
                                        <option value="active_referrals">Active referrals</option>
                                    </select>
                                    <input type="number" className="block w-full rounded-lg bg-gray-50 px-2 py-1.5 text-xs" value={c.requirementTarget} onChange={(e) => setExtraClauses((prev) => prev.map((x, i) => i === idx ? { ...x, requirementTarget: e.target.value } : x))} />
                                    {(c.requirementType === 'cheap_purchase' || c.requirementType === 'catalog_purchase') && (
                                        <>
                                            <input className="block w-full rounded-lg bg-gray-50 px-2 py-1.5 text-xs" placeholder="Service (optional)" value={c.service} onChange={(e) => setExtraClauses((prev) => prev.map((x, i) => i === idx ? { ...x, service: e.target.value } : x))} />
                                            <input className="block w-full rounded-lg bg-gray-50 px-2 py-1.5 text-xs" placeholder="Country (optional)" value={c.country} onChange={(e) => setExtraClauses((prev) => prev.map((x, i) => i === idx ? { ...x, country: e.target.value } : x))} />
                                        </>
                                    )}
                                    {c.requirementType === 'offer_purchase' && (
                                        <select className="block w-full rounded-lg bg-gray-50 px-2 py-1.5 text-xs" value={c.offerId} onChange={(e) => setExtraClauses((prev) => prev.map((x, i) => i === idx ? { ...x, offerId: e.target.value } : x))}>
                                            <option value="">Any offer</option>
                                            {offers.map((o) => <option key={o._id} value={o._id}>{o.foxServiceName}</option>)}
                                        </select>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Reward Card */}
                        <div className="space-y-3 p-4 rounded-xl bg-emerald-50/40">
                            <h3 className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-600"></span> Reward
                            </h3>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Reward Type</label>
                                <select
                                    value={rewardType}
                                    onChange={(e) => setRewardType(e.target.value)}
                                    className="block w-full rounded-lg bg-gray-50 px-3 py-2 text-xs font-medium text-gray-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                >
                                    <option value="wallet_balance">Wallet Balance Credit</option>
                                    <option value="free_number">Free SMS Number</option>
                                    <option value="free_proxy">Free Proxy Access</option>
                                    <option value="coupon">Offer coupon</option>
                                    <option value="offer_unlock">Unlock an offer</option>
                                </select>
                            </div>

                            {rewardType === 'coupon' ? (
                                <div>
                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Offer coupon template</label>
                                    <select className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" value={couponId} onChange={(e) => setCouponId(e.target.value)}>
                                        <option value="">Select coupon...</option>
                                        {coupons.map((c) => <option key={c._id} value={c._id}>{c.name} {c.isUnique ? "(unique)" : c.code}</option>)}
                                    </select>
                                </div>
                            ) : rewardType === 'offer_unlock' ? (
                                <div className="space-y-2">
                                    <select className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" value={unlockOfferId} onChange={(e) => setUnlockOfferId(e.target.value)}>
                                        <option value="">Select offer...</option>
                                        {offers.map((o) => <option key={o._id} value={o._id}>{o.foxServiceName}</option>)}
                                    </select>
                                    <input className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" placeholder="Access expires in hours (optional)" value={unlockHours} onChange={(e) => setUnlockHours(e.target.value)} />
                                </div>
                            ) : rewardType === 'free_number' ? (
                                <div className="space-y-2">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">Service (e.g. Discord, TikTok, WhatsApp)</label>
                                        <input
                                            type="text"
                                            required
                                            value={freeNumService}
                                            onChange={(e) => setFreeNumService(e.target.value)}
                                            className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-800 focus:border-emerald-500 outline-none"
                                            placeholder="e.g. Discord"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">Country Name</label>
                                        <input
                                            type="text"
                                            required
                                            value={freeNumCountry}
                                            onChange={(e) => setFreeNumCountry(e.target.value)}
                                            className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-800 focus:border-emerald-500 outline-none"
                                            placeholder="e.g. United States"
                                        />
                                    </div>
                                </div>
                            ) : rewardType === 'free_proxy' ? (
                                <div>
                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Proxy Credits / Count</label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={rewardValueStr}
                                        onChange={(e) => setRewardValueStr(e.target.value)}
                                        className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-800 focus:border-emerald-500 outline-none"
                                        placeholder="1"
                                    />
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">Reward Balance Amount</label>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <input
                                                type="number"
                                                step="any"
                                                required
                                                value={rewardValueStr}
                                                onChange={(e) => setRewardValueStr(e.target.value)}
                                                className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-800 focus:border-emerald-500 outline-none"
                                                placeholder="e.g. 5 or 3600"
                                            />
                                        </div>
                                        <select
                                            value={rewardCurrency}
                                            onChange={(e) => setRewardCurrency(e.target.value)}
                                            className="w-24 rounded-lg bg-gray-50 px-2 py-1.5 text-xs font-semibold text-gray-800 focus:border-emerald-500 outline-none"
                                        >
                                            <option value="USD">USD ($)</option>
                                            <option value="NGN">NGN (₦)</option>
                                        </select>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Flags & Configuration */}
                    <div className="space-y-3 pt-3">
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Activation & Behavior</h3>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 cursor-pointer transition">
                                <input
                                    type="checkbox"
                                    checked={isActive}
                                    onChange={(e) => setIsActive(e.target.checked)}
                                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <div>
                                    <p className="text-xs font-semibold text-gray-900">Active Quest</p>
                                    <p className="text-[10px] text-gray-500">Live for qualifying users</p>
                                </div>
                            </label>

                            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 cursor-pointer transition">
                                <input
                                    type="checkbox"
                                    checked={autoActivate}
                                    onChange={(e) => setAutoActivate(e.target.checked)}
                                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <div>
                                    <p className="text-xs font-semibold text-gray-900">Auto-claim</p>
                                    <p className="text-[10px] text-gray-500">Grant as soon as the goal is met</p>
                                </div>
                            </label>

                            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 cursor-pointer transition">
                                <input
                                    type="checkbox"
                                    checked={isRepeatable}
                                    onChange={(e) => setIsRepeatable(e.target.checked)}
                                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <div>
                                    <p className="text-xs font-semibold text-gray-900">Repeatable</p>
                                    <p className="text-[10px] text-gray-500">Can be claimed multiple times</p>
                                </div>
                            </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Time window hours (optional)</label>
                                <input type="number" value={windowHours} onChange={(e) => setWindowHours(e.target.value)} className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" placeholder="e.g. 24" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Window starts from</label>
                                <select value={windowFrom} onChange={(e) => setWindowFrom(e.target.value)} className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs">
                                    <option value="signup">Signup</option>
                                    <option value="quest_start">Quest start</option>
                                    <option value="now">Rolling last N hours</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Starts at</label>
                                <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Ends at</label>
                                <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Expiration Date (Optional)</label>
                                <input
                                    type="date"
                                    value={expiresAt}
                                    onChange={(e) => setExpiresAt(e.target.value)}
                                    className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-800 focus:border-indigo-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Total Payout Budget Cap (Optional)</label>
                                <input
                                    type="number"
                                    step="any"
                                    value={budgetCap}
                                    onChange={(e) => setBudgetCap(e.target.value)}
                                    className="block w-full rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-800 focus:border-indigo-500 outline-none"
                                    placeholder="e.g. 500 (stops quest when reached)"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end space-x-3 pt-2">
                        <button
                            type="button"
                            onClick={() => onClose(false)}
                            disabled={saving}
                            className="rounded-xl px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
                        >
                            {saving ? (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                            ) : (
                                <>
                                    <Save className="mr-1.5 h-3.5 w-3.5" />
                                    {isEditing ? 'Save Changes' : 'Create Quest'}
                                </>
                            )}
                        </button>
                    </div>
                </form>
        </div>
    );
}
