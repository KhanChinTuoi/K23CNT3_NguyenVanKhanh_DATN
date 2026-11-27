import React, { useState } from 'react';
import { Car, Search, Plus, Filter, X, ShieldAlert } from 'lucide-react';
import { Vehicle, VehicleType, User } from '../../types';

interface VehiclesViewProps {
  vehicles: Vehicle[];
  users: User[];
  onAddVehicle: (vehicle: Omit<Vehicle, 'id' | 'created_at'>) => void;
}

export const VehiclesView: React.FC<VehiclesViewProps> = ({
  vehicles,
  users,
  onAddVehicle,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form state
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('CAR_4_SEAT');
  const [brandModel, setBrandModel] = useState('');
  const [color, setColor] = useState('');
  const [userId, setUserId] = useState(users[2]?.id || users[0]?.id || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const normalizePlate = (plate: string) => {
    return plate.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  };

  const filteredVehicles = vehicles.filter((v) => {
    const matchSearch =
      v.plate_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.plate_normalized.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.owner_name && v.owner_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (v.brand_model && v.brand_model.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchType = typeFilter === 'ALL' || v.type === typeFilter;
    return matchSearch && matchType;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const norm = normalizePlate(plateNumber);
    if (!norm) {
      setErrorMsg('Biển số xe không hợp lệ.');
      return;
    }

    if (vehicles.some(v => v.plate_normalized === norm)) {
      setErrorMsg(`Biển số xe '${plateNumber}' (chuẩn hóa: ${norm}) đã tồn tại trong hệ thống!`);
      return;
    }

    const owner = users.find(u => u.id === userId);

    onAddVehicle({
      user_id: userId,
      plate_number: plateNumber.trim().toUpperCase(),
      plate_normalized: norm,
      type: vehicleType,
      brand_model: brandModel.trim() || undefined,
      color: color.trim() || undefined,
      owner_name: owner?.full_name || 'Khách hàng',
      owner_email: owner?.email,
    });

    setPlateNumber('');
    setBrandModel('');
    setColor('');
    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo biển số, chủ xe, dòng xe..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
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
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Đăng Ký Phương Tiện</span>
        </button>
      </div>

      {/* Vehicles Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Biển số hiển thị</th>
                <th className="py-3 px-4">Biển số chuẩn hóa</th>
                <th className="py-3 px-4">Loại xe</th>
                <th className="py-3 px-4">Chủ phương tiện</th>
                <th className="py-3 px-4">Hãng & Mẫu xe</th>
                <th className="py-3 px-4">Màu sắc</th>
                <th className="py-3 px-4">Ngày đăng ký</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredVehicles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                    Không tìm thấy phương tiện nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredVehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded border border-slate-300">
                        {v.plate_number}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-blue-600">
                      {v.plate_normalized}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {v.type === 'CAR_4_SEAT' ? 'Ô tô 4-5 chỗ' : v.type === 'CAR_7_SEAT' ? 'Ô tô 7 chỗ' : 'Xe máy'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{v.owner_name || 'Khách vãng lai'}</div>
                      <div className="text-[10px] text-slate-400">{v.owner_email || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{v.brand_model || '—'}</td>
                    <td className="py-3 px-4 text-slate-600">{v.color || '—'}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(v.created_at).toLocaleDateString('vi-VN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add Vehicle */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Đăng Ký Phương Tiện Mới</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Biển số xe * (Ví dụ: 30A-999.99)</label>
                <input
                  type="text"
                  required
                  placeholder="30A-999.99"
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold uppercase"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Chuẩn hóa tự động: <span className="font-mono text-blue-600 font-bold">{normalizePlate(plateNumber) || '...'}</span>
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loại phương tiện *</label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="CAR_4_SEAT">Ô tô 4-5 chỗ</option>
                  <option value="CAR_7_SEAT">Ô tô 7 chỗ / SUV</option>
                  <option value="MOTORBIKE">Xe máy</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chủ phương tiện *</label>
                <select
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hãng & Dòng xe</label>
                  <input
                    type="text"
                    placeholder="Mazda CX-5"
                    value={brandModel}
                    onChange={(e) => setBrandModel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Màu sơn xe</label>
                  <input
                    type="text"
                    placeholder="Đỏ Ruby"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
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
                  Lưu Phương Tiện
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
