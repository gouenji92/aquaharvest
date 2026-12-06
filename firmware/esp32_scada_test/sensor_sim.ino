// ==============================================================================
// MÔ PHỎNG CẢM BIẾN ĐẦY ĐỦ 28 THÔNG SỐ TRÊN ESP32 (0.5 Hz — 2 giây / 1 lần gửi)
// - Tàu tự hành bám theo 6 mốc cầu thực tế Kênh Nhiêu Lộc - Thị Nghè (tuần hoàn).
// - Gửi đủ 11 trường power (gồm cutter_rpm, press_bar), 8 trường navigation (gồm drift_speed_ms),
//   9 trường water (gồm co_ppm, flow_m3h) qua MQTT boat01/telemetry/{power,nav,water} (fallback REST).
// - Chớp đèn LED xanh GPIO2 (120 ms, non-blocking) mỗi lần gửi thành công.
// - Lệnh Serial: s = bật/tắt gửi · j = kẹt băng tải 13.5A · b = khoang 81kg (vàng)
//                B = khoang 96kg (đầy) · l = pin 19.5% · g = ra/vào geofence
//                p = gửi pH = 15 (kiểm server từ chối 400) · r = RESET
// ==============================================================================

const unsigned long SIM_PERIOD_MS = 2000;     // 0.5 Hz (2 giây / 1 lần gửi)
const unsigned long SIM_LOG_MS = 2000;        // in Serial khớp nhịp gửi 2 giây/lần
unsigned long lastSimLog = 0;

struct Waypoint { float lat; float lng; };
const Waypoint CANAL_WPS[] = {
  { 10.79250f, 106.68280f },  // Cầu Công Lý
  { 10.79500f, 106.68720f },  // Khúc uốn 1
  { 10.79720f, 106.69280f },  // Cầu Kiệu
  { 10.79380f, 106.69960f },  // Cầu Hoàng Hoa Thám
  { 10.78960f, 106.70610f },  // Cầu Bùi Hữu Nghĩa
  { 10.78620f, 106.71120f }   // Cầu Thị Nghè
};
const int CANAL_WP_COUNT = sizeof(CANAL_WPS) / sizeof(CANAL_WPS[0]);

const float GEOFENCE_OFFSET_DEG = 0.01f;      // ~1.1 km: chắc chắn ra ngoài hành lang kênh
const float CONVEYOR_NOMINAL_A = 6.4f, CONVEYOR_JAM_A = 13.5f;
const float BIN_FILL_KG_PER_S = 0.25f;
const float SOC_DRAIN_PER_S = 0.015f;

struct SensorState {
  float soc, temp, binKg, lat, lng, heading;
  int wpIdx, wpDir;
  bool conveyorOn, jam, outside;
  String navMode;
};
SensorState sim;
bool simEnabled = true;
unsigned long lastSim = 0;

float noise(float amp) { return amp * ((float)random(-1000, 1001) / 1000.0f); }

void simReset() {
  sim = { 85.0f, 29.8f, 25.0f, CANAL_WPS[0].lat, CANAL_WPS[0].lng, 65.0f, 1, 1, true, false, false, "AUTO" };
}

void simStep() {
  float dt = SIM_PERIOD_MS / 1000.0f;
  bool moving = (sim.navMode == "AUTO");
  if (moving) {
    Waypoint tgt = CANAL_WPS[sim.wpIdx];
    float dy = (tgt.lat - sim.lat) * 111320.0f;
    float dx = (tgt.lng - sim.lng) * 109350.0f;
    float dist = sqrtf(dx * dx + dy * dy);
    float stepM = 12.0f * dt;  // di chuyển rõ nét dọc kênh trên bản đồ Leaflet
    if (dist <= stepM) {
      sim.lat = tgt.lat;
      sim.lng = tgt.lng;
      sim.wpIdx += sim.wpDir;
      if (sim.wpIdx >= CANAL_WP_COUNT) { sim.wpIdx = CANAL_WP_COUNT - 2; sim.wpDir = -1; }
      else if (sim.wpIdx < 0) { sim.wpIdx = 1; sim.wpDir = 1; }
    } else {
      sim.heading = fmodf(atan2f(dx, dy) * 180.0f / PI + 360.0f, 360.0f);
      sim.lat += (dy / dist) * stepM / 111320.0f;
      sim.lng += (dx / dist) * stepM / 109350.0f;
    }
  }
  if (sim.conveyorOn) sim.binKg = min(sim.binKg + BIN_FILL_KG_PER_S * dt, 120.0f);
  if (moving || sim.conveyorOn) sim.soc = max(sim.soc - SOC_DRAIN_PER_S * dt, 0.0f);
  sim.temp = 29.8f + noise(0.35f);
}

