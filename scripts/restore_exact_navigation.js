const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

// 1. Restore Original Header (lines 120-207)
const originalHeader = `<!-- ============================================================================== -->
  <!-- TOP APPLICATION HEADER (STITCH MISSION-CONTROL BAR)                           -->
  <!-- ============================================================================== -->
  <header class="bg-surface-card dark:bg-dark-surface border-b border-outline-variant dark:border-dark-border px-4 lg:px-6 py-2.5 shadow-xs sticky top-0 z-50 theme-transition">
    <div class="max-w-[1800px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-3">
      
      <!-- Left: Brand Logo & Title from Stitch Design -->
      <div class="flex items-center gap-3 w-full lg:w-auto justify-between lg:justify-start">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-xl bg-gradient-to-tr from-secondary via-primary to-emerald-400 p-0.5 shadow-sm shrink-0 flex items-center justify-center">
            <div class="w-full h-full bg-white dark:bg-dark-card rounded-[10px] flex items-center justify-center">
              <span class="material-symbols-outlined text-[26px] text-secondary dark:text-secondary-teal">eco</span>
            </div>
          </div>
          <div class="flex flex-col">
            <h1 class="font-headline font-bold text-primary dark:text-primary-cyan text-[16px] md:text-[18px] tracking-tight uppercase leading-tight">
              HỆ THỐNG TÀU THU GOM LỤC BÌNH THÔNG MINH AIoT
            </h1>
            <p class="text-[11px] md:text-xs text-on-surface-variant dark:text-[#94a3b8] font-medium mt-0.5">
              Làm sạch môi trường nước – Tạo phân hữu cơ – Hướng tới phát triển bền vững
            </p>
          </div>
        </div>

        <!-- Mobile Quick E-Stop -->
        <button onclick="triggerEmergencyStopUI()" class="lg:hidden btn-estop flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-headline text-xs font-bold uppercase shadow-sm cursor-pointer">
          <span class="material-symbols-outlined text-[16px] animate-pulse">fmd_bad</span>
          <span>E-STOP</span>
        </button>
      </div>

      <!-- Center & Right: Eco Badges & SCADA Telemetry & Control Cluster -->
      <div class="flex items-center gap-2.5 sm:gap-3 flex-wrap justify-end shrink-0 w-full lg:w-auto">
        <!-- Eco Badge 1: Năng lượng Mặt trời -->
        <div class="hidden sm:flex items-center gap-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-2.5 py-1 rounded-full shadow-xs">
          <div class="w-6 h-6 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center shrink-0 shadow-xs">
            <span class="material-symbols-outlined text-[15px] font-bold">wb_sunny</span>
          </div>
          <span class="text-[11px] font-headline font-bold text-amber-900 dark:text-amber-300 leading-tight">Năng lượng<br><span class="font-medium text-amber-800 dark:text-amber-400">Mặt trời</span></span>
        </div>

        <!-- Eco Badge 2: Kinh tế Tuần hoàn -->
        <div class="hidden sm:flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 px-2.5 py-1 rounded-full shadow-xs">
          <div class="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <span class="material-symbols-outlined text-[15px] font-bold">recycling</span>
          </div>
          <span class="text-[11px] font-headline font-bold text-emerald-900 dark:text-emerald-300 leading-tight">Kinh tế<br><span class="font-medium text-emerald-800 dark:text-emerald-400">Tuần hoàn</span></span>
        </div>

        <!-- Live Link Status -->
        <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/60 text-secondary dark:text-emerald-300 text-xs font-semibold">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping" id="ws-status-dot"></span>
          <span class="font-headline tracking-wider uppercase text-[10px]" id="ws-status-text">WS: LIVE</span>
        </div>

        <div class="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-surface dark:bg-dark-card border border-outline-variant dark:border-dark-border text-xs font-mono text-on-surface-variant dark:text-slate-300">
          <span class="material-symbols-outlined text-[14px] text-primary dark:text-primary-cyan">swap_horiz</span>
          <span id="mqtt-latency-text">MQTT: 12ms</span>
        </div>

        <div class="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-surface dark:bg-dark-card border border-outline-variant dark:border-dark-border text-xs font-mono text-on-surface-variant dark:text-slate-300">
          <span class="material-symbols-outlined text-[14px] text-emerald-600 dark:text-emerald-400">satellite_alt</span>
          <span>GNSS: 18 (RTK)</span>
        </div>

        <!-- Interactive Settings: Theme & Audio & Simulator Mode -->
        <div class="flex items-center gap-1 bg-surface dark:bg-dark-card border border-outline-variant dark:border-dark-border p-0.5 rounded-lg">
          <button onclick="toggleTheme()" id="btn-theme-toggle" class="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-on-surface-variant dark:text-slate-300 transition-colors" title="Chuyển chế độ Sáng / Tối (Stitch Theme)">
            <span class="material-symbols-outlined text-[17px]" id="icon-theme">dark_mode</span>
          </button>
          <button onclick="toggleAudio()" id="btn-audio" class="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-on-surface-variant dark:text-slate-300 transition-colors" title="Bật/Tắt âm thanh cảnh báo">
            <span class="material-symbols-outlined text-[17px]">notifications_active</span>
          </button>
          <button onclick="toggleSimulatorMode()" id="btn-sim-mode" class="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-primary dark:text-primary-cyan font-bold text-[11px] flex items-center gap-1 px-2" title="Chuyển chế độ giả lập / Live WS">
            <span class="material-symbols-outlined text-[15px]">tune</span>
            <span id="txt-sim-mode">LIVE WS</span>
          </button>
        </div>

        <!-- MANDATORY SAFETY 1: E-STOP BUTTON (Sticky Top-Right, < 100ms reaction) -->
        <button onclick="triggerEmergencyStopUI()" id="btn-estop-main" class="btn-estop hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-headline text-xs font-bold uppercase tracking-wider shadow-md shadow-red-600/30 cursor-pointer">
          <span class="material-symbols-outlined text-[18px] animate-pulse">fmd_bad</span>
          <span>E-STOP / DỪNG KHẨN</span>
        </button>
      </div>

    </div>
  </header>`;

