import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileWarning,
  Receipt,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  daysUntil,
  formatCurrency,
  formatDateVN,
  getCurrentMonthStr,
  getEffectiveResidenceStatus,
} from '../utils/calculations';

export const DashboardView: React.FC = () => {
  const { data, setActiveTab } = useApp();
  const currentMonth = getCurrentMonthStr();
  const [year, month] = currentMonth.split('-');

  const stats = useMemo(() => {
    const totalRooms = data.rooms.length;
    const occupiedRooms = data.rooms.filter((r) => r.status === 'occupied');
    const vacantRooms = data.rooms.filter((r) => r.status === 'vacant');

    const monthInvoices = data.invoices.filter((i) => i.month === currentMonth);
    const totalExpected = monthInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalCollected = monthInvoices.reduce(
      (s, i) => s + (i.paymentStatus === 'paid' ? i.totalAmount : i.paidAmount),
      0
    );
    const totalDebt = Math.max(0, totalExpected - totalCollected);

    const billedRoomIds = new Set(monthInvoices.map((i) => i.roomId));
    const unbilledOccupiedRooms = occupiedRooms.filter((r) => !billedRoomIds.has(r.id));
    const unpaidInvoices = monthInvoices.filter((i) => i.paymentStatus !== 'paid');

    // Expiring / expired contracts
    const expiringContracts = data.contracts
      .filter((c) => c.status === 'active')
      .map((c) => ({
        contract: c,
        daysLeft: daysUntil(c.endDate),
        room: data.rooms.find((r) => r.id === c.roomId),
        rep: data.tenants.find((t) => t.contractId === c.id && t.isRepresentative),
      }))
      .filter(
        (item) =>
          item.daysLeft !== null && item.daysLeft <= data.settings.contractExpiryWarningDays
      )
      .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999));

    // Active tenants with residence issues
    const activeContractIds = new Set(
      data.contracts.filter((c) => c.status === 'active').map((c) => c.id)
    );
    const residenceAlerts = data.tenants
      .filter((t) => !t.contractId || activeContractIds.has(t.contractId))
      .map((t) => ({
        tenant: t,
        room: data.rooms.find((r) => r.id === t.roomId),
        effectiveStatus: getEffectiveResidenceStatus(
          t,
          data.settings.residenceExpiryWarningDays
        ),
        daysLeft: daysUntil(t.residenceExpiryDate),
      }))
      .filter((x) => x.effectiveStatus !== 'registered');

    const totalDeposit = data.contracts
      .filter((c) => c.status === 'active' && c.depositStatus === 'paid')
      .reduce((s, c) => s + c.depositAmount, 0);

    return {
      totalRooms,
      occupiedCount: occupiedRooms.length,
      vacantCount: vacantRooms.length,
      totalExpected,
      totalCollected,
      totalDebt,
      unbilledOccupiedRooms,
      unpaidInvoices,
      expiringContracts,
      residenceAlerts,
      totalDeposit,
    };
  }, [data, currentMonth]);

  const totalAlerts =
    stats.expiringContracts.length +
    stats.residenceAlerts.length +
    stats.unbilledOccupiedRooms.length +
    stats.unpaidInvoices.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan nhà cho thuê</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kỳ hóa đơn hiện tại: <strong className="text-slate-700">Tháng {month}/{year}</strong> ·{' '}
            {data.properties.length} khu nhà
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('billing')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            Chốt điện nước T{month}
          </button>
          <button
            onClick={() => setActiveTab('rooms')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold border border-slate-200 transition-colors cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            Sơ đồ phòng
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tỷ lệ lấp đầy
            </span>
            <span className="p-2 rounded-xl bg-teal-50 text-teal-600">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {stats.occupiedCount}/{stats.totalRooms}
            </span>
            <span className="text-xs font-medium text-slate-500">phòng đang thuê</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Còn trống: <strong className="text-emerald-600">{stats.vacantCount} phòng</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Đã thu tháng {month}/{year}
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold text-emerald-700">
            {formatCurrency(stats.totalCollected)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Tổng hóa đơn đã lập: <strong>{formatCurrency(stats.totalExpected)}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Còn phải thu (Công nợ)
            </span>
            <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <CreditCard className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold text-amber-700">
            {formatCurrency(stats.totalDebt)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            <strong>{stats.unpaidInvoices.length}</strong> phiếu chưa thu đủ ·{' '}
            <strong>{stats.unbilledOccupiedRooms.length}</strong> phòng chưa chốt
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tổng tiền cọc đang giữ
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900">
            {formatCurrency(stats.totalDeposit)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Khách đang lưu trú: <strong>{data.tenants.length} người</strong>
          </div>
        </div>
      </div>

      {/* Alert Center */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h2 className="font-bold text-slate-900">Trung tâm nhắc việc & cảnh báo</h2>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              totalAlerts > 0
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {totalAlerts > 0 ? `${totalAlerts} việc cần xử lý` : 'Tất cả ổn định'}
          </span>
        </div>

        {totalAlerts === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
            Không có hợp đồng sắp hết hạn, hồ sơ tạm trú quá hạn hay công nợ cần xử lý.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
            {/* 1. Contract expiry alerts */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-rose-500" />
                  Hợp đồng sắp hết hạn ({stats.expiringContracts.length})
                </h3>
                <button
                  onClick={() => setActiveTab('contracts')}
                  className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  Xem <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              {stats.expiringContracts.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có hợp đồng nào sắp hết hạn.</p>
              ) : (
                <div className="space-y-2">
                  {stats.expiringContracts.map(({ contract, daysLeft, room, rep }) => (
                    <div
                      key={contract.id}
                      className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          Phòng {room?.roomCode || '—'}{' '}
                          <span className="font-normal text-slate-600">
                            · {rep?.fullName || 'Chưa gắn khách'}
                          </span>
                        </div>
                        <div className="text-xs text-rose-700 mt-0.5">
                          Hết hạn: {formatDateVN(contract.endDate)} (
                          {daysLeft !== null && daysLeft < 0
                            ? `Đã quá hạn ${Math.abs(daysLeft)} ngày`
                            : `Còn ${daysLeft} ngày`}
                          )
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Temporary Residence alerts */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  Hồ sơ Tạm trú ({stats.residenceAlerts.length})
                </h3>
                <button
                  onClick={() => setActiveTab('tenants')}
                  className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  Xử lý <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              {stats.residenceAlerts.length === 0 ? (
                <p className="text-xs text-slate-400">100% khách đã khai báo tạm trú hợp lệ.</p>
              ) : (
                <div className="space-y-2">
                  {stats.residenceAlerts.map(({ tenant, room, effectiveStatus, daysLeft }) => (
                    <div
                      key={tenant.id}
                      className={`p-3 rounded-xl border ${
                        effectiveStatus === 'unregistered' || effectiveStatus === 'expired'
                          ? 'bg-rose-50/70 border-rose-100'
                          : 'bg-amber-50/70 border-amber-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {tenant.fullName} ({room?.roomCode || '—'})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            effectiveStatus === 'unregistered'
                              ? 'bg-rose-100 text-rose-700'
                              : effectiveStatus === 'expired'
                              ? 'bg-rose-200 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {effectiveStatus === 'unregistered'
                            ? 'Chưa khai báo'
                            : effectiveStatus === 'expired'
                            ? 'Đã hết hạn'
                            : `Còn ${daysLeft} ngày`}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        CCCD: {tenant.cccdNumber || 'Chưa có'}
                        {tenant.residenceExpiryDate &&
                          ` · Hạn: ${formatDateVN(tenant.residenceExpiryDate)}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Billing alerts */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <FileWarning className="w-4 h-4 text-sky-600" />
                  Thu tiền T{month}/{year} (
                  {stats.unbilledOccupiedRooms.length + stats.unpaidInvoices.length})
                </h3>
                <button
                  onClick={() => setActiveTab('billing')}
                  className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  Chốt / Thu <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-2">
                {stats.unbilledOccupiedRooms.map((room) => (
                  <div
                    key={room.id}
                    className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">Phòng {room.roomCode}</div>
                      <div className="text-xs text-sky-700">Chưa chốt điện nước tháng {month}</div>
                    </div>
                    <button
                      onClick={() => setActiveTab('billing')}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white text-sky-700 border border-sky-200 cursor-pointer"
                    >
                      Chốt ngay
                    </button>
                  </div>
                ))}
                {stats.unpaidInvoices.map((inv) => {
                  const room = data.rooms.find((r) => r.id === inv.roomId);
                  const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <div
                      key={inv.id}
                      className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          Phòng {room?.roomCode || '—'}
                        </div>
                        <div className="text-xs text-amber-800">
                          {inv.paymentStatus === 'partial' ? 'Còn nợ: ' : 'Chưa đóng: '}
                          <strong>{formatCurrency(remaining)}</strong>
                        </div>
                      </div>
                      <button
                        onClick={() => setActiveTab('billing')}
                        className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white text-amber-800 border border-amber-200 cursor-pointer"
                      >
                        Gửi QR
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Properties summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.properties.map((prop) => {
          const propRooms = data.rooms.filter((r) => r.propertyId === prop.id);
          const occ = propRooms.filter((r) => r.status === 'occupied').length;
          return (
            <div
              key={prop.id}
              onClick={() => setActiveTab('rooms')}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 hover:border-teal-300 transition-colors cursor-pointer shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{prop.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{prop.address}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700">
                  {occ}/{propRooms.length} phòng
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>
                  Điện:{' '}
                  <strong>
                    {prop.defaultElectricMode === 'tiered'
                      ? 'Bậc thang EVN'
                      : `${formatCurrency(prop.defaultElectricPrice)}/kWh`}
                  </strong>
                </span>
                <span>
                  Nước:{' '}
                  <strong>
                    {prop.defaultWaterMode === 'meter'
                      ? `${formatCurrency(prop.defaultWaterPrice)}/m³`
                      : prop.defaultWaterMode === 'per_person'
                      ? `${formatCurrency(prop.defaultWaterPrice)}/người`
                      : `${formatCurrency(prop.defaultWaterPrice)}/phòng`}
                  </strong>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
