# Hướng dẫn test toàn hệ thống bằng ESP32

Sketch `esp32_scada_test.ino` biến ESP32 thành "tàu giả" để test SCADA server chạy trên máy tính cùng mạng LAN.

| Tầng | Kiểm cái gì | Cần gì |
|---|---|---|
| **A – REST** (tự chạy khi khởi động) | 12 REST API + 5 logic an toàn (E-Stop < 100 ms, khóa đảo chiều, kẹt băng tải, đầy khoang, pin yếu, geofence, khóa sinh học QR, trang verify) — 31 bước | Chỉ cần `node server.js` |
| **B – MQTT** (gõ `m`) | Đường phần cứng thật: ESP32 gửi telemetry → broker → server phản ứng; server gửi lệnh → broker → ESP32 | Mosquitto (PubSubClient đã kèm trong `src/`) |
| **Mô phỏng cảm biến** (tự chạy sau tầng A) | ESP32 sinh số liệu pin, dòng băng tải, loadcell, GNSS, nước 1 Hz → `POST /api/telemetry/ingest`; gõ lệnh để gây sự cố và xem server phản ứng | Chỉ cần `node server.js` |
| **Nút BOOT** | E-Stop vật lý, LED GPIO2 báo trạng thái | — |

LED: **sáng** = EMERGENCY_HALT · **tắt** = bình thường · **nháy nhanh** = mất WiFi/server.

## 1. Chuẩn bị máy tính

1. Lấy IP LAN: `ipconfig` → dòng *IPv4 Address* (ví dụ `192.168.1.4`).
2. Chạy server:
   ```bash
   node server.js
   ```
3. Kiểm từ máy khác/điện thoại cùng WiFi mở được `http://<IP>:3000`. Nếu không: mở port 3000 trên Windows Firewall (PowerShell **Admin**):
   ```powershell
   New-NetFirewallRule -DisplayName "AquaHarvest 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
   ```

## 2. Nạp code

1. Arduino IDE → cài board **esp32 by Espressif** (Boards Manager).
2. Trong thư mục sketch: copy `secrets.h.example` → `secrets.h`, điền `WIFI_SSID`, `WIFI_PASSWORD`, `SERVER_BASE_URL = "http://<IP>:3000"`.
   ESP32 chỉ hỗ trợ WiFi **2.4 GHz**.
3. Mở `esp32_scada_test.ino`, chọn board **ESP32 Dev Module**, đúng cổng COM → **Upload**
   (nếu kẹt "Connecting…": giữ nút BOOT đến khi bắt đầu nạp).
4. Mở **Serial Monitor 115200**, chọn line ending bất kỳ.

## 3. Test Tầng A (REST)

Sau khi kết nối WiFi, ESP32 tự chạy 31 bước và in:
```
  [PASS] SAFE1 E-Stop < 100 ms                      HTTP 200, 18 ms
  ...
===== KET QUA TANG A: 31 PASS / 0 FAIL =====
```
Gõ `a` để chạy lại. Trong lúc chạy, mở dashboard `http://localhost:3000` sẽ thấy các cảnh báo E_STOP, CONVEYOR_STALL, BIN_FULL, BATTERY_LOW, GEOFENCE_BREACH lần lượt hiện ra. Cuối mỗi kịch bản sketch tự RESET server.

## 4. Test nút BOOT (E-Stop vật lý)

1. Nhấn BOOT → Serial in `[BOOT E-STOP] HTTP 200, xx ms (OK < 100 ms)`, LED sáng, dashboard báo E-Stop.
2. Gõ `r` (hoặc nút RESET kịch bản trên dashboard) → trong ~1 s LED tắt.
3. Tắt `node server.js` → LED nháy nhanh; bật lại → LED trở về bình thường.

## 4b. Test bằng dữ liệu cảm biến giả lập

