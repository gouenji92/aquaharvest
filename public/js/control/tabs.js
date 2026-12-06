// Khuôn HTML tĩnh của 7 màn (chỉ chuỗi cố định, mọi số liệu vào qua bind()) + phần động dựng bằng el().
import { state, setActuator, exportQr, refreshWeather, BIN_WARN_PCT, BIN_FULL_PCT, CONVEYOR_STALL_A } from './data-hub.js';
import { ACTUATORS, maintenanceWarnings, buildPlan, reportSeries, COSTS, biosafetyReason } from './views.js';
import { el, toast, icons } from './ui.js';

const metric = (label, key, unit, tone) => `
  <div class="metric" ${tone ? `data-tone="${tone}"` : ''}>
    <span class="metric-l">${label}</span>
    <span class="metric-v"><span data-b="${key}">—</span><small>${unit}</small></span>
  </div>`;

const row = (label, key, unit, tone) => `
  <li class="srow" ${tone ? `data-tone="${tone}"` : ''}>
    <span class="srow-l"><span class="dot" ${tone ? `data-tone="${tone}"` : 'data-state="ok"'}></span>${label}</span>
    <span class="srow-v"><span data-b="${key}">—</span> <small>${unit}</small></span>
  </li>`;

const switchCard = (a) => `
  <div class="sw-card" data-tone="act.${a.id}.tone">
    <div class="sw-head">
      <span class="led" data-tone="act.${a.id}.tone" aria-hidden="true"></span>
      <i data-lucide="${a.icon}"></i>
      <h3>${a.name}</h3>
    </div>
    <button class="switch" role="switch" aria-checked="false" data-act="${a.id}" aria-describedby="lock-${a.id}">
      <span class="sw-track"><span class="sw-knob"></span></span>
      <span class="sw-text"><span class="on">ON</span><span class="off">OFF</span></span>
      <span class="sr-only">${a.name}</span>
    </button>
    <p class="sw-state" data-b="act.${a.id}.state"></p>
    <p class="sw-lock" id="lock-${a.id}" data-b="act.${a.id}.lock"></p>
  </div>`;

const panel = (title, body, extra = '') => `<section class="panel ${extra}"><h2 class="panel-h">${title}</h2>${body}</section>`;

// ------------------------------------------------------------------ Tổng quan (lưới 6 khung)
const overview = {
  id: 'overview', label: 'Tổng quan', icon: 'layout-grid',
  html: () => `
    <div class="ov-grid">
      <button class="ov" data-go="control"><span class="ov-t"><i data-lucide="toggle-right"></i>Điều khiển</span>
        <span class="ov-leds">${ACTUATORS.map((a) => `<span class="ov-led"><span class="led" data-tone="act.${a.id}.tone"></span>${a.name}</span>`).join('')}</span>
        <span class="ov-f" data-b="act.on.count"></span></button>
      <button class="ov" data-go="maint"><span class="ov-t"><i data-lucide="wrench"></i>Bảo dưỡng</span>
        <span class="ov-kv"><span>Dòng</span><b><span data-b="pw.conv"></span> A</b></span>
        <span class="ov-kv"><span>Áp</span><b><span data-b="pw.volt"></span> V</b></span>
        <span class="ov-f" data-tone="warn.tone"><span class="dot" data-tone="warn.tone"></span><span data-b="warn.count"></span></span></button>
      <button class="ov" data-go="sensor"><span class="ov-t"><i data-lucide="activity"></i>Cảm biến</span>
        <span class="ov-kv"><span>pH</span><b data-b="w.ph"></b></span>
        <span class="ov-kv"><span>O₂</span><b><span data-b="w.do"></span> mg/L</b></span>
      </button>
      <button class="ov" data-go="prelim"><span class="ov-t"><i data-lucide="package"></i>Sơ bộ</span>
        <span class="ov-big"><span data-b="bin.pct.text"></span><small>khoang chứa</small></span>
        <span class="bar"><span class="bar-fill" data-pct="bin.pct" data-tone="bin.tone"></span></span>
      </button>
      <button class="ov" data-go="weather"><span class="ov-t"><i data-lucide="cloud-sun"></i>Thời tiết</span>
        <span class="ov-kv"><span>Bầu trời</span><b data-b="wx.sun"></b></span>
        <span class="ov-kv"><span>Mưa</span><b><span data-b="wx.rain.mm"></span> mm</b></span>
      </button>
      <button class="ov" data-go="compost"><span class="ov-t"><i data-lucide="sprout"></i>Chế phẩm hữu cơ</span>
        <span class="ov-big"><span data-b="cp.output"></span><small>tấn thành phẩm</small></span>
        <span class="ov-f" data-tone="cp.ready.tone"><span class="dot" data-tone="cp.ready.tone"></span><span data-b="cp.ready"></span></span></button>
    </div>`
};

