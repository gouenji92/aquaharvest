// Unit test logic trang Điều khiển (public/js/control): node tests/control_views_test.js
// Khoá liên động là logic an toàn -> kiểm bằng dữ liệu cụ thể, không qua trình duyệt.
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.performance = globalThis.performance || { now: () => Date.now() };

const mod = (f) => import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'control', f)).href);

function makeState(over = {}) {
  return {
    link: { mode: 'live', source: 'ESP32', lastAt: performance.now() },
    power: { battery_voltage: 25.4, battery_current: 14, battery_soc: 84, battery_temp_c: 30, solar_mppt_power_w: 180,
      conveyor_current_a: 6.4, bin_load_mass_kg: 30, motor_left_pwm: 120, motor_right_pwm: 120, conveyor_power_state: true, ...over.power },
    navigation: { latitude: 10.79, longitude: 106.68, heading_deg: 65, speed_kmh: 0.9, satellites_tracked: 18,
      rtk_fix_status: 'RTK_FIX', is_inside_geofence: true, nav_mode: 'AUTO', ...over.navigation },
    water: { water_temp_c: 28, ph_level: 7.3, dissolved_oxygen_mg_l: 4.8, turbidity_ntu: 34, ec_conductivity_us_cm: 412, total_dissolved_solids_ppm: 206 },
    extra: { co_ppm: 2, flow_m3h: 3 },
    actuators: { motor: true, conveyor: true, cutter: false, press: false, door: false, ...over.actuators },
    pending: {}, alerts: [], track: [], waypoints: [], trip: null, detections: [], batches: over.batches || [], weather: null, plan: over.plan || []
  };
}

