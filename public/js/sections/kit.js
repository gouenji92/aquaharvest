// Bộ dựng khung dùng chung cho các section: class Tailwind lấy đúng từ dashboard gốc.
// Màu theo trạng thái: bind() ghi data-state (ok|warn|crit|on|off|mock) -> biến thể data-[state=…] của Tailwind.
import { el } from '../control/ui.js';
import { svgIcon } from './art.js';

export const CARD = 'ah-card bg-surface-card dark:bg-dark-surface rounded-xl border border-outline-variant dark:border-dark-border p-3.5 shadow-xs';
const TILE = 'p-2.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border hover:border-primary/40 dark:hover:border-primary-cyan/40 transition-colors flex flex-col gap-1 shadow-2xs';
const FILL = 'bg-slate-400 data-[state=ok]:bg-emerald-500 data-[state=warn]:bg-amber-500 data-[state=crit]:bg-red-500 data-[state=on]:bg-emerald-400 data-[state=off]:bg-slate-400 data-[state=mock]:bg-sky-500';
const TEXT = 'text-slate-500 data-[state=ok]:text-emerald-600 dark:data-[state=ok]:text-emerald-400 data-[state=warn]:text-amber-600 dark:data-[state=warn]:text-amber-400 data-[state=crit]:text-red-600 dark:data-[state=crit]:text-red-400 data-[state=on]:text-emerald-600 dark:data-[state=on]:text-emerald-400 data-[state=mock]:text-sky-600 dark:data-[state=mock]:text-sky-400';
const CHIP = 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 data-[state=ok]:bg-emerald-50 dark:data-[state=ok]:bg-emerald-950/40 data-[state=ok]:border-emerald-300 dark:data-[state=ok]:border-emerald-800 data-[state=warn]:bg-amber-50 dark:data-[state=warn]:bg-amber-950/40 data-[state=warn]:border-amber-300 dark:data-[state=warn]:border-amber-800 data-[state=crit]:bg-red-50 dark:data-[state=crit]:bg-red-950/40 data-[state=crit]:border-red-300 dark:data-[state=crit]:border-red-800 data-[state=mock]:bg-sky-50 dark:data-[state=mock]:bg-sky-950/40 data-[state=mock]:border-sky-300 dark:data-[state=mock]:border-sky-800';

export const icon = (name, size = 18, extra = '') => svgIcon(name, size, extra) || el('span', { class: `material-symbols-outlined text-[${size}px] ${extra}`, 'aria-hidden': 'true' }, name);

// Màu nhấn theo phân khu (chỉ trang trí đầu thẻ / huy hiệu icon; xanh-vàng-đỏ vẫn dành cho trạng thái).
export const THEMES = {
  teal: { badge: 'from-teal-500 to-emerald-500', title: 'text-teal-700 dark:text-teal-300', wash: 'from-teal-50/80 dark:from-teal-950/30', edge: 'border-t-teal-500' },
  amber: { badge: 'from-amber-500 to-orange-500', title: 'text-amber-700 dark:text-amber-300', wash: 'from-amber-50/80 dark:from-amber-950/30', edge: 'border-t-amber-500' },
  sky: { badge: 'from-sky-500 to-blue-600', title: 'text-sky-700 dark:text-sky-300', wash: 'from-sky-50/80 dark:from-sky-950/30', edge: 'border-t-sky-500' },
  violet: { badge: 'from-violet-500 to-fuchsia-500', title: 'text-violet-700 dark:text-violet-300', wash: 'from-violet-50/80 dark:from-violet-950/30', edge: 'border-t-violet-500' },
  cyan: { badge: 'from-cyan-400 to-sky-500', title: 'text-cyan-700 dark:text-cyan-300', wash: 'from-cyan-50/80 dark:from-cyan-950/30', edge: 'border-t-cyan-500' },
  lime: { badge: 'from-lime-500 to-green-600', title: 'text-green-700 dark:text-green-300', wash: 'from-lime-50/80 dark:from-lime-950/30', edge: 'border-t-green-500' },
  rose: { badge: 'from-rose-500 to-red-500', title: 'text-rose-700 dark:text-rose-300', wash: 'from-rose-50/80 dark:from-rose-950/30', edge: 'border-t-rose-500' }
};

/** Huy hiệu icon gradient (trang trí). */
export const badge = (name, theme = 'teal', size = 'w-8 h-8', iconSize = 18) => el('span', {
  'aria-hidden': 'true', class: `${size} shrink-0 rounded-lg bg-gradient-to-br ${(THEMES[theme] || THEMES.teal).badge} text-white grid place-items-center shadow-sm`
}, icon(name, iconSize));

