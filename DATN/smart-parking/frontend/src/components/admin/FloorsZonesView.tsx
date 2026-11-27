import React, { useState } from 'react';
import { Layers, Plus, X, Building2, MapPin, CheckCircle2 } from 'lucide-react';
import { ParkingFloor, ParkingZone, ParkingSlot } from '../../types';

interface FloorsZonesViewProps {
  floors: ParkingFloor[];
  zones: ParkingZone[];
  slots: ParkingSlot[];
  onAddFloor: (floor: Omit<ParkingFloor, 'id'>) => void;
  onAddZone: (zone: Omit<ParkingZone, 'id'>) => void;
}

export const FloorsZonesView: React.FC<FloorsZonesViewProps> = ({
  floors,
  zones,
  slots,
  onAddFloor,
  onAddZone,
}) => {
  const [isFloorModalOpen, setIsFloorModalOpen] = useState(false);
  const [isZoneModalOpen, setIsZoneModalOpen] = useState(false);

  // New floor form state
  const [floorName, setFloorName] = useState('');
  const [floorNumber, setFloorNumber] = useState(-1);

  // New zone form state
  const [zoneName, setZoneName] = useState('');
  const [zoneFloorId, setZoneFloorId] = useState(floors[0]?.id || '');
  const [zoneDesc, setZoneDesc] = useState('');

  const handleAddFloorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!floorName.trim()) return;
    onAddFloor({
      parking_lot_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      name: floorName.trim(),
      floor_number: Number(floorNumber),
      status: 'ACTIVE',
    });
    setFloorName('');
    setIsFloorModalOpen(false);
  };

  const handleAddZoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim() || !zoneFloorId) return;
    onAddZone({
      floor_id: zoneFloorId,
      name: zoneName.trim(),
      description: zoneDesc.trim(),
    });
    setZoneName('');
    setZoneDesc('');
    setIsZoneModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Phân cấp Cấu trúc Bãi đỗ (Tầng hầm & Phân khu)
          </h2>
          <p className="text-xs text-slate-500">Quản lý không gian đỗ xe theo từng tầng và khu vực kỹ thuật</p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsFloorModalOpen(true)}
            className="flex items-center space-x-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-300 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Tầng</span>
          </button>
          <button
            onClick={() => setIsZoneModalOpen(true)}
            className="flex items-center space-x-1 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Khu Vực (Zone)</span>
          </button>
        </div>
      </div>

      {/* Floors Accordion / Hierarchy Cards */}
      <div className="space-y-6">
        {floors.map((floor) => {
          const floorZones = zones.filter((z) => z.floor_id === floor.id);
          const floorSlots = slots.filter((s) => s.floor_name?.includes(floor.name) || floorZones.some(fz => fz.name === s.zone_name));

          return (
            <div
              key={floor.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
            >
              {/* Floor Header */}
              <div className="bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-xs">
                    {floor.floor_number}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm tracking-tight">{floor.name}</h3>
                    <p className="text-[11px] text-slate-400">
                      Mức sàn: {floor.floor_number > 0 ? `Tầng nổi +${floor.floor_number}` : `Tầng hầm ${floor.floor_number}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-4 text-xs">
                  <span className="text-slate-300">
                    <strong className="text-white">{floorZones.length}</strong> khu vực
                  </span>
                  <span className="text-slate-300">
                    <strong className="text-emerald-400">
                      {floorSlots.filter((s) => s.status === 'AVAILABLE').length}
                    </strong>
                    /{floorSlots.length} ô khả dụng
                  </span>
                </div>
              </div>

              {/* Zones in this floor */}
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/50">
                {floorZones.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">Chưa có khu vực nào thuộc tầng này.</p>
                ) : (
                  floorZones.map((zone) => {
                    const zoneSlots = slots.filter((s) => s.zone_id === zone.id || s.zone_name === zone.name);
                    const availCount = zoneSlots.filter((s) => s.status === 'AVAILABLE').length;
                    const occCount = zoneSlots.filter((s) => s.status === 'OCCUPIED').length;

                    return (
                      <div
                        key={zone.id}
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2.5"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                            <h4 className="font-bold text-slate-900 text-xs">{zone.name}</h4>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {zoneSlots.length} Ô đỗ
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500">{zone.description || 'Chưa có ghi chú'}</p>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                          <span className="text-emerald-700 font-semibold flex items-center space-x-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span>Trống: {availCount}</span>
                          </span>
                          <span className="text-rose-700 font-semibold flex items-center space-x-1">
                            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                            <span>Đang đỗ: {occCount}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Add Floor */}
      {isFloorModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Thêm Tầng Đỗ Xe</h3>
              <button onClick={() => setIsFloorModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddFloorSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên tầng *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Tầng Hầm B3"
                  value={floorName}
                  onChange={(e) => setFloorName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Số thứ tự sàn (Tầng hầm nhập số âm) *</label>
                <input
                  type="number"
                  required
                  placeholder="-1, -2, -3 hoặc 1, 2"
                  value={floorNumber}
                  onChange={(e) => setFloorNumber(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFloorModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
                >
                  Lưu Tầng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Zone */}
      {isZoneModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Thêm Khu Vực (Zone)</h3>
              <button onClick={() => setIsZoneModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddZoneSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chọn Tầng trực thuộc *</label>
                <select
                  value={zoneFloorId}
                  onChange={(e) => setZoneFloorId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {floors.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.floor_number > 0 ? `+${f.floor_number}` : f.floor_number})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên Khu Vực *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Khu E - Xe Máy Điện"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mô tả đặc điểm</label>
                <textarea
                  rows={2}
                  placeholder="Dành riêng cho xe điện có ổ cắm sạc..."
                  value={zoneDesc}
                  onChange={(e) => setZoneDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsZoneModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
                >
                  Lưu Khu Vực
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