(async () => {
  const hub = await mod('data-hub.js');
  const views = await mod('views.js');
  const cases = [
    ['E-Stop khoá bật mọi cơ cấu', () => {
      const s = makeState({ navigation: { nav_mode: 'EMERGENCY_HALT' } });
      for (const id of ['motor', 'conveyor', 'cutter', 'press', 'door']) assert.ok(hub.interlockReason(id, s), id);
    }],
    ['Khoang >= 95% khoá bật băng tải, < 95% thì cho phép (ở Thủ công — AUTO khoá tay theo ma trận chế độ)', () => {
      const manual = { nav_mode: 'MANUAL' };
      assert.ok(hub.interlockReason('conveyor', makeState({ navigation: manual, power: { bin_load_mass_kg: 95 } })));
      assert.strictEqual(hub.interlockReason('conveyor', makeState({ navigation: manual, power: { bin_load_mass_kg: 94.9 }, actuators: { conveyor: false } })), null);
    }],
    ['AUTO khoá lái tay và cụm thu gom (khớp server 409); pin ≤ 20% khoá cụm thu gom ở mọi chế độ', () => {
      const auto = makeState({ actuators: { conveyor: false, cutter: false, press: false } });
      for (const id of ['motor', 'conveyor', 'cutter', 'press']) assert.match(hub.interlockReason(id, auto), /Tự động/, id);
      assert.strictEqual(hub.interlockReason('door', makeState({ actuators: { conveyor: false } })), null);
      const lowManual = makeState({ navigation: { nav_mode: 'MANUAL' }, power: { battery_soc: 19 } });
      assert.match(hub.interlockReason('cutter', lowManual), /Pin yếu/);
      assert.strictEqual(hub.interlockReason('motor', lowManual), null);   // vẫn cho lái tay về trạm sạc
    }],
    ['Đang về trạm khoá băng tải, dao cắt, ép', () => {
      const s = makeState({ navigation: { nav_mode: 'RETURN_TO_BASE' } });
      for (const id of ['conveyor', 'cutter', 'press']) assert.ok(hub.interlockReason(id, s), id);
    }],
    ['Ngoài geofence khoá bật motor', () => {
      assert.ok(hub.interlockReason('motor', makeState({ navigation: { is_inside_geofence: false } })));
    }],
    ['Cửa chỉ mở khi băng tải đã dừng', () => {
      assert.ok(hub.interlockReason('door', makeState({ actuators: { conveyor: true } })));
      assert.strictEqual(hub.interlockReason('door', makeState({ actuators: { conveyor: false } })), null);
    }],
    ['Tắt cơ cấu luôn được phép kể cả khi đang khoá', async () => {
      hub.state.navigation.nav_mode = 'EMERGENCY_HALT';
      hub.state.link.mode = 'mock';
      hub.state.actuators.cutter = true;
      const res = await hub.setActuator('cutter', false);
      assert.strictEqual(res.ok, true);
      assert.strictEqual(hub.state.actuators.cutter, false);
      const blocked = await hub.setActuator('cutter', true);
      assert.strictEqual(blocked.ok, false);
    }],
    ['Cảnh báo bảo dưỡng: dòng băng tải >= 12 A là crit, 10–12 A là warn', () => {
      assert.strictEqual(views.maintenanceWarnings(makeState({ power: { conveyor_current_a: 12.5 } })).find((w) => w.key === 'conveyor').tone, 'crit');
      assert.strictEqual(views.maintenanceWarnings(makeState({ power: { conveyor_current_a: 10.5 } })).find((w) => w.key === 'conveyor').tone, 'warn');
      assert.strictEqual(views.maintenanceWarnings(makeState()).length, 0);
    }],
    ['Kế hoạch bảo trì: tạo việc theo cảnh báo, hạn khẩn = hôm nay, không trùng việc đang mở', () => {
      const s = makeState({ power: { conveyor_current_a: 12.5, battery_soc: 22 } });
      const now = new Date('2026-11-19T08:00:00Z');
      const plan = views.buildPlan(s, now);
      assert.deepStrictEqual(plan.map((t) => t.key).sort(), ['conveyor', 'soc']);
      assert.strictEqual(plan.find((t) => t.key === 'conveyor').due.getTime(), now.getTime());
      s.plan.push(...plan);
      assert.strictEqual(views.buildPlan(s, now).length, 0);
    }],
    ['Khoá sinh học: < 14 ngày hoặc chưa đạt kim loại nặng thì không cho xuất QR', () => {
      assert.ok(views.biosafetyReason({ heavy_metal_test_passed: true, thermophilic_criteria_met: true, thermophilic_days_count: 13 }));
      assert.ok(views.biosafetyReason({ heavy_metal_test_passed: false, thermophilic_criteria_met: true, thermophilic_days_count: 20 }));
      assert.strictEqual(views.biosafetyReason({ heavy_metal_test_passed: true, thermophilic_criteria_met: true, thermophilic_days_count: 14 }), null);
    }],
    ['computeView: khoang 96% -> đỏ + ngắt; số liệu cũ > 4.5 s -> vàng', () => {
      const v = views.computeView(makeState({ power: { bin_load_mass_kg: 96 } }));
      assert.strictEqual(v['bin.tone'], 'crit');
      assert.match(v['bin.status'], /ngắt băng tải/);
      const stale = makeState();
      stale.link.lastAt = performance.now() - 5000;
      const sv = views.computeView(stale);
      assert.strictEqual(sv['link.tone'], 'warn');
      assert.match(sv['link.text'], /chờ dữ liệu/);
    }],
    ['nhãn cơ cấu: lệnh không gửi tới tàu ghi "(mô phỏng)" — dao cắt/ép nay có lệnh server, cửa vẫn cục bộ', () => {
      const live = views.computeView(makeState());
      assert.match(live['act.door.state'], /\(mô phỏng\)/);
      assert.doesNotMatch(live['act.cutter.state'], /mô phỏng/);
      assert.doesNotMatch(live['act.motor.state'], /mô phỏng/);
      const mock = makeState(); mock.link.mode = 'mock';
      assert.match(views.computeView(mock)['act.motor.state'], /\(mô phỏng\)/);
    }],
    ['computeView: thời gian chạy còn lại = E dư / (Áp × Dòng pin); dòng <= 0.5 A thì "—"', () => {
      const v = views.computeView(makeState({ power: { battery_voltage: 25.6, battery_current: 10, battery_soc: 100 } }));
      assert.strictEqual(v['pw.runtime'], '10 giờ 00 phút');   // 2.56 kWh / 256 W
      assert.strictEqual(views.computeView(makeState({ power: { battery_current: 0.3 } }))['pw.runtime'], '—');
    }],
    ['weatherAdvice: gió >= 30 hoặc mưa >= 5 -> hạn chế ra luồng, ngược lại phù hợp', () => {
      assert.strictEqual(views.weatherAdvice({ windKmh: 30, rainMm: 0 }).tone, 'crit');
      assert.strictEqual(views.weatherAdvice({ windKmh: 10, rainMm: 5 }).tone, 'crit');
      assert.match(views.weatherAdvice({ windKmh: 29.9, rainMm: 4.9 }).text, /phù hợp/);
      assert.strictEqual(views.weatherAdvice(null).tone, 'mock');
    }],
    ['compass: làm tròn 45° (22/23, 337/338), góc âm và >= 360 chuẩn hoá, NaN/undefined -> "—"', () => {
      assert.strictEqual(views.compass(22), 'B');
      assert.strictEqual(views.compass(23), 'ĐB');
      assert.strictEqual(views.compass(337), 'TB');
      assert.strictEqual(views.compass(338), 'B');
      assert.strictEqual(views.compass(-90), views.compass(270));
      assert.strictEqual(views.compass(-90), 'T');
      assert.strictEqual(views.compass(450), 'Đ');
      assert.strictEqual(views.compass(NaN), '—');
      assert.strictEqual(views.compass(undefined), '—');
    }],
    ['pushAlert: cảnh báo MQTT thô không có message vẫn có nội dung', () => {
      hub.pushAlert({ type: 'E_STOP', pwm: 0, conveyor: 'STOP' });
      assert.strictEqual(hub.state.alerts[0].code, 'E_STOP');
      assert.strictEqual(hub.state.alerts[0].severity, 'CRITICAL');
      assert.strictEqual(hub.state.alerts[0].message, 'pwm = 0, conveyor = STOP');
    }],
    ['computeView cp.ready.pct: tỉ lệ mẻ đạt chuẩn xuất cho đồng hồ, 0 khi chưa có mẻ', () => {
      const ok = { heavy_metal_test_passed: true, thermophilic_criteria_met: true, thermophilic_days_count: 14 };
      const notYet = { heavy_metal_test_passed: true, thermophilic_criteria_met: true, thermophilic_days_count: 9 };
      assert.strictEqual(views.computeView(makeState({ batches: [ok, notYet, ok, ok] }))['cp.ready.pct'], 75);
      assert.strictEqual(views.computeView(makeState({ batches: [] }))['cp.ready.pct'], 0);
    }],
    ['SEMI_AUTO (auto_nav=true, auto_harvest=false): khoá motor tay, cho bật dao cắt/băng tải', () => {
      const s = makeState({ navigation: { nav_mode: 'SEMI_AUTO', semi_config: { auto_nav: true, auto_harvest: false, auto_rtb: true } } });
      assert.ok(hub.interlockReason('motor', s));
      assert.strictEqual(hub.interlockReason('cutter', s), null);
      assert.strictEqual(hub.interlockReason('conveyor', s), null);
    }],
    ['SEMI_AUTO (auto_nav=false, auto_harvest=true): cho lái motor tay, khoá cụm thu gom', () => {
      const s = makeState({ navigation: { nav_mode: 'SEMI_AUTO', semi_config: { auto_nav: false, auto_harvest: true, auto_rtb: true } } });
      assert.strictEqual(hub.interlockReason('motor', s), null);
      assert.ok(hub.interlockReason('conveyor', s));
      assert.ok(hub.interlockReason('cutter', s));
      assert.ok(hub.interlockReason('press', s));
    }],
    ['MANUAL: cho bật toàn bộ cơ cấu khi khoang < 95%, vẫn khoá băng tải khi >= 95%', () => {
      const okState = makeState({ navigation: { nav_mode: 'MANUAL' }, power: { bin_load_mass_kg: 50 } });
      assert.strictEqual(hub.interlockReason('motor', okState), null);
      assert.strictEqual(hub.interlockReason('conveyor', okState), null);
      assert.strictEqual(hub.interlockReason('cutter', okState), null);
      const fullState = makeState({ navigation: { nav_mode: 'MANUAL' }, power: { bin_load_mass_kg: 96 } });
      assert.ok(hub.interlockReason('conveyor', fullState));
      assert.strictEqual(hub.interlockReason('motor', fullState), null);
    }],
    ['computeView nav.semi.summary: hiển thị rõ nhãn Bán tự động từng phần', () => {
      const s = makeState({ navigation: { nav_mode: 'SEMI_AUTO', semi_config: { auto_nav: true, auto_harvest: false, auto_rtb: true } } });
      const v = views.computeView(s);
      assert.strictEqual(v['nav.mode'], 'Bán tự động');
      assert.strictEqual(v['nav.semi.summary'], 'Tự lái · Thu gom tay');
    }]
  ];

  let failed = 0;
  for (const [name, fn] of cases) {
    try { await fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
  }
  console.log(`${cases.length - failed}/${cases.length} PASS`);
  process.exit(failed ? 1 : 0);
})();
