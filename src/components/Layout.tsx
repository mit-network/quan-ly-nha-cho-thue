import React from 'react';
import {
  Building2,
  Cloud,
  CloudOff,
  FileSignature,
  LayoutDashboard,
  Lock,
  Receipt,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TabKey } from '../types';

const NAV_ITEMS: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  {
    key: 'dashboard',
    label: 'Tổng quan',
    shortLabel: 'Tổng quan',
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    key: 'rooms',
    label: 'Khu nhà & Phòng',
    shortLabel: 'Phòng',
    icon: <Building2 className="w-5 h-5" />,
  },
  {
    key: 'billing',
    label: 'Điện nước & Hóa đơn',
    shortLabel: 'Hóa đơn',
    icon: <Receipt className="w-5 h-5" />,
  },
  {
    key: 'contracts',
    label: 'Hợp đồng & Cọc',
    shortLabel: 'Hợp đồng',
    icon: <FileSignature className="w-5 h-5" />,
  },
  {
    key: 'tenants',
    label: 'Khách & Tạm trú',
    shortLabel: 'Tạm trú',
    icon: <Users className="w-5 h-5" />,
  },
  {
    key: 'settings',
    label: 'Cài đặt & Sheets',
    shortLabel: 'Cài đặt',
    icon: <Settings className="w-5 h-5" />,
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    syncConfig,
    isSyncing,
    pushToSheets,
    hasEncryption,
    lockApp,
    toasts,
    dismissToast,
  } = useApp();

  const isCloudConnected = Boolean(syncConfig.scriptUrl.trim());

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="px-5 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center font-extrabold text-sm tracking-tight shadow-sm">
            MIT
          </div>
          <div>
            <div className="font-bold text-slate-900 leading-tight">MIT</div>
            <div className="text-xs text-slate-500">Quản lý nhà cho thuê</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className={active ? 'text-teal-600' : 'text-slate-400'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                {isCloudConnected ? (
                  <>
                    <Cloud className="w-4 h-4 text-teal-600" />
                    Google Sheets
                  </>
                ) : (
                  <>
                    <CloudOff className="w-4 h-4 text-slate-400" />
                    Chế độ Trình duyệt
                  </>
                )}
              </span>
              {isCloudConnected && (
                <button
                  onClick={() => pushToSheets(false)}
                  disabled={isSyncing}
                  title="Lưu lên Google Sheets ngay"
                  className="text-teal-700 hover:text-teal-800 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  Lưu
                </button>
              )}
            </div>
            <p className="text-slate-500 leading-relaxed">
              {isCloudConnected
                ? syncConfig.lastSyncedAt
                  ? `Đồng bộ lúc ${new Date(syncConfig.lastSyncedAt).toLocaleTimeString('vi-VN')}`
                  : 'Đã cấu hình — bấm Lưu để đẩy dữ liệu.'
                : 'Dữ liệu đang lưu tại máy. Vào Cài đặt để nối Google Sheets.'}
            </p>
            {hasEncryption && (
              <button
                onClick={lockApp}
                className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" /> Khóa màn hình
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Mobile Header */}
        <header className="no-print lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-extrabold text-xs tracking-tight">
              MIT
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900 leading-none">MIT</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {NAV_ITEMS.find((i) => i.key === activeTab)?.label}
              </div>
            </div>
          </div>

          {isCloudConnected ? (
            <button
              onClick={() => pushToSheets(false)}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-xs font-semibold border border-teal-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Đồng bộ
            </button>
          ) : (
            <button
              onClick={() => setActiveTab('settings')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
            >
              <CloudOff className="w-3.5 h-3.5" />
              Local
            </button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30 px-1 py-1.5 grid grid-cols-6 gap-0.5 shadow-lg">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium transition-colors ${
                active ? 'text-teal-700 bg-teal-50/80 font-semibold' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span className="mt-0.5 truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Toasts */}
      <div className="no-print fixed top-4 right-4 z-50 space-y-2 max-w-sm w-[calc(100%-2rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
              t.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : t.type === 'info'
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="flex-1">{t.text}</span>
            <button
              onClick={() => dismissToast(t.id)}
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
