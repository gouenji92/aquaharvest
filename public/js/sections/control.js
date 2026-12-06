// Tab Điều khiển: bảng công tắc cơ cấu (Motor, Băng tải, Dao cắt, Ép) + cụm Cửa khoang chứa.
import { el, bind } from '../control/ui.js';
import { setActuator, resumeOperation, interlockReason } from '../control/data-hub.js';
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
  const nextOn = sw.getAttribute('aria-checked') !== 'true';
  const act = ACTUATORS.find((a) => a.id === id);
  const name = act ? act.name : id;

  // Xác nhận 1 chạm trước khi mở cửa xả tải khoang chứa (lệnh nguy cơ cao)
  if (id === 'door' && nextOn && typeof window !== 'undefined' && typeof window.scadaConfirm === 'function') {
    const ok = await window.scadaConfirm({
      title: 'Mở cửa xả tải khoang chứa?',
      message: 'Đảm bảo tàu đã cập trạm tiếp nhận trước khi xả lục bình.',
      confirmText: 'Mở cửa xả',
      danger: true
    });
    if (!ok) return;
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const res = await setActuator(id, nextOn);
  const ms = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
  const msg = root.querySelector(`[data-msg="${id}"]`);
  clearTimeout(msgTimers[id]);
  msg.textContent = res.ok ? '' : res.message;
  if (!res.ok) msgTimers[id] = setTimeout(() => { msg.textContent = ''; }, MSG_MS);

  if (typeof window !== 'undefined' && typeof window.scadaToast === 'function') {
    if (res.ok) window.scadaToast(`${name}: ${nextOn ? 'Đã bật' : 'Đã tắt'} · ${ms}ms`, 'ok');
    else window.scadaToast(`${name}: ${res.message || 'Lệnh bị từ chối'}`, 'crit');
  }
}

function actuatorCard(a, root) {
  const sw = toggleSwitch(a.id, `Bật/tắt ${a.name}`, () => toggle(a.id, root));
  sw.classList.add('data-[locked=true]:opacity-45', 'data-[locked=true]:cursor-not-allowed', 'data-[locked=true]:ring-1', 'data-[locked=true]:ring-red-400/70', 'data-[locked=true]:bg-red-950/35');
  return el('div', { 'data-tone': `act.${a.id}.tone`, class: `p-2.5 rounded-xl bg-surface-container-low dark:bg-dark-card border-2 ${CARD_STATE} transition-shadow flex flex-col gap-2 min-w-0` },
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex items-center gap-1.5 font-semibold text-xs text-slate-800 dark:text-slate-100 whitespace-nowrap' },
        badge(ICON[a.id], THEME[a.id], 'w-6 h-6', 14), el('span', {}, a.name), led(`act.${a.id}.tone`)),
      sw),
    el('div', { 'data-run': a.id, class: 'h-16 rounded-lg bg-gradient-to-b from-sky-50 to-white dark:from-slate-800 dark:to-slate-900 border border-outline-variant/60 dark:border-dark-border p-1' }, actuatorArt(a.id)),
    el('div', { class: 'flex items-center justify-between gap-1.5' },
      el('div', { 'data-b': `act.${a.id}.state`, class: 'text-[11px] font-medium text-slate-600 dark:text-slate-300' }, '—'),
      el('span', { 'data-lock-pill': a.id, class: 'hidden items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-red-500/15 border border-red-400/50 text-[9px] font-bold text-red-600 dark:text-red-300 whitespace-nowrap shrink-0' }, 'Khoá')),
    el('div', { 'data-b': `act.${a.id}.lock`, class: 'text-[10px] font-medium text-red-600 dark:text-red-400 empty:hidden' }),
    ...PARAMS[a.id](),
    el('div', { 'data-msg': a.id, role: 'status', class: 'text-[10px] font-medium text-amber-600 dark:text-amber-400 empty:hidden' }));
}

export const sections = [{
  id: 'sec-control-switches',
  mount(root) {
    const grid = el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5' },
      ...ACTUATORS.map((a) => actuatorCard(a, root)));
    const sw = card('Bảng công tắc cơ cấu (5 phân hệ)', 'toggle_on:teal', grid,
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
      const lockPill = root.querySelector(`[data-lock-pill="${a.id}"]`);
      const isOn = !!state.actuators[a.id];
      const reason = isOn ? null : interlockReason(a.id, state);
      const locked = !!reason;
      sw.setAttribute('aria-checked', String(isOn));
      sw.disabled = !!state.pending[a.id];
      sw.dataset.locked = String(locked);
      sw.setAttribute('aria-disabled', String(locked));
      sw.title = locked ? `Đang khoá liên động: ${reason}` : `Bật/tắt ${a.name}`;
      if (lockPill) {
        lockPill.classList.toggle('hidden', !locked);
        lockPill.classList.toggle('inline-flex', locked);
      }
    }
  }
}];
