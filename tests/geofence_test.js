// Unit test Safety #4 (geofence) cho đường telemetry MQTT: node tests/geofence_test.js
const assert = require('assert');
const { applyGeofenceGuard } = require('../services/geofenceGuard');

function makeStore(overrides = {}) {
  return {
    power: { motor_left_pwm: 180, motor_right_pwm: 180, conveyor_power_state: true, conveyor_current_a: 6.4 },
    navigation: { is_inside_geofence: true, nav_mode: 'AUTO', ...overrides }
  };
}

const cases = [
  ['ngoai geofence -> PWM 0, bang tai dung, EMERGENCY_HALT, alert GEOFENCE_BREACH', () => {
    const s = makeStore({ is_inside_geofence: false });
    const alert = applyGeofenceGuard(s);
    assert.strictEqual(s.power.motor_left_pwm, 0);
    assert.strictEqual(s.power.motor_right_pwm, 0);
    assert.strictEqual(s.power.conveyor_power_state, false);
    assert.strictEqual(s.navigation.nav_mode, 'EMERGENCY_HALT');
    assert.strictEqual(alert.alert_code, 'GEOFENCE_BREACH');
  }],
  ['trong geofence -> khong doi gi', () => {
    const s = makeStore();
    assert.strictEqual(applyGeofenceGuard(s), null);
    assert.strictEqual(s.power.motor_left_pwm, 180);
    assert.strictEqual(s.navigation.nav_mode, 'AUTO');
  }],
  ['da EMERGENCY_HALT -> van ep PWM 0 nhung khong lap alert', () => {
    const s = makeStore({ is_inside_geofence: false, nav_mode: 'EMERGENCY_HALT' });
    s.power.motor_left_pwm = 50;
    assert.strictEqual(applyGeofenceGuard(s), null);
    assert.strictEqual(s.power.motor_left_pwm, 0);
  }],
  ['gia tri khong phai boolean ("false") -> bo qua, khong kich hoat', () => {
    const s = makeStore({ is_inside_geofence: 'false' });
    assert.strictEqual(applyGeofenceGuard(s), null);
    assert.strictEqual(s.navigation.nav_mode, 'AUTO');
  }]
];

let failed = 0;
for (const [name, fn] of cases) {
  try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
console.log(`${cases.length - failed}/${cases.length} PASS`);
process.exit(failed ? 1 : 0);
