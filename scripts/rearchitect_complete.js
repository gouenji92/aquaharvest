const fs = require('fs');

console.log('--- REARCHITECTING SCADA DASHBOARD PER UI/UX SPEC ---');

let html = fs.readFileSync('public/index.html', 'utf8');

// Step 1: Ensure Persistent Top Header Bar is present and up to date
// (already done, let's verify)
if (!html.includes('AQUAHARVEST-ASV-01')) {
  console.log('Re-applying Top Header Bar...');
  require('./redesign_dashboard_from_spec.js');
  html = fs.readFileSync('public/index.html', 'utf8');
}

// Step 2: Load the 4 Tab HTML contents from scripts/generate_4_tabs_hmi.js
const { tab1_operations_html, tab2_health_html, tab3_environment_html, tab4_ai_decision_html } = require('./generate_4_tabs_hmi.js');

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

// Step 3: Replace old tabs 1-5 with new tabs 1-5
const tabsContainerStart = html.indexOf('<div id="page-tab-overview"');
const settingsStart = html.indexOf('<div id="page-tab-settings"');

if (tabsContainerStart !== -1 && settingsStart !== -1) {
  const newTabsBundle = tab1_operations_html + tab2_health_html + tab3_environment_html + tab4_ai_decision_html + tab5_compost_html + '\n      ';
  html = html.substring(0, tabsContainerStart) + newTabsBundle + html.substring(settingsStart);
  console.log('Replaced tabs 1-5 successfully.');
} else {
  console.error('Could not locate tab boundary:', tabsContainerStart, settingsStart);
}

// Step 4: Update switchTab and add handlers in <script>
const switchTabOld = html.indexOf('function switchTab(tabId) {');
const switchTabEnd = html.indexOf('function setMode(mode) {', switchTabOld);

const newSwitchTab = `function switchTab(tabId) {
      const tabAliases = {
        'tab-overview': 'tab-operations',
        'tab-control': 'tab-health',
        'tab-water': 'tab-environment',
        'tab-energy': 'tab-ai-decision',
        'tab-sim': 'tab-ai-decision',
        'tab-operations': 'tab-operations',
        'tab-health': 'tab-health',
        'tab-environment': 'tab-environment',
        'tab-ai-decision': 'tab-ai-decision',
        'tab-compost': 'tab-compost',
        'tab-settings': 'tab-settings'
      };
      const targetId = tabAliases[tabId] || tabId;
      currentTab = targetId;

      document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
      const activePage = document.getElementById('page-' + targetId);
      if (activePage) activePage.classList.remove('hidden');

      // Update Desktop Nav Buttons
      document.querySelectorAll('.nav-item').forEach(btn => {
        btn.className = "nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-[#1E293B] hover:text-cyan-400 font-headline text-xs font-semibold transition-all text-left cursor-pointer";
      });
      const activeBtn = document.getElementById('nav-' + targetId);
      if (activeBtn) {
        activeBtn.className = "nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-emerald-600 text-white font-headline text-xs font-bold shadow-xs transition-all text-left cursor-pointer border-l-4 border-cyan-400";
      }

      // Update Tablet / Mobile Horizontal Nav Buttons
      document.querySelectorAll('.mob-nav-item').forEach(btn => {
        btn.className = "mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-[#1E293B] font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer";
      });
      const activeMobBtn = document.getElementById('mob-nav-' + targetId);
      if (activeMobBtn) {
        activeMobBtn.className = "mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white font-headline text-xs font-bold whitespace-nowrap shrink-0 shadow-xs transition-all cursor-pointer";
      }
    }

    // Spec Helper Handlers
    function confirmDebrisCleared() {
      const badge = document.getElementById('alert-debris-badge');
      const box = document.getElementById('box-debris-monitor');
      if (badge) {
        badge.textContent = "SẠCH (0% RÁC)";
        badge.className = "px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 border border-emerald-500/60 text-emerald-300";
      }
      if (box) {
        box.classList.remove('border-amber-500/40');
        box.classList.add('border-emerald-500/40');
      }
      logTerminal("[AI_VISION] Rác vô cơ đã được xác nhận bóc tách thành công! Trạng thái: SẠCH.");
      showToast("Đã xác nhận xử lý rác vô cơ thành công!", "success");
    }

    function applyDecision(id, action) {
      logTerminal(\`[AI_DSS] Chấp thuận lệnh \${id}: \${action}\`);
      showToast(\`Đã áp dụng khuyến nghị \${id}: \${action}\`, "success");
    }

    function dismissDecision(id) {
      logTerminal(\`[AI_DSS] Bỏ qua khuyến nghị \${id}\`);
      showToast(\`Đã bỏ qua khuyến nghị \${id}\`, "info");
    }

    `;

if (switchTabOld !== -1 && switchTabEnd !== -1) {
  html = html.substring(0, switchTabOld) + newSwitchTab + html.substring(switchTabEnd);
  console.log('Updated switchTab and spec handlers in JS successfully.');
} else {
  console.error('Could not locate switchTab boundary:', switchTabOld, switchTabEnd);
}

// Write to both files
fs.writeFileSync('public/index.html', html, 'utf8');
fs.writeFileSync('index.html', html, 'utf8');
console.log('Saved both public/index.html and root index.html.');
