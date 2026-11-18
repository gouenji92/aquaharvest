// ==============================================================================
// MÔ PHỎNG CẢM BIẾN (tab phụ) — ESP32 tự sinh số liệu như tàu thật, 1 Hz
// gửi POST /api/telemetry/ingest. Server áp 5 logic an toàn lên số liệu này,
// ESP32 đọc lại trạng thái (conveyor, nav_mode) để mô phỏng phản ứng phần cứng.
// Lệnh Serial: s = bật/tắt gửi · j = kẹt băng tải 13.5A · b = khoang 81kg (vàng)
//              B = khoang 96kg (đầy) · l = pin 19.5% · g = ra/vào geofence
//              p = gửi pH = 15 (kiểm server từ chối 400) · r = RESET (cả server lẫn mô phỏng)
// ==============================================================================

const unsigned long SIM_PERIOD_MS = 1000;
const float BASE_LAT = 10.7925, BASE_LNG = 106.6828;
const float GEOFENCE_OFFSET_DEG = 0.01;       // ~1.1 km: chắc chắn ra ngoài hành lang kênh
const float CONVEYOR_NOMINAL_A = 6.4, CONVEYOR_JAM_A = 13.5;
const float BIN_FILL_KG_PER_S = 0.25;
const float SOC_DRAIN_PER_S = 0.015;

struct SensorState {
  float soc, temp, binKg, lat, lng, heading;
  bool conveyorOn, jam, outside;
  String navMode;
};
SensorState sim;
bool simEnabled = true;
unsigned long lastSim = 0;

float noise(float amp) { return amp * ((float)random(-1000, 1001) / 1000.0f); }

void simReset() {
  sim = {85.0f, 29.8f, 25.0f, BASE_LAT, BASE_LNG, 65.0f, true, false, false, "AUTO"};
}

void simStep() {
  float dt = SIM_PERIOD_MS / 1000.0f;
  bool moving = (sim.navMode == "AUTO");
  if (moving) {
    float rad = sim.heading * PI / 180.0f;
    sim.lat += 0.25f * dt * cos(rad) / 111320.0f;   // ~0.9 km/h
    sim.lng += 0.25f * dt * sin(rad) / 109350.0f;
  }
  if (sim.conveyorOn) sim.binKg = min(sim.binKg + BIN_FILL_KG_PER_S * dt, 120.0f);
  if (moving || sim.conveyorOn) sim.soc = max(sim.soc - SOC_DRAIN_PER_S * dt, 0.0f);
  sim.temp = 29.8f + noise(0.3f);
}

int simSend(const char* json) {
  String resp;
  unsigned long ms = 0;
  int code = httpRequest("POST", "/api/telemetry/ingest", json, &resp, &ms);
  if (code == 200) {
    sim.conveyorOn = resp.indexOf("\"conveyor_power_state\":true") >= 0;
    int i = resp.indexOf("\"nav_mode\":\"");
    if (i >= 0) { i += 12; sim.navMode = resp.substring(i, resp.indexOf('"', i)); }
    halted = (sim.navMode == "EMERGENCY_HALT");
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

  float conveyorA = sim.conveyorOn ? (sim.jam ? CONVEYOR_JAM_A : CONVEYOR_NOMINAL_A) + noise(0.3f) : 0.0f;
  float voltage = 24.0f + sim.soc / 100.0f * 1.6f;
  float solarW = 180.0f + noise(15.0f);
  float lat = sim.outside ? sim.lat + GEOFENCE_OFFSET_DEG : sim.lat;
  float ec = 412.0f + noise(5.0f);

  char json[640];
  snprintf(json, sizeof(json),
    "{\"power\":{\"battery_voltage\":%.2f,\"battery_current\":%.2f,\"battery_soc\":%.2f,\"battery_temp_c\":%.1f,"
    "\"solar_mppt_voltage\":%.1f,\"solar_mppt_current\":%.2f,\"solar_mppt_power_w\":%.1f,"
    "\"conveyor_current_a\":%.2f,\"bin_load_mass_kg\":%.2f},"
    "\"navigation\":{\"latitude\":%.6f,\"longitude\":%.6f,\"heading_deg\":%.1f,\"speed_kmh\":%.2f,"
    "\"satellites_tracked\":%d,\"rtk_fix_status\":\"RTK_FIX\",\"is_inside_geofence\":%s},"
    "\"water\":{\"water_temp_c\":%.2f,\"ph_level\":%.2f,\"dissolved_oxygen_mg_l\":%.2f,\"turbidity_ntu\":%.1f,"
    "\"ec_conductivity_us_cm\":%.1f,\"total_dissolved_solids_ppm\":%.1f,\"sampling_depth_m\":0.30}}",
    voltage, 14.2f + noise(0.8f), sim.soc, sim.temp,
    36.2f + noise(0.5f), solarW / 36.2f, solarW,
    conveyorA, sim.binKg,
    lat, sim.lng, sim.heading, sim.navMode == "AUTO" ? 0.9f + noise(0.05f) : 0.0f,
    18 + (int)noise(2.0f), sim.outside ? "false" : "true",
    28.4f + noise(0.2f), 7.35f + noise(0.05f), 4.85f + noise(0.06f), 34.5f + noise(2.0f),
    ec, ec / 2.0f);

  if (simSend(json) == 200) {
    Serial.printf("[SIM] SOC %.1f%% | conv %.1fA %s | bin %.1fkg | geofence %s | mode %s\n",
                  sim.soc, conveyorA, sim.conveyorOn ? "ON" : "OFF", sim.binKg,
                  sim.outside ? "NGOAI" : "trong", sim.navMode.c_str());
  }
}

// Trả true nếu lệnh thuộc mô phỏng cảm biến
bool simCommand(char c) {
  switch (c) {
    case 's': simEnabled = !simEnabled; Serial.printf("[SIM] gui cam bien: %s\n", simEnabled ? "BAT" : "TAT"); return true;
    case 'j': sim.jam = !sim.jam; Serial.printf("[SIM] ket bang tai: %s\n", sim.jam ? "BAT (13.5A)" : "TAT"); return true;
    case 'b': sim.binKg = 81.0f; Serial.println("[SIM] khoang = 81kg -> cho BIN_WARNING"); return true;
    case 'B': sim.binKg = 96.0f; Serial.println("[SIM] khoang = 96kg -> cho BIN_FULL + RETURN_TO_BASE"); return true;
    case 'l': sim.soc = 19.5f; Serial.println("[SIM] pin = 19.5% -> cho BATTERY_LOW + RETURN_TO_BASE"); return true;
    case 'g': sim.outside = !sim.outside; Serial.printf("[SIM] geofence: %s\n", sim.outside ? "RA NGOAI -> cho GEOFENCE_BREACH" : "vao lai (can r de mo khoa)"); return true;
    case 'p': {
      int code = simSend("{\"water\":{\"ph_level\":15}}");
      Serial.printf("[SIM] gui pH=15 -> HTTP %d %s\n", code, code == 400 ? "(DUNG: server tu choi)" : "(SAI: phai la 400)");
      return true;
    }
    case 'r':
      httpRequest("POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", nullptr, nullptr);
      simReset();
      halted = false;
      Serial.println("[SIM] Da RESET server + mo phong");
      return true;
  }
  return false;
}
