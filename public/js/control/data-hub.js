/**
 * DATA HUB — nguồn dữ liệu duy nhất cho trang Điều khiển (public/index.html)
 * - Live: WebSocket /ws/dashboard (telemetry 5 Hz từ ESP32 hoặc bộ giả lập server), /ws/operations (cảnh báo)
 * - REST: lệnh motor / băng tải / E-Stop, mẻ ủ, nhận diện AI, chuyến đi, waypoint
 * - Web: thời tiết Open-Meteo
 * - Mô phỏng: khi mất server (Offline Ready) và cho cơ cấu/cảm biến chưa có API (dao cắt, ép, cửa, CO, lưu lượng)
 * Gắn phần cứng thật sau này: thay nhánh `local` trong setActuator() bằng publish MQTT boat01/commands/actuator.
 */
import { shouldAutoRtb, batteryLowAction, planHarvest, BATTERY_RTB_PCT } from './policy.js';

export const BIN_CAPACITY_KG = 100;          // dbStore.devices BOAT_01.bin_max_capacity_kg
export const BIN_VOLUME_M3 = 0.5;            // thể tích khoang chứa (ước tính) để tính kg/m³
export const BIN_WARN_PCT = 80;              // Safety #3: vàng
export const BIN_FULL_PCT = 95;              // Safety #3: đỏ, ngắt băng tải, về trạm
export const CONVEYOR_STALL_A = 12;          // Safety #2
export const CONVEYOR_WARN_A = 10;
export const SOC_LOW_PCT = 25;               // Safety #4
export const PACK_KWH = 25.6 * 100 / 1000;   // LiFePO4 25.6 V × 100 Ah
export const STALE_MS = 4500;                // nhịp ESP32 2 s/lần -> quá 4.5 s không có gói mới báo số liệu cũ
const MOCK_AFTER_MS = 3000;                  // WS không lên sau 3 s -> chế độ mô phỏng
const WEATHER_REFRESH_MS = 10 * 60 * 1000;
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=10.7925&longitude=106.6828'
  + '&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover,uv_index,is_day'
  + '&timezone=Asia%2FHo_Chi_Minh';
const HTTP_TIMEOUT_MS = 4000;
const TRACK_MAX = 400;

export const state = {
  activeBoatId: 'BOAT_01',
  systemMode: (typeof window !== 'undefined' && window.AQUAHARVEST_SYSTEM_MODE) || 'SIM',
  hardwareLive: false,
  fleet: [
    {
      device_id: 'BOAT_01',
      device_name: 'Tàu Thu Gom Tự Hành AquaHarvest 01',
      area: 'Kênh Nhiêu Lộc - Thị Nghè',
      topic_prefix: 'boat01',
      online: true,
      battery_soc: 84,
      bin_load_mass_kg: 25,
      latitude: 10.79175,
      longitude: 106.68215,
      heading_deg: 65,
      speed_kmh: 0.9,
      nav_mode: 'AUTO'
    }
  ],
  link: { mode: 'connecting', source: '', lastAt: 0 },   // mode: connecting | live | mock
  power: {
    battery_voltage: 25.6, battery_current: 14.2, battery_soc: 84, battery_temp_c: 29.8,
    solar_mppt_power_w: 180, conveyor_current_a: 6.4, bin_load_mass_kg: 25,
    motor_left_pwm: 180, motor_right_pwm: 180, conveyor_power_state: true
  },
  navigation: {
    latitude: 10.7925, longitude: 106.6828, heading_deg: 65, speed_kmh: 0.9,
    satellites_tracked: 18, rtk_fix_status: 'RTK_FIX', is_inside_geofence: true, nav_mode: 'AUTO',
    semi_config: { auto_nav: true, auto_harvest: false, auto_rtb: true }
  },
  water: {
    water_temp_c: 28.4, ph_level: 7.35, dissolved_oxygen_mg_l: 4.82, turbidity_ntu: 34.5,
    ec_conductivity_us_cm: 412, total_dissolved_solids_ppm: 206
  },
  extra: { co_ppm: 2.1, flow_m3h: 3.4 },                 // chưa có cảm biến trên tàu -> mô phỏng
  actuators: { motor: true, conveyor: true, cutter: true, press: false, door: false },
  pending: {},
  alerts: [],
  track: [],
  waypoints: [],
  trip: null,
  detections: [],
  batches: [],
  weather: null,                                          // { sunLabel, uv, cloud, rainMm, windKmh, windDir, humidity, tempC, updatedAt, source, error }
  plan: []
};

