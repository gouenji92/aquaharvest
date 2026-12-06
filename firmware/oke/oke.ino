// ==============================================================================
// OKE.INO — ESP32 GIẢ LẬP CẢM BIẾN 28 THÔNG SỐ + ĐIỀU KHIỂN SCADA & LED QUA MQTT
// - Kết nối Wi-Fi + MQTT Broker (Mosquitto 1883), tự fallback sang REST HTTP (:3000)
// - Gửi 28 trường telemetry mỗi 2 giây (0.5 Hz) lên web AquaHarvest SCADA
// - Nhận lệnh từ web/server: boat01/commands/#, boat01/alerts/critical, esp32c3/led/set
// - Serial 115200: s=bật/tắt | j=kẹt 13.5A | b=81kg | B=96kg | l=pin 19.5% | g=geofence | r=RESET | h=help
// ==============================================================================
#include <WiFi.h>
#include <HTTPClient.h>
#include "src/PubSubClient/PubSubClient.h" // PubSubClient kèm sẵn trong sketch

// --- Cấu hình Wi-Fi, MQTT Broker & REST Server (cùng máy LAN) ---
const char* WIFI_SSID       = "iPhone";
const char* WIFI_PASSWORD   = "12345678";
const char* MQTT_HOST       = "172.20.10.2";
const int   MQTT_PORT       = 1883;
const char* SERVER_BASE_URL = "http://172.20.10.2:3000"; // Fallback REST khi MQTT chưa sẵn sàng

// --- Cấu hình chân LED ---
// ESP32 thường / LED rời: GPIO2 (ACTIVE_LOW = false). ESP32-C3 LED onboard: GPIO8 (ACTIVE_LOW = true)
const int  LED_PIN        = 2;
const bool LED_ACTIVE_LOW = false;

// --- Topic MQTT điều khiển LED riêng ---
const char* TOPIC_LED_CMD   = "esp32c3/led/set";
const char* TOPIC_LED_STATE = "esp32c3/led/state";

// --- Thông số mô phỏng 6 mốc cầu Kênh Nhiêu Lộc - Thị Nghè ---
const unsigned long SIM_PERIOD_MS = 2000;
const unsigned long MQTT_RETRY_MS = 2000;
const float GEOFENCE_OFFSET_DEG   = 0.01f;
const float CONVEYOR_NOMINAL_A    = 6.4f;
const float CONVEYOR_JAM_A        = 13.5f;
const float BIN_FILL_KG_PER_S     = 0.25f;
const float SOC_DRAIN_PER_S       = 0.015f;

struct Waypoint { float lat; float lng; };
const Waypoint CANAL_WPS[] = {
  { 10.79250f, 106.68280f }, // Cầu Công Lý
  { 10.79500f, 106.68720f }, // Khúc uốn 1
  { 10.79720f, 106.69280f }, // Cầu Kiệu
  { 10.79380f, 106.69960f }, // Cầu Hoàng Hoa Thám
  { 10.78960f, 106.70610f }, // Cầu Bùi Hữu Nghĩa
  { 10.78620f, 106.71120f }  // Cầu Thị Nghè
};
const int CANAL_WP_COUNT = sizeof(CANAL_WPS) / sizeof(CANAL_WPS[0]);

struct SensorState {
  float soc, temp, binKg, lat, lng, heading;
  int wpIdx, wpDir;
  bool conveyorOn, jam, outside;
  String navMode;
};

WiFiClient netClient;
PubSubClient mqtt(netClient);
SensorState sim;

bool simEnabled    = true;
bool halted        = false;
bool ledManualOn   = false;
unsigned long lastMqttRetry = 0;
unsigned long lastSim       = 0;
unsigned long ledPulseUntil = 0;

// ---------------- Tiện ích LED & nhiễu ----------------
void writeLedRaw(bool on) {
  digitalWrite(LED_PIN, LED_ACTIVE_LOW ? (on ? LOW : HIGH) : (on ? HIGH : LOW));
}

void setLed(bool on) {
  ledManualOn = on;
  writeLedRaw(on);
  if (mqtt.connected()) mqtt.publish(TOPIC_LED_STATE, on ? "ON" : "OFF", true);
  Serial.printf("[LED] Trang thai: %s\n", on ? "ON" : "OFF");
}

