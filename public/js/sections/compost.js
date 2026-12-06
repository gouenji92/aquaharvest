// Tab Chế phẩm hữu cơ: 4 ô tóm tắt, báo cáo + chi phí (mô phỏng), bảng đầu ra với khoá sinh học xuất QR.
import { el, bind } from '../control/ui.js';
import { exportQr } from '../control/data-hub.js';
import { reportSeries, COSTS, biosafetyReason } from '../control/views.js';
import { card, chip, staticChip, metricTile, button, icon } from './kit.js';
import { gauge } from './art.js';

const NS = 'http://www.w3.org/2000/svg';
const BAR_COLOR = '#9478EC';   // đã kiểm tương phản
const nf = (n) => n.toLocaleString('vi-VN');
const mk = (tag, attrs, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text) n.textContent = text;
  return n;
};
const th = (t, cls = '') => el('th', { class: `py-1.5 pr-2 font-semibold ${cls}` }, t);
const td = (cls, ...c) => el('td', { class: `py-1.5 pr-2 ${cls}` }, ...c);
const TABLE = 'w-full text-[11px] text-left text-slate-800 dark:text-slate-100';
const HEAD = 'text-[10px] uppercase text-slate-500 dark:text-slate-400';
const ROW = 'border-t border-outline-variant dark:border-dark-border';
const MOCK = () => {
  const c = staticChip('Mô phỏng', 'mock');
  c.classList.add('w-fit', 'self-start');
  return c;
};

// ---------------------------------------------------------------- biểu đồ cột
function drawChart(host, period) {
  const data = reportSeries(period);
  const W = 560, H = 210, B = 28, T = 18, L = 44;
  const max = Math.ceil(Math.max(...data.map((d) => d.kg)) / 500) * 500;
  const bw = (W - L) / data.length;
  const svg = mk('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', class: 'w-full h-auto', 'aria-label': `Sản lượng chế phẩm theo ${period === 'week' ? 'ngày trong tuần' : 'tháng'}` });
  for (const f of [0, 0.5, 1]) {
    const y = H - B - f * (H - B - T);
    svg.append(mk('line', { x1: L, x2: W, y1: y, y2: y, 'stroke-width': 1, class: 'stroke-slate-200 dark:stroke-slate-700' }),
      mk('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 10, class: 'fill-slate-500 dark:fill-slate-400' }, nf(max * f)));
  }
  const tip = host.querySelector('[data-tip]');
  const peak = data.reduce((a, b) => (b.kg > a.kg ? b : a));
  data.forEach((d, i) => {
    const h = (d.kg / max) * (H - B - T), x = L + i * bw + 3, w = bw - 6, y = H - B - h;
    const bar = mk('rect', { x, y, width: w, height: h, rx: 3, fill: BAR_COLOR, tabindex: 0, 'aria-label': `${d.label}: ${nf(d.kg)} kg`, class: 'outline-none focus:stroke-slate-800 dark:focus:stroke-white', 'stroke-width': 2 });
    const show = () => { tip.hidden = false; tip.textContent = `${d.label}: ${nf(d.kg)} kg`; tip.style.left = `${((x + w / 2) / W) * 100}%`; tip.style.top = `${(y / H) * 100}%`; };
    const hide = () => { tip.hidden = true; };
    bar.addEventListener('mouseenter', show); bar.addEventListener('focus', show);
    bar.addEventListener('mouseleave', hide); bar.addEventListener('blur', hide);
    svg.append(bar,
      mk('text', { x: x + w / 2, y: H - 10, 'text-anchor': 'middle', 'font-size': 10, class: 'fill-slate-600 dark:fill-slate-300' }, d.label),
      mk('text', { x: x + w / 2, y: y - 5, 'text-anchor': 'middle', 'font-size': d === peak ? 10 : 9, 'font-weight': d === peak ? 700 : 600, class: d === peak ? 'fill-slate-800 dark:fill-slate-100' : 'fill-slate-600 dark:fill-slate-300' }, d === peak ? `${nf(d.kg)} kg` : nf(d.kg)));
  });
  host.querySelector('svg')?.remove();
  host.prepend(svg);
  host.parentElement.querySelector('[data-chart-table]').replaceChildren(...data.map((d) =>
    el('tr', { class: ROW }, td('', d.label), td('font-mono tabular-nums text-right', `${nf(d.kg)} kg`))));
}

function reportCard() {
  const seg = [['week', 'Tuần'], ['month', 'Tháng']].map(([p, label]) => el('button', {
    type: 'button', 'data-period': p, 'aria-pressed': String(p === 'week'),
    class: 'px-2.5 py-1 text-[11px] font-semibold border border-outline-variant dark:border-dark-border text-slate-600 dark:text-slate-300 aria-pressed:bg-primary aria-pressed:text-white aria-pressed:border-primary dark:aria-pressed:bg-primary-cyan dark:aria-pressed:text-slate-900 first:rounded-l-lg last:rounded-r-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
  }, label));
  const host = el('div', { class: 'relative' }, el('div', { 'data-tip': '', hidden: true, class: 'absolute -translate-x-1/2 -translate-y-full px-2 py-1 rounded bg-slate-800 text-white text-[10px] pointer-events-none whitespace-nowrap z-10' }));
  const wrap = card('Báo cáo hệ thống', 'bar_chart:violet',
    el('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
      el('span', { class: 'text-[11px] text-slate-600 dark:text-slate-300' }, 'Sản lượng chế phẩm (kg)'),
      el('div', { role: 'group', 'aria-label': 'Kỳ báo cáo', class: 'inline-flex' }, ...seg)),
    host,
    el('details', { class: 'text-[11px]' }, el('summary', { class: 'cursor-pointer font-semibold text-primary dark:text-primary-cyan' }, 'Xem dạng bảng'),
      el('table', { class: `${TABLE} mt-1` }, el('tbody', { 'data-chart-table': '' }))),
    el('p', { class: 'text-[10px] text-slate-500 dark:text-slate-400' }, 'Nguồn: đồng bộ theo Web — mô phỏng, chưa có API báo cáo'));
  const render = (p) => { seg.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.period === p))); drawChart(host, p); };
  seg.forEach((b) => b.addEventListener('click', () => render(b.dataset.period)));
  render('week');
  return wrap;
}

