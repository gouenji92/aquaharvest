// ==============================================================================
// ESP32 SYSTEM TEST — AquaHarvest SCADA (chạy với `node server.js` trên máy LAN)
//  Tầng A (REST, luôn chạy): 12 REST API + 5 logic an toàn qua kịch bản server.
//  Tầng B (MQTT, ENABLE_MQTT=1): đường phần cứng thật ESP32 -> Mosquitto -> server.
//  Nút BOOT (GPIO0): E-Stop vật lý bất cứ lúc nào.
//  LED GPIO2: SÁNG = EMERGENCY_HALT · TẮT = bình thường · NHÁY = mất WiFi/server.
//  Mô phỏng cảm biến (tab sensor_sim.ino): gửi số liệu 1 Hz lên /api/telemetry/ingest.
//  Serial 115200: gõ h để xem toàn bộ lệnh.
// ==============================================================================
#include <WiFi.h>
#include <HTTPClient.h>
#include "secrets.h"  // copy secrets.h.example -> secrets.h

#ifndef ENABLE_MQTT
#define ENABLE_MQTT 0
#endif
#if ENABLE_MQTT
#include "src/PubSubClient/PubSubClient.h"  // PubSubClient 2.8 (MIT) kèm sẵn trong sketch, không cần cài thư viện
WiFiClient netClient;
PubSubClient mqtt(netClient);
String lastTopic, lastMsg;
#endif

const int LED_PIN = 2;
const int BUTTON_PIN = 0;
const unsigned long POLL_MS = 1000;
const unsigned long DEBOUNCE_MS = 50;
const int HTTP_TIMEOUT_MS = 3000;
const unsigned long WIFI_DIAG_MS = 15000;
const unsigned long HTTP_SLOW_MS = 500;     // request chậm hơn -> in log để chẩn đoán   // chưa vào WiFi sau 15 s -> in chẩn đoán
const unsigned long ESTOP_MAX_MS = 100;     // Safety #1
const unsigned long SETTLE_MS = 2500;       // chờ ticker 1 Hz của server xử lý

bool lastButton = HIGH;
unsigned long lastPoll = 0, lastEdge = 0, ledPulseUntil = 0;
bool serverOk = false, halted = false;
int passCount = 0, failCount = 0;

// ---------------- HTTP ----------------
int httpRequest(const char* method, const char* path, const char* body, String* resp, unsigned long* ms) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  static WiFiClient net;   // tắt Nagle: header + body đi ngay, không chờ ACK trễ của PC
  static HTTPClient http;  // giữ kết nối keep-alive, tránh bắt tay TCP mỗi request
  net.setNoDelay(true);
  http.setReuse(true);
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.begin(net, String(SERVER_BASE_URL) + path);
#ifdef DEVICE_KEY
  http.addHeader("X-Device-Key", DEVICE_KEY);
#endif
  unsigned long t0 = millis();
  int code;
  if (strcmp(method, "POST") == 0) {
    http.addHeader("Content-Type", "application/json");
    code = http.POST(body ? body : "{}");
  } else {
    code = http.GET();
  }
  unsigned long elapsed = millis() - t0;
  if (ms) *ms = elapsed;
  if (code < 0 || elapsed > HTTP_SLOW_MS)
    Serial.printf("[HTTP] %s %s -> %d (%s) %lu ms\n", method, path, code, http.errorToString(code).c_str(), elapsed);
  // Luôn đọc hết body: còn sót byte trong socket keep-alive thì request sau bị lệch -> timeout (-11)
  String payload = code > 0 ? http.getString() : String();
  if (resp) *resp = payload;
  http.end();
  return code;
}

void report(const char* name, bool ok, const String& detail) {
  ok ? passCount++ : failCount++;
  Serial.printf("  [%s] %-42s %s\n", ok ? "PASS" : "FAIL", name, detail.c_str());
}

// ---------------- TẦNG A: bảng kịch bản REST ----------------
// checkPath = nullptr -> kiểm expect trong response của chính request.
// checkPath != nullptr -> chờ SETTLE_MS rồi GET checkPath và kiểm expect.
// maxMs = 0 -> không giới hạn độ trễ.
struct Step {
  const char* name; const char* method; const char* path; const char* body;
  int expectCode; const char* checkPath; const char* expect; unsigned long maxMs;
};

