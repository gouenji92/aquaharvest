// Tab Điều khiển: bảng công tắc cơ cấu (Motor, Băng tải, Dao cắt, Ép) + cụm Cửa khoang chứa.
import { el, bind } from '../control/ui.js';
import { setActuator, resumeOperation } from '../control/data-hub.js';
import { ACTUATORS } from '../control/views.js';
import { card, chip, led, bar, toggleSwitch, button, badge } from './kit.js';
import { actuatorArt } from './art.js';

const ICON = { motor: 'mode_fan', conveyor: 'conveyor_belt', cutter: 'content_cut', press: 'compress', door: 'door_open' };
const THEME = { motor: 'sky', conveyor: 'teal', cutter: 'rose', press: 'violet', door: 'amber' };
// Viền/nền thẻ đổi theo trạng thái (data-state do bind() ghi): đang chạy -> phát sáng xanh, bị khoá -> đỏ nhạt
const CARD_STATE = 'border-outline-variant dark:border-dark-border data-[state=on]:border-emerald-400 dark:data-[state=on]:border-emerald-600 data-[state=on]:shadow-[0_0_0_3px_rgba(16,185,129,.15)] data-[state=crit]:border-red-300 dark:data-[state=crit]:border-red-800';
const MSG_MS = 4000;
const msgTimers = {};

const line = (label, ...value) => el('div', { class: 'flex items-baseline justify-between gap-2 text-[11px]' },
  el('span', { class: 'text-slate-500 dark:text-slate-400' }, label),
  el('span', { class: 'font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100' }, ...value));
const b = (key) => el('span', { 'data-b': key }, '—');

const PARAMS = {
  motor: () => [line('PWM trái / phải', b('pw.pwm.l'), ' / ', b('pw.pwm.r')), line('Tốc độ', b('n.speed'), ' km/h')],
  conveyor: () => [line('Dòng tải', b('pw.conv'), ' A / 12 A'), bar('pw.conv.pct', 'pw.conv.tone', [{ pct: 83.3, label: 'Cảnh báo 10 A' }, { pct: 100, label: 'Kẹt 12 A' }])],
  cutter: () => [line('Tốc độ dao', b('pw.cutter.rpm'), ' vòng/phút')],
  press: () => [line('Áp suất ép', b('pw.press.bar'), ' bar')],
  door: () => [line('Cửa khoang', b('act.door.text'))]
};

async function toggle(id, root) {
  const sw = root.querySelector(`[data-switch="${id}"]`);
  const res = await setActuator(id, sw.getAttribute('aria-checked') !== 'true');
  const msg = root.querySelector(`[data-msg="${id}"]`);
  clearTimeout(msgTimers[id]);
  msg.textContent = res.ok ? '' : res.message;
  if (!res.ok) msgTimers[id] = setTimeout(() => { msg.textContent = ''; }, MSG_MS);
}

function actuatorCard(a, root) {
  return el('div', { 'data-tone': `act.${a.id}.tone`, class: `p-2.5 rounded-xl bg-surface-container-low dark:bg-dark-card border-2 ${CARD_STATE} transition-shadow flex flex-col gap-2` },
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex items-center gap-2 font-semibold text-xs text-slate-800 dark:text-slate-100' },
        badge(ICON[a.id], THEME[a.id], 'w-7 h-7', 16), a.name, led(`act.${a.id}.tone`)),
      toggleSwitch(a.id, `Bật/tắt ${a.name}`, () => toggle(a.id, root))),
    el('div', { 'data-run': a.id, class: 'h-16 rounded-lg bg-gradient-to-b from-sky-50 to-white dark:from-slate-800 dark:to-slate-900 border border-outline-variant/60 dark:border-dark-border p-1' }, actuatorArt(a.id)),
    el('div', { 'data-b': `act.${a.id}.state`, class: 'text-[11px] font-medium text-slate-600 dark:text-slate-300' }, '—'),
    el('div', { 'data-b': `act.${a.id}.lock`, class: 'text-[10px] font-medium text-red-600 dark:text-red-400 empty:hidden' }),
    ...PARAMS[a.id](),
    el('div', { 'data-msg': a.id, role: 'status', class: 'text-[10px] font-medium text-amber-600 dark:text-amber-400 empty:hidden' }));
}

export const sections = [{
  id: 'sec-control-switches',
  mount(root) {
    const grid = el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5' },
      ...ACTUATORS.filter((a) => a.id !== 'door').map((a) => actuatorCard(a, root)));
    const door = ACTUATORS.find((a) => a.id === 'door');
    const sw = card('Bảng công tắc cơ cấu', 'toggle_on:teal', grid,
      el('div', { class: 'flex flex-col gap-1.5' },
        el('h3', { class: 'font-headline font-bold text-[11px] uppercase text-slate-500 dark:text-slate-400 tracking-wide' }, 'Cửa khoang chứa'),
        el('div', { class: 'max-w-sm' }, actuatorCard(door, root))),
      el('div', { class: 'flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant dark:border-dark-border pt-2.5' },
        el('div', { class: 'text-xs text-slate-600 dark:text-slate-300' }, 'Chế độ hiện tại: ', el('span', { 'data-b': 'nav.mode', class: 'font-bold font-mono' }, '—')),
        button('Khôi phục vận hành', async () => { await resumeOperation(); })));
    sw.firstElementChild.append(el('span', { class: 'ml-auto' }, chip('link.tone', 'link.text')));
    root.append(sw);
  },
  update(root, state, view) {
    bind(root, view);
    for (const a of ACTUATORS) {
      const sw = root.querySelector(`[data-switch="${a.id}"]`);
      sw.setAttribute('aria-checked', String(!!state.actuators[a.id]));
      sw.disabled = !!state.pending[a.id];
    }
  }
}];
