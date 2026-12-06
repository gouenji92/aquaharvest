// Tab Bảo dưỡng: 4 ô tóm tắt (dòng, áp, E dư, cảnh báo) + kế hoạch bảo trì.
import { el, bind, fmtTime } from '../control/ui.js';
import { state as hubState, notify } from '../control/data-hub.js';
import { maintenanceWarnings, buildPlan } from '../control/views.js';
import { card, chip, staticChip, metricTile, bar, button } from './kit.js';
import { gauge, battery } from './art.js';

const visual = (...kids) => el('div', { class: 'flex items-center justify-center py-1' }, ...kids);

const MAX_LINES = 4;
const SEVERITY_TONE = { CRITICAL: 'crit', WARNING: 'warn' };
const fmtDate = (d) => d.toLocaleDateString('vi-VN');
const row = (label, key, unit) => el('div', { class: 'flex items-baseline justify-between text-[11px]' },
  el('span', { class: 'text-slate-500 dark:text-slate-400' }, label),
  el('span', { class: 'font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100' }, el('span', { 'data-b': key }, '—'), unit ? ` ${unit}` : ''));

const tiles = () => [
  card('Dòng', 'electric_bolt:amber', visual(gauge('pw.conv.pct', 'pw.conv.tone', 'pw.conv', 'A băng tải')),
    row('Pin', 'pw.cur', 'A'), row('Băng tải', 'pw.conv', 'A / ngưỡng kẹt 12 A'), bar('pw.conv.pct', 'pw.conv.tone', [{ pct: 83.3, label: '10 A' }])),
  card('Áp', 'battery_charging_full:sky', metricTile('Điện áp pin', 'pw.volt', 'V', 'pw.volt.tone', 'Khoảng chuẩn 24.2–26.6 V', 'bolt:sky'),
    metricTile('Solar MPPT', 'pw.solar', 'W', '', 'Tấm pin 400 W', 'solar_power:amber')),
  card('E dư', 'battery_5_bar:lime', visual(battery('pw.soc.pct', 'pw.soc.tone')),
    row('Năng lượng còn', 'pw.edu', 'kWh'), row('SOC', 'pw.soc', '%'), bar('pw.soc.pct', 'pw.soc.tone', [{ pct: 25, label: 'Về trạm 25%' }]),
    row('Chạy còn lại (ước tính)', 'pw.runtime', '')),
  card('Cảnh báo', 'warning:rose', chip('warn.tone', 'warn.count'), el('ul', { 'data-list': 'warn', class: 'flex flex-col gap-1 text-[11px]' }))
];

const dot = (tone) => el('span', { 'data-state': tone, class: 'mt-1 inline-block w-2 h-2 shrink-0 rounded-full bg-slate-400 data-[state=ok]:bg-emerald-500 data-[state=warn]:bg-amber-500 data-[state=crit]:bg-red-500' });

function renderWarnings(ul, state) {
  const items = [
    ...maintenanceWarnings(state).map((w) => ({ tone: w.tone, text: w.text, at: null })),
    ...state.alerts.map((a) => ({ tone: SEVERITY_TONE[a.severity] || 'ok', text: `${a.code}: ${a.message}`, at: a.at }))
  ].slice(0, MAX_LINES);
  const sig = JSON.stringify(items.map((i) => [i.tone, i.text]));
  if (ul.dataset.sig === sig) return;
  ul.dataset.sig = sig;
  ul.replaceChildren(...(items.length
    ? items.map((i) => el('li', { class: 'flex items-start gap-1.5 text-slate-700 dark:text-slate-200' }, dot(i.tone),
      el('span', {}, i.text, i.at ? el('span', { class: 'ml-1 font-mono text-[10px] text-slate-400' }, fmtTime(i.at)) : null)))
    : [el('li', { class: 'text-slate-500 dark:text-slate-400' }, 'Không có cảnh báo')]));
}

function renderPlan(tbody, state) {
  const sig = JSON.stringify(state.plan.map((t) => [t.key, t.done, +t.due]));
  if (tbody.dataset.sig === sig) return;
  tbody.dataset.sig = sig;
  const td = (cls, ...c) => el('td', { class: `py-1.5 pr-2 ${cls}` }, ...c);
  tbody.replaceChildren(...(state.plan.length
    ? state.plan.map((t) => el('tr', { class: `border-t border-outline-variant dark:border-dark-border ${t.done ? 'opacity-50' : ''}` },
      td(`font-medium ${t.done ? 'line-through' : ''}`, t.task), td('text-slate-500 dark:text-slate-400', t.reason),
      td('', staticChip(t.priority, t.tone)), td('font-mono tabular-nums', fmtDate(t.due)),
      td('', t.done ? 'Đã xong' : button('Đánh dấu xong', () => { t.done = true; notify(); }))))
    : [el('tr', {}, el('td', { colspan: 5, class: 'py-3 text-center text-slate-500 dark:text-slate-400' }, 'Chưa có việc. Bấm "Lập kế hoạch từ cảnh báo".'))]));
}

export const sections = [{
  id: 'sec-maint-summary',
  mount(root) { root.append(el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3' }, ...tiles())); },
  update(root, state, view) { bind(root, view); renderWarnings(root.querySelector('[data-list=warn]'), state); }
}, {
  id: 'sec-maint-plan',
  mount(root) {
    const th = (t) => el('th', { class: 'py-1.5 pr-2 font-semibold' }, t);
    root.append(card('Bảo trì → kế hoạch', 'event_note:amber',
      el('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
        el('span', { 'data-b': 'plan.count', class: 'text-xs text-slate-600 dark:text-slate-300' }),
        button('Lập kế hoạch từ cảnh báo', () => { hubState.plan.push(...buildPlan(hubState)); notify(); })),
      el('div', { class: 'overflow-x-auto' }, el('table', { class: 'w-full text-[11px] text-left text-slate-800 dark:text-slate-100' },
        el('thead', { class: 'text-[10px] uppercase text-slate-500 dark:text-slate-400' }, el('tr', {}, th('Việc'), th('Lý do'), th('Ưu tiên'), th('Hạn'), th('Thao tác'))),
        el('tbody', { 'data-list': 'plan' })))));
  },
  update(root, state, view) { bind(root, view); renderPlan(root.querySelector('[data-list=plan]'), state); }
}];
