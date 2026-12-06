// Đồng bộ thị giác giữa các thẻ HTML cũ (index.html) và hệ thẻ mới (kit.js / art.js):
// 1. Thống nhất màu sắc + viền nhấn + huy hiệu SVG gradient (THEMES/badge/svgIcon).
// 2. Đồng bộ font (bỏ font-mono trên chữ mô tả tiếng Việt, chỉ giữ mono cho số liệu).
// 3. Thu gọn các bảng/khối cũ trùng lặp vào khung mở rộng đóng mặc định để màn hình thoáng gọn.
import { THEMES, badge } from './kit.js';
import { svgIcon } from './art.js';

const TAB_DEFAULT_THEME = {
  'page-tab-overview': 'teal',
  'page-tab-control': 'sky',
  'page-tab-sensor': 'sky',
  'page-tab-compost': 'lime',
  'page-tab-maint': 'amber',
  'page-tab-settings': 'violet'
};

// Chỉ số direct-children cần thu gọn ở mỗi tab (tránh lặp nội dung đã có ở section mới, vẫn giữ nguyên DOM/ID)
const COLLAPSE_INDICES = {
  'page-tab-overview': [1, 2, 4, 5],
  'page-tab-control': [1, 3, 5],
  'page-tab-sensor': [1, 2, 3],
  'page-tab-compost': [1],
  'page-tab-maint': [2, 3, 5, 6, 7, 8, 9]
};

const KEYWORD_RULES = [
  [/năng lượng|pin|solar|điện|phụ tải/i, 'amber', 'bolt'],
  [/cảnh báo|hỏng hóc|an toàn|e-stop|fault|can-bus|chẩn đoán/i, 'rose', 'warning'],
  [/compost|mẻ ủ|chế phẩm|hữu cơ|qr/i, 'lime', 'compost'],
  [/camera|yolo|ai|nhiệt sinh khối|điểm nóng|mật độ/i, 'violet', 'videocam'],
  [/hải đồ|vị trí|gnss|la bàn|hải trình|giả lập/i, 'sky', 'map'],
  [/môi trường|thủy văn|wqi|nước|cảm biến/i, 'cyan', 'water_drop'],
  [/điều khiển|động cơ|băng tải|hiệu quả|táp-lô|ma trận/i, 'teal', 'speed'],
  [/cài đặt|cấu hình/i, 'violet', 'settings']
];

const KPI_THEMES = ['teal', 'sky', 'cyan', 'amber', 'lime', 'violet', 'rose', 'teal'];

function pickThemeAndIcon(titleText, rawIconName, fallbackTheme) {
  for (const [re, theme, fallbackIcon] of KEYWORD_RULES) {
    if (re.test(titleText)) return { theme, iconName: rawIconName || fallbackIcon };
  }
  return { theme: fallbackTheme || 'teal', iconName: rawIconName || 'dashboard' };
}

function upgradeCardHeader(cardEl, fallbackTheme) {
  const heading = cardEl.querySelector(':scope > div h2, :scope > div h3, :scope > h2, :scope > h3');
  if (!heading) return;

  const headerRow = heading.parentElement;
  const oldIcon = headerRow ? headerRow.querySelector(':scope > .material-symbols-outlined') : null;
  const rawIconName = oldIcon ? oldIcon.textContent.trim() : '';
  const { theme, iconName } = pickThemeAndIcon(heading.textContent || '', rawIconName, fallbackTheme);
  const t = THEMES[theme] || THEMES.teal;

  cardEl.classList.add('ah-card', 'border-t-4', ...t.edge.split(' '), 'bg-gradient-to-b', ...t.wash.split(' '), 'to-transparent');

  heading.classList.remove('text-primary', 'dark:text-primary-cyan', 'text-slate-800', 'dark:text-slate-100', 'text-slate-900', 'dark:text-white');
  heading.classList.add(...t.title.split(' '));

  if (oldIcon) {
    oldIcon.replaceWith(badge(iconName, theme, 'w-7 h-7', 16));
  } else if (headerRow && headerRow.classList.contains('flex')) {
    headerRow.prepend(badge(iconName, theme, 'w-7 h-7', 16));
  }
}

function upgradeOverviewKpiTiles() {
  const grid = document.querySelector('#page-tab-overview .grid.lg\\:grid-cols-8');
  if (!grid || grid.dataset.ahSynced) return;
  grid.dataset.ahSynced = '1';
  Array.from(grid.children).forEach((tile, idx) => {
    const theme = KPI_THEMES[idx % KPI_THEMES.length];
    const t = THEMES[theme];
    tile.classList.add('ah-card', 'border-t-2', ...t.edge.split(' '), 'hover:border-primary/40', 'dark:hover:border-primary-cyan/40');
    const ic = tile.querySelector('.material-symbols-outlined');
    if (ic) {
      const svg = svgIcon(ic.textContent.trim(), 14, ic.className.replace('material-symbols-outlined', '').trim());
      if (svg) ic.replaceWith(svg);
    }
  });
}

