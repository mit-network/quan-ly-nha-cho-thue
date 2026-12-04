import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  FileSignature,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Contract, DepositStatus } from '../types';
import {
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
  const [printingContract, setPrintingContract] = useState<Contract | null>(null);

  const filteredContracts = useMemo(() => {
    return data.contracts
      .filter((c) => (statusFilter === 'all' ? true : c.status === statusFilter))
      .sort((a, b) => a.endDate.localeCompare(b.endDate));
  }, [data.contracts, statusFilter]);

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
    const refund = window.confirm('Bạn đã hoàn trả tiền đặt cọc cho khách thuê chưa? (OK = Đã hoàn cọc)');
    endContract(c.id, refund);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hợp đồng & Tiền cọc</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Theo dõi tiền cọc, ngày hết hạn và in hợp đồng mẫu tự điền thông tin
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
                <div className="space-y-2 flex-1">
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
                      <div className="text-slate-400">Đại diện ký HĐ</div>
                      <div className="font-semibold text-slate-800 mt-0.5">
                        {rep?.fullName || 'Chưa gắn khách'} ({contract.numOccupants} ng)
                      </div>
                      {rep?.cccdNumber && (
                        <div className="text-[11px] text-slate-500">CCCD: {rep.cccdNumber}</div>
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
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <button
                    onClick={() => setPrintingContract(contract)}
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
                    Sửa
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

      {/* Edit / Create Contract Modal */}
      {editingContract && (
        <ContractFormModal
          contract={editingContract}
          isExisting={data.contracts.some((c) => c.id === editingContract.id)}
          onClose={() => setEditingContract(null)}
          onSave={(c) => {
            saveContract(c);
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
          onClose={() => setPrintingContract(null)}
        />
      )}
    </div>
  );
};

// ---------------- Contract Form Modal ----------------

const ContractFormModal: React.FC<{
  contract: Contract;
  isExisting: boolean;
  onClose: () => void;
  onSave: (c: Contract) => void;
  onDelete: (id: string) => void;
}> = ({ contract, isExisting, onClose, onSave, onDelete }) => {
  const { data } = useApp();
  const [form, setForm] = useState<Contract>(contract);

  const handleRoomChange = (roomId: string) => {
    const rm = data.rooms.find((r) => r.id === roomId);
    setForm((prev) => ({
      ...prev,
      roomId,
      monthlyRent: rm ? rm.baseRent : prev.monthlyRent,
      depositAmount: !isExisting && rm ? rm.baseRent : prev.depositAmount,
    }));
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-lg text-slate-900">
            {isExisting ? 'Chỉnh sửa hợp đồng' : 'Tạo hợp đồng thuê phòng'}
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.roomId) return;
            onSave(form);
          }}
          className="p-5 space-y-4"
        >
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
                      {r.roomCode} — {p?.name || ''}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày bắt đầu</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày kết thúc</label>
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
                Giá thuê hàng tháng (đ)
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số người</label>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày thu</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú nội bộ</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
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
                Lưu hợp đồng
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
  const { data } = useApp();
  const room = data.rooms.find((r) => r.id === contract.roomId);
  const property = data.properties.find((p) => p.id === room?.propertyId);
  const tenants = data.tenants.filter((t) => t.contractId === contract.id);
  const representative = tenants.find((t) => t.isRepresentative) || tenants[0];

  const [editableText, setEditableText] = useState(() =>
    renderContractText(data.settings.contractTemplate, {
      settings: data.settings,
      property,
      room,
      contract,
      representative,
      tenants,
    })
  );
  const [isEditMode, setIsEditMode] = useState(false);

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
            <p className="text-xs text-slate-500">
              Bạn có thể sửa bất kỳ câu chữ hoặc số liệu nào bên dưới trước khi bấm In / Xuất PDF:
            </p>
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