// ---------------------------------------------------------------- pub/sub (gộp theo khung hình)
const listeners = new Set();
let notifyQueued = false;
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function notify() {
  if (notifyQueued) return;
  notifyQueued = true;
  requestAnimationFrame(() => { notifyQueued = false; listeners.forEach((fn) => fn(state)); });
}

// ---------------------------------------------------------------- HTTP
async function request(method, path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), HTTP_TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data, message: data.message || '' };
  } catch (err) {
    return { ok: false, status: 0, data: null, message: err.name === 'AbortError' ? 'Server không phản hồi' : 'Mất kết nối server' };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- áp telemetry từ server
const EMPTY_POWER = {
  battery_voltage: null, battery_current: null, battery_soc: null, battery_temp_c: null,
  solar_mppt_power_w: null, conveyor_current_a: null, bin_load_mass_kg: null,
  cutter_rpm: null, press_bar: null,
  motor_left_pwm: 0, motor_right_pwm: 0, conveyor_power_state: false
};
const EMPTY_NAV = {
  latitude: null, longitude: null, heading_deg: null, speed_kmh: null,
  satellites_tracked: null, rtk_fix_status: null, is_inside_geofence: null, nav_mode: 'WAITING'
};
const EMPTY_WATER = {
  water_temp_c: null, ph_level: null, dissolved_oxygen_mg_l: null, turbidity_ntu: null,
  ec_conductivity_us_cm: null, total_dissolved_solids_ppm: null, co_ppm: null, flow_m3h: null
};

function clearToWaiting() {
  Object.assign(state.power, EMPTY_POWER);
  Object.assign(state.navigation, EMPTY_NAV);
  Object.assign(state.water, EMPTY_WATER);
  Object.assign(state.extra, { co_ppm: null, flow_m3h: null });
  Object.assign(state.actuators, { motor: false, conveyor: false, cutter: false, press: false, door: false });
  state.link.source = 'WAITING_ESP32';
  state.link.lastAt = 0;
  notify();
}

function applySystemMode(mode, hardwareLive) {
  if (typeof mode === 'string') {
    const up = mode.toUpperCase();
    if (up === 'HARDWARE' || up === 'SIM') state.systemMode = up;
  }
  if (typeof hardwareLive === 'boolean') state.hardwareLive = hardwareLive;
  if (state.systemMode === 'HARDWARE') {
    stopMock();
    if (!state.hardwareLive) {
      state.link.mode = 'hardware-wait';
      clearToWaiting();
      return;
    }
  } else if (state.link.mode === 'hardware-wait') {
    state.link.mode = 'live';
  }
  notify();
}

function applyTelemetry(msg) {
  if (typeof msg.system_mode === 'string') {
    const up = msg.system_mode.toUpperCase();
    if (up === 'HARDWARE' || up === 'SIM') state.systemMode = up;
  }
  if (typeof msg.hardware_live === 'boolean') state.hardwareLive = msg.hardware_live;
  if (Array.isArray(msg.fleet) && msg.fleet.length) state.fleet = msg.fleet;
  if (msg.device_id && msg.device_id !== state.activeBoatId) { notify(); return; }
  if (msg.source === 'WAITING_ESP32' || (state.systemMode === 'HARDWARE' && !state.hardwareLive && msg.source !== 'ESP32')) {
    stopMock();
    state.link.mode = 'hardware-wait';
    clearToWaiting();
    return;
  }
  if (msg.source === 'ESP32') {
    state.hardwareLive = true;
    state.link.mode = 'live';
  }
  if (msg.power) Object.assign(state.power, msg.power);
  if (msg.navigation) Object.assign(state.navigation, msg.navigation);
  if (msg.water) {
    Object.assign(state.water, msg.water);
    if (Number.isFinite(msg.water.co_ppm)) state.extra.co_ppm = msg.water.co_ppm;
    if (Number.isFinite(msg.water.flow_m3h)) state.extra.flow_m3h = msg.water.flow_m3h;
  }
  const p = state.power;
  state.actuators.motor = Math.abs(p.motor_left_pwm) > 0 || Math.abs(p.motor_right_pwm) > 0;
  state.actuators.conveyor = !!p.conveyor_power_state;
  if (Number.isFinite(p.cutter_rpm)) state.actuators.cutter = p.cutter_rpm > 0;
  if (Number.isFinite(p.press_bar)) state.actuators.press = p.press_bar > 0.5;
  if (state.navigation.nav_mode === 'EMERGENCY_HALT') Object.assign(state.actuators, { cutter: false, press: false });
  pushTrack();
  state.link.lastAt = performance.now();
  state.link.source = msg.source || 'SERVER';
  notify();
}

function pushTrack() {
  const { latitude: lat, longitude: lng } = state.navigation;
  const last = state.track[state.track.length - 1];
  if (last && last.lat === lat && last.lng === lng) return;
  state.track.push({ lat, lng });
  if (state.track.length > TRACK_MAX) state.track.shift();
}

// Cảnh báo MQTT thô (vd { type: 'E_STOP', pwm: 0, conveyor: 'STOP' }) không có message -> dựng từ các trường còn lại
const describeAlert = (a) => Object.entries(a)
  .filter(([k, v]) => !['type', 'alert_code', 'severity', 'triggered_at', 'alert_id', 'device_id', 'is_active'].includes(k) && typeof v !== 'object')
  .map(([k, v]) => `${k} = ${v}`).join(', ');

export function pushAlert(alert) {
  state.alerts.unshift({
    code: alert.alert_code || alert.type || 'INFO',
    severity: alert.severity || (alert.type ? 'CRITICAL' : 'WARNING'),
    message: alert.message || describeAlert(alert),
    at: alert.triggered_at ? new Date(alert.triggered_at) : new Date()
  });
  state.alerts.length = Math.min(state.alerts.length, 30);
  notify();
}

// ---------------------------------------------------------------- WebSocket (tự kết nối lại, dọn khi rời trang)
const sockets = [];
let mockTimer = null;
let mockDeadline = null;

function openSocket(path, onMessage) {
  let ws = null;
  let retryMs = 1000;
  let closed = false;
  const connect = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`);
    ws.onopen = () => { retryMs = 1000; onOpen(path); };
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch (err) { console.warn(`[control] ${path}: gói không phải JSON`, err); return; }
      onMessage(msg);
    };
    ws.onclose = () => {
      if (closed) return;
      onDrop(path);
      setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, 15000);
    };
  };
  connect();
  sockets.push({ close: () => { closed = true; if (ws) ws.close(); } });
}

function onOpen(path) {
  if (path !== '/ws/dashboard') return;
  stopMock();
  state.link.mode = 'live';
  notify();
}

function onDrop(path) {
  if (path !== '/ws/dashboard') return;
  startMock();
}

// ---------------------------------------------------------------- mô phỏng (Offline Ready + cảm biến chưa có)
const walk = (v, step, min, max) => Math.min(max, Math.max(min, v + (Math.random() - 0.5) * step));

function tickExtras() {
  state.extra.co_ppm = walk(state.extra.co_ppm, 0.4, 0.5, 9);
  state.extra.flow_m3h = walk(state.extra.flow_m3h, 0.3, 1.5, 6);
}

function mockTelemetry() {
  const p = state.power, n = state.navigation, w = state.water;
  if (state.actuators.conveyor) p.bin_load_mass_kg = Math.min(p.bin_load_mass_kg + 0.25, BIN_CAPACITY_KG);
  p.conveyor_current_a = state.actuators.conveyor ? walk(6.4, 0.6, 5.5, 7.4) : 0;
  p.battery_soc = Math.max(p.battery_soc - (state.actuators.motor ? 0.02 : 0.005), 0);
  p.battery_voltage = 24 + p.battery_soc / 100 * 1.6;
  p.battery_current = state.actuators.motor ? walk(14.2, 1.5, 9, 18) : walk(3, 0.5, 1, 5);
  p.motor_left_pwm = p.motor_right_pwm = state.actuators.motor ? 120 : 0;
  p.conveyor_power_state = state.actuators.conveyor;
  if (state.actuators.motor) {
    const rad = n.heading_deg * Math.PI / 180;
    n.latitude += 0.25 * Math.cos(rad) / 111320;
    n.longitude += 0.25 * Math.sin(rad) / 109350;
    n.heading_deg = (n.heading_deg + walk(0, 6, -3, 3) + 360) % 360;
  }
  n.speed_kmh = state.actuators.motor ? walk(0.9, 0.1, 0.7, 1.1) : 0;
  w.ph_level = walk(w.ph_level, 0.04, 6.9, 7.8);
  w.dissolved_oxygen_mg_l = walk(w.dissolved_oxygen_mg_l, 0.06, 3.8, 6);
  w.turbidity_ntu = walk(w.turbidity_ntu, 1.5, 20, 60);
  w.water_temp_c = walk(w.water_temp_c, 0.1, 27, 31);
  // Cùng chính sách với server (policy.js): khoang đầy / pin yếu chỉ giành quyền lái khi chế độ cho phép
  if (p.bin_load_mass_kg / BIN_CAPACITY_KG * 100 >= BIN_FULL_PCT && state.actuators.conveyor) {
    const rtb = shouldAutoRtb(n);
    state.actuators.conveyor = false;
    if (rtb) n.nav_mode = 'RETURN_TO_BASE';
    pushAlert({ alert_code: 'BIN_FULL', severity: 'CRITICAL', message: rtb ? 'Khoang chứa ≥ 95%: ngắt băng tải, tàu về trạm (mô phỏng).' : 'Khoang chứa ≥ 95%: đã ngắt băng tải — hãy lái tàu về trạm xả tải (mô phỏng).' });
  }
  const lowBatt = batteryLowAction(n, p);
  if (lowBatt && (state.actuators.conveyor || state.actuators.cutter || state.actuators.press || lowBatt.returnToBase)) {
    Object.assign(state.actuators, { conveyor: false, cutter: false, press: false });
    if (lowBatt.returnToBase) n.nav_mode = 'RETURN_TO_BASE';
    pushAlert({ alert_code: 'BATTERY_LOW', severity: 'CRITICAL', message: lowBatt.returnToBase ? 'Pin ≤ 20%: ngắt thu gom, tàu về trạm sạc (mô phỏng).' : 'Pin ≤ 20%: đã ngắt thu gom — hãy lái tàu về trạm sạc (mô phỏng).' });
  }
  const plan = planHarvest({ navigation: n, power: p, binCapacityKg: BIN_CAPACITY_KG });
  if (plan) Object.assign(state.actuators, plan);
  pushTrack();
  state.link.lastAt = performance.now();
  state.link.source = 'MOCK';
}

function startMock() {
  if (state.systemMode === 'HARDWARE') {
    stopMock();
    if (!state.hardwareLive) {
      state.link.mode = 'hardware-wait';
      clearToWaiting();
    }
    return;
  }
  if (mockTimer) return;
  state.link.mode = 'mock';
  mockTimer = setInterval(() => {
    if (state.systemMode === 'HARDWARE') { stopMock(); return; }
    mockTelemetry();
    notify();
  }, 1000);
  notify();
}

function stopMock() {
  clearInterval(mockTimer);
  mockTimer = null;
}

// ---------------------------------------------------------------- lệnh điều khiển
/** Lý do khoá khi BẬT một cơ cấu (tắt luôn được phép). null = cho phép. */
export function interlockReason(name, s = state) {
  const mode = s.navigation.nav_mode;
  if (mode === 'EMERGENCY_HALT') return 'Đang dừng khẩn cấp — khôi phục vận hành trước';
  const binPct = s.power.bin_load_mass_kg / BIN_CAPACITY_KG * 100;
  if (name === 'motor' && !s.navigation.is_inside_geofence) return 'Tàu ngoài vùng geofence';
  if (name === 'conveyor' && binPct >= BIN_FULL_PCT) return 'Khoang chứa đã đầy (≥ 95%)';
  if (name === 'conveyor' && mode === 'RETURN_TO_BASE') return 'Tàu đang về trạm';
  if ((name === 'cutter' || name === 'press') && mode === 'RETURN_TO_BASE') return 'Tàu đang về trạm';
  if (name === 'door' && s.actuators.conveyor) return 'Dừng băng tải trước khi mở cửa';
  const harvestGroup = name === 'conveyor' || name === 'cutter' || name === 'press';
  if (harvestGroup && s.power.battery_soc <= BATTERY_RTB_PCT) return 'Pin yếu ≤ 20% — đã dừng thu gom';
  // Khớp server: AUTO khoá lái tay (thrust 409) và cụm thu gom (tự động điều khiển, START tay bị 409)
  if (mode === 'AUTO' && (name === 'motor' || harvestGroup)) return 'Đang chế độ Tự động — chuyển Bán tự động hoặc Thủ công để chỉnh tay';
  if (mode === 'SEMI_AUTO') {
    const sc = (s.navigation && s.navigation.semi_config) || { auto_nav: true, auto_harvest: false, auto_rtb: true };
    if (name === 'motor' && sc.auto_nav) return 'Bán tự động: đang bật Tự lái lộ trình';
    if ((name === 'conveyor' || name === 'cutter' || name === 'press') && sc.auto_harvest) return 'Bán tự động: đang bật Tự động thu gom';
  }
  return null;
}

/** Cơ cấu có endpoint thật trên server; còn lại chỉ giữ cục bộ. */
export const SERVER_ACTUATOR_IDS = ['motor', 'conveyor', 'cutter', 'press'];
const actuatorCmd = (start, stop) => (on) => request('POST', '/api/commands/actuator', { device_id: state.activeBoatId, action: on ? start : stop });
const SERVER_ACTUATORS = {
  motor: (on) => request('POST', '/api/commands/thrust', { device_id: state.activeBoatId, left_pwm: on ? 120 : 0, right_pwm: on ? 120 : 0 }),
  conveyor: actuatorCmd('CONVEYOR_START', 'CONVEYOR_STOP'),
  cutter: actuatorCmd('CUTTER_START', 'CUTTER_STOP'),
  press: actuatorCmd('PRESS_START', 'PRESS_STOP')
};

/** Đổi trạng thái 1 cơ cấu. Trả { ok, message, local } */
export async function setActuator(name, on) {
  const reason = on ? interlockReason(name) : null;
  if (reason) return { ok: false, message: reason };
  const send = SERVER_ACTUATORS[name];
  if (!send || state.link.mode !== 'live') {
    // Dao cắt / ép / cửa chưa có endpoint; hoặc đang Offline -> giữ cục bộ (chỗ gắn MQTT sau này)
    state.actuators[name] = on;
    notify();
    return { ok: true, local: true, message: '' };
  }
  state.pending[name] = true;
  notify();
  const res = await send(on);
  state.pending[name] = false;
  if (res.ok) state.actuators[name] = on;
  notify();
  return { ok: res.ok, message: res.ok ? '' : (res.message || `Server từ chối (HTTP ${res.status})`) };
}

export async function emergencyStop(all = false) {
  Object.keys(state.actuators).forEach((k) => { state.actuators[k] = k === 'door' ? state.actuators.door : false; });
  state.navigation.nav_mode = 'EMERGENCY_HALT';
  notify();
  if (state.link.mode !== 'live') {
    pushAlert({ alert_code: 'E_STOP', severity: 'CRITICAL', message: `Dừng khẩn cấp (${all ? 'toàn đội' : state.activeBoatId}, mô phỏng): PWM = 0, băng tải dừng.` });
    return { ok: true, local: true };
  }
  const t0 = performance.now();
  const res = await request('POST', '/api/commands/actuator', { estop: true, device_id: all ? 'ALL' : state.activeBoatId, all });
  return { ok: res.ok, ms: Math.round(performance.now() - t0), message: res.message };
}

// ---------------------------------------------------------------- quản lý đội tàu (Multi-Vessel)
export async function refreshFleet() {
  const res = await request('GET', '/api/fleet');
  if (res.ok && Array.isArray(res.data.data)) {
    state.fleet = res.data.data;
    if (!state.fleet.some((b) => b.device_id === state.activeBoatId) && state.fleet[0]) {
      state.activeBoatId = state.fleet[0].device_id;
    }
    notify();
  }
  return res;
}

export async function selectBoat(deviceId) {
  if (!deviceId || deviceId === state.activeBoatId) return { ok: true };
  state.activeBoatId = deviceId;
  state.track = [];
  const res = await request('GET', `/api/telemetry/latest?device_id=${encodeURIComponent(deviceId)}`);
  if (res.ok && res.data) {
    applyTelemetry(res.data);
  } else {
    const cached = state.fleet.find((b) => b.device_id === deviceId);
    if (cached) {
      if (Number.isFinite(cached.battery_soc)) state.power.battery_soc = cached.battery_soc;
      if (Number.isFinite(cached.bin_load_mass_kg)) state.power.bin_load_mass_kg = cached.bin_load_mass_kg;
      if (Number.isFinite(cached.latitude)) state.navigation.latitude = cached.latitude;
      if (Number.isFinite(cached.longitude)) state.navigation.longitude = cached.longitude;
      if (Number.isFinite(cached.heading_deg)) state.navigation.heading_deg = cached.heading_deg;
      if (cached.nav_mode) state.navigation.nav_mode = cached.nav_mode;
    }
    notify();
  }
  return res;
}

export async function registerBoat(payload) {
  const res = await request('POST', '/api/devices', payload);
  if (res.ok) {
    if (Array.isArray(res.data.fleet)) state.fleet = res.data.fleet;
    if (res.data.data && res.data.data.device_id) {
      await selectBoat(res.data.data.device_id);
    } else {
      notify();
    }
  }
  return res;
}

export async function removeBoat(deviceId) {
  const res = await request('DELETE', `/api/devices/${encodeURIComponent(deviceId)}`);
  if (res.ok) {
    if (Array.isArray(res.data.fleet)) state.fleet = res.data.fleet;
    if (state.activeBoatId === deviceId) await selectBoat('BOAT_01');
    notify();
  }
  return res;
}

export async function setVesselMode(navMode, semiConfig = null) {
  const mode = String(navMode || '').toUpperCase();
  if (state.navigation.nav_mode === 'EMERGENCY_HALT') {
    return { ok: false, message: 'Đang dừng khẩn cấp — khôi phục vận hành trước' };
  }
  const nextSemi = semiConfig
    ? { ...(state.navigation.semi_config || { auto_nav: true, auto_harvest: false, auto_rtb: true }), ...semiConfig }
    : (state.navigation.semi_config || { auto_nav: true, auto_harvest: false, auto_rtb: true });
  const res = await request('POST', '/api/commands/mode', {
    device_id: state.activeBoatId,
    nav_mode: mode,
    semi_config: nextSemi
  });
  if (res.ok || state.link.mode !== 'live') {
    state.navigation.nav_mode = mode;
    state.navigation.semi_config = nextSemi;
    if (mode === 'MANUAL') {
      state.power.motor_left_pwm = 0;
      state.power.motor_right_pwm = 0;
      state.navigation.speed_kmh = 0;
    }
    notify();
    return { ok: true, nav_mode: mode, semi_config: nextSemi };
  }
  return { ok: false, message: res.message || 'Không đổi được chế độ tàu' };
}

export async function resumeOperation() {
  if (state.link.mode !== 'live') {
    state.navigation.nav_mode = 'AUTO';
    Object.assign(state.actuators, { motor: true, conveyor: true });
    notify();
    return { ok: true, local: true };
  }
  const res = await request('POST', '/api/simulation/scenario', { scenario: 'RESET' });
  return { ok: res.ok, message: res.message };
}

// ---------------------------------------------------------------- dữ liệu phụ
async function loadStatic() {
  const [fleetRes, wp, trip, det, batches] = await Promise.all([
    request('GET', '/api/fleet'),
    request('GET', '/api/simulation/waypoints'),
    request('GET', '/api/trips/active'),
    request('GET', '/api/ai/detections'),
    request('GET', '/api/compost/batches')
  ]);
  if (fleetRes.ok && Array.isArray(fleetRes.data.data)) state.fleet = fleetRes.data.data;
  if (wp.ok) state.waypoints = wp.data.data;
  if (trip.ok) state.trip = trip.data.data;
  if (det.ok) state.detections = det.data.data;
  if (batches.ok) state.batches = batches.data.data;
  notify();
}

export async function exportQr(batchCode) {
  return request('POST', '/api/compost/export-qr', { batch_code: batchCode });
}

function sunLabel(uv, cloud, isDay) {
  if (!isDay) return 'Ban đêm';
  if (cloud >= 80) return 'Âm u';
  if (uv >= 8) return 'Nắng gắt';
  if (uv >= 3) return 'Nắng';
  return 'Nắng nhẹ';
}

function getBrowserCoords() {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, via: 'GPS thiết bị' }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 5 * 60 * 1000 }
    );
  });
}

let preferredCoords = null;

export async function refreshWeather(opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    if (opts.useBrowserLocation) {
      const geo = await getBrowserCoords();
      if (geo) preferredCoords = geo;
    }
    const lat = preferredCoords ? preferredCoords.lat : (Number.isFinite(state.navigation.latitude) ? state.navigation.latitude : 10.7925);
    const lng = preferredCoords ? preferredCoords.lng : (Number.isFinite(state.navigation.longitude) ? state.navigation.longitude : 106.6828);
    const qs = `lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}${opts.force ? '&force=1' : ''}`;
    let c, source, locationName, aqi = null, hourly = [], daily = [];
    try {
      const res = await fetch(`/api/weather?${qs}`, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.success || !data.current) throw new Error(data.message || 'Dữ liệu rỗng');
      c = data.current;
      source = data.source || 'Open-Meteo (ECMWF)';
      locationName = data.locationName || `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
      aqi = data.aqi || null;
      hourly = Array.isArray(data.hourly) ? data.hourly : [];
      daily = Array.isArray(data.daily) ? data.daily : [];
    } catch {
      const direct = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,uv_index,cloud_cover,visibility,shortwave_radiation,is_day&timezone=auto`;
      const res = await fetch(direct, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cur = (await res.json()).current;
      c = {
        tempC: cur.temperature_2m, feelsLikeC: cur.apparent_temperature, humidity: cur.relative_humidity_2m,
        rainMm: cur.precipitation, windKmh: cur.wind_speed_10m, windGustKmh: cur.wind_gusts_10m,
        windDir: cur.wind_direction_10m, pressureHpa: cur.pressure_msl, uv: cur.uv_index,
        cloud: cur.cloud_cover, visibilityKm: Number.isFinite(cur.visibility) ? +(cur.visibility / 1000).toFixed(1) : null,
        solarWm2: cur.shortwave_radiation ?? 0, isDay: cur.is_day
      };
      source = 'Open-Meteo';
      locationName = `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
    }
    state.weather = {
      sunLabel: sunLabel(c.uv, c.cloud, c.isDay), uv: c.uv, cloud: c.cloud,
      rainMm: c.rainMm, windKmh: c.windKmh, windGustKmh: c.windGustKmh, windDir: c.windDir,
      humidity: c.humidity, tempC: c.tempC, feelsLikeC: c.feelsLikeC, dewPointC: c.dewPointC,
      pressureHpa: c.pressureHpa, visibilityKm: c.visibilityKm, solarWm2: c.solarWm2,
      weatherDesc: c.weatherDesc || '', sunrise: c.sunrise || '—', sunset: c.sunset || '—',
      isDay: c.isDay,
      aqi, hourly, daily,
      locationName, lat, lng, locMode: preferredCoords ? 'Vị trí của bạn' : 'Vị trí tàu ASV',
      updatedAt: new Date(), source, error: ''
    };
  } catch (err) {
    const prev = state.weather;
    const isReal = prev && prev.source && prev.source !== 'Mô phỏng';
    state.weather = {
      sunLabel: 'Nắng', uv: 7, cloud: 35, rainMm: 0, windKmh: 11, windDir: 135, humidity: 74, tempC: 31,
      locationName: 'TP. Hồ Chí Minh', locMode: 'Mặc định',
      ...(isReal ? prev : {}),
      updatedAt: prev ? prev.updatedAt : null,
      source: isReal ? prev.source : 'Mô phỏng',
      error: `Không lấy được thời tiết từ Web (${err.name === 'AbortError' ? 'hết thời gian chờ' : err.message}). Thử lại sau 10 phút.`
    };
  } finally {
    clearTimeout(timer);
    notify();
  }
}

