# CLAUDE.md / AGENTS.md — AIoT Autonomous Hyacinth Harvester & Bio-Composting SCADA

Rules ưu tiên cao nhất cho project **AquaHarvest AIoT Autonomous Hyacinth Harvester & Bio-Composting System**.  
Mục tiêu cốt lõi: **ít token nhất, đúng lỗi, đúng ý, giữ vững 5 logic an toàn phần cứng**.

---

## 0. Bản đồ project (KHÔNG quét lại — dùng bản đồ này + CodeGraph / Graphify)

> **MÔI TRƯỜNG CHẠY THẬT & KIẾN TRÚC HỆ THỐNG:**
> - **Backend SCADA Hub:** Node.js Express (`server.js`, port `3000`) cung cấp 12 REST API endpoints, 2 kênh WebSocket (`/ws/dashboard`, `/ws/operations`), MQTT client kết nối broker (`services/mqttClient.js`, port `1883`/`8883`).
> - **Frontend Mission Control:** `public/index.html` (Dark Mode `#0B0F19` theo Google Stitch, 7 tab), trang xác thực truy xuất nguồn gốc QR `public/verify.html`, WebRTC stream player `public/js/webrtc-player.js`. **LUÔN ĐỒNG BỘ 100%** giữa `public/index.html` và file gốc `index.html`.
> - **Database:** 9 bảng PostgreSQL 16 + TimescaleDB + PostGIS (`database/schema.sql`, `database/db.js`, `database/migrate.js`) lưu trữ telemetry chuỗi thời gian, hải trình, mẻ ủ compost và log sự cố.
> - **Simulator Động Lực Học:** Python (`simulator/boat_simulator.py`) mô phỏng tàu ASV 3-DoF, khối pin LiFePO4 25.6V, loadcell khoang chứa, dòng tải băng tải và khung truyền UART NDJSON 115200 bps.
> - **Kiểm thử An toàn:** `node tests/safety_test.js` — bộ kiểm thử tự động 5 logic an toàn phần cứng bắt buộc (E-Stop < 100ms, chống kẹt băng tải > 12A, 12 REST API, khóa sinh học Compost QCVN 01-189:2019, cổng QR công cộng).

| Vùng | Đường dẫn | Ghi chú |
|---|---|---|
| **Entry SCADA Backend** | `server.js` | Express API, WebSocket Server, MQTT Bridge, E-Stop logic |
| **Frontend SCADA** | `public/index.html`, `public/verify.html`, `public/js/` | Giao diện điều khiển 7 tab & cổng xác thực QR mobile |
| **Frontend Root Sync** | `index.html` | Bản sao lưu gốc ở root — BẮT BUỘC sync cùng `public/index.html` |
| **IoT & Giao thức** | `services/mqttClient.js`, `mosquitto.conf` | MQTT Client 9 topics (`boat01/...`, `compost/...`) |
| **Database & DDL** | `database/schema.sql`, `database/db.js`, `migrate.js` | 9 bảng PostgreSQL + TimescaleDB + PostGIS, triggers an toàn |
| **Simulator Tàu & HW** | `simulator/boat_simulator.py` | Mô phỏng kinematics, UART NDJSON 115200 bps, sensor noise |
| **Bộ Kiểm Thử An Toàn** | `tests/safety_test.js` | Test suite tự động 5 logic an toàn (E-Stop, Stall, API, Bio, QR) |
| **Tài liệu Kỹ thuật** | `docs/HARDWARE_DOCUMENTATION.md`, `docs/CHANGELOG_DEV.md` | BOM phần cứng, sơ đồ chân, ICD NDJSON, nhật ký thay đổi |

**Bỏ qua, không đọc, không index:** `node_modules/`, `data/`, `*.zip`, `*.db`, `*.sqlite`, `*.log`, `simulator/__pycache__/`, `graphify-out/cache/`. Nếu codegraph trả kết quả từ các thư mục này → bỏ qua, định vị trực tiếp file nguồn thật trong bảng trên.

---

## 1. Thứ tự tra cứu code (bắt buộc, tiết kiệm token)

1. **Bản đồ mục 0** → biết rõ file và module chịu trách nhiệm.
2. **CodeGraph** `codegraph_explore` với tên symbol/file cụ thể (ví dụ: `server.js`, `handleEmergencyStop`, `schema.sql`). Source trả về = đã đọc, **không dùng `read_file` đọc lại, không grep lại**. Trước khi sửa một hàm, xem kỹ callers và callers impact zone.
3. **Graphify** (`graphify query "<câu hỏi>"`, `graphify path "A" "B"`, `graphify explain "X"`) cho các câu hỏi về luồng kiến trúc, luồng telemetry giữa MCU $\rightarrow$ MQTT $\rightarrow$ Backend $\rightarrow$ WebSocket $\rightarrow$ UI.
4. Chỉ dùng Read/Grep cho cấu hình môi trường `.env.example`, DDL SQL, hoặc khi 2 bước trên không đủ dữ liệu.
- **Cấm:** `ls -R`, `find .` toàn repo, quét hàng loạt file gây tràn context window.
- Graph cũ: codegraph tự đồng bộ; graphify tự cập nhật hoặc chạy `graphify update .`.