// ------------------------------------------------------------------ Tab 1: Điều khiển
const control = {
  id: 'control', label: 'Điều khiển', icon: 'toggle-right',
  html: () => `
    <div class="split">
      <section class="panel console">
        <h2 class="panel-h">Cơ cấu chấp hành</h2>
        <div class="sw-grid">${ACTUATORS.filter((a) => a.id !== 'door').map(switchCard).join('')}</div>
        <h2 class="panel-h door-h">Cửa khoang chứa</h2>
        <div class="sw-grid door">${switchCard(ACTUATORS.find((a) => a.id === 'door'))}</div>
      </section>
      <section class="panel">
        <h2 class="panel-h">Trạng thái an toàn</h2>
        <ul class="slist">
          <li class="srow"><span class="srow-l"><span class="dot" data-tone="nav.tone"></span>Chế độ</span><span class="srow-v" data-b="nav.mode"></span></li>
          <li class="srow"><span class="srow-l"><span class="dot" data-tone="bin.tone"></span>Khoang chứa</span><span class="srow-v" data-b="bin.pct.text"></span></li>
        </ul>
        <p class="muted note">Khoá liên động: băng tải không chạy khi khoang ≥ ${BIN_FULL_PCT}% hoặc đang về trạm, mọi cơ cấu khoá sau dừng khẩn cấp.</p>
        <button class="btn" data-resume><i data-lucide="rotate-ccw"></i>Khôi phục vận hành</button>
      </section>
    </div>`,
  mount(root) {
    root.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', async () => {
      const id = btn.dataset.act;
      const res = await setActuator(id, !state.actuators[id]);
      if (!res.ok) toast(res.message, 'crit');
    }));
  },
  update(root, s) {
    root.querySelectorAll('[data-act]').forEach((btn) => {
      const on = !!s.actuators[btn.dataset.act];
      btn.setAttribute('aria-checked', String(on));
      btn.disabled = !!s.pending[btn.dataset.act];
    });
  }
};

