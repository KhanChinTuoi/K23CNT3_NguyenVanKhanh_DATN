import React, { useState } from 'react';
import { 
  Grid3X3, CalendarClock, Car, CheckCircle2, Clock, 
  AlertTriangle, ShieldCheck, QrCode, X, ArrowRight, Info
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  ParkingSlot, Vehicle, Reservation, PricingRule, 
  VehicleType, VehicleStateInfo 
} from '../../types';

interface CustomerBookingViewProps {
  slots: ParkingSlot[];
  myVehicles: Vehicle[];
  pricingRules: PricingRule[];
  existingReservations: Reservation[];
  vehicleStates?: Record<string, VehicleStateInfo>;
  onConfirmBooking: (bookingData: {
    reservation_code: string;
    confirm_code: string;
    entry_code: string;
    slot_id: string;
    vehicle_id: string;
    plate_number: string;
    start_at: string;
    end_at: string;
    slot_code: string;
  }) => void;
  onOpenQRModal: (code: string, title: string, subtitle: string) => void;
}

export const CustomerBookingView: React.FC<CustomerBookingViewProps> = ({
  slots,
  myVehicles,
  pricingRules,
  existingReservations,
  vehicleStates = {},
  onConfirmBooking,
  onOpenQRModal,
}) => {
  const [selectedFloor, setSelectedFloor] = useState<'B1' | 'B2'>('B1');
  const [selectedType, setSelectedType] = useState<VehicleType | 'ALL'>('ALL');
  const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null);

  // Booking Form State
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(myVehicles[0]?.id || '');
  
  // Format current datetime + 30 mins
  const getDefaultStartTime = () => {
    const d = new Date(Date.now() + 30 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const getDefaultEndTime = () => {
    const d = new Date(Date.now() + 150 * 60 * 1000); // 2 hours later
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const [startTime, setStartTime] = useState<string>(getDefaultStartTime);
  const [endTime, setEndTime] = useState<string>(getDefaultEndTime);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [createdReservation, setCreatedReservation] = useState<Reservation | null>(null);

  // Filter slots for active floor & vehicle type
  const floorSlots = slots.filter((slot) => {
    const isB1 = slot.floor_name?.includes('B1') || slot.code.startsWith('A') || slot.code.startsWith('B');
    const matchesFloor = selectedFloor === 'B1' ? isB1 : !isB1;
    const matchesType = selectedType === 'ALL' || slot.vehicle_type === selectedType;
    return matchesFloor && matchesType;
  });

  const selectedVehicle = myVehicles.find((v) => v.id === selectedVehicleId) || myVehicles[0];

  // Trạng thái đặt chỗ hiện tại của xe đang chọn (đồng bộ với hệ thống)
  const selectedVehicleState = selectedVehicle ? vehicleStates[selectedVehicle.id] : undefined;
  const isSelectedVehicleBusy = !!selectedVehicleState && selectedVehicleState.status !== 'IDLE';

  // Fee estimation
  const startMs = new Date(startTime).getTime();
  const endMs = new Date(endTime).getTime();
  const durationHours = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60)));
  const matchingRule = pricingRules.find(
    (r) => r.vehicle_type === (selectedSlot ? selectedSlot.vehicle_type : selectedVehicle?.type || 'CAR_4_SEAT')
  ) || pricingRules[0];
  const estimatedCost = durationHours * (matchingRule ? matchingRule.rate : 20000);

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  // Check temporal GiST overlap against existing reservations
  const checkConflict = (slotId: string, startIso: string, endIso: string): boolean => {
    const reqStart = new Date(startIso).getTime();
    const reqEnd = new Date(endIso).getTime();

    return existingReservations.some((r) => {
      if (r.slot_id !== slotId) return false;
      if (r.status !== 'CONFIRMED' && r.status !== 'PENDING') return false;
      const resStart = new Date(r.start_at).getTime();
      const resEnd = new Date(r.end_at).getTime();
      // Overlap formula: (start1 < end2) AND (end1 > start2)
      return reqStart < resEnd && reqEnd > resStart;
    });
  };

  const handleSlotClick = (slot: ParkingSlot) => {
    if (slot.status !== 'AVAILABLE') return;
    setSelectedSlot(slot);
    setConflictError(null);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictError(null);

    if (!selectedSlot) {
      setConflictError('Vui lòng click chọn một ô đỗ xe còn trống trên sơ đồ.');
      return;
    }

    // Mỗi xe chỉ được giữ 1 chỗ: phải hủy đặt chỗ / ra khỏi cổng trước khi đặt ô khác
    if (isSelectedVehicleBusy && selectedVehicleState) {
      setConflictError(
        selectedVehicleState.status === 'PARKED'
          ? `Xe ${selectedVehicle?.plate_number} đang có phiên gửi xe chưa kết thúc tại ô ${selectedVehicleState.slot_code || '—'}. Vui lòng hoàn tất ra cổng trước khi đặt ô khác.`
          : `Xe ${selectedVehicle?.plate_number} đang giữ chỗ tại ô ${selectedVehicleState.slot_code || '—'}. Vui lòng hủy lượt đặt chỗ hiện tại trước khi đặt ô khác.`
      );
      return;
    }

    if (startMs >= endMs) {
      setConflictError('Thời gian kết thúc phải lớn hơn thời gian bắt đầu.');
      return;
    }

    if (startMs < Date.now() - 5 * 60 * 1000) {
      setConflictError('Thời gian bắt đầu đặt chỗ phải ở thời điểm tương lai.');
      return;
    }

    // Vehicle type compatibility check
    if (selectedVehicle && selectedVehicle.type !== selectedSlot.vehicle_type) {
      setConflictError(
        `Loại xe của bạn (${selectedVehicle.type}) không tương thích với ô đỗ loại ${selectedSlot.vehicle_type}. Vui lòng chọn ô khác!`
      );
      return;
    }

    // Check GiST temporal conflict
    const hasConflict = checkConflict(selectedSlot.id, startTime, endTime);
    if (hasConflict) {
      setConflictError(
        `Xung đột đặt chỗ: Ô đỗ ${selectedSlot.code} đã có khách hàng khác giữ chỗ trong khung giờ này. Vui lòng chọn ô đỗ khác hoặc đổi giờ!`
      );
      return;
    }

    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rnd = Math.floor(1000 + Math.random() * 9000);
    const rsvCode = 'RSV-' + datePart + '-' + rnd;
    // QR xác nhận đặt chỗ (xuất trình tại quầy để duyệt) + QR vào cổng (quét tại barrier vào)
    const confirmCode = 'RCF-' + datePart + '-' + rnd;
    const entryCode = 'REN-' + datePart + '-' + rnd;
    const deadline = new Date(new Date(startTime).getTime() + 15 * 60 * 1000).toISOString();

    const newRes: Reservation = {
      id: 'rsv-' + Date.now(),
      reservation_code: rsvCode,
      confirm_code: confirmCode,
      entry_code: entryCode,
      user_id: selectedVehicle?.user_id || 'usr-cust',
      vehicle_id: selectedVehicle?.id || 'veh-cust',
      slot_id: selectedSlot.id,
      start_at: new Date(startTime).toISOString(),
      end_at: new Date(endTime).toISOString(),
      check_in_deadline: deadline,
      // Khách vừa đặt → chờ nhân viên tra cứu & duyệt mã đặt trước (ô ở trạng thái PENDING)
      status: 'PENDING',
      user_name: selectedVehicle?.owner_name || 'Khách Hàng',
      plate_number: selectedVehicle?.plate_number || '30A-888.88',
      slot_code: selectedSlot.code,
      created_at: new Date().toISOString(),
    };

    onConfirmBooking({
      reservation_code: rsvCode,
      confirm_code: confirmCode,
      entry_code: entryCode,
      slot_id: selectedSlot.id,
      vehicle_id: selectedVehicle?.id || '',
      plate_number: selectedVehicle?.plate_number || '30A-888.88',
      start_at: new Date(startTime).toISOString(),
      end_at: new Date(endTime).toISOString(),
      slot_code: selectedSlot.code,
    });

    setCreatedReservation(newRes);
    setIsSuccessModalOpen(true);
    setSelectedSlot(null);
  };

  return (
    <div className="space-y-6">
      {/* HEADER BANNER */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Sơ Đồ Bãi Đỗ Xe & Đặt Chỗ Trực Tuyến
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chọn tầng hầm, chọn ô đỗ trống màu xanh lá và hoàn tất giữ chỗ chỉ trong 1 phút
          </p>
        </div>

        {/* Floor Switcher */}
        <div className="flex items-center space-x-2">
          <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              onClick={() => {
                setSelectedFloor('B1');
                setSelectedSlot(null);
              }}
              className={`px-4 py-2 rounded-lg transition cursor-pointer ${
                selectedFloor === 'B1' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tầng Hầm B1
            </button>
            <button
              onClick={() => {
                setSelectedFloor('B2');
                setSelectedSlot(null);
              }}
              className={`px-4 py-2 rounded-lg transition cursor-pointer ${
                selectedFloor === 'B2' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tầng Hầm B2
            </button>
          </div>
        </div>
      </div>

      {/* 2-COLUMN LAYOUT: MAP GRID + BOOKING FORM */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT (2 cols): INTERACTIVE SLOT MAP */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                <span>Sơ đồ ô đỗ {selectedFloor === 'B1' ? 'Tầng Hầm B1' : 'Tầng Hầm B2'}</span>
                <span className="text-xs text-slate-400 font-normal">
                  ({floorSlots.filter((s) => s.status === 'AVAILABLE').length} ô trống)
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">
                {selectedFloor === 'B1'
                  ? 'Khu A dành cho Ô tô 4 chỗ • Khu B dành cho Xe máy'
                  : 'Khu C dành cho Ô tô 7 chỗ & SUV • Khu D dành cho Trạm sạc điện'}
              </p>
            </div>

            {/* Filter by vehicle type */}
            <div className="flex items-center space-x-1 text-xs">
              <span className="text-slate-400 text-[11px]">Lọc xe:</span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as any)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-slate-700 font-medium text-xs focus:ring-1 focus:ring-blue-500"
              >
                <option value="ALL">Tất cả xe</option>
                <option value="CAR_4_SEAT">Ô tô 4-5 chỗ</option>
                <option value="CAR_7_SEAT">Ô tô 7 chỗ / SUV</option>
                <option value="MOTORBIKE">Xe máy</option>
              </select>
            </div>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 rounded-xl text-xs border border-slate-100">
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block"></span>
              <span className="font-semibold text-slate-700">Chỗ trống (Có thể đặt)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-rose-500 inline-block"></span>
              <span className="font-semibold text-slate-700">Đang có xe đỗ</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block"></span>
              <span className="font-semibold text-slate-700">Đang chờ duyệt</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-sky-500 inline-block"></span>
              <span className="font-semibold text-slate-700">Đã xác nhận giữ chỗ</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-slate-400 inline-block"></span>
              <span className="font-semibold text-slate-700">Bảo trì</span>
            </div>
          </div>

          {/* Interactive Parking Slot Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-2">
            {floorSlots.map((slot) => {
              const isSelected = selectedSlot?.id === slot.id;
              const isAvail = slot.status === 'AVAILABLE';

              let style = '';
              if (isSelected) {
                style = 'ring-2 ring-blue-600 bg-blue-50 border-blue-500 shadow-md';
              } else if (slot.status === 'AVAILABLE') {
                style = 'bg-white border-emerald-300 hover:border-emerald-500 hover:bg-emerald-50/40 cursor-pointer';
              } else if (slot.status === 'OCCUPIED') {
                style = 'bg-rose-50/40 border-rose-200 text-rose-800 opacity-80 cursor-not-allowed';
              } else if (slot.status === 'PENDING') {
                style = 'bg-amber-50/40 border-amber-200 text-amber-800 opacity-80 cursor-not-allowed';
              } else if (slot.status === 'CONFIRMED') {
                style = 'bg-sky-50/40 border-sky-200 text-sky-800 opacity-80 cursor-not-allowed';
              } else {
                style = 'bg-slate-100 border-slate-300 text-slate-500 opacity-60 cursor-not-allowed';
              }

              return (
                <div
                  key={slot.id}
                  onClick={() => handleSlotClick(slot)}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between h-28 relative ${style}`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-base font-extrabold font-mono text-slate-900 tracking-tight">
                      {slot.code}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        slot.status === 'AVAILABLE'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : slot.status === 'OCCUPIED'
                          ? 'bg-rose-100 text-rose-700 border-rose-200'
                          : slot.status === 'PENDING'
                          ? 'bg-amber-100 text-amber-700 border-amber-200'
                          : slot.status === 'CONFIRMED'
                          ? 'bg-sky-100 text-sky-700 border-sky-200'
                          : 'bg-slate-200 text-slate-600 border-slate-300'
                      }`}
                    >
                      {slot.status === 'AVAILABLE'
                        ? 'Trống'
                        : slot.status === 'OCCUPIED'
                        ? 'Có xe'
                        : slot.status === 'PENDING'
                        ? 'Chờ duyệt'
                        : slot.status === 'CONFIRMED'
                        ? 'Đã xác nhận'
                        : 'Khóa'}
                    </span>
                  </div>

                  <div className="text-[11px] font-medium text-slate-600 truncate">
                    {slot.vehicle_type === 'CAR_4_SEAT'
                      ? 'Ô tô 4-5 chỗ'
                      : slot.vehicle_type === 'CAR_7_SEAT'
                      ? 'Ô tô 7 chỗ / SUV'
                      : 'Xe máy'}
                  </div>

                  <div className="pt-1 border-t border-slate-100 text-[10px] flex items-center justify-between">
                    {isSelected ? (
                      <span className="text-blue-700 font-bold flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3 text-blue-600" />
                        <span>Đã chọn ô này</span>
                      </span>
                    ) : isAvail ? (
                      <span className="text-emerald-700 font-semibold">Click để chọn →</span>
                    ) : (
                      <span className="text-slate-400">Không khả dụng</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-xs text-blue-800 flex items-start space-x-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>Cam kết không đè lịch:</strong> Vị trí đỗ bạn đặt sẽ được khóa ngay trên hệ thống. Nhân viên tại cổng sẽ đối chiếu mã QR đặt chỗ khi xe bạn đến để mở barrier tự động.
            </span>
          </div>
        </div>

        {/* RIGHT (1 col): BOOKING FORM */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <form onSubmit={handleSubmitBooking} className="space-y-4 text-xs">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Thông Tin Đặt Chỗ</h3>
              <p className="text-slate-500 text-[11px]">Bước cuối cùng để xác nhận đặt chỗ</p>
            </div>

            {/* Selected slot indicator */}
            <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/40 space-y-1">
              <span className="text-slate-500 text-[11px] block">Vị trí ô đỗ đang chọn:</span>
              {selectedSlot ? (
                <div className="flex items-center justify-between">
                  <span className="text-xl font-extrabold font-mono text-blue-800">
                    Ô {selectedSlot.code}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                    {selectedSlot.zone_name || selectedFloor}
                  </span>
                </div>
              ) : (
                <p className="text-amber-700 font-semibold italic text-[11px]">
                  ← Hãy click vào 1 ô đỗ trống màu xanh lá trên sơ đồ
                </p>
              )}
            </div>

            {/* Conflict Error Notification */}
            {conflictError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="text-[11px] leading-tight">{conflictError}</span>
              </div>
            )}

            {/* Vehicle Selection */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phương tiện của bạn *</label>
              {myVehicles.length > 0 ? (
                <select
                  value={selectedVehicleId}
                  onChange={(e) => {
                    setSelectedVehicleId(e.target.value);
                    setConflictError(null);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-mono font-medium text-xs"
                >
                  {myVehicles.map((v) => {
                    const st = vehicleStates[v.id];
                    const suffix =
                      st?.status === 'PARKED'
                        ? ' — Đang gửi xe'
                        : st?.status === 'CONFIRMED'
                        ? ' — Đã xác nhận giữ chỗ'
                        : st?.status === 'PENDING'
                        ? ' — Đang chờ duyệt'
                        : '';
                    return (
                      <option key={v.id} value={v.id}>
                        {v.plate_number} — {v.brand_model || v.type}{suffix}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <p className="text-rose-600 font-medium">Bạn chưa đăng ký xe nào. Hãy thêm xe trước!</p>
              )}

              {/* Cảnh báo xe đã có lượt đặt chỗ/phiên gửi hoạt động */}
              {isSelectedVehicleBusy && selectedVehicleState && (
                <div className="mt-2 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-[11px] leading-tight">
                    {selectedVehicleState.status === 'PARKED' ? (
                      <>
                        Xe <strong className="font-mono">{selectedVehicle?.plate_number}</strong> đang có phiên gửi xe
                        chưa kết thúc tại ô <strong className="font-mono">{selectedVehicleState.slot_code || '—'}</strong>.
                        Vui lòng cho xe ra khỏi cổng trước khi đặt chỗ mới.
                      </>
                    ) : selectedVehicleState.status === 'PENDING' ? (
                      <>
                        Xe <strong className="font-mono">{selectedVehicle?.plate_number}</strong> đang có lượt đặt chỗ tại ô{' '}
                        <strong className="font-mono">{selectedVehicleState.slot_code || '—'}</strong> đang chờ nhân viên
                        duyệt mã. Mỗi xe chỉ được giữ 1 ô — hãy hủy lượt đặt chỗ hiện tại trước khi đặt ô khác.
                      </>
                    ) : (
                      <>
                        Xe <strong className="font-mono">{selectedVehicle?.plate_number}</strong> đã xác nhận giữ chỗ tại ô{' '}
                        <strong className="font-mono">{selectedVehicleState.slot_code || '—'}</strong>. Mỗi xe chỉ được
                        giữ 1 ô — hãy hủy lượt đặt chỗ hiện tại trước khi đặt ô khác.
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>

            {/* Time Selection */}
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Thời gian dự kiến đến *</label>
                <input
                  type="datetime-local"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Thời gian dự kiến rời bãi *</label>
                <input
                  type="datetime-local"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                />
              </div>
            </div>

            {/* Cost and Deadline Summary */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Thời lượng đặt:</span>
                <span className="font-semibold text-slate-800">{durationHours} giờ</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Ước tính phí:</span>
                <span className="font-bold text-slate-900">{formatVND(estimatedCost)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200">
                <span className="text-slate-500">Thời hạn check-in:</span>
                <span className="font-bold text-amber-700">+15 phút sau giờ hẹn</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={!selectedSlot || isSelectedVehicleBusy}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              <span>Xác Nhận Đặt Chỗ Ngay</span>
            </button>
          </form>

          <p className="text-[11px] text-slate-400 text-center mt-3">
            Hủy miễn phí trước 30 phút theo chính sách bãi xe
          </p>
        </div>
      </div>

      {/* SUCCESS CONFIRMATION MODAL WITH QR DEMO */}
      {isSuccessModalOpen && createdReservation && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="font-extrabold text-slate-900 text-base">
                Đã Gửi Yêu Cầu Đặt Chỗ!
              </h3>
              <p className="text-slate-500 text-xs mt-1">
                Ô đỗ đang ở trạng thái <strong className="text-amber-700">Đang xác nhận</strong> — hãy mang mã QR bên
                dưới ra quầy để nhân viên duyệt
              </p>
            </div>

            {/* QR xác nhận đặt chỗ (QR1) */}
            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 space-y-2">
              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                QR XÁC NHẬN ĐẶT CHỖ
              </span>
              <div className="w-36 h-36 bg-white p-2 mx-auto rounded-lg border border-slate-300 flex items-center justify-center shadow-xs">
                <QRCodeSVG
                  value={createdReservation.confirm_code || createdReservation.reservation_code}
                  size={116}
                  level="M"
                  marginSize={1}
                  title={`Mã QR xác nhận đặt chỗ: ${createdReservation.confirm_code || createdReservation.reservation_code}`}
                />
              </div>
              <span className="font-mono font-extrabold text-amber-800 text-sm block">
                {createdReservation.confirm_code || createdReservation.reservation_code}
              </span>
              <p className="text-[11px] text-slate-600">
                Xuất trình mã này tại quầy để được <strong>tra cứu &amp; duyệt</strong> đặt chỗ
              </p>
            </div>

            <div className="text-left bg-slate-50 p-3 rounded-lg space-y-1 text-slate-600">
              <div className="flex justify-between">
                <span>Vị trí ô đỗ:</span>
                <strong className="text-slate-900">Ô {createdReservation.slot_code}</strong>
              </div>
              <div className="flex justify-between">
                <span>Biển số xe:</span>
                <strong className="font-mono text-slate-900">{createdReservation.plate_number}</strong>
              </div>
              <div className="flex justify-between">
                <span>Hạn có mặt:</span>
                <strong className="text-amber-700">
                  {new Date(createdReservation.check_in_deadline || '').toLocaleTimeString('vi-VN')}
                </strong>
              </div>
            </div>

            {/* 3 bước dùng mã QR */}
            <div className="text-left bg-slate-50 p-3 rounded-lg space-y-1.5 text-[11px] text-slate-600 border border-slate-200">
              <p className="font-bold text-slate-700">Luồng sử dụng mã QR:</p>
              <p>1. <strong className="text-amber-700">QR xác nhận</strong> — đưa tại quầy để nhân viên duyệt đặt chỗ.</p>
              <p>2. <strong className="text-sky-700">QR vào cổng</strong> — sau khi duyệt, lấy trong mục "Xe của tôi" để quét vào bãi.</p>
              <p>3. <strong className="text-rose-700">QR ra cổng</strong> — lấy khi xe đang gửi để quét ra bãi.</p>
            </div>

            <button
              onClick={() => setIsSuccessModalOpen(false)}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg cursor-pointer transition"
            >
              Đã hiểu & Hoàn tất
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