---

## 2. Phân tích → TỰ GỌI SKILL → thực hiện (bắt buộc)

Mọi yêu cầu có hành động (sửa giao diện, fix lỗi backend, cập nhật logic an toàn, thêm API):
1. In khối phân tích chuẩn $\le 4$ dòng (bỏ dòng ❓ nếu đủ dữ liệu):
   ```text
   🔎 Phân tích: <loại việc + module ảnh hưởng (server.js / public/index.html / simulator / database), 1 dòng>
   🧩 Skill: <skill chính> (+ bước phụ) — <lý do 1 vế>
   ✍️ Prompt: <mô tả rõ: tab/hàm cần sửa, hiện tượng, hành vi mong muốn, tiêu chí hoàn tất>
   ❓ Thiếu: <chỉ khi có nghi vấn cần người dùng giải thích>
   ```
2. **Trong cùng lượt trả lời:** Tự động áp dụng hướng dẫn của skill tương ứng.
3. Làm tuần tự đến khi xong; gọi bước `verification-before-completion` trước khi kết luận hoàn thành.
- **Chỉ dừng chờ** khi: hành động phá hủy dữ liệu (DROP DATABASE, truncate bảng `trips`), hoặc yêu cầu mâu thuẫn về thiết kế phần cứng/nghiệp vụ. Còn lại: chủ động thực hiện.
- **Token Optimization:** Mỗi skill áp dụng 1 lần/phiên; sửa nhỏ $\le 5$ dòng hoặc câu hỏi giải thích $\rightarrow$ dùng trực tiếp nguyên tắc **Ponytail** mà không nạp thừa context.

| Loại yêu cầu | Định tuyến Skill |
|---|---|
| Hỏi / tra cứu kiến trúc / luồng dữ liệu | (không skill) CodeGraph $\rightarrow$ Graphify |
| Bug / Crash backend / WebSocket ngắt | `systematic-debugging` $\rightarrow$ `test-driven-development` $\rightarrow$ `verification-before-completion` |
| Sửa giao diện SCADA / Dark Mode / Màu sắc | `ui-ux-pro-max` + `ui-styling` (Industrial Marine Dark `#0B0F19`, `tabular-nums`, WCAG AA $\ge 4.5:1$) |
| Sửa nhỏ / refactor gọn nhẹ | `ponytail` (giải pháp ngắn nhất, không over-engineer, không thêm dependency) |
| Tính năng mới nhiều module (SCADA + DB + IoT) | `writing-plans` $\rightarrow$ `executing-plans` (`brainstorming` nếu spec chưa rõ) |
| Kiểm định an toàn 5 logic phần cứng | `verification-before-completion` (chạy `node tests/safety_test.js` pass 5/5) |
| Rà soát chất lượng toàn diện | `ponytail-audit` (toàn bộ) · `ponytail-review` (1 commit/diff) · `ponytail-debt` |

---

## 3. Đúng lỗi & 5 Logic An Toàn Phần Cứng Bất Di Bất Dịch

