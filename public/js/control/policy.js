// Chính sách 3 chế độ vận hành (AUTO / SEMI_AUTO / MANUAL) — hàm thuần, dùng chung:
//   - server.js (vòng lặp 1 Hz, qua require() module ES — Node ≥ 22)
//   - data-hub.js (mô phỏng Offline trong trình duyệt)
// 5 logic an toàn vẫn luôn chạy; chính sách chỉ quyết định AI GIỮ QUYỀN LÁI và AI BẬT CỤM THU GOM.

export const BATTERY_RTB_PCT = 20;      // Safety #4: pin ≤ 20% dừng vớt (về trạm nếu chế độ cho phép)
export const BIN_FULL_PCT_POLICY = 95;  // Safety #3
export const PRESS_MIN_BIN_PCT = 30;    // máy ép chỉ chạy khi khoang đủ nguyên liệu để ép

const DEFAULT_SEMI = { auto_nav: true, auto_harvest: false, auto_rtb: true };
const semiOf = (nav) => ({ ...DEFAULT_SEMI, ...(nav && nav.semi_config) });

/** Có tự chuyển RETURN_TO_BASE khi khoang đầy / pin yếu không. MANUAL và SEMI_AUTO auto_rtb=false: giữ quyền lái cho người. */
export function shouldAutoRtb(nav) {
  return nav.nav_mode === 'AUTO' || (nav.nav_mode === 'SEMI_AUTO' && semiOf(nav).auto_rtb);
}

/** Cụm thu gom (dao cắt, băng tải, ép) do hệ thống tự điều khiển hay do người. */
export function harvestAutomated(nav) {
  return nav.nav_mode === 'AUTO' || (nav.nav_mode === 'SEMI_AUTO' && semiOf(nav).auto_harvest);
}

/** Pin yếu: luôn dừng thu gom; chỉ giành quyền lái về trạm khi chế độ cho phép. null = không cần làm gì. */
export function batteryLowAction(nav, power) {
  if (!(power.battery_soc <= BATTERY_RTB_PCT)) return null;
  if (nav.nav_mode === 'RETURN_TO_BASE' || nav.nav_mode === 'EMERGENCY_HALT') return null;
  return { stopHarvest: true, returnToBase: shouldAutoRtb(nav) };
}

/**
 * Trạng thái cụm thu gom khi đang tự động; null = không tự động (giữ nguyên lệnh tay).
 * Tắt cả cụm khi: khoang ≥ 95%, pin ≤ 20%, ngoài geofence, hoặc vừa kẹt băng tải (không tự bật lại).
 */
export function planHarvest({ navigation, power, stallLatched = false, binCapacityKg = 100 }) {
  if (!harvestAutomated(navigation)) return null;
  const binPct = power.bin_load_mass_kg / binCapacityKg * 100;
  const blocked = stallLatched || !navigation.is_inside_geofence || binPct >= BIN_FULL_PCT_POLICY || power.battery_soc <= BATTERY_RTB_PCT;
  if (blocked) return { conveyor: false, cutter: false, press: false };
  return { conveyor: true, cutter: true, press: binPct >= PRESS_MIN_BIN_PCT };
}
