// Tab Tổng quan: khung video trung tâm + 1 cột dọc bên phải gom 6 thẻ tóm tắt thu gọn.
import { el, bind } from '../control/ui.js';
import { ACTUATORS, maintenanceWarnings } from '../control/views.js';
import { CARD, THEMES, badge, icon, chip, led, bar } from './kit.js';
import { actuatorArt, battery, tank, weatherArt, gauge } from './art.js';
import { buildBoat3DStage } from './boat-3d.js';

const EDGE_L = {
  teal: 'border-l-teal-500',
  amber: 'border-l-amber-500',
  sky: 'border-l-sky-500',
  violet: 'border-l-violet-500',
  cyan: 'border-l-cyan-500',
  lime: 'border-l-green-500',
  rose: 'border-l-rose-500'
};

// Minh hoạ thu nhỏ bên phải mỗi thẻ dọc (trang trí, aria-hidden)
const miniArt = (node, run) => el('div', {
  class: 'w-10 h-8 shrink-0 flex items-center justify-center',
  ...(run ? { 'data-run': run } : {})
}, node);

const val = (label, key, unit) => el('div', { class: 'flex items-baseline justify-between gap-1.5 leading-tight' },
  el('span', { class: 'text-[10px] text-slate-500 dark:text-slate-400 truncate' }, label),
  el('span', { class: 'font-mono font-bold text-[11px] tabular-nums text-slate-800 dark:text-slate-100 shrink-0' },
    el('span', { 'data-b': key }, '—'),
    unit ? el('span', { class: 'ml-0.5 text-[9px] font-normal text-slate-500 dark:text-slate-400' }, unit) : null));

function compactFrame(title, iconSpec, tab, body, statusKey, toneKey) {
  const [iconName, themeName] = iconSpec.split(':');
  const t = THEMES[themeName] || THEMES.teal;
  const edgeL = EDGE_L[themeName] || EDGE_L.teal;
  return el('section', {
    class: `ah-card p-2 rounded-lg bg-surface-container-low/80 dark:bg-dark-card border border-outline-variant/80 dark:border-dark-border border-l-[3px] ${edgeL} hover:border-primary/40 dark:hover:border-primary-cyan/40 flex flex-col gap-1`
  },
    el('div', { class: 'flex items-center justify-between gap-1.5' },
      el('div', { class: 'flex items-center gap-1.5 min-w-0' },
        badge(iconName, themeName, 'w-5 h-5 rounded-md', 12),
        el('h3', { class: `font-headline font-bold text-[11px] uppercase tracking-wide truncate ${t.title}` }, title)),
      el('div', { class: 'flex items-center gap-1 shrink-0' },
        chip(toneKey, statusKey, '', 'rounded-md px-1.5 py-0 text-[9px] leading-4 whitespace-nowrap shrink-0'),
        el('button', {
          type: 'button',
          title: `Mở tab ${title}`,
          'aria-label': `Mở tab ${title}`,
          onclick: () => typeof window !== 'undefined' && window.switchTab && window.switchTab(tab),
          class: 'px-1.5 py-0.5 rounded border border-outline-variant dark:border-dark-border bg-surface-card dark:bg-dark-surface text-[10px] font-bold text-primary dark:text-primary-cyan hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer leading-none'
        }, '→'))),
    ...body);
}

const isNightNow = (wx) => {
  if (wx && (wx.isDay === 0 || wx.sunLabel === 'Ban đêm')) return true;
  if (wx && wx.isDay === 1) return false;
  const h = new Date().getHours();
  return h >= 18 || h < 6;
};