Sau tầng A, ESP32 tự gửi gói cảm biến **5 lần/giây** (Serial chỉ in 1 dòng/giây):
- `ENABLE_MQTT 1` và broker sống → publish `boat01/telemetry/power|nav|water` (QoS0, không chờ phản hồi), nhận trạng thái băng tải/chế độ qua `boat01/commands/actuator` `STATE_SYNC` (server gửi ngay khi đổi + nhịp 1 Hz). Serial in `[SIM MQTT] ...`.
- Không có MQTT → tự quay về `POST /api/telemetry/ingest`, Serial in `[SIM REST] ...`.

Server validate cả 2 đường như nhau (gói sai bị loại, log `[MQTT] Rejected ...`) và đẩy lên dashboard qua WebSocket ngay khi nhận. Dòng trạng thái ở Tab Tổng quan: `ESP32 LIVE · 5.0 Hz` (xanh); quá 1.5 s không có gói → `ESP32 · chờ dữ liệu x s` (vàng); quá 10 s → `SIMULATOR · 1.0 Hz` (server tự mô phỏng). Serial in dạng:
```
[SIM] SOC 84.9% | conv 6.5A ON | bin 25.5kg | geofence trong | mode AUTO
```
Khi ESP32 đang gửi, server **ngừng tự sinh số liệu** (vị trí, pin, khoang, pH/DO…) và dashboard hiển thị đúng số của ESP32; ngừng gửi > 3 s thì server tự mô phỏng lại. Server chỉ nhận trường cảm biến; `nav_mode`, PWM, `conveyor_power_state` do server quyết định nên thiết bị không ghi đè được khóa an toàn.

Mở dashboard `http://localhost:3000`, gõ từng lệnh trong Serial Monitor, sau mỗi lệnh gõ `r` để về trạng thái chuẩn:

| Lệnh | Gây sự cố | Kỳ vọng (Serial + dashboard) |
|---|---|---|
| `j` | Dòng băng tải 13.5 A | ≤ 1 s: `conv 0.0A OFF`, alert `CONVEYOR_STALL` |
| `b` | Khoang 81 kg | Alert vàng `BIN_WARNING`, vẫn `mode AUTO` |
| `B` | Khoang 96 kg | `conv OFF`, `mode RETURN_TO_BASE`, alert `BIN_FULL` |
| `l` | Pin 19.5 % | `mode RETURN_TO_BASE`, alert `BATTERY_LOW` |
| `g` | GNSS ra ngoài geofence | Ngay gói kế: `mode EMERGENCY_HALT`, PWM 0, **LED sáng**, alert `GEOFENCE_BREACH`. Gõ `g` lần nữa vẫn khóa — phải `r` |
| `p` | Gửi pH = 15 | `HTTP 400 (DUNG: server tu choi)` |
| `s` | Bật/tắt gửi | Tắt > 3 s → dashboard quay lại số liệu server tự mô phỏng |
| BOOT | E-Stop | `mode EMERGENCY_HALT`, LED sáng, băng tải về 0 A |

Bảo mật (tùy chọn): đặt `DEVICE_INGEST_KEY=<chuỗi bí mật>` trong `.env` và `#define DEVICE_KEY "<cùng chuỗi>"` trong `secrets.h`; thiếu/sai khóa server trả 401.

## 5. Test Tầng B (MQTT – đường phần cứng thật)