function costCard() {
  return card('Chi phí / phí xử lý', 'payments:amber',
    MOCK(),
    el('div', { class: 'overflow-x-auto' }, el('table', { class: TABLE },
      el('thead', { class: HEAD }, el('tr', {}, th('Khoản'), th('SL', 'text-right'), th('Đơn giá', 'text-right'), th('Thành tiền', 'text-right'))),
      el('tbody', {}, ...COSTS.map((c) => el('tr', { class: ROW },
        td('', c.item), td('font-mono tabular-nums text-right whitespace-nowrap', `${nf(c.qty)}${c.unit ? ` ${c.unit}` : ''}`), td('font-mono tabular-nums text-right', nf(c.price)), td('font-mono tabular-nums text-right', nf(c.qty * c.price))))),
      el('tfoot', {},
        el('tr', { class: `${ROW} font-bold` }, td('', 'Tổng'), td('', ''), td('', ''), td('font-mono tabular-nums text-right', el('span', { 'data-b': 'cost.total' }), ' đ')),
        el('tr', {}, td('text-slate-500 dark:text-slate-400', 'Chi phí / kg thành phẩm (mô phỏng)'), td('', ''), td('', ''), td('font-mono tabular-nums text-right', el('span', { 'data-b': 'cost.perkg' }), ' đ/kg'))))));
}

// ---------------------------------------------------------------- bảng đầu ra
const metals = (b) => `${b.lead_pb_ppm} · ${b.cadmium_cd_ppm} · ${b.arsenic_as_ppm} · ${b.mercury_hg_ppm}`;

function qrCell(b, reason) {
  const msg = el('span', { role: 'status', class: 'text-[10px] text-red-600 dark:text-red-400' });
  const link = el('span', {});
  const btn = button('', async () => {
    btn.disabled = true;
    msg.textContent = '';
    const res = await exportQr(b.batch_code);
    btn.disabled = !!reason;
    if (!res.ok) { msg.textContent = res.message || (res.data && res.data.message) || 'Không xuất được tem QR'; link.replaceChildren(); return; }
    link.replaceChildren(el('a', { href: `/verify/${encodeURIComponent(b.batch_code)}`, target: '_blank', rel: 'noopener', class: 'text-[11px] underline text-primary dark:text-primary-cyan' }, `/verify/${b.batch_code}`));
  }, 'disabled:opacity-50 disabled:cursor-not-allowed');
  btn.append(icon('qr_code_2', 14), 'Xuất tem QR');
  btn.disabled = !!reason;
  return el('div', { class: 'flex flex-wrap items-center gap-2' }, btn, link, msg);
}

