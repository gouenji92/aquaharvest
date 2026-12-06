# TÀI LIỆU BÀN GIAO KỸ THUẬT FIRMWARE ESP32 — AQUAHARVEST AIoT SCADA

> **Phiên bản:** 1.0 · **Ngày bàn giao:** 2026-11-28  
> **Đối tượng tiếp nhận:** Kỹ sư Embedded / Firmware ESP32 & Kỹ sư tích hợp phần cứng – SCADA  
> **Phạm vi:** Toàn bộ mã nguồn trong thư mục `firmware/`, giao thức truyền nhận ESP32 ↔ Mosquitto MQTT ↔ Node.js SCADA Server, chuẩn dữ liệu ICD 28 thông số, 5 quy luật an toàn phần cứng và quy ước phát triển.

---

## 1. Kiến trúc tổng thể & Vai trò của Firmware

ESP32 đóng vai trò **bộ điều khiển hiện trường (Field Controller)** trên tàu vớt lục bình tự hành (`BOAT_01`): thu thập cảm biến, đóng gói JSON gửi lên SCADA Server theo chu kỳ, đồng thời nhận lệnh điều khiển chân vịt / băng tải / dừng khẩn cấp từ Server và xuất tín hiệu ra mạch công suất (Driver cầu H / ESC / Relay).

```mermaid
flowchart LR
    subgraph BOAT["Tàu ASV (ESP32)"]
        SENS["Cảm biến / Bộ giả lập 28 thông số"]
        MCU["ESP32 Firmware\n(oke.ino / esp32_scada_test.ino)"]
        DRV["Driver Cầu H / ESC / Relay\n(Chân vịt, Băng tải, LED)"]
        SENS --> MCU --> DRV
    end

    subgraph PC["Máy trạm SCADA (Windows / Linux)"]
        MQTT["Mosquitto Broker\nTCP :1883"]
        SRV["Node.js SCADA Server\n(server.js :3000)\n+ TelemetryValidator\n+ 5 Mạch An Toàn"]
        WEB["Web Mission Control\n(public/index.html)"]
        MQTT <-->|"MQTT 9 Topics"| SRV
        SRV <-->|"WebSocket /ws/dashboard\n& REST API"| WEB
    end

    MCU <-->|"Chính: MQTT :1883\n(PubSubClient 1024B)"| MQTT
    MCU -->|"Dự phòng: HTTP POST :3000\n/api/telemetry/ingest"| SRV
```

---

## 2. Cấu trúc thư mục `firmware/` & Quy luật tổ chức

```text
firmware/
├── oke/                                  # Sketch GỌN nhẹ: Giả lập 28 cảm biến + Điều khiển SCADA & LED
│   ├── oke.ino                           # Entry point độc lập (dùng để nạp chạy demo / thực địa nhanh)
│   └── src/
│       └── PubSubClient/                 # Thư viện MQTT đóng gói sẵn (MQTT_MAX_PACKET_SIZE = 1024)
│
└── esp32_scada_test/                     # Sketch ĐẦY ĐỦ: Bộ kiểm thử tự động Tầng A (REST) + Tầng B (MQTT)
    ├── esp32_scada_test.ino              # Main: Test 12 REST API + 5 logic an toàn + nút BOOT E-Stop
    ├── sensor_sim.ino                    # Tab con: Bộ giả lập 28 cảm biến (6 mốc cầu Kênh Nhiêu Lộc)
    ├── secrets.h.example                 # Mẫu cấu hình Wi-Fi / IP / MQTT (ĐƯỢC commit)
    ├── secrets.h                         # File cấu hình thật (ĐÃ gitignore — KHÔNG commit)
    ├── .gitignore                        # Chặn commit secrets.h
    ├── HUONG_DAN_TEST.md                 # Hướng dẫn chạy kiểm thử chi tiết trên mạch
    └── src/
        └── PubSubClient/                 # Thư viện PubSubClient 2.8 kèm sẵn (không cần cài ngoài)
```

