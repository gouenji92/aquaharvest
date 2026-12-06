// Bộ chọn & đăng ký đội tàu (Multi-Vessel Fleet Switcher) gắn trực tiếp vào thanh bên trái.
import { el } from '../control/ui.js';
import { selectBoat, registerBoat, removeBoat } from '../control/data-hub.js';

export const sections = [{
  id: 'fleet-switcher-root',
  mount(root) {
    const countBadge = el('span', { class: 'font-headline font-bold text-[10px] tracking-wider uppercase' }, 'ĐỘI TÀU (1)');
    const addToggle = el('button', {
      type: 'button',
      title: 'Đăng ký thêm tàu mới vào hệ thống',
      class: 'px-1.5 py-0.5 rounded bg-primary/10 dark:bg-primary-cyan/15 text-primary dark:text-primary-cyan hover:bg-primary/20 text-[10px] font-bold cursor-pointer transition-colors'
    }, '+ Thêm tàu');

    const selectEl = el('select', {
      id: 'fleet-boat-select',
      'aria-label': 'Chọn tàu đang giám sát và điều khiển',
      class: 'w-full bg-surface-card dark:bg-dark-surface px-2 py-1.5 rounded border border-outline-variant dark:border-dark-border font-mono font-bold text-xs text-primary dark:text-primary-cyan focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer'
    });

    const delBtn = el('button', {
      type: 'button',
      title: 'Xóa tàu đang chọn khỏi đội',
      class: 'hidden px-1.5 py-1 rounded border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 text-[10px] font-bold cursor-pointer shrink-0'
    }, '×');

    const metaRow = el('div', { class: 'flex items-center justify-between gap-1 text-[10px] text-on-surface-variant dark:text-slate-400 mt-1' },
      el('span', { 'data-fleet-area': '', class: 'truncate' }, 'Kênh Nhiêu Lộc - Thị Nghè'),
      el('span', { 'data-fleet-topic': '', class: 'font-mono text-[9px] text-emerald-600 dark:text-emerald-400 shrink-0' }, 'MQTT: boat01/*'));

    // Form thu gọn để đăng ký thêm tàu mới (BOAT_02, BOAT_03...)
    const idInput = el('input', {
      type: 'text', placeholder: 'Mã tàu (vd: BOAT_02)',
      class: 'w-full px-2 py-1 rounded bg-surface-card dark:bg-dark-surface border border-outline-variant dark:border-dark-border text-[11px] font-mono text-on-surface dark:text-slate-100'
    });
    const nameInput = el('input', {
      type: 'text', placeholder: 'Tên tàu (vd: AquaHarvest 02)',
      class: 'w-full px-2 py-1 rounded bg-surface-card dark:bg-dark-surface border border-outline-variant dark:border-dark-border text-[11px] text-on-surface dark:text-slate-100'
    });
    const areaInput = el('input', {
      type: 'text', placeholder: 'Khu vực (vd: Kênh Thị Nghè)',
      class: 'w-full px-2 py-1 rounded bg-surface-card dark:bg-dark-surface border border-outline-variant dark:border-dark-border text-[11px] text-on-surface dark:text-slate-100'
    });
    const formMsg = el('div', { class: 'hidden text-[10px] font-medium' });
    const submitBtn = el('button', {
      type: 'submit',
      class: 'w-full py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-headline font-bold text-[11px] cursor-pointer transition-colors'
    }, 'Lưu & kích hoạt tàu mới');

    const form = el('form', { class: 'hidden mt-2 pt-2 border-t border-outline-variant/70 dark:border-dark-border flex flex-col gap-1.5' },
      idInput, nameInput, areaInput, formMsg, submitBtn);

    addToggle.addEventListener('click', () => {
      const hidden = form.classList.toggle('hidden');
      addToggle.textContent = hidden ? '+ Thêm tàu' : 'Đóng';
      formMsg.classList.add('hidden');
      if (!hidden) {
        const nextNum = selectEl.options.length + 1;
        idInput.value = `BOAT_${String(nextNum).padStart(2, '0')}`;
        nameInput.value = `Tàu Thu Gom AquaHarvest ${String(nextNum).padStart(2, '0')}`;
        idInput.focus();
      }
    });

    selectEl.addEventListener('change', () => {
      selectBoat(selectEl.value);
    });

    delBtn.addEventListener('click', async () => {
      const id = selectEl.value;
      if (!id || id === 'BOAT_01') return;
      await removeBoat(id);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      const res = await registerBoat({
        device_id: idInput.value.trim(),
        device_name: nameInput.value.trim(),
        area: areaInput.value.trim()
      });
      submitBtn.disabled = false;
      if (res.ok) {
        form.classList.add('hidden');
        addToggle.textContent = '+ Thêm tàu';
        formMsg.classList.add('hidden');
      } else {
        formMsg.textContent = res.message || 'Không thể đăng ký tàu.';
        formMsg.className = 'text-[10px] font-medium text-red-600 dark:text-red-400';
      }
    });

    root.replaceChildren(
      el('div', { class: 'flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400 mb-1.5' }, countBadge, addToggle),
      el('div', { class: 'flex items-center gap-1' }, selectEl, delBtn),
      metaRow,
      form
    );

    root._ui = { countBadge, selectEl, delBtn, areaEl: metaRow.querySelector('[data-fleet-area]'), topicEl: metaRow.querySelector('[data-fleet-topic]'), lastSig: '' };
  },
  update(root, state) {
    const ui = root._ui;
    if (!ui) return;
    const fleet = Array.isArray(state.fleet) && state.fleet.length ? state.fleet : [{ device_id: 'BOAT_01', area: 'Kênh Nhiêu Lộc - Thị Nghè', topic_prefix: 'boat01', battery_soc: state.power.battery_soc, online: true }];
    const activeId = state.activeBoatId || 'BOAT_01';
    const sig = `${activeId}|${fleet.map((b) => `${b.device_id}:${Math.round(b.battery_soc ?? 0)}:${b.nav_mode || ''}`).join(',')}`;
    if (ui.lastSig === sig) return;
    ui.lastSig = sig;

    ui.countBadge.textContent = `ĐỘI TÀU (${fleet.length})`;
    const prevIds = Array.from(ui.selectEl.options).map((o) => o.value).join(',');
    const nextIds = fleet.map((b) => b.device_id).join(',');
    if (prevIds !== nextIds) {
      ui.selectEl.replaceChildren(...fleet.map((b) => {
        const soc = Number.isFinite(b.battery_soc) ? ` · ${Math.round(b.battery_soc)}%` : '';
        return el('option', { value: b.device_id }, `${b.device_id}${soc}${b.nav_mode === 'EMERGENCY_HALT' ? ' [STOP]' : ''}`);
      }));
    } else {
      fleet.forEach((b, i) => {
        const soc = Number.isFinite(b.battery_soc) ? ` · ${Math.round(b.battery_soc)}%` : '';
        ui.selectEl.options[i].textContent = `${b.device_id}${soc}${b.nav_mode === 'EMERGENCY_HALT' ? ' [STOP]' : ''}`;
      });
    }
    ui.selectEl.value = activeId;
    ui.delBtn.classList.toggle('hidden', activeId === 'BOAT_01');

    const active = fleet.find((b) => b.device_id === activeId) || fleet[0];
    ui.areaEl.textContent = active.area || 'Kênh Nhiêu Lộc - Thị Nghè';
    ui.topicEl.textContent = `MQTT: ${active.topic_prefix || active.device_id.toLowerCase().replace(/[^a-z0-9]/g, '')}/*`;
  }
}];
