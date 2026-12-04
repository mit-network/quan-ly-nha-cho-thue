import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Droplets,
  Edit3,
  FileSignature,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Contract, DepositStatus, ResidenceStatus, Tenant } from '../types';
import {
  buildContractWordHtml,
  daysUntil,
  formatCurrency,
  formatDateVN,
  getTodayIso,
  renderContractText,
  uid,
} from '../utils/calculations';

export const ContractsView: React.FC = () => {
  const { data, saveContract, endContract, deleteContract, notify } = useApp();
  const [statusFilter, setStatusFilter] = useState<'active' | 'ended' | 'all'>('active');
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [printingContractId, setPrintingContractId] = useState<string | null>(null);

  const filteredContracts = useMemo(() => {
    return data.contracts
      .filter((c) => (statusFilter === 'all' ? true : c.status === statusFilter))
      .sort((a, b) => a.endDate.localeCompare(b.endDate));
  }, [data.contracts, statusFilter]);

  const printingContract = useMemo(
    () => data.contracts.find((c) => c.id === printingContractId) || null,
    [data.contracts, printingContractId]
  );

  const openNewContract = () => {
    const vacantRoom = data.rooms.find((r) => r.status === 'vacant') || data.rooms[0];
    const today = getTodayIso();
    const nextYear = (() => {
      const d = new Date();
      d.setFullYear(d.getFullYear() + 1);
      return d.toISOString().slice(0, 10);
    })();
    setEditingContract({
      id: uid('ct'),
      roomId: vacantRoom?.id || '',
      startDate: today,
      endDate: nextYear,
      monthlyRent: vacantRoom?.baseRent || 3500000,
      depositAmount: vacantRoom?.baseRent || 3500000,
      depositStatus: 'paid',
      paymentDay: 5,
      numOccupants: 1,
      status: 'active',
      customTerms: '',
      notes: '',
    });
  };

  const handleQuickRenew = (c: Contract, months: number) => {
    const base = c.endDate ? new Date(c.endDate + 'T00:00:00') : new Date();
    base.setMonth(base.getMonth() + months);
    const nextEnd = base.toISOString().slice(0, 10);
    saveContract({ ...c, endDate: nextEnd, status: 'active' });
    notify(`Đã gia hạn hợp đồng thêm ${months} tháng (đến ${formatDateVN(nextEnd)})`);
  };

  const handleEndContract = (c: Contract) => {
    const ok = window.confirm(
      'Xác nhận thanh lý hợp đồng và chuyển phòng sang trạng thái Trống?'
    );
    if (!ok) return;
    const refund = window.confirm(
      'Bạn đã hoàn trả tiền đặt cọc cho khách thuê chưa? (OK = Đã hoàn cọc)'
    );
    endContract(c.id, refund);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hợp đồng & Tiền cọc</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Điền đầy đủ thông tin Bên B (bên thuê), theo dõi cọc, đồng bộ cấu hình phòng & in hợp đồng A4
          </p>
        </div>
        <button
          onClick={openNewContract}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tạo hợp đồng mới
        </button>
      </div>

      {/* Filter tabs */}
      <div className="no-print flex gap-2">
        {(
          [
            ['active', 'Đang hiệu lực'],
            ['ended', 'Đã thanh lý'],
            ['all', 'Tất cả'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setStatusFilter(val)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              statusFilter === val
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Contracts list */}
      {filteredContracts.length === 0 ? (
        <div className="no-print bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          Chưa có hợp đồng nào trong mục này.
        </div>
      ) : (
        <div className="no-print space-y-3">
          {filteredContracts.map((contract) => {
            const room = data.rooms.find((r) => r.id === contract.roomId);
            const prop = data.properties.find((p) => p.id === room?.propertyId);
            const tenants = data.tenants.filter((t) => t.contractId === contract.id);
            const rep = tenants.find((t) => t.isRepresentative) || tenants[0];
            const remaining = contract.status === 'active' ? daysUntil(contract.endDate) : null;
            const isExpiring =
              remaining !== null && remaining <= data.settings.contractExpiryWarningDays;

            return (
              <div
                key={contract.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                      <FileSignature className="w-4 h-4 text-teal-600" />
                      Phòng {room?.roomCode || '—'}
                    </span>
                    <span className="text-xs text-slate-500">· {prop?.name || '—'}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        contract.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {contract.status === 'active' ? 'Đang hiệu lực' : 'Đã thanh lý'}
                    </span>
                    {isExpiring && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {remaining !== null && remaining < 0
                          ? `Quá hạn ${Math.abs(remaining)} ngày`
                          : `Còn ${remaining} ngày`}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                    <div>
                      <div className="text-slate-400">Bên B (Đại diện ký HĐ)</div>
                      <div className="font-semibold text-slate-800 mt-0.5">
                        {rep?.fullName || 'Chưa điền Bên B'} ({contract.numOccupants} ng)
                      </div>
                      {rep?.cccdNumber && (
                        <div className="text-[11px] text-slate-500">CCCD: {rep.cccdNumber}</div>
                      )}
                      {rep?.phone && (
                        <div className="text-[11px] text-slate-500">SĐT: {rep.phone}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-slate-400">Giá thuê / tháng</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {formatCurrency(contract.monthlyRent)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Đóng tiền ngày {contract.paymentDay}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Tiền đặt cọc</div>
                      <div className="font-bold text-teal-700 mt-0.5">
                        {formatCurrency(contract.depositAmount)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {contract.depositStatus === 'paid'
                          ? 'Đã nhận cọc'
                          : contract.depositStatus === 'refunded'
                          ? 'Đã hoàn cọc'
                          : 'Chưa đóng cọc'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Thời hạn hợp đồng</div>
                      <div className="font-semibold text-slate-800 mt-0.5">
                        {formatDateVN(contract.startDate)} → {formatDateVN(contract.endDate)}
                      </div>
                    </div>
                  </div>

                  {/* Synced Room Utility Config Badges */}
                  {room && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-medium">
                        <Zap className="w-3 h-3" />
                        {room.electricMode === 'tiered'
                          ? `Điện bậc thang EVN (+${data.settings.electricVatPercent}% VAT)`
                          : `Điện ${formatCurrency(room.electricPrice)}/kWh`}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-medium">
                        <Droplets className="w-3 h-3" />
                        {room.waterMode === 'meter'
                          ? `Nước ${formatCurrency(room.waterPrice)}/m³`
                          : room.waterMode === 'per_person'
                          ? `Nước ${formatCurrency(room.waterPrice)}/người`
                          : `Nước ${formatCurrency(room.waterPrice)}/phòng`}
                      </span>
                      {room.services.map((s) => (
                        <span
                          key={s.id}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                        >
                          {s.name}: {formatCurrency(s.amount)}/{s.unit === 'person' ? 'ng' : 'phòng'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <button
                    onClick={() => setPrintingContractId(contract.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold border border-teal-200 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    In hợp đồng mẫu
                  </button>
                  <button
                    onClick={() => setEditingContract(contract)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa HĐ & Bên B
                  </button>
                  {contract.status === 'active' && (
                    <>
                      <button
                        onClick={() => handleQuickRenew(contract, 12)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold border border-indigo-200 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Gia hạn +1 năm
                      </button>
                      <button
                        onClick={() => handleEndContract(contract)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Trả phòng
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit / Create Contract Modal (Includes Full Party B Form) */}
      {editingContract && (
        <ContractFormModal
          contract={editingContract}
          isExisting={data.contracts.some((c) => c.id === editingContract.id)}
          onClose={() => setEditingContract(null)}
          onSave={(c, rep) => {
            saveContract(c, rep);
            setEditingContract(null);
          }}
          onDelete={(id) => {
            if (window.confirm('Xóa hẳn hợp đồng này khỏi lịch sử?')) {
              deleteContract(id);
              setEditingContract(null);
            }
          }}
        />
      )}

      {/* Printable Contract Preview Modal */}
      {printingContract && (
        <ContractPrintModal
          contract={printingContract}
          onClose={() => setPrintingContractId(null)}
        />
      )}
    </div>
  );
};

// ---------------- Contract + Party B Form Modal ----------------

const ContractFormModal: React.FC<{
  contract: Contract;
  isExisting: boolean;
  onClose: () => void;
  onSave: (c: Contract, representative: Tenant | null) => void;
  onDelete: (id: string) => void;
}> = ({ contract, isExisting, onClose, onSave, onDelete }) => {
  const { data } = useApp();
  const [form, setForm] = useState<Contract>(contract);

  // Find existing representative tenant for this contract
  const existingRep = useMemo(() => {
    const linked = data.tenants.filter((t) => t.contractId === contract.id);
    return linked.find((t) => t.isRepresentative) || linked[0] || null;
  }, [data.tenants, contract.id]);

  const [partyB, setPartyB] = useState<Tenant>(() =>
    existingRep
      ? { ...existingRep }
      : {
          id: uid('tn'),
          contractId: contract.id,
          roomId: contract.roomId,
          fullName: '',
          phone: '',
          dob: '',
          gender: 'Nam',
          cccdNumber: '',
          cccdIssueDate: '',
          cccdIssuePlace: 'Cục CS QLHC về TTXH',
          permanentAddress: '',
          licensePlate: '',
          isRepresentative: true,
          cccdFrontUrl: '',
          cccdBackUrl: '',
          residenceStatus: 'unregistered',
          residenceStartDate: '',
          residenceExpiryDate: '',
          residenceNote: '',
        }
  );

  const selectedRoom = data.rooms.find((r) => r.id === form.roomId);

  const handleRoomChange = (roomId: string) => {
    const rm = data.rooms.find((r) => r.id === roomId);
    setForm((prev) => ({
      ...prev,
      roomId,
      monthlyRent: rm ? rm.baseRent : prev.monthlyRent,
      depositAmount: !isExisting && rm ? rm.baseRent : prev.depositAmount,
    }));
    setPartyB((prev) => ({ ...prev, roomId }));
  };

  const handlePickExistingTenant = (tenantId: string) => {
    if (!tenantId) return;
    const found = data.tenants.find((t) => t.id === tenantId);
    if (found) {
      setPartyB({
        ...found,
        contractId: form.id,
        roomId: form.roomId,
        isRepresentative: true,
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.roomId) return;
    const repToSave = partyB.fullName.trim()
      ? {
          ...partyB,
          contractId: form.id,
          roomId: form.roomId,
          isRepresentative: true,
        }
      : null;
    onSave(form, repToSave);
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <div>
            <h3 className="font-bold text-lg text-slate-900">
              {isExisting ? 'Chỉnh sửa Hợp đồng & Thông tin Bên B' : 'Tạo Hợp đồng thuê phòng mới'}
            </h3>
            <p className="text-xs text-slate-500">
              Đồng bộ tự động giữa Cấu hình phòng, Hợp đồng & Cọc và Hồ sơ khách thuê
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Section 1: Contract & Room */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
              1. Thông tin Phòng, Tiền thuê & Tiền cọc
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phòng *</label>
                <select
                  required
                  value={form.roomId}
                  onChange={(e) => handleRoomChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {data.rooms.map((r) => {
                    const p = data.properties.find((x) => x.id === r.propertyId);
                    return (
                      <option key={r.id} value={r.id}>
                        {r.roomCode} — {p?.name || ''} ({formatCurrency(r.baseRent)})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trạng thái hợp đồng
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as Contract['status'] })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="active">Đang hiệu lực</option>
                  <option value="ended">Đã thanh lý</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày bắt đầu
                </label>
                <input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày kết thúc
                </label>
                <input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Giá thuê hàng tháng (đ) — tự đồng bộ sang Phòng
                </label>
                <input
                  type="number"
                  value={form.monthlyRent}
                  onChange={(e) => setForm({ ...form, monthlyRent: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tiền đặt cọc (đ)
                </label>
                <input
                  type="number"
                  value={form.depositAmount}
                  onChange={(e) => setForm({ ...form, depositAmount: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trạng thái tiền cọc
                </label>
                <select
                  value={form.depositStatus}
                  onChange={(e) =>
                    setForm({ ...form, depositStatus: e.target.value as DepositStatus })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="paid">Đã nhận cọc</option>
                  <option value="unpaid">Chưa đóng cọc</option>
                  <option value="refunded">Đã hoàn trả cọc</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số người
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.numOccupants}
                    onChange={(e) =>
                      setForm({ ...form, numOccupants: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ngày thu
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={form.paymentDay}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentDay: Math.min(31, Math.max(1, Number(e.target.value) || 5)),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Live synced room utility config preview */}
            {selectedRoom && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1">
                <div className="font-bold text-slate-800">
                  Cấu hình điện / nước / dịch vụ đang áp dụng từ Phòng {selectedRoom.roomCode}:
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    • Điện:{' '}
                    <strong>
                      {selectedRoom.electricMode === 'tiered'
                        ? `Bậc thang EVN (+${data.settings.electricVatPercent}% VAT)`
                        : `${formatCurrency(selectedRoom.electricPrice)}/kWh`}
                    </strong>
                  </span>
                  <span>
                    • Nước:{' '}
                    <strong>
                      {selectedRoom.waterMode === 'meter'
                        ? `${formatCurrency(selectedRoom.waterPrice)}/m³`
                        : selectedRoom.waterMode === 'per_person'
                        ? `${formatCurrency(selectedRoom.waterPrice)}/người`
                        : `${formatCurrency(selectedRoom.waterPrice)}/phòng`}
                    </strong>
                  </span>
                </div>
                {selectedRoom.services.length > 0 && (
                  <div>
                    • Dịch vụ:{' '}
                    {selectedRoom.services
                      .map(
                        (s) =>
                          `${s.name} (${formatCurrency(s.amount)}/${
                            s.unit === 'person' ? 'ng' : 'phòng'
                          })`
                      )
                      .join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Party B (Tenant Representative) Form */}
          <div className="p-4 rounded-2xl bg-teal-50/40 border border-teal-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
                <UserCheck className="w-4 h-4" />
                2. Biểu mẫu Thông tin Bên B (Bên thuê đại diện ký HĐ)
              </div>
              {data.tenants.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => handlePickExistingTenant(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-teal-200 bg-white text-xs text-slate-700"
                >
                  <option value="">-- Chọn nhanh từ danh sách khách --</option>
                  {data.tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} {t.cccdNumber ? `(${t.cccdNumber})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên Bên B *
                </label>
                <input
                  required
                  value={partyB.fullName}
                  onChange={(e) => setPartyB({ ...partyB, fullName: e.target.value })}
                  placeholder="VD: Nguyễn Văn A"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Giới tính</label>
                <select
                  value={partyB.gender}
                  onChange={(e) =>
                    setPartyB({ ...partyB, gender: e.target.value as Tenant['gender'] })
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
                  value={partyB.dob}
                  onChange={(e) => setPartyB({ ...partyB, dob: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số điện thoại
                </label>
                <input
                  value={partyB.phone}
                  onChange={(e) => setPartyB({ ...partyB, phone: e.target.value })}
                  placeholder="09xx xxx xxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Biển số xe
                </label>
                <input
                  value={partyB.licensePlate}
                  onChange={(e) => setPartyB({ ...partyB, licensePlate: e.target.value })}
                  placeholder="VD: 59X1-123.45"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số CCCD Bên B
                </label>
                <input
                  value={partyB.cccdNumber}
                  onChange={(e) => setPartyB({ ...partyB, cccdNumber: e.target.value })}
                  placeholder="079xxxxxxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày cấp CCCD
                </label>
                <input
                  type="date"
                  value={partyB.cccdIssueDate}
                  onChange={(e) => setPartyB({ ...partyB, cccdIssueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nơi cấp CCCD
                </label>
                <input
                  value={partyB.cccdIssuePlace}
                  onChange={(e) => setPartyB({ ...partyB, cccdIssuePlace: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hộ khẩu thường trú (theo CCCD)
                </label>
                <input
                  value={partyB.permanentAddress}
                  onChange={(e) => setPartyB({ ...partyB, permanentAddress: e.target.value })}
                  placeholder="Xã/Phường, Huyện/Quận, Tỉnh/Thành phố..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trạng thái tạm trú
                </label>
                <select
                  value={partyB.residenceStatus}
                  onChange={(e) =>
                    setPartyB({
                      ...partyB,
                      residenceStatus: e.target.value as ResidenceStatus,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="unregistered">Chưa khai báo</option>
                  <option value="registered">Đã khai báo</option>
                  <option value="expiring">Sắp hết hạn</option>
                  <option value="expired">Đã hết hạn</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Custom Terms & Notes */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thỏa thuận bổ sung (tự điền vào Điều 5 khi in hợp đồng)
              </label>
              <textarea
                rows={3}
                value={form.customTerms}
                onChange={(e) => setForm({ ...form, customTerms: e.target.value })}
                placeholder="VD: Miễn phí gửi 1 xe máy, không nuôi thú cưng, bàn giao kèm 1 máy lạnh + 1 tủ lạnh..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ghi chú nội bộ
              </label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            {isExisting ? (
              <button
                type="button"
                onClick={() => onDelete(form.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Xóa hợp đồng
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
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
                Lưu hợp đồng & Bên B
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------- Printable A4 Contract Preview Modal ----------------

const ContractPrintModal: React.FC<{
  contract: Contract;
  onClose: () => void;
}> = ({ contract, onClose }) => {
  const { data, notify } = useApp();
  const room = data.rooms.find((r) => r.id === contract.roomId);
  const property = data.properties.find((p) => p.id === room?.propertyId);
  const tenants = data.tenants.filter((t) => t.contractId === contract.id);
  const representative = tenants.find((t) => t.isRepresentative) || tenants[0];

  const generatedText = useMemo(
    () =>
      renderContractText(data.settings.contractTemplate, {
        settings: data.settings,
        property,
        room,
        contract,
        representative,
        tenants,
      }),
    [data.settings, property, room, contract, representative, tenants]
  );

  const [editableText, setEditableText] = useState(generatedText);
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    setEditableText(generatedText);
  }, [generatedText]);

  const handleDownloadWord = () => {
    const html = buildContractWordHtml(
      editableText,
      data.settings.landlord.fullName,
      representative?.fullName || ''
    );
    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HopDong_${room?.roomCode || 'Phong'}_${getTodayIso()}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã tải file hợp đồng MS Word (.doc)!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex flex-col items-center justify-center p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      {/* Toolbar */}
      <div className="no-print w-full max-w-4xl bg-slate-900 text-white rounded-t-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <FileSignature className="w-4 h-4 text-teal-400" />
          Hợp đồng thuê phòng {room?.roomCode} — Sẵn sàng in A4 / Lưu PDF
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEditMode((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold cursor-pointer"
          >
            {isEditMode ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Xem bản in
              </>
            ) : (
              <>
                <Edit3 className="w-3.5 h-3.5" /> Chỉnh sửa chữ trực tiếp
              </>
            )}
          </button>
          <button
            onClick={handleDownloadWord}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Lưu file Word (.doc)
          </button>
          <button
            onClick={() => {
              setIsEditMode(false);
              setTimeout(() => window.print(), 100);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" /> In / Xuất PDF
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Document body */}
      <div className="print-area w-full max-w-4xl bg-white rounded-b-2xl shadow-2xl p-6 sm:p-10 max-h-[82vh] overflow-y-auto print:max-h-none print:overflow-visible">
        {isEditMode ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Bạn có thể sửa bất kỳ câu chữ hoặc số liệu nào bên dưới trước khi bấm In / Xuất PDF:
              </p>
              <button
                type="button"
                onClick={() => setEditableText(generatedText)}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Nạp lại từ dữ liệu gốc
              </button>
            </div>
            <textarea
              value={editableText}
              onChange={(e) => setEditableText(e.target.value)}
              rows={28}
              className="w-full p-4 rounded-xl border border-teal-300 font-mono text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        ) : (
          <div className="text-[14px] leading-7 text-slate-900 whitespace-pre-wrap font-serif">
            {editableText}

            {/* Formal Signature Block */}
            <div className="mt-10 grid grid-cols-2 gap-8 text-center">
              <div>
                <div className="font-bold uppercase">ĐẠI DIỆN BÊN CHO THUÊ (BÊN A)</div>
                <div className="text-xs italic text-slate-500">(Ký và ghi rõ họ tên)</div>
                <div className="h-24" />
                <div className="font-bold">{data.settings.landlord.fullName}</div>
              </div>
              <div>
                <div className="font-bold uppercase">ĐẠI DIỆN BÊN THUÊ (BÊN B)</div>
                <div className="text-xs italic text-slate-500">(Ký và ghi rõ họ tên)</div>
                <div className="h-24" />
                <div className="font-bold">{representative?.fullName || ''}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
