import React, { useState } from 'react';
import { Building2, Plus, Edit2, Search, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { ParkingLot } from '../../types';

interface ParkingLotsViewProps {
  lots: ParkingLot[];
  onAddLot: (lot: Omit<ParkingLot, 'id'>) => void;
  onUpdateLotStatus: (lotId: string, status: ParkingLot['status']) => void;
}

export const ParkingLotsView: React.FC<ParkingLotsViewProps> = ({
  lots,
  onAddLot,
  onUpdateLotStatus,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotAddress, setNewLotAddress] = useState('');
  const [newLotCapacity, setNewLotCapacity] = useState(100);
  const [newLotDesc, setNewLotDesc] = useState('');

  const filteredLots = lots.filter(l => 
    l.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLotName.trim() || !newLotAddress.trim()) return;

    onAddLot({
      name: newLotName.trim(),
      address: newLotAddress.trim(),
      description: newLotDesc.trim(),
      total_capacity: Number(newLotCapacity),
      status: 'ACTIVE',
      available_slots: Number(newLotCapacity),
      created_at: new Date().toISOString(),
    });

    setNewLotName('');
    setNewLotAddress('');
    setNewLotDesc('');
    setNewLotCapacity(100);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm kiếm bãi đỗ theo tên hoặc địa chỉ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Bãi Đỗ Mới</span>
        </button>
      </div>

      {/* Grid of Parking Lots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredLots.map((lot) => (
          <div
            key={lot.id}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow transition space-y-4"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm leading-tight">{lot.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{lot.address}</p>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  lot.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {lot.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm ngừng'}
              </span>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              {lot.description || 'Không có mô tả chi tiết.'}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Tổng công suất:</span>
                <span className="font-bold text-slate-800 text-base">{lot.total_capacity} ô</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Chỗ trống khả dụng:</span>
                <span className="font-bold text-emerald-600 text-base">{lot.available_slots || 0} ô</span>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() =>
                  onUpdateLotStatus(lot.id, lot.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')
                }
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  lot.status === 'ACTIVE'
                    ? 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100'
                    : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {lot.status === 'ACTIVE' ? 'Tạm dừng hoạt động' : 'Kích hoạt lại'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Add Lot */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base">Thêm Bãi Đỗ Xe Mới</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tên bãi đỗ xe *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Bãi đỗ xe Trung tâm Vincom"
                  value={newLotName}
                  onChange={(e) => setNewLotName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Địa chỉ cụ thể *</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: 191 Bà Triệu, Hai Bà Trưng, Hà Nội"
                  value={newLotAddress}
                  onChange={(e) => setNewLotAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tổng sức chứa (ô đỗ) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newLotCapacity}
                  onChange={(e) => setNewLotCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mô tả hạ tầng & ghi chú</label>
                <textarea
                  rows={2}
                  placeholder="Ví dụ: Gồm 2 tầng hầm, trạm sạc điện, camera LPR"
                  value={newLotDesc}
                  onChange={(e) => setNewLotDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold rounded-lg cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm cursor-pointer"
                >
                  Lưu Bãi Đỗ Xe
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
