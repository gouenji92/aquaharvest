// Helpers giao diện: tạo DOM an toàn (textContent, không innerHTML với dữ liệu ngoài), định dạng số, binder.

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

export const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
export const fmtTime = (d) => (d ? d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
export const fmtDuration = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60;
  return `${h} giờ ${String(m).padStart(2, '0')} phút`;
};

/** tone theo ngưỡng tăng dần: warn khi >= warn, crit khi >= crit */
export const toneUp = (v, warn, crit) => (v >= crit ? 'crit' : v >= warn ? 'warn' : 'ok');
/** tone theo ngưỡng giảm dần: warn khi <= warn, crit khi <= crit */
export const toneDown = (v, warn, crit) => (v <= crit ? 'crit' : v <= warn ? 'warn' : 'ok');

/**
 * Gắn giá trị vào DOM theo khoá:
 *   data-b="k"     -> textContent
 *   data-tone="k"  -> data-state (ok|warn|crit|off|on|mock) cho đèn/nhãn
 *   data-pct="k"   -> style.width (%)
 */
export function bind(root, view) {
  root.querySelectorAll('[data-b]').forEach((n) => {
    const v = view[n.dataset.b];
    if (v !== undefined && n.textContent !== String(v)) n.textContent = v;
  });
  root.querySelectorAll('[data-tone]').forEach((n) => {
    const v = view[n.dataset.tone];
    if (v !== undefined && n.dataset.state !== v) n.dataset.state = v;
  });
  root.querySelectorAll('[data-pct]').forEach((n) => {
    const v = view[n.dataset.pct];
    if (v !== undefined) n.style.width = `${Math.max(0, Math.min(100, v))}%`;
  });
}

let toastTimer = null;
export function toast(message, tone = 'warn') {
  const box = document.getElementById('toast');
  if (!box) return;
  box.textContent = message;
  box.dataset.state = tone;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 4000);
}

export function icons() {
  if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
}
