// Tab Cảm biến: 2 dải thẻ NGANG (6 thẻ nước & khí + 6 thẻ vận hành & định vị) — gọn, trực quan, dễ quét nhanh.
import { el, bind } from '../control/ui.js';
import { card, chip, badge } from './kit.js';

const ROW_ICON = {
  'Nhiệt độ nước': ['device_thermostat', 'rose'], 'pH': ['science', 'violet'], 'O₂ hoà tan': ['bubble_chart', 'sky'],
  'Khí CO': ['airwave', 'amber'], 'Độ đục': ['water', 'cyan'], 'Chất rắn hoà tan': ['grain', 'lime'],
  'Lưu lượng dòng': ['waves', 'cyan'], 'Tốc độ': ['speed', 'teal'], 'Mưa (theo Web)': ['rainy', 'sky'],
  'Di chuyển': ['explore', 'violet'], 'Rác': ['recycling', 'lime'], 'Điện hoá · Pin · Định vị': ['add_circle', 'amber']
};

const MONO = 'font-mono font-bold text-sm tabular-nums text-slate-800 dark:text-slate-100';
const UNIT = 'text-[10px] font-normal text-slate-500 dark:text-slate-400';

const val = (p) => el('span', { class: 'inline-flex items-baseline gap-1 flex-wrap' },
  p.label ? el('span', { class: UNIT }, p.label) : null,
  el('span', { 'data-b': p.key, class: MONO }, '—'), p.unit ? el('span', { class: UNIT }, p.unit) : null);

function tile(name, parts, range, toneKey, stKey, rangeKey = '') {
  return el('div', { role: 'listitem', class: 'p-3 rounded-xl bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border hover:border-primary/40 dark:hover:border-primary-cyan/40 transition-colors flex flex-col justify-between gap-2 shadow-2xs min-w-0' },
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-w-0' },
        ROW_ICON[name] ? badge(ROW_ICON[name][0], ROW_ICON[name][1], 'w-6 h-6', 14) : null,
        el('span', { class: 'truncate', title: name }, name)),
      el('span', { class: 'shrink-0 whitespace-nowrap' }, chip(toneKey, stKey))),
    el('div', { class: 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5' }, ...parts.map(val)),
    el('div', { ...(rangeKey ? { 'data-b': rangeKey } : {}), class: 'text-[10px] text-slate-500 dark:text-slate-400 truncate', title: range }, range));
}

const strip = (label, ...tiles) => el('div', {
  role: 'list', 'aria-label': label,
  class: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
}, ...tiles);

const WATER_STRIP = () => strip('Cảm biến nước và khí',
  tile('Nhiệt độ nước', [{ key: 'w.temp', unit: '°C' }], 'Chuẩn ≤ 32 °C', 'w.temp.tone', 'w.temp.st'),
  tile('pH', [{ key: 'w.ph', unit: '' }], 'Chuẩn 6.5–8.5', 'w.ph.tone', 'w.ph.st'),
  tile('O₂ hoà tan', [{ key: 'w.do', unit: 'mg/L' }], 'Chuẩn ≥ 4 mg/L', 'w.do.tone', 'w.do.st'),
  tile('Khí CO', [{ key: 'x.co', unit: 'ppm' }], 'Chuẩn ≤ 9 ppm', 'x.co.tone', 'x.co.st'),
  tile('Độ đục', [{ key: 'w.turb', unit: 'NTU' }], 'Chuẩn ≤ 50 NTU', 'w.turb.tone', 'w.turb.st'),
  tile('Chất rắn hoà tan', [{ key: 'w.tds', unit: 'ppm' }], 'Chuẩn ≤ 500 ppm', 'w.tds.tone', 'w.tds.st'));

const OPS_STRIP = () => strip('Cảm biến vận hành',
  tile('Lưu lượng dòng', [{ key: 'x.flow', unit: 'm³/h' }], 'Ngưỡng an toàn ≤ 15 m³/h', 'x.flow.tone', 'x.flow.st'),
  tile('Tốc độ', [{ key: 'n.speed', unit: 'km/h' }], 'Chuẩn ≤ 3 km/h', 'n.speed.tone', 'n.speed.st'),
  tile('Mưa (theo Web)', [{ key: 'wx.rain', unit: 'mm/h' }], 'Chuẩn < 5 mm/h', 'wx.rain.tone', 'wx.rain.st'),
  tile('Di chuyển', [{ key: 'n.gps', unit: '' }, { key: 'n.heading', unit: '', label: 'hướng' }], 'Trong geofence luồng kênh', 'n.geofence.tone', 'n.geofence.st'),
  tile('Rác', [{ key: 'ai.plastic.count', unit: 'vật thể' }], 'Chuẩn: không phát hiện nhựa', 'ai.plastic.tone', 'ai.plastic.st', 'ai.plastic.detail'),
  tile('Điện hoá · Pin · Định vị', [{ key: 'w.ec', unit: 'µS/cm', label: 'EC' }, { key: 'pw.temp', unit: '°C', label: 'Pin' }, { key: 'n.sat', unit: '' }],
    'EC 200–800 · pin < 45 °C · RTK', 'misc.tone', 'misc.st'));

export const sections = [{
  id: 'sec-sensor-columns',
  mount(root) {
    root.append(el('div', { class: 'flex flex-col gap-3' },
      card('Cảm biến nước & khí', 'water_drop:sky', WATER_STRIP()),
      card('Cảm biến vận hành & định vị', 'sensors:teal', OPS_STRIP())));
  },
  update(root, _state, view) { bind(root, view); }
}];
