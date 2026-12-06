// Minh hoạ SVG sinh động cho các section: cơ cấu (quay/chạy khi BẬT), đồng hồ, pin, bình khoang, thời tiết.
// Dựng bằng createElementNS (không innerHTML). Chuyển động bằng CSS, tắt khi prefers-reduced-motion.
const NS = 'http://www.w3.org/2000/svg';

export function s(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) n.setAttribute(k, v);
  n.append(...kids.filter(Boolean));
  return n;
}

const svg = (vb, cls, ...kids) => s('svg', { viewBox: vb, class: `ah-art ${cls}`, 'aria-hidden': 'true', focusable: 'false' }, ...kids);

const STYLE = `
.ah-art .ah-anim{transform-box:fill-box;transform-origin:center}
[data-on="true"] .ah-spin{animation:ah-spin 1.1s linear infinite}
[data-on="true"] .ah-spin-fast{animation:ah-spin .45s linear infinite}
[data-on="true"] .ah-belt{animation:ah-belt .6s linear infinite}
[data-on="true"] .ah-press{animation:ah-press 1.4s ease-in-out infinite}
[data-on="true"] .ah-flow{animation:ah-flow 1.2s linear infinite}
.ah-door{transform-box:fill-box;transform-origin:left center;transition:transform .45s ease}
[data-on="true"] .ah-door{transform:scaleX(.28)}
.ah-rays{animation:ah-spin 20s linear infinite}
.ah-drop{animation:ah-drop 1.3s linear infinite}
.ah-drop:nth-child(2){animation-delay:.4s}.ah-drop:nth-child(3){animation-delay:.8s}
.ah-wind{animation:ah-belt 1.8s linear infinite}
.ah-wave{animation:ah-wave 3.2s ease-in-out infinite}
.ah-gauge,.ah-fill{transition:stroke-dasharray .5s ease,width .5s ease,height .5s ease,y .5s ease}
.ah-card{transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}
.ah-card:hover{box-shadow:0 8px 24px -8px rgba(0,96,121,.16)}
.dark .ah-card:hover{box-shadow:0 10px 28px -8px rgba(0,240,255,.12)}
[role="switch"][aria-checked="true"]{background-color:#10b981!important}
[role="switch"][aria-checked="true"]>span{transform:translateX(1.5rem)!important}
[role="switch"][aria-checked="false"]>span{transform:translateX(.25rem)!important}
.ah-more-panel summary{list-style:none}
.ah-more-panel summary::-webkit-details-marker{display:none}
.ah-more-panel[open] .ah-chev{transform:rotate(180deg)}
.leaflet-container{isolation:isolate;z-index:0!important}
.dark .leaflet-bar a{background:#17202b!important;color:#e2e8f0!important;border-color:#26384d!important}
.dark .leaflet-bar a:hover{background:#243244!important}
.dark .leaflet-control-attribution{background:rgba(15,23,42,.82)!important;color:#94a3b8!important}
.dark .leaflet-control-attribution a{color:#38bdf8!important}
@keyframes ah-tab-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
.tab-content:not(.hidden){animation:ah-tab-in .22s ease-out}
@keyframes ah-spin{to{transform:rotate(360deg)}}
@keyframes ah-belt{to{stroke-dashoffset:-16}}
@keyframes ah-press{0%,100%{transform:translateY(0)}50%{transform:translateY(7px)}}
@keyframes ah-flow{0%{transform:translateY(-3px);opacity:0}40%{opacity:1}100%{transform:translateY(6px);opacity:0}}
@keyframes ah-drop{0%{transform:translateY(-4px);opacity:0}30%{opacity:1}100%{transform:translateY(9px);opacity:0}}
@keyframes ah-wave{0%,100%{transform:translateX(0)}50%{transform:translateX(-8px)}}
@media (prefers-reduced-motion:reduce){.ah-art *,.tab-content,.ah-card{animation:none!important;transition:none!important}}`;