const FRAMES = [
  () => compactFrame('Điều khiển', 'toggle_on:teal', 'tab-control', [
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex-1 min-w-0 flex flex-col gap-1' },
        el('div', { class: 'flex items-center gap-2 flex-wrap', role: 'group', 'aria-label': 'Đèn trạng thái cơ cấu' },
          ...ACTUATORS.map((a) => el('span', { class: 'inline-flex items-center gap-1 text-[9px] text-slate-500 dark:text-slate-400' }, led(`act.${a.id}.tone`), a.name))),
        val('Đang chạy', 'act.on.count'),
        el('div', { class: 'text-[9px] text-slate-500 dark:text-slate-400 leading-tight' }, 'Xanh: Chạy · Đỏ: Khoá · Xám: Tắt')),
      miniArt(actuatorArt('motor'), 'motor'))
  ], 'nav.mode', 'nav.tone'),

  () => compactFrame('Bảo dưỡng', 'build:amber', 'tab-maint', [
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex-1 min-w-0 flex flex-col gap-0.5' },
        val('Dòng băng tải', 'pw.conv', 'A'),
        val('Áp pin', 'pw.volt', 'V'),
        val('E dư', 'pw.edu', 'kWh')),
      miniArt(battery('pw.soc.pct', 'pw.soc.tone')))
  ], 'warn.count.short', 'warn.tone'),

  () => compactFrame('Cảm biến', 'sensors:sky', 'tab-sensor', [
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex-1 min-w-0 flex flex-col gap-0.5' },
        val('pH', 'w.ph', ''),
        val('O₂ hoà tan', 'w.do', 'mg/L'),
        val('Độ đục', 'w.turb', 'NTU')),
      miniArt(weatherArt('humidity')))
  ], 'n.geofence', 'n.geofence.tone'),

  () => compactFrame('Sơ bộ', 'inventory_2:violet', 'tab-prelim', [
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex-1 min-w-0 flex flex-col gap-0.5' },
        val('Khoang chứa', 'bin.pct.text', ''),
        val('Khối lượng', 'bin.kg', 'kg'),
        val('Mật độ', 'bin.density', 'kg/m³')),
      miniArt(tank('bin.pct', 'bin.tone', [80, 95], 'w-7'))),
    bar('bin.pct', 'bin.tone', [{ pct: 80, label: '80%' }, { pct: 95, label: '95%' }])
  ], 'bin.status.short', 'bin.tone'),

  () => compactFrame('Thời tiết', 'partly_cloudy_day:cyan', 'tab-weather', [
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex-1 min-w-0 flex flex-col gap-0.5' },
        val('Bầu trời', 'wx.sun', ''),
        val('Mưa', 'wx.rain.mm', 'mm'),
        val('Gió', 'wx.wind', 'km/h')),
      el('div', { 'data-ov-sky-art': '', class: 'w-10 h-8 shrink-0 flex items-center justify-center' }, weatherArt(isNightNow(null) ? 'moon' : 'sun')))
  ], 'wx.updated.short', 'wx.updated.tone'),

  () => compactFrame('Chế phẩm', 'compost:lime', 'tab-compost', [
    el('div', { class: 'flex items-center justify-between gap-2' },
      el('div', { class: 'flex-1 min-w-0 flex flex-col gap-0.5' },
        val('Thành phẩm', 'cp.output', 'tấn'),
        val('Số mẻ', 'cp.batches', 'mẻ'),
        val('Chi phí tháng', 'cost.total', 'đ')),
      miniArt(gauge('cp.ready.pct', 'cp.ready.tone', 'cp.ready.n')))
  ], 'cp.ready.short', 'cp.ready.tone')
];

// Đường dẫn video quảng cáo gán cứng (đặt tệp tại public/videos/promo.mp4)
const HARDCODED_VIDEO_SRC = '/videos/promo.mp4';
const FALLBACK_VIDEO_SRC = 'https://aqua-vlu.web.app/videos/promo.mp4';

