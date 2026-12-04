import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ElectricMode, Invoice, InvoiceServiceItem, Room, WaterMode } from '../types';
import {
  buildInvoiceTextSummary,
  buildVietQrUrl,
  calculateElectricCost,
  calculateInvoiceGrandTotal,
  calculateWaterCost,
  fetchVietQrDataUrl,
  formatCurrency,
  formatNumber,
  formatTransferContent,
  getCurrentMonthStr,
  getTodayIso,
  uid,
} from '../utils/calculations';

export const BillingView: React.FC = () => {
  const { data, saveInvoice, deleteInvoice, notify } = useApp();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr());
  const [selectedPropertyId, setSelectedPropertyId] = useState('all');

  // Inline quick reading inputs keyed by roomId
  const [quickMeters, setQuickMeters] = useState<
    Record<string, { elecOld: number; elecNew: string; waterOld: number; waterNew: string }>
  >({});

  // Modals
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<Invoice | null>(null);

  const occupiedRooms = useMemo(() => {
    return data.rooms.filter((r) => {
      if (r.status !== 'occupied') return false;
      if (selectedPropertyId !== 'all' && r.propertyId !== selectedPropertyId) return false;
      return true;
    });
  }, [data.rooms, selectedPropertyId]);

  const monthInvoices = useMemo(() => {
    const roomIds = new Set(
      data.rooms
        .filter((r) => selectedPropertyId === 'all' || r.propertyId === selectedPropertyId)
        .map((r) => r.id)
    );
    return data.invoices.filter((i) => i.month === selectedMonth && roomIds.has(i.roomId));
  }, [data.invoices, data.rooms, selectedMonth, selectedPropertyId]);

  const unbilledRooms = useMemo(() => {
    const billedIds = new Set(monthInvoices.map((i) => i.roomId));
    return occupiedRooms.filter((r) => !billedIds.has(r.id));
  }, [occupiedRooms, monthInvoices]);

  const totals = useMemo(() => {
    const total = monthInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const collected = monthInvoices.reduce(
      (s, i) => s + (i.paymentStatus === 'paid' ? i.totalAmount : i.paidAmount),
      0
    );
    return { total, collected, remaining: Math.max(0, total - collected) };
  }, [monthInvoices]);

  const buildDraftInvoiceForRoom = (
    room: Room,
    overrideElecOld?: number,
    overrideElecNew?: number,
    overrideWaterOld?: number,
    overrideWaterNew?: number
  ): Invoice => {
    const contract = data.contracts.find((c) => c.roomId === room.id && c.status === 'active');
    const occupants = contract?.numOccupants || 1;
    const roomRent = contract?.monthlyRent ?? room.baseRent;

    const elecOld = overrideElecOld ?? room.lastElectricIndex;
    const elecNew = overrideElecNew ?? room.lastElectricIndex;
    const elecCalc = calculateElectricCost({
      mode: room.electricMode,
      oldIndex: elecOld,
      newIndex: elecNew,
      fixedPrice: room.electricPrice,
      tiers: data.settings.electricTiers,
      vatPercent: data.settings.electricVatPercent,
    });

    const waterOld = overrideWaterOld ?? room.lastWaterIndex;
    const waterNew = overrideWaterNew ?? room.lastWaterIndex;
    const waterCalc = calculateWaterCost({
      mode: room.waterMode,
      oldIndex: waterOld,
      newIndex: waterNew,
      unitPrice: room.waterPrice,
      occupants,
    });

    const services: InvoiceServiceItem[] = room.services.map((s) => ({
      id: uid('isv'),
      name: s.unit === 'person' ? `${s.name} (${occupants} ng)` : s.name,
      amount: s.unit === 'person' ? s.amount * occupants : s.amount,
    }));

    const totalAmount = calculateInvoiceGrandTotal({
      roomRent,
      electricTotal: elecCalc.total,
      waterTotal: waterCalc.total,
      services,
      extraAdjustment: 0,
    });

    return {
      id: uid('inv'),
      month: selectedMonth,
      roomId: room.id,
      contractId: contract?.id || '',
      roomRent,
      electricMode: room.electricMode,
      electricOld: elecOld,
      electricNew: elecNew,
      electricUnitPrice: room.electricPrice,
      electricBreakdown: elecCalc.breakdown,
      electricTotal: elecCalc.total,
      electricManualOverride: false,
      waterMode: room.waterMode,
      waterOld,
      waterNew,
      waterUnitPrice: room.waterPrice,
      waterQuantity: waterCalc.quantity,
      waterTotal: waterCalc.total,
      waterManualOverride: false,
      services,
      extraAdjustment: 0,
      extraAdjustmentNote: '',
      totalAmount,
      paidAmount: 0,
      paymentStatus: 'unpaid',
      paidDate: '',
      vietqrContent: formatTransferContent(
        data.settings.bank.transferTemplate,
        room.roomCode,
        selectedMonth
      ),
      notes: contract ? `Vui lòng thanh toán trước ngày ${contract.paymentDay}.` : '',
      createdAt: new Date().toISOString(),
    };
  };

  const handleQuickCreateInvoice = (room: Room) => {
    const entry = quickMeters[room.id];
    const eOld = entry ? entry.elecOld : room.lastElectricIndex;
    const eNew = entry && entry.elecNew !== '' ? Number(entry.elecNew) : eOld;
    const wOld = entry ? entry.waterOld : room.lastWaterIndex;
    const wNew = entry && entry.waterNew !== '' ? Number(entry.waterNew) : wOld;

    const draft = buildDraftInvoiceForRoom(room, eOld, eNew, wOld, wNew);
    saveInvoice(draft, true);
  };

  const handleMarkPaid = (inv: Invoice) => {
    saveInvoice(
      {
        ...inv,
        paidAmount: inv.totalAmount,
        paymentStatus: 'paid',
        paidDate: getTodayIso(),
      },
      false
    );
  };

  const openNewManualInvoice = () => {
    const targetRoom = unbilledRooms[0] || occupiedRooms[0] || data.rooms[0];
    if (!targetRoom) {
      notify('Vui lòng thêm phòng trước khi tạo hóa đơn', 'error');
      return;
    }
    setEditingInvoice(buildDraftInvoiceForRoom(targetRoom));
  };

  const [yearStr, monthStr] = selectedMonth.split('-');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Chốt điện nước & Hóa đơn</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tự tính điện (cố định / bậc thang EVN), nước, dịch vụ & tạo mã VietQR xuất ảnh gửi Zalo
          </p>
        </div>
        <button
          onClick={openNewManualInvoice}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Lập hóa đơn tùy chỉnh
        </button>
      </div>

      {/* Filters & Month Summary */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Kỳ hóa đơn
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Khu nhà</label>
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="all">Tất cả khu nhà</option>
              {data.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">Tổng T{monthStr}/{yearStr}</div>
            <div className="font-extrabold text-slate-900">{formatCurrency(totals.total)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Đã thu</div>
            <div className="font-extrabold text-emerald-700">{formatCurrency(totals.collected)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Còn nợ</div>
            <div className="font-extrabold text-amber-700">{formatCurrency(totals.remaining)}</div>
          </div>
        </div>
      </div>

      {/* Quick Bulk Meter Entry for Unbilled Occupied Rooms */}
      {unbilledRooms.length > 0 && (
        <div className="no-print bg-white rounded-2xl border border-teal-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-teal-700" />
              <h2 className="font-bold text-sm text-teal-950">
                Chốt nhanh điện nước tháng {monthStr}/{yearStr} ({unbilledRooms.length} phòng chưa lập phiếu)
              </h2>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {unbilledRooms.map((room) => {
              const entry = quickMeters[room.id] || {
                elecOld: room.lastElectricIndex,
                elecNew: '',
                waterOld: room.lastWaterIndex,
                waterNew: '',
              };
              const eNewNum = entry.elecNew === '' ? entry.elecOld : Number(entry.elecNew);
              const wNewNum = entry.waterNew === '' ? entry.waterOld : Number(entry.waterNew);
              const previewDraft = buildDraftInvoiceForRoom(
                room,
                entry.elecOld,
                eNewNum,
                entry.waterOld,
                wNewNum
              );

              return (
                <div
                  key={room.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between"
                >
                  <div className="min-w-[140px]">
                    <div className="font-extrabold text-slate-900">Phòng {room.roomCode}</div>
                    <div className="text-xs text-slate-500">
                      {room.electricMode === 'tiered' ? 'Điện bậc thang' : `Điện ${formatNumber(room.electricPrice)}đ`} ·{' '}
                      {room.waterMode === 'meter'
                        ? 'Nước đồng hồ'
                        : room.waterMode === 'per_person'
                        ? 'Nước/người'
                        : 'Nước/phòng'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-500">Điện:</span>
                      <input
                        type="number"
                        value={entry.elecOld}
                        onChange={(e) =>
                          setQuickMeters((prev) => ({
                            ...prev,
                            [room.id]: { ...entry, elecOld: Number(e.target.value) || 0 },
                          }))
                        }
                        title="Chỉ số điện cũ"
                        className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-right"
                      />
                      <span className="text-slate-400">→</span>
                      <input
                        type="number"
                        placeholder="Số mới"
                        value={entry.elecNew}
                        onChange={(e) =>
                          setQuickMeters((prev) => ({
                            ...prev,
                            [room.id]: { ...entry, elecNew: e.target.value },
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-teal-300 text-sm font-semibold text-right focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    {room.waterMode === 'meter' && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">Nước:</span>
                        <input
                          type="number"
                          value={entry.waterOld}
                          onChange={(e) =>
                            setQuickMeters((prev) => ({
                              ...prev,
                              [room.id]: { ...entry, waterOld: Number(e.target.value) || 0 },
                            }))
                          }
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-right"
                        />
                        <span className="text-slate-400">→</span>
                        <input
                          type="number"
                          placeholder="Mới"
                          value={entry.waterNew}
                          onChange={(e) =>
                            setQuickMeters((prev) => ({
                              ...prev,
                              [room.id]: { ...entry, waterNew: e.target.value },
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-sky-300 text-sm font-semibold text-right focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-3">
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">Tạm tính</div>
                      <div className="font-extrabold text-teal-700 text-sm">
                        {formatCurrency(previewDraft.totalAmount)}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setEditingInvoice(previewDraft)}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Sửa chi tiết
                      </button>
                      <button
                        onClick={() => handleQuickCreateInvoice(room)}
                        className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Chốt phiếu
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Invoice List */}
      <div className="no-print space-y-3">
        <h2 className="font-bold text-slate-800 text-base flex items-center gap-2">
          <Receipt className="w-4 h-4 text-teal-600" />
          Danh sách hóa đơn tháng {monthStr}/{yearStr} ({monthInvoices.length})
        </h2>

        {monthInvoices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500 text-sm">
            Chưa có hóa đơn nào trong tháng {monthStr}/{yearStr}. Hãy chốt điện nước ở khung phía trên hoặc bấm <strong>Lập hóa đơn tùy chỉnh</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {monthInvoices.map((inv) => {
              const room = data.rooms.find((r) => r.id === inv.roomId);
              const prop = data.properties.find((p) => p.id === room?.propertyId);
              const elecUsage = Math.max(0, inv.electricNew - inv.electricOld);
              const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);

              return (
                <div
                  key={inv.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-extrabold text-slate-900">
                          Phòng {room?.roomCode || '—'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            inv.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : inv.paymentStatus === 'partial'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {inv.paymentStatus === 'paid'
                            ? 'Đã thanh toán'
                            : inv.paymentStatus === 'partial'
                            ? `Còn nợ ${formatCurrency(remaining)}`
                            : 'Chưa đóng'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{prop?.name || ''}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Tổng hóa đơn</div>
                      <div className="text-lg font-extrabold text-teal-700">
                        {formatCurrency(inv.totalAmount)}
                      </div>
                    </div>
                  </div>

                  {/* Mini breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 text-xs">
                    <div>
                      <span className="text-slate-400 block">Tiền phòng</span>
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(inv.roomRent)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">
                        Điện ({elecUsage} kWh{inv.electricMode === 'tiered' ? ' · Bậc' : ''})
                      </span>
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(inv.electricTotal)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nước</span>
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(inv.waterTotal)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">DV & Khác</span>
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(
                          inv.services.reduce((s, x) => s + x.amount, 0) + inv.extraAdjustment
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Action bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => setViewingReceipt(inv)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Phiếu thu & VietQR
                      </button>
                      <button
                        onClick={() => setEditingInvoice(inv)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Sửa
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {inv.paymentStatus !== 'paid' && (
                        <button
                          onClick={() => handleMarkPaid(inv)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã thu đủ
                        </button>
                      )}
                      <button
                        onClick={() => {
                          if (window.confirm('Xóa hóa đơn này?')) deleteInvoice(inv.id);
                        }}
                        className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Xóa hóa đơn"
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
      </div>

      {/* Full Editable Invoice Modal */}
      {editingInvoice && (
        <InvoiceEditorModal
          invoice={editingInvoice}
          onClose={() => setEditingInvoice(null)}
          onSave={(inv) => {
            saveInvoice(inv, true);
            setEditingInvoice(null);
          }}
        />
      )}

      {/* VietQR Receipt Modal (PNG / PDF / Text) */}
      {viewingReceipt && (
        <ReceiptModal
          invoice={viewingReceipt}
          onClose={() => setViewingReceipt(null)}
          onMarkPaid={() => {
            const updated: Invoice = {
              ...viewingReceipt,
              paidAmount: viewingReceipt.totalAmount,
              paymentStatus: 'paid',
              paidDate: getTodayIso(),
            };
            saveInvoice(updated, false);
            setViewingReceipt(updated);
          }}
        />
      )}
    </div>
  );
};

// ---------------- Full Flexible Invoice Editor Modal ----------------

const InvoiceEditorModal: React.FC<{
  invoice: Invoice;
  onClose: () => void;
  onSave: (inv: Invoice) => void;
}> = ({ invoice, onClose, onSave }) => {
  const { data } = useApp();
  const [form, setForm] = useState<Invoice>(invoice);

  const recalculate = (next: Invoice): Invoice => {
    let electricTotal = next.electricTotal;
    let electricBreakdown = next.electricBreakdown;

    if (!next.electricManualOverride) {
      const e = calculateElectricCost({
        mode: next.electricMode,
        oldIndex: next.electricOld,
        newIndex: next.electricNew,
        fixedPrice: next.electricUnitPrice,
        tiers: data.settings.electricTiers,
        vatPercent: data.settings.electricVatPercent,
      });
      electricTotal = e.total;
      electricBreakdown = e.breakdown;
    }

    let waterTotal = next.waterTotal;
    let waterQuantity = next.waterQuantity;
    if (!next.waterManualOverride) {
      const w = calculateWaterCost({
        mode: next.waterMode,
        oldIndex: next.waterOld,
        newIndex: next.waterNew,
        unitPrice: next.waterUnitPrice,
        occupants: next.waterQuantity || 1,
      });
      waterTotal = w.total;
      waterQuantity = w.quantity;
    }

    const updated: Invoice = {
      ...next,
      electricTotal,
      electricBreakdown,
      waterTotal,
      waterQuantity,
    };
    updated.totalAmount = calculateInvoiceGrandTotal(updated);
    return updated;
  };

  const update = (patch: Partial<Invoice>) => {
    setForm((prev) => recalculate({ ...prev, ...patch }));
  };

  const addServiceRow = () => {
    update({
      services: [...form.services, { id: uid('isv'), name: 'Dịch vụ khác', amount: 50000 }],
    });
  };

  const updateServiceRow = (id: string, patch: Partial<InvoiceServiceItem>) => {
    update({
      services: form.services.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const removeServiceRow = (id: string) => {
    update({ services: form.services.filter((s) => s.id !== id) });
  };

  const room = data.rooms.find((r) => r.id === form.roomId);

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <div>
            <h3 className="font-bold text-lg text-slate-900">
              Chi tiết hóa đơn — Phòng {room?.roomCode || '—'} ({form.month})
            </h3>
            <p className="text-xs text-slate-500">
              Mọi khoản tiền, đơn giá, chỉ số đều có thể tự điền hoặc chỉnh tay theo ý muốn
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(form);
          }}
          className="p-5 space-y-4"
        >
          {/* Room & Rent */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phòng</label>
              <select
                value={form.roomId}
                onChange={(e) => {
                  const rm = data.rooms.find((r) => r.id === e.target.value);
                  update({
                    roomId: e.target.value,
                    roomRent: rm?.baseRent ?? form.roomRent,
                    vietqrContent: formatTransferContent(
                      data.settings.bank.transferTemplate,
                      rm?.roomCode || '',
                      form.month
                    ),
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {data.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomCode}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tháng</label>
              <input
                type="month"
                value={form.month}
                onChange={(e) => update({ month: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tiền phòng (đ)
              </label>
              <input
                type="number"
                value={form.roomRent}
                onChange={(e) => update({ roomRent: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          {/* Electricity section */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-900 uppercase">Tiền điện</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.electricManualOverride}
                  onChange={(e) => update({ electricManualOverride: e.target.checked })}
                />
                Tự nhập thẳng số tiền điện
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kiểu tính</label>
                <select
                  value={form.electricMode}
                  onChange={(e) =>
                    update({
                      electricMode: e.target.value as ElectricMode,
                      electricManualOverride: false,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="fixed">Giá cố định</option>
                  <option value="tiered">Bậc thang EVN</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Số cũ</label>
                <input
                  type="number"
                  value={form.electricOld}
                  onChange={(e) => update({ electricOld: Number(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Số mới</label>
                <input
                  type="number"
                  value={form.electricNew}
                  onChange={(e) => update({ electricNew: Number(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
                />
              </div>
              {form.electricMode === 'fixed' && !form.electricManualOverride ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Đơn giá (đ/kWh)
                  </label>
                  <input
                    type="number"
                    value={form.electricUnitPrice}
                    onChange={(e) => update({ electricUnitPrice: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Thành tiền điện (đ)
                  </label>
                  <input
                    type="number"
                    readOnly={!form.electricManualOverride}
                    value={form.electricTotal}
                    onChange={(e) => update({ electricTotal: Number(e.target.value) || 0 })}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-sm font-bold ${
                      form.electricManualOverride
                        ? 'border-amber-400 bg-white'
                        : 'border-slate-200 bg-slate-100'
                    }`}
                  />
                </div>
              )}
            </div>

            {form.electricMode === 'tiered' &&
              !form.electricManualOverride &&
              form.electricBreakdown.length > 0 && (
                <div className="text-[11px] bg-white rounded-lg p-2.5 border border-amber-100 space-y-1">
                  <div className="font-semibold text-slate-700">
                    Chi tiết bậc thang ({Math.max(0, form.electricNew - form.electricOld)} kWh +{' '}
                    {data.settings.electricVatPercent}% VAT):
                  </div>
                  {form.electricBreakdown.map((b, i) => (
                    <div key={i} className="flex justify-between text-slate-600">
                      <span>
                        {b.label}: {b.kwh} kWh × {formatNumber(b.price)}đ
                      </span>
                      <span className="font-medium">{formatCurrency(b.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-amber-800 pt-1 border-t border-amber-100">
                    <span>Tổng điện (gồm {data.settings.electricVatPercent}% VAT):</span>
                    <span>{formatCurrency(form.electricTotal)}</span>
                  </div>
                </div>
              )}
          </div>

          {/* Water section */}
          <div className="p-4 rounded-xl bg-sky-50/50 border border-sky-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-900 uppercase">Tiền nước</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.waterManualOverride}
                  onChange={(e) => update({ waterManualOverride: e.target.checked })}
                />
                Tự nhập thẳng số tiền nước
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kiểu tính</label>
                <select
                  value={form.waterMode}
                  onChange={(e) =>
                    update({
                      waterMode: e.target.value as WaterMode,
                      waterManualOverride: false,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="meter">Đồng hồ (m³)</option>
                  <option value="per_person">Khoán / người</option>
                  <option value="fixed_room">Khoán / phòng</option>
                </select>
              </div>

              {form.waterMode === 'meter' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Số cũ (m³)
                    </label>
                    <input
                      type="number"
                      value={form.waterOld}
                      onChange={(e) => update({ waterOld: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Số mới (m³)
                    </label>
                    <input
                      type="number"
                      value={form.waterNew}
                      onChange={(e) => update({ waterNew: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
                    />
                  </div>
                </>
              ) : form.waterMode === 'per_person' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Số người
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.waterQuantity}
                    onChange={(e) => update({ waterQuantity: Number(e.target.value) || 1 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              ) : null}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {form.waterManualOverride ? 'Thành tiền nước (đ)' : 'Đơn giá (đ)'}
                </label>
                {form.waterManualOverride ? (
                  <input
                    type="number"
                    value={form.waterTotal}
                    onChange={(e) => update({ waterTotal: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-sky-400 bg-white text-sm font-bold"
                  />
                ) : (
                  <input
                    type="number"
                    value={form.waterUnitPrice}
                    onChange={(e) => update({ waterUnitPrice: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                )}
              </div>
            </div>
            <div className="text-right text-xs font-bold text-sky-800">
              Thành tiền nước: {formatCurrency(form.waterTotal)}
            </div>
          </div>

          {/* Services */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Phí dịch vụ khác (thêm/xóa/sửa tự do)
              </label>
              <button
                type="button"
                onClick={addServiceRow}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                + Thêm khoản phí
              </button>
            </div>
            <div className="space-y-2">
              {form.services.map((s) => (
                <div key={s.id} className="flex gap-2 items-center">
                  <input
                    value={s.name}
                    onChange={(e) => updateServiceRow(s.id, { name: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="number"
                    value={s.amount}
                    onChange={(e) =>
                      updateServiceRow(s.id, { amount: Number(e.target.value) || 0 })
                    }
                    className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm text-right font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => removeServiceRow(s.id)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Adjustment & Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phụ thu (+) / Giảm trừ (-) (đ)
              </label>
              <input
                type="number"
                value={form.extraAdjustment}
                onChange={(e) => update({ extraAdjustment: Number(e.target.value) || 0 })}
                placeholder="VD: -100000 hoặc 200000"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lý do điều chỉnh
              </label>
              <input
                value={form.extraAdjustmentNote}
                onChange={(e) => update({ extraAdjustmentNote: e.target.value })}
                placeholder="VD: Nợ tháng trước / Giảm tiền sửa ống..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nội dung chuyển khoản VietQR
              </label>
              <input
                value={form.vietqrContent}
                onChange={(e) => update({ vietqrContent: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trạng thái thanh toán & Số tiền đã thu
              </label>
              <div className="flex gap-2">
                <select
                  value={form.paymentStatus}
                  onChange={(e) => {
                    const st = e.target.value as Invoice['paymentStatus'];
                    update({
                      paymentStatus: st,
                      paidAmount:
                        st === 'paid' ? form.totalAmount : st === 'unpaid' ? 0 : form.paidAmount,
                      paidDate: st === 'paid' ? getTodayIso() : form.paidDate,
                    });
                  }}
                  className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="unpaid">Chưa đóng</option>
                  <option value="partial">Đóng 1 phần</option>
                  <option value="paid">Đã thu đủ</option>
                </select>
                <input
                  type="number"
                  value={form.paidAmount}
                  onChange={(e) => update({ paidAmount: Number(e.target.value) || 0 })}
                  className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-right"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ghi chú hiển thị trên phiếu thu
            </label>
            <input
              value={form.notes}
              onChange={(e) => update({ notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          {/* Grand Total Bar */}
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">TỔNG CỘNG THANH TOÁN</div>
              <div className="text-2xl font-extrabold text-teal-700">
                {formatCurrency(form.totalAmount)}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm cursor-pointer"
              >
                Lưu hóa đơn
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------- VietQR Receipt Modal (PNG Export + Print PDF + Copy Text) ----------------

const ReceiptModal: React.FC<{
  invoice: Invoice;
  onClose: () => void;
  onMarkPaid: () => void;
}> = ({ invoice, onClose, onMarkPaid }) => {
  const { data, notify } = useApp();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const room = data.rooms.find((r) => r.id === invoice.roomId);
  const prop = data.properties.find((p) => p.id === room?.propertyId);
  const tenants = data.tenants.filter((t) => t.contractId === invoice.contractId);
  const rep = tenants.find((t) => t.isRepresentative) || tenants[0];

  const [year, month] = invoice.month.split('-');
  const amountDue =
    invoice.paymentStatus === 'partial'
      ? Math.max(0, invoice.totalAmount - invoice.paidAmount)
      : invoice.totalAmount;

  const vietQrUrl = buildVietQrUrl(data.settings, amountDue, invoice.vietqrContent);
  const elecUsage = Math.max(0, invoice.electricNew - invoice.electricOld);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<boolean>(false);

  // Convert VietQR SVG wrapper into an inline PNG data URL so html-to-image & print never blank it
  useEffect(() => {
    let cancelled = false;
    setQrDataUrl('');
    setQrError(false);
    if (!vietQrUrl) return;
    fetchVietQrDataUrl(vietQrUrl)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [vietQrUrl]);

  const handleDownloadPng = async () => {
    if (!receiptRef.current) return;
    setExporting(true);
    try {
      if (vietQrUrl && !qrDataUrl && !qrError) {
        const loaded = await fetchVietQrDataUrl(vietQrUrl).catch(() => '');
        if (loaded) {
          setQrDataUrl(loaded);
          await new Promise((r) => setTimeout(r, 120));
        }
      }
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: false,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.download = `PhieuThu_${room?.roomCode || 'Phong'}_${invoice.month}.png`;
      link.href = dataUrl;
      link.click();
      notify('Đã tải ảnh PNG phiếu thu kèm mã VietQR — gửi thẳng qua Zalo ngay!');
    } catch {
      notify(
        'Không thể xuất ảnh tự động. Bạn có thể bấm "PDF" hoặc chụp màn hình.',
        'error'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCopyText = async () => {
    const summary = buildInvoiceTextSummary({
      invoice,
      roomCode: room?.roomCode || '',
      propertyName: prop?.name || 'Nhà trọ',
      settings: data.settings,
    });
    try {
      await navigator.clipboard.writeText(summary);
      notify('Đã sao chép nội dung báo tiền phòng — dán vào Zalo gửi khách ngay!');
    } catch {
      notify('Không thể sao chép tự động trên trình duyệt này', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex flex-col items-center justify-center p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      {/* Action Toolbar */}
      <div className="no-print w-full max-w-lg bg-slate-900 text-white rounded-t-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-teal-300">
          PHIẾU BÁO TIỀN PHÒNG {room?.roomCode} — T{month}/{year}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={handleDownloadPng}
            disabled={exporting}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Đang xuất...' : 'Tải ảnh PNG'}
          </button>
          <button
            onClick={handleCopyText}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Copy chữ
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Receipt Card (Captured to PNG / Printed) */}
      <div className="w-full max-w-lg bg-white rounded-b-2xl shadow-2xl overflow-y-auto max-h-[82vh] print:max-h-none print:overflow-visible print:shadow-none">
        <div ref={receiptRef} className="print-area bg-white p-6 text-slate-900 space-y-4">
          {/* Header */}
          <div className="border-b-2 border-teal-600 pb-3 flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
                {prop?.name || 'NHÀ TRỌ CHO THUÊ'}
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                PHIẾU BÁO TIỀN PHÒNG
              </h2>
              <p className="text-xs text-slate-500">{prop?.address}</p>
            </div>
            <div className="text-right">
              <div className="inline-block px-3 py-1 rounded-xl bg-teal-600 text-white font-extrabold text-base">
                {room?.roomCode}
              </div>
              <div className="text-xs font-semibold text-slate-600 mt-1">
                Kỳ: Tháng {month}/{year}
              </div>
            </div>
          </div>

          {rep && (
            <div className="text-xs text-slate-600 flex justify-between">
              <span>
                Khách thuê: <strong className="text-slate-900">{rep.fullName}</strong>
              </span>
              {rep.phone && <span>SĐT: {rep.phone}</span>}
            </div>
          )}

          {/* Itemized Table */}
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-600">
                <th className="text-left py-2 px-2.5 rounded-l-lg font-bold">Khoản mục</th>
                <th className="text-left py-2 px-2 font-bold">Chi tiết</th>
                <th className="text-right py-2 px-2.5 rounded-r-lg font-bold">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5 px-2.5 font-semibold">Tiền phòng</td>
                <td className="py-2.5 px-2 text-slate-500">Tháng {month}/{year}</td>
                <td className="py-2.5 px-2.5 text-right font-bold">
                  {formatCurrency(invoice.roomRent)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-2.5 font-semibold align-top">Tiền điện</td>
                <td className="py-2.5 px-2 text-slate-600">
                  <div>
                    {invoice.electricOld} → {invoice.electricNew} ({elecUsage} kWh)
                  </div>
                  {invoice.electricMode === 'fixed' && !invoice.electricManualOverride && (
                    <div className="text-[11px] text-slate-400">
                      × {formatNumber(invoice.electricUnitPrice)}đ/kWh
                    </div>
                  )}
                  {invoice.electricMode === 'tiered' &&
                    !invoice.electricManualOverride &&
                    invoice.electricBreakdown.length > 0 && (
                      <div className="mt-1 space-y-0.5 text-[10px] text-slate-500">
                        {invoice.electricBreakdown.map((b, i) => (
                          <div key={i}>
                            {b.label.split(' ')[0]} {b.label.split(' ')[1]}: {b.kwh}×
                            {formatNumber(b.price)}đ = {formatNumber(b.amount)}đ
                          </div>
                        ))}
                        <div>+ VAT {data.settings.electricVatPercent}%</div>
                      </div>
                    )}
                </td>
                <td className="py-2.5 px-2.5 text-right font-bold align-top">
                  {formatCurrency(invoice.electricTotal)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-2.5 font-semibold">Tiền nước</td>
                <td className="py-2.5 px-2 text-slate-600">
                  {invoice.waterMode === 'meter'
                    ? `${invoice.waterOld} → ${invoice.waterNew} (${invoice.waterQuantity} m³ × ${formatNumber(
                        invoice.waterUnitPrice
                      )}đ)`
                    : invoice.waterMode === 'per_person'
                    ? `${invoice.waterQuantity} người × ${formatNumber(invoice.waterUnitPrice)}đ`
                    : 'Khoán trọn gói phòng'}
                </td>
                <td className="py-2.5 px-2.5 text-right font-bold">
                  {formatCurrency(invoice.waterTotal)}
                </td>
              </tr>
              {invoice.services.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 px-2.5 font-medium">{s.name}</td>
                  <td className="py-2 px-2 text-slate-400">Dịch vụ tháng</td>
                  <td className="py-2 px-2.5 text-right font-semibold">
                    {formatCurrency(s.amount)}
                  </td>
                </tr>
              ))}
              {invoice.extraAdjustment !== 0 && (
                <tr>
                  <td className="py-2 px-2.5 font-medium">
                    {invoice.extraAdjustment > 0 ? 'Phụ thu / Nợ cũ' : 'Giảm trừ'}
                  </td>
                  <td className="py-2 px-2 text-slate-500">{invoice.extraAdjustmentNote || '—'}</td>
                  <td className="py-2 px-2.5 text-right font-semibold">
                    {formatCurrency(invoice.extraAdjustment)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Total Highlight */}
          <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase text-teal-800">
                {invoice.paymentStatus === 'partial' ? 'Còn phải thanh toán' : 'Tổng cộng thanh toán'}
              </div>
              {invoice.paymentStatus === 'partial' && (
                <div className="text-[11px] text-slate-600">
                  Tổng: {formatCurrency(invoice.totalAmount)} · Đã đóng:{' '}
                  {formatCurrency(invoice.paidAmount)}
                </div>
              )}
            </div>
            <div className="text-2xl font-extrabold text-teal-800">
              {formatCurrency(amountDue)}
            </div>
          </div>

          {/* VietQR Block */}
          {vietQrUrl ? (
            <div className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row items-center gap-4 bg-slate-50/70">
              <img
                src={qrDataUrl || vietQrUrl}
                alt="Mã VietQR thanh toán"
                className="w-40 h-40 object-contain rounded-lg bg-white p-1 border border-slate-200 shrink-0"
              />
              <div className="text-xs space-y-1.5 text-center sm:text-left">
                <div className="font-bold text-slate-900 text-sm">Quét mã VietQR để chuyển khoản</div>
                <div className="text-slate-600">
                  Ngân hàng: <strong className="text-slate-900">{data.settings.bank.bankName}</strong>
                </div>
                <div className="text-slate-600">
                  Số TK: <strong className="text-slate-900 font-mono">{data.settings.bank.accountNo}</strong>
                </div>
                <div className="text-slate-600">
                  Chủ TK: <strong className="text-slate-900">{data.settings.bank.accountName}</strong>
                </div>
                <div className="pt-1">
                  <span className="text-slate-500">Nội dung CK: </span>
                  <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold">
                    {invoice.vietqrContent}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
              Chưa cài đặt số tài khoản ngân hàng. Vào mục <strong>Cài đặt</strong> để nhập STK và tự động tạo mã VietQR.
            </div>
          )}

          {invoice.notes && (
            <div className="text-xs text-slate-500 italic text-center">{invoice.notes}</div>
          )}

          {invoice.paymentStatus === 'paid' && (
            <div className="text-center">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                <CheckCircle2 className="w-4 h-4" /> ĐÃ THANH TOÁN ĐỦ
              </span>
            </div>
          )}
        </div>

        {/* Footer quick mark paid (not printed/exported) */}
        {invoice.paymentStatus !== 'paid' && (
          <div className="no-print px-6 pb-5 flex justify-end">
            <button
              onClick={onMarkPaid}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Xác nhận đã thu đủ tiền
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