// ------------------------------------------------------------------ Tab 2: Bảo dưỡng
const maint = {
  id: 'maint', label: 'Bảo dưỡng', icon: 'wrench',
  html: () => `
    <div class="metrics">
      <div class="metric" data-tone="pw.conv.tone">
        <span class="metric-l">Dòng</span>
        <span class="metric-v"><span data-b="pw.conv">—</span><small>A / ${CONVEYOR_STALL_A} A</small></span>
        <span class="bar"><span class="bar-fill" data-pct="pw.conv.pct" data-tone="pw.conv.tone"></span></span>
      </div>
      ${metric('Áp', 'pw.volt', 'V', 'pw.volt.tone')}
      <div class="metric" data-tone="pw.soc.tone">
        <span class="metric-l">E dư</span>
        <span class="metric-v"><span data-b="pw.edu">—</span><small>kWh · <span data-b="pw.soc"></span>% SOC</small></span>
        <span class="bar"><span class="bar-fill" data-pct="pw.soc.pct" data-tone="pw.soc.tone"></span></span>
      </div>
    </div>
    <div class="view">
      ${panel('Cảnh báo', `<p class="panel-sub" data-tone="warn.tone"><span class="dot" data-tone="warn.tone"></span><span data-b="warn.count"></span></p><ul class="alerts" data-alerts></ul>`)}
      ${panel('Bảo trì → kế hoạch', `
        <p class="muted">Tạo việc bảo trì từ cảnh báo đang có, hạn xử lý theo mức độ (khẩn: hôm nay, cao: 2 ngày, định kỳ: 7 ngày).</p>
        <div class="row-actions"><button class="btn primary" data-plan><i data-lucide="calendar-plus"></i>Lập kế hoạch bảo trì</button><span class="muted" data-b="plan.count"></span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Việc</th><th>Hạn</th><th></th></tr></thead><tbody data-plan-rows></tbody></table></div>`)}
    </div>`,
  mount(root) {
    root.querySelector('[data-plan]').addEventListener('click', () => {
      const added = buildPlan(state);
      state.plan.push(...added);
      toast(added.length ? `Đã thêm ${added.length} việc bảo trì` : 'Các cảnh báo hiện tại đều đã có việc trong kế hoạch', 'ok');
      this.update(root, state);
    });
  },
  update(root, s) {
    const list = root.querySelector('[data-alerts]');
    const items = [
      ...maintenanceWarnings(s).map((w) => ({ tone: w.tone, text: w.text, at: 'Hiện tại' })),
      ...s.alerts.slice(0, 8).map((a) => ({ tone: a.severity === 'CRITICAL' ? 'crit' : 'warn', text: `${a.code}: ${a.message}`, at: a.at.toLocaleTimeString('vi-VN') }))
    ];
    list.replaceChildren(...(items.length ? items.map((i) => el('li', { 'data-state': i.tone }, el('span', { class: 'dot', 'data-state': i.tone }), el('span', { class: 'al-t' }, i.text), el('time', {}, i.at)))
      : [el('li', { class: 'empty' }, 'Thông số trong ngưỡng. Cảnh báo từ tàu sẽ hiện ở đây.')]));
    const body = root.querySelector('[data-plan-rows]');
    body.replaceChildren(...(s.plan.length ? s.plan.map((t) => el('tr', { 'data-done': t.done ? 'yes' : 'no' },
      el('td', {}, el('span', { class: 'dot', 'data-state': t.tone }), ` ${t.task}`),
      el('td', { class: 'num' }, t.due.toLocaleDateString('vi-VN')),
      el('td', {}, el('button', { class: 'btn ghost', 'aria-pressed': String(t.done), onclick: () => { t.done = !t.done; this.update(root, state); } }, t.done ? 'Đã xong' : 'Đánh dấu xong'))))
      : [el('tr', {}, el('td', { colspan: '3', class: 'empty' }, 'Chưa có việc. Bấm “Lập kế hoạch bảo trì” để tạo từ cảnh báo.'))]));
  }
};

// ------------------------------------------------------------------ Tab 3: Cảm biến
const sensor = {
  id: 'sensor', label: 'Cảm biến', icon: 'activity',
  html: () => `
    <div class="cols">
      ${panel('Chất lượng nước & môi trường', `<ul class="slist">
        ${row('t° nước', 'w.temp', '°C', 'w.temp.tone')}
        ${row('pH', 'w.ph', '', 'w.ph.tone')}
        ${row('O₂ hoà tan', 'w.do', 'mg/L', 'w.do.tone')}
        ${row('CO (mô phỏng)', 'x.co', 'ppm', 'x.co.tone')}
        ${row('Độ đục', 'w.turb', 'NTU', 'w.turb.tone')}
        ${row('Chất rắn hoà tan', 'w.tds', 'ppm', 'w.tds.tone')}
      </ul>`)}
      ${panel('Vận hành & nhận diện', `<ul class="slist">
        ${row('Lưu lượng (mô phỏng)', 'x.flow', 'm³/h')}
        ${row('Tốc độ', 'n.speed', 'km/h')}
        ${row('Mưa', 'wx.rain', 'mm/h')}
        <li class="srow tall"><span class="srow-l"><span class="dot" data-tone="n.geofence.tone"></span><span class="sr-only" data-b="n.geofence"></span>Di chuyển</span>
          <span class="srow-v stack"><span class="gps" data-b="n.gps"></span></span></li>
        <li class="srow tall"><span class="srow-l"><span class="dot" data-tone="ai.plastic.tone"></span>Rác</span>
          <span class="srow-v stack"><span data-b="ai.plastic"></span></span></li>
        <li class="srow tall"><span class="srow-l"><span class="dot" data-state="ok"></span>#</span>
          <span class="srow-v stack"><span>—</span><small>Dành cho cảm biến phụ</small></span></li>
      </ul>`)}
    </div>`
};