### Quy luật bắt buộc của Arduino IDE / `arduino-cli`
1. **1 thư mục = 1 sketch độc lập:** Tên file `.ino` chính **BẮT BUỘC trùng tên thư mục chứa nó** (ví dụ `firmware/oke/oke.ino`).
2. **Cấm đặt 2 chương trình độc lập chung 1 thư mục:** Arduino tự động nối tất cả các file `.ino` trong cùng thư mục thành **1 file C++ duy nhất** trước khi biên dịch. Nếu để 2 file cùng có `setup()` / `loop()` hoặc `#define` trùng tên (như từng xảy ra khi để `oke.ino` chung với `esp32_scada_test.ino`), trình biên dịch sẽ báo lỗi `redefinition` / `expected unqualified-id`.
3. **Thư viện cục bộ `src/PubSubClient/`:** Mỗi sketch đều tự mang bản `PubSubClient` đã cấu hình sẵn buffer lớn (`1024` byte) để tránh lỗi cắt gói JSON (mặc định thư viện ngoài chỉ có `256` byte → sẽ rớt gói telemetry).

---

## 3. Cơ chế truyền nhận dữ liệu 2 chiều (Uplink & Downlink)

### 3.1. Chiều Uplink (ESP32 → Server → Web)
- **Chu kỳ gửi:** `SIM_PERIOD_MS = 2000 ms` (**0.5 Hz** — 2 giây/lần).
- **Kênh chính (MQTT TCP `:1883`):** ESP32 publish tuần tự 3 topic JSON:
  1. `boat01/telemetry/power` (11 trường)
  2. `boat01/telemetry/nav` (8 trường)
  3. `boat01/telemetry/water` (9 trường)
  - Giữa mỗi lần `mqtt.publish()`, firmware gọi `mqtt.loop(); yield();` và bật `netClient.setNoDelay(true)` để đẩy gói ngay lập tức không bị thuật toán Nagle gom trễ.
- **Kênh dự phòng tự động (HTTP REST `:3000`):** Nếu Mosquitto chưa chạy hoặc `mqtt.publish()` thất bại, ESP32 tự gộp 3 cục JSON thành:
  ```json
  { "power": { ... }, "navigation": { ... }, "water": { ... } }
  ```
  và gửi `POST http://<SERVER_IP>:3000/api/telemetry/ingest` (`Content-Type: application/json`).
  - Nếu server đặt biến môi trường `DEVICE_INGEST_KEY` trong `.env`, ESP32 phải kèm header `X-Device-Key: <DEVICE_KEY>`.
- **Xử lý phía Server (`server.js`):**
  1. Kiểm duyệt kiểu dữ liệu và ngưỡng vật lý bằng `services/telemetryValidator.js`.
  2. Áp 5 mạch an toàn (`enforceGeofence`, quá dòng băng tải, đầy khoang, pin yếu).
  3. Đẩy realtime ra trình duyệt qua WebSocket `/ws/dashboard` và `/ws/operations`.

### 3.2. Chiều Downlink (Web → Server → ESP32)
Ngay khi kết nối MQTT thành công, ESP32 đăng ký (`subscribe`) các topic:
- `boat01/commands/#` (bao gồm `boat01/commands/thrust` và `boat01/commands/actuator`)
- `boat01/alerts/critical`
- `esp32c3/led/set` (kênh điều khiển LED test riêng trong `oke.ino`)

**Cơ chế đồng bộ trạng thái kép:**
- **Khi có MQTT:** Server gửi gói `STATE_SYNC` mỗi **1 giây** (hoặc ngay lập tức khi có thay đổi) xuống `boat01/commands/actuator`. Hàm `onMqttMessage()` → `simApplyState()` trên ESP32 tự cập nhật `navMode`, `conveyorOn`, `halted`.
- **Khi chạy REST Fallback:** Server trả ngay trạng thái chấp hành mới nhất trong HTTP Response Body của `POST /api/telemetry/ingest` → ESP32 gọi `simApplyState(resp)` nên vẫn đồng bộ được trạng thái mà không cần mở thêm kết nối.
- **Tối ưu độ trễ E-Stop:** Firmware bắt buộc gọi `WiFi.setSleep(false);` trong `setup()` để tắt Modem Sleep (nếu để mặc định, ESP32 ngủ theo chu kỳ DTIM làm lệnh E-Stop bị trễ thêm 100–300 ms).

---