const Step STEPS[] = {
// STEPS_BEGIN
  {"RESET ve trang thai danh dinh", "POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", 200, nullptr, "\"success\":true", 0},
  {"API1 GET /api/devices", "GET", "/api/devices", nullptr, 200, nullptr, "\"device_id\":\"BOAT_01\"", 0},
  {"API2 GET /api/devices/BOAT_01", "GET", "/api/devices/BOAT_01", nullptr, 200, nullptr, "\"device_type\":\"HARVESTER_BOAT\"", 0},
  {"API2 GET thiet bi khong ton tai -> 404", "GET", "/api/devices/NOPE", nullptr, 404, nullptr, "", 0},
  {"API3 GET /api/trips/active", "GET", "/api/trips/active", nullptr, 200, nullptr, "\"success\":true", 0},
  {"API4 POST /api/trips/start", "POST", "/api/trips/start", "{\"operator_name\":\"ESP32 Test\"}", 201, nullptr, "\"status\":\"IN_PROGRESS\"", 0},
  {"API5 POST /api/trips/end", "POST", "/api/trips/end", "{}", 200, nullptr, "\"status\":\"COMPLETED\"", 0},
  {"API6 GET telemetry/power", "GET", "/api/telemetry/power/latest", nullptr, 200, nullptr, "\"battery_soc\"", 0},
  {"API7 GET telemetry/navigation", "GET", "/api/telemetry/navigation/latest", nullptr, 200, nullptr, "\"nav_mode\":\"AUTO\"", 0},
  {"API8 GET telemetry/water", "GET", "/api/telemetry/water/latest", nullptr, 200, nullptr, "\"ph_level\"", 0},
  {"API9 GET /api/ai/detections", "GET", "/api/ai/detections", nullptr, 200, nullptr, "\"success\":true", 0},
  {"SAFE2 Reverse bi khoa khi AUTO -> 403", "POST", "/api/commands/actuator", "{\"reverse\":true}", 403, nullptr, "\"success\":false", 0},
  {"MODE AUTO: bat dao cat tay -> 409 (tu thu gom)", "POST", "/api/commands/actuator", "{\"action\":\"CUTTER_START\"}", 409, nullptr, "\"success\":false", 0},
  {"MODE chuyen MANUAL", "POST", "/api/commands/mode", "{\"nav_mode\":\"MANUAL\"}", 200, nullptr, "\"nav_mode\":\"MANUAL\"", 0},
  {"API10 POST thrust 120/120 (MANUAL)", "POST", "/api/commands/thrust", "{\"left_pwm\":120,\"right_pwm\":120}", 200, nullptr, "\"left_pwm\":120", 0},
  {"API11 POST conveyor START (MANUAL)", "POST", "/api/commands/actuator", "{\"action\":\"CONVEYOR_START\"}", 200, nullptr, "\"conveyor_power_state\":true", 0},
  {"SAFE1 E-Stop < 100 ms", "POST", "/api/commands/actuator", "{\"estop\":true}", 200, nullptr, "\"motor_left_pwm\":0", 100},
  {"SAFE1 nav_mode = EMERGENCY_HALT", "GET", "/api/telemetry/navigation/latest", nullptr, 200, nullptr, "\"nav_mode\":\"EMERGENCY_HALT\"", 0},
  {"SAFE1 Thrust bi khoa sau E-Stop -> 423", "POST", "/api/commands/thrust", "{\"left_pwm\":200,\"right_pwm\":200}", 423, nullptr, "\"success\":false", 0},
  {"SAFE2 Reverse mo khoa sau E-Stop", "POST", "/api/commands/actuator", "{\"reverse\":true}", 200, nullptr, "\"success\":true", 0},
  {"RESET", "POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", 200, nullptr, "\"success\":true", 0},
  {"SAFE2 Ket bang tai -> ngat conveyor", "POST", "/api/simulation/scenario", "{\"scenario\":\"CONVEYOR_STALL\"}", 200, "/api/telemetry/power/latest", "\"conveyor_power_state\":false", 0},
  {"RESET", "POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", 200, nullptr, "\"success\":true", 0},
  {"SAFE3 Day khoang -> RETURN_TO_BASE", "POST", "/api/simulation/scenario", "{\"scenario\":\"BIN_FULL\"}", 200, "/api/telemetry/navigation/latest", "\"nav_mode\":\"RETURN_TO_BASE\"", 0},
  {"RESET", "POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", 200, nullptr, "\"success\":true", 0},
  {"SAFE4 Pin yeu -> RETURN_TO_BASE", "POST", "/api/simulation/scenario", "{\"scenario\":\"BATTERY_LOW\"}", 200, "/api/telemetry/navigation/latest", "\"nav_mode\":\"RETURN_TO_BASE\"", 0},
  {"RESET", "POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", 200, nullptr, "\"success\":true", 0},
  {"SAFE4 Vuot geofence -> PWM 0", "POST", "/api/simulation/scenario", "{\"scenario\":\"GEOFENCE_BREACH\"}", 200, "/api/telemetry/power/latest", "\"motor_left_pwm\":0", 0},
  {"RESET", "POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", 200, nullptr, "\"success\":true", 0},
  {"API12 GET /api/compost/batches", "GET", "/api/compost/batches", nullptr, 200, nullptr, "\"batch_code\":\"COMP-202611-001\"", 0},
  {"SAFE5 Xuat QR me dat QCVN", "POST", "/api/compost/export-qr", "{\"batch_code\":\"COMP-202611-001\"}", 200, nullptr, "\"verification_url\"", 0},
  {"SAFE5 Me khong ton tai -> 404", "POST", "/api/compost/export-qr", "{\"batch_code\":\"NOPE\"}", 404, nullptr, "\"success\":false", 0},
  {"QR Trang verify cong khai", "GET", "/verify/COMP-202611-001", nullptr, 200, nullptr, "<html", 0},
// STEPS_END
};

