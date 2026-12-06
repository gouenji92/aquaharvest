// Tính toàn bộ giá trị hiển thị từ state (thuần, không đụng DOM) -> dễ kiểm thử và gắn nguồn thật.
import {
  BIN_CAPACITY_KG, BIN_VOLUME_M3, BIN_WARN_PCT, BIN_FULL_PCT, CONVEYOR_STALL_A, CONVEYOR_WARN_A,
  SOC_LOW_PCT, PACK_KWH, STALE_MS, SERVER_ACTUATOR_IDS, interlockReason
} from './data-hub.js';
import { fmt, fmtTime, fmtDuration, toneUp, toneDown } from './ui.js';

export const ACTUATORS = [
  { id: 'motor', name: 'Motor', icon: 'fan' },
  { id: 'conveyor', name: 'Băng tải', icon: 'move-up-right' },
  { id: 'cutter', name: 'Dao cắt', icon: 'scissors' },
  { id: 'press', name: 'Ép', icon: 'gauge' },
  { id: 'door', name: 'Cửa', icon: 'door-open' }
];

const NAV_MODE_LABEL = {
  AUTO: 'Tự động hoàn toàn', SEMI_AUTO: 'Bán tự động', MANUAL: 'Thủ công', RETURN_TO_BASE: 'Đang về trạm', EMERGENCY_HALT: 'Dừng khẩn cấp', WAITING: 'Chờ ESP32'
};

export const binPct = (s) => (Number.isFinite(s.power.bin_load_mass_kg) ? s.power.bin_load_mass_kg / BIN_CAPACITY_KG * 100 : 0);

/** Cảnh báo bảo dưỡng suy ra từ thông số điện & cơ (dùng cho Tab 2 và kế hoạch bảo trì) */
export function maintenanceWarnings(s) {
  const p = s.power, list = [];
  if (s.link && s.link.source === 'WAITING_ESP32') return list;
  const a = p.conveyor_current_a;
  if (Number.isFinite(a) && a >= CONVEYOR_WARN_A) list.push({ key: 'conveyor', tone: a >= CONVEYOR_STALL_A ? 'crit' : 'warn', text: `Dòng băng tải ${fmt(a)} A, gần ngưỡng kẹt ${CONVEYOR_STALL_A} A` });
  if (Number.isFinite(p.battery_soc) && p.battery_soc <= SOC_LOW_PCT + 10) list.push({ key: 'soc', tone: p.battery_soc <= SOC_LOW_PCT ? 'crit' : 'warn', text: `Pin còn ${fmt(p.battery_soc, 0)}%, ngưỡng về trạm ${SOC_LOW_PCT}%` });
  if (Number.isFinite(p.battery_temp_c) && p.battery_temp_c >= 45) list.push({ key: 'temp', tone: p.battery_temp_c >= 55 ? 'crit' : 'warn', text: `Nhiệt độ hộp pin ${fmt(p.battery_temp_c)} °C` });
  if (Number.isFinite(p.battery_voltage) && p.battery_voltage <= 24.2) list.push({ key: 'volt', tone: 'warn', text: `Điện áp pin thấp ${fmt(p.battery_voltage, 2)} V` });
  if (Number.isFinite(p.bin_load_mass_kg) && binPct(s) >= BIN_WARN_PCT) list.push({ key: 'bin', tone: binPct(s) >= BIN_FULL_PCT ? 'crit' : 'warn', text: `Khoang chứa ${fmt(binPct(s), 0)}%` });
  return list;
}

const PLAN_TASKS = {
  conveyor: 'Vệ sinh băng cào, kiểm tra ổ bi và xích tải',
  soc: 'Sạc cân bằng cell LiFePO4 tại trạm',
  temp: 'Kiểm tra quạt tản nhiệt và keo tản nhiệt hộp pin',
  volt: 'Đo nội trở từng cell, siết lại đầu cốt',
  bin: 'Xả khoang chứa, rửa lưới lọc nước',
  routine: 'Bôi trơn trục dao cắt, kiểm tra độ sắc lưỡi'
};