function buildVideoStage() {
  let lastTime = 0;
  let triedFallback = false;

  const videoEl = el('video', {
    id: 'overview-center-video',
    src: HARDCODED_VIDEO_SRC,
    preload: 'metadata',
    class: 'w-full h-full object-cover pointer-events-none select-none bg-black',
    autoplay: '',
    loop: '',
    muted: '',
    playsinline: '',
    disablePictureInPicture: '',
    controlsList: 'nodownload noplaybackrate noremoteplayback',
    tabindex: '-1'
  });
  videoEl.muted = true;
  videoEl.loop = true;
  videoEl.autoplay = true;
  videoEl.playsInline = true;
  videoEl.controls = false;
  videoEl.addEventListener('contextmenu', (e) => e.preventDefault());

  // Chống tua & chống dừng (chạy liên tục như màn hình quảng cáo)
  videoEl.addEventListener('timeupdate', () => {
    if (!videoEl.seeking) lastTime = videoEl.currentTime;
  });
  videoEl.addEventListener('seeking', () => {
    if (videoEl.currentTime < 0.5 && (!videoEl.duration || lastTime > videoEl.duration - 2)) {
      lastTime = 0;
      return;
    }
    if (Math.abs(videoEl.currentTime - lastTime) > 0.5) {
      videoEl.currentTime = lastTime;
    }
  });
  videoEl.addEventListener('pause', () => {
    if (!videoEl.ended && videoEl.readyState >= 2) {
      videoEl.play().catch(() => {});
    }
  });
  const tryPlay = () => videoEl.play().catch(() => {});
  videoEl.addEventListener('loadeddata', () => {
    lastTime = 0;
    tryPlay();
  });
  videoEl.addEventListener('canplay', tryPlay);
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', tryPlay, { once: true });
  }

  const muteBtn = el('button', {
    type: 'button',
    title: 'Bật / tắt âm thanh video',
    class: 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-outline-variant dark:border-dark-border bg-surface-container-low dark:bg-dark-card text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-cyan cursor-pointer'
  }, 'Tắt tiếng');
  muteBtn.addEventListener('click', () => {
    videoEl.muted = !videoEl.muted;
    muteBtn.textContent = videoEl.muted ? 'Tắt tiếng' : 'Có tiếng';
    videoEl.play().catch(() => {});
  });

  const placeholder = el('div', {
    id: 'overview-video-placeholder',
    class: 'hidden flex-col items-center justify-center text-center gap-2.5 p-6 text-slate-300'
  },
    el('div', { class: 'w-14 h-14 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-cyan-400 shadow-inner' },
      icon('videocam', 28)),
    el('div', { class: 'font-headline font-bold text-sm text-white tracking-tight' }, 'Chưa có tệp video gán cứng'),
    el('p', { class: 'text-xs text-slate-400 max-w-md' },
      'Hãy chép tệp video vào ',
      el('code', { class: 'px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[11px]' }, 'public/videos/promo.mp4'),
      ' rồi tải lại trang (F5). Video sẽ tự chạy lặp liên tục và khóa tua.'));

  videoEl.addEventListener('error', () => {
    if (!triedFallback && videoEl.src !== FALLBACK_VIDEO_SRC) {
      triedFallback = true;
      videoEl.src = FALLBACK_VIDEO_SRC;
      videoEl.load();
      tryPlay();
      return;
    }
    videoEl.classList.add('hidden');
    placeholder.classList.remove('hidden');
    placeholder.classList.add('flex');
  });

  // Pane 0 (mặc định): Mô hình 3D Live tương tác (Three.js Digital Twin)
  const boat3d = buildBoat3DStage();

  const stage = el('div', {
    id: 'overview-video-stage',
    class: 'relative flex-1 w-full min-h-[360px] lg:min-h-[500px] rounded-lg overflow-hidden bg-[#0B0F19] border border-outline-variant/60 dark:border-dark-border flex items-center justify-center select-none'
  }, boat3d.el, videoEl, placeholder);
  videoEl.classList.add('hidden');
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  // Pane 2: Bản đồ GIS Live (di chuyển #real-map-overview vào khung trung tâm khi chọn)
  const mapSlot = el('div', {
    id: 'overview-stage-map-slot',
    class: 'hidden relative w-full h-full min-h-[360px] lg:min-h-[500px] flex-col'
  });

  // Pane 3: Camera mũi tàu (thay thế khối trống cũ ở cuối trang Overview)
  const camSlot = el('div', {
    id: 'overview-stage-cam-slot',
    class: 'hidden relative w-full h-full min-h-[360px] lg:min-h-[500px] flex-col items-center justify-center gap-3 p-6 text-center bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-teal-950/85'
  },
    el('div', { class: 'w-14 h-14 rounded-2xl bg-teal-500/15 border border-teal-400/35 flex items-center justify-center text-teal-300 shadow-inner' },
      icon('videocam', 28)),
    el('div', { class: 'flex flex-col items-center gap-1' },
      el('div', { class: 'font-headline font-bold text-sm text-white tracking-tight' }, 'Camera Giám Sát Mũi Tàu (AI YOLO)'),
      el('span', { class: 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-600/70 text-[10px] font-mono text-slate-300' },
        el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-400' }), 'CAM-01 · Chưa bật luồng trực tiếp')),
    el('p', { class: 'text-xs text-slate-400 max-w-sm leading-relaxed' }, 'Mở phân hệ Camera AI để kích hoạt luồng nhận diện lục bình & rác nhựa theo thời gian thực (WebRTC / Roboflow).'),
    el('button', {
      type: 'button',
      onclick: () => typeof window !== 'undefined' && window.switchTab && window.switchTab('tab-camera'),
      class: 'lg-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer'
    }, 'Mở Tab Camera AI →'));

  stage.append(mapSlot, camSlot);

  let mapHomeParent = null;
  let mapHomeNext = null;
  let mapHomeCard = null;
  let movedMapBox = null;

  const invalidateMap = () => {
    if (typeof window === 'undefined') return;
    const fire = () => {
      if (typeof window.ahInvalidateMaps === 'function') window.ahInvalidateMaps();
      window.dispatchEvent(new Event('resize'));
    };
    requestAnimationFrame(() => { fire(); setTimeout(fire, 90); });
  };

  const restoreMapToHome = () => {
    if (!movedMapBox || !mapHomeParent) return;
    movedMapBox.classList.remove('h-full', 'min-h-[360px]', 'lg:min-h-[500px]', 'flex-1');
    movedMapBox.classList.add('h-52');
    if (mapHomeNext && mapHomeNext.parentElement === mapHomeParent) {
      mapHomeParent.insertBefore(movedMapBox, mapHomeNext);
    } else {
      mapHomeParent.append(movedMapBox);
    }
    if (mapHomeCard) {
      mapHomeCard.classList.remove('hidden');
      mapHomeCard = null;
    }
    movedMapBox = null;
    invalidateMap();
  };

  const moveMapToStage = () => {
    if (typeof document === 'undefined') return;
    const mapEl = document.getElementById('real-map-overview');
    const mapBox = mapEl && mapEl.parentElement;
    if (!mapBox || mapBox.parentElement === mapSlot) { invalidateMap(); return; }
    mapHomeParent = mapBox.parentElement;
    mapHomeNext = mapBox.nextSibling;
    mapHomeCard = mapHomeParent.closest('.lg-card, .bg-surface-card');
    movedMapBox = mapBox;
    mapBox.classList.remove('h-52');
    mapBox.classList.add('h-full', 'min-h-[360px]', 'lg:min-h-[500px]', 'flex-1');
    mapSlot.append(mapBox);
    if (mapHomeCard) mapHomeCard.classList.add('hidden');
    invalidateMap();
  };

  const videoBadge = el('span', { class: 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap' },
    el('span', { class: 'w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse' }), 'AUTOPLAY');

  const videoControls = el('div', { class: 'hidden flex items-center gap-1.5 shrink-0' }, videoBadge, muteBtn);

  const MODE_DEFS = [
    ['3d', 'Mô hình 3D Live'],
    ['map', 'Bản đồ GIS Live'],
    ['video', 'Video 3D'],
    ['camera', 'Camera mũi tàu']
  ];
  const modeBtns = MODE_DEFS.map(([mode, label]) => el('button', {
    type: 'button',
    'data-stage-mode': mode,
    'aria-pressed': String(mode === '3d'),
    class: `lg-stage-tab ${mode === '3d' ? 'lg-stage-tab-active' : ''}`
  }, label));

  const setStageMode = (mode) => {
    modeBtns.forEach((b) => {
      const active = b.dataset.stageMode === mode;
      b.setAttribute('aria-pressed', String(active));
      b.classList.toggle('lg-stage-tab-active', active);
    });
    const is3d = mode === '3d';
    const isVideo = mode === 'video';
    const isMap = mode === 'map';
    const isCam = mode === 'camera';

    if (!isMap) restoreMapToHome();
    boat3d.el.classList.toggle('hidden', !is3d);
    boat3d.setVisible(is3d);
    videoEl.classList.toggle('hidden', !isVideo || placeholder.classList.contains('flex'));
    placeholder.classList.toggle('hidden', !isVideo || !placeholder.classList.contains('flex'));
    videoControls.classList.toggle('hidden', !isVideo);

    mapSlot.classList.toggle('hidden', !isMap);
    mapSlot.classList.toggle('flex', isMap);
    camSlot.classList.toggle('hidden', !isCam);
    camSlot.classList.toggle('flex', isCam);

    if (isMap) moveMapToStage();
    if (isVideo) tryPlay();
  };

  modeBtns.forEach((b) => b.addEventListener('click', () => setStageMode(b.dataset.stageMode)));

  return el('section', {
    class: `${CARD} border-t-4 border-t-teal-500 flex-1 min-w-0 flex flex-col gap-2.5`
  },
    el('div', { class: 'flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant dark:border-dark-border pb-2' },
      el('div', { class: 'flex items-center gap-2 min-w-0' },
        badge('videocam', 'teal', 'w-7 h-7', 16),
        el('h2', { class: 'font-headline font-bold text-xs uppercase tracking-wide text-teal-700 dark:text-teal-300 truncate' }, 'Sân Khấu Trực Quan Trung Tâm')),
      el('div', { class: 'flex flex-wrap items-center gap-2' },
        el('div', { class: 'lg-stage-tabs', role: 'group', 'aria-label': 'Chế độ hiển thị khung trung tâm' }, ...modeBtns),
        videoControls)),
    stage);
}

export const sections = [{
  id: 'sec-overview-grid',
  mount(root) {
    const rightPanel = el('aside', {
      'aria-label': 'Tổng quan các phân hệ',
      class: 'w-full lg:w-72 xl:w-80 shrink-0 bg-surface-card dark:bg-dark-surface rounded-xl border border-outline-variant dark:border-dark-border shadow-xs flex flex-col overflow-hidden'
    },
      el('div', { class: 'px-3 py-2 border-b border-outline-variant dark:border-dark-border bg-surface-container-low/70 dark:bg-dark-card/70 flex items-center justify-between gap-2' },
        el('div', { class: 'flex items-center gap-1.5 min-w-0' },
          icon('dashboard', 15, 'text-primary dark:text-primary-cyan'),
          el('h2', { class: 'font-headline font-bold text-[11px] uppercase tracking-wide text-primary dark:text-primary-cyan truncate' }, 'Tổng quan (6)')),
        chip('link.tone', 'link.text')),
      el('div', { class: 'p-2 flex flex-col gap-1.5' }, ...FRAMES.map((f) => f())));

    root.append(
      el('div', { class: 'flex flex-col lg:flex-row items-stretch gap-3' },
        buildVideoStage(),
        rightPanel));
  },
  update(root, state, view) {
    bind(root, view);
    // Đồng bộ số cảnh báo giữa badge thanh điều hướng trái (Bảo dưỡng) và thẻ Tổng quan
    if (typeof document !== 'undefined') {
      const badgeEl = document.getElementById('badge-alert-count');
      if (badgeEl) {
        const count = maintenanceWarnings(state).length;
        badgeEl.textContent = String(count);
        badgeEl.classList.toggle('hidden', count === 0);
      }
    }
    const skyArt = root.querySelector('[data-ov-sky-art]');
    const kind = isNightNow(state.weather) ? 'moon' : 'sun';
    if (skyArt && skyArt.dataset.sky !== kind) {
      skyArt.dataset.sky = kind;
      skyArt.replaceChildren(weatherArt(kind));
    }
  }
}];
