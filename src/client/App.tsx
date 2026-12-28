import React, { useState, useEffect, lazy, Suspense } from "react";
import { LoginPage } from "./pages/LoginPage";
import { CustomerAssetsView } from "./pages/CustomerAssetsView";
import { BarcodePrintView } from "./pages/BarcodePrintView";
import { ServiceScheduleView } from "./pages/ServiceScheduleView";
import { FieldTrackingView } from "./pages/FieldTrackingView";
import { InvoiceManagementView } from "./pages/InvoiceManagementView";
import { WhatsAppReminderView } from "./pages/WhatsAppReminderView";
import { AnalyticsDashboardView } from "./pages/AnalyticsDashboardView";
import { ACUnitDetailView } from "./pages/ACUnitDetailView";
import { SystemSettingsView } from "./pages/SystemSettingsView";
import { parseAssetTagFromUrl } from "./lib/scanner";
import { NAV_TAB_ROLES, isVerifiedRole, landingTab, mobileBottomVariant, resolveDestination, resolveTab, sessionFromUser, unitDetailBackTab } from "./lib/routing";

const BarcodeScanModal = lazy(() =>
  import("./components/BarcodeScanModal").then((m) => ({ default: m.BarcodeScanModal }))
);
import { 
  Building2, 
  QrCode, 
  CalendarClock, 
  ClipboardCheck, 
  FileText, 
  Bell, 
  BarChart3, 
  Settings,
  LogOut,
  User,
  Menu,
  X,
  Fan,
  ShieldAlert,
  Sparkles
} from "lucide-react";

