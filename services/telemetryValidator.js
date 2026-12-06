/**
 * Validate telemetry cảm biến từ thiết bị (POST /api/telemetry/ingest).
 * Whitelist chỉ trường CẢM BIẾN; trường điều khiển (nav_mode, PWM, conveyor_power_state)
 * do server quyết định nên bị từ chối, để thiết bị không thể ghi đè khóa an toàn.
 */
const num = (min, max) => ({ type: 'number', min, max });

const SCHEMA = {
  power: {
    battery_voltage: num(0, 40),
    battery_current: num(-200, 200),
    battery_soc: num(0, 100),
    battery_temp_c: num(-20, 80),
    solar_mppt_voltage: num(0, 60),
    solar_mppt_current: num(0, 30),
    solar_mppt_power_w: num(0, 1000),
    conveyor_current_a: num(0, 50),
    bin_load_mass_kg: num(0, 150),
    cutter_rpm: num(0, 5000),
    press_bar: num(0, 50)
  },
  navigation: {
    latitude: num(-90, 90),
    longitude: num(-180, 180),
    heading_deg: num(0, 360),
    speed_kmh: num(0, 50),
    drift_speed_ms: num(0, 10),
    satellites_tracked: num(0, 64),
    is_inside_geofence: { type: 'boolean' },
    rtk_fix_status: { type: 'enum', values: ['NO_FIX', 'GPS_2D', 'GPS_3D', 'FLOAT_RTK', 'RTK_FIX'] }
  },
  water: {
    water_temp_c: num(0, 50),
    ph_level: num(0, 14),
    dissolved_oxygen_mg_l: num(0, 20),
    turbidity_ntu: num(0, 4000),
    ec_conductivity_us_cm: num(0, 20000),
    total_dissolved_solids_ppm: num(0, 10000),
    sampling_depth_m: num(0, 10),
    co_ppm: num(0, 500),
    flow_m3h: num(0, 200)
  }
};

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function checkField(rule, value) {
  if (rule.type === 'number') return typeof value === 'number' && Number.isFinite(value) && value >= rule.min && value <= rule.max;
  if (rule.type === 'boolean') return typeof value === 'boolean';
  return rule.values.includes(value);
}

function describe(rule) {
  if (rule.type === 'number') return `number [${rule.min}, ${rule.max}]`;
  if (rule.type === 'boolean') return 'boolean';
  return `one of ${rule.values.join('|')}`;
}

function validateTelemetry(body) {
  const errors = [];
  const data = {};
  if (!isPlainObject(body)) return { ok: false, errors: ['body must be a JSON object'] };

  for (const [group, fields] of Object.entries(body)) {
    const groupSchema = SCHEMA[group];
    if (!groupSchema) { errors.push(`unknown group: ${group}`); continue; }
    if (!isPlainObject(fields)) { errors.push(`${group} must be an object`); continue; }
    data[group] = {};
    for (const [key, value] of Object.entries(fields)) {
      const rule = groupSchema[key];
      if (!rule) errors.push(`${group}.${key} is not an accepted sensor field`);
      else if (!checkField(rule, value)) errors.push(`${group}.${key} must be ${describe(rule)}`);
      else data[group][key] = value;
    }
  }

  if (!errors.length && !Object.keys(data).length) errors.push('at least one of power, navigation, water is required');
  return errors.length ? { ok: false, errors } : { ok: true, data };
}

module.exports = { validateTelemetry };
