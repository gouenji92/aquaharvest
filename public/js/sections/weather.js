// Tab Thời tiết: dữ liệu thực chuyên sâu từ Open-Meteo (ECMWF + Air Quality) & fallback wttr.in:
// 1) 4 ô lớn (Nắng, Mưa, Gió, Độ ẩm) + khuyến nghị vận hành tàu
// 2) 6 chỉ số hàng hải & Solar (Cảm giác như, Áp suất, Gió giật, Tầm nhìn, Bức xạ Solar, AQI & PM2.5)
// 3) Dự báo 6 giờ tới (dải ngang) & Dự báo 5 ngày tới
import { el, bind } from '../control/ui.js';
import { refreshWeather } from '../control/data-hub.js';
import { card, chip, icon, button, badge, metricTile } from './kit.js';
import { weatherArt } from './art.js';

const isNightNow = (wx) => {
  if (wx && (wx.isDay === 0 || wx.sunLabel === 'Ban đêm')) return true;
  if (wx && wx.isDay === 1) return false;
  const h = new Date().getHours();
  return h >= 18 || h < 6;
};

const WASH = {
  sun: 'from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/20 border-amber-200 dark:border-amber-900',
  moon: 'from-indigo-50 to-slate-100 dark:from-indigo-950/50 dark:to-slate-900/40 border-indigo-200 dark:border-indigo-800',
  rain: 'from-sky-50 to-blue-50 dark:from-sky-950/40 dark:to-blue-950/20 border-sky-200 dark:border-sky-900',
  wind: 'from-teal-50 to-cyan-50 dark:from-teal-950/40 dark:to-cyan-950/20 border-teal-200 dark:border-teal-900',
  humidity: 'from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/20 border-blue-200 dark:border-blue-900'
};

const bigTile = (label, kind, valueKey, unit, subKey, extra = {}) => el('div', {
  ...(extra.tileAttr || {}),
  class: `p-3 rounded-xl bg-gradient-to-br ${WASH[kind]} border flex items-center gap-3 shadow-2xs`
},
  el('div', { class: 'shrink-0', ...(extra.artAttr || {}) }, weatherArt(kind)),
  el('div', { class: 'flex flex-col gap-1 min-w-0' },
    el('div', { class: 'text-xs font-semibold text-slate-600 dark:text-slate-300', ...(extra.labelKey ? { 'data-b': extra.labelKey } : {}) }, label),
    el('div', { class: 'flex items-baseline gap-1' },
      el('span', { 'data-b': valueKey, class: 'font-mono font-bold text-2xl tabular-nums text-slate-800 dark:text-slate-100' }, '—'),
      unit ? el('span', { class: 'text-xs text-slate-500 dark:text-slate-400' }, unit) : null),
    el('div', { 'data-b': subKey, class: 'text-[11px] text-slate-600 dark:text-slate-400' }, '—')));