// Bộ SVG icon sắc nét (24x24 stroke) dùng chung cho kit.js và sync-legacy.js (không lệ thuộc font tải chậm)
const ICONS = {
  home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  speed: '<path d="M4.5 18a9 9 0 1 1 15 0"/><path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.5" fill="currentColor"/>',
  toggle_on: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="17" cy="12" r="3" fill="currentColor"/>',
  build: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17a2 2 0 1 0 2.8 2.8l4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.8-2.8z"/>',
  sensors: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M5.5 5.5a9.5 9.5 0 0 0 0 13"/><path d="M18.5 5.5a9.5 9.5 0 0 1 0 13"/>',
  inventory_2: '<path d="M3 7h18v4H3z"/><path d="M5 11v9h14v-9"/><path d="M10 15h4"/>',
  inventory: '<path d="M3 7h18v4H3z"/><path d="M5 11v9h14v-9"/><path d="M9 15h6"/>',
  partly_cloudy_day: '<circle cx="9" cy="9" r="3.5"/><path d="M9 3v1.5M9 13.5V15M3 9h1.5M13.5 9H15M4.8 4.8l1 1"/><path d="M10 19h8.5a3.5 3.5 0 0 0 .5-6.95A5 5 0 0 0 9.5 13"/>',
  compost: '<path d="M12 21c4.5 0 8-3.2 8-8 0-4.2-3.5-8-8-10-4.5 2-8 5.8-8 10 0 4.8 3.5 8 8 8z"/><path d="M12 21V9"/><path d="M12 14l4-3"/><path d="M12 16l-3.5-2.5"/>',
  eco: '<path d="M17 8C8 10 5.9 16.2 3.8 21.3"/><path d="M9.5 17.5c6.5 0 10.5-4.5 10.5-13.5-9 0-14 4-14 10.5 0 1.2.4 2.2 1 3"/>',
  sailing: '<path d="M12 3v12"/><path d="M12 4l7 9h-7z"/><path d="M3 18h18l-2.5 3h-13z"/>',
  directions_boat: '<path d="M4 17l2-7h12l2 7"/><path d="M9 10V6h6v4"/><path d="M3 20c2-1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0"/>',
  bolt: '<path d="M13 2L4.5 13H12l-1 9 8.5-11H12z"/>',
  electric_bolt: '<path d="M13 2L4.5 13H12l-1 9 8.5-11H12z"/>',
  battery_charging_full: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M10 2h4"/><path d="M12.5 8l-3 5h3l-1 4 3-5h-3z"/>',
  battery_5_bar: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M10 2h4"/><path d="M8 15h8M8 18h8M8 12h8"/>',
  solar_power: '<circle cx="12" cy="6" r="2.5"/><path d="M4 13h16l2 7H2z"/><path d="M12 13v7M7 16.5h10"/>',
  water_drop: '<path d="M12 3C8.5 8.5 5.5 12 5.5 15.5a6.5 6.5 0 0 0 13 0C18.5 12 15.5 8.5 12 3z"/>',
  water: '<path d="M3 9c2.5-2 5 2 7.5 0s5-2 7.5 0 3 1 3 1"/><path d="M3 15c2.5-2 5 2 7.5 0s5-2 7.5 0 3 1 3 1"/>',
  waves: '<path d="M3 8c2.5-2 5 2 7.5 0s5-2 7.5 0 3 1 3 1"/><path d="M3 14c2.5-2 5 2 7.5 0s5-2 7.5 0 3 1 3 1"/><path d="M3 20c2.5-2 5 2 7.5 0s5-2 7.5 0 3 1 3 1"/>',
  science: '<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>',
  device_thermostat: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><circle cx="12" cy="17" r="1.5" fill="currentColor"/>',
  warning: '<path d="M12 3L2.5 20h19z"/><path d="M12 9v5"/><circle cx="12" cy="17" r="1" fill="currentColor"/>',
  security: '<path d="M12 2l8 3.5v6.5c0 5-3.5 8.8-8 10-4.5-1.2-8-5-8-10V5.5z"/><path d="M9 12l2 2 4-4"/>',
  verified: '<path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.4 3.1 1.4 3.1-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.4-3.1-1.4-3.1 3-1.7.9-3.3 3.4.5z"/><path d="M9 12l2 2 4-4"/>',
  route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H13a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h4.5"/>',
  bar_chart: '<path d="M4 20h16"/><rect x="6" y="12" width="3" height="8" rx=".8"/><rect x="10.5" y="7" width="3" height="13" rx=".8"/><rect x="15" y="4" width="3" height="16" rx=".8"/>',
  payments: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>',
  scale: '<path d="M12 4v16M5 20h14M6 8h12"/><path d="M4 13l2-5 2 5a2 2 0 0 1-4 0zM16 13l2-5 2 5a2 2 0 0 1-4 0z"/>',
  schedule: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  videocam: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-4"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9c.2.7.8 1.2 1.5 1.2H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  event_note: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M8 14h8M8 17.5h5"/>',
  mode_fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10C12 6 15 4 17 6s-1 5-3 5"/><path d="M14 12c4 0 6 3 4 5s-5-1-5-3"/><path d="M12 14c0 4-3 6-5 4s1-5 3-5"/><path d="M10 12c-4 0-6-3-4-5s5 1 5 3"/>',
  propeller: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 9.8C12 5.5 15.2 3.5 17.2 5.5s-1.2 4.8-3.4 4.8"/><path d="M14.2 12c4.3 0 6.3 3.2 4.3 5.2s-4.8-1.2-4.8-3.4"/><path d="M12 14.2c0 4.3-3.2 6.3-5.2 4.3s1.2-4.8 3.4-4.8"/><path d="M9.8 12C5.5 12 3.5 8.8 5.5 6.8s4.8 1.2 4.8 3.4"/>',
  conveyor_belt: '<rect x="3" y="9" width="18" height="6" rx="3"/><circle cx="7" cy="12" r="1.2" fill="currentColor"/><circle cx="17" cy="12" r="1.2" fill="currentColor"/><path d="M8 6h8"/>',
  content_cut: '<circle cx="6" cy="18" r="2.5"/><circle cx="6" cy="6" r="2.5"/><path d="M8 8l11 10M8 16L19 6"/>',
  compress: '<path d="M4 12h16M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3"/>',
  door_open: '<path d="M4 20h16"/><path d="M6 20V5a1 1 0 0 1 1-1h8v16"/><path d="M15 6h3v14"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  recycling: '<path d="M7 19H4.8a2 2 0 0 1-1.7-3l2.2-3.8"/><path d="M11 4.2l1.1-1.9a2 2 0 0 1 3.4 0l2.2 3.8"/><path d="M19.2 19H14l2-3"/><path d="M4 12l2-1 1 2M15 6l2-1 1 2M15 19l-1-2 2-1"/>',
  explore: '<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>',
  rainy: '<path d="M6 15a4 4 0 0 1 .5-7.95A5.5 5.5 0 0 1 17 8.5a3.5 3.5 0 0 1 .5 6.95H6z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  bubble_chart: '<circle cx="8" cy="14" r="3.5"/><circle cx="15.5" cy="9.5" r="4"/><circle cx="15" cy="17.5" r="2"/>',
  psychology: '<path d="M12 4a7 7 0 0 0-7 7c0 2.5 1.3 4.6 3 5.8V20h6v-2h1.5a2.5 2.5 0 0 0 2.5-2.5V14l1.5-1-1.5-2.5A7 7 0 0 0 12 4z"/><circle cx="11" cy="10" r="1.5"/>',
  qr_code_2: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 19h2"/>'
};

