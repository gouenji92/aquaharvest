// Khởi động trang Điều khiển: điều hướng tab (deep link #tab), gắn số liệu, nút dừng khẩn cấp.
import { state, start, subscribe, emergencyStop, resumeOperation } from './data-hub.js';
import { computeView } from './views.js';
import { TABS } from './tabs.js';
import { bind, toast, icons } from './ui.js';

const nav = document.getElementById('tabs');
const main = document.getElementById('main');
const chrome = document.getElementById('chrome');
const sections = new Map();

for (const tab of TABS) {
  const btn = document.createElement('a');
  btn.href = `#${tab.id}`;
  btn.className = 'tab';
  btn.dataset.tab = tab.id;
  btn.innerHTML = `<i data-lucide="${tab.icon}"></i><span></span>`;
  btn.querySelector('span').textContent = tab.label;
  nav.append(btn);

  const sec = document.createElement('section');
  sec.className = 'view';
  sec.id = `view-${tab.id}`;
  sec.setAttribute('aria-labelledby', 'page-title');
  sec.hidden = true;
  sec.innerHTML = tab.html();
  main.append(sec);
  if (tab.mount) tab.mount(sec);
  sections.set(tab.id, { tab, sec, btn });
}

main.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) location.hash = go.dataset.go;
  if (e.target.closest('[data-resume]')) resume();
});

let active = null;
function show(id) {
  const entry = sections.get(id) || sections.get('overview');
  if (active === entry) return;
  if (active) { active.sec.hidden = true; active.btn.removeAttribute('aria-current'); }
  active = entry;
  entry.sec.hidden = false;
  entry.btn.setAttribute('aria-current', 'page');
  document.getElementById('page-title').textContent = entry.tab.label;
  render(state);
}

function render(s) {
  const view = computeView(s);
  document.body.dataset.halted = view.halted;
  bind(chrome, view);
  if (!active) return;
  bind(active.sec, view);
  if (active.tab.update) active.tab.update(active.sec, s);
}

// Dừng khẩn cấp: luôn hiển thị, phản hồi ngay trên giao diện rồi mới chờ server
const estop = document.getElementById('estop');
estop.addEventListener('click', async () => {
  estop.disabled = true;
  const res = await emergencyStop();
  estop.disabled = false;
  if (!res.ok) toast(`Dừng khẩn cấp chưa tới server: ${res.message}. Dùng nút cứng trên tàu.`, 'crit');
  else toast(res.local ? 'Đã dừng khẩn cấp (mô phỏng).' : `Đã dừng khẩn cấp: PWM = 0, băng tải dừng (${res.ms} ms).`, 'crit');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && e.shiftKey) estop.click();   // phím tắt Shift + Esc
});

async function resume() {
  const res = await resumeOperation();
  toast(res.ok ? 'Đã khôi phục vận hành.' : `Không khôi phục được: ${res.message}`, res.ok ? 'ok' : 'crit');
}

window.addEventListener('hashchange', () => show(location.hash.slice(1)));
subscribe(render);
icons();
show(location.hash.slice(1));
start();
