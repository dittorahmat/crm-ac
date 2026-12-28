import React, { useEffect, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Fan,
  Info,
  QrCode,
  Shield,
  ShieldCheck,
  UserCog,
  Wind,
  X,
} from "lucide-react";
import type { Html5Qrcode } from "html5-qrcode";
import { signIn } from "../lib/auth";
import { apiGet } from "../lib/api";

export type UserRole = "admin" | "technician";

export interface UserSession {
  name: string;
  email: string;
  role: UserRole;
}

const REMEMBER_EMAIL_KEY = "koolsync_remembered_email";
const REMEMBER_ROLE_KEY = "koolsync_remembered_role";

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

function parseQrCredentials(raw: string): { email: string; password: string } | null {
  const trimmed = raw.trim();
  try {
    const parsed = JSON.parse(trimmed) as { email?: unknown; password?: unknown };
    if (typeof parsed.email === "string" && typeof parsed.password === "string") {
      return { email: parsed.email.trim(), password: parsed.password };
    }
  } catch {
    // Fallback to "email:password" QR payload format
  }
  const sepIndex = trimmed.indexOf(":");
  if (sepIndex > 0 && sepIndex < trimmed.length - 1) {
    const candidateEmail = trimmed.slice(0, sepIndex).trim();
    const candidatePassword = trimmed.slice(sepIndex + 1);
    if (candidateEmail.includes("@") && candidatePassword.length > 0) {
      return { email: candidateEmail, password: candidatePassword };
    }
  }
  return null;
}