/** Tạo SVG icon nội tuyến theo tên; trả về null nếu chưa định nghĩa để fallback Material Symbols. */
export function svgIcon(name, px = 18, extra = '') {
  const path = ICONS[name];
  if (!path) return null;
  const el = s('svg', {
    viewBox: '0 0 24 24', width: px, height: px, fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    class: `shrink-0 ${extra}`, 'aria-hidden': 'true', focusable: 'false'
  });
  const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}">${path}</svg>`, 'image/svg+xml');
  el.append(...doc.documentElement.childNodes);
  return el;
}

export function ensureArtStyles() {
  if (typeof document === 'undefined' || document.getElementById('ah-art-css')) return;
  document.head.append(Object.assign(document.createElement('style'), { id: 'ah-art-css', textContent: STYLE }));
}

// Màu theo trạng thái cho hình SVG (bind() ghi data-state lên phần tử có data-tone)
export const TONE_STROKE = 'stroke-slate-400 data-[state=ok]:stroke-emerald-500 data-[state=warn]:stroke-amber-500 data-[state=crit]:stroke-red-500 data-[state=on]:stroke-emerald-500 data-[state=mock]:stroke-sky-500';
export const TONE_FILL = 'fill-slate-400 data-[state=ok]:fill-emerald-500 data-[state=warn]:fill-amber-500 data-[state=crit]:fill-red-500 data-[state=on]:fill-emerald-500 data-[state=mock]:fill-sky-500';
const LEAF = 'fill-emerald-500 dark:fill-emerald-400';
const METAL = 'fill-slate-300 dark:fill-slate-500';
const DARK = 'fill-slate-600 dark:fill-slate-300';

