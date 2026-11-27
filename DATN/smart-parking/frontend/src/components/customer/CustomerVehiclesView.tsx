import React, { useState } from 'react';
import { Car, Plus, Trash2, ShieldCheck, X, AlertCircle, CalendarClock, Clock, QrCode, LogIn, LogOut } from 'lucide-react';
import { Vehicle, VehicleType, User, VehicleStateInfo, QRKind } from '../../types';

interface CustomerVehiclesViewProps {
  vehicles: Vehicle[];
  currentUser: User | null;
  vehicleStates?: Record<string, VehicleStateInfo>;
  onOpenQRModal: (code: string, title: string, subtitle: string, kind?: QRKind) => void;
  onAddVehicle: (newVehicle: Omit<Vehicle, 'id' | 'created_at'>) => void;
  onDeleteVehicle: (vehicleId: string) => void;
}

export const CustomerVehiclesView: React.FC<CustomerVehiclesViewProps> = ({
  vehicles,
  currentUser,
  vehicleStates = {},
  onOpenQRModal,
  onAddVehicle,
  onDeleteVehicle,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('CAR_4_SEAT');
  const [brandModel, setBrandModel] = useState('');
  const [color, setColor] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const normalizePlate = (plate: string) => {
    return plate.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const norm = normalizePlate(plateNumber);
    if (!norm) {
      setErrorMsg('Vui lòng nhập biển số xe hợp lệ.');
      return;
    }

    if (vehicles.some((v) => v.plate_normalized === norm)) {
      setErrorMsg(`Biển số xe '${plateNumber}' (chuẩn hóa: ${norm}) đã được đăng ký!`);
      return;
    }

    onAddVehicle({
      user_id: currentUser?.id || 'usr-cust',
      plate_number: plateNumber.trim().toUpperCase(),
      plate_normalized: norm,
      type: vehicleType,
      brand_model: brandModel.trim() || undefined,
      color: color.trim() || undefined,
      owner_name: currentUser?.full_name || 'Khách Hàng',
      owner_email: currentUser?.email,
    });

    setPlateNumber('');
    setBrandModel('');
    setColor('');
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Quản Lý Phương Tiện Cá Nhân
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Đăng ký biển số xe để hệ thống tự động nhận diện tại barrier và đặt chỗ nhanh
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center space-x-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Xe Mới</span>
        </button>
      </div>

      {/* VEHICLES GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehicles.length === 0 ? (
          <div className="col-span-full bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
            <Car className="w-12 h-12 mx-auto text-slate-300" />
            <h3 className="font-bold text-slate-800 text-sm">Chưa có phương tiện nào</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Hãy thêm biển số xe ô tô hoặc xe máy của bạn để bắt đầu đặt chỗ và gửi xe thuận tiện.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700"
            >
              + Đăng ký phương tiện đầu tiên
            </button>
          </div>
        ) : (
          vehicles.map((v) => {
            const liveStatus = vehicleStates[v.id]?.status ?? 'IDLE';
            const liveSlot = vehicleStates[v.id]?.slot_code;
            const liveSessionCode = vehicleStates[v.id]?.session_code;
            const liveReservation = vehicleStates[v.id]?.reservation;
            return (
            <div
              key={v.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 hover:shadow-sm transition"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                    <Car className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-mono font-extrabold text-base text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-300 inline-block">
                      {v.plate_number}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Chuẩn hóa: {v.plate_normalized}
                    </span>
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {v.type === 'CAR_4_SEAT' ? 'Ô tô 4 chỗ' : v.type === 'CAR_7_SEAT' ? 'Ô tô 7 chỗ' : 'Xe máy'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl text-xs space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span className="text-slate-400">Dòng xe:</span>
                  <span className="font-semibold text-slate-800">{v.brand_model || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Màu sơn:</span>
                  <span className="font-semibold text-slate-800">{v.color || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Ngày đăng ký:</span>
                  <span>{new Date(v.created_at).toLocaleDateString('vi-VN')}</span>
                </div>
              </div>

              {/* Nút QR theo từng bước nghiệp vụ */}
              {/* 1. PENDING → QR xác nhận đặt chỗ (xuất trình tại quầy để duyệt) */}
              {liveStatus === 'PENDING' && liveReservation && (
                <button
                  onClick={() =>
                    onOpenQRModal(
                      liveReservation.confirm_code || liveReservation.reservation_code,
                      `QR Xác Nhận Đặt Chỗ — ${v.plate_number}`,
                      `Ô đỗ: ${liveSlot || '—'} • Xuất trình tại quầy để duyệt đặt chỗ`,
                      'CONFIRM'
                    )
                  }
                  className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>QR Xác Nhận Đặt Chỗ</span>
                </button>
              )}

              {/* 2. CONFIRMED (đã duyệt tại quầy) → QR vào cổng */}
              {liveStatus === 'CONFIRMED' && liveReservation && (
                <button
                  onClick={() =>
                    onOpenQRModal(
                      liveReservation.entry_code || liveReservation.reservation_code,
                      `QR Vào Cổng — ${v.plate_number}`,
                      `Ô đỗ: ${liveSlot || '—'} • Quét mã tại barrier cổng vào để vào bãi`,
                      'ENTRY'
                    )
                  }
                  className="w-full py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Lấy QR Vào Cổng</span>
                </button>
              )}

              {/* 3. PARKED (đang gửi trong bãi) → QR rời cổng */}
              {liveStatus === 'PARKED' && liveSessionCode && (
                <button
                  onClick={() =>
                    onOpenQRModal(
                      liveSessionCode,
                      `QR Rời Cổng — ${v.plate_number}`,
                      `Ô đỗ: ${liveSlot || '—'} • Quét mã tại barrier cổng ra để rời bãi`,
                      'EXIT'
                    )
                  }
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Lấy QR Rời Cổng</span>
                </button>
              )}

              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                {liveStatus === 'PARKED' ? (
                  <span className="text-rose-700 font-semibold flex items-center space-x-1 text-[11px]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Đang gửi xe{liveSlot ? ` tại ô ${liveSlot}` : ''}</span>
                  </span>
                ) : liveStatus === 'CONFIRMED' ? (
                  <span className="text-sky-700 font-semibold flex items-center space-x-1 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Đã xác nhận giữ chỗ{liveSlot ? ` ô ${liveSlot}` : ''}</span>
                  </span>
                ) : liveStatus === 'PENDING' ? (
                  <span className="text-amber-700 font-semibold flex items-center space-x-1 text-[11px]">
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Chờ duyệt đặt chỗ{liveSlot ? ` ô ${liveSlot}` : ''}</span>
                  </span>
                ) : (
                  <span className="text-emerald-700 font-semibold flex items-center space-x-1 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Sẵn sàng đặt chỗ</span>
                  </span>
                )}
                <button
                  onClick={() => onDeleteVehicle(v.id)}
                  title="Xóa phương tiện"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* ADD VEHICLE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Thêm Phương Tiện Mới</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Biển số xe * (Ví dụ: 30A-123.45 hoặc 29V1-678.90)
                </label>
                <input
                  type="text"
                  required
                  placeholder="30A-123.45"
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold uppercase text-xs"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Tự động chuẩn hóa: <strong className="font-mono text-blue-700">{normalizePlate(plateNumber) || '...'}</strong>
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loại phương tiện *</label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs"
                >
                  <option value="CAR_4_SEAT">Ô tô con 4-5 chỗ</option>
                  <option value="CAR_7_SEAT">Ô tô 7 chỗ / SUV</option>
                  <option value="MOTORBIKE">Xe máy hai bánh</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hãng xe & Mẫu xe</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Mazda 3"
                    value={brandModel}
                    onChange={(e) => setBrandModel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Màu sơn xe</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Trắng"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm"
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
