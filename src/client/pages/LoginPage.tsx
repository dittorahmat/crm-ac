import React, { useState } from "react";
import { Wrench, Shield, ArrowRight, Lock, Mail, UserCheck, Sparkles } from "lucide-react";
import { signIn } from "../lib/auth";

export type UserRole = "admin" | "technician";

export interface UserSession {
  name: string;
  email: string;
  role: UserRole;
}

function isUserRole(role: unknown): role is UserRole {
  return role === "admin" || role === "technician";
}

function extractUserSession(data: unknown): UserSession | null {
  if (!data || typeof data !== "object" || !("user" in data)) return null;
  const user = (data as { user?: Partial<UserSession> }).user;
  if (!user || typeof user.email !== "string" || !isUserRole(user.role)) {
    return null;
  }
  return {
    name: typeof user.name === "string" ? user.name : user.email,
    email: user.email,
    role: user.role,
  };
}

export function LoginPage({ onLoginSuccess }: { onLoginSuccess: (user?: UserSession) => void }) {
  const [email, setEmail] = useState("admin@koolsync.com");
  const [password, setPassword] = useState("demo12345");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performSignIn = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    setError(null);

    try {
      const res = await signIn.email({
        email: targetEmail,
        password: targetPassword,
      });

      if (res.error) {
        setError(res.error.message || "Login gagal. Periksa email dan kata sandi Anda.");
        return;
      }

      const loggedUser = extractUserSession(res.data);
      if (!loggedUser) {
        setError("Sesi pengguna tidak valid atau role belum terverifikasi.");
        return;
      }

      onLoginSuccess(loggedUser);
    } catch {
      setError("Gagal terhubung ke server otentikasi. Pastikan server aktif.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performSignIn(email, password);
  };

  const handleQuickLogin = async (role: "admin" | "technician") => {
    const targetEmail = role === "admin" ? "admin@koolsync.com" : "fajar.tech@koolsync.com";
    await performSignIn(targetEmail, "demo12345");
  };

  return (
    <div className="min-h-screen flex items-center justify-center airy-mesh-bg px-4 py-12 relative overflow-hidden">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-3xl p-8 shadow-xl relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              KoolSync <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 font-semibold">CRM AC</span>
            </h1>
            <p className="text-xs text-slate-500">Sistem Manajemen Servis & Aset AC B2B</p>
          </div>
        </div>

        {/* Quick Demo Login Preset Buttons */}
        <div className="mb-6 p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-blue-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              1-Click Demo Login
            </span>
            <span className="text-[10px] text-blue-700 bg-white px-2 py-0.5 rounded-full border border-blue-200 font-medium">Mode Uji Coba</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleQuickLogin("admin")}
              className="p-3 min-h-[48px] bg-white hover:bg-blue-600 hover:text-white border border-blue-300 rounded-xl text-left transition-all interactive-card shadow-sm group active:scale-95"
            >
              <div className="text-xs font-bold text-slate-900 group-hover:text-white flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600 group-hover:text-white shrink-0" />
                <span>Admin Kantor</span>
              </div>
              <div className="text-[11px] text-slate-500 group-hover:text-blue-100 mt-0.5 truncate">
                admin@koolsync.com
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickLogin("technician")}
              className="p-3 min-h-[48px] bg-white hover:bg-blue-600 hover:text-white border border-blue-300 rounded-xl text-left transition-all interactive-card shadow-sm group active:scale-95"
            >
              <div className="text-xs font-bold text-slate-900 group-hover:text-white flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-blue-600 group-hover:text-white shrink-0" />
                <span>Teknisi Lapangan</span>
              </div>
              <div className="text-[11px] text-slate-500 group-hover:text-blue-100 mt-0.5 truncate">
                fajar.tech@koolsync.com
              </div>
            </button>
          </div>
        </div>

        <div className="relative flex py-2 items-center">
          <div className="flex-grow border-t border-slate-200"></div>
          <span className="flex-shrink mx-3 text-[11px] text-slate-400 font-medium">atau masuk manual</span>
          <div className="flex-grow border-t border-slate-200"></div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
            <Shield className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Kantor / Teknisi</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="admin@koolsync.com"
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="demo12345"
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] mt-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center">
          <p className="text-[11px] text-slate-500">
            Login terlindungi enkripsi Cloudflare Edge & Better-Auth
          </p>
        </div>
      </div>
    </div>
  );
}
