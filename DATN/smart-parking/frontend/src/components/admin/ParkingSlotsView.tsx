import React, { useState } from 'react';
import { Grid3X3, Plus, Filter, Search, Car, AlertTriangle, CheckCircle2, Clock, X, Wrench, ShieldCheck } from 'lucide-react';
import { ParkingSlot, ParkingZone, SlotStatus, VehicleType } from '../../types';

interface ParkingSlotsViewProps {
  slots: ParkingSlot[];
  zones: ParkingZone[];
  onUpdateSlotStatus: (slotId: string, status: SlotStatus) => void;
  onAddSlot: (slot: Omit<ParkingSlot, 'id'>) => void;
}

export const ParkingSlotsView: React.FC<ParkingSlotsViewProps> = ({
  slots,
  zones,
  onUpdateSlotStatus,
  onAddSlot,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New slot form
  const [newCode, setNewCode] = useState('');
  const [newZoneId, setNewZoneId] = useState(zones[0]?.id || '');
  const [newVehicleType, setNewVehicleType] = useState<VehicleType>('CAR_4_SEAT');

  const filteredSlots = slots.filter((slot) => {
    const matchSearch =
      slot.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (slot.current_plate_number && slot.current_plate_number.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchStatus = statusFilter === 'ALL' || slot.status === statusFilter;
    const matchType = typeFilter === 'ALL' || slot.vehicle_type === typeFilter;
    return matchSearch && matchStatus && matchType;
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    const targetZone = zones.find(z => z.id === newZoneId);
    onAddSlot({
      zone_id: newZoneId,
      code: newCode.trim().toUpperCase(),
      vehicle_type: newVehicleType,
      status: 'AVAILABLE',
      zone_name: targetZone?.name || 'Khu A',
    });
    setNewCode('');
    setIsAddModalOpen(false);
  };

  const getVehicleTypeLabel = (type: VehicleType) => {
    switch (type) {
      case 'CAR_4_SEAT': return 'Ô tô 4-5 chỗ';
      case 'CAR_7_SEAT': return 'Ô tô 7 chỗ / SUV';
      case 'MOTORBIKE': return 'Xe máy';
    }
  };

  return (
    <div className="space-y-6">
      {/* Control & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo mã ô (A-01) hoặc biển số xe..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="AVAILABLE">Chỗ trống (AVAILABLE)</option>
              <option value="OCCUPIED">Có xe đỗ (OCCUPIED)</option>
              <option value="PENDING">Chờ duyệt (PENDING)</option>
              <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
              <option value="MAINTENANCE">Bảo trì (MAINTENANCE)</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="ALL">Tất cả loại xe</option>
              <option value="CAR_4_SEAT">Ô tô 4 chỗ</option>
              <option value="CAR_7_SEAT">Ô tô 7 chỗ</option>
              <option value="MOTORBIKE">Xe máy</option>
            </select>

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center space-x-1 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Ô Đỗ</span>
            </button>
          </div>
        </div>

        {/* Status quick summary */}
        <div className="flex flex-wrap gap-2 text-xs pt-2 border-t border-slate-100">
          <span className="text-slate-500">Hiển thị {filteredSlots.length}/{slots.length} ô đỗ</span>
        </div>
      </div>

      {/* Slots Visual Matrix Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {filteredSlots.map((slot) => {
          let cardStyle = '';
          let badgeStyle = '';
          let statusText = '';

          if (slot.status === 'AVAILABLE') {
            cardStyle = 'bg-white border-emerald-300 hover:border-emerald-500 hover:shadow-emerald-100';
            badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            statusText = 'Trống';
          } else if (slot.status === 'OCCUPIED') {
            cardStyle = 'bg-rose-50/40 border-rose-300 hover:border-rose-500 hover:shadow-rose-100';
            badgeStyle = 'bg-rose-100 text-rose-800 border-rose-200';
            statusText = 'Có xe đỗ';
          } else if (slot.status === 'PENDING') {
            cardStyle = 'bg-amber-50/40 border-amber-300 hover:border-amber-500 hover:shadow-amber-100';
            badgeStyle = 'bg-amber-100 text-amber-800 border-amber-200';
            statusText = 'Chờ duyệt';
          } else if (slot.status === 'CONFIRMED') {
            cardStyle = 'bg-sky-50/40 border-sky-300 hover:border-sky-500 hover:shadow-sky-100';
            badgeStyle = 'bg-sky-100 text-sky-800 border-sky-200';
            statusText = 'Đã xác nhận';
          } else {
            cardStyle = 'bg-slate-100 border-slate-300 hover:border-slate-400';
            badgeStyle = 'bg-slate-200 text-slate-700 border-slate-300';
            statusText = 'Bảo trì';
          }

          return (
            <div
              key={slot.id}
              onClick={() => setSelectedSlot(slot)}
              className={`p-3.5 rounded-xl border shadow-xs transition cursor-pointer flex flex-col justify-between h-32 ${cardStyle}`}
            >
              <div className="flex items-start justify-between">
                <span className="text-base font-extrabold font-mono text-slate-900 tracking-tight">
                  {slot.code}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeStyle}`}>
                  {statusText}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-medium text-slate-600 truncate">
                  {slot.zone_name || 'Khu vực'}
                </p>
                <p className="text-[10px] text-slate-400">
                  {getVehicleTypeLabel(slot.vehicle_type)}
                </p>
              </div>

              <div className="pt-1.5 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                {slot.current_plate_number ? (
                  <span className="font-mono font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                    {slot.current_plate_number}
                  </span>
                ) : (
                  <span className="text-slate-400 italic">Không có xe</span>
                )}
                <span className="text-[10px] text-blue-600 font-semibold hover:underline">Chi tiết →</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Drawer / Modal Inspect Slot Details */}
      {selectedSlot && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Grid3X3 className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  Chi tiết Vị trí Ô đỗ: <span className="font-mono">{selectedSlot.code}</span>
                </h3>
              </div>
              <button onClick={() => setSelectedSlot(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Mã ô đỗ:</span>
                <span className="font-bold font-mono text-slate-900 text-sm">{selectedSlot.code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Khu vực:</span>
                <span className="font-semibold text-slate-800">{selectedSlot.zone_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Loại xe phục vụ:</span>
                <span className="font-semibold text-slate-800">{getVehicleTypeLabel(selectedSlot.vehicle_type)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Trạng thái hiện tại:</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  selectedSlot.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' :
                  selectedSlot.status === 'OCCUPIED' ? 'bg-rose-100 text-rose-800' :
                  selectedSlot.status === 'PENDING' ? 'bg-amber-100 text-amber-800' :
                  selectedSlot.status === 'CONFIRMED' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-800'
                }`}>
                  {selectedSlot.status === 'AVAILABLE' ? 'Trống' :
                   selectedSlot.status === 'OCCUPIED' ? 'Có xe đỗ' :
                   selectedSlot.status === 'PENDING' ? 'Chờ duyệt' :
                   selectedSlot.status === 'CONFIRMED' ? 'Đã xác nhận' : 'Bảo trì'}
                </span>
              </div>
              {selectedSlot.current_plate_number && (
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-500">Biển số đang đỗ:</span>
                  <span className="font-bold font-mono text-blue-700">{selectedSlot.current_plate_number}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <p className="font-semibold text-slate-700">Điều chỉnh trạng thái kỹ thuật (Thao tác quản trị):</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    onUpdateSlotStatus(selectedSlot.id, 'AVAILABLE');
                    setSelectedSlot(null);
                  }}
                  className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 font-semibold rounded-lg flex items-center justify-center space-x-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Giải phóng (Trống)</span>
                </button>

                <button
                  onClick={() => {
                    onUpdateSlotStatus(selectedSlot.id, 'MAINTENANCE');
                    setSelectedSlot(null);
                  }}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-semibold rounded-lg flex items-center justify-center space-x-1"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Đánh dấu Bảo trì</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedSlot(null)}
                className="px-4 py-2 bg-slate-200 text-slate-700 font-semibold rounded-lg hover:bg-slate-300"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Add Slot */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Thêm Ô Đỗ Mới</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mã ô đỗ * (Ví dụ: A-06, B-04)</label>
                <input
                  type="text"
                  required
                  placeholder="A-06"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Khu vực *</label>
                <select
                  value={newZoneId}
                  onChange={(e) => setNewZoneId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loại phương tiện tiếp nhận *</label>
                <select
                  value={newVehicleType}
                  onChange={(e) => setNewVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="CAR_4_SEAT">Ô tô 4-5 chỗ</option>
                  <option value="CAR_7_SEAT">Ô tô 7 chỗ / SUV</option>
                  <option value="MOTORBIKE">Xe máy</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
                >
                  Tạo Ô Đỗ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