function renderBatches(tbody, batches) {
  const sig = JSON.stringify(batches.map((b) => [b.batch_code, b.current_stage, b.thermophilic_days_count, b.heavy_metal_test_passed, b.thermophilic_criteria_met, metals(b)]));
  if (tbody.dataset.sig === sig) return;
  tbody.dataset.sig = sig;
  tbody.replaceChildren(...(batches.length ? batches.map((b) => {
    const reason = biosafetyReason(b);
    return el('tr', { class: ROW },
      td('font-mono font-semibold', b.batch_code), td('', b.current_stage),
      td('font-mono tabular-nums', `${b.thermophilic_days_count}/14 ngày`), td('font-mono tabular-nums', metals(b)),
      td('', staticChip(reason || 'Đạt chuẩn xuất', reason ? 'crit' : 'ok')), td('', qrCell(b, reason)));
  }) : [el('tr', {}, el('td', { colspan: 6, class: 'py-3 text-center text-slate-500 dark:text-slate-400' }, 'Chưa có mẻ ủ. Mẻ mới sẽ hiện khi trạm ủ đồng bộ.'))]));
}

const LINK = 'self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-outline-variant dark:border-dark-border bg-surface-container-low dark:bg-dark-card text-[11px] font-semibold text-primary dark:text-primary-cyan hover:bg-slate-100 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

function outputCard() {
  return card('Đầu ra', 'inventory:lime',
    el('p', { class: 'text-[11px] text-slate-600 dark:text-slate-300' }, 'Xuất tem QR chỉ mở khi mẻ đủ 14 ngày ưa nhiệt 55–65 °C và đạt kim loại nặng QCVN 01-189:2019 (Pb ≤ 200, Cd ≤ 5, As ≤ 10, Hg ≤ 2 mg/kg).'),
    el('div', { class: 'overflow-x-auto' }, el('table', { class: TABLE },
      el('thead', { class: HEAD }, el('tr', {}, th('Mẻ'), th('Giai đoạn'), th('Ngày ưa nhiệt'), th('Pb · Cd · As · Hg (mg/kg)'), th('Trạng thái'), th('Tem QR'))),
      el('tbody', { 'data-list': 'batches' }))),
    el('a', { href: '/api/reports/shift/export', download: '', class: LINK }, icon('download', 14), 'Xuất CSV ca vận hành'));
}

export const sections = [{
  id: 'sec-compost-summary',
  mount(root) {
    root.append(card('Tổng hợp chế phẩm hữu cơ', 'compost:lime',
      el('div', { class: 'flex flex-col md:flex-row items-center gap-4' },
        el('div', { class: 'flex flex-col items-center gap-2 shrink-0 py-1' },
          gauge('cp.ready.pct', 'cp.ready.tone', 'cp.ready.n', 'mẻ đạt chuẩn'),
          el('span', { class: 'text-[10px] text-slate-500 dark:text-slate-400 mt-0.5' }, 'Khoá sinh học QCVN 01-189')),
        el('div', { class: 'grid grid-cols-2 xl:grid-cols-4 gap-3 w-full' },
          metricTile('SL thành phẩm', 'cp.output', 'tấn', '', '', 'compost:lime'),
          metricTile('Số mẻ ủ', 'cp.batches', 'mẻ', '', '', 'inventory_2:teal'),
          metricTile('Mẻ đạt chuẩn xuất', 'cp.ready.n', 'mẻ', 'cp.ready.tone', '', 'verified:sky'),
          metricTile('Chi phí tháng (mô phỏng)', 'cost.total', 'đ', '', '', 'payments:amber')))));
  },
  update(root, _state, view) { bind(root, view); }
}, {
  id: 'sec-compost-reports',
  mount(root) { root.append(el('div', { class: 'grid grid-cols-1 xl:grid-cols-2 gap-3' }, reportCard(), costCard())); },
  update(root, _state, view) { bind(root, view); }
}, {
  id: 'sec-compost-output',
  mount(root) { root.append(outputCard()); },
  update(root, state, view) { bind(root, view); renderBatches(root.querySelector('[data-list=batches]'), state.batches); }
}];