export function App() {
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "customers" | "tags" | "schedules" | "service_flow" | "invoices" | "reminders" | "unit_detail" | "settings"
  >("dashboard");
  const [inspectingTag, setInspectingTag] = useState<string>("AC-MSF-SRV-01");
  const [user, setUser] = useState<{ name: string; email: string; role: "admin" | "technician" } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  useEffect(() => { setSessionLoading(false); }, []);

  // Deep-linked /ac/:assetTag: resolved only for a verified session via routing.ts.
  // Fixes pre-login bug: previously user=null fell into else -> unit_detail (fail-open).
  useEffect(() => {
    const path = window.location.pathname;
    if (!path.includes("/ac/")) return;
    const tag = parseAssetTagFromUrl(path);
    if (!tag) return;
    const dest = resolveDestination(sessionFromUser(user, sessionLoading), { kind: "deep_link", assetTag: tag });
    if (dest.kind !== "view") return;
    setInspectingTag(dest.assetTag ?? tag);
    setActiveTab(dest.tab);
  }, [user, sessionLoading]);

  const handleScannedTag = (rawText: string) => {
    const tag = parseAssetTagFromUrl(rawText);
    setInspectingTag(tag);
    window.history.pushState({}, "", `/ac/${encodeURIComponent(tag)}`);

    const dest = resolveDestination(sessionFromUser(user), { kind: "scan", assetTag: tag });
    if (dest.kind === "view") setActiveTab(dest.tab);
  };

  if (sessionLoading && !user) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">Memuat sesi…</div>;
  }
  if (!user || !isVerifiedRole(user.role)) {
    return (
      <LoginPage
        onLoginSuccess={(userData) => {
          if (!userData || !userData.role) {
            console.error("Login attempt with invalid user payload rejected.");
            return;
          }
          setUser(userData);
          const dest = resolveDestination(sessionFromUser(userData), { kind: "login_success" });
          if (dest.kind === "view") setActiveTab(dest.tab);
          // Deep-link effect re-runs on [user] and overrides landing if /ac/:tag present.
        }}
      />
    );
  }

  // Nav labels/icons only; roles come solely from routing.ts (NAV_TAB_ROLES).
  const navMeta = {
    dashboard: { label: "Dashboard Metrik", icon: BarChart3 },
    customers: { label: "Aset & Customer B2B", icon: Building2 },
    tags: { label: "Cetak Label QR Code", icon: QrCode },
    schedules: { label: "Penjadwalan Teknisi", icon: CalendarClock },
    service_flow: { label: "Tracking Lapangan (Real-time)", icon: ClipboardCheck },
    invoices: { label: "Faktur & Tagihan PDF", icon: FileText },
    reminders: { label: "Otomasi WhatsApp (3-6 Bulan)", icon: Bell },
    settings: { label: "Pengaturan Gateway", icon: Settings },
  } as const;
  const currentRole = user.role; // verified by the fail-closed gate above
  const navItems = NAV_TAB_ROLES.filter((i) => i.roles.includes(currentRole)).map((i) => ({ id: i.id, ...navMeta[i.id] }));
  const effectiveTab = resolveTab(currentRole, activeTab) ?? landingTab(currentRole) ?? "service_flow";

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Mobile Topbar */}
      <header className="md:hidden sky-cloud-backdrop border-b border-sky-300/60 p-4 flex items-center justify-between no-print sticky top-0 z-40 shadow-sm text-white">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-white/95 backdrop-blur-sm border border-white/70 flex items-center justify-center text-sky-600 shadow-sm">
            <Fan className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold tracking-tight text-white block text-sm">KoolSync Enterprise</span>
            <span className="text-[10px] text-sky-100 font-semibold">B2B Commercial AC Service</span>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu navigasi"}
          className="min-w-[44px] min-h-[44px] p-2.5 rounded-full bg-white text-slate-900 hover:bg-sky-50 flex items-center justify-center active:scale-95 transition-all shadow-sm"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi Menu Mobile"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 md:hidden transition-opacity"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`${
          mobileMenuOpen ? "fixed inset-y-0 left-0 z-50 shadow-2xl flex" : "hidden"
        } md:sticky md:top-0 md:h-screen md:flex md:shadow-none w-72 bg-white border-r border-sky-200/80 flex-col shrink-0 no-print`}
      >
        <div className="p-6 border-b border-sky-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shadow-sm">
              <Fan className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 leading-tight">
                KoolSync
              </h1>
              <p className="text-[11px] text-sky-600 font-bold tracking-wide uppercase">Commercial AC CRM</p>
            </div>
          </div>
          {/* Close button for mobile drawer */}
          <button
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
            className="md:hidden min-w-[44px] min-h-[44px] p-2 rounded-xl text-slate-500 hover:text-sky-700 hover:bg-sky-50 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Card */}
        <div className="p-4 mx-4 my-3 bg-sky-50/60 rounded-2xl border border-sky-200/70 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-white border border-sky-200/80 flex items-center justify-center text-sky-600 shadow-sm">
            <User className="w-4 h-4" />
          </div>
          <div className="overflow-hidden flex-1">
            <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] uppercase font-mono font-semibold text-slate-500 truncate">
                {user.role} • Terhubung
              </span>
            </div>
          </div>
        </div>

        {/* Menu Links */}
        <nav className="flex-1 px-4 py-2 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  const dest = resolveDestination(sessionFromUser(user), { kind: "tab_select", tab: item.id });
                  if (dest.kind === "view") setActiveTab(dest.tab);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all interactive-button ${
                  active
                    ? "bg-gradient-to-r from-sky-600 to-blue-600 text-white font-bold shadow-sm shadow-sky-600/20"
                    : "text-slate-600 hover:text-sky-900 hover:bg-sky-50/80"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-white stroke-[2.5]" : "text-slate-500"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Barcode Quick Scan Action */}
        <div className="p-4 mx-4 mb-3 bg-sky-50/80 border border-sky-200/80 rounded-2xl space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-sky-700 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>Digital Asset Passport</span>
          </div>
          <button
            onClick={() => {
              setShowScanModal(true);
              setMobileMenuOpen(false);
            }}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white interactive-button transition-all shadow-sm"
          >
            <QrCode className="w-4 h-4 text-sky-300" />
            <span>Pindai Barcode / QR AC</span>
          </button>
        </div>

        {/* Bottom Logout */}
        <div className="p-4 border-t border-sky-100">
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              setUser(null);
            }}
            className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Sistem</span>
          </button>
        </div>
      </aside>

      {/* Barcode & QR Code Live Scanner Modal (Code-split via React.lazy) */}
      {showScanModal && (
        <Suspense fallback={null}>
          <BarcodeScanModal
            isOpen={showScanModal}
            onClose={() => setShowScanModal(false)}
            onSelectTag={handleScannedTag}
            userRole={currentRole}
          />
        </Suspense>
      )}

      {/* Semantic Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-50 min-h-screen">
        {/* Desktop Sky-Blue Cloud Topbar (Revolut-inspired luminous header) */}
        <header className="hidden md:flex sky-cloud-backdrop border-b border-sky-300/60 px-6 lg:px-10 py-3 items-center justify-between sticky top-0 z-30 no-print text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-white tracking-tight">
              {navItems.find((n) => n.id === activeTab)?.label || "Detail Unit AC"}
            </span>
            <span className="text-white/50">•</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 backdrop-blur-sm border border-white/35 text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
              Sistem Aktif
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowScanModal(true)}
              className="interactive-button inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-xs font-bold text-slate-900 hover:bg-sky-50 shadow-sm"
            >
              <QrCode className="w-4 h-4 text-sky-600" />
              <span>Scan Tag AC</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-10 pb-20 md:pb-8">
        <div className="max-w-7xl mx-auto wrap">
          {effectiveTab === "dashboard" && <AnalyticsDashboardView />}
          {effectiveTab === "customers" && (
            <CustomerAssetsView
              onInspectUnit={(tag) => {
                const dest = resolveDestination(sessionFromUser(user), { kind: "inspect_unit", assetTag: tag });
                if (dest.kind === "view") { setInspectingTag(dest.assetTag ?? tag); setActiveTab(dest.tab); }
              }}
            />
          )}
          {effectiveTab === "tags" && <BarcodePrintView />}
          {effectiveTab === "schedules" && <ServiceScheduleView />}
          {effectiveTab === "service_flow" && <FieldTrackingView initialUnitTag={inspectingTag} />}
          {effectiveTab === "invoices" && <InvoiceManagementView />}
          {effectiveTab === "reminders" && <WhatsAppReminderView />}
          {effectiveTab === "settings" && <SystemSettingsView />}
          {effectiveTab === "unit_detail" && (
            <ACUnitDetailView
              assetTag={inspectingTag}
              onBack={() => { const back = unitDetailBackTab(currentRole); if (back) setActiveTab(back); }}
            />
          )}
        </div>
      </main>
      </div>

      {/* Persistent Role-Adaptive Bottom Navigation Bar for Mobile (Symmetrically Balanced Grid) */}
      <nav 
        aria-label="Navigasi Bawah Mobile" 
        className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-sky-200/80 z-40 px-2 py-1.5 grid grid-cols-5 items-center shadow-lg no-print"
      >
        {mobileBottomVariant(currentRole) === "technician" ? (
          <>
            <button
              onClick={() => setActiveTab("service_flow")}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors ${
                activeTab === "service_flow" ? "text-sky-600 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <ClipboardCheck className={`w-5 h-5 ${activeTab === "service_flow" ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] tracking-tight">Servis</span>
            </button>

            <button
              onClick={() => setActiveTab("schedules")}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors ${
                activeTab === "schedules" ? "text-sky-600 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <CalendarClock className={`w-5 h-5 ${activeTab === "schedules" ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] tracking-tight">Jadwal</span>
            </button>

            {/* Elevated Primary Scan Action (Strictly Centered in Col 3) */}
            <div className="flex justify-center items-center">
              <button
                onClick={() => setShowScanModal(true)}
                aria-label="Pindai Barcode atau QR AC"
                className="-mt-6 w-12 h-12 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white shadow-md shadow-sky-500/30 border-2 border-white flex items-center justify-center interactive-button active:scale-95 transition-transform"
              >
                <QrCode className="w-6 h-6 stroke-[2.2]" />
              </button>
            </div>

            <button
              onClick={() => {
                const dest = resolveDestination(sessionFromUser(user), { kind: "inspect_unit", assetTag: inspectingTag });
                if (dest.kind === "view") setActiveTab(dest.tab);
                setMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors ${
                activeTab === "unit_detail" ? "text-sky-600 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <FileText className={`w-5 h-5 ${activeTab === "unit_detail" ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] tracking-tight">Paspor</span>
            </button>

            <button
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl text-slate-500 hover:text-slate-900 transition-colors"
            >
              <User className="w-5 h-5" />
              <span className="text-[10px] tracking-tight">Profil</span>
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors ${
                activeTab === "dashboard" ? "text-sky-600 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <BarChart3 className={`w-5 h-5 ${activeTab === "dashboard" ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] tracking-tight">Metrik</span>
            </button>

            <button
              onClick={() => setActiveTab("schedules")}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors ${
                activeTab === "schedules" ? "text-sky-600 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <CalendarClock className={`w-5 h-5 ${activeTab === "schedules" ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] tracking-tight">Jadwal</span>
            </button>

            {/* Elevated Primary Scan Action (Strictly Centered in Col 3) */}
            <div className="flex justify-center items-center">
              <button
                onClick={() => setShowScanModal(true)}
                aria-label="Pindai Barcode atau QR AC"
                className="-mt-6 w-12 h-12 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white shadow-md shadow-sky-500/30 border-2 border-white flex items-center justify-center interactive-button active:scale-95 transition-transform"
              >
                <QrCode className="w-6 h-6 stroke-[2.2]" />
              </button>
            </div>

            <button
              onClick={() => setActiveTab("customers")}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors ${
                activeTab === "customers" ? "text-sky-600 font-bold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Building2 className={`w-5 h-5 ${activeTab === "customers" ? "stroke-[2.5]" : ""}`} />
              <span className="text-[10px] tracking-tight">Aset</span>
            </button>

            <button
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl text-slate-500 hover:text-slate-900 transition-colors"
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] tracking-tight">Menu</span>
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