// ---------------------------------------------------------------- 5 cơ cấu (64×48)
const ACT = {
  motor: () => svg('0 0 64 48', 'w-full h-full',
    s('path', { d: 'M6 32h40l10-8H14z', class: 'fill-sky-200 dark:fill-sky-900' }),
    s('rect', { x: 44, y: 22, width: 4, height: 10, rx: 1, class: DARK }),
    s('g', { class: 'ah-anim ah-spin' },
      s('ellipse', { cx: 52, cy: 18, rx: 2.5, ry: 8, class: 'fill-teal-500' }),
      s('ellipse', { cx: 52, cy: 18, rx: 8, ry: 2.5, class: 'fill-teal-400' }),
      s('circle', { cx: 52, cy: 18, r: 2.2, class: DARK })),
    s('path', { d: 'M4 40c6-3 12 3 18 0s12-3 18 0 12 3 18 0', class: 'fill-none stroke-sky-400', 'stroke-width': 2, 'stroke-linecap': 'round' })),
  conveyor: () => svg('0 0 64 48', 'w-full h-full',
    s('rect', { x: 8, y: 22, width: 48, height: 14, rx: 7, class: 'fill-none stroke-slate-500 dark:stroke-slate-300 ah-belt', 'stroke-width': 3, 'stroke-dasharray': '4 4' }),
    s('circle', { cx: 15, cy: 29, r: 5, class: `${METAL} ah-anim ah-spin` }),
    s('circle', { cx: 49, cy: 29, r: 5, class: `${METAL} ah-anim ah-spin` }),
    s('g', { class: 'ah-anim ah-flow' },
      s('ellipse', { cx: 26, cy: 18, rx: 5, ry: 3, class: LEAF }), s('ellipse', { cx: 38, cy: 16, rx: 4, ry: 2.5, class: 'fill-lime-500' }))),
  cutter: () => svg('0 0 64 48', 'w-full h-full',
    s('g', { class: 'ah-anim ah-spin-fast' },
      s('polygon', { points: '32,6 36,14 45,12 42,21 50,26 42,30 45,39 36,37 32,45 28,37 19,39 22,30 14,26 22,21 19,12 28,14', class: 'fill-slate-300 dark:fill-slate-400 stroke-slate-500', 'stroke-width': 1 }),
      s('circle', { cx: 32, cy: 26, r: 4, class: 'fill-rose-500' })),
    s('ellipse', { cx: 54, cy: 36, rx: 4, ry: 2, class: LEAF }), s('ellipse', { cx: 10, cy: 14, rx: 3.5, ry: 2, class: 'fill-lime-500' })),
  press: () => svg('0 0 64 48', 'w-full h-full',
    s('rect', { x: 14, y: 4, width: 36, height: 5, rx: 2, class: DARK }),
    s('rect', { x: 14, y: 4, width: 3, height: 38, class: DARK }), s('rect', { x: 47, y: 4, width: 3, height: 38, class: DARK }),
    s('g', { class: 'ah-anim ah-press' }, s('rect', { x: 29, y: 9, width: 6, height: 10, class: METAL }), s('rect', { x: 20, y: 18, width: 24, height: 5, rx: 1.5, class: 'fill-violet-500' })),
    s('rect', { x: 20, y: 30, width: 24, height: 7, rx: 2, class: LEAF }),
    s('g', { class: 'ah-anim ah-flow' }, s('circle', { cx: 24, cy: 42, r: 1.6, class: 'fill-sky-400' }), s('circle', { cx: 40, cy: 43, r: 1.6, class: 'fill-sky-400' }))),
  door: () => svg('0 0 64 48', 'w-full h-full',
    s('rect', { x: 14, y: 6, width: 36, height: 36, rx: 3, class: 'fill-amber-100 dark:fill-amber-950 stroke-amber-500', 'stroke-width': 2 }),
    s('rect', { x: 16, y: 8, width: 32, height: 32, rx: 2, class: 'ah-door fill-amber-500' }),
    s('circle', { cx: 44, cy: 24, r: 1.8, class: 'fill-white' }))
};
export const actuatorArt = (id) => (ACT[id] ? ACT[id]() : null);