// ------------------------------------------------------------------ Tab 4: Sơ bộ
const prelim = {
  id: 'prelim', label: 'Sơ bộ', icon: 'package',
  html: () => `
    <div class="split wide">
      <section class="panel">
        <h2 class="panel-h">Thông số chuyến thu gom</h2>
        <div class="metrics in">
          ${metric('Mật độ', 'bin.density', 'kg/m³')}
          ${metric('Thời gian', 'trip.elapsed', '')}
        </div>
        <h3 class="sub-h">Quỹ đạo</h3>
        <svg class="track" data-track viewBox="0 0 600 240" role="img" aria-label="Quỹ đạo tàu trên kênh Nhiêu Lộc – Thị Nghè"></svg>
      </section>
      <section class="panel">
        <h2 class="panel-h">Khoang chứa</h2>
        <div class="metric" data-tone="bin.tone"><span class="metric-l">SL (đang chứa)</span>
          <span class="metric-v"><span data-b="bin.kg">—</span><small>/ <span data-b="bin.cap"></span> kg</small></span></div>
        <div class="metric"><span class="metric-l">Nguyên liệu</span>
          <span class="metric-v text" data-b="bin.material"></span></div>
        <div class="metric" data-tone="bin.tone"><span class="metric-l">Đầy</span>
          <span class="metric-v"><span data-b="bin.pct.text"></span></span>
          <span class="bar marks"><span class="bar-fill" data-pct="bin.pct" data-tone="bin.tone"></span><i style="left:${BIN_WARN_PCT}%"></i><i style="left:${BIN_FULL_PCT}%"></i></span>
          <span class="bar-scale"><span>0</span><span style="left:${BIN_WARN_PCT}%">${BIN_WARN_PCT}%</span><span style="left:${BIN_FULL_PCT}%">${BIN_FULL_PCT}%</span></span>
          <p class="sw-state"><span class="dot" data-tone="bin.tone"></span> <span data-b="bin.status"></span></p></div>
      </section>
    </div>`,
  update(root, s) { drawTrack(root.querySelector('[data-track]'), s); }
};

function drawTrack(svg, s) {
  const pts = [...s.waypoints, ...s.track];
  if (!pts.length) return;
  const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
  const pad = 0.0006;
  const [minLa, maxLa, minLn, maxLn] = [Math.min(...lats) - pad, Math.max(...lats) + pad, Math.min(...lngs) - pad, Math.max(...lngs) + pad];
  const sx = (lng) => ((lng - minLn) / (maxLn - minLn)) * 580 + 10;
  const sy = (lat) => 230 - ((lat - minLa) / (maxLa - minLa)) * 220;
  const line = (arr) => arr.map((p) => `${sx(p.lng).toFixed(1)},${sy(p.lat).toFixed(1)}`).join(' ');
  const ns = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
  const kids = [];
  if (s.waypoints.length) {
    kids.push(mk('polyline', { points: line(s.waypoints), class: 'tk-corridor' }));
    for (const [i, w] of s.waypoints.entries()) {
      kids.push(mk('circle', { cx: sx(w.lng), cy: sy(w.lat), r: 4, class: 'tk-wp' }));
      if (i === 0 || i === s.waypoints.length - 1) {
        const t = mk('text', { x: sx(w.lng), y: sy(w.lat) - 10, class: 'tk-label', 'text-anchor': i === 0 ? 'start' : 'end' });
        t.textContent = w.name;
        kids.push(t);
      }
    }
  }
  if (s.track.length > 1) kids.push(mk('polyline', { points: line(s.track), class: 'tk-path' }));
  const n = s.navigation;
  const g = mk('g', { transform: `translate(${sx(n.longitude).toFixed(1)} ${sy(n.latitude).toFixed(1)}) rotate(${n.heading_deg})`, class: 'tk-boat' });
  g.append(mk('circle', { r: 9, class: 'tk-halo' }), mk('path', { d: 'M0,-8 L5,6 L0,3 L-5,6 Z' }));
  kids.push(g);
  svg.replaceChildren(...kids);
}