// 2. Restore Original Sidebar Navigation (lines 214-335)
const originalAside = `<!-- ============================================================================ -->
    <!-- LEFT SIDEBAR NAVIGATION (STITCH SCADA MODERN SIDEBAR)                         -->
    <!-- ============================================================================ -->
    <aside class="w-72 shrink-0 bg-surface-card dark:bg-dark-surface rounded-xl border border-outline-variant dark:border-dark-border p-3 flex flex-col justify-between shadow-xs hidden lg:flex theme-transition">
      <div class="flex flex-col gap-2">
        <!-- Active Vessel Card -->
        <div class="p-2.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border">
          <div class="flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400 mb-1">
            <span class="font-headline font-bold text-[10px] tracking-wider uppercase">THIẾT BỊ HOẠT ĐỘNG</span>
            <span class="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              ONLINE
            </span>
          </div>
          <div class="flex items-center justify-between bg-surface-card dark:bg-dark-surface px-2.5 py-1.5 rounded border border-outline-variant dark:border-dark-border">
            <div class="flex flex-col">
              <span class="font-mono font-bold text-primary dark:text-primary-cyan text-xs">BOAT_01 (AquaHarvest)</span>
              <span class="text-[10px] text-on-surface-variant dark:text-slate-400">Kênh Nhiêu Lộc - Thị Nghè</span>
            </div>
            <span class="material-symbols-outlined text-base text-on-surface-variant">sailing</span>
          </div>
        </div>

        <!-- 6 Main Tabs (Standardized Marine SCADA Navigation) -->
        <nav class="flex flex-col gap-1 mt-1">
          <!-- Tab 1: Tổng quan Hệ thống -->
          <button onclick="switchTab('tab-overview')" id="nav-tab-overview" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-primary text-white font-headline text-xs font-bold shadow-xs transition-all text-left cursor-pointer border-l-4 border-emerald-400">
            <span class="material-symbols-outlined text-[18px]">home</span>
            <span class="whitespace-nowrap tracking-tight">Tổng quan hệ thống</span>
          </button>

          <!-- Tab 2: Vận hành & Hàng hải -->
          <button onclick="switchTab('tab-control')" id="nav-tab-control" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card hover:text-primary dark:hover:text-primary-cyan font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">sailing</span>
            <span class="whitespace-nowrap tracking-tight">Vận hành &amp; Hàng hải</span>
          </button>

          <!-- Tab 3: Môi trường & Sinh khối -->
          <button onclick="switchTab('tab-water')" id="nav-tab-water" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card hover:text-primary dark:hover:text-primary-cyan font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">water_ec</span>
            <span class="whitespace-nowrap tracking-tight">Môi trường &amp; Sinh khối</span>
          </button>

          <!-- Tab 4: Năng lượng & Điện lực -->
          <button onclick="switchTab('tab-energy')" id="nav-tab-energy" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card hover:text-primary dark:hover:text-primary-cyan font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">bolt</span>
            <span class="whitespace-nowrap tracking-tight">Năng lượng &amp; Điện lực</span>
          </button>

          <!-- Tab 5: Cảnh báo & Chẩn đoán -->
          <button onclick="switchTab('tab-sim')" id="nav-tab-sim" class="nav-item flex items-center justify-between px-3 py-2.5 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card hover:text-primary dark:hover:text-primary-cyan font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-amber-500">notifications</span>
              <span class="whitespace-nowrap tracking-tight">Cảnh báo &amp; Chẩn đoán</span>
            </div>
            <span class="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold" id="badge-alert-count">2</span>
          </button>

          <!-- Tab 6: Cài đặt SCADA -->
          <button onclick="switchTab('tab-settings')" id="nav-tab-settings" class="nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card hover:text-primary dark:hover:text-primary-cyan font-headline text-xs font-semibold transition-all text-left cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">settings</span>
            <span class="whitespace-nowrap tracking-tight">Cài đặt SCADA</span>
          </button>
        </nav>
      </div>

      <!-- Bottom sidebar cards: Eco Emblem & Operator -->
      <div class="flex flex-col gap-2 mt-4">
        <div class="bg-gradient-to-b from-emerald-50 to-teal-50/70 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200/60 dark:border-emerald-800/40 rounded-xl p-3 flex flex-col items-center text-center">
          <div class="w-12 h-12 rounded-full bg-white dark:bg-dark-card shadow-sm border border-emerald-200 dark:border-emerald-700 flex items-center justify-center relative mb-1.5">
            <span class="material-symbols-outlined text-secondary dark:text-secondary-teal text-[26px]">public</span>
            <span class="material-symbols-outlined text-emerald-500 text-[14px] absolute -bottom-0.5 -right-0.5 bg-white dark:bg-dark-card rounded-full">eco</span>
          </div>
          <span class="font-headline font-bold text-xs text-secondary dark:text-secondary-teal leading-tight">Vì một môi trường xanh</span>
          <span class="text-[10px] text-on-surface-variant dark:text-slate-400 mt-0.5">Green Tech Eco Vessel</span>
        </div>

        <div class="p-2.5 bg-surface-container-low dark:bg-dark-card rounded-lg border border-outline-variant dark:border-dark-border text-xs">
          <div class="flex items-center justify-between text-on-surface-variant dark:text-slate-400 mb-1">
            <span class="font-headline font-bold text-[10px] uppercase">OPERATOR</span>
            <span class="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs" id="operator-shift-time">03h 45m</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-primary dark:text-primary-cyan">
              <span class="material-symbols-outlined text-[16px]">badge</span>
            </div>
            <div class="flex flex-col min-w-0">
              <span class="text-xs font-bold text-on-surface dark:text-slate-200 truncate">KTV. Nguyễn Văn A</span>
              <span class="font-mono text-[9px] text-on-surface-variant dark:text-slate-400">SHIFT: MORNING-01</span>
            </div>
          </div>
        </div>
      </div>
    </aside>`;

