/**
 * MANDATORY SAFETY 4: GEOFENCE BREACH từ telemetry thật (MQTT boat01/telemetry/nav).
 * Ngoài geofence -> PWM = 0, dừng băng tải, EMERGENCY_HALT. Trả alert khi mới kích hoạt, ngược lại null.
 * Chỉ tin giá trị boolean `false`; giá trị sai kiểu bị bỏ qua.
 */
function applyGeofenceGuard(store) {
  if (store.navigation.is_inside_geofence !== false) return null;

  store.power.motor_left_pwm = 0;
  store.power.motor_right_pwm = 0;
  store.power.conveyor_power_state = false;
  store.power.conveyor_current_a = 0.0;

  if (store.navigation.nav_mode === 'EMERGENCY_HALT') return null;
  store.navigation.nav_mode = 'EMERGENCY_HALT';
  return {
    alert_id: Date.now(),
    triggered_at: new Date().toISOString(),
    device_id: 'BOAT_01',
    alert_code: 'GEOFENCE_BREACH',
    severity: 'CRITICAL',
    message: 'GEOFENCE: GNSS báo tàu ra ngoài hành lang luồng! PWM = 0, băng tải dừng, khóa EMERGENCY_HALT.',
    is_active: true
  };
}

module.exports = { applyGeofenceGuard };
