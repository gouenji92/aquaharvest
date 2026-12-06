/**
 * ==============================================================================
 * FLEET STORE — QUẢN LÝ ĐA TÀU (MULTI-VESSEL FLEET STATE)
 * Giữ trạng thái power / navigation / water độc lập cho từng tàu (BOAT_01..BOAT_N).
 * BOAT_01 ánh xạ trực tiếp sang dbStore.power/navigation/water để tương thích 100%.
 * ==============================================================================
 */

const CANAL_SPAWN_POINTS = [
  { lat: 10.79175, lng: 106.68215, area: 'Kênh Nhiêu Lộc - Cầu Công Lý' },
  { lat: 10.79578, lng: 106.69092, area: 'Kênh Nhiêu Lộc - Cầu Kiệu' },
  { lat: 10.79365, lng: 106.69684, area: 'Kênh Nhiêu Lộc - Hoàng Hoa Thám' },
  { lat: 10.79168, lng: 106.70635, area: 'Kênh Thị Nghè - Bùi Hữu Nghĩa' },
  { lat: 10.78775, lng: 106.71159, area: 'Kênh Thị Nghè - Cầu Thị Nghè' }
];

const MQTT_GROUP_MAP = {
  power: 'power',
  nav: 'navigation',
  water: 'water'
};

