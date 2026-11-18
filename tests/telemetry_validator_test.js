// Unit test validator cho POST /api/telemetry/ingest: node tests/telemetry_validator_test.js
const assert = require('assert');
const { validateTelemetry } = require('../services/telemetryValidator');

const cases = [
  ['goi hop le 3 nhom -> ok, giu nguyen gia tri', () => {
    const r = validateTelemetry({
      power: { battery_soc: 84.5, battery_voltage: 25.4, conveyor_current_a: 6.4, bin_load_mass_kg: 30 },
      navigation: { latitude: 10.7925, longitude: 106.6828, is_inside_geofence: true, rtk_fix_status: 'RTK_FIX' },
      water: { ph_level: 7.3, dissolved_oxygen_mg_l: 4.8 }
    });
    assert.strictEqual(r.ok, true, JSON.stringify(r.errors));
    assert.strictEqual(r.data.power.battery_soc, 84.5);
    assert.strictEqual(r.data.navigation.is_inside_geofence, true);
  }],
  ['chi 1 nhom -> ok', () => {
    assert.strictEqual(validateTelemetry({ water: { ph_level: 7 } }).ok, true);
  }],
  ['pH ngoai [0,14] -> loi', () => {
    const r = validateTelemetry({ water: { ph_level: 15 } });
    assert.strictEqual(r.ok, false);
    assert.ok(r.errors.some(e => e.includes('ph_level')));
  }],
  ['SOC ngoai [0,100] -> loi', () => {
    assert.strictEqual(validateTelemetry({ power: { battery_soc: -1 } }).ok, false);
    assert.strictEqual(validateTelemetry({ power: { battery_soc: 100.1 } }).ok, false);
  }],
  ['sai kieu (chuoi so) -> loi', () => {
    assert.strictEqual(validateTelemetry({ power: { battery_soc: '50' } }).ok, false);
    assert.strictEqual(validateTelemetry({ navigation: { is_inside_geofence: 'false' } }).ok, false);
  }],
  ['NaN/Infinity -> loi', () => {
    assert.strictEqual(validateTelemetry({ power: { battery_soc: NaN } }).ok, false);
  }],
  ['truong la / truong dieu khien (nav_mode, PWM, conveyor_power_state) -> loi', () => {
    assert.strictEqual(validateTelemetry({ navigation: { nav_mode: 'AUTO' } }).ok, false);
    assert.strictEqual(validateTelemetry({ power: { motor_left_pwm: 255 } }).ok, false);
    assert.strictEqual(validateTelemetry({ power: { conveyor_power_state: true } }).ok, false);
    assert.strictEqual(validateTelemetry({ hacker: {} }).ok, false);
  }],
  ['rtk_fix_status ngoai enum -> loi', () => {
    assert.strictEqual(validateTelemetry({ navigation: { rtk_fix_status: 'WHATEVER' } }).ok, false);
  }],
  ['body rong / khong phai object -> loi', () => {
    assert.strictEqual(validateTelemetry({}).ok, false);
    assert.strictEqual(validateTelemetry(null).ok, false);
    assert.strictEqual(validateTelemetry({ power: [] }).ok, false);
  }]
];

let failed = 0;
for (const [name, fn] of cases) {
  try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
console.log(`${cases.length - failed}/${cases.length} PASS`);
process.exit(failed ? 1 : 0);