void runRestSuite() {
  passCount = failCount = 0;
  Serial.println("\n===== TANG A: REST + 5 LOGIC AN TOAN =====");
  for (const Step& s : STEPS) {
    String resp;
    unsigned long ms = 0;
    int code = httpRequest(s.method, s.path, s.body, &resp, &ms);
    bool ok = (code == s.expectCode);
    String detail = "HTTP " + String(code) + ", " + String(ms) + " ms";
    if (ok && s.maxMs > 0 && ms >= s.maxMs) { ok = false; detail += " (>= " + String(s.maxMs) + " ms)"; }
    if (ok && s.checkPath) {
      delay(SETTLE_MS);
      code = httpRequest("GET", s.checkPath, nullptr, &resp, nullptr);
      ok = (code == 200);
    }
    if (ok && s.expect[0] && resp.indexOf(s.expect) < 0) { ok = false; detail += ", thieu " + String(s.expect); }
    report(s.name, ok, detail);
  }
  Serial.printf("===== KET QUA TANG A: %d PASS / %d FAIL =====\n", passCount, failCount);
}

// ---------------- TẦNG B: MQTT (đường phần cứng thật) ----------------
#if ENABLE_MQTT
const unsigned long MQTT_RETRY_MS = 2000;
const unsigned long STATE_SYNC_STALE_MS = 3000;  // server gửi STATE_SYNC 1 Hz; quá 3 s coi như mất server
unsigned long lastMqttTry = 0, lastStateSync = 0;

bool mqttLive() { return mqtt.connected() && lastStateSync && millis() - lastStateSync < STATE_SYNC_STALE_MS; }

void onMqtt(char* topic, byte* payload, unsigned int len) {
  String msg((const char*)payload, len);
  if (strcmp(topic, "boat01/commands/actuator") == 0 && msg.indexOf("\"STATE_SYNC\"") >= 0) {
    simApplyState(msg);  // nhịp 1 Hz + mỗi khi đổi: không in để khỏi ngập Serial
    lastStateSync = millis();
    return;
  }
  lastTopic = topic;
  lastMsg = msg;
  Serial.printf("  [MQTT <-] %s %s\n", topic, msg.c_str());
}

bool mqttConnect() {
  if (mqtt.connected()) return true;
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(1024);
  mqtt.setSocketTimeout(2);
  mqtt.setCallback(onMqtt);
  netClient.setNoDelay(true);  // 3 topic power/nav/water đi liền nhau, không chờ ACK trễ (Nagle)
  String id = "esp32_test_" + String((uint32_t)ESP.getEfuseMac(), HEX);
  if (!mqtt.connect(id.c_str())) {
    Serial.printf("  MQTT ket noi loi, state=%d\n", mqtt.state());
    return false;
  }
  mqtt.subscribe("boat01/commands/#");
  mqtt.subscribe("boat01/alerts/critical");
  Serial.printf("[MQTT] da ket noi %s:%d\n", MQTT_HOST, MQTT_PORT);
  return true;
}