/** Gỡ font-mono áp lên toàn bộ tbody/khối mô tả tiếng Việt; chỉ giữ mono cho số đo. */
function unifyLegacyFonts() {
  document.querySelectorAll('.tab-content tbody.font-mono').forEach((tb) => {
    tb.classList.remove('font-mono');
    tb.classList.add('font-body');
  });
}

/** Thay mọi Material Symbol không tồn tại (như propeller) bằng SVG sắc nét. */
function fixBrokenIcons() {
  document.querySelectorAll('.material-symbols-outlined').forEach((ic) => {
    const name = ic.textContent.trim();
    if (name === 'propeller') {
      const svg = svgIcon('propeller', 16, ic.className.replace('material-symbols-outlined', '').trim());
      if (svg) ic.replaceWith(svg);
    }
  });
}

/** Gom các khối cũ trùng lặp vào <details> đóng mặc định ở cuối mỗi tab để giảm rối mắt ~60%. */
function collapseRedundantBlocks() {
  for (const [tabId, indices] of Object.entries(COLLAPSE_INDICES)) {
    const tab = document.getElementById(tabId);
    if (!tab || tab.dataset.ahCollapsed) continue;
    tab.dataset.ahCollapsed = '1';

    const directKids = Array.from(tab.children);
    const toMove = indices.map((i) => directKids[i]).filter(Boolean);
    if (!toMove.length) continue;

    const details = document.createElement('details');
    details.className = 'ah-more-panel rounded-xl border border-dashed border-outline-variant dark:border-dark-border bg-surface-card/60 dark:bg-dark-surface/60 px-3.5 py-2.5';

    const summary = document.createElement('summary');
    summary.className = 'cursor-pointer select-none flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-cyan transition-colors';

    const left = document.createElement('span');
    left.className = 'inline-flex items-center gap-2';
    const ic = svgIcon('dashboard', 15, 'text-primary dark:text-primary-cyan');
    if (ic) left.append(ic);
    left.append(`Bảng số liệu & chi tiết kỹ thuật mở rộng (${toMove.length} mục)`);

    const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chev.setAttribute('viewBox', '0 0 24 24');
    chev.setAttribute('width', '16');
    chev.setAttribute('height', '16');
    chev.setAttribute('fill', 'none');
    chev.setAttribute('stroke', 'currentColor');
    chev.setAttribute('stroke-width', '2');
    chev.setAttribute('class', 'ah-chev transition-transform duration-200 shrink-0');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M6 9l6 6 6-6');
    chev.append(path);

    summary.append(left, chev);

    const body = document.createElement('div');
    body.className = 'flex flex-col gap-3 mt-3 pt-3 border-t border-outline-variant dark:border-dark-border';
    toMove.forEach((node) => body.append(node));

    details.append(summary, body);
    tab.append(details);
  }
}

/** Thay nhãn AI LIVE giả trên thẻ Camera Giám Sát Mũi Tàu (Overview) bằng nhãn trung tính và thu gọn chiều cao trống. */
function cleanOverviewCameraCard() {
  const tab = document.getElementById('page-tab-overview');
  if (!tab) return;
  for (const h2 of tab.querySelectorAll('h2')) {
    if (!/Camera Giám Sát Mũi Tàu/i.test(h2.textContent || '')) continue;
    const cardEl = h2.closest('.lg-card, .bg-surface-card');
    if (!cardEl || cardEl.dataset.ahCamCleaned) continue;
    cardEl.dataset.ahCamCleaned = '1';
    const livePill = cardEl.querySelector('.lg-pill');
    if (livePill && /AI LIVE/i.test(livePill.textContent || '')) {
      livePill.className = 'lg-pill inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-300/80 dark:border-slate-600/80 text-[10px] font-semibold whitespace-nowrap';
      livePill.replaceChildren(
        Object.assign(document.createElement('span'), { className: 'w-1.5 h-1.5 rounded-full bg-slate-400' }),
        Object.assign(document.createElement('span'), { textContent: 'Chưa bật cam' })
      );
    }
    const box = cardEl.querySelector('.h-44');
    if (box) {
      box.classList.remove('h-44');
      box.classList.add('h-32');
    }
  }
}

export function syncLegacyUI() {
  if (typeof document === 'undefined') return;

  for (const [tabId, defaultTheme] of Object.entries(TAB_DEFAULT_THEME)) {
    const tab = document.getElementById(tabId);
    if (!tab) continue;
    tab.querySelectorAll('.bg-surface-card').forEach((cardEl) => {
      if (cardEl.tagName === 'SECTION' || cardEl.dataset.ahSynced) return;
      cardEl.dataset.ahSynced = '1';
      upgradeCardHeader(cardEl, defaultTheme);
    });
  }

  upgradeOverviewKpiTiles();
  cleanOverviewCameraCard();
  unifyLegacyFonts();
  fixBrokenIcons();
  collapseRedundantBlocks();

  document.querySelectorAll('#page-tab-overview table tbody .material-symbols-outlined').forEach((ic) => {
    const svg = svgIcon(ic.textContent.trim(), 16, ic.className.replace('material-symbols-outlined', '').trim());
    if (svg) ic.replaceWith(svg);
  });
}