// Trạng thái chấp hành do server quyết định (REST response hoặc MQTT STATE_SYNC)
void simApplyState(const String& s) {
  sim.conveyorOn = s.indexOf("\"conveyor_power_state\":true") >= 0;
  int i = s.indexOf("\"nav_mode\":\"");
  if (i >= 0) { i += 12; sim.navMode = s.substring(i, s.indexOf('"', i)); }
  halted = (sim.navMode == "EMERGENCY_HALT");
}

int simSend(const char* json) {
  String resp;
  unsigned long ms = 0;
  int code = httpRequest("POST", "/api/telemetry/ingest", json, &resp, &ms);
  if (code == 200) {
    simApplyState(resp);
    serverOk = true;
  } else {
    Serial.printf("[SIM] HTTP %d %s\n", code, resp.c_str());
  }
  return code;
}

void simTick() {
  if (!simEnabled || millis() - lastSim < SIM_PERIOD_MS) return;
  lastSim = millis();
  simStep();

  bool running = (sim.navMode == "AUTO") && sim.conveyorOn;
  float conveyorA = sim.conveyorOn ? (sim.jam ? CONVEYOR_JAM_A : CONVEYOR_NOMINAL_A) + noise(0.35f) : 0.0f;
  float cutterRpm = running ? (850.0f + noise(25.0f)) : 0.0f;
  float pressBar  = running ? (4.5f + noise(0.25f)) : 0.0f;
  float voltage   = 24.0f + sim.soc / 100.0f * 1.6f;
  float solarV    = 36.2f + noise(0.6f);
  float solarW    = 180.0f + noise(18.0f);
  float lat       = sim.outside ? sim.lat + GEOFENCE_OFFSET_DEG : sim.lat;
  float heading   = fmodf(sim.heading + noise(1.2f) + 360.0f, 360.0f);
  float driftMs   = max(0.0f, 0.14f + noise(0.05f));
  float speedKmh  = (sim.navMode == "AUTO") ? (1.15f + noise(0.15f)) : 0.0f;
  float ec        = 412.0f + noise(8.0f);
  float coPpm     = max(0.1f, 1.8f + noise(0.45f));
  float flowM3h   = max(0.5f, 4.2f + noise(0.65f));

  char power[384], nav[320], water[384];
  snprintf(power, sizeof(power),
    "{\"battery_voltage\":%.2f,\"battery_current\":%.2f,\"battery_soc\":%.2f,\"battery_temp_c\":%.1f,"
    "\"solar_mppt_voltage\":%.1f,\"solar_mppt_current\":%.2f,\"solar_mppt_power_w\":%.1f,"
    "\"conveyor_current_a\":%.2f,\"bin_load_mass_kg\":%.2f,\"cutter_rpm\":%.0f,\"press_bar\":%.1f}",
    voltage, 14.2f + noise(0.8f), sim.soc, sim.temp,
    solarV, solarW / solarV, solarW, conveyorA, sim.binKg, cutterRpm, pressBar);

  snprintf(nav, sizeof(nav),
    "{\"latitude\":%.6f,\"longitude\":%.6f,\"heading_deg\":%.1f,\"speed_kmh\":%.2f,\"drift_speed_ms\":%.2f,"
    "\"satellites_tracked\":%d,\"rtk_fix_status\":\"RTK_FIX\",\"is_inside_geofence\":%s}",
    lat, sim.lng, heading, speedKmh, driftMs,
    18 + (int)noise(2.0f), sim.outside ? "false" : "true");

  snprintf(water, sizeof(water),
    "{\"water_temp_c\":%.2f,\"ph_level\":%.2f,\"dissolved_oxygen_mg_l\":%.2f,\"turbidity_ntu\":%.1f,"
    "\"ec_conductivity_us_cm\":%.1f,\"total_dissolved_solids_ppm\":%.1f,\"sampling_depth_m\":%.2f,"
    "\"co_ppm\":%.2f,\"flow_m3h\":%.2f}",
    28.4f + noise(0.25f), 7.35f + noise(0.06f), 4.85f + noise(0.08f), 34.5f + noise(2.5f),
    ec, ec / 2.0f, 0.30f + noise(0.02f), coPpm, flowM3h);

  bool sent = false;
  const char* via = "REST";
#if ENABLE_MQTT
  if (mqtt.connected()) {
    if (mqtt.getBufferSize() < 512) mqtt.setBufferSize(1024);
    bool ok1 = mqtt.publish("boat01/telemetry/power", power);
    mqtt.loop(); yield();
    bool ok2 = ok1 && mqtt.publish("boat01/telemetry/nav", nav);
    mqtt.loop(); yield();
    bool ok3 = ok2 && mqtt.publish("boat01/telemetry/water", water);
    mqtt.loop();
    if (ok3) {
      sent = true;
      via = "MQTT";
    } else {
      Serial.printf("[SIM] MQTT publish loi (state=%d, buf=%u, len=%u/%u/%u) -> fallback REST\n",
                    mqtt.state(), (unsigned)mqtt.getBufferSize(),
                    (unsigned)strlen(power), (unsigned)strlen(nav), (unsigned)strlen(water));
      mqtt.disconnect();
    }
  }
#endif
  if (!sent) {
    char json[1152];
    snprintf(json, sizeof(json), "{\"power\":%s,\"navigation\":%s,\"water\":%s}", power, nav, water);
    sent = simSend(json) == 200;
    via = "REST";
  }

  if (sent) ledPulseUntil = millis() + 120;  // chớp LED xanh GPIO2 120 ms mỗi lần gửi thành công

  if (sent && millis() - lastSimLog >= SIM_LOG_MS) {
    lastSimLog = millis();
    Serial.printf("[SIM %s] SOC %.1f%% | conv %.1fA | cut %.0fRPM | bin %.1fkg | CO %.1f | flow %.1f | WP%d\n",
                  via, sim.soc, conveyorA, cutterRpm, sim.binKg, coPpm, flowM3h, sim.wpIdx + 1);
  }
}