// ------------------------------------------------------------------ Tab 5: Thời tiết
const weather = {
  id: 'weather', label: 'Thời tiết', icon: 'cloud-sun',
  html: () => `
    <p class="banner" data-tone="wx.updated.tone"><i data-lucide="globe"></i><span data-b="wx.updated"></span>
      <button class="btn ghost" data-wx-refresh><i data-lucide="refresh-cw"></i>Cập nhật ngay</button></p>
    <p class="error" data-b="wx.error" role="status"></p>
    <div class="metrics">
      <div class="metric"><span class="metric-l"><i data-lucide="sun"></i>Bầu trời</span><span class="metric-v text" data-b="wx.sun"></span></div>
      <div class="metric"><span class="metric-l"><i data-lucide="cloud-rain"></i>Mưa</span><span class="metric-v"><span data-b="wx.rain.mm"></span><small>mm/h</small></span></div>
      <div class="metric"><span class="metric-l"><i data-lucide="wind"></i>Gió</span><span class="metric-v"><span data-b="wx.wind"></span><small>km/h</small></span></div>
      <div class="metric"><span class="metric-l"><i data-lucide="droplets"></i>Độ ẩm</span><span class="metric-v"><span data-b="wx.hum"></span><small>%</small></span></div>
    </div>`,
  mount(root) {
    root.querySelector('[data-wx-refresh]').addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      await refreshWeather();
      e.currentTarget.disabled = false;
    });
  }
};