- Không vá triệu chứng ở giao diện nếu lỗi nằm ở gói tin MQTT hoặc vi điều khiển / simulator.
- **Tuyệt đối KHÔNG bỏ qua hoặc làm suy yếu 5 Logic An Toàn Phần Cứng sau:**
  1. **Nút Dừng Khẩn Cấp (`E-Stop`):** Cố định (sticky) góc phải màn hình mọi lúc mọi nơi. Nhấn là ngắt ngay động cơ chân vịt (`PWM = 0`) và ngắt băng tải (`CONVEYOR STOP`) với độ trễ phản hồi **$< 100\text{ms}$** (thực tế đo được $\approx 35\text{--}45\text{ms}$).
  2. **Chống Kẹt Băng Tải (`CONVEYOR_STALL`):** Khi dòng động cơ cào $I_{\text{conv}} > 12.0\text{A}$ liên tục quá $1.5\text{s}$, tự động cắt nguồn driver H-bridge và khóa chiều xuôi. Nút đảo chiều (`REVERSE`) CHỈ mở khóa ở chế độ Bảo trì (`MAINTENANCE`) hoặc sau khi dừng khẩn cấp.
  3. **Bảo Vệ Tải Trọng Khoang Chứa (Loadcell HX711):**
     - $\ge 80\%$: Chuyển cảnh báo màu Vàng (`WARNING`).
     - $\ge 95\text{--}100\%$: Chuyển cảnh báo màu Đỏ (`BIN_FULL`), tự ngắt băng tải và kích hoạt chế độ tự quay về trạm (`RETURN_TO_BASE`).
  4. **Bảo Vệ Pin LiFePO4 (25.6V) & Ranh Giới Geofence:**
     - Dung lượng pin $SOC \le 20\text{--}25\%$ (80% DoD): Báo `BATTERY_LOW`, dừng vớt và chuyển sang chế độ tiết kiệm năng lượng về trạm sạc.
     - Tọa độ GNSS RTK vượt ra ngoài đa giác Geofence luồng sông/kênh: Tự động đưa PWM về 0 và báo động `GEOFENCE_BREACH`.
  5. **Khóa An Toàn Sinh Học & Kim Loại Nặng (Trạm Ủ Compost):** Nút đóng bao (`packaging`) và xuất mã QR (`/verify/:batchId`) BẮT BUỘC bị khóa (`disabled`) nếu mẻ ủ chưa đạt đủ $\ge 14$ ngày trong pha ưa nhiệt **$55\text{--}65^\circ\text{C}$** HOẶC chưa đạt chỉ tiêu kiểm nghiệm kim loại nặng theo **QCVN 01-189:2019/BNNPTNT** ($Pb \le 200$, $Cd \le 5$, $As \le 10$, $Hg \le 2\text{ mg/kg}$).

---

## 3b. Kiểm chứng Runtime & SSR Sandbox Safety

- **An toàn DOM / Browser APIs:** Tất cả xử lý liên quan đến `window`, `WebSocket`, `RTCPeerConnection`, `localStorage` phải có kiểm tra `typeof window !== 'undefined'`.
- **Quản lý Kết nối & Cleanup:** Các hook hoặc script lắng nghe sự kiện WebSocket/MQTT phải có cơ chế hủy interval/timer và đóng kết nối sạch sẽ khi component unmount hoặc hot-reload.
- **Graceful Simulator Fallback:** Khi chưa bật `boat_simulator.py` hoặc chưa có broker MQTT thật, giao diện SCADA trên `public/index.html` BẮT BUỘC hiển thị chế độ giả lập mượt mà (`Simulator Mode / Offline Ready`), tuyệt đối không được văng màn hình trắng.
- **Đồng bộ File Gốc:** Bất kỳ thay đổi nào trên `public/index.html` đều phải được sao chép/đồng bộ sang `index.html` ở thư mục gốc để đảm bảo tính nhất quán của project.

---

## 4. Lệnh chuẩn (chạy đúng phạm vi, không chạy thừa)

```bash
# 1. Kiểm định 5 logic an toàn & 12 REST API endpoints (chuẩn nghiệm thu)
node tests/safety_test.js

# 2. Khởi động SCADA Mission Control Server (Node.js Express + WS + MQTT)
node server.js

# 3. Khởi động bộ giả lập động lực học tàu & UART NDJSON 115200 bps
python simulator/boat_simulator.py

# 4. Chạy migration cơ sở dữ liệu PostgreSQL 16 / TimescaleDB
node database/migrate.js

# 5. Triển khai trọn gói hạ tầng qua Docker Compose (Postgres, Mosquitto, App)
docker-compose up -d
```

- Môi trường Windows: Sử dụng PowerShell hoặc Git Bash. Node.js v20+ / v24+. Python in UTF-8.
- Output kiểm thử dài $\rightarrow$ chỉ trích lọc kết quả PASS/FAIL và chỉ số độ trễ ms, không dán log thừa.

---

## 5. Tiết kiệm token khi trả lời

- Trả lời bằng tiếng Việt, cô đọng, đi thẳng vào vấn đề: **Kết quả $\rightarrow$ File đã sửa (link `file:line`) $\rightarrow$ Test đã chạy $\rightarrow$ Rủi ro/Điều cần lưu ý**.
- Không dán lại toàn bộ file mã nguồn lớn trong câu trả lời; chỉ trích dẫn đoạn code cốt lõi vừa can thiệp.
- Gộp các thao tác đọc/ghi vào cùng một message khi có thể; không đọc lại file vừa ghi.
- Ponytail rule: Luôn đưa ra thay đổi nhỏ nhất nhưng giải quyết trọn vẹn yêu cầu; giữ nguyên phong cách và quy ước sẵn có của dự án.

---

## 6. Cập nhật tài liệu sau MỖI lần sửa code (bắt buộc)

