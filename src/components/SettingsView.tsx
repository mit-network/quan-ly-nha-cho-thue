import React, { useState } from 'react';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileText,
  Landmark,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { VIETNAM_BANKS } from '../data/banks';
import { DEFAULT_CONTRACT_TEMPLATE, DEFAULT_EVN_TIERS } from '../data/seedData';
import { APPS_SCRIPT_CODE } from '../services/storage';
import type { AppSettings, ElectricTier } from '../types';
import { buildVietQrUrl } from '../utils/calculations';
import { isEncryptedEnvelope } from '../utils/crypto';

export const SettingsView: React.FC = () => {
  const {
    data,
    syncConfig,
    isSyncing,
    hasEncryption,
    enableEncryption,
    disableEncryption,
    lockApp,
    exportBackupPayload,
    updateSettings,
    updateSyncConfig,
    testAndInitSheets,
    pushToSheets,
    pullFromSheets,
    importFullData,
    resetDemoData,
    notify,
  } = useApp();

  const [form, setForm] = useState<AppSettings>(data.settings);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');

  const previewQrUrl = buildVietQrUrl(
    form,
    3800000,
    form.bank.transferTemplate
      .replace(/\{PHONG\}/gi, 'P101')
      .replace(/\{THANG\}/gi, '12')
      .replace(/\{NAM\}/gi, '2026')
  );

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const handleTierChange = (idx: number, patch: Partial<ElectricTier>) => {
    setForm((prev) => ({
      ...prev,
      electricTiers: prev.electricTiers.map((t, i) => (i === idx ? { ...t, ...patch } : t)),
    }));
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      notify('Đã sao chép toàn bộ mã Google Apps Script (Code.gs)!');
    } catch {
      setShowScriptCode(true);
      notify('Hãy chọn và sao chép đoạn mã hiển thị bên dưới', 'info');
    }
  };

  const handleExportJson = async () => {
    const payload = await exportBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MIT_Backup_${hasEncryption ? 'Encrypted_' : ''}${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(
      hasEncryption
        ? 'Đã tải xuống file sao lưu JSON đã mã hóa AES-256-GCM!'
        : 'Đã tải xuống file sao lưu JSON!'
    );
  };

  const handleImportJson = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        let pwd: string | undefined;
        if (isEncryptedEnvelope(parsed) && !hasEncryption) {
          pwd = window.prompt('File sao lưu đang được mã hóa. Nhập mật khẩu giải mã:') || '';
        }
        const restored = await importFullData(parsed, pwd);
        setForm(restored.settings);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'File sao lưu không hợp lệ', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleSetPassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassphrase.trim().length < 6) {
      notify('Mật khẩu bảo mật cần ít nhất 6 ký tự', 'error');
      return;
    }
    if (newPassphrase !== confirmPassphrase) {
      notify('Mật khẩu xác nhận không khớp', 'error');
      return;
    }
    try {
      await enableEncryption(newPassphrase);
      setNewPassphrase('');
      setConfirmPassphrase('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể bật mã hóa', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cài đặt & Đồng bộ Google Sheets</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Cấu hình thông tin chủ nhà, VietQR, biểu giá điện bậc thang và kết nối lưu trữ Google Sheets / Drive
        </p>
      </div>

      {/* 0. Security & AES-256-GCM Encryption */}
      <section className="bg-white rounded-2xl border border-emerald-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-slate-900">
              Bảo mật & Mã hóa dữ liệu nhạy cảm (AES-256-GCM)
            </h2>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
              hasEncryption
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {hasEncryption ? 'Đang bật mã hóa' : 'Chưa bật mã hóa'}
          </span>
        </div>
        <div className="p-5 space-y-3 text-xs text-slate-600">
          <p>
            Khi bật, toàn bộ dữ liệu trên trình duyệt, file sao lưu JSON và các trường nhạy cảm đẩy lên Google Sheets
            (<strong>CCCD, SĐT, địa chỉ, số tài khoản, link ảnh CCCD, điều khoản & ghi chú hợp đồng</strong>) sẽ được mã hóa bằng{' '}
            <strong>AES-256-GCM</strong>. Người khác dù lấy được source code trên GitHub hay mở Google Sheet cũng không thể giải mã nếu không có mật khẩu của bạn.
          </p>
          <form onSubmit={handleSetPassphrase} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="password"
              value={newPassphrase}
              onChange={(e) => setNewPassphrase(e.target.value)}
              placeholder={hasEncryption ? 'Đổi mật khẩu mới (≥ 6 ký tự)' : 'Đặt mật khẩu mã hóa (≥ 6 ký tự)'}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="password"
              value={confirmPassphrase}
              onChange={(e) => setConfirmPassphrase(e.target.value)}
              placeholder="Nhập lại mật khẩu"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                {hasEncryption ? 'Cập nhật mật khẩu' : 'Bật mã hóa'}
              </button>
              {hasEncryption && (
                <>
                  <button
                    type="button"
                    onClick={lockApp}
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Khóa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Tắt mã hóa cục bộ? Dữ liệu trên máy sẽ lưu dạng thường.')) {
                        disableEncryption();
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                  >
                    Tắt
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* 1. Google Sheets & Drive Sync Card */}
      <section className="bg-white rounded-2xl border border-teal-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-teal-50/70 border-b border-teal-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-teal-700" />
            <h2 className="font-bold text-slate-900">Kết nối Google Sheets & Google Drive (Miễn phí)</h2>
          </div>
          {syncConfig.lastSyncedAt && (
            <span className="text-xs text-teal-800 font-medium">
              Lần đồng bộ cuối: {new Date(syncConfig.lastSyncedAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1.5">
            <div className="font-bold text-slate-900 text-sm">Hướng dẫn kết nối nhanh (3 bước):</div>
            <p>
              <strong>Bước 1:</strong> Tạo 1 file <strong>Google Sheets</strong> mới trên Google Drive của bạn → Chọn menu{' '}
              <em>Tiện ích mở rộng (Extensions) → Apps Script</em>.
            </p>
            <p>
              <strong>Bước 2:</strong> Bấm nút <strong>Copy mã Code.gs</strong> bên dưới, dán đè vào Apps Script, đổi{' '}
              <code>MY_SECRET_PIN</code> theo ý bạn → bấm Lưu → chọn <strong>Triển khai (Deploy) → Tùy chọn triển khai mới → Ứng dụng web (Web app)</strong>, đặt quyền truy cập là{' '}
              <strong>Bất kỳ ai (Anyone)</strong>.
            </p>
            <p>
              <strong>Bước 3:</strong> Dán đường dẫn Web App (<code>https://script.google.com/macros/s/.../exec</code>) và Mã PIN vào 2 ô bên dưới → bấm <strong>Kiểm tra & Khởi tạo 6 bảng</strong>.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy mã Code.gs
              </button>
              <button
                type="button"
                onClick={() => setShowScriptCode((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {showScriptCode ? 'Ẩn mã nguồn' : 'Xem mã Code.gs'}
              </button>
            </div>
            {showScriptCode && (
              <pre className="mt-2 p-3 rounded-xl bg-slate-900 text-emerald-300 text-[11px] overflow-x-auto max-h-64">
                {APPS_SCRIPT_CODE}
              </pre>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                URL Google Apps Script Web App
              </label>
              <input
                value={syncConfig.scriptUrl}
                onChange={(e) => updateSyncConfig({ scriptUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mã PIN bảo mật (khớp MY_SECRET_PIN)
              </label>
              <input
                type="password"
                value={syncConfig.pin}
                onChange={(e) => updateSyncConfig({ pin: e.target.value })}
                placeholder="123456"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={syncConfig.autoSync}
                onChange={(e) => updateSyncConfig({ autoSync: e.target.checked })}
              />
              Tự động lưu lên Google Sheets sau mỗi lần chỉnh sửa (trễ 2.5 giây)
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSyncing || !syncConfig.scriptUrl.trim()}
                onClick={testAndInitSheets}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                Kiểm tra & Khởi tạo bảng
              </button>
              <button
                type="button"
                disabled={isSyncing || !syncConfig.scriptUrl.trim()}
                onClick={pullFromSheets}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                Tải từ Sheets về máy
              </button>
              <button
                type="button"
                disabled={isSyncing || !syncConfig.scriptUrl.trim()}
                onClick={() => pushToSheets(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {isSyncing ? 'Đang đồng bộ...' : 'Lưu lên Sheets ngay'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Settings Form */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* 2. Bank & VietQR */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Landmark className="w-5 h-5 text-teal-600" />
            <h2 className="font-bold text-slate-900">Tài khoản Ngân hàng & VietQR tự động</h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ngân hàng</label>
                <select
                  value={form.bank.bankId}
                  onChange={(e) => {
                    const bank = VIETNAM_BANKS.find((b) => b.code === e.target.value);
                    setForm({
                      ...form,
                      bank: {
                        ...form.bank,
                        bankId: e.target.value,
                        bankName: bank?.shortName || e.target.value,
                      },
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {VIETNAM_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.shortName} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số tài khoản nhận tiền
                </label>
                <input
                  value={form.bank.accountNo}
                  onChange={(e) =>
                    setForm({ ...form, bank: { ...form.bank, accountNo: e.target.value } })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên chủ tài khoản (không dấu)
                </label>
                <input
                  value={form.bank.accountName}
                  onChange={(e) =>
                    setForm({ ...form, bank: { ...form.bank, accountName: e.target.value } })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mẫu nội dung CK ({'{PHONG}'}, {'{THANG}'}, {'{NAM}'})
                </label>
                <input
                  value={form.bank.transferTemplate}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      bank: { ...form.bank, transferTemplate: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            {/* Live VietQR preview */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col items-center text-center">
              <div className="text-xs font-bold text-slate-600 mb-2">Xem trước mã VietQR</div>
              {previewQrUrl ? (
                <img
                  src={previewQrUrl}
                  alt="Preview VietQR"
                  className="w-36 h-36 object-contain bg-white rounded-lg p-1 border border-slate-200"
                />
              ) : (
                <div className="w-36 h-36 bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-400">
                  Nhập STK để xem QR
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Landlord Info (for Contract Auto-fill) */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <UserCheck className="w-5 h-5 text-teal-600" />
            <h2 className="font-bold text-slate-900">
              Thông tin Chủ nhà (Bên A — tự điền vào Hợp đồng mẫu)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên</label>
              <input
                value={form.landlord.fullName}
                onChange={(e) =>
                  setForm({ ...form, landlord: { ...form.landlord, fullName: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày sinh</label>
              <input
                type="date"
                value={form.landlord.dob}
                onChange={(e) =>
                  setForm({ ...form, landlord: { ...form.landlord, dob: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
              <input
                value={form.landlord.phone}
                onChange={(e) =>
                  setForm({ ...form, landlord: { ...form.landlord, phone: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số CCCD</label>
              <input
                value={form.landlord.cccdNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    landlord: { ...form.landlord, cccdNumber: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày cấp CCCD</label>
              <input
                type="date"
                value={form.landlord.cccdIssueDate}
                onChange={(e) =>
                  setForm({
                    ...form,
                    landlord: { ...form.landlord, cccdIssueDate: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nơi cấp CCCD</label>
              <input
                value={form.landlord.cccdIssuePlace}
                onChange={(e) =>
                  setForm({
                    ...form,
                    landlord: { ...form.landlord, cccdIssuePlace: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ</label>
              <input
                value={form.landlord.address}
                onChange={(e) =>
                  setForm({ ...form, landlord: { ...form.landlord, address: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </section>

        {/* 4. EVN Tiered Electric Rates */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold text-slate-900">Biểu giá điện bậc thang nhà nước (EVN)</h2>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, electricTiers: DEFAULT_EVN_TIERS })}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Khôi phục bảng giá mặc định
            </button>
          </div>

          <div className="space-y-2">
            {form.electricTiers.map((tier, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  value={tier.label}
                  onChange={(e) => handleTierChange(idx, { label: e.target.value })}
                  className="col-span-6 px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm"
                />
                <input
                  type="number"
                  value={tier.limitKwh ?? ''}
                  placeholder="Không giới hạn"
                  onChange={(e) =>
                    handleTierChange(idx, {
                      limitKwh: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm text-right"
                  title="Định mức kWh của bậc này (để trống = không giới hạn)"
                />
                <input
                  type="number"
                  value={tier.price}
                  onChange={(e) =>
                    handleTierChange(idx, { price: Number(e.target.value) || 0 })
                  }
                  className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm text-right font-semibold"
                  title="Đơn giá (đ/kWh)"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thuế VAT điện bậc thang (%)
              </label>
              <input
                type="number"
                value={form.electricVatPercent}
                onChange={(e) =>
                  setForm({ ...form, electricVatPercent: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nhắc hết hạn HĐ trước (ngày)
              </label>
              <input
                type="number"
                value={form.contractExpiryWarningDays}
                onChange={(e) =>
                  setForm({ ...form, contractExpiryWarningDays: Number(e.target.value) || 30 })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nhắc hết hạn tạm trú trước (ngày)
              </label>
              <input
                type="number"
                value={form.residenceExpiryWarningDays}
                onChange={(e) =>
                  setForm({ ...form, residenceExpiryWarningDays: Number(e.target.value) || 15 })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </section>

        {/* 5. Editable Contract Template */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-600" />
              <h2 className="font-bold text-slate-900">Mẫu Hợp đồng thuê phòng mặc định</h2>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, contractTemplate: DEFAULT_CONTRACT_TEMPLATE })}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Khôi phục mẫu chuẩn
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Hỗ trợ biến tự động: <code>{'{{TEN_CHU_NHA}}'}</code>, <code>{'{{TEN_KHACH}}'}</code>,{' '}
            <code>{'{{CCCD_KHACH}}'}</code>, <code>{'{{MA_PHONG}}'}</code>, <code>{'{{GIA_THUE}}'}</code>,{' '}
            <code>{'{{TIEN_COC}}'}</code>, <code>{'{{NGAY_BAT_DAU}}'}</code>, <code>{'{{NGAY_KET_THUC}}'}</code>...
          </p>
          <textarea
            rows={10}
            value={form.contractTemplate}
            onChange={(e) => setForm({ ...form, contractTemplate: e.target.value })}
            className="w-full p-3.5 rounded-xl border border-slate-300 font-mono text-xs leading-relaxed"
          />
        </section>

        {/* Save Settings Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Lưu toàn bộ cài đặt
          </button>
        </div>
      </form>

      {/* 6. Manual JSON Backup / Restore / Reset */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Sao lưu & Khôi phục dữ liệu cục bộ</h3>
          <p className="text-xs text-slate-500">
            Xuất toàn bộ dữ liệu ra file JSON để lưu trữ dự phòng hoặc chuyển sang máy khác
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất file JSON
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Nhập file JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => handleImportJson(e.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Khôi phục toàn bộ dữ liệu về bộ dữ liệu mẫu ban đầu?')) {
                resetDemoData();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nạp lại dữ liệu mẫu
          </button>
        </div>
      </section>
    </div>
  );
};