float noise(float amp) {
  return amp * ((float)random(-1000, 1001) / 1000.0f);
}

void simReset() {
  sim = { 85.0f, 29.8f, 25.0f, CANAL_WPS[0].lat, CANAL_WPS[0].lng, 65.0f, 1, 1, true, false, false, "AUTO" };
  halted = false;
}

// Cập nhật trạng thái chấp hành mà server gửi xuống (MQTT STATE_SYNC hoặc REST response)
void simApplyState(const String& s) {
  if (s.indexOf("\"conveyor_power_state\":") >= 0) {
    sim.conveyorOn = s.indexOf("\"conveyor_power_state\":true") >= 0;
  }
  int i = s.indexOf("\"nav_mode\":\"");
  if (i >= 0) {
    i += 12;
    int end = s.indexOf('"', i);
    if (end > i) sim.navMode = s.substring(i, end);
  }
  halted = (sim.navMode == "EMERGENCY_HALT");
}

// ---------------- REST Fallback (HTTP POST lên port 3000) ----------------
int httpPostJson(const char* path, const char* body, String* resp) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  static WiFiClient httpNet;
  static HTTPClient http;
  httpNet.setNoDelay(true);
  http.setReuse(true);
  http.setTimeout(3000);
  http.begin(httpNet, String(SERVER_BASE_URL) + path);
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body ? body : "{}");
  String payload = code > 0 ? http.getString() : String();
  if (resp) *resp = payload;
  http.end();
  return code;
}

// ---------------- MQTT: Nhận lệnh từ Server/Web (Downlink) ----------------
void onMqttMessage(char* topic, byte* payload, unsigned int len) {
  String msg((const char*)payload, len);

  // 1) Đồng bộ trạng thái chấp hành 1 Hz từ server (không in log để đỡ ngập Serial)
  if (strcmp(topic, "boat01/commands/actuator") == 0 && msg.indexOf("\"STATE_SYNC\"") >= 0) {
    simApplyState(msg);
    return;
  }

  Serial.printf("[MQTT <-] %s : %s\n", topic, msg.c_str());

  // 2) Điều khiển LED riêng qua esp32c3/led/set
  if (strcmp(topic, TOPIC_LED_CMD) == 0) {
    String cmd = msg;
    cmd.trim();
    cmd.toUpperCase();
    if (cmd == "1" || cmd == "ON" || cmd == "TRUE") setLed(true);
    else if (cmd == "0" || cmd == "OFF" || cmd == "FALSE") setLed(false);
    return;
  }

  // 3) Lệnh E-Stop khẩn cấp từ web/server
  if (strcmp(topic, "boat01/alerts/critical") == 0 && msg.indexOf("E_STOP") >= 0) {
    sim.navMode = "EMERGENCY_HALT";
    sim.conveyorOn = false;
    halted = true;
    return;
  }

  // 4) Lệnh actuator khác (CONVEYOR_START / STOP / REVERSE)
  if (strcmp(topic, "boat01/commands/actuator") == 0) {
    simApplyState(msg);
  }
}

void connectMqtt() {
  if (mqtt.connected() || millis() - lastMqttRetry < MQTT_RETRY_MS) return;
  lastMqttRetry = millis();

  netClient.setNoDelay(true);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(1024);
  mqtt.setSocketTimeout(2);
  mqtt.setCallback(onMqttMessage);

  String clientId = "esp32-sim-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  Serial.printf("[MQTT] Dang ket noi toi %s:%d...\n", MQTT_HOST, MQTT_PORT);

  if (mqtt.connect(clientId.c_str())) {
    Serial.println("[MQTT] Da ket noi thanh cong!");
    mqtt.subscribe(TOPIC_LED_CMD);
    mqtt.subscribe("boat01/commands/#");
    mqtt.subscribe("boat01/alerts/critical");
    mqtt.publish(TOPIC_LED_STATE, ledManualOn ? "ON" : "OFF", true);
  } else {
    Serial.printf("[MQTT] Loi ket noi, rc=%d (se dung REST fallback)\n", mqtt.state());
  }
}