Sau MỖI lần sửa code (trước khi kết thúc lượt trả lời), BẮT BUỘC cập nhật mục mới **lên đầu** trong file [`docs/CHANGELOG_DEV.md`](file:///c:/Users/Admin/Downloads/Bot/docs/CHANGELOG_DEV.md) theo đúng mẫu 3 phần:

```markdown
## [YYYY-MM-DDTHH:MM:SS+07:00] — <Tiêu đề ngắn gọn về thay đổi>
- **1. CẬP NHẬT GÌ (What was updated):**
  - **Files & Nodes Changed:** `đường/dẫn/file`, ...
  - **Skills Applied:** `tên-các-skill-đã-dùng`
  - **Spec Reference:** Mục tương ứng trong tài liệu đặc tả (Dashboard / Database / ICD / Safety)
- **2. LÚC NÀO CẬP NHẬT (When it was updated):**
  - Timestamp: `YYYY-MM-DDTHH:MM:SS+07:00`
  - Trạng thái kiểm tra: `node tests/safety_test.js` PASS 5/5 (độ trễ E-Stop: XX ms)
- **3. TÁC DỤNG NHƯ NÀO (Impact & Resource Optimization):**
  - **Tối ưu Tài nguyên & Đồ thị:** Ghi rõ file/node đã cập nhật delta, không rescan toàn repo.
  - **Nghiệp vụ & An toàn:** Thông số nào được bảo vệ, rủi ro phần cứng/môi trường nào được ngăn chặn.
  - **Giao diện & Độ ổn định:** Chuẩn Industrial Marine SCADA, chống giật khung hình, tương thích Dark/Light mode.
```

---

## 7. Trình duyệt & Kiểm thử Trực quan (Browser & Playwright)

- Sử dụng `browser` subagent hoặc built-in webview khi cần kiểm chứng hiển thị trực tiếp tại `http://localhost:3000` hoặc trang quét mã QR `http://localhost:3000/verify/COMP-202611-001`.
- Đảm bảo kiểm tra giao diện trên cả màn hình máy tính bàn SCADA (2560x1440) và máy tính bảng hiện trường tablet chống chói ngoài trời (1024x768 / mobile viewport).

---

## 8. Git & Quản lý Mã Nguồn An Toàn

- Không commit các file chứa secret `.env`, cache `node_modules/`, `*.log`, file nhị phân tạm thời.
- Conventional Commits: `<type>(<scope>): <mô tả>` (ví dụ: `fix(safety): enforce conveyor stall cutoff at 12A`, `feat(ui): add 5-axis radar sensor calibration chart`).
- Luôn kiểm tra `node tests/safety_test.js` đạt 5/5 PASS trước khi tạo commit.
- **Tự động Push & Deploy (bắt buộc sau mỗi lần sửa pass 5/5):** Tự động `git commit` (Conventional Commits) + `git push origin main` (để Render `https://aqua-vlu.onrender.com` tự đồng bộ); nếu có thay đổi trong `public/`, tự động chạy `firebase deploy --only hosting --project aquaharvest-scada-8610 --non-interactive` để phát hành ngay lên `https://aqua-vlu.web.app` mà không cần người dùng nhắc.

---

## 9. Chuẩn Code Chuyên Nghiệp & Tiêu Chuẩn Nghiệm Thu

**Bảo mật & Tính Toàn Vẹn Dữ Liệu:**
- Mọi truy vấn cơ sở dữ liệu với tham số đầu vào BẮT BUỘC dùng SQL Parameterized Queries (`$1`, `$2` trong thư viện `pg`); tuyệt đối không cộng chuỗi SQL.
- Dữ liệu cảm biến đẩy qua REST API / MQTT phải được validate kiểu dữ liệu, ngưỡng vật lý hợp lý ($pH \in [0, 14]$, $SOC \in [0, 100\%]$) trước khi ghi vào database TimescaleDB.
- Khóa bảo mật E-Stop và Khóa sinh học Compost có trigger ràng buộc trực tiếp ở tầng cơ sở dữ liệu (`trg_protect_estop_state`, `trg_enforce_compost_biosafety_gate`).

**Định Nghĩa Hoàn Thành (Definition of Done - DoD):**
1. Code viết tối giản, đúng trọng tâm (chuẩn Ponytail).
2. Chạy `node tests/safety_test.js` đạt **5/5 PASS (100%)** với độ trễ E-Stop $< 100\text{ms}$.
3. Cả hai file `public/index.html` và `index.html` được đồng bộ nội dung như nhau.
4. Ghi nhận đầy đủ nhật ký kỹ thuật vào [`docs/CHANGELOG_DEV.md`](file:///c:/Users/Admin/Downloads/Bot/docs/CHANGELOG_DEV.md).
5. Tự động `git commit` + `git push origin main` (và chạy `firebase deploy --only hosting --project aquaharvest-scada-8610 --non-interactive` nếu sửa `public/`).
