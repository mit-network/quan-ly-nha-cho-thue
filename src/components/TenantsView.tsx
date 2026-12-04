import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ResidenceStatus, Tenant } from '../types';
import {
  buildCccdFileName,
  compressImageToDataUrl,
  daysUntil,
  formatDateVN,
  getEffectiveResidenceStatus,
  uid,
} from '../utils/calculations';

const STATUS_BADGES: Record<ResidenceStatus, { label: string; cls: string }> = {
  registered: {
    label: 'Đã khai báo',
    cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  unregistered: {
    label: 'Chưa khai báo',
    cls: 'bg-rose-100 text-rose-700 border border-rose-200',
  },
  expiring: {
    label: 'Sắp hết hạn',
    cls: 'bg-amber-100 text-amber-800 border border-amber-200',
  },
  expired: {
    label: 'Đã hết hạn',
    cls: 'bg-rose-200 text-rose-900 border border-rose-300',
  },
};

export const TenantsView: React.FC = () => {
  const { data, saveTenant, deleteTenant, notify } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ResidenceStatus>('all');
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [previewImages, setPreviewImages] = useState<{
    name: string;
    front: string;
    back: string;
  } | null>(null);

  const enrichedTenants = useMemo(() => {
    return data.tenants
      .map((t) => {
        const room = data.rooms.find((r) => r.id === t.roomId);
        const prop = data.properties.find((p) => p.id === room?.propertyId);
        const effectiveStatus = getEffectiveResidenceStatus(
          t,
          data.settings.residenceExpiryWarningDays
        );
        const daysLeft = daysUntil(t.residenceExpiryDate);
        return { tenant: t, room, prop, effectiveStatus, daysLeft };
      })
      .filter((item) => {
        if (statusFilter !== 'all' && item.effectiveStatus !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hit =
            item.tenant.fullName.toLowerCase().includes(q) ||
            item.tenant.cccdNumber.toLowerCase().includes(q) ||
            item.tenant.phone.toLowerCase().includes(q) ||
            (item.room?.roomCode.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      });
  }, [data, search, statusFilter]);

  const counts = useMemo(() => {
    const res = { all: data.tenants.length, unregistered: 0, expiring: 0, expired: 0, registered: 0 };
    data.tenants.forEach((t) => {
      const st = getEffectiveResidenceStatus(t, data.settings.residenceExpiryWarningDays);
      res[st] += 1;
    });
    return res;
  }, [data]);

  const openNewTenant = () => {
    const firstActiveContract = data.contracts.find((c) => c.status === 'active');
    setEditingTenant({
      id: uid('tn'),
      contractId: firstActiveContract?.id || '',
      roomId: firstActiveContract?.roomId || data.rooms[0]?.id || '',
      fullName: '',
      phone: '',
      dob: '',
      gender: 'Nam',
      cccdNumber: '',
      cccdIssueDate: '',
      cccdIssuePlace: 'Cục CS QLHC về TTXH',
      permanentAddress: '',
      licensePlate: '',
      isRepresentative: false,
      cccdFrontUrl: '',
      cccdBackUrl: '',
      residenceStatus: 'unregistered',
      residenceStartDate: '',
      residenceExpiryDate: '',
      residenceNote: '',
    });
  };

  const handleExportCsv = () => {
    const headers = [
      'Phòng',
      'Khu nhà',
      'Họ và tên',
      'Giới tính',
      'Ngày sinh',
      'Số CCCD',
      'Ngày cấp',
      'Nơi cấp',
      'Số điện thoại',
      'Thường trú',
      'Biển số xe',
      'Trạng thái tạm trú',
      'Ngày bắt đầu tạm trú',
      'Ngày hết hạn tạm trú',
      'Ghi chú',
    ];
    const escapeCsv = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = enrichedTenants.map(({ tenant: t, room, prop, effectiveStatus }) =>
      [
        room?.roomCode || '',
        prop?.name || '',
        t.fullName,
        t.gender,
        formatDateVN(t.dob),
        `'${t.cccdNumber}`, // prefix apostrophe so Excel keeps leading zero
        formatDateVN(t.cccdIssueDate),
        t.cccdIssuePlace,
        `'${t.phone}`,
        t.permanentAddress,
        t.licensePlate,
        STATUS_BADGES[effectiveStatus].label,
        formatDateVN(t.residenceStartDate),
        formatDateVN(t.residenceExpiryDate),
        t.residenceNote,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DanhSach_TamTru_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã xuất danh sách khách thuê & tạm trú ra file Excel/CSV!');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hồ sơ Khách thuê & Tạm trú</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Lưu ảnh CCCD 2 mặt, theo dõi hạn tạm trú và xuất danh sách khai báo VNeID / Công an phường
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Xuất Excel/CSV
          </button>
          <button
            onClick={openNewTenant}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm khách thuê
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo họ tên, số CCCD, số điện thoại hoặc mã phòng..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              ['all', `Tất cả (${counts.all})`],
              ['unregistered', `Chưa khai báo (${counts.unregistered})`],
              ['expiring', `Sắp hết hạn (${counts.expiring})`],
              ['expired', `Đã hết hạn (${counts.expired})`],
              ['registered', `Đã khai báo (${counts.registered})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                statusFilter === val
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tenants Grid */}
      {enrichedTenants.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500 text-sm">
          Không tìm thấy hồ sơ khách thuê nào phù hợp.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {enrichedTenants.map(({ tenant: t, room, prop, effectiveStatus, daysLeft }) => {
            const badge = STATUS_BADGES[effectiveStatus];
            const hasCccdImages = Boolean(t.cccdFrontUrl || t.cccdBackUrl);

            return (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-base text-slate-900">{t.fullName}</h3>
                        {t.isRepresentative && (
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-bold">
                            Đại diện HĐ
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Phòng <strong>{room?.roomCode || '—'}</strong> · {prop?.name || ''}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 text-xs">
                    <div>
                      <span className="text-slate-400 block">Số CCCD</span>
                      <span className="font-mono font-bold text-slate-800">
                        {t.cccdNumber || 'Chưa có'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Số điện thoại</span>
                      <span className="font-semibold text-slate-800">{t.phone || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Ngày sinh / Giới tính</span>
                      <span className="text-slate-700">
                        {formatDateVN(t.dob)} · {t.gender}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Hạn tạm trú</span>
                      <span
                        className={`font-semibold ${
                          effectiveStatus === 'expired' || effectiveStatus === 'unregistered'
                            ? 'text-rose-700'
                            : effectiveStatus === 'expiring'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {t.residenceExpiryDate
                          ? `${formatDateVN(t.residenceExpiryDate)}${
                              daysLeft !== null && daysLeft <= 30
                                ? ` (${daysLeft < 0 ? 'quá hạn' : `còn ${daysLeft} ngày`})`
                                : ''
                            }`
                          : 'Chưa khai báo'}
                      </span>
                    </div>
                    {t.permanentAddress && (
                      <div className="col-span-2">
                        <span className="text-slate-400 block">Hộ khẩu thường trú</span>
                        <span className="text-slate-700">{t.permanentAddress}</span>
                      </div>
                    )}
                    {t.licensePlate && (
                      <div className="col-span-2">
                        <span className="text-slate-400">Biển số xe: </span>
                        <span className="font-semibold text-slate-800">{t.licensePlate}</span>
                      </div>
                    )}
                  </div>

                  {t.residenceNote && (
                    <div className="text-xs text-slate-500 flex items-start gap-1.5">
                      {effectiveStatus !== 'registered' ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      )}
                      <span>{t.residenceNote}</span>
                    </div>
                  )}
                </div>

                {/* Footer actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {hasCccdImages ? (
                      <button
                        onClick={() =>
                          setPreviewImages({
                            name: t.fullName,
                            front: t.cccdFrontUrl,
                            back: t.cccdBackUrl,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Xem ảnh CCCD ({(t.cccdFrontUrl ? 1 : 0) + (t.cccdBackUrl ? 1 : 0)}/2)
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 italic">Chưa tải ảnh CCCD</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setEditingTenant(t)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Cập nhật
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Xóa hồ sơ khách "${t.fullName}"?`)) {
                          deleteTenant(t.id);
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tenant Form Modal */}
      {editingTenant && (
        <TenantFormModal
          tenant={editingTenant}
          onClose={() => setEditingTenant(null)}
          onSave={(t) => {
            saveTenant(t);
            setEditingTenant(null);
          }}
        />
      )}

      {/* CCCD Image Lightbox */}
      {previewImages && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Ảnh CCCD — {previewImages.name}</h3>
              <button
                onClick={() => setPreviewImages(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-600">Mặt trước CCCD</div>
                {previewImages.front ? (
                  <img
                    src={previewImages.front}
                    alt="CCCD Mặt trước"
                    className="w-full rounded-xl border border-slate-200 object-contain max-h-72 bg-slate-50"
                  />
                ) : (
                  <div className="h-44 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    Chưa có ảnh mặt trước
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-600">Mặt sau CCCD</div>
                {previewImages.back ? (
                  <img
                    src={previewImages.back}
                    alt="CCCD Mặt sau"
                    className="w-full rounded-xl border border-slate-200 object-contain max-h-72 bg-slate-50"
                  />
                ) : (
                  <div className="h-44 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    Chưa có ảnh mặt sau
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------- Tenant Form Modal (with 2-sided CCCD upload) ----------------

const TenantFormModal: React.FC<{
  tenant: Tenant;
  onClose: () => void;
  onSave: (t: Tenant) => void;
}> = ({ tenant, onClose, onSave }) => {
  const { data, uploadTenantImage, notify } = useApp();
  const [form, setForm] = useState<Tenant>(tenant);
  const [uploadingSide, setUploadingSide] = useState<'front' | 'back' | null>(null);

  const handleImagePick = async (side: 'front' | 'back', file?: File) => {
    if (!file) return;
    setUploadingSide(side);
    try {
      const compressed = await compressImageToDataUrl(file);
      const safeName = buildCccdFileName(
        form.fullName || form.cccdNumber || form.id,
        side,
        data.tenants,
        form.id
      );
      const finalUrl = await uploadTenantImage(safeName, compressed);
      setForm((prev) => ({
        ...prev,
        [side === 'front' ? 'cccdFrontUrl' : 'cccdBackUrl']: finalUrl,
      }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xử lý ảnh CCCD', 'error');
    } finally {
      setUploadingSide(null);
    }
  };

  const handleContractSelect = (contractId: string) => {
    const ct = data.contracts.find((c) => c.id === contractId);
    setForm((prev) => ({
      ...prev,
      contractId,
      roomId: ct ? ct.roomId : prev.roomId,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <h3 className="font-bold text-lg text-slate-900">Hồ sơ khách thuê & Tạm trú</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.fullName.trim()) return;
            onSave(form);
          }}
          className="p-5 space-y-4"
        >
          {/* Room & Contract link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gắn với Hợp đồng / Phòng
              </label>
              <select
                value={form.contractId}
                onChange={(e) => handleContractSelect(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">-- Chọn hợp đồng --</option>
                {data.contracts.map((c) => {
                  const rm = data.rooms.find((r) => r.id === c.roomId);
                  return (
                    <option key={c.id} value={c.id}>
                      Phòng {rm?.roomCode || '—'} ({c.status === 'active' ? 'Đang thuê' : 'Đã kết thúc'})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phòng</label>
              <select
                value={form.roomId}
                onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {data.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomCode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Personal Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Giới tính</label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Tenant['gender'] })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày sinh</label>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Biển số xe</label>
              <input
                value={form.licensePlate}
                onChange={(e) => setForm({ ...form, licensePlate: e.target.value })}
                placeholder="VD: 59X1-123.45"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số CCCD</label>
              <input
                value={form.cccdNumber}
                onChange={(e) => setForm({ ...form, cccdNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày cấp CCCD</label>
              <input
                type="date"
                value={form.cccdIssueDate}
                onChange={(e) => setForm({ ...form, cccdIssueDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nơi cấp CCCD</label>
              <input
                value={form.cccdIssuePlace}
                onChange={(e) => setForm({ ...form, cccdIssuePlace: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Địa chỉ thường trú (theo CCCD)
              </label>
              <input
                value={form.permanentAddress}
                onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isRepresentative}
              onChange={(e) => setForm({ ...form, isRepresentative: e.target.checked })}
            />
            Là người đại diện đứng tên ký Hợp đồng
          </label>

          {/* CCCD 2-sided photos */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              Ảnh CCCD 2 mặt (tự động nén & đẩy lên Google Drive nếu đã kết nối Sheets)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['front', 'back'] as const).map((side) => {
                const url = side === 'front' ? form.cccdFrontUrl : form.cccdBackUrl;
                return (
                  <div key={side} className="space-y-2">
                    <div className="text-xs font-semibold text-slate-600">
                      {side === 'front' ? 'Mặt trước CCCD' : 'Mặt sau CCCD'}
                    </div>
                    {url ? (
                      <div className="relative">
                        <img
                          src={url}
                          alt={side}
                          className="w-full h-36 object-cover rounded-xl border border-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              [side === 'front' ? 'cccdFrontUrl' : 'cccdBackUrl']: '',
                            })
                          }
                          className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="h-28 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-white flex flex-col items-center justify-center gap-1 text-xs text-slate-500 cursor-pointer">
                        <Camera className="w-5 h-5 text-teal-600" />
                        <span>
                          {uploadingSide === side
                            ? 'Đang nén & tải ảnh...'
                            : 'Chọn ảnh / Chụp camera'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handleImagePick(side, e.target.files?.[0])}
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Temporary Residence Tracking */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 space-y-3">
            <div className="text-xs font-bold text-amber-900 uppercase">
              Quản lý Hồ sơ Tạm trú / Tạm vắng
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trạng thái tạm trú
                </label>
                <select
                  value={form.residenceStatus}
                  onChange={(e) =>
                    setForm({ ...form, residenceStatus: e.target.value as ResidenceStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
                >
                  <option value="unregistered">Chưa khai báo</option>
                  <option value="registered">Đã khai báo</option>
                  <option value="expiring">Sắp hết hạn</option>
                  <option value="expired">Đã hết hạn</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày đăng ký tạm trú
                </label>
                <input
                  type="date"
                  value={form.residenceStartDate}
                  onChange={(e) => setForm({ ...form, residenceStartDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày hết hạn tạm trú
                </label>
                <input
                  type="date"
                  value={form.residenceExpiryDate}
                  onChange={(e) => setForm({ ...form, residenceExpiryDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú tạm trú / Mã hồ sơ VNeID
                </label>
                <input
                  value={form.residenceNote}
                  onChange={(e) => setForm({ ...form, residenceNote: e.target.value })}
                  placeholder="VD: Đã nộp hồ sơ VNeID mã HS12345..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              Lưu hồ sơ khách
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