// Giữ kết nối MQTT cho luồng cảm biến; thử lại mỗi 2 s, không chặn vòng lặp lâu
void mqttMaintain() {
  if (mqtt.connected()) { mqtt.loop(); return; }
  if (millis() - lastMqttTry < MQTT_RETRY_MS) return;
  lastMqttTry = millis();
  mqttConnect();
}

bool waitMqtt(const char* topic, const char* expect, unsigned long timeoutMs) {
  unsigned long t0 = millis();
  while (millis() - t0 < timeoutMs) {
    mqtt.loop();
    if (lastTopic == topic && lastMsg.indexOf(expect) >= 0) return true;
    delay(5);
  }
  return false;
}

bool pubThenCheck(const char* topic, const char* json, const char* checkPath, const char* expect) {
  mqtt.publish(topic, json);
  unsigned long t0 = millis();
  while (millis() - t0 < SETTLE_MS) { mqtt.loop(); delay(10); }
  String resp;
  return httpRequest("GET", checkPath, nullptr, &resp, nullptr) == 200 && resp.indexOf(expect) >= 0;
}

void resetServer() { httpRequest("POST", "/api/simulation/scenario", "{\"scenario\":\"RESET\"}", nullptr, nullptr); }

void runMqttSuite() {
  passCount = failCount = 0;
  Serial.println("\n===== TANG B: MQTT ESP32 <-> BROKER <-> SERVER =====");
  if (!mqttConnect()) { report("Ket noi broker", false, String(MQTT_HOST)); return; }
  report("Ket noi broker", true, String(MQTT_HOST) + ":" + String(MQTT_PORT));

  resetServer();
  report("Uplink power: dong 13.5A -> server ngat conveyor",
         pubThenCheck("boat01/telemetry/power", "{\"conveyor_current_a\":13.5}",
                      "/api/telemetry/power/latest", "\"conveyor_power_state\":false"), "");

  resetServer();
  report("Uplink power: SOC 18% -> RETURN_TO_BASE",
         pubThenCheck("boat01/telemetry/power", "{\"battery_soc\":18.0}",
                      "/api/telemetry/navigation/latest", "\"nav_mode\":\"RETURN_TO_BASE\""), "");

  resetServer();
  report("Uplink nav: ngoai geofence -> PWM 0",
         pubThenCheck("boat01/telemetry/nav", "{\"is_inside_geofence\":false}",
                      "/api/telemetry/power/latest", "\"motor_left_pwm\":0"), "");

  resetServer();
  lastTopic = "";
  httpRequest("POST", "/api/commands/thrust", "{\"left_pwm\":100,\"right_pwm\":100}", nullptr, nullptr);
  report("Downlink: REST thrust -> MQTT commands/thrust", waitMqtt("boat01/commands/thrust", "\"left_pwm\":100", 2000), "");

  // Vòng đầy đủ ESP32 -HTTP-> server -MQTT-> ESP32 (2 chặng WiFi) = cận trên của độ trễ downlink thật
  lastTopic = "";
  unsigned long t0 = millis(), httpMs = 0;
  httpRequest("POST", "/api/commands/actuator", "{\"estop\":true}", nullptr, &httpMs);
  bool got = waitMqtt("boat01/alerts/critical", "E_STOP", 2000);
  unsigned long ms = millis() - t0;
  report("Downlink: E-Stop -> MQTT alerts/critical < 100 ms", got && ms < ESTOP_MAX_MS,
         String(ms) + " ms (HTTP " + String(httpMs) + " ms)");

  resetServer();
  Serial.printf("===== KET QUA TANG B: %d PASS / %d FAIL =====\n", passCount, failCount);
}
#endif

// ---------------- Nút BOOT, LED, Serial menu ----------------
void sendEstop() {
  unsigned long ms = 0;
  int code = httpRequest("POST", "/api/commands/actuator", "{\"estop\":true}", nullptr, &ms);
  Serial.printf("[BOOT E-STOP] HTTP %d, %lu ms %s\n", code, ms, ms < ESTOP_MAX_MS ? "(OK < 100 ms)" : "(CHAM!)");
  if (code == 200) halted = true;
}