// ------------------------------------------------------------------ Tab 6: Chế phẩm hữu cơ
const compost = {
  id: 'compost', label: 'Chế phẩm hữu cơ', icon: 'sprout',
  period: 'week',
  html: () => `
    <div class="metrics">
      ${metric('SL', 'cp.output', 'tấn chế phẩm')}
      <div class="metric" data-tone="cp.ready.tone"><span class="metric-l">Khoá sinh học</span><span class="metric-v text" data-b="cp.ready"></span></div>
    </div>
    <div class="split">
      <section class="panel">
        <div class="panel-row"><h2 class="panel-h">Báo cáo hệ thống</h2>
          <div class="seg" role="group" aria-label="Kỳ báo cáo"><button data-period="week" aria-pressed="true">Tuần</button><button data-period="month" aria-pressed="false">Tháng</button></div></div>
        <p class="muted">Sản lượng chế phẩm (kg). Nguồn: đồng bộ theo Web — <span class="chip" data-state="mock">Mô phỏng</span> chưa có API báo cáo.</p>
        <div class="chart" data-chart></div>
        <details class="tbl-details"><summary>Xem dạng bảng</summary><table class="tbl"><tbody data-chart-table></tbody></table></details>
      </section>
      <section class="panel">
        <h2 class="panel-h">Chi phí / phí xử lý <span class="chip" data-state="mock">Mô phỏng</span></h2>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Khoản</th><th class="num">Thành tiền</th></tr></thead><tbody data-costs></tbody>
          <tfoot><tr><td>Tổng</td><td class="num"><span data-b="cost.total"></span> đ</td></tr></tfoot></table></div>
      </section>
    </div>
    <section class="panel">
      <h2 class="panel-h">Đầu ra</h2>
      <p class="muted">Đóng bao và xuất tem QR chỉ mở khi mẻ đủ 14 ngày ưa nhiệt 55–65 °C và đạt kim loại nặng QCVN 01-189:2019 (Pb ≤ 200, Cd ≤ 5, As ≤ 10, Hg ≤ 2 mg/kg).</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mẻ</th><th>Trạng thái</th><th></th></tr></thead><tbody data-batches></tbody></table></div>
    </section>`,
  mount(root) {
    root.querySelectorAll('[data-period]').forEach((b) => b.addEventListener('click', () => {
      this.period = b.dataset.period;
      root.querySelectorAll('[data-period]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      this.drawChart(root);
    }));
    root.querySelector('[data-costs]').replaceChildren(...COSTS.map((c) => el('tr', {},
      el('td', {}, c.item), el('td', { class: 'num' }, (c.qty * c.price).toLocaleString('vi-VN')))));
    this.drawChart(root);
  },
  drawChart(root) {
    const data = reportSeries(this.period);
    const W = 560, H = 200, B = 28, T = 12, max = Math.ceil(Math.max(...data.map((d) => d.kg)) / 500) * 500;
    const bw = (W - 40) / data.length;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Sản lượng chế phẩm theo ${this.period === 'week' ? 'ngày trong tuần' : 'tháng'}`);
    const mk = (tag, attrs, text) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (text) n.textContent = text; return n; };
    for (const f of [0, 0.5, 1]) {
      const y = H - B - f * (H - B - T);
      svg.append(mk('line', { x1: 40, x2: W, y1: y, y2: y, class: 'ch-grid' }), mk('text', { x: 34, y: y + 4, class: 'ch-axis', 'text-anchor': 'end' }, (max * f).toLocaleString('vi-VN')));
    }
    const tip = root.querySelector('.ch-tip') || root.querySelector('[data-chart]').appendChild(el('div', { class: 'ch-tip', hidden: true }));
    data.forEach((d, i) => {
      const h = (d.kg / max) * (H - B - T), x = 40 + i * bw + 2, w = bw - 4, y = H - B - h, r = Math.min(4, h);
      const bar = mk('path', { d: `M${x},${H - B} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${H - B} Z`, class: 'ch-bar', tabindex: 0, 'aria-label': `${d.label}: ${d.kg} kg` });
      const show = () => { tip.hidden = false; tip.textContent = `${d.label}: ${d.kg.toLocaleString('vi-VN')} kg`; tip.style.left = `${((x + w / 2) / W) * 100}%`; tip.style.top = `${(y / H) * 100}%`; };
      bar.addEventListener('mouseenter', show); bar.addEventListener('focus', show);
      bar.addEventListener('mouseleave', () => { tip.hidden = true; }); bar.addEventListener('blur', () => { tip.hidden = true; });
      svg.append(mk('rect', { x: 40 + i * bw, y: T, width: bw, height: H - B - T, class: 'ch-hit' }), bar, mk('text', { x: x + w / 2, y: H - 10, class: 'ch-axis', 'text-anchor': 'middle' }, d.label));
    });
    const peak = data.reduce((a, b) => (b.kg > a.kg ? b : a));
    const pi = data.indexOf(peak);
    svg.append(mk('text', { x: 40 + pi * bw + bw / 2, y: H - B - (peak.kg / max) * (H - B - T) - 6, class: 'ch-val', 'text-anchor': 'middle' }, `${peak.kg.toLocaleString('vi-VN')} kg`));
    const host = root.querySelector('[data-chart]');
    host.querySelector('svg')?.remove();
    host.prepend(svg);
    root.querySelector('[data-chart-table]').replaceChildren(...data.map((d) => el('tr', {}, el('td', {}, d.label), el('td', { class: 'num' }, `${d.kg.toLocaleString('vi-VN')} kg`))));
  },
  update(root, s) {
    const body = root.querySelector('[data-batches]');
    if (body.dataset.count === String(s.batches.length)) return;
    body.dataset.count = String(s.batches.length);
    body.replaceChildren(...(s.batches.length ? s.batches.map((b) => {
      const reason = biosafetyReason(b);
      const link = el('span', { class: 'muted' });
      const btn = el('button', { class: 'btn primary', disabled: !!reason, 'aria-describedby': `bio-${b.batch_code}`, onclick: async () => {
        btn.disabled = true;
        const res = await exportQr(b.batch_code);
        btn.disabled = false;
        if (!res.ok) { toast(res.message || (res.data && res.data.message) || 'Không xuất được tem QR', 'crit'); return; }
        const url = new URL(res.data.verification_url, location.origin);
        link.replaceChildren(el('a', { href: `/verify/${encodeURIComponent(b.batch_code)}`, target: '_blank', rel: 'noopener' }, `Trang xác thực ${b.batch_code}`));
        toast(`Đã xuất tem QR: ${url.pathname}`, 'ok');
      } }, el('i', { 'data-lucide': 'qr-code' }), 'Xuất tem QR');
      return el('tr', {},
        el('td', {}, b.batch_code),
        el('td', { id: `bio-${b.batch_code}` }, el('span', { class: 'chip', 'data-state': reason ? 'crit' : 'ok' }, reason || 'Đạt chuẩn xuất')),
        el('td', {}, btn, ' ', link));
    }) : [el('tr', {}, el('td', { colspan: '3', class: 'empty' }, 'Chưa có mẻ ủ. Mẻ mới sẽ hiện khi trạm ủ đồng bộ.'))]));
    icons();
  }
};

export const TABS = [overview, control, maint, sensor, prelim, weather, compost];
