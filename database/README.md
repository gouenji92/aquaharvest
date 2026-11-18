# CƠ SỞ DỮ LIỆU & GIAO THỨC ICD — HỆ THỐNG TÀU TỰ HÀNH AIoT & TRẠM Ủ COMPOST

Tài liệu thiết kế cơ sở dữ liệu chuyên dụng theo chuẩn **GATE 1 (Targeted Spec Lookup)** trên nền tảng **PostgreSQL 16 + TimescaleDB + PostGIS**.

---

## 1. DANH MỤC 9 BẢNG DỮ LIỆU CHUẨN

| STT | Tên Bảng | Loại Bảng | Mục Đích Lưu Trữ | Khóa Chính / Phân Vùng |
|---|---|---|---|---|
| 1 | `devices` | Quan hệ | Định danh thiết bị phần cứng (Tàu tự hành, Trạm ủ, Trạm sạc/dock) | `device_id` (PK) |
| 2 | `trips` | Quan hệ + Không gian | Quản lý ca vận hành, lộ trình, người phụ trách, vùng geofence | `trip_id` (PK) |
| 3 | `telemetry_power` | Hypertable (TimescaleDB) | Điện áp, dòng xả Pin LiFePO4, dòng sạc Solar MPPT, dòng băng tải, tải trọng Loadcell | `(recorded_at, device_id)` |
| 4 | `telemetry_navigation` | Hypertable + PostGIS | Tọa độ GNSS RTK, heading, vận tốc thực, độ trôi, trạng thái Geofence | `(recorded_at, device_id)` |
| 5 | `telemetry_water` | Hypertable + PostGIS | Thông số chất lượng nước (pH, DO, Độ đục, EC, TDS, Nhiệt độ nước) | `(recorded_at, device_id)` |
| 6 | `ai_detections` | Quan hệ + Không gian | Kết quả phân loại thị giác YOLO11 (Lục bình, rác nổi, chướng ngại vật) | `detection_id` (PK) |
| 7 | `system_alerts` | Quan hệ | Cảnh báo hệ thống & 5 trạng thái an toàn phần cứng | `alert_id` (PK) |
| 8 | `compost_batches` | Quan hệ | Chu trình ủ sinh khối 7 bước, tỉ lệ C/N, kiểm nghiệm kim loại nặng & QR Code | `batch_code` (PK) |
| 9 | `compost_pile_monitoring` | Hypertable | Nhiệt độ lõi đống ủ, độ ẩm, nồng độ oxy, nhật ký đảo trộn | `(recorded_at, batch_code, probe_id)` |

---

## 2. ÁNH XẠ 9 MQTT TOPICS VÀO CSDL

1. `boat01/telemetry/power` ➔ Ghi vào `telemetry_power` (tần số 1–2Hz)
2. `boat01/telemetry/nav` ➔ Ghi vào `telemetry_navigation` (tần số 2–5Hz)
3. `boat01/telemetry/water` ➔ Ghi vào `telemetry_water` (tần số 0.2Hz / 5s/lần)
4. `boat01/ai/detections` ➔ Ghi vào `ai_detections` (mỗi frame phát hiện)
5. `boat01/alerts/critical` ➔ Ghi vào `system_alerts` (ưu tiên kích hoạt < 100ms)
6. `boat01/commands/thrust` ➔ Điều khiển PWM động cơ và cơ cấu lái
7. `boat01/commands/actuator` ➔ Đóng ngắt băng tải & đảo chiều gỡ kẹt
8. `compost/station03/telemetry` ➔ Ghi vào `compost_pile_monitoring` (nhiệt độ lõi, độ ẩm)
9. `compost/station03/batch_status` ➔ Cập nhật tiến trình trong `compost_batches`

---

## 3. THỰC THI 5 LOGIC AN TOÀN TRONG CSDL

1. **Khóa dừng khẩn cấp (`E_STOP`):** Trigger `trg_estop_audit` tự động gán hành động ngắt toàn bộ PWM động cơ đẩy và dừng băng tải.
2. **Chống kẹt băng tải (`CONVEYOR_STALL`):** Giám sát trường `conveyor_current_a > 12A` liên tục 1.5s, tự động sinh cảnh báo mức `CRITICAL`.
3. **Cảnh báo tải trọng Loadcell (`bin_load_mass_kg`):** 
   - `>= 80 kg`: Đánh dấu `WARNING` (Cảnh báo đầy sớm).
   - `>= 95 kg`: Đánh dấu `BIN_FULL`, chuyển chế độ tàu sang `RETURN_TO_BASE`.
4. **Bảo vệ Pin LiFePO4 & Geofencing:**
   - `battery_soc <= 20%`: Tự động ngắt thu gom và kích hoạt `RETURN_TO_BASE`.
   - `ST_Within(geom_point, geofence_boundary) = FALSE`: Cảnh báo `GEOFENCE_BREACH` và dừng chân vịt.
5. **Khóa An toàn Sinh học Compost (`trg_compost_biosafety_gate`):**
   - Không cho phép cập nhật `current_stage` thành `'PACKAGING'` hoặc `'DISPATCHED'` nếu `heavy_metal_test_passed = FALSE` hoặc `thermophilic_criteria_met = FALSE`.