/** Lập kế hoạch bảo trì từ cảnh báo hiện tại (không trùng việc chưa xong) */
export function buildPlan(s, now = new Date()) {
  const warnings = maintenanceWarnings(s);
  const source = warnings.length ? warnings : [{ key: 'routine', tone: 'ok', text: 'Bảo dưỡng định kỳ 250 giờ' }];
  const open = new Set(s.plan.filter((t) => !t.done).map((t) => t.key));
  const added = source.filter((w) => !open.has(w.key)).map((w) => ({
    key: w.key,
    task: PLAN_TASKS[w.key],
    reason: w.text,
    priority: w.tone === 'crit' ? 'Khẩn' : w.tone === 'warn' ? 'Cao' : 'Định kỳ',
    tone: w.tone,
    due: new Date(now.getTime() + (w.tone === 'crit' ? 0 : w.tone === 'warn' ? 2 : 7) * 86400000),
    done: false
  }));
  return added;
}

/** Sản lượng chế phẩm mô phỏng (chưa có API báo cáo) — cố định theo chỉ số để không nhảy khi vẽ lại */
export function reportSeries(period) {
  if (period === 'week') {
    return ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label, i) => ({ label, kg: Math.round(380 + 140 * Math.sin(i * 1.3) + i * 22) }));
  }
  return ['Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11'].map((label, i) => ({ label, kg: Math.round(2600 + 520 * Math.sin(i * 0.9) + i * 180) }));
}

export const COSTS = [
  { item: 'Điện năng sạc pin & băng tải', qty: 186, unit: 'kWh', price: 2900 },
  { item: 'Men vi sinh Trichoderma', qty: 24, unit: 'kg', price: 85000 },
  { item: 'Trấu & mùn cưa phối trộn', qty: 5.2, unit: 'tấn', price: 450000 },
  { item: 'Nhân công vận hành trạm ủ', qty: 44, unit: 'công', price: 320000 },
  { item: 'Kiểm nghiệm QCVN 01-189:2019', qty: 2, unit: 'mẻ', price: 1800000 },
  { item: 'Vận chuyển sà lan → trạm ủ', qty: 9, unit: 'chuyến', price: 350000 }
];

export const biosafetyReason = (b) => {
  if (!b.heavy_metal_test_passed) return 'Chưa đạt kim loại nặng QCVN 01-189:2019';
  if (!b.thermophilic_criteria_met || b.thermophilic_days_count < 14) return `Mới ${b.thermophilic_days_count}/14 ngày ưa nhiệt 55–65 °C`;
  return null;
};

const TONE_TEXT = { ok: 'Bình thường', warn: 'Cảnh báo', crit: 'Nguy hiểm', mock: 'Mô phỏng' };
const COMPASS = ['B', 'ĐB', 'Đ', 'ĐN', 'N', 'TN', 'T', 'TB'];
export const compass = (deg) => (Number.isFinite(deg) ? COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8] : '—');
export const WIND_LIMIT_KMH = 30;
export const RAIN_LIMIT_MM = 5;

/** Khuyến nghị điều hướng theo thời tiết: gió >= 30 km/h hoặc mưa >= 5 mm -> hạn chế ra luồng */
export function weatherAdvice(wx) {
  if (!wx) return { text: 'Chưa có dữ liệu thời tiết để khuyến nghị', tone: 'mock' };
  const bad = wx.windKmh >= WIND_LIMIT_KMH || wx.rainMm >= RAIN_LIMIT_MM;
  return bad
    ? { text: 'Hạn chế ra luồng: gió hoặc mưa vượt ngưỡng an toàn', tone: 'crit' }
    : { text: 'Điều kiện phù hợp để vận hành trên kênh', tone: 'ok' };
}

const COMPOST_YIELD = 0.35;   // tỉ lệ thành phẩm / nguyên liệu tươi (ước tính)