1. Cài Mosquitto: `winget install EclipseFoundation.Mosquitto` (hoặc bộ cài ở https://mosquitto.org/download). Bộ cài **không thêm vào PATH**, nên gọi bằng đường dẫn đầy đủ.
   Bộ cài tạo service `mosquitto` tự chạy cấu hình mặc định trên `127.0.0.1:1883`. Nếu để nó chạy song song, server (`localhost`) và ESP32 (IP LAN) sẽ vào **2 broker khác nhau** và không thấy tin của nhau → dừng và tắt tự khởi động (PowerShell **Admin**):
   ```powershell
   Stop-Service mosquitto; Set-Service mosquitto -StartupType Manual
   ```
   Chạy với cấu hình Windows của repo (`mosquitto.local.conf` mở LAN, không dùng đường dẫn persistence của Docker):
   ```powershell
   & "C:\Program Files\mosquitto\mosquitto.exe" -c mosquitto.local.conf -v
   ```
   Mở port 1883 trên firewall (PowerShell **Admin**):
   ```powershell
   New-NetFirewallRule -DisplayName "Mosquitto 1883" -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow
   ```
   Hoặc dùng Docker: `docker-compose up -d` (dùng `mosquitto.conf`).
2. Khởi động lại `node server.js` → log phải có `[MQTT] Connected to Mosquitto Broker!`.
3. Không cần cài thư viện: PubSubClient 2.8 (MIT) đã kèm trong `src/PubSubClient/`.
4. Trong `secrets.h`: `ENABLE_MQTT 1`, `MQTT_HOST "<IP>"` → Upload lại.
5. Gõ `m`. Kỳ vọng:

| Bước | Kỳ vọng |
|---|---|
| Uplink power: dòng 13.5A | server ngắt conveyor (`CONVEYOR_STALL`) |
| Uplink power: SOC 18% | `nav_mode = RETURN_TO_BASE` (`BATTERY_LOW`) |
| Uplink nav: ngoài geofence | PWM = 0, băng tải dừng, `EMERGENCY_HALT`, alert `GEOFENCE_BREACH` (LED sáng) |
| Downlink thrust | ESP32 nhận `boat01/commands/thrust` với `left_pwm 100` |
| Downlink E-Stop | ESP32 nhận `boat01/alerts/critical` `E_STOP` < 100 ms |

## 6. Xử lý lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách sửa |
|---|---|
| Kẹt `Dang ket noi WiFi....` | Sai SSID/mật khẩu hoặc WiFi 5 GHz |
| Dashboard giật, tần số tụt (< 3 Hz), Serial nhiều `[HTTP] ... -11 (read Timeout)` | **Trùng IP**: so `IP ESP32` lúc khởi động với IP các card mạng của PC (`ipconfig`). Máy cắm cả Ethernet lẫn Wi-Fi dễ bị router cấp trùng IP cũ của ESP32 → nhấn EN/RST trên board để ESP32 xin IP mới (hoặc đặt IP tĩnh/DHCP reservation cho ESP32 trên router) |
| Thỉnh thoảng 1 gói `[HTTP] ... 200 () ~1500 ms` | Bình thường: mất 1 gói WiFi → TCP của ESP-IDF chờ 1.5 s rồi truyền lại. Đo được ~2 lần / 30 s |
| Dashboard thỉnh thoảng vàng `chờ dữ liệu 1.5–3 s` | Sóng 2.4 GHz nhiễu (đo ping tới ESP32: mất 1.7 %, RTT đỉnh 166 ms). TCP (cả MQTT) phải truyền lại. Giảm: đổi kênh WiFi router sang kênh vắng (1/6/11), đặt ESP32 gần router, tắt Wi-Fi của PC nếu đã cắm Ethernet (bớt tranh sóng cùng AP) |
| `HTTP -1` mọi bước | Sai IP, server chưa chạy, firewall chặn port 3000 |
| E-Stop FAIL vì >= 100 ms | Firmware đã tắt modem sleep (`WiFi.setSleep(false)`) và Nagle (`setNoDelay`, keep-alive); broker phải có `set_tcp_nodelay true` (đã có trong cả 2 file conf). Còn chậm → WiFi yếu, đưa ESP32 gần router. Số đo trên board thật: E-Stop REST 15 ms, vòng REST→MQTT→ESP32 17 ms |
| `[WiFi] mat ket noi, reason=204` (hoặc 15) | Sai mật khẩu WiFi / chưa lưu `secrets.h`. `reason=201` = không thấy SSID |
| Arduino IDE báo `PubSubClient.h: No such file` | Dùng bản sketch mới (include `"src/PubSubClient/PubSubClient.h"`). Thư viện cài qua Library Manager vào `OneDrive\Tài liệu` (đường dẫn có dấu) sẽ không compile được trên Windows |
| `MQTT ket noi loi, state=-2` | Broker chưa chạy / firewall chặn 1883 / sai `MQTT_HOST` |
