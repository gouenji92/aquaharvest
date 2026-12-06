// Tab Sơ bộ: khung chính (mật độ, thời gian, bản đồ thực Leaflet) + cụm khoang chứa (SL, nguyên liệu, đầy).
import { el, bind } from '../control/ui.js';
import { BIN_WARN_PCT, BIN_FULL_PCT } from '../control/data-hub.js';
import { card, chip, bar, badge } from './kit.js';
import { tank } from './art.js';
import { mountRealMap } from './real-map.js';

const big = (label, key, unit, subKey, iconSpec = '') => el('div', { class: 'flex flex-col gap-0.5' },
  el('span', { class: 'flex items-center gap-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400' },
    iconSpec ? badge(...iconSpec.split(':'), 'w-6 h-6', 14) : null, label),
  el('span', { class: 'flex items-baseline gap-1' },
    el('span', { 'data-b': key, class: 'font-mono font-bold text-xl tabular-nums text-slate-800 dark:text-slate-100' }, '—'),
    unit ? el('span', { class: 'text-[11px] text-slate-500 dark:text-slate-400' }, unit) : null),
  subKey ? el('span', { 'data-b': subKey, class: 'text-[10px] text-slate-500 dark:text-slate-400' }) : null);

const mainFrame = () => card('Quỹ đạo & chuyến vớt (Bản đồ thực)', 'route:violet',
  el('div', { class: 'grid grid-cols-2 gap-3' },
    big('Mật độ', 'bin.density', 'kg/m³', '', 'scale:violet'),
    big('Thời gian', 'trip.elapsed', '', 'trip.start', 'schedule:sky')),
  el('div', {
    id: 'real-map-prelim', role: 'img', 'aria-label': 'Bản đồ thực quỹ đạo tàu trên Kênh Nhiêu Lộc - Thị Nghè',
    class: 'relative w-full h-64 rounded-lg border border-outline-variant dark:border-dark-border overflow-hidden z-0'
  }),
  el('div', { class: 'flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300' },
    el('span', { 'data-b': 'trip.points' }), el('span', { 'data-b': 'trip.area' })));

const binFrame = () => card('Khoang chứa', 'inventory_2:lime',
  el('div', { class: 'flex items-center gap-4' },
    tank('bin.pct', 'bin.tone', [BIN_WARN_PCT, BIN_FULL_PCT], 'w-20'),
    big('SL (khối lượng)', 'bin.kg', 'kg / 100 kg', 'bin.pct.text', 'scale:lime')),
  el('div', { class: 'flex flex-col gap-0.5' },
    el('span', { class: 'flex items-center gap-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400' }, badge('eco', 'teal', 'w-6 h-6', 14), 'Nguyên liệu'),
    el('span', { 'data-b': 'bin.material', class: 'text-xs font-semibold text-slate-800 dark:text-slate-100' }),
    chip('bin.mix.tone', 'bin.mix')),
  el('div', { class: 'flex flex-col gap-1.5' },
    el('div', { class: 'flex items-baseline justify-between' },
      el('span', { class: 'text-[10px] font-medium text-slate-500 dark:text-slate-400' }, 'Đầy'),
      el('span', { 'data-b': 'bin.pct.text', class: 'font-mono font-bold text-sm tabular-nums text-slate-800 dark:text-slate-100' })),
    bar('bin.pct', 'bin.tone', [{ pct: BIN_WARN_PCT, label: `${BIN_WARN_PCT}%` }, { pct: BIN_FULL_PCT, label: `${BIN_FULL_PCT}%` }]),
    el('div', { class: 'flex justify-between text-[9px] text-slate-500 dark:text-slate-400 tabular-nums' }, el('span', {}, '0'), el('span', {}, `${BIN_WARN_PCT}% vàng`), el('span', {}, `${BIN_FULL_PCT}% đỏ`)),
    chip('bin.tone', 'bin.status', '', 'rounded-lg min-w-0 max-w-full self-start')));

export const sections = [{
  id: 'sec-prelim',
  mount(root) {
    root.append(el('div', { class: 'grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3' }, mainFrame(), binFrame()));
    mountRealMap('real-map-prelim', { defaultLayer: 'osm', zoom: 14 });
  },
  update(root, _state, view) { bind(root, view); }
}];
