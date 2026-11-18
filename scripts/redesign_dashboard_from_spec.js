const fs = require('fs');

console.log('Reading public/index.html...');
let html = fs.readFileSync('public/index.html', 'utf8');

// ==============================================================================
// 1. TOP HEADER REPLACEMENT (Persistent Top Header Bar)
// ==============================================================================
const headerStartMarker = '<!-- TOP APPLICATION HEADER (STITCH MISSION-CONTROL BAR)';
const headerEndMarker = '<!-- MAIN WORKSPACE CONTAINER (SIDEBAR + 6 TABS)';

const newHeader = `<!-- TOP APPLICATION HEADER (STITCH MISSION-CONTROL BAR)                           -->
  <!-- ============================================================================== -->
  <header class="bg-[#0F172A] border-b border-[#334155] px-3.5 lg:px-5 py-2.5 shadow-md sticky top-0 z-50 text-[#F8FAFC]">
    <div class="max-w-[1850px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-2.5">
      
      <!-- 1. Tên tàu & Trạng thái kết nối (Online/Offline + GPS) -->
      <div class="flex items-center gap-3 w-full lg:w-auto justify-between lg:justify-start">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 via-teal-400 to-cyan-500 p-0.5 shadow-sm shrink-0 flex items-center justify-center">
            <div class="w-full h-full bg-[#1E293B] rounded-[10px] flex items-center justify-center">
              <span class="material-symbols-outlined text-[22px] text-emerald-400">directions_boat</span>
            </div>
          </div>
          <div class="flex flex-col">
            <div class="flex items-center gap-2">
              <h1 class="font-headline font-bold text-white text-[15px] md:text-[17px] tracking-tight uppercase leading-tight">
                AQUAHARVEST-ASV-01
              </h1>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 font-mono text-[10px] font-bold">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" id="ws-status-dot"></span>
                <span id="ws-status-text">ONLINE</span>
              </span>
            </div>
            <p class="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2">
              <span class="text-emerald-400 font-semibold">GPS RTK: ±2.5cm</span>
              <span>·</span>
              <span>18 Vệ tinh</span>
              <span>·</span>
              <span class="text-cyan-400 font-bold" id="top-coords">10.7769°N, 106.7009°E</span>
            </p>
          </div>
        </div>

        <!-- Mobile E-Stop -->
        <button onclick="triggerEmergencyStopUI()" class="lg:hidden btn-estop flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-headline text-[11px] font-bold uppercase shadow-sm cursor-pointer">
          <span class="material-symbols-outlined text-[16px] animate-pulse">fmd_bad</span>
          <span>E-STOP</span>
        </button>
      </div>

      <!-- 2, 3, 4: Global Status Cluster (Pin, Khoang chứa, Cảnh báo giao thông thủy) -->
      <div class="flex items-center gap-2.5 sm:gap-3 flex-wrap justify-end shrink-0 w-full lg:w-auto font-mono text-xs">
        
        <!-- 2. Mức Pin / Nhiên liệu (0 - 100%) -->
        <div class="bg-[#1E293B] border border-[#334155] px-3 py-1.5 rounded-lg flex items-center gap-2.5 shadow-2xs">
          <div class="flex items-center gap-1 text-slate-400">
            <span class="material-symbols-outlined text-[17px] text-emerald-400">battery_charging_full</span>
            <span class="text-[10px] font-headline font-bold uppercase text-slate-300">PIN LFP:</span>
          </div>
          <div class="flex flex-col gap-0.5">
            <div class="flex items-center justify-between text-[11px] gap-2">
              <strong class="text-emerald-400 font-bold" id="top-battery-val">78%</strong>
              <span class="text-[9px] text-slate-400">25.6V · 200Ah</span>
            </div>
            <div class="w-20 bg-slate-700 h-1.5 rounded-full overflow-hidden">
              <div class="bg-emerald-500 h-full rounded-full transition-all" id="top-battery-bar" style="width: 78%;"></div>
            </div>
          </div>
        </div>

        <!-- 3. Mức đầy khoang chứa & Tải trọng (% thể tích, Tấn / Tấn tối đa, cảnh báo vàng ở 80%, đỏ ở 95%) -->
        <div class="bg-[#1E293B] border border-[#334155] px-3 py-1.5 rounded-lg flex items-center gap-2.5 shadow-2xs" id="top-cargo-box">
          <div class="flex items-center gap-1 text-slate-400">
            <span class="material-symbols-outlined text-[17px] text-cyan-400">inventory_2</span>
            <span class="text-[10px] font-headline font-bold uppercase text-slate-300">KHOANG CHỨA:</span>
          </div>
          <div class="flex flex-col gap-0.5">
            <div class="flex items-center justify-between text-[11px] gap-2">
              <span class="text-slate-200 font-bold"><strong class="text-cyan-400" id="top-cargo-pct">64%</strong> THỂ TÍCH</span>
              <span class="text-[10px] text-slate-400 font-bold"><strong class="text-white" id="top-cargo-weight">3.2</strong> / 5.0 Tấn</span>
            </div>
            <div class="w-24 bg-slate-700 h-1.5 rounded-full overflow-hidden">
              <div class="bg-cyan-500 h-full rounded-full transition-all" id="top-cargo-bar" style="width: 64%;"></div>
            </div>
          </div>
        </div>

        <!-- 4. Cảnh báo giao thông thủy: Đèn báo trạng thái Có tàu qua lại không -->
        <div class="bg-[#1E293B] border border-amber-500/50 px-3 py-1.5 rounded-lg flex items-center gap-2 shadow-2xs animate-pulse" id="top-vessel-alert-box">
          <span class="material-symbols-outlined text-[18px] text-amber-400">traffic</span>
          <div class="flex flex-col leading-tight">
            <span class="text-[9px] uppercase font-bold text-amber-400 tracking-wider">CẢNH BÁO LUỒNG:</span>
            <span class="text-[11px] font-bold text-white flex items-center gap-1" id="top-vessel-status">
              <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> CÓ TÀU (180M)
            </span>
          </div>
        </div>

        <!-- Settings Quick Toggles (Theme, Audio, Sim) -->
        <div class="flex items-center gap-1 bg-[#1E293B] border border-[#334155] p-0.5 rounded-lg">
          <button onclick="toggleTheme()" id="btn-theme-toggle" class="p-1.5 rounded hover:bg-slate-700 text-slate-300 transition-colors" title="Chuyển chế độ Sáng / Tối">
            <span class="material-symbols-outlined text-[16px]" id="icon-theme">dark_mode</span>
          </button>
          <button onclick="toggleAudio()" id="btn-audio" class="p-1.5 rounded hover:bg-slate-700 text-slate-300 transition-colors" title="Bật/Tắt âm thanh cảnh báo">
            <span class="material-symbols-outlined text-[16px]">notifications_active</span>
          </button>
          <button onclick="toggleSimulatorMode()" id="btn-sim-mode" class="p-1 rounded hover:bg-slate-700 text-cyan-400 font-bold text-[10px] flex items-center gap-1 px-1.5" title="Chuyển chế độ giả lập / Live WS">
            <span class="material-symbols-outlined text-[14px]">tune</span>
            <span id="txt-sim-mode">LIVE WS</span>
          </button>
        </div>

        <!-- 5. MANDATORY SAFETY 1: E-STOP BUTTON (Sticky Top-Right, < 100ms reaction) -->
        <button onclick="triggerEmergencyStopUI()" id="btn-estop-main" class="btn-estop hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-headline text-xs font-bold uppercase tracking-wider shadow-lg shadow-red-600/30 cursor-pointer transition-all active:scale-95">
          <span class="material-symbols-outlined text-[18px] animate-pulse">fmd_bad</span>
          <span>E-STOP / DỪNG KHẨN</span>
        </button>
      </div>

    </div>
  </header>

  <!-- ============================================================================== -->
  `;

