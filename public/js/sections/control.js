// Tab Điều khiển: bảng công tắc cơ cấu (Motor, Băng tải, Dao cắt, Ép) + cụm Cửa khoang chứa.
import { el, bind } from '../control/ui.js';
import { setActuator, setVesselMode, resumeOperation, interlockReason } from '../control/data-hub.js';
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

const VESSEL_MODES = [
  { id: 'AUTO', label: 'Tự động hoàn toàn', desc: 'Tự bám tuyến & tự thu gom' },
  { id: 'SEMI_AUTO', label: 'Bán tự động', desc: 'Chọn tự động từng phần' },
  { id: 'MANUAL', label: 'Thủ công', desc: 'Lái tay & bật/tắt 100%' }
];
const SEMI_OPTS = [
  { key: 'auto_nav', label: 'Tự lái lộ trình' },
  { key: 'auto_harvest', label: 'Tự động thu gom & ép' },
  { key: 'auto_rtb', label: 'Tự về trạm khi đầy/pin yếu' }
];

export const sections = [{
  id: 'sec-control-switches',
  mount(root) {
    const pickMode = async (mode, semiPatch = null) => {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const res = await setVesselMode(mode, semiPatch);
      const ms = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
      if (typeof window !== 'undefined' && typeof window.scadaToast === 'function') {
        const lbl = (VESSEL_MODES.find((m) => m.id === mode) || {}).label || mode;
        window.scadaToast(res.ok ? `Chế độ tàu: ${lbl} · ${ms}ms` : (res.message || 'Không đổi được chế độ'), res.ok ? 'ok' : 'warn');
      }
    };

    const modeBar = el('div', { class: 'grid grid-cols-1 sm:grid-cols-3 gap-2' },
      ...VESSEL_MODES.map((m) => el('button', {
        type: 'button',
        'data-vessel-mode': m.id,
        class: 'px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 bg-surface-container-low dark:bg-dark-card border-outline-variant dark:border-dark-border hover:border-cyan-400/60'
      },
        el('span', { class: 'text-xs font-headline font-bold text-slate-800 dark:text-slate-100' }, m.label),
        el('span', { class: 'text-[10px] text-slate-500 dark:text-slate-400' }, m.desc)
      )));
    modeBar.querySelectorAll('[data-vessel-mode]').forEach((btn) => {
      btn.addEventListener('click', () => pickMode(btn.dataset.vesselMode));
    });

    const presetNavOnly = el('button', {
      type: 'button',
      class: 'px-2.5 py-1 rounded-full border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-[10px] font-bold text-cyan-700 dark:text-cyan-300 cursor-pointer'
    }, 'Preset: Tự lái + Thu gom tay');
    presetNavOnly.addEventListener('click', () => pickMode('SEMI_AUTO', { auto_nav: true, auto_harvest: false }));

    const presetHarvOnly = el('button', {
      type: 'button',
      class: 'px-2.5 py-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer'
    }, 'Preset: Lái tay + Tự thu gom');
    presetHarvOnly.addEventListener('click', () => pickMode('SEMI_AUTO', { auto_nav: false, auto_harvest: true }));

    const semiChecks = SEMI_OPTS.map((opt) => {
      const cb = el('input', { type: 'checkbox', 'data-semi-key': opt.key, class: 'rounded border-slate-400 text-cyan-500 focus:ring-cyan-500 cursor-pointer' });
      cb.addEventListener('change', () => pickMode('SEMI_AUTO', { [opt.key]: cb.checked }));
      return el('label', { class: 'inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer select-none' }, cb, opt.label);
    });

    const semiPanel = el('div', {
      'data-semi-panel': '1',
      class: 'hidden flex-col gap-2 p-2.5 rounded-xl bg-cyan-500/5 border border-cyan-400/30'
    },
      el('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
        el('span', { class: 'text-[11px] font-bold text-cyan-700 dark:text-cyan-300' }, 'Tùy chỉnh Bán tự động (tự động từng phần):'),
        el('div', { class: 'flex flex-wrap items-center gap-1.5' }, presetNavOnly, presetHarvOnly)),
      el('div', { class: 'flex flex-wrap items-center gap-4' }, ...semiChecks));

    const grid = el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5' },
      ...ACTUATORS.map((a) => actuatorCard(a, root)));
    const sw = card('Bảng công tắc cơ cấu (5 phân hệ)', 'toggle_on:teal', modeBar, semiPanel, grid,
      el('div', { class: 'flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant dark:border-dark-border pt-2.5' },
        el('div', { class: 'text-xs text-slate-600 dark:text-slate-300' }, 'Chế độ hiện tại: ', el('span', { 'data-b': 'nav.semi.summary', class: 'font-bold font-mono' }, '—')),
        button('Khôi phục vận hành', async () => { await resumeOperation(); })));
    sw.firstElementChild.append(el('span', { class: 'ml-auto' }, chip('link.tone', 'link.text')));
    root.append(sw);
  },
  update(root, state, view) {
    bind(root, view);
    const curMode = (state.navigation && state.navigation.nav_mode) || 'AUTO';
    const sc = (state.navigation && state.navigation.semi_config) || { auto_nav: true, auto_harvest: false, auto_rtb: true };
    root.querySelectorAll('[data-vessel-mode]').forEach((btn) => {
      const active = btn.dataset.vesselMode === curMode;
      btn.classList.toggle('ring-2', active);
      btn.classList.toggle('ring-cyan-400', active);
      btn.classList.toggle('bg-cyan-500/15', active);
    });
    const semiPanel = root.querySelector('[data-semi-panel]');
    if (semiPanel) {
      semiPanel.classList.toggle('hidden', curMode !== 'SEMI_AUTO');
      semiPanel.classList.toggle('flex', curMode === 'SEMI_AUTO');
    }
    root.querySelectorAll('[data-semi-key]').forEach((cb) => {
      cb.checked = !!sc[cb.dataset.semiKey];
    });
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