function fmtDay(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return `${days[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function renderHourly(host, hourly) {
  const sig = JSON.stringify(hourly || []);
  if (host.dataset.sig === sig) return;
  host.dataset.sig = sig;
  if (!hourly || !hourly.length) {
    host.replaceChildren(el('div', { class: 'col-span-full text-xs text-slate-500 dark:text-slate-400 py-2' }, 'Đang tải dự báo 6 giờ tới…'));
    return;
  }
  host.replaceChildren(...hourly.map((h) => el('div', {
    class: 'p-2.5 rounded-xl bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col gap-1 text-center'
  },
    el('div', { class: 'font-mono font-bold text-xs text-primary dark:text-primary-cyan' }, h.time),
    el('div', { class: 'text-[10px] text-slate-500 dark:text-slate-400 truncate', title: h.desc }, h.desc),
    el('div', { class: 'font-mono font-bold text-base tabular-nums text-slate-800 dark:text-slate-100' }, `${Number(h.tempC).toFixed(1)}°`),
    el('div', { class: 'flex items-center justify-center gap-2 text-[10px] font-mono tabular-nums' },
      el('span', { class: h.rainProb >= 50 ? 'text-sky-600 dark:text-sky-400 font-bold' : 'text-slate-500 dark:text-slate-400' }, `Mưa ${h.rainProb}%`),
      el('span', { class: 'text-slate-500 dark:text-slate-400' }, `${Number(h.windKmh).toFixed(0)} km/h`)))));
}

function renderDaily(tbody, daily) {
  const sig = JSON.stringify(daily || []);
  if (tbody.dataset.sig === sig) return;
  tbody.dataset.sig = sig;
  if (!daily || !daily.length) {
    tbody.replaceChildren(el('tr', {}, el('td', { colspan: 6, class: 'py-3 text-center text-slate-500 dark:text-slate-400' }, 'Đang tải dự báo 5 ngày tới…')));
    return;
  }
  const td = (cls, ...c) => el('td', { class: `py-2 pr-3 ${cls}` }, ...c);
  tbody.replaceChildren(...daily.map((d, idx) => el('tr', { class: 'border-t border-outline-variant dark:border-dark-border hover:bg-slate-50/70 dark:hover:bg-dark-card/60 transition-colors' },
    td('font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap', idx === 0 ? `Hôm nay (${fmtDay(d.date)})` : fmtDay(d.date)),
    td('text-slate-600 dark:text-slate-300', d.desc),
    td('font-mono tabular-nums font-bold whitespace-nowrap',
      el('span', { class: 'text-sky-600 dark:text-sky-400' }, `${Number(d.minC).toFixed(0)}°`),
      ' – ',
      el('span', { class: 'text-amber-600 dark:text-amber-400' }, `${Number(d.maxC).toFixed(0)}°C`)),
    td('font-mono tabular-nums', `${d.rainProb}% (${Number(d.rainSum).toFixed(1)} mm)`),
    td('font-mono tabular-nums', `${Number(d.windMax).toFixed(0)} km/h`),
    td('font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap', `UV ${Number(d.uvMax).toFixed(0)} · ${d.sunrise}/${d.sunset}`))));
}

export const sections = [{
  id: 'sec-weather',
  mount(root) {
    const btnGeo = button('Vị trí hiện tại', async () => {
      btnGeo.disabled = true;
      try { await refreshWeather({ useBrowserLocation: true, force: true }); } finally { btnGeo.disabled = false; }
    }, 'disabled:opacity-50');
    btnGeo.prepend(icon('explore', 14));
    const btn = button('Cập nhật ngay', async () => {
      btn.disabled = true;
      try { await refreshWeather({ force: true }); } finally { btn.disabled = false; }
    }, 'disabled:opacity-50');
    btn.prepend(icon('refresh', 14));

    const currentCard = card('Thời tiết thời gian thực (Open-Meteo ECMWF · Air Quality · wttr.in)', 'partly_cloudy_day:cyan',
      el('div', { class: 'flex flex-wrap items-center justify-between gap-2' },
        el('div', { class: 'flex flex-wrap items-center gap-2 min-w-0' },
          chip('wx.updated.tone', 'wx.updated', '', 'rounded-lg min-w-0 max-w-full'),
          el('span', { 'data-b': 'wx.loc', class: 'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[10px] font-semibold text-sky-700 dark:text-sky-300' }, 'Đang xác định vị trí…'),
          el('span', { 'data-b': 'wx.desc', class: 'inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold text-amber-800 dark:text-amber-300' }, '—'),
          el('span', { 'data-b': 'wx.astro', class: 'text-[10px] font-mono text-slate-500 dark:text-slate-400' }, '—')),
        el('div', { class: 'flex items-center gap-1.5' }, btnGeo, btn)),
      el('p', { 'data-b': 'wx.error', role: 'status', class: 'text-[11px] text-red-600 dark:text-red-400 empty:hidden' }),
      el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3' },
        bigTile(isNightNow(null) ? 'Bầu trời đêm' : 'Nắng / Bầu trời', isNightNow(null) ? 'moon' : 'sun', 'wx.sun', '', 'wx.uv', { tileAttr: { 'data-wx-sky-tile': '' }, artAttr: { 'data-wx-sky-art': '' }, labelKey: 'wx.sky.label' }),
        bigTile('Mưa', 'rain', 'wx.rain.mm', 'mm/h', 'wx.rain.st'),
        bigTile('Gió', 'wind', 'wx.wind', 'km/h', 'wx.wind.dir'),
        bigTile('Độ ẩm', 'humidity', 'wx.hum', '%', 'wx.temp')),
      // 6 chỉ số hàng hải, Solar & AQI mở rộng
      el('div', { class: 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5' },
        metricTile('Cảm giác như', 'wx.feels', '', '', '', 'device_thermostat:rose'),
        metricTile('Áp suất khí quyển', 'wx.pressure', 'hPa', '', 'Chuẩn ~1013 hPa', 'speed:violet'),
        metricTile('Gió giật mạnh nhất', 'wx.gust', 'km/h', '', 'Đo ở độ cao 10 m', 'waves:cyan'),
        metricTile('Tầm nhìn xa', 'wx.vis', 'km', '', 'Quan sát luồng kênh', 'explore:sky'),
        metricTile('Bức xạ Solar', 'wx.solar', 'W/m²', '', 'Hiệu suất giàn PV 400W', 'solar_power:amber'),
        metricTile('Không khí (US AQI)', 'wx.aqi', 'AQI', 'wx.aqi.tone', '', 'eco:lime')),
      el('div', { class: 'flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-200 pt-1 border-t border-outline-variant dark:border-dark-border' },
        el('div', { class: 'flex items-center gap-2' },
          badge('directions_boat', 'sky', 'w-7 h-7', 16),
          chip('wx.advice.tone', 'wx.advice', '', 'rounded-lg')),
        el('span', { 'data-b': 'wx.aqi.sub', class: 'text-[10px] font-mono text-slate-500 dark:text-slate-400' }, '—')));

    const hourlyCard = card('Dự báo chi tiết 6 giờ tới (Hỗ trợ lập lịch vớt)', 'schedule:sky',
      el('div', { 'data-wx-hourly': '', class: 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5' }));

    const th = (t) => el('th', { class: 'py-1.5 pr-3 font-semibold' }, t);
    const dailyCard = card('Dự báo 5 ngày tới & Bình minh / Hoàng hôn', 'event_note:amber',
      el('div', { class: 'overflow-x-auto' },
        el('table', { class: 'w-full text-xs text-left text-slate-800 dark:text-slate-100' },
          el('thead', { class: 'text-[10px] uppercase text-slate-500 dark:text-slate-400' },
            el('tr', {}, th('Ngày'), th('Thời tiết'), th('Nhiệt độ'), th('Khả năng mưa'), th('Gió cực đại'), th('UV · Mặt trời'))),
          el('tbody', { 'data-wx-daily': '' }))));

    root.append(el('div', { class: 'flex flex-col gap-3' }, currentCard, hourlyCard, dailyCard));
  },
  update(root, state, view) {
    bind(root, view);
    const wx = state.weather || {};
    const skyKind = isNightNow(wx) ? 'moon' : 'sun';
    const skyTile = root.querySelector('[data-wx-sky-tile]');
    const skyArt = root.querySelector('[data-wx-sky-art]');
    if (skyTile && skyArt && skyTile.dataset.sky !== skyKind) {
      skyTile.dataset.sky = skyKind;
      skyTile.className = `p-3 rounded-xl bg-gradient-to-br ${WASH[skyKind]} border flex items-center gap-3 shadow-2xs`;
      skyArt.replaceChildren(weatherArt(skyKind));
    }
    renderHourly(root.querySelector('[data-wx-hourly]'), wx.hourly);
    renderDaily(root.querySelector('[data-wx-daily]'), wx.daily);
  }
}];