## 4. Chuẩn giao diện dữ liệu (ICD) — 28 trường cảm biến & Ngưỡng Validate

Toàn bộ gói telemetry gửi qua **MQTT** lẫn **REST** đều đi qua trình kiểm duyệt [`services/telemetryValidator.js`](file:///c:/Users/Admin/Downloads/Bot/services/telemetryValidator.js). Gửi sai tên trường, sai kiểu hoặc vượt ngưỡng sẽ bị **từ chối toàn bộ gói** (HTTP `400` / MQTT drop + log cảnh báo).

> **QUY LUẬT WHITELIST BẮT BUỘC:**  
> ESP32 **CHỈ ĐƯỢC gửi trường cảm biến** nằm trong 3 bảng dưới đây. Tuyệt đối **KHÔNG** gửi kèm `nav_mode`, `motor_left_pwm`, `motor_right_pwm`, `conveyor_power_state` trong gói telemetry uplink — đây là trường điều khiển do Server quyết định, gửi kèm sẽ bị từ chối để ngăn thiết bị ghi đè khóa an toàn.

### 4.1. Nhóm `power` — Topic `boat01/telemetry/power` (11 trường)

| Trường JSON | Kiểu | Ngưỡng hợp lệ | Đơn vị / Ý nghĩa |
|---|---|---|---|
| `battery_voltage` | `number` | `[0, 40]` | V — Điện áp khối pin LiFePO4 25.6V (8S) |
| `battery_current` | `number` | `[-200, 200]` | A — Dòng xả (+) / sạc (-) tổng |
| `battery_soc` | `number` | `[0, 100]` | % — Dung lượng pin còn lại (**≤ 20%** kích hoạt RTB) |
| `battery_temp_c` | `number` | `[-20, 80]` | °C — Nhiệt độ khối pin |
| `solar_mppt_voltage` | `number` | `[0, 60]` | V — Điện áp tấm pin mặt trời / MPPT |
| `solar_mppt_current` | `number` | `[0, 30]` | A — Dòng sạc MPPT |
| `solar_mppt_power_w` | `number` | `[0, 1000]` | W — Công suất sạc mặt trời |
| `conveyor_current_a` | `number` | `[0, 50]` | A — Dòng động cơ băng tải (**> 12.0A** kích hoạt chống kẹt) |
| `bin_load_mass_kg` | `number` | `[0, 150]` | kg — Khối lượng khoang chứa (Loadcell HX711; **≥ 80 kg** Vàng, **≥ 95 kg** Đầy) |
| `cutter_rpm` | `number` | `[0, 5000]` | RPM — Tốc độ trục cắt/cào lục bình |
| `press_bar` | `number` | `[0, 50]` | bar — Áp suất cụm ép tách nước |

### 4.2. Nhóm `navigation` — Topic `boat01/telemetry/nav` (8 trường)

| Trường JSON | Kiểu | Ngưỡng / Giá trị hợp lệ | Đơn vị / Ý nghĩa |
|---|---|---|---|
| `latitude` | `number` | `[-90, 90]` | Độ — Vĩ độ GNSS RTK |
| `longitude` | `number` | `[-180, 180]` | Độ — Kinh độ GNSS RTK |
| `heading_deg` | `number` | `[0, 360]` | Độ — Góc hướng mũi tàu (La bàn / IMU) |
| `speed_kmh` | `number` | `[0, 50]` | km/h — Tốc độ di chuyển thực tế |
| `drift_speed_ms` | `number` | `[0, 10]` | m/s — Tốc độ trôi dòng chảy |
| `satellites_tracked` | `number` | `[0, 64]` | Số vệ tinh GNSS đang khóa |
| `is_inside_geofence` | `boolean` | `true` \| `false` | `false` → Server ép **PWM = 0, dừng băng tải, `EMERGENCY_HALT`** |
| `rtk_fix_status` | `enum` | `NO_FIX` \| `GPS_2D` \| `GPS_3D` \| `FLOAT_RTK` \| `RTK_FIX` | Trạng thái định vị chính xác |

### 4.3. Nhóm `water` — Topic `boat01/telemetry/water` (9 trường)

| Trường JSON | Kiểu | Ngưỡng hợp lệ | Đơn vị / Ý nghĩa |
|---|---|---|---|
| `water_temp_c` | `number` | `[0, 50]` | °C — Nhiệt độ nước |
| `ph_level` | `number` | `[0, 14]` | pH — Độ axit/kiềm của nước |
| `dissolved_oxygen_mg_l` | `number` | `[0, 20]` | mg/L — Oxy hòa tan (DO) |
| `turbidity_ntu` | `number` | `[0, 4000]` | NTU — Độ đục |
| `ec_conductivity_us_cm` | `number` | `[0, 20000]` | µS/cm — Độ dẫn điện (EC) |
| `total_dissolved_solids_ppm` | `number` | `[0, 10000]` | ppm — Tổng chất rắn hòa tan (TDS) |
| `sampling_depth_m` | `number` | `[0, 10]` | m — Độ sâu đầu dò lấy mẫu |
| `co_ppm` | `number` | `[0, 500]` | ppm — Nồng độ khí CO (giám sát khoang máy/an toàn) |
| `flow_m3h` | `number` | `[0, 200]` | m³/h — Lưu lượng dòng chảy / bơm |

---

## 5. Chuẩn lệnh điều khiển Động cơ & Ánh xạ phần cứng (Downlink)

### 5.1. Các gói JSON Server gửi xuống ESP32

| Topic MQTT | Payload JSON mẫu | Tác vụ trên ESP32 |
|---|---|---|
| `boat01/commands/thrust` | `{"left_pwm": 120, "right_pwm": 120}` | Điều khiển 2 chân vịt (`-255..+255`): `0` dừng, `> 0` tiến, `< 0` lùi, lệch trái/phải để rẽ. |
| `boat01/commands/actuator` | `{"action": "CONVEYOR_START", "conveyor_power_state": true}` | Bật/tắt/đảo chiều băng tải (`CONVEYOR_START`, `CONVEYOR_STOP`, `CONVEYOR_REVERSE`). |
| `boat01/commands/actuator` | `{"action": "STATE_SYNC", "nav_mode": "AUTO", "conveyor_power_state": true, "motor_left_pwm": 120, "motor_right_pwm": 120}` | Nhịp đồng bộ **1 Hz** từ server để thiết bị luôn khớp trạng thái chuẩn. |
| `boat01/alerts/critical` | `{"type": "E_STOP", "pwm": 0, "conveyor": "STOP"}` | **Cắt nguồn ngay lập tức** cả 2 chân vịt + băng tải, khóa `EMERGENCY_HALT`. |
| `boat01/alerts/critical` | `{"type": "GEOFENCE_BREACH", "pwm": 0, "conveyor": "STOP"}` | Vượt ranh giới kênh → dừng toàn bộ động cơ. |
| `esp32c3/led/set` | `"ON"` / `"OFF"` / `"1"` / `"0"` | Bật/tắt đèn LED kiểm thử (ESP32 phản hồi retained lên `esp32c3/led/state`). |

### 5.2. Quy ước xuất tín hiệu điện khi gắn Driver thật
- **Chân vịt DC + Cầu H (BTS7960 / L298N):** `ledcWrite(ch, abs(pwm))` (`0..255`) cho chân tốc độ; dấu của `pwm` quyết định mức `HIGH`/`LOW` cho chân chiều (`DIR` hoặc `IN1/IN2`).
- **Chân vịt BLDC + ESC:** Map `[-255, +255]` sang xung Servo 50 Hz `[1000 µs, 2000 µs]` (`0` = `1500 µs`).
- **Băng tải / Dao cắt:** Qua Relay/MOSFET (`HIGH` = chạy, `LOW` = dừng) hoặc Cầu H nếu có chức năng đảo chiều gỡ kẹt (`REVERSE`). **Cấm** cấp nguồn động cơ trực tiếp từ chân GPIO ESP32; luôn dùng nguồn công suất riêng và nối chung mass (`GND`).

### 5.3. Quy ước đèn LED trạng thái (`LED_PIN`)
- **ESP32 thường / LED rời:** `LED_PIN = 2`, `LED_ACTIVE_LOW = false`.
- **ESP32-C3 Mini (LED onboard):** `LED_PIN = 8`, `LED_ACTIVE_LOW = true`.
- **Ý nghĩa nhấp nháy:**
  - **Sáng liên tục:** Đang ở trạng thái dừng khẩn cấp `EMERGENCY_HALT` (hoặc bật tay qua `esp32c3/led/set`).
  - **Chớp ngắn 120 ms mỗi 2 giây:** Vừa gửi gói telemetry thành công lên Server.
  - **Nháy nhanh liên tục (250 ms — trong `esp32_scada_test.ino`):** Mất kết nối Wi-Fi hoặc mất kết nối Server.

---

## 6. 5 Quy luật An toàn Phần cứng Bất Di Bất Dịch

Mọi chỉnh sửa firmware **KHÔNG ĐƯỢC làm suy yếu hoặc bỏ qua** 5 quy luật sau (đã được kiểm định chéo giữa Firmware và Server):

1. **Dừng Khẩn Cấp (`E-Stop`) < 100 ms:**
   - Kích hoạt từ Web, từ nút cứng `BOOT` (`GPIO0` trong `esp32_scada_test.ino`), hoặc từ topic `boat01/alerts/critical`.
   - Phải đưa ngay `PWM = 0`, ngắt băng tải (`CONVEYOR STOP`) và giữ trạng thái `EMERGENCY_HALT` cho tới khi có lệnh `RESET` hợp lệ.
2. **Chống Kẹt Băng Tải (`CONVEYOR_STALL`):**
   - Khi `conveyor_current_a > 12.0 A` (quá 1.5 s): tự cắt nguồn driver băng tải và khóa chiều xuôi.
   - Chiều đảo (`CONVEYOR_REVERSE`) **CHỈ** được phép chạy khi ở chế độ `MAINTENANCE` hoặc sau `E-Stop` (gửi khi đang `AUTO` bị Server trả `403`).
3. **Bảo vệ Tải trọng Khoang chứa (Loadcell HX711):**
   - `≥ 80%` (~80 kg): Cảnh báo Vàng (`WARNING`).
   - `≥ 95%` (~95 kg): Cảnh báo Đỏ (`BIN_FULL`), tự ngắt băng tải và chuyển `RETURN_TO_BASE`.
4. **Bảo vệ Pin LiFePO4 (25.6V) & Ranh giới Geofence:**
   - `battery_soc ≤ 20–25%`: Báo `BATTERY_LOW`, dừng vớt, chuyển `RETURN_TO_BASE`.
   - `is_inside_geofence == false`: Cắt `PWM = 0`, tắt băng tải, khóa `EMERGENCY_HALT` (`GEOFENCE_BREACH`).
5. **Khóa Sinh học Trạm Ủ Compost (tầng Server/DB):**
   - Nút xuất mã QR (`/api/compost/export-qr`) chỉ mở khi mẻ ủ đạt ≥ 14 ngày pha ưa nhiệt `55–65°C` và đạt kim loại nặng QCVN 01-189:2019/BNNPTNT. *(Áp dụng nếu mở rộng thêm node ESP32 trạm ủ `compost/station03/*`.)*

---

## 7. Quy ước lập trình, Cấu hình mạng & Bảo mật

### 7.1. Quy ước lập trình Embedded
- **Non-blocking 100% trong `loop()`:** Dùng `millis()` cho mọi chu kỳ gửi, reconnect MQTT và chớp LED. Không dùng `delay()` dài trong `loop()` vì sẽ làm trễ lệnh `E-Stop` và đứt kết nối MQTT keep-alive.
- **Buffer & Socket:** Luôn giữ `mqtt.setBufferSize(1024)`, `mqtt.setSocketTimeout(2)`, `netClient.setNoDelay(true)`, `WiFi.setSleep(false)`.
- **Bảo mật Git:** Tuyệt đối **không commit** file chứa mật khẩu/key (`secrets.h`, `.env`). Khi thêm cấu hình mới cho `esp32_scada_test`, chỉ commit mẫu vào `secrets.h.example`.

### 7.2. Quy ước đồng bộ IP mạng LAN (3 vị trí luôn phải khớp nhau)
Mỗi khi đổi mạng Wi-Fi (nhà / trường / hotspot điện thoại), IP máy tính chạy SCADA sẽ đổi — cần kiểm tra `ipconfig` (lấy `IPv4 Address`) và cập nhật đồng bộ **3 nơi**:
1. **[`.env`](file:///c:/Users/Admin/Downloads/Bot/.env#L11):** `MQTT_BROKER_URL=mqtt://<IP_MAY_TINH>:1883`
2. **[`mosquitto.local.conf`](file:///c:/Users/Admin/Downloads/Bot/mosquitto.local.conf#L3-L6):** `listener 1883 <IP_MAY_TINH>` (tránh đụng Windows Service Mosquitto đang giữ `127.0.0.1:1883`)
3. **Firmware (`.ino` / `secrets.h`):** `MQTT_HOST = "<IP_MAY_TINH>"`, `SERVER_BASE_URL = "http://<IP_MAY_TINH>:3000"`

> **Lưu ý mạng Wi-Fi cho ESP32:**
> - ESP32 chỉ hỗ trợ băng tần **2.4 GHz** (không bắt được 5 GHz). Nếu dùng Hotspot iPhone, bật *Maximize Compatibility*.
> - Tên Wi-Fi (`WIFI_SSID`) **phân biệt chữ hoa/thường** tuyệt đối (ví dụ `"iPhone"` khác `"Iphone"`).
> - Không dùng Wi-Fi công cộng có trang đăng nhập (Captive Portal) hoặc bật Client Isolation.
> - Đặt profile mạng Wi-Fi trên Windows sang **Private** để tường lửa không chặn cổng `1883` và `3000`.

---

## 8. Hướng dẫn Biên dịch, Nạp mạch & Lệnh Serial Monitor

### 8.1. Biên dịch bằng dòng lệnh (`arduino-cli`) hoặc Arduino IDE
- **Board mặc định:** `esp32:esp32:esp32` (nếu dùng ESP32-C3 Mini thì chọn `esp32:esp32:esp32c3` trong Arduino IDE).
- **Lệnh kiểm tra biên dịch nhanh trên Windows PowerShell:**
  ```powershell
  $cli = "C:\Users\Admin\AppData\Local\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe"
  & $cli compile --fqbn esp32:esp32:esp32 "c:\Users\Admin\Downloads\Bot\firmware\oke"
  & $cli compile --fqbn esp32:esp32:esp32 "c:\Users\Admin\Downloads\Bot\firmware\esp32_scada_test"
  ```

### 8.2. Bảng phím tắt điều khiển qua Serial Monitor (`115200 baud`)

| Phím | Tác dụng | Có trong |
|---|---|---|
| `s` | Bật / Tắt vòng lặp gửi giả lập cảm biến | `oke.ino`, `esp32_scada_test` |
| `j` | Bật / Tắt giả lập kẹt băng tải (`13.5 A > 12 A`) | `oke.ino`, `esp32_scada_test` |
| `b` | Đặt khối lượng khoang = `81 kg` (cảnh báo Vàng) | `oke.ino`, `esp32_scada_test` |
| `B` | Đặt khối lượng khoang = `96 kg` (đầy → ngắt băng tải + RTB) | `oke.ino`, `esp32_scada_test` |
| `l` | Đặt pin = `19.5%` (pin yếu → RTB) | `oke.ino`, `esp32_scada_test` |
| `g` | Bật / Tắt tọa độ ra ngoài hành lang Geofence | `oke.ino`, `esp32_scada_test` |
| `r` | Gửi lệnh `RESET` lên server và đưa mô phỏng về ban đầu | `oke.ino`, `esp32_scada_test` |
| `p` | Gửi thử `pH = 15` (kiểm server từ chối HTTP 400) | `esp32_scada_test` |
| `a` | Chạy lại trọn bộ 31 bước test Tầng A (REST + 5 an toàn) | `esp32_scada_test` |
| `m` | Chạy lại bộ test Tầng B (MQTT Uplink + Downlink E-Stop < 100 ms) | `esp32_scada_test` |
| `h` | In lại bảng trợ giúp phím tắt | `oke.ino`, `esp32_scada_test` |

---

## 9. Bảng xử lý sự cố thường gặp (Troubleshooting)

| Hiện tượng / Mã lỗi | Nguyên nhân gốc | Cách khắc phục |
|---|---|---|
| `expected unqualified-id` / `redefinition of setup()` | Đặt 2 file `.ino` độc lập chung 1 thư mục | Tách mỗi sketch sang thư mục riêng trùng tên file `.ino`. |
| ESP32 đứng mãi `Dang ket noi WiFi...` (`reason=201`) | Sai hoa/thường `WIFI_SSID` hoặc Wi-Fi đang phát 5 GHz | Kiểm tra chính xác tên Wi-Fi (vd `"iPhone"`) và đảm bảo băng tần 2.4 GHz. |
| `[MQTT] Loi ket noi, rc=-2` | Sai IP `MQTT_HOST`, dính `:3000` vào host, Mosquitto chưa lắng nghe IP LAN, hoặc Windows Firewall chặn | Chỉ ghi IP trần (không kèm port), kiểm `netstat -ano \| findstr 1883`, chuyển Wi-Fi Windows sang **Private**. |
| `[SIM] MQTT publish loi` dù đã connect | Gói JSON vượt quá buffer mặc định `256 B` của PubSubClient | Đảm bảo dùng `"src/PubSubClient/PubSubClient.h"` và gọi `mqtt.setBufferSize(1024)`. |
| `[SIM] REST loi HTTP 400` | Gửi sai tên trường, vượt ngưỡng vật lý hoặc gửi kèm trường điều khiển | Đối chiếu lại bảng 28 trường ở Mục 4 (`services/telemetryValidator.js`). |
| Web hiển thị `--` / `Chờ tín hiệu từ ESP32` | Server đang bật `HARDWARE_ONLY` (mặc định) và chưa nhận gói nào từ ESP32 | Nạp và chạy `oke.ino` hoặc kiểm tra Serial Monitor có dòng `[SIM MQTT]` / `[SIM REST]` chưa. |

---

## 10. Lộ trình chuyển sang Phần cứng thật & Checklist bàn giao

### Khi thay giả lập bằng cảm biến & động cơ thật
1. **Giữ nguyên 100% khung truyền nhận** (`connectMqtt`, `onMqttMessage`, `httpPostJson`, 3 chuỗi JSON `power`/`nav`/`water` và ngưỡng ở Mục 4).
2. **Thay `simStep()`** bằng hàm đọc cảm biến thật:
   - Điện/Dòng: INA226 / ACS712 / BMS UART (LiFePO4 25.6V).
   - Khối lượng khoang: Loadcell + mạch khuếch đại HX711.
   - Vị trí/Hướng: GNSS RTK (UART NMEA/UBX) + IMU/La bàn (I2C).
   - Chất lượng nước: đầu dò pH, DO, TDS/EC, đục, nhiệt độ nước (ADC / RS485 Modbus).
3. **Bổ sung xuất chân GPIO** trong `onMqttMessage()` cho `boat01/commands/thrust`, `boat01/commands/actuator`, `boat01/alerts/critical` (đặc biệt ngắt cứng PWM + Relay trong nhánh `E_STOP`).
4. **Bổ sung Watchdog phần cứng (`esp_task_wdt`)** và fail-safe mất kết nối: nếu mất tín hiệu server/MQTT quá ngưỡng an toàn (vd > 5 s khi đang chạy tay), tự đưa `PWM = 0` và dừng băng tải.

### Checklist nghiệm thu bàn giao
- [ ] Biên dịch sạch (`exit code 0`) cả `firmware/oke` và `firmware/esp32_scada_test`.
- [ ] ESP32 nối Wi-Fi 2.4 GHz, kết nối MQTT tới broker LAN và đẩy đủ 28 thông số lên `http://localhost:3000` (chu kỳ 2 giây, LED chớp 120 ms).
- [ ] Bấm **E-Stop** trên Web → ESP32 nhận `boat01/alerts/critical` và chuyển `EMERGENCY_HALT` trong **< 100 ms**.
- [ ] Test đủ 5 kịch bản qua Serial (`j`, `b`, `B`, `l`, `g`, `r`) thấy cảnh báo và trạng thái `nav_mode` phản hồi khớp 100% trên Web.
- [ ] Chạy `node tests/safety_test.js` phía Server đạt **5/5 PASS**.
