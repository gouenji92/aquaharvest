const fs = require('fs');

console.log('Starting full HMI re-architect according to Dashboard UI/UX Spec...');

let html = fs.readFileSync('public/index.html', 'utf8');

// ==============================================================================
// 1. UPDATE MOBILE NAVIGATION
// ==============================================================================
const mobNavOldStart = '<div class="flex lg:hidden overflow-x-auto no-scrollbar gap-1.5 p-1.5 bg-surface-card dark:bg-dark-surface rounded-xl border border-outline-variant dark:border-dark-border shadow-xs shrink-0 mb-1">';
const mobNavOldEnd = '</div>';
const idxMobStart = html.indexOf(mobNavOldStart);

if (idxMobStart !== -1) {
  const idxMobEnd = html.indexOf(mobNavOldEnd, idxMobStart) + 6;
  const newMobNav = `<div class="flex lg:hidden overflow-x-auto no-scrollbar gap-1.5 p-1.5 bg-[#0F172A] rounded-xl border border-[#334155] shadow-xs shrink-0 mb-1">
        <button onclick="switchTab('tab-operations')" id="mob-nav-tab-operations" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white font-headline text-xs font-bold whitespace-nowrap shrink-0 shadow-xs transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">speed</span>
          <span>1. Vận hành</span>
        </button>
        <button onclick="switchTab('tab-health')" id="mob-nav-tab-health" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-[#1E293B] font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">health_and_safety</span>
          <span>2. Sức khỏe</span>
        </button>
        <button onclick="switchTab('tab-environment')" id="mob-nav-tab-environment" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-[#1E293B] font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">water_drop</span>
          <span>3. Môi trường</span>
        </button>
        <button onclick="switchTab('tab-ai-decision')" id="mob-nav-tab-ai-decision" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-[#1E293B] font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">explore</span>
          <span>4. Bản đồ &amp; AI</span>
        </button>
        <button onclick="switchTab('tab-compost')" id="mob-nav-tab-compost" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-[#1E293B] font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">compost</span>
          <span>5. Compost &amp; QR</span>
        </button>
        <button onclick="switchTab('tab-settings')" id="mob-nav-tab-settings" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-[#1E293B] font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">settings</span>
          <span>6. Cài đặt</span>
        </button>
      </div>`;
  html = html.substring(0, idxMobStart) + newMobNav + html.substring(idxMobEnd);
  console.log('Mobile nav updated successfully.');
} else {
  console.error('Could not find mobNavOldStart.');
}

// Read the Tab HTML definitions from scripts/generate_4_tabs_hmi.js
const { tab1_operations_html, tab2_health_html, tab3_environment_html, tab4_ai_decision_html } = require('./generate_4_tabs_hmi.js');