export function LoginPage({ onLoginSuccess }: { onLoginSuccess: (user?: UserSession) => void }) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(() => {
    try {
      const savedRole = localStorage.getItem(REMEMBER_ROLE_KEY);
      return isUserRole(savedRole) ? savedRole : "technician";
    } catch {
      return "technician";
    }
  });
  const [email, setEmail] = useState<string>(() => {
    try {
      return localStorage.getItem(REMEMBER_EMAIL_KEY) || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<"checking" | "online" | "offline">("checking");

  // QR Login Modal state
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrScanning, setQrScanning] = useState(false);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const qrElementId = "login-qr-reader";

  useEffect(() => {
    let active = true;
    apiGet("auth/get-session")
      .then(() => {
        if (!active) return;
        setServerStatus("online");
      })
      .catch(() => {
        if (!active) return;
        setServerStatus("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  const stopQrScanner = async () => {
    const instance = qrScannerRef.current;
    qrScannerRef.current = null;
    if (instance && instance.isScanning) {
      try {
        await instance.stop();
        instance.clear();
      } catch {
        // Ignore scanner cleanup errors
      }
    }
    setQrScanning(false);
  };

  useEffect(() => {
    if (!showQrModal) {
      void stopQrScanner();
      return;
    }

    setQrError(null);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { Html5Qrcode: Html5QrcodeCtor, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5QrcodeCtor(qrElementId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
        });
        qrScannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1.0 },
          (decodedText) => {
            const creds = parseQrCredentials(decodedText);
            void stopQrScanner();
            setShowQrModal(false);
            if (!creds) {
              setError("Format QR Teknisi tidak dikenali. Gunakan QR kartu akses resmi atau masuk dengan email.");
              return;
            }
            setEmail(creds.email);
            setPassword(creds.password);
            void performSignIn(creds.email, creds.password);
          },
          () => {
            // Silent frame miss
          }
        );
        setQrScanning(true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "";
        setQrError(
          msg.includes("NotAllowedError")
            ? "Izin kamera ditolak. Aktifkan izin kamera di browser atau masuk menggunakan email & kata sandi."
            : "Kamera tidak terdeteksi pada perangkat ini. Silakan masuk menggunakan email & kata sandi."
        );
        setQrScanning(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      void stopQrScanner();
    };
  }, [showQrModal]);

  const performSignIn = async (targetEmail: string, targetPassword: string) => {
    setLoading(true);
    setError(null);
    setShowForgotInfo(false);

    try {
      const res = await signIn.email({
        email: targetEmail.trim(),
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

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, targetEmail.trim());
          localStorage.setItem(REMEMBER_ROLE_KEY, loggedUser.role);
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
          localStorage.removeItem(REMEMBER_ROLE_KEY);
        }
      } catch {
        // Ignore storage errors in restricted contexts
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

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
    setShowForgotInfo(false);
  };

  return (
    <div className="min-h-screen sky-cloud-backdrop relative overflow-hidden flex flex-col justify-between">
      {/* Real Sky Clouds Texture Layer */}
      <img
        src="/images/sky-clouds.jpg"
        alt=""
        aria-hidden="true"
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-bottom opacity-35 mix-blend-screen"
      />

      {/* Top Navigation Bar (Revolut-inspired luminous sky-blue header) */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center text-white shadow-sm">
              <Fan className="w-5 h-5" />
            </div>
            <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              KoolSync
            </span>
          </div>

          <nav aria-label="Kategori Layanan" className="hidden md:flex items-center gap-6 text-sm font-medium text-white/90">
            <button
              type="button"
              onClick={() => handleRoleSwitch("technician")}
              className={`transition-opacity ${selectedRole === "technician" ? "text-white font-bold" : "hover:text-white opacity-85"}`}
            >
              Teknisi Lapangan
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch("admin")}
              className={`transition-opacity ${selectedRole === "admin" ? "text-white font-bold" : "hover:text-white opacity-85"}`}
            >
              Admin Gedung
            </button>
            <span className="opacity-80">Aset AC B2B</span>
            <span className="opacity-80">Jadwal &amp; Faktur</span>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-white/90">
            <span
              className={`h-2 w-2 rounded-full ${
                serverStatus === "online"
                  ? "bg-emerald-300 animate-pulse"
                  : serverStatus === "checking"
                  ? "bg-amber-300 animate-pulse"
                  : "bg-red-400"
              }`}
            />
            {serverStatus === "online" ? "Sistem Aktif" : serverStatus === "checking" ? "Menghubungkan..." : "Offline"}
          </span>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="min-h-[44px] px-5 py-2 rounded-full bg-white hover:bg-sky-50 text-slate-900 font-bold text-xs sm:text-sm shadow-sm transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            Scan QR
          </button>
        </div>
      </header>

      {/* Main Split Editorial Hero + Login Card */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Hero Column: Revolut Typography + Real AC Visual Frame */}
        <div className="lg:col-span-7 space-y-6 text-white">
          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[1.06] text-white">
              Kelola servis AC
              <br />
              lebih cerdas
            </h1>
            <p className="text-sm sm:text-base text-white/90 max-w-lg leading-relaxed">
              Pantau ribuan unit AC komersial, penugasan teknisi lapangan, riwayat tekanan freon, dan faktur otomatis dalam satu platform terpadu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="min-h-[48px] px-6 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-lg transition-all active:scale-95 inline-flex items-center gap-2"
            >
              <QrCode className="w-4 h-4 text-sky-300" />
              <span>Masuk dengan QR Teknisi</span>
            </button>
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/15 backdrop-blur-md border border-white/35 text-xs font-semibold text-white">
              <Wind className="w-4 h-4 text-sky-100" />
              Pelacakan Aset &amp; Servis AC v2.4
            </span>
          </div>

          {/* Revolut-style Glass Framed Product Showcase with Real AC Image */}
          <div className="pt-2">
            <div className="rounded-3xl border border-white/55 bg-white/15 backdrop-blur-md p-4 sm:p-5 shadow-2xl shadow-sky-900/20 max-w-xl">
              <div className="flex items-center justify-between text-xs text-white/90 mb-3 px-1">
                <span className="font-semibold tracking-wide uppercase text-[11px] text-sky-100">
                  Commercial Inverter AC Fleet
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-[11px] font-bold">
                  16°C · Optimal
                </span>
              </div>
              <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-inner flex items-center justify-center overflow-hidden">
                <img
                  src="/images/ac-split-white.jpg"
                  alt="Unit AC Split Indoor dan Outdoor Komersial"
                  onError={(e) => {
                    e.currentTarget.src = "/images/ac-hero.jpg";
                  }}
                  className="w-full max-h-52 object-contain"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Clean Elevated White Login Card */}
        <section className="lg:col-span-5 w-full max-w-md mx-auto lg:ml-auto bg-white/95 backdrop-blur-md border border-white/80 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-sky-950/20">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Masuk ke KoolSync
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
            Akses cepat untuk teknisi lapangan &amp; admin gedung.
          </p>

          {/* Role Segmented Switcher */}
          <div
            role="tablist"
            aria-label="Pilih tipe akun"
            className="mt-5 grid grid-cols-2 p-1 rounded-full bg-sky-50 border border-sky-200/80 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === "technician"}
              onClick={() => handleRoleSwitch("technician")}
              className={`min-h-[44px] px-3 py-2 rounded-full text-sm flex items-center justify-center gap-2 transition-all ${
                selectedRole === "technician"
                  ? "bg-white text-slate-900 font-bold shadow-sm border border-sky-200"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              <UserCog
                className={`w-4 h-4 shrink-0 ${
                  selectedRole === "technician" ? "text-sky-600" : "text-slate-500"
                }`}
              />
              <span>Teknisi</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === "admin"}
              onClick={() => handleRoleSwitch("admin")}
              className={`min-h-[44px] px-3 py-2 rounded-full text-sm flex items-center justify-center gap-2 transition-all ${
                selectedRole === "admin"
                  ? "bg-white text-slate-900 font-bold shadow-sm border border-sky-200"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  selectedRole === "admin" ? "text-sky-600" : "text-slate-500"
                }`}
              />
              <span>Admin</span>
            </button>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <Shield className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {showForgotInfo && (
            <div className="mt-4 p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
              <span>
                Untuk reset kata sandi, silakan hubungi Admin Kantor operasional Anda.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                {selectedRole === "technician" ? "Email Teknisi" : "Email Admin Kantor"}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder={
                  selectedRole === "technician"
                    ? "fajar.tech@koolsync.com"
                    : "admin@koolsync.com"
                }
                className="w-full min-h-[48px] px-4 py-2.5 bg-white border border-sky-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20 transition-all"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Masukkan kata sandi"
                  className="w-full min-h-[48px] pl-4 pr-12 py-2.5 bg-white border border-sky-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="min-w-[44px] min-h-[44px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-500 hover:text-sky-600 rounded-lg transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-sky-300 text-sky-600 accent-sky-600 focus:ring-sky-500"
                />
                <span>Ingat saya</span>
              </label>

              <button
                type="button"
                onClick={() => setShowForgotInfo((prev) => !prev)}
                className="text-xs sm:text-sm font-semibold text-sky-600 hover:text-sky-700 transition-colors min-h-[36px] px-1"
              >
                Lupa sandi?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 px-4 rounded-full bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
            >
              {loading ? "Memverifikasi..." : "Masuk ke KoolSync"}
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex py-4 items-center">
            <div className="flex-grow border-t border-sky-100" />
            <span className="flex-shrink mx-4 text-xs text-slate-400 font-medium">atau</span>
            <div className="flex-grow border-t border-sky-100" />
          </div>

          {/* Secondary QR Login Action */}
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="w-full min-h-[48px] py-3 px-4 rounded-full bg-sky-50/80 hover:bg-sky-100 border border-sky-200 text-sky-900 font-semibold text-sm transition-all flex items-center justify-center gap-2.5"
          >
            <QrCode className="w-4 h-4 text-sky-600 shrink-0" />
            <span>Masuk dengan QR Teknisi</span>
          </button>
        </section>
      </div>

      {/* Bottom Live Operational Status */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-6 pt-2 text-center sm:text-left">
        <div className="inline-flex items-center gap-2 text-xs text-white/90 font-medium">
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              serverStatus === "online"
                ? "bg-emerald-300 animate-pulse"
                : serverStatus === "checking"
                ? "bg-amber-300 animate-pulse"
                : "bg-red-400"
            }`}
          />
          <span>
            {serverStatus === "online"
              ? "Sistem Aktif · Sinkronisasi Cloud Terhubung"
              : serverStatus === "checking"
              ? "Memeriksa koneksi server..."
              : "Server tidak terjangkau"}
          </span>
        </div>
      </footer>

      {/* QR Login Scanner Dialog */}
      {showQrModal && (
        <div
          className="fixed inset-0 !mt-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-login-title"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-sky-200/80 rounded-3xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="qr-login-title" className="text-sm font-bold text-slate-900">
                    Scan QR Kartu Teknisi
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Arahkan kamera ke kode QR akses
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Tutup pemindai QR"
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5">
              <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-square max-w-[260px] mx-auto border border-slate-800 flex items-center justify-center">
                <div id={qrElementId} className="w-full h-full" />
                {qrScanning && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-44 h-44 border-2 border-dashed border-sky-400 rounded-xl animate-pulse" />
                  </div>
                )}
                {qrError && (
                  <div className="absolute inset-0 p-5 bg-slate-900/95 flex flex-col items-center justify-center text-center gap-3">
                    <p className="text-xs text-slate-200 leading-relaxed">{qrError}</p>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(false)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                    >
                      Kembali ke Form Email
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