bool simCommand(char c) {
  if (c == 's') { simEnabled = !simEnabled; Serial.printf("[SIM] gui cam bien: %s\n", simEnabled ? "BAT" : "TAT"); return true; }
  if (c == 'j') { sim.jam = !sim.jam; Serial.printf("[SIM] ket bang tai 13.5A: %s\n", sim.jam ? "BAT" : "TAT"); return true; }
  if (c == 'b') { sim.binKg = 81.0f; Serial.println("[SIM] khoang = 81 kg (canh bao vang)"); return true; }
  if (c == 'B') { sim.binKg = 96.0f; Serial.println("[SIM] khoang = 96 kg (day -> ngat bang tai + RTB)"); return true; }
  if (c == 'l') { sim.soc = 19.5f; Serial.println("[SIM] pin = 19.5% (pin yeu -> RTB)"); return true; }
  if (c == 'g') { sim.outside = !sim.outside; Serial.printf("[SIM] geofence: %s\n", sim.outside ? "NGOAI hanh lang" : "TRONG hanh lang"); return true; }
  if (c == 'p') { Serial.println("[SIM] gui pH = 15 (ky vong HTTP 400)..."); simSend("{\"water\":{\"ph_level\":15}}"); return true; }
  if (c == 'r') { resetServer(); simReset(); Serial.println("[SIM] da RESET server va mo phong"); return true; }
  return false;
}
