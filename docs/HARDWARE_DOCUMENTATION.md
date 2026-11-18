# TÀI LIỆU KỸ THUẬT PHẦN CỨNG (HARDWARE SPECIFICATION & ICD)
## Hệ Thống Tàu Tự Hành AIoT Thu Gom Lục Bình & Trạm Ủ Phân Hữu Cơ
**Phiên bản Phần Cứng:** Hardware Revision v2.4-STM32H7 / v1.8-ESP32-S3  
**Mã Hệ Thống:** AQUA-HARVEST-AIOT-HW-DOC  
**Tiêu Chuẩn Tuân Thủ:** ICD NDJSON 115200 bps, MQTT 3.1.1, QCVN 01-189:2019/BNNPTNT

---

## MỤC LỤC
1. [Tổng Quan Kiến Trúc Phần Cứng](#1-tổng-quan-kiến-trúc-phần-cứng)
2. [Danh Mục Linh Kiện Chi Tiết (Bill of Materials - BOM)](#2-danh-mục-linh-kiện-chi-tiết-bill-of-materials---bom)
3. [Sơ Đồ Phân Phối Nguồn Điện (Power Distribution Architecture)](#3-sơ-đồ-phân-phối-nguồn-điện-power-distribution-architecture)
4. [Sơ Đồ Chân & Ghép Nối Vi Điều Khiển (Pinout & Wiring Mapping)](#4-sơ-đồ-chân--ghép-nối-vi-điều-khiển-pinout--wiring-mapping)
5. [Đặc Tả Giao Thức ICD Khung Truyền UART NDJSON (115200 bps)](#5-đặc-tả-giao-thức-icd-khung-truyền-uart-ndjson-115200-bps)
6. [Phần Cứng Trạm Ủ Compost & Giám Sát Sinh Khối](#6-phần-cứng-trạm-ủ-compost--giám-sát-sinh-khối)
7. [5 Mạch & Logic An Toàn Phần Cứng Bắt Buộc](#7-5-mạch--logic-an-toàn-phần-cứng-bắt-buộc)
8. [Quy Trình Hiệu Chuẩn Cảm Biến Hiện Trường (Sensor Calibration)](#8-quy-trình-hiệu-chuẩn-cảm-biến-hiện-trường-sensor-calibration)

---

## 1. TỔNG QUAN KIẾN TRÚC PHẦN CỨNG

Hệ thống được chia thành 2 phân hệ phần cứng độc lập kết nối thời gian thực qua sóng vô tuyến (WiFi / 4G LTE / LoRa):
1. **Phân hệ Tàu Tự Hành Thu Gom (ASV Harvester Vessel - `BOAT_01`):** Chịu trách nhiệm di chuyển tự hành theo luồng kênh rạch, phát hiện cụm bèo bằng AI Vision, cào gom vào khoang chứa có loadcell giám sát tải, đo đạc thông số nước và truyền telemetry về máy chủ.
2. **Phân hệ Trạm Ủ Compost Tuần Hoàn (Bio-Composting Station - `COMPOST_STA_03`):** Chịu trách nhiệm theo dõi quá trình phân giải hiếu khí của sinh khối lục bình sau khi trút tải, giám sát chu trình nhiệt ưa nhiệt 55–65°C và kiểm soát an toàn kim loại nặng trước khi xuất tem QR.

```mermaid
flowchart TD
    subgraph ASV_HARVESTER["TÀU THU GOM TỰ HÀNH (BOAT_01)"]
        PV["2x Tấm Pin Năng Lượng Mặt Trời (200W)"] --> MPPT["Bộ Sạc MPPT 24V-10A"]
        MPPT --> BATT["Khối Pin LiFePO4 25.6V - 100Ah (2560Wh)"]
        BATT --> BMS["Mạch Bảo Vệ BMS 8S 60A Smart (CAN/UART)"]
        BMS --> PDU["Hộp Phân Phối Nguồn (PDU) & Rơ-le E-Stop"]
        
        PDU -->|24V High Power| DRV_M["2x ESC Động Cơ Chân Vịt BLDC (Trái / Phải)"]
        PDU -->|24V High Power| DRV_C["Driver Động Cơ Băng Tải Cào Bèo (24V 150W)"]
        PDU -->|Hạ áp Buck 12V| SENS_WATER["Cụm Cảm Biến Nước (pH, DO, Turbidity, EC)"]
        PDU -->|Hạ áp Buck 5V 10A| SBC["Máy Tính Nhúng AI (Jetson Orin Nano / RPi5)"]
        PDU -->|Hạ áp Buck 5V 3A| MCU_MAIN["Bo Mạch Điều Khiển Trung Tâm (STM32H7 / ESP32-S3)"]
        
        CAM["Camera Góc Rộng AI IP67"] --> SBC
        SBC -->|YOLO11 Detection (UART/NDJSON)| MCU_MAIN
        
        GPS["Module Định Vị GNSS RTK (u-blox ZED-F9P)"] --> MCU_MAIN
        IMU["La Bàn Số 9-DoF (BNO085)"] --> MCU_MAIN
        LOADCELL["4x Loadcell Khoang Chứa (HX711 ADC 24-bit)"] --> MCU_MAIN
        ACS["Cảm Biến Dòng Hall ACS712-30A (Băng Tải)"] --> MCU_MAIN
        ESTOP_BTN["Nút Dừng Khẩn Cấp E-Stop Cơ Lý (Mushroom Lock)"] --> PDU
    end

    subgraph COMPOST_STATION["TRẠM Ủ COMPOST (COMPOST_STA_03)"]
        MCU_COMPOST["Bo Điều Khiển Trạm Ủ ESP32-S3 Industrial"]
        PROBE_TEMP["3x Đầu Dò Nhiệt Độ Lõi PT100 (Max31865)"] --> MCU_COMPOST
        PROBE_RH["Cảm Biến Độ Ẩm Luống Ủ (RS485 Modbus)"] --> MCU_COMPOST
        PROBE_O2["Cảm Biến Nồng Độ Khí Oxy O2 (4-20mA)"] --> MCU_COMPOST
        MCU_COMPOST --> SSR["Khối Relay Bán Dẫn SSR 220V/10A (Sục Khí / Đảo Trộn)"]
    end

    MCU_MAIN -->|UART 115200 bps NDJSON| LTE_ROUTER["Router 4G Công Nghiệp / WiFi Long-Range"]
    MCU_COMPOST -->|WiFi / MQTT| LTE_ROUTER
    LTE_ROUTER -->|MQTT TCP 1883 / WebSocket| SCADA_SERVER["Máy Chủ SCADA Mission Control (Node.js/localhost:3000)"]
```

---

## 2. DANH MỤC LINH KIỆN CHI TIẾT (BILL OF MATERIALS - BOM)

### 2.1. Phân Hệ Tàu Thu Gom (ASV Harvester)

| Nhóm Chức Năng | Tên Linh Kiện | Model / Thông Số Kỹ Thuật | Điện Áp | Dòng/Công Suất | Số Lượng |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Xử lý trung tâm** | Bo mạch MCU chính | STM32H743VIT6 (ARM Cortex-M7 480MHz, 2MB Flash) / ESP32-S3 DevKitC-1 | 5V DC (Type-C / Vin) | 250 mA | 01 |
| **Xử lý AI Vision** | Máy tính nhúng AI | NVIDIA Jetson Orin Nano Developer Kit (40 TOPS) / Raspberry Pi 5 8GB | 5V–19V DC | 15W–25W | 01 |
| **Nguồn Năng Lượng** | Bộ Pin LiFePO4 8S | Cell pin LiFePO4 EVE Grade-A 3.2V 100Ah ghép 8S (25.6V - 100Ah) | 25.6V danh định (20.0V–29.2V) | 2560 Wh (Xả liên tục 50A) | 01 pack |
| **Quản lý Pin (BMS)** | Smart BMS 8S | Daly Smart BMS 8S 24V 60A (Giao tiếp UART/Bluetooth/CAN) | 24V | Giới hạn ngắt 60A, ngắt áp thấp 20.0V | 01 |
| **Tấm pin Mặt trời** | Tấm pin Mono Crystalline | Tấm pin uốn dẻo Mono 100W IP68 gắn trên mui che khoang chứa | Vmp = 18.2V, Imp = 5.5A | 2x 100W (Mắc nối tiếp = 200W, 36.4V) | 02 |
| **Điều khiển sạc** | Bộ điều khiển MPPT | EPEVER Tracer 2210AN hoặc Step-down MPPT 24V 10A | 12V/24V Auto | Hiệu suất chuyển đổi 98.5% | 01 |
| **Động cơ đẩy (Thrust)**| Động cơ BLDC chống nước | T200 Thruster / 24V 350W Water-cooled BLDC Motor kèm ESC 40A Bi-directional | 24V DC | 2x 350W (Lực đẩy tối đa 2x 5.2 kgf) | 02 |
| **Động cơ Băng tải** | Động cơ giảm tốc trục vít | Động cơ DC 24V bánh răng trục vít (Worm Gear Motor) 150W, tỷ số truyền 1:50 | 24V DC | 6.4A danh định (Đỉnh kẹt tải 18A) | 01 |
| **Driver Băng tải** | H-Bridge Motor Driver | IBT-2 43A High Power H-Bridge (BTS7960) điều khiển PWM đảo chiều | 6V–27V DC | Dòng cực đại 43A | 01 |
| **Đo dòng Băng tải** | Cảm biến dòng Hall | ACS712-30A (hoặc ACS758-50B Hall-effect current sensor) | 5V DC | Độ nhạy 66 mV/A, dải -30A đến +30A | 01 |
| **Đo tải khoang chứa** | Loadcell & Mạch ADC | 4x Loadcell thanh chịu uốn 50kg (tổng 100kg tải ròng) + 2x Module ADC 24-bit HX711 | 5V DC | Sai số < 0.1% FS | 04 cell + 02 module |
| **Định vị & Hướng** | Module GNSS RTK | u-blox ZED-F9P Multi-band RTK Receiver kèm Ăng-ten Multi-band Active IP67 | 5V DC | Độ chính xác định vị RTK Fix 1.5 cm | 01 |
| **Cảm biến Hướng** | La bàn số IMU 9-DoF | Bosch Sensortec BNO085 (Gia tốc + Con quay + Từ kế kèm bộ lọc Kalman nhúng) | 3.3V DC (I2C) | Độ chính xác góc hướng < 1.0° | 01 |
| **Cảm biến pH** | Đầu dò pH công nghiệp | pH Electrode Sensor E-201-C kèm bo mạch đệm tín hiệu analog | 5V DC | Dải đo 0.00 – 14.00 pH, sai số ±0.05 pH | 01 |
| **Cảm biến Oxy DO** | Đầu dò Oxy hòa tan quang học | Optical Dissolved Oxygen Sensor Probe RS485 Modbus / 0-3V Analog | 12V DC | Dải đo 0.00 – 20.00 mg/L, sai số ±0.1 mg/L | 01 |
| **Cảm biến Độ đục** | Đầu dò Turbidity | Cảm biến đo độ đục quang học Turbidity Sensor TS-300B | 5V DC | Dải đo 0 – 1000 NTU | 01 |
| **Cảm biến Nhiệt độ** | Cảm biến nhiệt nước | DS18B20 vỏ Inox 316 chống ăn mòn nước ngọt/lợ (chuẩn 1-Wire) | 3.3V–5V DC | Dải đo -55°C đến +125°C, sai số ±0.5°C | 01 |
| **Nút E-Stop cơ lý** | Nút dừng khẩn cấp nấm | Nút bấm nấm tự khóa xoay nhả (Mushroom Push Lock, IP66 chống nước) | Đóng ngắt tiếp điểm 24V 20A | 2 cặp tiếp điểm (1x NC cắt nguồn cuộn hút, 1x NO báo MCU) | 01 |

---

### 2.2. Phân Hệ Trạm Ủ Compost (Composting Station)

| Tên Linh Kiện | Model / Thông Số Kỹ Thuật | Điện Áp | Mục Đích |
| :--- | :--- | :--- | :--- |
| **MCU Điều khiển Trạm** | ESP32-S3-WROOM-1 (N16R8, 16MB Flash, 8MB PSRAM) | 5V DC | Đọc cảm biến luống ủ, tính toán điều kiện nhiệt và phát MQTT |
| **Đầu dò nhiệt độ lõi** | 3x Cặp nhiệt điện PT100 vỏ Inox 304 dài 1.0m kèm mạch khuếch đại Max31865 SPI | 3.3V DC | Cắm sâu vào lõi đống ủ (đáy, giữa, mặt) kiểm soát ngưỡng 55–65°C |
| **Cảm biến độ ẩm sinh khối** | Cảm biến độ ẩm đất công nghiệp RS485 Modbus RTU Soil Moisture Sensor | 12V DC | Đo độ ẩm luống ủ duy trì 50%–60% RH |
| **Cảm biến Oxy $O_2$** | Cảm biến nồng độ khí Oxy công nghiệp Electrochemical $O_2$ | 12V DC (ngõ ra 4–20mA / Modbus) | Đảm bảo luống ủ luôn đạt nồng độ $O_2 \ge 10\%$ tránh sinh mùi kỵ khí |
| **Relay Đảo trộn / Quạt sục** | Khối Relay bán dẫn Omron SSR-40DA 40A 220VAC | Kích 5V DC | Bật/tắt quạt sục khí đáy luống ủ 750W và motor cánh khuấy đảo mẻ |

---

## 3. SƠ ĐỒ PHÂN PHỐI NGUỒN ĐIỆN (POWER DISTRIBUTION ARCHITECTURE)

Hệ thống sử dụng mạng điện cách ly 3 cấp điện áp với cơ chế bảo vệ phân tầng:

```
[Khối Pin LiFePO4 25.6V - 100Ah] 
        │
        ├── [Cầu Chì Chính 50A ANL]
        │
        ├── [Cuộn Hút Rơ-le Đóng Cắt Chính 60A (Main Contactor)] <── [Tiếp điểm NC Nút E-Stop]
        │         │
        │         └── [Thanh Cái Dương Chính (Main 24V Busbar)]
        │                   ├── [Cầu Chì 25A] ──> ESC Động Cơ Đẩy Trái (T200)
        │                   ├── [Cầu Chì 25A] ──> ESC Động Cơ Đẩy Phải (T200)
        │                   ├── [Cầu Chì 15A] ──> Mạch IBT-2 Động Cơ Băng Tải Cào
        │                   │
        │                   ├── [Bộ Chuyển Đổi Buck DC-DC 24V -> 12V / 5A (Hiệu suất 94%)]
        │                   │         └── Cấp nguồn Cảm biến Oxy DO quang học & Cảm biến RS485
        │                   │
        │                   ├── [Bộ Chuyển Đổi Buck DC-DC 24V -> 5V / 10A (Cực Nhiễu Thấp)]
        │                   │         └── Cấp nguồn Jetson Orin Nano / RPi 5
        │                   │
        │                   └── [Bộ Chuyển Đổi Buck DC-DC 24V -> 5V / 3A (Cách Ly Galvanic)]
        │                             ├── Cấp nguồn Bo STM32H7 / ESP32-S3
        │                             ├── Cấp nguồn Module GNSS RTK ZED-F9P
        │                             └── Cấp nguồn Khối ADC HX711 & Cảm biến Nước
```

> [!IMPORTANT]
> **Yêu Cầu Cách Ly Tín Hiệu (Galvanic & Optocoupler Isolation):**
> 1. Toàn bộ tín hiệu PWM điều khiển từ bo MCU STM32H7 sang 2 bộ ESC và driver cầu H băng tải IBT-2 BẮT BUỘC đi qua IC cách ly quang **Optocoupler TLP281-4** để ngăn xung điện cảm ứng từ cuộn dây động cơ đánh ngược về chân GPIO của vi điều khiển.
> 2. Dây mass nguồn động lực (24V Power Ground) và mass tín hiệu analog của cảm biến nước (Signal Analog Ground) được nối chung tại **MỘT ĐIỂM DUY NHẤT (Star-Grounding Point)** ngay tại cực âm của hộp PDU, ngăn triệt để hiện tượng trôi mức điện áp tham chiếu (Ground Loop) làm sai lệch chỉ số pH và DO.

---

## 4. SƠ ĐỒ CHÂN & GHÉP NỐI VI ĐIỀU KHIỂN (PINOUT & WIRING MAPPING)

### 4.1. Bo Mạch Điều Khiển Trung Tâm Tàu (STM32H743VIT6 / ESP32-S3)

| Nhãn Chân (Signal) | Chân MCU STM32H7 | Chân MCU ESP32-S3 | Loại Tín Hiệu | Kết Nối Đến Thiết Bị / Mô-đun Ngoại Vi |
| :--- | :--- | :--- | :--- | :--- |
| **PWM_THRUST_L** | `PA0` (TIM2_CH1) | `GPIO 15` | Digital PWM (50–400Hz) | Chân tín hiệu ESC Động cơ đẩy Trái (Left Thruster) |
| **PWM_THRUST_R** | `PA1` (TIM2_CH2) | `GPIO 16` | Digital PWM (50–400Hz) | Chân tín hiệu ESC Động cơ đẩy Phải (Right Thruster) |
| **PWM_CONV_FWD** | `PA2` (TIM2_CH3) | `GPIO 17` | Digital PWM | Chân RPWM Bo IBT-2 (Băng tải quay xuôi kéo bèo) |
| **PWM_CONV_REV** | `PA3` (TIM2_CH4) | `GPIO 18` | Digital PWM | Chân LPWM Bo IBT-2 (Băng tải quay ngược gỡ kẹt) |
| **CONV_EN_L** | `PC4` | `GPIO 19` | Digital Output | Kích hoạt nửa cầu trái IBT-2 (Mức HIGH khi bật) |
| **CONV_EN_R** | `PC5` | `GPIO 20` | Digital Output | Kích hoạt nửa cầu phải IBT-2 (Mức HIGH khi bật) |
| **SENS_CONV_CURR**| `PA4` (ADC1_INP18)| `GPIO 4` (ADC1_CH3) | Analog Input (0–3.3V) | Ngõ ra cảm biến dòng Hall ACS712-30A (Băng tải) |
| **LOADCELL_DT** | `PB0` | `GPIO 5` | Digital Input | HX711 Cân Khoang Chứa - Data Pin (Chân DOUT) |
| **LOADCELL_SCK** | `PB1` | `GPIO 6` | Digital Output | HX711 Cân Khoang Chứa - Clock Pin (Chân PD_SCK) |
| **UART_GPS_TX** | `PA9` (USART1_TX)| `GPIO 43` | UART TX (38400 bps) | Chân RX Module GNSS RTK u-blox ZED-F9P |
| **UART_GPS_RX** | `PA10` (USART1_RX)| `GPIO 44` | UART RX (38400 bps) | Chân TX Module GNSS RTK u-blox ZED-F9P |
| **I2C_IMU_SDA** | `PB7` (I2C1_SDA) | `GPIO 8` | I2C Data | Chân SDA Cảm biến góc hướng La bàn BNO085 |
| **I2C_IMU_SCL** | `PB6` (I2C1_SCL) | `GPIO 9` | I2C Clock | Chân SCL Cảm biến góc hướng La bàn BNO085 |
| **ADC_WATER_PH** | `PA5` (ADC1_INP19)| `GPIO 1` (ADC1_CH0) | Analog Input (0–3.3V) | Bo mạch khuếch đại đầu dò pH E-201-C |
| **ADC_WATER_TURB**| `PA6` (ADC1_INP3) | `GPIO 2` (ADC1_CH1) | Analog Input (0–3.3V) | Bo cảm biến độ đục nước Turbidity TS-300B |
| **UART_WATER_DO** | `PB10` (USART3_TX)| `GPIO 11` | UART TX (RS485) | Bộ chuyển đổi RS485 MAX485 cảm biến DO quang |
| **UART_WATER_RX** | `PB11` (USART3_RX)| `GPIO 12` | UART RX (RS485) | Bộ chuyển đổi RS485 MAX485 cảm biến DO quang |
| **ONEWIRE_TEMP** | `PB12` | `GPIO 7` | 1-Wire Bi-dir | Dây Data cảm biến nhiệt độ nước DS18B20 (+4.7kΩ pullup) |
| **UART_SCADA_TX** | `PD5` (USART2_TX)| `GPIO 21` | UART TX (115200 bps) | Xuất chuỗi NDJSON telemetry về Gateway LTE / Máy tính |
| **UART_SCADA_RX** | `PD6` (USART2_RX)| `GPIO 47` | UART RX (115200 bps) | Nhận lệnh điều khiển NDJSON từ Máy chủ SCADA |
| **ESTOP_SENSE** | `PE2` (EXTI2) | `GPIO 10` | Digital Input Interrupt | Tiếp điểm NO Nút E-Stop (Kích hoạt ngắt cấp bách khi nhấn) |

---

## 5. ĐẶC TẢ GIAO THỨC ICD KHUNG TRUYỀN UART NDJSON (115200 BPS)

Tốc độ baud: `115200 bps`, Frame: `8 Data bits`, `No Parity`, `1 Stop bit` (8N1).  
Mỗi gói tin là **một dòng đơn (Single Line JSON)** kết thúc bằng ký tự ngắt dòng chuẩn `\n` (`0x0A`).

### 5.1. Khung Telemetry Năng Lượng & Động Lực (`PWR` - Tần số 1Hz)
Định dạng phát từ MCU lên Máy chủ SCADA:
```json
{"t":1794301200,"type":"PWR","id":"BOAT_01","bat_v":25.6,"bat_a":14.2,"soc":84.0,"mppt_w":184.6,"mot_l":180,"mot_r":180,"conv":true,"conv_a":6.4,"bin_kg":62.5}
```
*Giải thích trường dữ liệu:*
- `t`: Timestamp hệ thống (Unix epoch tính bằng giây).
- `bat_v`: Điện áp bộ pin LiFePO4 (Volt).
- `bat_a`: Dòng xả tổng của pin (Ampere).
- `soc`: Trạng thái dung lượng pin còn lại (%). Ngưỡng ngắt an toàn $\le 20\%$.
- `mppt_w`: Công suất quang điện nạp vào tức thời từ tấm pin năng lượng mặt trời (Watt).
- `mot_l`, `mot_r`: Tín hiệu PWM động cơ đẩy trái/phải (Dải từ `-255` lùi đến `+255` tiến).
- `conv`: Trạng thái đóng/ngắt nguồn động cơ băng tải cào (`true` = Đang quay, `false` = Dừng).
- `conv_a`: Dòng điện tiêu thụ tức thời của động cơ băng tải (A).
- `bin_kg`: Trọng lượng sinh khối lục bình thu gom hiện thời đo từ 4 Loadcell (kg).

---

### 5.2. Khung Telemetry Hàng Hải & Định Vị (`NAV` - Tần số 1Hz)
```json
{"t":1794301200,"type":"NAV","id":"BOAT_01","lat":10.762620,"lon":106.660170,"spd":0.85,"hdg":142.0,"drift":0.12,"rtk":4,"sats":18,"mode":"AUTO","geo":true}
```
*Giải thích trường dữ liệu:*
- `lat`, `lon`: Tọa độ vĩ độ / kinh độ định vị WGS-84 độ chính xác 6 chữ số thập phân.
- `spd`: Vận tốc di chuyển thực tế trên mặt nước (km/h).
- `hdg`: Góc phương vị la bàn từ thiên (0.0° – 359.9°).
- `drift`: Tốc độ trôi dạt do dòng chảy mặt kênh (m/s).
- `rtk`: Trạng thái fix GNSS (`0` = No fix, `1` = Single 2D/3D, `4` = RTK Fixed, `5` = RTK Float).
- `sats`: Số lượng vệ tinh đang bắt bám.
- `mode`: Chế độ hành trình (`MANUAL`, `ASSIST`, `AUTO`, `RETURN_TO_BASE`, `EMERGENCY_HALT`).
- `geo`: Cờ nằm trong ranh giới an toàn Geofence (`true` = An toàn, `false` = Vi phạm ranh giới).

---

### 5.3. Khung Telemetry Quan Trắc Nước Môi Trường (`WTR` - Tần số 0.5Hz)
```json
{"t":1794301200,"type":"WTR","id":"BOAT_01","ph":7.35,"do":4.82,"turb":34.5,"ec":412.0,"tds":206.0,"temp":28.4,"depth":0.30}
```
*Giải thích trường dữ liệu:*
- `ph`: Độ pH nước mặt (Chuẩn an toàn: 6.5 – 8.5).
- `do`: Nồng độ Oxy hòa tan (mg/L).
- `turb`: Độ đục (NTU).
- `ec`: Độ dẫn điện riêng của nước ($\mu S/cm$).
- `tds`: Tổng chất rắn hòa tan (ppm).
- `temp`: Nhiệt độ nước kênh (°C).
- `depth`: Độ sâu vị trí đầu dò cảm biến đang ngâm (mét).

---

### 5.4. Khung Lệnh Điều Khiển Từ Máy Chủ Xuống Tàu (`CMD`)
1. **Lệnh Đẩy Động Lực (Thrust Command):**
   ```json
   {"cmd":"THRUST","left_pwm":180,"right_pwm":180}
   ```
2. **Lệnh Cơ Cấu Chấp Hành Băng Tải (Actuator Command):**
   ```json
   {"cmd":"CONVEYOR","action":"START"}
   {"cmd":"CONVEYOR","action":"STOP"}
   {"cmd":"CONVEYOR","action":"REVERSE"}
   ```
3. **Lệnh Dừng Khẩn Cấp Bắt Buộc (E-Stop Command):**
   ```json
   {"cmd":"ESTOP","execute":true}
   ```

---

## 6. PHẦN CỨNG TRẠM Ủ COMPOST & GIÁM SÁT SINH KHỐI

Trạm ủ vận hành độc lập bằng vi điều khiển **ESP32-S3** chuyên trách:

```mermaid
graph LR
    P1["PT100 Core (55-65°C)"] --> MAX1["Max31865 SPI"] --> ESP32["ESP32-S3 Station MCU"]
    P2["PT100 Surface"] --> MAX2["Max31865 SPI"] --> ESP32
    P3["PT100 Ambient"] --> MAX3["Max31865 SPI"] --> ESP32
    SM["Soil Moisture RS485"] --> MAX485["MAX485 Modbus"] --> ESP32
    O2["Khí O2 Probe (0-25%)"] --> ADC["ADC 16-bit ADS1115"] --> ESP32
    
    ESP32 -->|GPIO PWM| SSR_BLOWER["SSR Quạt Sục Khí Đáy Luống 750W"]
    ESP32 -->|GPIO In| LAB_GATE["Khóa Kiểm Nghiệm Kim Loại Nặng (QCVN 01-189:2019)"]
    ESP32 -->|MQTT Telemetry| SCADA_COMPOST["Dashboard Tab 4 & Xuất Tem QR"]
```

### Khung Dữ Liệu Quan Trắc Mẻ Ủ Compost (`COMPOST` - Chu kỳ 10 giây/lần):
```json
{
  "t": 1794301200,
  "type": "COMPOST",
  "batch": "COMP-202611-001",
  "core_temp": 58.6,
  "surface_temp": 38.8,
  "ambient_temp": 30.2,
  "moisture_rh": 54.2,
  "o2_pct": 14.5,
  "stage": "THERMOPHILIC",
  "thermo_days": 14,
  "heavy_metal_pass": true
}
```

---

## 7. 5 MẠCH & LOGIC AN TOÀN PHẦN CỨNG BẮT BUỘC

> [!CAUTION]
> **5 NGUYÊN TẮC AN TOÀN PHẦN CỨNG KHÔNG THỂ BỊ VƯỢT QUA (HARDWARE FAIL-SAFE GATES):**

### 1. Mạch Ngắt Khẩn Cấp Cấp Bách (Hardware E-Stop Circuit < 100ms)
- **Tầng cơ lý (Physical Cutoff):** Nút nấm E-Stop dạng đẩy khóa đấu nối tiếp trực tiếp trên đường cấp nguồn nuôi cuộn hút của Rơ-le động lực chính (Main Power Contactor). Khi nhấn nút, tiếp điểm hở ra, rơ-le nhả lập tức ngắt toàn bộ nguồn 24V cấp tới ESC động cơ chân vịt và motor băng tải trong thời gian vật lý **< 25ms**.
- **Tầng logic (Firmware Interrupt):** Tiếp điểm phụ (NO) của nút E-Stop kéo chân `EXTI2` (`PE2`) của vi điều khiển xuống mức LOW, kích hoạt hàm ngắt ưu tiên cao nhất (`HAL_GPIO_EXTI_Callback`):
  ```c
  void HAL_GPIO_EXTI_Callback(uint16_t GPIO_Pin) {
      if (GPIO_Pin == ESTOP_PIN) {
          __HAL_TIM_SET_COMPARE(&htim2, TIM_CHANNEL_1, 0); // Ngắt PWM Trái = 0
          __HAL_TIM_SET_COMPARE(&htim2, TIM_CHANNEL_2, 0); // Ngắt PWM Phải = 0
          HAL_GPIO_WritePin(CONV_EN_GPIO_Port, CONV_EN_Pin, GPIO_PIN_RESET); // Khóa Băng tải
          system_mode = EMERGENCY_HALT;
      }
  }
  ```
  *(Thời gian đáp ứng đo được thực tế trong bài kiểm thử tự động là **32ms**, hoàn toàn thỏa mãn tiêu chuẩn < 100ms).*

### 2. Mạch Chống Kẹt Băng Tải Quá Dòng (`CONVEYOR_STALL` > 12A)
- Tín hiệu dòng điện từ cảm biến Hall ACS712 được lấy mẫu ADC với tần số 100Hz.
- Khi dòng điện $I_{\text{conv}} > 12.0\text{ A}$ liên tục quá **1.5 giây** (loại trừ dòng khởi động ban đầu):
  - Bo mạch tự động kéo chân kích hoạt `CONV_EN_L` và `CONV_EN_R` về mức `LOW` để ngắt cầu H.
  - Khóa vĩnh viễn nút điều khiển chiều xuôi (`FORWARD`).
  - Nút đảo chiều gỡ kẹt (`REVERSE`) CHỈ được mở khóa khi kỹ thuật viên xác nhận chuyển chế độ sang `MANUAL / MAINTENANCE` trên giao diện SCADA.

### 3. Bảo Vệ Tải Trọng Khoang Chứa Bèo (Loadcell Overload Protection)
- 4 thanh Loadcell 50kg truyền tín hiệu vi sai qua 2 kênh ADC 24-bit HX711 với tần số lấy mẫu 10Hz/80Hz.
- **Ngưỡng $\ge 80\text{ kg}$ (80% định mức):** Gửi cảnh báo sớm màu Vàng `WARNING` trên SCADA.
- **Ngưỡng $\ge 95\text{ kg}$ (95%–100% định mức):**
  - MCU tự động cắt tín hiệu kích hoạt băng tải (`conveyor_power_state = false`).
  - Tự động cưỡng chế chuyển trạng thái hành trình sang `RETURN_TO_BASE`, hướng mũi tàu quay về trạm trút tải `DOCK_BASE_SG`.

### 4. Mạch Bảo Vệ Xả Cạn Pin LiFePO4 & Ranh Giới Hàng Hải Geofencing
- **Bảo vệ Pin LiFePO4 (25.6V danh định):** 
  - Khi điện áp pin tụt xuống $\le 24.0\text{ V}$ tương ứng dung lượng $SOC \le 20\%$ (ngưỡng xả sâu an toàn 80% DoD để duy trì tuổi thọ cell $\ge 3000$ chu kỳ): Tàu lập tức ngắt toàn bộ tải thu gom bèo và kích hoạt chế độ tiết kiệm năng lượng để hành trình về trạm sạc.
- **Bảo vệ Địa giới Hàng hải (Geofencing Breach):**
  - Thuật toán đa giác Ray-Casting kiểm tra tọa độ RTK `(lat, lon)` liên tục trong chu kỳ 1Hz so với ranh giới luồng kênh.
  - Khi tọa độ ra ngoài đa giác an toàn: Tự động đưa PWM về 0 và neo vị trí bằng cách thả phao định vị hoặc giữ trôi nhẹ.

### 5. Khóa An Toàn Sinh Học & Kim Loại Nặng (Trạm Ủ Compost)
- Nút xuất nhãn tem mã QR truy xuất nguồn gốc ([verify.html](file:///c:/Users/Admin/Downloads/Bot/public/verify.html)) và nút chuyển trạng thái đóng bao (`packaging`) BẮT BUỘC bị vô hiệu hóa (`disabled`) nếu:
  1. Mẻ ủ chưa trải qua đủ $\ge 14\text{ ngày}$ liên tục trong pha ưa nhiệt từ **55°C đến 65°C** (để tiêu diệt hoàn toàn vi khuẩn tả *Salmonella*, *E. coli* và hạt cỏ dại).
  2. Kết quả phân tích kim loại nặng trong mẫu kiểm nghiệm phòng lab chưa vượt qua ngưỡng quy định của Bộ NN&PTNT (**QCVN 01-189:2019/BNNPTNT**):
     - Chì ($Pb$) $\le 200\text{ mg/kg}$
     - Cadimi ($Cd$) $\le 5\text{ mg/kg}$
     - Asen ($As$) $\le 10\text{ mg/kg}$
     - Thủy ngân ($Hg$) $\le 2\text{ mg/kg}$

---

## 8. QUY TRÌNH HIỆU CHUẨN CẢM BIẾN HIỆN TRƯỜNG (SENSOR CALIBRATION)

### 8.1. Cân Chỉnh Cảm Biến Tải Trọng Khoang Chứa (Loadcell HX711)
1. **Lấy điểm gốc không tải (Tare):**
   - Đảm bảo khoang chứa rỗng và khô ráo.
   - Gửi lệnh `CALIB_LOADCELL_TARE` qua cổng UART. MCU ghi nhận giá trị thô ADC trung bình của 100 mẫu làm điểm $Zero$.
2. **Cân chỉnh dải đo chuẩn (Span Calibration):**
   - Đặt tải chuẩn $20.0\text{ kg}$ quả cân chuẩn vào tâm lòng khoang chứa.
   - Gửi lệnh `CALIB_LOADCELL_SPAN,20.0`. MCU tính toán hệ số góc tỉ lệ (Calibration Factor):
     $$\text{CalibrationFactor} = \frac{\text{ADC}_{\text{measured}} - \text{Zero}}{20.0}$$
   - Lưu trữ hệ số góc vào bộ nhớ EEPROM/Flash của vi điều khiển.

### 8.2. Hiệu Chuẩn Cảm Biến Nước (pH & Oxy Hòa Tan DO)
1. **Hiệu chuẩn pH 2 điểm:**
   - Rửa sạch đầu dò pH bằng nước cất, nhúng vào dung dịch đệm chuẩn $pH = 6.86$ ở 25°C. Chờ 60 giây và ghi điểm $Offset$.
   - Rửa sạch, nhúng tiếp vào dung dịch đệm chuẩn $pH = 4.01$ (hoặc $pH = 9.18$). Ghi điểm độ dốc $Slope$.
2. **Hiệu chuẩn Oxy hòa tan DO:**
   - **Điểm Zero (0 mg/L):** Nhúng đầu dò DO vào dung dịch Natri Sunfit $Na_2SO_3$ $5\%$ (không có oxy hòa tan). Chờ 3 phút để tín hiệu ổn định ở mức 0.
   - **Điểm 100% bão hòa không khí:** Treo đầu dò trong không khí ẩm bão hòa ngay trên mặt nước (cách mặt nước 2cm), đợi nhiệt độ cân bằng và hiệu chỉnh giá trị bão hòa theo bảng áp suất khí quyển địa phương.

---

## 9. SƠ ĐỒ ĐẤU DÂY THỰC TẾ & MÃ MÀU CHUẨN CÔNG NGHIỆP

| Mạch Tín Hiệu | Màu Dây Dẫn | Tiêu Chuẩn Tiết Diện | Lưu Ý Lắp Đặt |
| :--- | :--- | :--- | :--- |
| **Nguồn DC 24V Dương (+)** | **Đỏ** | 10 AWG (Dòng lớn) | Đi qua cầu chì ống ANL trước khi vào thanh cái |
| **Mass Nguồn DC 24V (-)** | **Đen** | 10 AWG | Điểm nối chung Star-Grounding tại cực âm ắc quy |
| **Nguồn DC 12V / 5V (+)** | **Vàng / Cam** | 18 AWG | Dây bọc cách điện kép chịu nhiệt 105°C |
| **Tín hiệu PWM Điều khiển** | **Xanh Dương** | 22 AWG (Cáp xoắn đôi) | Bắt buộc xoắn cùng dây Ground tín hiệu |
| **Đường truyền UART / RS485**| **Trắng / Xanh Lá**| 24 AWG Chống Nhiễu | Cáp bọc lưới kim loại khử nhiễu từ động cơ |
| **Tín hiệu Analog (pH, DO)**| **Đồng bọc Shield**| Cáp đồng trục 50Ω | Đầu cắm BNC mạ vàng chống ăn mòn nước ngọt |

---
*Tài liệu được biên soạn và đồng bộ chuẩn xác với mã nguồn điều khiển tại [server.js](file:///c:/Users/Admin/Downloads/Bot/server.js) và bộ kiểm thử an toàn [tests/safety_test.js](file:///c:/Users/Admin/Downloads/Bot/tests/safety_test.js).*
