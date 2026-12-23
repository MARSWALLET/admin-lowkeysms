"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Eye,
  EyeOff,
  Server,
  ChevronDown,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Turnstile } from "@marsidev/react-turnstile";
import { api } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

const ENVIRONMENTS = [
  { label: "Live Server", sub: "api.lowkeysms.com", value: "https://api.lowkeysms.com" },
  { label: "Test Server", sub: "testserver.lowkeysms.com", value: "https://testserver.lowkeysms.com" },
  { label: "Localhost", sub: "localhost:5000", value: "http://localhost:5000" },
];

export default function LoginPage() {
  const router = useRouter();
  const getSafeNextPath = () => {
    if (typeof window === "undefined") return "/dashboard";
    const next = new URLSearchParams(window.location.search).get("next") || "";
    return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"login" | "otp">("login");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [cfTurnstileResponse, setCfTurnstileResponse] = useState("");
  const [showEnvPicker, setShowEnvPicker] = useState(false);
  const [backendUrl, setBackendUrl] = useState(
    process.env.NEXT_PUBLIC_API_URL || "https://api.lowkeysms.com"
  );

  useEffect(() => {
    const stored = localStorage.getItem("backend_url");
    if (stored) setBackendUrl(stored);
  }, []);

  const currentEnv =
    ENVIRONMENTS.find((env) => env.value === backendUrl) || {
      label: "Custom Server",
      sub: backendUrl.replace(/^https?:\/\//, ""),
      value: backendUrl,
    };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    if (!cfTurnstileResponse) {
      setError("Please complete the security check.");
      setIsLoading(false);
      return;
    }

    try {
      const res = await api.post("/api/auth/admin-login", {
        email: email.trim(),
        password,
        cfTurnstileResponse,
      });

      if (res.token) {
        localStorage.setItem("adminToken", res.token);
        localStorage.setItem("adminUser", JSON.stringify(res));
        router.push(getSafeNextPath());
        return;
      }

      if (res.requiresOTP) {
        setStep("otp");
        return;
      }

      setError("Unexpected login response. Please try again.");
    } catch (err: any) {
      setError(err.message || "Invalid email or password.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await api.post("/api/auth/verify-otp", {
        email: email.trim(),
        otp: otp.trim(),
      });
      localStorage.setItem("adminToken", res.token);
      localStorage.setItem("adminUser", JSON.stringify(res));
      router.push(getSafeNextPath());
    } catch (err: any) {
      setError(err.message || "Verification code is invalid or expired.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwitchEnv = (value: string) => {
    setBackendUrl(value);
    localStorage.setItem("backend_url", value);
    setShowEnvPicker(false);
    window.location.reload();
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-12 overflow-hidden">
      {/* Subtle ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[360px] w-[640px] rounded-full bg-blue-500/10 blur-3xl"
      />

      {/* Top-right theme switcher */}
      <div className="absolute top-5 right-5 z-10">
        <ThemeToggle />
      </div>

      <div className="relative z-10 w-full max-w-[400px]">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="flex items-center justify-center h-12 w-12 rounded-2xl bg-white border border-gray-200/80 shadow-sm mb-4">
            <img
              src="/logo.png"
              alt="LowkeySMS"
              className="h-7 w-7 object-contain"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 mb-2">
            <span className="text-xs font-semibold tracking-wider uppercase text-gray-500">
              LowkeySMS
            </span>
            <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-600 text-[10px] font-semibold uppercase tracking-wide">
              Admin
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {step === "login" ? "Welcome back" : "Verify your identity"}
          </h1>
          <p className="mt-1.5 text-sm text-gray-500">
            {step === "login"
              ? "Sign in to access the administration console."
              : `Enter the 6-digit code sent to ${email}`}
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-8px_rgba(16,24,40,0.08)] p-6 sm:p-7">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200/60 px-3.5 py-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {step === "login" ? (
            <form className="space-y-4" onSubmit={handleLogin}>
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-gray-700 mb-1.5"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@lowkeysms.com"
                    className="block w-full h-11 pl-10 pr-3.5 text-sm text-gray-900 bg-gray-50/70 border border-gray-200 rounded-xl outline-none transition-all placeholder:text-gray-400 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-gray-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="block w-full h-11 pl-10 pr-10 text-sm text-gray-900 bg-gray-50/70 border border-gray-200 rounded-xl outline-none transition-all placeholder:text-gray-400 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Cloudflare Turnstile */}
              <div className="pt-1 flex justify-center">
                <Turnstile
                  siteKey={
                    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
                    "1x00000000000000000000AA"
                  }
                  onSuccess={(token) => {
                    setCfTurnstileResponse(token);
                    setError("");
                  }}
                  onError={() =>
                    setError("Security check failed. Please refresh the page.")
                  }
                  onExpire={() => setCfTurnstileResponse("")}
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || !cfTurnstileResponse}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-medium shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handleVerifyOtp}>
              <div>
                <label
                  htmlFor="otp"
                  className="block text-xs font-medium text-gray-700 mb-1.5"
                >
                  Verification code
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    id="otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    maxLength={8}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="000000"
                    className="block w-full h-12 pl-10 pr-4 text-center text-lg font-mono tracking-[0.35em] text-gray-900 bg-gray-50/70 border border-gray-200 rounded-xl outline-none transition-all placeholder:text-gray-300 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || otp.trim().length < 4}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-medium shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <span>Verify &amp; Sign in</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep("login");
                  setOtp("");
                  setError("");
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to sign in</span>
              </button>
            </form>
          )}
        </div>

        {/* Subtle footer: security note + compact server switcher */}
        <div className="mt-5 flex flex-col items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-gray-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>Protected session · 8h token expiry &amp; IP monitoring</span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEnvPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-gray-500 hover:text-gray-800 bg-white/80 hover:bg-white border border-gray-200/80 transition-colors cursor-pointer"
            >
              <Server className="h-3 w-3 text-gray-400" />
              <span>{currentEnv.label}</span>
              <ChevronDown
                className={`h-3 w-3 text-gray-400 transition-transform ${
                  showEnvPicker ? "rotate-180" : ""
                }`}
              />
            </button>

            {showEnvPicker && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-60 rounded-xl bg-white border border-gray-200 shadow-lg p-1.5 z-20">
                {ENVIRONMENTS.map((env) => {
                  const active = env.value === backendUrl;
                  return (
                    <button
                      key={env.value}
                      type="button"
                      onClick={() => handleSwitchEnv(env.value)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-blue-50 text-blue-700"
                          : "hover:bg-gray-50 text-gray-700"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-medium">{env.label}</p>
                        <p className="text-[10px] text-gray-400">{env.sub}</p>
                      </div>
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