void pollNavMode() {
  String resp;
  serverOk = httpRequest("GET", "/api/telemetry/navigation/latest", nullptr, &resp, nullptr) == 200;
  if (serverOk) halted = resp.indexOf("\"nav_mode\":\"EMERGENCY_HALT\"") >= 0;
}

void printWifiDiag() {
  Serial.println("\n[WiFi] Quet mang:");
  int n = WiFi.scanNetworks();
  bool found = false;
  for (int i = 0; i < n && i < 12; i++) {
    bool match = WiFi.SSID(i) == WIFI_SSID;
    found |= match;
    Serial.printf("  %s %-24s RSSI %4d  kenh %2d  ma hoa %d\n", match ? ">>" : "  ",
                  WiFi.SSID(i).c_str(), WiFi.RSSI(i), WiFi.channel(i), (int)WiFi.encryptionType(i));
  }
  Serial.printf("[WiFi] SSID '%s' %s\n", WIFI_SSID, found ? "CO trong vung phu song -> kiem tra mat khau" : "KHONG thay (sai ten / chi 5 GHz / qua xa)");
  WiFi.scanDelete();
}

void printHelp() {
  Serial.println("Test:      a = tang A (REST) | m = tang B (MQTT) | h = tro giup | BOOT = E-Stop");
  Serial.println("Cam bien:  s = bat/tat gui | j = ket bang tai | b = khoang 81kg | B = khoang 96kg");
  Serial.println("           l = pin 19.5% | g = ra/vao geofence | p = gui pH 15 (phai bi 400) | r = RESET");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  WiFi.mode(WIFI_STA);
  WiFi.onEvent([](WiFiEvent_t, WiFiEventInfo_t info) {
    // 15/204 = sai mật khẩu (handshake), 201 = không thấy SSID, 202 = xác thực lỗi
    Serial.printf("\n[WiFi] mat ket noi, reason=%d\n", info.wifi_sta_disconnected.reason);
  }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  printWifiDiag();  // quét trước khi kết nối (STA đang kết nối thì không quét được)
  WiFi.setSleep(false);  // tắt modem sleep: lệnh E-Stop downlink không bị trễ theo chu kỳ DTIM (~100-300 ms)
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("\nDang ket noi WiFi '%s'", WIFI_SSID);
  unsigned long wifiStart = millis();
  while (WiFi.status() != WL_CONNECTED) {
    delay(300); Serial.print("."); digitalWrite(LED_PIN, !digitalRead(LED_PIN));
    if (millis() - wifiStart > WIFI_DIAG_MS) {
      Serial.printf("\n[WiFi] chua ket noi sau %lu s, status=%d — xem reason o tren\n", WIFI_DIAG_MS / 1000, WiFi.status());
      wifiStart = millis();
    }
  }
  Serial.printf("\nWiFi OK, IP ESP32: %s -> server %s\n", WiFi.localIP().toString().c_str(), SERVER_BASE_URL);
  printHelp();
  runRestSuite();
  simReset();  // suite kết thúc bằng RESET -> đồng bộ mô phỏng với server, rồi bắt đầu gửi cảm biến
}

void loop() {
  bool b = digitalRead(BUTTON_PIN);
  if (b != lastButton && millis() - lastEdge > DEBOUNCE_MS) {
    lastEdge = millis();
    lastButton = b;
    if (b == LOW) sendEstop();
  }

  if (Serial.available()) {
    char c = Serial.read();
    if (simCommand(c)) {}
    else if (c == 'a') { runRestSuite(); simReset(); }
    else if (c == 'h') printHelp();
#if ENABLE_MQTT
    else if (c == 'm') runMqttSuite();
#else
    else if (c == 'm') Serial.println("Tang B tat: dat ENABLE_MQTT 1 trong secrets.h");
#endif
  }

  bool viaMqtt = false;
#if ENABLE_MQTT
  mqttMaintain();
  viaMqtt = mqttLive();
  if (viaMqtt) serverOk = true;
#endif

  simTick();
  // Có MQTT thì trạng thái đến qua STATE_SYNC; chỉ hỏi REST khi không có MQTT
  if (!viaMqtt && millis() - lastPoll >= POLL_MS) { lastPoll = millis(); pollNavMode(); }
  if (!serverOk) digitalWrite(LED_PIN, (millis() / 250) % 2);
  else if (halted) digitalWrite(LED_PIN, HIGH);
  else digitalWrite(LED_PIN, millis() < ledPulseUntil ? HIGH : LOW);
}