// ---------------------------------------------------------------- đồng hồ, pin, bình khoang
/** Đồng hồ bán nguyệt; pctKey: số 0–100 trong view; textKey: chữ giữa đồng hồ. */
export function gauge(pctKey, toneKey, textKey, unit = '') {
  const arc = 'M8 38 A24 24 0 0 1 56 38';
  return svg('0 0 64 52', 'w-24 h-auto',
    s('path', { d: arc, pathLength: 100, class: 'fill-none stroke-slate-200 dark:stroke-slate-700', 'stroke-width': 7, 'stroke-linecap': 'round' }),
    s('path', { d: arc, pathLength: 100, 'data-gauge': pctKey, 'data-tone': toneKey, class: `fill-none ah-gauge ${TONE_STROKE}`, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-dasharray': '0 100' }),
    s('text', { x: 32, y: 34, 'text-anchor': 'middle', 'data-b': textKey, class: 'fill-slate-800 dark:fill-slate-100 font-mono font-bold', 'font-size': 11 }, '—'),
    unit ? s('text', { x: 32, y: 49, 'text-anchor': 'middle', class: 'fill-slate-500 dark:fill-slate-400', 'font-size': 6.2 }, unit) : null);
}

/** Pin nằm ngang, phần nạp theo pctKey. */
export function battery(pctKey, toneKey) {
  return svg('0 0 64 28', 'w-20 h-auto',
    s('rect', { x: 2, y: 4, width: 54, height: 20, rx: 4, class: 'fill-none stroke-slate-500 dark:stroke-slate-300', 'stroke-width': 2.5 }),
    s('rect', { x: 57, y: 10, width: 4, height: 8, rx: 1.5, class: 'fill-slate-500 dark:fill-slate-300' }),
    s('rect', { x: 5, y: 7, width: 0, height: 14, rx: 2, 'data-gauge-w': pctKey, 'data-w': 48, 'data-tone': toneKey, class: `ah-fill ${TONE_FILL}` }),
    s('path', { d: 'M30 8l-5 7h4l-2 6 6-8h-4l2-5z', class: 'fill-white/90' }));
}

/** Bình khoang chứa đứng, mức đầy theo pctKey, vạch 80/95%. */
let clipSeq = 0;
export function tank(pctKey, toneKey, marks = [80, 95], size = 'w-16') {
  const top = 6, h = 52, base = top + h, clip = `ah-tank-clip-${++clipSeq}`;
  return svg('0 0 48 64', `${size} h-auto`,
    s('defs', {}, s('clipPath', { id: clip }, s('rect', { x: 6, y: top, width: 36, height: h, rx: 6 }))),
    s('rect', { x: 6, y: top, width: 36, height: h, rx: 6, class: 'fill-slate-100 dark:fill-slate-800' }),
    s('g', { 'clip-path': `url(#${clip})` },
      s('rect', { x: 0, y: base, width: 48, height: 0, 'data-gauge-h': pctKey, 'data-base': base, 'data-h': h, 'data-tone': toneKey, class: `ah-fill ${TONE_FILL}`, opacity: 0.85 }),
      // <g> giữ vị trí mực nước (thuộc tính transform), <path> bên trong chạy sóng (CSS transform) -> không đè nhau
      s('g', { 'data-wave': pctKey, 'data-base': base, 'data-h': h },
        s('path', { d: 'M-8 0q6-3 12 0t12 0 12 0 12 0 12 0 12 0v4h-72z', class: 'ah-anim ah-wave fill-white/40' }))),
    ...marks.map((m) => s('line', { x1: 4, x2: 44, y1: base - h * m / 100, y2: base - h * m / 100, class: m >= 95 ? 'stroke-red-500' : 'stroke-amber-500', 'stroke-width': 1, 'stroke-dasharray': '3 2' })),
    s('rect', { x: 6, y: top, width: 36, height: h, rx: 6, class: 'fill-none stroke-slate-400 dark:stroke-slate-500', 'stroke-width': 2 }));
}

// ---------------------------------------------------------------- thời tiết (48×48)
const WX = {
  sun: () => svg('0 0 48 48', 'w-12 h-12',
    s('g', { class: 'ah-anim ah-rays' }, ...Array.from({ length: 8 }, (_, i) => s('rect', { x: 22.5, y: 2, width: 3, height: 8, rx: 1.5, class: 'fill-amber-400', transform: `rotate(${i * 45} 24 24)` }))),
    s('circle', { cx: 24, cy: 24, r: 10, class: 'fill-amber-400 stroke-orange-400', 'stroke-width': 2 })),
  moon: () => svg('0 0 48 48', 'w-12 h-12',
    s('path', { d: 'M30 11a13 13 0 1 0 7 23.8A11 11 0 0 1 30 11z', class: 'fill-indigo-400 dark:fill-indigo-300 stroke-indigo-500 dark:stroke-indigo-200', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }),
    s('circle', { cx: 34, cy: 13, r: 1.8, class: 'fill-amber-300 animate-pulse' }),
    s('circle', { cx: 39, cy: 20, r: 1.3, class: 'fill-sky-300 animate-pulse' }),
    s('circle', { cx: 12, cy: 13, r: 1.2, class: 'fill-indigo-300 animate-pulse' })),
  rain: () => svg('0 0 48 48', 'w-12 h-12',
    s('path', { d: 'M14 28a8 8 0 0 1 1-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13z', class: 'fill-slate-300 dark:fill-slate-500' }),
    s('g', {}, ...[17, 25, 33].map((x) => s('path', { d: `M${x} 32l-2 6`, class: 'ah-anim ah-drop stroke-sky-500', 'stroke-width': 2.5, 'stroke-linecap': 'round' })))),
  wind: () => svg('0 0 48 48', 'w-12 h-12',
    ...['M6 18h24a5 5 0 1 0-5-5', 'M6 26h32a5 5 0 1 1-5 5', 'M6 34h18'].map((d, i) => s('path', { d, class: `fill-none ah-wind ${i === 1 ? 'stroke-cyan-500' : 'stroke-teal-400'}`, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': '10 6' }))),
  humidity: () => {
    const clip = `ah-drop-clip-${++clipSeq}`, drop = 'M24 5C18 15 11 22 11 30a13 13 0 0 0 26 0c0-8-7-15-13-25z';
    return svg('0 0 48 48', 'w-12 h-12',
      s('defs', {}, s('clipPath', { id: clip }, s('path', { d: drop }))),
      s('path', { d: drop, class: 'fill-sky-100 dark:fill-sky-950 stroke-blue-500', 'stroke-width': 2 }),
      s('g', { 'clip-path': `url(#${clip})` }, s('path', { d: 'M0 30q6-3 12 0t12 0 12 0 12 0 12 0v20H0z', class: 'ah-anim ah-wave fill-blue-500/80' })));
  }
};
export const weatherArt = (kind) => (WX[kind] ? WX[kind]() : null);

// ---------------------------------------------------------------- đồng bộ theo state/view
const clampPct = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0);

export function syncArt(root, state, view) {
  root.querySelectorAll('[data-run]').forEach((n) => { n.dataset.on = String(!!state.actuators[n.dataset.run]); });
  root.querySelectorAll('[data-gauge]').forEach((n) => n.setAttribute('stroke-dasharray', `${clampPct(view[n.dataset.gauge])} 100`));
  root.querySelectorAll('[data-gauge-w]').forEach((n) => n.setAttribute('width', (clampPct(view[n.dataset.gaugeW]) / 100 * Number(n.dataset.w)).toFixed(1)));
  root.querySelectorAll('[data-gauge-h]').forEach((n) => {
    const hh = clampPct(view[n.dataset.gaugeH]) / 100 * Number(n.dataset.h);
    n.setAttribute('height', hh.toFixed(1));
    n.setAttribute('y', (Number(n.dataset.base) - hh).toFixed(1));
  });
  root.querySelectorAll('[data-wave]').forEach((n) => {
    const y = Number(n.dataset.base) - clampPct(view[n.dataset.wave]) / 100 * Number(n.dataset.h) - 2;
    n.setAttribute('transform', `translate(0 ${y.toFixed(1)})`);
  });
}