// ---------------------------------------------------------------- khởi động / dọn dẹp
const timers = [];
let modeChangeHandler = null;
export function start() {
  if (typeof window === 'undefined') return;
  modeChangeHandler = (e) => {
    const detail = (e && e.detail) || {};
    applySystemMode(detail.mode, detail.hardware_live);
  };
  window.addEventListener('aquaharvest:mode-change', modeChangeHandler);
  openSocket('/ws/dashboard', (msg) => {
    if (msg.type === 'SNAPSHOT' || msg.type === 'TELEMETRY_UPDATE') applyTelemetry(msg);
  });
  openSocket('/ws/operations', (msg) => {
    if (msg.alert) pushAlert(msg.alert);
    if (msg.event === 'SYSTEM_MODE_CHANGED') applySystemMode(msg.mode, msg.hardware_live);
    if (msg.event === 'NAV_MODE_CHANGED' && (!msg.device_id || msg.device_id === state.activeBoatId)) {
      if (msg.nav_mode) state.navigation.nav_mode = msg.nav_mode;
      if (msg.semi_config) state.navigation.semi_config = { ...(state.navigation.semi_config || {}), ...msg.semi_config };
      notify();
    }
    if (msg.event === 'FLEET_UPDATED' && Array.isArray(msg.fleet)) { state.fleet = msg.fleet; notify(); }
    if (msg.event === 'EMERGENCY_STOP_TRIGGERED' && (!msg.device_id || msg.device_id === 'ALL' || msg.device_id === state.activeBoatId)) {
      state.navigation.nav_mode = 'EMERGENCY_HALT';
      notify();
    }
  });
  mockDeadline = setTimeout(() => { if (state.link.mode !== 'live' && state.systemMode !== 'HARDWARE') startMock(); }, MOCK_AFTER_MS);
  timers.push(setInterval(() => {
    if (state.link.mode === 'live' && state.link.source === 'ESP32' && state.link.lastAt) {
      if (performance.now() - state.link.lastAt > 10000) {
        state.hardwareLive = false;
        if (state.systemMode === 'HARDWARE') state.link.mode = 'hardware-wait';
        clearToWaiting();
      } else if (performance.now() - state.link.lastAt < 5000 && !Number.isFinite(state.water.co_ppm)) {
        tickExtras();
        notify();
      }
    }
  }, 1000));
  timers.push(setInterval(refreshWeather, WEATHER_REFRESH_MS));
  timers.push(setInterval(() => notify(), 500));   // cập nhật đồng hồ "số liệu cũ"
  loadStatic();
  refreshWeather();
  window.addEventListener('pagehide', stop, { once: true });
}

export function stop() {
  sockets.forEach((s) => s.close());
  timers.forEach(clearInterval);
  clearTimeout(mockDeadline);
  stopMock();
  if (typeof window !== 'undefined' && modeChangeHandler) {
    window.removeEventListener('aquaharvest:mode-change', modeChangeHandler);
    modeChangeHandler = null;
  }
}