/** Khung thẻ: tiêu đề + icon, phần thân là children. iconSpec = 'icon' hoặc 'icon:theme' (vd 'bolt:amber'). */
export function card(title, iconSpec, ...children) {
  const [iconName, themeName] = iconSpec.split(':');
  const t = THEMES[themeName];
  if (!t) {
    return el('section', { class: `${CARD} flex flex-col gap-3` },
      el('div', { class: 'flex items-center gap-2 border-b border-outline-variant dark:border-dark-border pb-2.5' },
        icon(iconName, 20, 'text-primary dark:text-primary-cyan'),
        el('h2', { class: 'font-headline font-bold text-xs uppercase text-primary dark:text-primary-cyan tracking-wide' }, title)),
      ...children);
  }
  return el('section', { class: `${CARD} border-t-4 ${t.edge} bg-gradient-to-b ${t.wash} to-transparent flex flex-col gap-3` },
    el('div', { class: 'flex items-center gap-2.5 border-b border-outline-variant dark:border-dark-border pb-2.5' },
      badge(iconName, themeName),
      el('h2', { class: `font-headline font-bold text-xs uppercase tracking-wide ${t.title}` }, title)),
    ...children);
}

/** Đèn LED trạng thái (data-tone -> màu, phát sáng khi bật). */
export const led = (toneKey) => el('span', {
  'data-tone': toneKey, 'aria-hidden': 'true',
  class: `inline-block w-2.5 h-2.5 rounded-full shrink-0 ${FILL} data-[state=on]:shadow-[0_0_6px_2px_rgba(52,211,153,.7)]`
});

/** Chip trạng thái: màu theo toneKey, chữ theo textKey (hoặc text tĩnh khi không có khoá). */
export const chip = (toneKey, textKey, text = '', shape = 'rounded-full') => el('span', {
  'data-tone': toneKey, 'data-b': textKey,
  class: `inline-flex items-center px-2 py-0.5 ${shape} border text-[10px] font-bold ${CHIP} ${TEXT}`
}, text);

/** Chip tĩnh (không bind) cho hàng dữ liệu động như bảng kế hoạch. */
export const staticChip = (text, tone) => el('span', {
  'data-state': tone, class: `inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold ${CHIP} ${TEXT}`
}, text);

/** Thanh phần trăm; marks = [{pct, label}] vạch ngưỡng. */
export function bar(pctKey, toneKey, marks = []) {
  return el('div', { class: 'relative w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden', role: 'presentation' },
    el('div', { 'data-pct': pctKey, 'data-tone': toneKey, class: `h-full rounded-full transition-[width] duration-300 ${FILL}` }),
    ...marks.map((m) => el('span', { title: m.label, class: 'absolute top-0 h-full w-px bg-slate-500 dark:bg-slate-300', style: `left:${m.pct}%` })));
}

/** Ô số liệu: nhãn, giá trị mono + đơn vị, gợi ý/ngưỡng. */
export function metricTile(label, key, unit, toneKey, hint = '', iconSpec = '') {
  const [iconName, themeName] = iconSpec.split(':');
  return el('div', { class: TILE },
    el('div', { class: 'flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-medium' },
      el('span', { class: 'flex items-center gap-1.5' }, iconName ? badge(iconName, themeName, 'w-6 h-6', 14) : null, label), toneKey ? led(toneKey) : null),
    el('div', { class: 'flex items-baseline gap-1' },
      el('span', { 'data-b': key, class: 'font-mono font-bold text-sm tabular-nums text-slate-800 dark:text-slate-100' }, '—'),
      unit ? el('span', { class: 'text-[10px] text-slate-500 dark:text-slate-400' }, unit) : null),
    hint ? el('div', { class: 'text-[10px] text-slate-500 dark:text-slate-400' }, hint) : null);
}

/** Công tắc ON/OFF (role=switch). Trạng thái aria-checked do section cập nhật. */
export function toggleSwitch(id, label, onClick) {
  return el('button', {
    type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': label, 'data-switch': id, onclick: onClick,
    class: 'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-slate-300 dark:bg-slate-600 aria-checked:bg-emerald-500 transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
  }, el('span', { class: 'inline-block h-4 w-4 translate-x-1 rounded-full bg-white shadow transition-transform [[aria-checked=true]>&]:translate-x-6' }));
}

/** Nút phụ cùng phong cách bản gốc. */
export const button = (text, onClick, extra = '') => el('button', {
  type: 'button', onclick: onClick,
  class: `inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-outline-variant dark:border-dark-border bg-surface-container-low dark:bg-dark-card text-[11px] font-semibold text-primary dark:text-primary-cyan hover:bg-slate-100 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${extra}`
}, text);