export function computeView(s) {
  const p = s.power, n = s.navigation, w = s.water, x = s.extra;
  const v = {};
  const age = s.link.lastAt ? performance.now() - s.link.lastAt : Infinity;
  const stale = age > STALE_MS;

  // Liên kết & chế độ
  const live = s.link.mode === 'live';
  const hwMode = s.systemMode === 'HARDWARE';
  const hwLive = Boolean(s.hardwareLive || (live && s.link.source === 'ESP32'));
  const waitingEsp = (live && s.link.source === 'WAITING_ESP32')
    || s.link.mode === 'hardware-wait'
    || (hwMode && !hwLive);
  v['link.text'] = s.link.mode === 'connecting' ? 'Đang kết nối server…'
    : waitingEsp ? 'Chờ tín hiệu ESP32'
    : live && stale ? `${s.link.source === 'ESP32' ? 'ESP32' : 'Server'} · chờ dữ liệu ${fmt(age / 1000)} s`
    : hwLive ? 'ESP32 trực tiếp'
    : 'Chế độ giả lập';
  v['link.tone'] = waitingEsp ? 'warn' : !live ? 'mock' : stale ? 'warn' : 'ok';
  v['nav.mode'] = NAV_MODE_LABEL[n.nav_mode] || n.nav_mode;
  const sc = n.semi_config || { auto_nav: true, auto_harvest: false, auto_rtb: true };
  v['nav.semi.summary'] = n.nav_mode === 'SEMI_AUTO'
    ? `${sc.auto_nav ? 'Tự lái' : 'Lái tay'} · ${sc.auto_harvest ? 'Tự thu gom' : 'Thu gom tay'}`
    : (NAV_MODE_LABEL[n.nav_mode] || n.nav_mode);
  v['nav.tone'] = waitingEsp ? 'warn' : n.nav_mode === 'EMERGENCY_HALT' ? 'crit' : n.nav_mode === 'RETURN_TO_BASE' ? 'warn' : 'ok';
  v['halted'] = n.nav_mode === 'EMERGENCY_HALT' ? 'yes' : 'no';

  // Tab 1 — cơ cấu
  for (const a of ACTUATORS) {
    const on = !!s.actuators[a.id];
    const lock = on ? null : interlockReason(a.id, s);
    v[`act.${a.id}.tone`] = s.pending[a.id] ? 'warn' : on ? 'on' : lock ? 'crit' : 'off';
    const sim = !live || !SERVER_ACTUATOR_IDS.includes(a.id) ? ' (mô phỏng)' : '';
    v[`act.${a.id}.state`] = s.pending[a.id] ? 'Đang gửi…' : (on ? 'Đang chạy' : 'Đã tắt') + sim;
    v[`act.${a.id}.lock`] = lock ? `Khoá: ${lock}` : '';
  }
  v['act.door.text'] = s.actuators.door ? 'Mở' : 'Đóng';
  v['act.on.count'] = `${ACTUATORS.filter((a) => s.actuators[a.id]).length}/${ACTUATORS.length} đang chạy`;

  // Tab 2 — bảo dưỡng
  v['pw.conv'] = fmt(p.conveyor_current_a);
  v['pw.conv.pct'] = p.conveyor_current_a / CONVEYOR_STALL_A * 100;
  v['pw.conv.tone'] = toneUp(p.conveyor_current_a, CONVEYOR_WARN_A, CONVEYOR_STALL_A);
  v['pw.cur'] = fmt(p.battery_current);
  v['pw.solar'] = fmt(p.solar_mppt_power_w, 0);
  v['pw.pwm.l'] = fmt(p.motor_left_pwm, 0);
  v['pw.pwm.r'] = fmt(p.motor_right_pwm, 0);
  v['pw.cutter.rpm'] = Number.isFinite(p.cutter_rpm) ? fmt(p.cutter_rpm, 0) : (s.actuators.cutter ? '850' : '0');
  v['pw.press.bar'] = Number.isFinite(p.press_bar) ? fmt(p.press_bar, 1) : (s.actuators.press ? '4.5' : '0.0');
  v['pw.volt'] = fmt(p.battery_voltage, 2);
  v['pw.volt.tone'] = toneDown(p.battery_voltage, 24.6, 24.2);
  v['pw.soc'] = fmt(p.battery_soc, 0);
  v['pw.soc.pct'] = p.battery_soc;
  v['pw.soc.tone'] = toneDown(p.battery_soc, SOC_LOW_PCT + 10, SOC_LOW_PCT);
  v['pw.edu'] = fmt(PACK_KWH * p.battery_soc / 100, 2);
  const watts = p.battery_voltage * p.battery_current;
  v['pw.runtime'] = p.battery_current > 0.5 ? fmtDuration(Math.round(PACK_KWH * p.battery_soc / 100 * 1000 / watts * 60) * 60000) : '—';
  const warns = maintenanceWarnings(s);
  v['warn.count'] = warns.length ? `${warns.length} cảnh báo` : 'Không có cảnh báo';
  v['warn.count.short'] = warns.length ? `${warns.length} cảnh báo` : 'Ổn định';
  v['warn.tone'] = warns.some((x2) => x2.tone === 'crit') ? 'crit' : warns.length ? 'warn' : 'ok';
  v['plan.count'] = `${s.plan.filter((t) => !t.done).length} việc đang mở`;

  // Tab 3 — cảm biến
  v['w.temp'] = fmt(w.water_temp_c);
  v['w.temp.tone'] = toneUp(w.water_temp_c, 32, 35);
  v['w.ph'] = fmt(w.ph_level, 2);
  v['w.ph.tone'] = w.ph_level < 6 || w.ph_level > 9 ? 'crit' : w.ph_level < 6.5 || w.ph_level > 8.5 ? 'warn' : 'ok';
  v['w.do'] = fmt(w.dissolved_oxygen_mg_l, 2);
  v['w.do.tone'] = toneDown(w.dissolved_oxygen_mg_l, 4, 2);
  v['x.co'] = fmt(x.co_ppm);
  v['x.co.tone'] = toneUp(x.co_ppm, 9, 35);
  v['w.turb'] = fmt(w.turbidity_ntu);
  v['w.turb.tone'] = toneUp(w.turbidity_ntu, 50, 100);
  v['w.tds'] = fmt(w.total_dissolved_solids_ppm, 0);
  v['w.tds.tone'] = toneUp(w.total_dissolved_solids_ppm, 500, 1000);
  v['x.flow'] = fmt(x.flow_m3h);
  v['n.speed'] = fmt(n.speed_kmh, 2);
  v['wx.rain'] = s.weather ? fmt(s.weather.rainMm) : '—';
  v['n.gps'] = Number.isFinite(n.latitude) && Number.isFinite(n.longitude) ? `${fmt(n.latitude, 5)}, ${fmt(n.longitude, 5)}` : '—';
  v['n.geofence'] = waitingEsp || n.is_inside_geofence == null ? 'Chờ ESP32' : n.is_inside_geofence ? 'Trong geofence' : 'Ngoài geofence';
  v['n.geofence.tone'] = waitingEsp || n.is_inside_geofence == null ? 'off' : n.is_inside_geofence ? 'ok' : 'crit';
  const plastic = s.detections.filter((d) => d.class_label === 'plastic_waste');
  const hyacinth = s.detections.filter((d) => d.class_label === 'hyacinth');
  v['ai.plastic'] = plastic.length ? `${plastic.length} vật thể nhựa` : 'Không phát hiện';
  v['ai.plastic.count'] = String(plastic.length);
  v['ai.plastic.detail'] = plastic.length ? `Nhựa · tin cậy ${fmt(Math.max(...plastic.map((d) => d.confidence_score)) * 100, 0)}%` : 'Chuẩn: không phát hiện nhựa';
  v['ai.plastic.tone'] = plastic.length ? 'warn' : 'ok';
  v['ai.plastic.conf'] = plastic.length ? `độ tin cậy ${fmt(Math.max(...plastic.map((d) => d.confidence_score)) * 100, 0)}%` : 'độ tin cậy —';
  v['w.ec'] = fmt(w.ec_conductivity_us_cm, 0);
  v['pw.temp'] = fmt(p.battery_temp_c);
  v['n.heading'] = Number.isFinite(n.heading_deg) ? `${fmt(n.heading_deg, 0)}° ${compass(n.heading_deg)}` : '—';
  v['n.sat'] = `${n.satellites_tracked ?? '—'} vệ tinh · ${n.rtk_fix_status || '—'}`;
  v['x.flow.tone'] = waitingEsp ? 'off' : Number.isFinite(w.flow_m3h) ? toneUp(w.flow_m3h, 15, 25) : 'mock';
  v['n.speed.tone'] = waitingEsp ? 'off' : toneUp(n.speed_kmh, 3, 5);
  v['wx.rain.tone'] = s.weather ? toneUp(s.weather.rainMm, RAIN_LIMIT_MM, 20) : 'mock';
  const rtkOk = n.rtk_fix_status === 'RTK_FIX';
  v['misc.tone'] = waitingEsp ? 'off' : p.battery_temp_c >= 55 ? 'crit' : p.battery_temp_c >= 45 || !rtkOk ? 'warn' : 'ok';
  for (const k of ['w.temp', 'w.ph', 'w.do', 'x.co', 'w.turb', 'w.tds', 'x.flow', 'n.speed', 'wx.rain', 'ai.plastic', 'misc']) {
    if (waitingEsp && k !== 'wx.rain' && k !== 'ai.plastic') { v[`${k}.tone`] = 'off'; v[`${k}.st`] = 'Chờ ESP32'; }
    else v[`${k}.st`] = TONE_TEXT[v[`${k}.tone`]];
  }
  v['n.geofence.st'] = v['n.geofence'];

  // Tab 4 — sơ bộ
  const pct = binPct(s);
  v['bin.kg'] = fmt(p.bin_load_mass_kg);
  v['bin.cap'] = String(BIN_CAPACITY_KG);
  v['bin.pct'] = pct;
  v['bin.pct.text'] = `${fmt(pct, 0)}%`;
  v['bin.tone'] = toneUp(pct, BIN_WARN_PCT, BIN_FULL_PCT);
  v['bin.status'] = pct >= BIN_FULL_PCT ? 'Đầy — đã ngắt băng tải, tàu về trạm' : pct >= BIN_WARN_PCT ? 'Sắp đầy — chuẩn bị về trạm xả' : 'Còn chỗ chứa';
  v['bin.status.short'] = pct >= BIN_FULL_PCT ? 'Đầy · Ngắt băng tải' : pct >= BIN_WARN_PCT ? 'Sắp đầy' : 'Còn chỗ';
  v['bin.density'] = fmt(p.bin_load_mass_kg / BIN_VOLUME_M3, 0);
  v['bin.material'] = hyacinth.length || !plastic.length ? 'Lục bình tươi' : 'Lục bình lẫn rác';
  v['trip.elapsed'] = s.trip ? fmtDuration(Date.now() - Date.parse(s.trip.start_time)) : '—';
  v['trip.start'] = s.trip ? `bắt đầu ${fmtTime(new Date(s.trip.start_time))}` : 'chưa có chuyến';
  v['trip.points'] = `${s.track.length} điểm hải trình`;
  v['trip.area'] = s.trip && Number.isFinite(s.trip.area_covered_m2) ? `${fmt(s.trip.area_covered_m2, 0)} m² đã làm sạch` : '— m² đã làm sạch';
  v['bin.mix'] = plastic.length ? 'Có lẫn nhựa' : 'Không lẫn nhựa';
  v['bin.mix.tone'] = plastic.length ? 'warn' : 'ok';

  // Tab 5 — thời tiết
  const wx = s.weather;
  v['wx.sun'] = wx ? wx.sunLabel : '—';
  const night = wx ? (wx.isDay === 0 || wx.sunLabel === 'Ban đêm') : (new Date().getHours() >= 18 || new Date().getHours() < 6);
  v['wx.sky.label'] = night ? 'Bầu trời' : 'Bầu trời';
  v['wx.rain.mm'] = wx ? fmt(wx.rainMm) : '—';
  v['wx.wind'] = wx ? fmt(wx.windKmh) : '—';
  v['wx.hum'] = wx ? fmt(wx.humidity, 0) : '—';
  v['wx.updated'] = wx && wx.updatedAt ? `Cập nhật từ Web lúc ${fmtTime(wx.updatedAt)} · ${wx.source}` : `Chưa cập nhật được từ Web · ${wx ? wx.source : 'đang tải'}`;
  v['wx.updated.short'] = wx && wx.updatedAt ? `Web ${fmtTime(wx.updatedAt)}` : 'Chờ Web';
  v['wx.updated.tone'] = wx && wx.source && wx.source !== 'Mô phỏng' && !wx.error ? 'ok' : 'mock';
  v['wx.loc'] = wx && wx.locationName ? `${wx.locMode || 'Vị trí'}: ${wx.locationName}` : 'Đang xác định vị trí…';
  v['wx.desc'] = wx && wx.weatherDesc ? wx.weatherDesc : (wx ? wx.sunLabel : '—');
  v['wx.feels'] = wx && Number.isFinite(wx.feelsLikeC) ? `${fmt(wx.feelsLikeC)} °C` : '—';
  v['wx.dew'] = wx && Number.isFinite(wx.dewPointC) ? `Điểm sương ${fmt(wx.dewPointC)} °C` : '—';
  v['wx.pressure'] = wx && Number.isFinite(wx.pressureHpa) ? fmt(wx.pressureHpa, 0) : '—';
  v['wx.gust'] = wx && Number.isFinite(wx.windGustKmh) ? fmt(wx.windGustKmh) : '—';
  v['wx.vis'] = wx && Number.isFinite(wx.visibilityKm) ? fmt(wx.visibilityKm) : '—';
  v['wx.solar'] = wx && Number.isFinite(wx.solarWm2) ? fmt(wx.solarWm2, 0) : '0';
  const aqi = wx && wx.aqi ? wx.aqi.usAqi : null;
  v['wx.aqi'] = Number.isFinite(aqi) ? String(Math.round(aqi)) : '—';
  v['wx.aqi.sub'] = wx && wx.aqi && Number.isFinite(wx.aqi.pm25) ? `PM2.5: ${fmt(wx.aqi.pm25)} · PM10: ${fmt(wx.aqi.pm10)} µg/m³` : 'Chưa có dữ liệu AQI';
  v['wx.aqi.tone'] = Number.isFinite(aqi) ? toneUp(aqi, 51, 101) : 'mock';
  v['wx.astro'] = wx && wx.sunrise && wx.sunset ? `Bình minh ${wx.sunrise} · Hoàng hôn ${wx.sunset}` : '—';
  v['wx.error'] = wx ? wx.error : '';
  v['wx.uv'] = wx ? `UV ${fmt(wx.uv, 0)} · mây ${fmt(wx.cloud, 0)}%` : '—';
  v['wx.wind.dir'] = wx ? `hướng ${fmt(wx.windDir, 0)}° ${compass(wx.windDir)}` : '—';
  v['wx.temp'] = wx ? `không khí ${fmt(wx.tempC)} °C` : '—';
  const adv = weatherAdvice(wx);
  v['wx.advice'] = adv.text;
  v['wx.advice.tone'] = adv.tone;

  // Tab 6 — chế phẩm
  const raw = s.batches.reduce((sum, b) => sum + (b.raw_biomass_mass_kg || 0), 0);
  v['cp.output'] = fmt(raw * COMPOST_YIELD / 1000, 2);
  const ready = s.batches.filter((b) => !biosafetyReason(b)).length;
  v['cp.batches'] = String(s.batches.length);
  v['cp.ready'] = `${ready}/${s.batches.length} mẻ đạt chuẩn xuất`;
  v['cp.ready.short'] = `${ready}/${s.batches.length} đạt chuẩn`;
  v['cp.ready.tone'] = ready === s.batches.length && ready ? 'ok' : 'warn';
  const total = COSTS.reduce((sum, c) => sum + c.qty * c.price, 0);
  v['cost.total'] = total.toLocaleString('vi-VN');
  v['cp.ready.n'] = String(ready);
  v['cp.ready.pct'] = s.batches.length ? ready / s.batches.length * 100 : 0;
  const outKg = raw * COMPOST_YIELD;
  v['cost.perkg'] = outKg > 0 ? Math.round(total / outKg).toLocaleString('vi-VN') : '—';
  // Nếu chưa có dữ liệu từ ESP32 -> hiển thị '--' đồng bộ toàn bộ chỉ số thiết bị để dễ phân biệt
  if (waitingEsp) {
    for (const k of [
      'pw.conv', 'pw.cur', 'pw.solar', 'pw.pwm.l', 'pw.pwm.r', 'pw.cutter.rpm', 'pw.press.bar', 'pw.volt', 'pw.soc', 'pw.edu', 'pw.runtime', 'pw.temp',
      'w.temp', 'w.ph', 'w.do', 'x.co', 'w.turb', 'w.tds', 'x.flow', 'w.ec',
      'n.speed', 'n.gps', 'n.heading', 'n.sat', 'bin.kg', 'bin.pct.text', 'bin.density'
    ]) v[k] = '--';
    v['pw.conv.pct'] = 0; v['pw.soc.pct'] = 0; v['bin.pct'] = 0;
    v['pw.conv.tone'] = 'off'; v['pw.volt.tone'] = 'off'; v['pw.soc.tone'] = 'off';
    v['bin.tone'] = 'off'; v['bin.status'] = 'Chờ dữ liệu ESP32'; v['bin.status.short'] = 'Chờ ESP32';
  }

  return v;
}