// 3. Restore Original Mobile Horizontal Navigation Bar
const originalMobNav = `<!-- Tablet & Mobile Horizontal Navigation Bar (Scrollable) -->
      <div class="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 px-0.5 no-scrollbar bg-surface-card dark:bg-dark-surface p-1 rounded-xl border border-outline-variant dark:border-dark-border shadow-xs shrink-0 mb-1">
        <button onclick="switchTab('tab-overview')" id="mob-nav-tab-overview" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-white font-headline text-xs font-bold whitespace-nowrap shrink-0 shadow-xs transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">home</span>
          <span>Tổng quan</span>
        </button>
        <button onclick="switchTab('tab-control')" id="mob-nav-tab-control" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">map</span>
          <span>Bản đồ & Vị trí</span>
        </button>
        <button onclick="switchTab('tab-water')" id="mob-nav-tab-water" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">water_ec</span>
          <span>Dữ liệu Môi trường</span>
        </button>
        <button onclick="switchTab('tab-energy')" id="mob-nav-tab-energy" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">bar_chart</span>
          <span>Thống kê</span>
        </button>
        <button onclick="switchTab('tab-sim')" id="mob-nav-tab-sim" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px] text-amber-500">notifications</span>
          <span>Cảnh báo</span>
        </button>
        <button onclick="switchTab('tab-settings')" id="mob-nav-tab-settings" class="mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-[17px]">settings</span>
          <span>Cài đặt</span>
        </button>
      </div>`;

// Replace Header: from '<header' to '</header>'
const hStart = html.indexOf('<header');
const hEnd = html.indexOf('</header>');
if (hStart !== -1 && hEnd !== -1) {
  html = html.substring(0, hStart) + originalHeader + html.substring(hEnd + 9);
  console.log('Replaced header.');
}

// Replace Aside: from '<aside' to '</aside>'
const aStart = html.indexOf('<aside');
const aEnd = html.indexOf('</aside>');
if (aStart !== -1 && aEnd !== -1) {
  html = html.substring(0, aStart) + originalAside + html.substring(aEnd + 8);
  console.log('Replaced aside.');
}

// Replace Mobile Nav: from '<!-- Tablet & Mobile Horizontal' to '<!-- ========================================================================== -->\n      <!-- TAB 1: TỔNG QUAN'
const mStart = html.indexOf('<!-- Tablet & Mobile Horizontal');
const mEnd = html.indexOf('<!-- ========================================================================== -->\n      <!-- TAB 1: TỔNG QUAN');
if (mStart !== -1 && mEnd !== -1) {
  html = html.substring(0, mStart) + originalMobNav + '\n\n      ' + html.substring(mEnd);
  console.log('Replaced mobile nav.');
}

fs.writeFileSync('public/index.html', html, 'utf8');
fs.writeFileSync('index.html', html, 'utf8');
console.log('Saved both public/index.html and index.html.');