// ---------------- Động lực học & Bắn 28 thông số lên Web (Uplink) ----------------
void simStep() {
  float dt = SIM_PERIOD_MS / 1000.0f;
  bool moving = (sim.navMode == "AUTO");
  if (moving) {
    Waypoint tgt = CANAL_WPS[sim.wpIdx];
    float dy = (tgt.lat - sim.lat) * 111320.0f;
    float dx = (tgt.lng - sim.lng) * 109350.0f;
    float dist = sqrtf(dx * dx + dy * dy);
    float stepM = 12.0f * dt;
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

void simTick() {
  if (!simEnabled || millis() - lastSim < SIM_PERIOD_MS) return;
  lastSim = millis();
  simStep();

  bool running    = (sim.navMode == "AUTO") && sim.conveyorOn;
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

  // Ưu tiên gửi qua MQTT (3 topic song song)
  if (mqtt.connected()) {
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
      Serial.printf("[SIM] MQTT publish loi (rc=%d) -> fallback REST\n", mqtt.state());
      mqtt.disconnect();
    }
  }

  // Tự động dự phòng qua HTTP POST /api/telemetry/ingest nếu MQTT chưa nối
  if (!sent) {
    char json[1152];
    snprintf(json, sizeof(json), "{\"power\":%s,\"navigation\":%s,\"water\":%s}", power, nav, water);
    String resp;
    int code = httpPostJson("/api/telemetry/ingest", json, &resp);
    if (code == 200) {
      simApplyState(resp);
      sent = true;
      via = "REST";
    } else {
      Serial.printf("[SIM] REST loi HTTP %d\n", code);
    }
  }

  if (sent) {
    ledPulseUntil = millis() + 120; // Chớp LED xanh 120 ms báo vừa gửi thành công
    Serial.printf("[SIM %s] SOC %.1f%% | conv %.1fA | cut %.0fRPM | bin %.1fkg | CO %.1f | flow %.1f | WP%d\n",
                  via, sim.soc, conveyorA, cutterRpm, sim.binKg, coPpm, flowM3h, sim.wpIdx + 1);
  }
}

void printHelp() {
  Serial.println("Lenh Serial: s=bat/tat gui | j=ket 13.5A | b=khoang 81kg | B=khoang 96kg");
  Serial.println("             l=pin 19.5%   | g=geofence  | r=RESET       | h=tro giup");
}

void handleSerial() {
  if (!Serial.available()) return;
  char c = Serial.read();
  if (c == 's') { simEnabled = !simEnabled; Serial.printf("[SIM] gui cam bien: %s\n", simEnabled ? "BAT" : "TAT"); }
  else if (c == 'j') { sim.jam = !sim.jam; Serial.printf("[SIM] ket bang tai 13.5A: %s\n", sim.jam ? "BAT" : "TAT"); }
  else if (c == 'b') { sim.binKg = 81.0f; Serial.println("[SIM] khoang = 81 kg (canh bao vang)"); }
  else if (c == 'B') { sim.binKg = 96.0f; Serial.println("[SIM] khoang = 96 kg (day -> ngat bang tai + RTB)"); }
  else if (c == 'l') { sim.soc = 19.5f; Serial.println("[SIM] pin = 19.5% (pin yeu -> RTB)"); }
  else if (c == 'g') { sim.outside = !sim.outside; Serial.printf("[SIM] geofence: %s\n", sim.outside ? "NGOAI hanh lang" : "TRONG hanh lang"); }
  else if (c == 'r') { httpPostJson("/api/simulation/scenario", "{\"scenario\":\"RESET\"}", nullptr); simReset(); Serial.println("[SIM] da RESET"); }
  else if (c == 'h') printHelp();
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  writeLedRaw(false);
  simReset();

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false); // Tắt modem sleep để nhận lệnh E-Stop downlink < 100 ms
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("Dang ket noi WiFi '%s'", WIFI_SSID);

  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }
  Serial.printf("\nWiFi OK! IP ESP32: %s\n", WiFi.localIP().toString().c_str());
  printHelp();
  connectMqtt();
}

void loop() {
  handleSerial();

  if (WiFi.status() == WL_CONNECTED) {
    if (!mqtt.connected()) connectMqtt();
    else mqtt.loop();
    simTick();
  }

  // Điều khiển hiển thị LED: giữ sáng nếu E-Stop hoặc bật tay, ngược lại chớp 120 ms khi gửi gói tin
  bool ledOn = halted || ledManualOn || (millis() < ledPulseUntil);
  writeLedRaw(ledOn);
}