// Tab 5: Trạm Ủ Compost & QR
const tab5_compost_html = `
      <!-- ========================================================================== -->
      <!-- TAB 5: TRẠM Ủ COMPOST & QR CODE QCVN 01-189:2019 (tab-compost)             -->
      <!-- ========================================================================== -->
      <div id="page-tab-compost" class="tab-content hidden flex flex-col gap-3.5">
        
        <div id="table-compost-batches" class="bg-[#1E293B] border border-[#334155] rounded-xl p-4 shadow-sm flex flex-col gap-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#334155] gap-2">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-400 text-[22px]">compost</span>
              <div>
                <h3 class="font-headline font-bold text-xs uppercase text-white tracking-wide">Giám Sát Mẻ Ủ Compost Tuần Hoàn &amp; Khóa An Toàn Sinh Học QCVN 01-189:2019</h3>
                <span class="text-[10px] text-slate-400 font-mono">Trạm Chế Biến Bio-03 • Giám sát nhiệt độ pha ưa nhiệt (55–65°C) và hàm lượng kim loại nặng</span>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button onclick="showToast('Đang làm mới dữ liệu cảm biến lõi đống ủ PT100...', 'info');" class="flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-all cursor-pointer">
                <span class="material-symbols-outlined text-[14px]">refresh</span>Làm Mới
              </button>
              <button onclick="triggerCompostQRExport('COMP-202611-001');" class="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">qr_code</span>Xuất Tem QR
              </button>
            </div>
          </div>

          <!-- Compost Batches Table -->
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs font-mono">
              <thead class="bg-slate-900/80 text-slate-300 font-headline font-bold border-b border-[#334155]">
                <tr>
                  <th class="py-2.5 px-3">Mã Mẻ Ủ</th>
                  <th class="py-2.5 px-3">Khối Lượng Tươi</th>
                  <th class="py-2.5 px-3">Công Đoạn Ủ</th>
                  <th class="py-2.5 px-3 text-center">Nhiệt Độ Lõi PT100</th>
                  <th class="py-2.5 px-3 text-center">Độ Ẩm RH</th>
                  <th class="py-2.5 px-3 text-center">Khí Oxy O₂</th>
                  <th class="py-2.5 px-3 text-center">Pha Ưa Nhiệt</th>
                  <th class="py-2.5 px-3 text-center">Kiểm Nghiệm Kim Loại Nặng</th>
                  <th class="py-2.5 px-3 text-center">Truy Xuất Nguồn Gốc</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#334155] text-[11px]">
                <!-- Batch 1: Đạt chuẩn, mở khóa QR -->
                <tr class="hover:bg-slate-800/60 transition-colors bg-emerald-950/20">
                  <td class="py-2.5 px-3 font-bold text-emerald-400 flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>#COMP-202611-001
                  </td>
                  <td class="py-2.5 px-3 font-semibold text-white">14.85 Tấn</td>
                  <td class="py-2.5 px-3">
                    <span class="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40 text-emerald-300 font-bold text-[10px]">Giai đoạn 5/7 (Hiếu khí)</span>
                  </td>
                  <td class="py-2.5 px-3 text-center font-bold text-emerald-400 tabular-nums">58.6 °C</td>
                  <td class="py-2.5 px-3 text-center text-slate-200">54.2%</td>
                  <td class="py-2.5 px-3 text-center text-slate-200">14.5%</td>
                  <td class="py-2.5 px-3 text-center">
                    <span class="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-300 font-bold text-[10px]">14/14 Ngày (ĐẠT)</span>
                  </td>
                  <td class="py-2.5 px-3 text-center">
                    <span class="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-300 font-bold text-[10px]">ĐẠT QCVN 01-189</span>
                  </td>
                  <td class="py-2.5 px-3 text-center">
                    <a href="/verify/COMP-202611-001" target="_blank" class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-xs transition-all cursor-pointer">
                      <span class="material-symbols-outlined text-[13px]">verified</span>Xác Thực QR
                    </a>
                  </td>
                </tr>

                <!-- Batch 2: Đang ủ, bị khóa an toàn -->
                <tr class="hover:bg-slate-800/60 transition-colors">
                  <td class="py-2.5 px-3 font-bold text-amber-300 flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-amber-400"></span>#COMP-202611-002
                  </td>
                  <td class="py-2.5 px-3 font-semibold text-slate-200">12.40 Tấn</td>
                  <td class="py-2.5 px-3">
                    <span class="px-2 py-0.5 rounded bg-amber-950 border border-amber-500/40 text-amber-300 font-bold text-[10px]">Giai đoạn 2/7 (Lên men)</span>
                  </td>
                  <td class="py-2.5 px-3 text-center font-bold text-amber-400 tabular-nums">42.1 °C</td>
                  <td class="py-2.5 px-3 text-center text-slate-300">60.5%</td>
                  <td class="py-2.5 px-3 text-center text-slate-300">16.2%</td>
                  <td class="py-2.5 px-3 text-center">
                    <span class="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-500/50 text-amber-300 font-bold text-[10px]">3/14 Ngày</span>
                  </td>
                  <td class="py-2.5 px-3 text-center">
                    <span class="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-bold text-[10px]">Đang Kiểm Nghiệm</span>
                  </td>
                  <td class="py-2.5 px-3 text-center">
                    <button disabled class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-500 text-[10px] font-bold cursor-not-allowed">
                      <span class="material-symbols-outlined text-[13px]">lock</span>Khóa An Toàn
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </div>
`;

// Find start of tabs container: right after mobile nav
const tabsContainerStart = html.indexOf('<!-- ========================================================================== -->\n      <!-- TAB 1:') !== -1 
  ? html.indexOf('<!-- ========================================================================== -->\n      <!-- TAB 1:')
  : html.indexOf('<div id="page-tab-overview"');

const settingsStart = html.indexOf('<div id="page-tab-settings"');

if (tabsContainerStart !== -1 && settingsStart !== -1) {
  const newTabsBundle = tab1_operations_html + tab2_health_html + tab3_environment_html + tab4_ai_decision_html + tab5_compost_html + '\n      ';
  html = html.substring(0, tabsContainerStart) + newTabsBundle + html.substring(settingsStart);
  console.log('Replaced tabs 1-5 with full redesigned tabs successfully.');
} else {
  console.error('Could not find tabs container start/settings boundary:', tabsContainerStart, settingsStart);
}

// Write back
fs.writeFileSync('public/index.html', html, 'utf8');
fs.writeFileSync('index.html', html, 'utf8');
console.log('Saved public/index.html and index.html');
