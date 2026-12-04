import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Droplets,
  Edit3,
  FilePlus2,
  Info,
  Plus,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Contract, ElectricMode, Property, Room, ServiceFee, Tenant, WaterMode } from '../types';
import {
  daysUntil,
  formatCurrency,
  formatDateVN,
  getEffectiveResidenceStatus,
  getTodayIso,
  uid,
} from '../utils/calculations';

export const RoomsView: React.FC = () => {
  const {
    data,
    saveProperty,
    deleteProperty,
    saveRoom,
    deleteRoom,
    saveContract,
    setActiveTab,
  } = useApp();

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'occupied' | 'vacant' | 'maintenance'>(
    'all'
  );

  // Modals
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [checkInRoom, setCheckInRoom] = useState<Room | null>(null);

  const filteredRooms = useMemo(() => {
    return data.rooms.filter((r) => {
      if (selectedPropertyId !== 'all' && r.propertyId !== selectedPropertyId) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
  }, [data.rooms, selectedPropertyId, statusFilter]);

  const openNewProperty = () => {
    setEditingProperty({
      id: uid('prop'),
      name: '',
      address: '',
      defaultElectricMode: 'fixed',
      defaultElectricPrice: 3500,
      defaultWaterMode: 'per_person',
      defaultWaterPrice: 100000,
      defaultServices: [
        { id: uid('sv'), name: 'Wifi', amount: 100000, unit: 'room' },
        { id: uid('sv'), name: 'Rác & Vệ sinh', amount: 50000, unit: 'room' },
      ],
      notes: '',
    });
  };

  const openNewRoom = () => {
    const defaultProp =
      data.properties.find((p) => p.id === selectedPropertyId) || data.properties[0];
    setEditingRoom({
      id: uid('room'),
      propertyId: defaultProp?.id || '',
      roomCode: '',
      floor: 'Tầng 1',
      baseRent: 3500000,
      status: 'vacant',
      electricMode: defaultProp?.defaultElectricMode || 'fixed',
      electricPrice: defaultProp?.defaultElectricPrice || 3500,
      waterMode: defaultProp?.defaultWaterMode || 'per_person',
      waterPrice: defaultProp?.defaultWaterPrice || 100000,
      services: defaultProp
        ? defaultProp.defaultServices.map((s) => ({ ...s, id: uid('sv') }))
        : [],
      lastElectricIndex: 0,
      lastWaterIndex: 0,
      notes: '',
    });
  };

  const editingRoomActiveContract = useMemo(() => {
    if (!editingRoom) return null;
    return (
      data.contracts.find((c) => c.roomId === editingRoom.id && c.status === 'active') || null
    );
  }, [data.contracts, editingRoom]);

  const editingRoomRep = useMemo(() => {
    if (!editingRoomActiveContract) return null;
    const list = data.tenants.filter((t) => t.contractId === editingRoomActiveContract.id);
    return list.find((t) => t.isRepresentative) || list[0] || null;
  }, [data.tenants, editingRoomActiveContract]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Khu nhà & Sơ đồ phòng</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tùy chỉnh giá thuê, cách tính điện/nước và phí dịch vụ — tự động đồng bộ sang Hợp đồng & Hóa đơn
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={openNewProperty}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            Thêm khu nhà
          </button>
          <button
            onClick={openNewRoom}
            disabled={data.properties.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Thêm phòng
          </button>
        </div>
      </div>

      {/* Property pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedPropertyId('all')}
          className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            selectedPropertyId === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Tất cả ({data.rooms.length})
        </button>
        {data.properties.map((prop) => {
          const count = data.rooms.filter((r) => r.propertyId === prop.id).length;
          const active = selectedPropertyId === prop.id;
          return (
            <div key={prop.id} className="inline-flex items-center">
              <button
                onClick={() => setSelectedPropertyId(prop.id)}
                className={`px-3.5 py-2 rounded-l-xl text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'bg-white border border-r-0 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {prop.name} ({count})
              </button>
              <button
                onClick={() => setEditingProperty(prop)}
                title="Sửa thông tin khu nhà"
                className={`px-2 py-2 rounded-r-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-700 border-teal-700 text-white hover:bg-teal-800'
                    : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(
          [
            ['all', 'Tất cả trạng thái'],
            ['occupied', 'Đang thuê'],
            ['vacant', 'Phòng trống'],
            ['maintenance', 'Đang bảo trì'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setStatusFilter(val)}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              statusFilter === val
                ? 'bg-teal-50 text-teal-700 border border-teal-200'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          Chưa có phòng nào phù hợp bộ lọc. Bấm <strong>Thêm phòng</strong> để bắt đầu.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRooms.map((room) => {
            const prop = data.properties.find((p) => p.id === room.propertyId);
            const activeContract = data.contracts.find(
              (c) => c.roomId === room.id && c.status === 'active'
            );
            const roomTenants = activeContract
              ? data.tenants.filter((t) => t.contractId === activeContract.id)
              : [];
            const rep = roomTenants.find((t) => t.isRepresentative) || roomTenants[0];
            const contractDays = activeContract ? daysUntil(activeContract.endDate) : null;
            const hasResidenceIssue = roomTenants.some(
              (t) =>
                getEffectiveResidenceStatus(t, data.settings.residenceExpiryWarningDays) !==
                'registered'
            );

            return (
              <div
                key={room.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col justify-between"
              >
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-extrabold text-slate-900">{room.roomCode}</h3>
                        <span className="text-xs text-slate-400">{room.floor}</span>
                      </div>
                      <p className="text-xs text-slate-500">{prop?.name || '—'}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        room.status === 'occupied'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : room.status === 'vacant'
                          ? 'bg-slate-100 text-slate-700 border border-slate-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {room.status === 'occupied'
                        ? 'Đang thuê'
                        : room.status === 'vacant'
                        ? 'Trống'
                        : 'Bảo trì'}
                    </span>
                  </div>

                  {/* Rent & tenant summary */}
                  <div className="p-3 rounded-xl bg-slate-50 space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Giá phòng:</span>
                      <span className="font-bold text-slate-900">
                        {formatCurrency(activeContract?.monthlyRent ?? room.baseRent)}
                      </span>
                    </div>
                    {activeContract ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Bên B đại diện:</span>
                          <span className="font-semibold text-slate-800">
                            {rep?.fullName || 'Chưa điền Bên B'} ({activeContract.numOccupants} ng)
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Tiền cọc:</span>
                          <span className="font-semibold text-teal-700">
                            {formatCurrency(activeContract.depositAmount)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400 italic">
                        Chưa có hợp đồng hiệu lực
                      </div>
                    )}
                  </div>

                  {/* Utility tags */}
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800">
                      <Zap className="w-3 h-3" />
                      {room.electricMode === 'tiered'
                        ? 'Điện bậc thang EVN'
                        : `Điện ${formatCurrency(room.electricPrice)}/kWh`}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 text-sky-800">
                      <Droplets className="w-3 h-3" />
                      {room.waterMode === 'meter'
                        ? `Nước ${formatCurrency(room.waterPrice)}/m³`
                        : room.waterMode === 'per_person'
                        ? `Nước ${formatCurrency(room.waterPrice)}/người`
                        : `Nước ${formatCurrency(room.waterPrice)}/phòng`}
                    </span>
                    {room.services.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700">
                        +{room.services.length} phí DV
                      </span>
                    )}
                  </div>

                  {/* Inline alerts */}
                  <div className="flex flex-wrap gap-1.5">
                    {contractDays !== null &&
                      contractDays <= data.settings.contractExpiryWarningDays && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[11px] font-bold">
                          HĐ {contractDays < 0 ? 'đã hết hạn' : `còn ${contractDays} ngày`}
                        </span>
                      )}
                    {hasResidenceIssue && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                        <ShieldAlert className="w-3 h-3" />
                        Kiểm tra tạm trú
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() =>
                      setEditingRoom({
                        ...room,
                        baseRent: activeContract?.monthlyRent ?? room.baseRent,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-teal-700 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Cấu hình phòng
                  </button>
                  <div className="flex items-center gap-2">
                    {!activeContract ? (
                      <button
                        onClick={() => setCheckInRoom(room)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Nhận phòng
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => setActiveTab('contracts')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          <FilePlus2 className="w-3.5 h-3.5" />
                          HĐ
                        </button>
                        <button
                          onClick={() => setActiveTab('billing')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 hover:bg-teal-100 text-teal-800 text-xs font-semibold cursor-pointer"
                        >
                          Chốt HĐ
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Property Edit Modal */}
      {editingProperty && (
        <PropertyModal
          property={editingProperty}
          isExisting={data.properties.some((p) => p.id === editingProperty.id)}
          onClose={() => setEditingProperty(null)}
          onSave={(p, applyToRooms) => {
            saveProperty(p, applyToRooms);
            setEditingProperty(null);
          }}
          onDelete={(id) => {
            if (
              window.confirm(
                'Xóa khu nhà này sẽ xóa toàn bộ phòng và hóa đơn thuộc khu nhà. Tiếp tục?'
              )
            ) {
              deleteProperty(id);
              setSelectedPropertyId('all');
              setEditingProperty(null);
            }
          }}
        />
      )}

      {/* Room Edit Modal */}
      {editingRoom && (
        <RoomModal
          room={editingRoom}
          properties={data.properties}
          isExisting={data.rooms.some((r) => r.id === editingRoom.id)}
          activeContract={editingRoomActiveContract}
          representative={editingRoomRep}
          onClose={() => setEditingRoom(null)}
          onSave={(r, syncActiveContract) => {
            saveRoom(r, { syncActiveContract });
            setEditingRoom(null);
          }}
          onDelete={(id) => {
            if (window.confirm('Bạn có chắc muốn xóa phòng này?')) {
              deleteRoom(id);
              setEditingRoom(null);
            }
          }}
        />
      )}

      {/* Quick Check-in Modal (Create Contract + Representative Tenant at once) */}
      {checkInRoom && (
        <CheckInModal
          room={checkInRoom}
          onClose={() => setCheckInRoom(null)}
          onConfirm={(contract, tenant) => {
            saveContract(contract, tenant);
            setCheckInRoom(null);
          }}
        />
      )}
    </div>
  );
};

// ---------------- Property Modal ----------------

const PropertyModal: React.FC<{
  property: Property;
  isExisting: boolean;
  onClose: () => void;
  onSave: (p: Property, applyToRooms: boolean) => void;
  onDelete: (id: string) => void;
}> = ({ property, isExisting, onClose, onSave, onDelete }) => {
  const [form, setForm] = useState<Property>(property);
  const [applyToRooms, setApplyToRooms] = useState(false);

  const addService = () => {
    setForm((prev) => ({
      ...prev,
      defaultServices: [
        ...prev.defaultServices,
        { id: uid('sv'), name: 'Phí mới', amount: 50000, unit: 'room' },
      ],
    }));
  };

  const updateService = (id: string, patch: Partial<ServiceFee>) => {
    setForm((prev) => ({
      ...prev,
      defaultServices: prev.defaultServices.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeService = (id: string) => {
    setForm((prev) => ({
      ...prev,
      defaultServices: prev.defaultServices.filter((s) => s.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave(form, applyToRooms);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-lg text-slate-900">
            {isExisting ? 'Chỉnh sửa khu nhà' : 'Thêm khu nhà / dãy trọ mới'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên khu nhà / dãy trọ *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Nhà trọ An Bình (Quận 7)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Số nhà, đường, phường, quận..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cách tính điện mặc định
              </label>
              <select
                value={form.defaultElectricMode}
                onChange={(e) =>
                  setForm({ ...form, defaultElectricMode: e.target.value as ElectricMode })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="fixed">Giá cố định theo kWh</option>
                <option value="tiered">Bậc thang nhà nước (EVN)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đơn giá điện cố định (đ/kWh)
              </label>
              <input
                type="number"
                value={form.defaultElectricPrice}
                onChange={(e) =>
                  setForm({ ...form, defaultElectricPrice: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cách tính nước mặc định
              </label>
              <select
                value={form.defaultWaterMode}
                onChange={(e) => setForm({ ...form, defaultWaterMode: e.target.value as WaterMode })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="meter">Theo đồng hồ (m³)</option>
                <option value="per_person">Khoán theo đầu người</option>
                <option value="fixed_room">Khoán theo phòng</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đơn giá nước mặc định (đ)
              </label>
              <input
                type="number"
                value={form.defaultWaterPrice}
                onChange={(e) =>
                  setForm({ ...form, defaultWaterPrice: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            {isExisting && (
              <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold text-teal-800 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={applyToRooms}
                  onChange={(e) => setApplyToRooms(e.target.checked)}
                />
                Áp dụng cách tính & đơn giá điện/nước này cho tất cả phòng thuộc khu nhà
              </label>
            )}
          </div>

          {/* Default services */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Phí dịch vụ mặc định (áp dụng khi tạo phòng mới)
              </label>
              <button
                type="button"
                onClick={addService}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                + Thêm phí
              </button>
            </div>
            <div className="space-y-2">
              {form.defaultServices.map((sv) => (
                <div key={sv.id} className="flex gap-2 items-center">
                  <input
                    value={sv.name}
                    onChange={(e) => updateService(sv.id, { name: e.target.value })}
                    placeholder="Tên phí (Rác, Wifi...)"
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="number"
                    value={sv.amount}
                    onChange={(e) => updateService(sv.id, { amount: Number(e.target.value) || 0 })}
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                  <select
                    value={sv.unit}
                    onChange={(e) =>
                      updateService(sv.id, { unit: e.target.value as 'room' | 'person' })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="room">/phòng</option>
                    <option value="person">/người</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeService(sv.id)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú</label>
            <textarea
              rows={2}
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
                <Trash2 className="w-4 h-4" /> Xóa khu nhà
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
                Lưu khu nhà
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------- Room Modal (Synced with Active Contract) ----------------

const RoomModal: React.FC<{
  room: Room;
  properties: Property[];
  isExisting: boolean;
  activeContract: Contract | null;
  representative: Tenant | null;
  onClose: () => void;
  onSave: (r: Room, syncActiveContract: boolean) => void;
  onDelete: (id: string) => void;
}> = ({
  room,
  properties,
  isExisting,
  activeContract,
  representative,
  onClose,
  onSave,
  onDelete,
}) => {
  const [form, setForm] = useState<Room>(room);
  const [syncContract, setSyncContract] = useState(true);

  const addService = () => {
    setForm((prev) => ({
      ...prev,
      services: [
        ...prev.services,
        { id: uid('sv'), name: 'Phí dịch vụ', amount: 50000, unit: 'room' },
      ],
    }));
  };

  const updateService = (id: string, patch: Partial<ServiceFee>) => {
    setForm((prev) => ({
      ...prev,
      services: prev.services.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeService = (id: string) => {
    setForm((prev) => ({
      ...prev,
      services: prev.services.filter((s) => s.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.roomCode.trim() || !form.propertyId) return;
    onSave(form, syncContract);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-lg text-slate-900">
            {isExisting ? `Cấu hình phòng ${form.roomCode}` : 'Thêm phòng mới'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {activeContract && (
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs text-teal-900 space-y-1.5">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    Đang gắn Hợp đồng hiệu lực — Bên B: {representative?.fullName || 'Chưa điền'}
                  </div>
                  <div className="text-teal-800 mt-0.5">
                    Tiền cọc: <strong>{formatCurrency(activeContract.depositAmount)}</strong> · Hạn
                    HĐ: <strong>{formatDateVN(activeContract.endDate)}</strong>
                  </div>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-teal-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncContract}
                  onChange={(e) => setSyncContract(e.target.checked)}
                />
                Tự động đồng bộ Giá thuê & Trạng thái sang mục Hợp đồng & Cọc
              </label>
            </div>
          )}

          {activeContract && syncContract && form.status === 'vacant' && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Lưu ý: Đổi trạng thái phòng sang <strong>Phòng trống</strong> sẽ tự động chuyển hợp
                đồng hiện tại sang <strong>Đã thanh lý</strong>.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Khu nhà *</label>
              <select
                required
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mã / Tên phòng *
              </label>
              <input
                required
                value={form.roomCode}
                onChange={(e) => setForm({ ...form, roomCode: e.target.value })}
                placeholder="VD: P101, A202..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tầng / Khu</label>
              <input
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
                placeholder="Tầng 1"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Giá thuê (đ/tháng)
              </label>
              <input
                type="number"
                value={form.baseRent}
                onChange={(e) => setForm({ ...form, baseRent: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Room['status'] })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="vacant">Phòng trống</option>
                <option value="occupied">Đang cho thuê</option>
                <option value="maintenance">Đang sửa chữa / bảo trì</option>
              </select>
            </div>
          </div>

          {/* Utility settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cách tính điện phòng này
              </label>
              <select
                value={form.electricMode}
                onChange={(e) =>
                  setForm({ ...form, electricMode: e.target.value as ElectricMode })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="fixed">Giá cố định theo kWh</option>
                <option value="tiered">Bậc thang nhà nước (EVN)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đơn giá điện (đ/kWh)
              </label>
              <input
                type="number"
                value={form.electricPrice}
                onChange={(e) => setForm({ ...form, electricPrice: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cách tính nước phòng này
              </label>
              <select
                value={form.waterMode}
                onChange={(e) => setForm({ ...form, waterMode: e.target.value as WaterMode })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              >
                <option value="meter">Theo đồng hồ (m³)</option>
                <option value="per_person">Khoán theo đầu người</option>
                <option value="fixed_room">Khoán theo phòng</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đơn giá nước (đ)
              </label>
              <input
                type="number"
                value={form.waterPrice}
                onChange={(e) => setForm({ ...form, waterPrice: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chỉ số điện hiện tại (kWh)
              </label>
              <input
                type="number"
                value={form.lastElectricIndex}
                onChange={(e) =>
                  setForm({ ...form, lastElectricIndex: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chỉ số nước hiện tại (m³)
              </label>
              <input
                type="number"
                value={form.lastWaterIndex}
                onChange={(e) =>
                  setForm({ ...form, lastWaterIndex: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
          </div>

          {/* Room custom services */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Phí dịch vụ riêng của phòng (tự đồng bộ vào Hợp đồng mẫu & Hóa đơn)
              </label>
              <button
                type="button"
                onClick={addService}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                + Thêm dịch vụ
              </button>
            </div>
            <div className="space-y-2">
              {form.services.map((sv) => (
                <div key={sv.id} className="flex gap-2 items-center">
                  <input
                    value={sv.name}
                    onChange={(e) => updateService(sv.id, { name: e.target.value })}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="number"
                    value={sv.amount}
                    onChange={(e) => updateService(sv.id, { amount: Number(e.target.value) || 0 })}
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                  <select
                    value={sv.unit}
                    onChange={(e) =>
                      updateService(sv.id, { unit: e.target.value as 'room' | 'person' })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="room">/phòng</option>
                    <option value="person">/người</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeService(sv.id)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú phòng</label>
            <textarea
              rows={2}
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
                <Trash2 className="w-4 h-4" /> Xóa phòng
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
                Lưu phòng
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------- Quick Check-In Modal (Full Party B + Contract) ----------------

const CheckInModal: React.FC<{
  room: Room;
  onClose: () => void;
  onConfirm: (contract: Contract, tenant: Tenant) => void;
}> = ({ room, onClose, onConfirm }) => {
  const today = getTodayIso();
  const nextYear = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<Tenant['gender']>('Nam');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [cccdNumber, setCccdNumber] = useState('');
  const [cccdIssueDate, setCccdIssueDate] = useState('');
  const [cccdIssuePlace, setCccdIssuePlace] = useState('Cục CS QLHC về TTXH');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [monthlyRent, setMonthlyRent] = useState(room.baseRent);
  const [depositAmount, setDepositAmount] = useState(room.baseRent);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(nextYear);
  const [numOccupants, setNumOccupants] = useState(1);
  const [paymentDay, setPaymentDay] = useState(5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const contractId = uid('ct');
    const contract: Contract = {
      id: contractId,
      roomId: room.id,
      startDate,
      endDate,
      monthlyRent,
      depositAmount,
      depositStatus: 'paid',
      paymentDay,
      numOccupants,
      status: 'active',
      customTerms: '',
      notes: '',
    };
    const tenant: Tenant = {
      id: uid('tn'),
      contractId,
      roomId: room.id,
      fullName: fullName.trim(),
      phone: phone.trim(),
      dob,
      gender,
      cccdNumber: cccdNumber.trim(),
      cccdIssueDate,
      cccdIssuePlace: cccdIssuePlace.trim() || 'Cục CS QLHC về TTXH',
      permanentAddress: permanentAddress.trim(),
      licensePlate: licensePlate.trim(),
      isRepresentative: true,
      cccdFrontUrl: '',
      cccdBackUrl: '',
      residenceStatus: 'unregistered',
      residenceStartDate: '',
      residenceExpiryDate: '',
      residenceNote: 'Mới nhận phòng — cần chụp CCCD và khai báo tạm trú.',
    };
    onConfirm(contract, tenant);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg text-slate-900">Nhận phòng {room.roomCode}</h3>
            <p className="text-xs text-slate-500">
              Điền thông tin Bên B & Hợp đồng (tự đồng bộ sang Hợp đồng mẫu & Tạm trú)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Họ tên Bên B (Đại diện ký HĐ) *
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Giới tính</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Tenant['gender'])}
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
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Số điện thoại
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xx xxx xxx"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Biển số xe</label>
              <input
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                placeholder="59X1-123.45"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số CCCD</label>
              <input
                value={cccdNumber}
                onChange={(e) => setCccdNumber(e.target.value)}
                placeholder="079xxxxxxxxx"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày cấp CCCD
              </label>
              <input
                type="date"
                value={cccdIssueDate}
                onChange={(e) => setCccdIssueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nơi cấp CCCD
              </label>
              <input
                value={cccdIssuePlace}
                onChange={(e) => setCccdIssuePlace(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hộ khẩu thường trú (theo CCCD)
              </label>
              <input
                value={permanentAddress}
                onChange={(e) => setPermanentAddress(e.target.value)}
                placeholder="Xã/Phường, Huyện/Quận, Tỉnh/TP..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Giá thuê (đ/tháng)
              </label>
              <input
                type="number"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tiền đặt cọc (đ)
              </label>
              <input
                type="number"
                value={depositAmount}
                onChange={(e) => setDepositAmount(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày bắt đầu</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày kết thúc
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số người ở</label>
              <input
                type="number"
                min={1}
                value={numOccupants}
                onChange={(e) => setNumOccupants(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày thu tiền hàng tháng
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={paymentDay}
                onChange={(e) =>
                  setPaymentDay(Math.min(31, Math.max(1, Number(e.target.value) || 5)))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
              />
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
              Xác nhận nhận phòng
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