/** 'BOAT_01' -> 'boat01' */
function topicPrefixFor(deviceId) {
  return String(deviceId || 'BOAT_01').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Chuẩn hóa mã tàu đầu vào: 'boat02' | 'BOAT-02' -> 'BOAT_02' */
function normalizeBoatId(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  if (!s) return '';
  const m = s.match(/^BOAT(\d+)$/);
  if (m) return `BOAT_${m[1].padStart(2, '0')}`;
  return s;
}

function createFleetStore(dbStore, opts = {}) {
  const hardwareLiveMs = opts.hardwareLiveMs || 15000;
  const vessels = new Map();

  function makeDefaultState(deviceId, idx, meta = {}) {
    const nowIso = new Date().toISOString();
    const spawn = CANAL_SPAWN_POINTS[idx % CANAL_SPAWN_POINTS.length];
    return {
      device_id: deviceId,
      hardwareLiveUntil: 0,
      lastBoatState: '',
      power: {
        recorded_at: nowIso,
        device_id: deviceId,
        battery_voltage: 25.6,
        battery_current: 4.5,
        battery_soc: 88.0,
        battery_temp_c: 29.2,
        solar_mppt_voltage: 35.8,
        solar_mppt_current: 4.8,
        solar_mppt_power_w: 171.8,
        motor_left_pwm: 0,
        motor_right_pwm: 0,
        conveyor_power_state: false,
        conveyor_current_a: 0.0,
        bin_load_mass_kg: 18.0
      },
      navigation: {
        recorded_at: nowIso,
        device_id: deviceId,
        latitude: Number.isFinite(meta.latitude) ? meta.latitude : spawn.lat,
        longitude: Number.isFinite(meta.longitude) ? meta.longitude : spawn.lng,
        heading_deg: 65.0,
        speed_kmh: 0.0,
        drift_speed_ms: 0.08,
        rtk_fix_status: 'RTK_FIX',
        satellites_tracked: 16,
        is_inside_geofence: true,
        nav_mode: 'AUTO'
      },
      water: {
        recorded_at: nowIso,
        device_id: deviceId,
        water_temp_c: 28.5,
        ph_level: 7.28,
        dissolved_oxygen_mg_l: 4.90,
        turbidity_ntu: 31.0,
        ec_conductivity_us_cm: 405.0,
        total_dissolved_solids_ppm: 202.0,
        sampling_depth_m: 0.30
      }
    };
  }

  // Khởi tạo BOAT_01 liên kết trực tiếp với dbStore.power/navigation/water (tương thích ngược tuyệt đối)
  vessels.set('BOAT_01', {
    device_id: 'BOAT_01',
    hardwareLiveUntil: 0,
    lastBoatState: '',
    power: dbStore.power,
    navigation: dbStore.navigation,
    water: dbStore.water
  });

  // Đảm bảo mọi HARVESTER_BOAT có sẵn trong dbStore.devices đều có state
  dbStore.devices
    .filter((d) => d.device_type === 'HARVESTER_BOAT')
    .forEach((d, idx) => {
      if (!vessels.has(d.device_id)) {
        vessels.set(d.device_id, makeDefaultState(d.device_id, idx, d));
      }
    });

  function getVessel(deviceId) {
    const id = normalizeBoatId(deviceId) || 'BOAT_01';
    return vessels.get(id) || null;
  }

  function ensureVessel(rawId, meta = {}) {
    const id = normalizeBoatId(rawId);
    if (!id) return null;
    if (!vessels.has(id)) {
      const idx = vessels.size;
      const spawn = CANAL_SPAWN_POINTS[idx % CANAL_SPAWN_POINTS.length];
      vessels.set(id, makeDefaultState(id, idx, meta));
      if (!dbStore.devices.some((d) => d.device_id === id)) {
        dbStore.devices.push({
          device_id: id,
          device_type: 'HARVESTER_BOAT',
          device_name: meta.device_name || `Tàu Thu Gom Tự Hành ${id}`,
          area: meta.area || spawn.area,
          hardware_revision: meta.hardware_revision || 'v2.4-ESP32',
          firmware_version: meta.firmware_version || 'v1.4.2-rtos',
          battery_rated_capacity_ah: Number(meta.battery_rated_capacity_ah) || 100.0,
          bin_max_capacity_kg: Number(meta.bin_max_capacity_kg) || 100.0,
          is_active: true
        });
      }
    }
    return vessels.get(id);
  }

  function removeVessel(rawId) {
    const id = normalizeBoatId(rawId);
    if (!id || id === 'BOAT_01') return { ok: false, message: 'Không thể xóa tàu chính BOAT_01.' };
    if (!vessels.has(id)) return { ok: false, message: `Không tìm thấy tàu ${id}.` };
    vessels.delete(id);
    const idx = dbStore.devices.findIndex((d) => d.device_id === id);
    if (idx !== -1) dbStore.devices.splice(idx, 1);
    return { ok: true, device_id: id };
  }

  function markHardwareLive(deviceId) {
    const v = getVessel(deviceId);
    if (v) v.hardwareLiveUntil = Date.now() + hardwareLiveMs;
  }

  function isVesselLive(deviceId) {
    const v = getVessel(deviceId);
    return Boolean(v && Date.now() < v.hardwareLiveUntil);
  }

  /** Parse topic kiểu '<prefix>/telemetry/<group>' hoặc '<prefix>/alerts/critical' */
  function parseMqttTopic(topic) {
    const parts = String(topic || '').split('/');
    if (parts.length < 3 || parts[0] === 'compost') return null;
    const prefix = parts[0].toLowerCase();
    // Khớp với tàu đã đăng ký theo topicPrefix, nếu chưa có thì chuẩn hóa từ prefix
    let matchedId = null;
    for (const id of vessels.keys()) {
      if (topicPrefixFor(id) === prefix) { matchedId = id; break; }
    }
    const deviceId = matchedId || normalizeBoatId(prefix);
    if (parts[1] === 'telemetry' && MQTT_GROUP_MAP[parts[2]]) {
      return { deviceId, kind: 'telemetry', group: MQTT_GROUP_MAP[parts[2]] };
    }
    if (parts[1] === 'alerts' && parts[2] === 'critical') {
      return { deviceId, kind: 'alert' };
    }
    return null;
  }

  function getFleetSummary(hardwareOnly = false) {
    const now = Date.now();
    const list = [];
    for (const [id, v] of vessels.entries()) {
      const dev = dbStore.devices.find((d) => d.device_id === id) || {};
      const live = now < v.hardwareLiveUntil;
      list.push({
        device_id: id,
        device_name: dev.device_name || `Tàu ${id}`,
        area: dev.area || 'Kênh Nhiêu Lộc - Thị Nghè',
        topic_prefix: topicPrefixFor(id),
        bin_max_capacity_kg: dev.bin_max_capacity_kg || 100,
        online: live || !hardwareOnly,
        source: live ? 'ESP32' : (hardwareOnly ? 'WAITING_ESP32' : 'SIMULATOR'),
        battery_soc: v.power.battery_soc,
        battery_voltage: v.power.battery_voltage,
        bin_load_mass_kg: v.power.bin_load_mass_kg,
        conveyor_power_state: v.power.conveyor_power_state,
        motor_left_pwm: v.power.motor_left_pwm,
        motor_right_pwm: v.power.motor_right_pwm,
        latitude: v.navigation.latitude,
        longitude: v.navigation.longitude,
        heading_deg: v.navigation.heading_deg,
        speed_kmh: v.navigation.speed_kmh,
        nav_mode: v.navigation.nav_mode,
        is_inside_geofence: v.navigation.is_inside_geofence
      });
    }
    return list;
  }

  function getAllVesselIds() {
    return Array.from(vessels.keys());
  }

  return {
    getVessel,
    ensureVessel,
    removeVessel,
    markHardwareLive,
    isVesselLive,
    parseMqttTopic,
    getFleetSummary,
    getAllVesselIds,
    topicPrefixFor,
    normalizeBoatId
  };
}

module.exports = {
  createFleetStore,
  topicPrefixFor,
  normalizeBoatId
};