const hStart = html.indexOf(headerStartMarker);
const hEnd = html.indexOf(headerEndMarker);
if (hStart !== -1 && hEnd !== -1) {
  html = html.substring(0, hStart) + newHeader + html.substring(hEnd);
  console.log('Persistent Top Header Bar updated successfully.');
} else {
  console.error('Failed to locate header markers:', hStart, hEnd);
}

// ==============================================================================
// 2. SIDEBAR NAVIGATION REPLACEMENT
// ==============================================================================
const navStartMarker = '<!-- 6 Main Tabs (Standardized Marine SCADA Navigation) -->';
const navEndMarker = '</nav>';

const newNav = `<!-- 4 Main Tabs (Standardized Marine SCADA Navigation per UI/UX Spec) -->
        <nav class="flex flex-col gap-1.5 mt-1">
          <!-- Tab 1: Vận hành & Sản lượng -->
          <button onclick="switchTab('tab-operations')" id="nav-tab-operations" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-emerald-600 text-white font-headline text-xs font-bold shadow-xs transition-all text-left cursor-pointer border-l-4 border-cyan-400">
            <span class="material-symbols-outlined text-[18px]">speed</span>
            <span class="whitespace-nowrap tracking-tight">1. Vận hành &amp; Sản lượng</span>
          </button>

          <!-- Tab 2: Sức khỏe thiết bị & Bảo trì -->
          <button onclick="switchTab('tab-health')" id="nav-tab-health" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-[#1E293B] hover:text-cyan-400 font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">health_and_safety</span>
            <span class="whitespace-nowrap tracking-tight">2. Sức khỏe &amp; Bảo trì</span>
          </button>

          <!-- Tab 3: Môi trường & An toàn hàng hải -->
          <button onclick="switchTab('tab-environment')" id="nav-tab-environment" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-[#1E293B] hover:text-cyan-400 font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">water_drop</span>
            <span class="whitespace-nowrap tracking-tight">3. Môi trường &amp; Hàng hải</span>
          </button>

          <!-- Tab 4: Bản đồ, Dự báo & Ra quyết định -->
          <button onclick="switchTab('tab-ai-decision')" id="nav-tab-ai-decision" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-[#1E293B] hover:text-cyan-400 font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">explore</span>
            <span class="whitespace-nowrap tracking-tight">4. Bản đồ &amp; Quyết định AI</span>
          </button>

          <div class="my-1 border-t border-[#334155]"></div>

          <!-- Tab 5: Trạm Ủ Compost QCVN & QR -->
          <button onclick="switchTab('tab-compost')" id="nav-tab-compost" class="nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-400 hover:bg-[#1E293B] hover:text-emerald-400 font-headline text-[11px] font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[16px]">compost</span>
            <span class="whitespace-nowrap tracking-tight">5. Trạm Ủ Compost &amp; QR</span>
          </button>

          <!-- Tab 6: Cài đặt hệ thống -->
          <button onclick="switchTab('tab-settings')" id="nav-tab-settings" class="nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-400 hover:bg-[#1E293B] hover:text-slate-200 font-headline text-[11px] font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[16px]">settings</span>
            <span class="whitespace-nowrap tracking-tight">6. Cài đặt hệ thống</span>
          </button>
        `;

const nStart = html.indexOf(navStartMarker);
const nEnd = html.indexOf(navEndMarker, nStart);
if (nStart !== -1 && nEnd !== -1) {
  html = html.substring(0, nStart) + newNav + html.substring(nEnd);
  console.log('Sidebar Navigation updated successfully.');
} else {
  console.error('Failed to locate nav markers:', nStart, nEnd);
}

// Write back to public/index.html and root index.html
fs.writeFileSync('public/index.html', html, 'utf8');
fs.writeFileSync('index.html', html, 'utf8');
console.log('Saved header & nav updates.');
