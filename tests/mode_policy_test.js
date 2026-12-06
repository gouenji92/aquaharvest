// Chính sách 3 chế độ vận hành (public/js/control/policy.js): node tests/mode_policy_test.js
// Pin yếu phải theo chế độ như khoang đầy; tự động thu gom chỉ chạy ở AUTO / SEMI_AUTO auto_harvest.
const assert = require('assert');
const path = require('path');

const POLICY = path.join(__dirname, '..', 'public', 'js', 'control', 'policy.js');

const nav = (mode, semi = {}, over = {}) => ({ nav_mode: mode, is_inside_geofence: true, semi_config: { auto_nav: true, auto_harvest: false, auto_rtb: true, ...semi }, ...over });
const power = (over = {}) => ({ battery_soc: 80, bin_load_mass_kg: 40, conveyor_power_state: true, ...over });

(async () => {
  const p = await import(require('url').pathToFileURL(POLICY).href);
  const cases = [
    ['server CommonJS require() được module chính sách (Node ≥ 22)', () => {
      const viaRequire = require(POLICY);
      assert.strictEqual(typeof viaRequire.planHarvest, 'function');
    }],
    ['shouldAutoRtb: AUTO luôn về trạm; SEMI_AUTO theo auto_rtb; MANUAL không', () => {
      assert.strictEqual(p.shouldAutoRtb(nav('AUTO')), true);
      assert.strictEqual(p.shouldAutoRtb(nav('SEMI_AUTO', { auto_rtb: true })), true);
      assert.strictEqual(p.shouldAutoRtb(nav('SEMI_AUTO', { auto_rtb: false })), false);
      assert.strictEqual(p.shouldAutoRtb(nav('MANUAL')), false);
    }],
    ['batteryLowAction: SOC ≤ 20% ở MANUAL chỉ dừng thu gom, KHÔNG giành quyền lái', () => {
      assert.deepStrictEqual(p.batteryLowAction(nav('MANUAL'), power({ battery_soc: 19 })), { stopHarvest: true, returnToBase: false });
    }],
    ['batteryLowAction: SEMI_AUTO auto_rtb=false giữ quyền lái; auto_rtb=true và AUTO thì về trạm', () => {
      assert.strictEqual(p.batteryLowAction(nav('SEMI_AUTO', { auto_rtb: false }), power({ battery_soc: 20 })).returnToBase, false);
      assert.strictEqual(p.batteryLowAction(nav('SEMI_AUTO', { auto_rtb: true }), power({ battery_soc: 20 })).returnToBase, true);
      assert.strictEqual(p.batteryLowAction(nav('AUTO'), power({ battery_soc: 15 })).returnToBase, true);
    }],
    ['batteryLowAction: SOC > 20% hoặc đang về trạm / dừng khẩn -> null', () => {
      assert.strictEqual(p.batteryLowAction(nav('AUTO'), power({ battery_soc: 20.1 })), null);
      assert.strictEqual(p.batteryLowAction(nav('RETURN_TO_BASE'), power({ battery_soc: 10 })), null);
      assert.strictEqual(p.batteryLowAction(nav('EMERGENCY_HALT'), power({ battery_soc: 10 })), null);
    }],
    ['harvestAutomated: AUTO và SEMI_AUTO auto_harvest=true; MANUAL, SEMI auto_harvest=false, RTB thì không', () => {
      assert.strictEqual(p.harvestAutomated(nav('AUTO')), true);
      assert.strictEqual(p.harvestAutomated(nav('SEMI_AUTO', { auto_harvest: true })), true);
      assert.strictEqual(p.harvestAutomated(nav('SEMI_AUTO', { auto_harvest: false })), false);
      assert.strictEqual(p.harvestAutomated(nav('MANUAL')), false);
      assert.strictEqual(p.harvestAutomated(nav('RETURN_TO_BASE')), false);
    }],
    ['planHarvest: không tự động -> null (giữ nguyên lệnh tay)', () => {
      assert.strictEqual(p.planHarvest({ navigation: nav('MANUAL'), power: power() }), null);
    }],
    ['planHarvest: AUTO bình thường -> dao cắt + băng tải chạy, ép chỉ chạy khi khoang ≥ 30%', () => {
      assert.deepStrictEqual(p.planHarvest({ navigation: nav('AUTO'), power: power({ bin_load_mass_kg: 20 }) }), { conveyor: true, cutter: true, press: false });
      assert.deepStrictEqual(p.planHarvest({ navigation: nav('AUTO'), power: power({ bin_load_mass_kg: 30 }) }), { conveyor: true, cutter: true, press: true });
    }],
    ['planHarvest: khoang ≥ 95%, pin ≤ 20%, ngoài geofence -> tắt cả cụm', () => {
      const off = { conveyor: false, cutter: false, press: false };
      assert.deepStrictEqual(p.planHarvest({ navigation: nav('AUTO'), power: power({ bin_load_mass_kg: 95 }) }), off);
      assert.deepStrictEqual(p.planHarvest({ navigation: nav('AUTO'), power: power({ battery_soc: 20 }) }), off);
      assert.deepStrictEqual(p.planHarvest({ navigation: nav('AUTO', {}, { is_inside_geofence: false }), power: power() }), off);
    }],
    ['planHarvest: sau kẹt băng tải (> 12 A) không tự bật lại cụm thu gom (chống dao động)', () => {
      assert.deepStrictEqual(p.planHarvest({ navigation: nav('SEMI_AUTO', { auto_harvest: true }), power: power(), stallLatched: true }), { conveyor: false, cutter: false, press: false });
    }]
  ];

  let failed = 0;
  for (const [name, fn] of cases) {
    try { await fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
  }
  console.log(`${cases.length - failed}/${cases.length} PASS`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log(`FAIL (không nạp được module): ${e.code || e.message}`); process.exit(1); });
