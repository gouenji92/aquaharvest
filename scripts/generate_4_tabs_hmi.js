const fs = require('fs');

console.log('Generating complete 4-Tab HMI based on Dashboard UI/UX Spec...');

// Tab 1: VẬN HÀNH & SẢN LƯỢNG (tab-operations)
const tab1_operations_html = `
      <!-- ========================================================================== -->
      <!-- TAB 1: VẬN HÀNH & SẢN LƯỢNG (DASHBOARD UI/UX SPEC: tab-operations)        -->
      <!-- ========================================================================== -->
      <div id="page-tab-operations" class="tab-content flex flex-col gap-3.5">
        
        <!-- HÀNG 1: CHỈ SỐ HIỆU SUẤT CHÍNH (3 KPI CARDS LỚN) -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          
          <!-- KPI Card 1: Sản lượng thu gom -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-4 shadow-sm flex flex-col justify-between relative overflow-hidden group">
            <div class="absolute -right-4 -bottom-4 w-24 h-24 bg-emerald-500/10 rounded-full blur-xl pointer-events-none"></div>
            <div class="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span class="font-headline font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-emerald-400 text-[18px]">scale</span> SẢN LƯỢNG THU GOM CA
              </span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold">MỤC TIÊU: 15 TẤN</span>
            </div>
            <div class="my-1">
              <div class="flex items-baseline gap-2">
                <span class="font-mono font-bold text-3xl md:text-4xl text-emerald-400 tabular-nums" id="val-yield-tons">12.8</span>
                <span class="font-headline text-slate-300 text-sm font-semibold">Tấn</span>
                <span class="text-xs text-slate-400 font-mono ml-2">(~36.5 m³ sinh khối)</span>
              </div>
              <div class="mt-2.5">
                <div class="flex justify-between text-[11px] font-mono mb-1">
                  <span class="text-slate-400">Tốc độ tức thời: <strong class="text-white" id="val-yield-rate">2.4 Tấn/giờ</strong></span>
                  <span class="text-emerald-400 font-bold">85% Tiến độ</span>
                </div>
                <div class="w-full bg-slate-700/80 h-2 rounded-full overflow-hidden">
                  <div class="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500" style="width: 85%;"></div>
                </div>
              </div>
            </div>
            <div class="mt-2 pt-2 border-t border-[#334155] flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Đã vớt: 12.8 Tấn</span>
              <span class="text-emerald-400 font-semibold">↑ +0.4 Tấn so với cùng kỳ</span>
            </div>
          </div>

          <!-- KPI Card 2: Thời gian chạy máy -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-4 shadow-sm flex flex-col justify-between relative overflow-hidden group">
            <div class="absolute -right-4 -bottom-4 w-24 h-24 bg-cyan-500/10 rounded-full blur-xl pointer-events-none"></div>
            <div class="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span class="font-headline font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-cyan-400 text-[18px]">timer</span> THỜI GIAN CHẠY MÁY THỰC TẾ
              </span>
              <span class="px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-mono text-[10px] font-bold">CA: MORNING-01</span>
            </div>
            <div class="my-1">
              <div class="flex items-baseline gap-2">
                <span class="font-mono font-bold text-3xl md:text-4xl text-cyan-300 tabular-nums" id="val-runtime-clock">05:20:15</span>
                <span class="font-headline text-slate-300 text-sm font-semibold">HH:MM:SS</span>
              </div>
              <div class="mt-2.5">
                <div class="flex justify-between text-[11px] font-mono mb-1">
                  <span class="text-slate-400">Khung giờ: <strong class="text-white">06:00 - 14:00</strong></span>
                  <span class="text-cyan-400 font-bold">66.7% Ca trực</span>
                </div>
                <div class="w-full bg-slate-700/80 h-2 rounded-full overflow-hidden">
                  <div class="bg-gradient-to-r from-blue-500 to-cyan-400 h-full rounded-full transition-all duration-500" style="width: 66.7%;"></div>
                </div>
              </div>
            </div>
            <div class="mt-2 pt-2 border-t border-[#334155] flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Đang chạy liên tục</span>
              <span class="text-slate-300">Nghỉ kỹ thuật: 15 phút</span>
            </div>
          </div>

          <!-- KPI Card 3: Tốc độ di chuyển tàu (Gauge 0 - 15 km/h) -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-4 shadow-sm flex flex-col justify-between relative overflow-hidden group">
            <div class="absolute -right-4 -bottom-4 w-24 h-24 bg-blue-500/10 rounded-full blur-xl pointer-events-none"></div>
            <div class="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span class="font-headline font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-blue-400 text-[18px]">speed</span> TỐC ĐỘ DI CHUYỂN TÀU (SOG)
              </span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold">VÙNG CẮT TỐI ƯU</span>
            </div>
            <div class="my-1">
              <div class="flex items-baseline gap-2">
                <span class="font-mono font-bold text-3xl md:text-4xl text-white tabular-nums" id="val-boat-speed">2.8</span>
                <span class="font-headline text-slate-300 text-sm font-semibold">km/h</span>
                <span class="text-xs text-slate-400 font-mono ml-2">(1.5 kts · SOG RTK)</span>
              </div>
              <!-- Visual Speed Gauge Bar with Optimal Zone (2.0 - 4.0 km/h) -->
              <div class="mt-2.5">
                <div class="flex justify-between text-[10px] font-mono mb-1">
                  <span class="text-slate-400">0 km/h</span>
                  <span class="text-emerald-400 font-bold">Tối ưu: 2.0 - 4.0 km/h</span>
                  <span class="text-slate-400">15 km/h</span>
                </div>
                <div class="w-full bg-slate-700/80 h-2.5 rounded-full overflow-hidden relative flex">
                  <!-- Low zone 0 - 2.0 -->
                  <div class="bg-slate-600 h-full" style="width: 13.3%;"></div>
                  <!-- Optimal zone 2.0 - 4.0 -->
                  <div class="bg-emerald-500 h-full relative" style="width: 13.3%;">
                    <!-- Marker for 2.8 km/h -->
                    <div class="absolute top-0 bottom-0 w-1.5 bg-white shadow-xs rounded-full" style="left: 40%;"></div>
                  </div>
                  <!-- High zone 4.0 - 15.0 -->
                  <div class="bg-slate-600 h-full flex-1"></div>
                </div>
              </div>
            </div>
            <div class="mt-2 pt-2 border-t border-[#334155] flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span class="text-emerald-400 font-semibold">✓ Đạt hiệu suất cắt cao nhất</span>
              <span>Góc bẻ lái: 0.0°</span>
            </div>
          </div>

        </div>

        <!-- HÀNG 2: TRẠNG THÁI CƠ CẤU CÔNG TÁC & AN TOÀN (3 STATUS CARDS) -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          
          <!-- Status Card 1: Hệ thống Cắt (Có cắt hay không) -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between pb-2 border-b border-[#334155] mb-2.5">
                <span class="font-headline font-bold text-xs uppercase text-slate-200 flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-amber-400 text-[18px]">content_cut</span> HỆ THỐNG CẮT SƠ BỘ
                </span>
                <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 border border-emerald-500/50 text-emerald-400" id="status-cutter">CÓ CẮT (ON)</span>
              </div>
              <div class="space-y-2 text-xs font-mono">
                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Tốc độ vòng quay:</span>
                  <span class="font-bold text-white text-sm tabular-nums" id="val-cutter-rpm">450 RPM</span>
                </div>
                <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-amber-400 h-full rounded-full" style="width: 75%;"></div>
                </div>
                <div class="flex justify-between text-[11px] text-slate-400">
                  <span>Dòng tải: <strong class="text-slate-200">3.4 A (85W)</strong></span>
                  <span>Nhiệt độ dao: <strong class="text-emerald-400">41.2°C</strong></span>
                </div>
              </div>
            </div>
            <div class="mt-3 pt-2.5 border-t border-[#334155]">
              <button onclick="toggleCutter()" id="btn-cutter-toggle" class="w-full py-2 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 font-headline text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-98">
                <span class="material-symbols-outlined text-[16px]">power_settings_new</span>
                <span>ĐẢO TRẠNG THÁI CẮT (ON / OFF)</span>
              </button>
            </div>
          </div>

          <!-- Status Card 2: Hệ thống Ép tại chỗ (Có ép trên thuyền không) -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between pb-2 border-b border-[#334155] mb-2.5">
                <span class="font-headline font-bold text-xs uppercase text-slate-200 flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-teal-400 text-[18px]">compress</span> HỆ THỐNG ÉP TÁCH NƯỚC TẠI CHỖ
                </span>
                <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-950 border border-teal-500/50 text-teal-300" id="status-press">CÓ ÉP (ĐANG NÉN)</span>
              </div>
              <div class="space-y-2 text-xs font-mono">
                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Lực ép thủy lực:</span>
                  <span class="font-bold text-teal-300 text-sm tabular-nums" id="val-hydraulic-press">165 bar</span>
                </div>
                <!-- Bar chart showing pressure vs max 200 bar -->
                <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                  <div class="bg-teal-400 h-full rounded-full transition-all" style="width: 82.5%;"></div>
                </div>
                <div class="flex justify-between text-[11px] text-slate-400">
                  <span>Tách nước: <strong class="text-teal-400 font-semibold">-42.5% thể tích</strong></span>
                  <span>Dòng ép: <strong class="text-slate-200">5.8 A</strong></span>
                </div>
              </div>
            </div>
            <div class="mt-3 pt-2.5 border-t border-[#334155]">
              <button onclick="togglePress()" id="btn-press-toggle" class="w-full py-2 px-3 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/50 text-teal-300 font-headline text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-98">
                <span class="material-symbols-outlined text-[16px]">tune</span>
                <span>ĐẢO TRẠNG THÁI ÉP (ON / OFF)</span>
              </button>
            </div>
          </div>

          <!-- Status Card 3: Giám sát Rác lẫn (Có rác lẫn không) -->
          <div class="bg-[#1E293B] border border-amber-500/40 rounded-xl p-3.5 shadow-sm flex flex-col justify-between relative" id="box-debris-monitor">
            <div>
              <div class="flex items-center justify-between pb-2 border-b border-[#334155] mb-2.5">
                <span class="font-headline font-bold text-xs uppercase text-slate-200 flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-purple-400 text-[18px]">recycling</span> GIÁM SÁT RÁC LẪN (AI VISION)
                </span>
                <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950 border border-amber-500/60 text-amber-300 animate-pulse" id="alert-debris-badge">
                  CÓ LẪN 5.2% RÁC
                </span>
              </div>
              <div class="space-y-2">
                <div class="text-[11px] text-amber-200 font-mono flex items-center gap-1.5 bg-amber-950/40 border border-amber-500/30 p-2 rounded">
                  <span class="material-symbols-outlined text-[16px] text-amber-400 shrink-0">warning</span>
                  <span>Phát hiện rác vô cơ (túi nilon, chai nhựa PET). Răng lược tách rác đang chạy.</span>
                </div>
                <!-- Dual-color bar: Clean hyacinth vs Foreign Debris -->
                <div class="space-y-1">
                  <div class="flex justify-between text-[10px] font-mono">
                    <span class="text-emerald-400 font-bold">🌿 Bèo sạch: 94.8%</span>
                    <span class="text-purple-400 font-bold">🗑️ Rác vô cơ: 5.2%</span>
                  </div>
                  <div class="w-full bg-slate-700 h-2 rounded-full overflow-hidden flex">
                    <div class="bg-emerald-500 h-full" style="width: 94.8%;" title="Bèo sạch: 94.8%"></div>
                    <div class="bg-purple-500 h-full" style="width: 5.2%;" title="Rác vô cơ: 5.2%"></div>
                  </div>
                </div>
              </div>
            </div>
            <div class="mt-3 pt-2.5 border-t border-[#334155]">
              <button onclick="confirmDebrisCleared()" id="btn-confirm-debris" class="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-headline text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-98">
                <span class="material-symbols-outlined text-[16px]">check_circle</span>
                <span>XÁC NHẬN ĐÃ XỬ LÝ RÁC (RESET)</span>
              </button>
            </div>
          </div>

        </div>

        <!-- HÀNG 3: CAMERA AI MŨI TÀU (YOLO11) & ĐIỀU KHIỂN BĂNG TẢI + CHÂN VỊT -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          
          <!-- Camera AI Mũi Tàu YOLO11 (6 cols) -->
          <div class="lg:col-span-6 bg-[#1E293B] border border-[#334155] rounded-xl p-3 flex flex-col shadow-sm">
            <div class="flex items-center justify-between mb-2 pb-1 border-b border-[#334155]">
              <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-cyan-400 text-[18px]">smart_toy</span>
                <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Camera Thị Giác AI Mũi Tàu (YOLO11 Nhận Diện Sinh Khối)</h3>
              </div>
              <div class="flex items-center gap-2">
                <button onclick="toggleBBox()" class="px-2 py-0.5 rounded bg-slate-700 text-slate-200 text-[10px] font-mono font-bold" id="txt-bbox">BBOX: BẬT</button>
                <div class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-950/70 text-red-300 text-[10px] font-bold">
                  <span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                  <span>AI LIVE</span>
                </div>
              </div>
            </div>
            <div class="relative w-full h-48 rounded-lg overflow-hidden border border-[#334155] bg-slate-900">
              <img alt="Camera AI nhận diện lục bình" class="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCYuRophuByn6R_qk09BgMEZfw6nzp_SKuiiDIKvCs9wJdcre424iZpBm11Ti9KeAM13jqNahsWByWPL2v534rfj_Fs9kJp-AGTuib2IZ4QDBf5lE2o5PglwIShKQsNT8uWV2RFVyl7mrmy1hPWh_i27DEDlPhU1U9ARJrWA9GQq3W3FKNDK80iqwWSdH2pHHh1okYwhv13lpcDaLibOPIQhsR1-vDdUfMpyTv_M_fK">
              <div id="bbox-hyacinth" class="absolute border-2 border-emerald-400 bg-emerald-500/20 top-10 left-1/4 w-44 h-24 rounded-xs pointer-events-none flex items-start">
                <span class="bg-emerald-600 text-white font-mono text-[9px] font-bold px-1 rounded-xs">Water Hyacinth: 94.2%</span>
              </div>
              <div id="bbox-debris" class="absolute border-2 border-amber-400 bg-amber-500/20 top-8 right-12 w-20 h-16 rounded-xs pointer-events-none flex items-start">
                <span class="bg-amber-600 text-white font-mono text-[9px] font-bold px-1 rounded-xs">Obstacle/Debris: 88.5%</span>
              </div>
              <div class="absolute bottom-2 left-2 bg-black/75 backdrop-blur-xs text-white px-2 py-0.5 rounded text-[10px] font-mono flex items-center gap-2">
                <span>CAM-01 FRONT [YOLO11x]</span>
                <span class="text-emerald-400">Detection: OK</span>
              </div>
              <div class="absolute bottom-2 right-2 bg-black/75 backdrop-blur-xs text-white px-2 py-0.5 rounded text-[10px] font-mono">
                Độ phủ mặt nước: <span class="text-amber-300 font-bold">~72% bèo</span>
              </div>
            </div>
          </div>

          <!-- Băng tải vớt & Điều khiển động cơ chân vịt (6 cols) -->
          <div class="lg:col-span-6 bg-[#1E293B] border border-[#334155] rounded-xl p-3 flex flex-col justify-between shadow-sm">
            <div class="flex items-center justify-between mb-2 pb-1 border-b border-[#334155]">
              <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-emerald-400 text-[18px]">conveyor_belt</span>
                <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Động Cơ Đẩy &amp; Băng Tải Thu Gom Lục Bình</h3>
              </div>
              <div class="flex items-center bg-slate-900 border border-[#334155] p-0.5 rounded-lg gap-1 text-[10px]">
                <button onclick="setMode('MANUAL')" id="mode-manual" class="px-2 py-0.5 rounded font-semibold text-slate-400">MANUAL</button>
                <button onclick="setMode('AUTO')" id="mode-auto" class="px-2 py-0.5 rounded font-bold bg-emerald-600 text-white shadow-xs">TỰ HÀNH (AUTO)</button>
                <button onclick="setMode('RTB')" id="mode-rtb" class="px-2 py-0.5 rounded font-semibold text-slate-400">VỀ TRẠM (RTB)</button>
              </div>
            </div>

            <!-- Motors Dual PWM Controls -->
            <div class="grid grid-cols-2 gap-2.5 mb-2">
              <div class="p-2.5 rounded-lg bg-slate-900/80 border border-[#334155] flex flex-col gap-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-medium text-slate-300 flex items-center gap-1">
                    <span class="material-symbols-outlined text-[15px] text-cyan-400">propeller</span> Trái (Port)
                  </span>
                  <span class="font-mono font-bold text-cyan-300 text-xs" id="val-motor-l">+180 PWM</span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden mt-0.5">
                  <div class="h-full bg-cyan-500 rounded-full" id="bar-motor-l" style="width: 70%"></div>
                </div>
                <div class="text-[10px] text-slate-400 font-mono flex justify-between">
                  <span>1,240 RPM</span>
                  <span class="text-emerald-400 font-semibold">Bình thường</span>
                </div>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-900/80 border border-[#334155] flex flex-col gap-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-medium text-slate-300 flex items-center gap-1">
                    <span class="material-symbols-outlined text-[15px] text-teal-400">propeller</span> Phải (Starboard)
                  </span>
                  <span class="font-mono font-bold text-teal-300 text-xs" id="val-motor-r">+180 PWM</span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden mt-0.5">
                  <div class="h-full bg-teal-500 rounded-full" id="bar-motor-r" style="width: 70%"></div>
                </div>
                <div class="text-[10px] text-slate-400 font-mono flex justify-between">
                  <span>1,160 RPM</span>
                  <span class="text-slate-300 font-semibold">Lệch: 0°</span>
                </div>
              </div>
            </div>

            <!-- Conveyor Belt Controls & Stats (MANDATORY SAFETY 2) -->
            <div class="p-2.5 rounded-lg bg-slate-900/90 border border-emerald-500/40 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <span class="material-symbols-outlined text-[18px]">conveyor_belt</span>
                </div>
                <div>
                  <div class="font-headline font-bold text-xs text-emerald-400" id="txt-conveyor-status">Băng Tải Thu Gom: ĐANG CHẠY</div>
                  <div class="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                    <span>Dòng tải: <strong class="text-white" id="val-conveyor-current">6.4 A (&lt; 12A ĐỊNH MỨC)</strong></span>
                    <span>|</span>
                    <span>Áp suất: <strong class="text-white">148 bar</strong></span>
                  </div>
                </div>
              </div>
              <button onclick="toggleConveyor()" id="btn-conveyor-toggle" class="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-headline text-[11px] font-bold shadow-xs transition-all cursor-pointer">
                ĐẢO BĂNG TẢI
              </button>
            </div>
          </div>

        </div>

      </div>
`;

// Tab 2: SỨC KHỎE THIẾT BỊ & BẢO TRÌ (tab-health)
const tab2_health_html = `
      <!-- ========================================================================== -->
      <!-- TAB 2: SỨC KHỎE THIẾT BỊ & BẢO TRÌ (DASHBOARD UI/UX SPEC: tab-health)       -->
      <!-- ========================================================================== -->
      <div id="page-tab-health" class="tab-content hidden flex flex-col gap-3.5">
        
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          
          <!-- CỘT TRÁI (65% CHIỀU RỘNG / 8 COLS LG) - BIỂU ĐỒ XU HƯỚNG THỜI GIAN THỰC -->
          <div class="lg:col-span-8 flex flex-col gap-3.5">
            
            <!-- 1. Dòng tiêu thụ Motor (Ampe) Line Chart -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col gap-2">
              <div class="flex items-center justify-between pb-1.5 border-b border-[#334155]">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-amber-400 text-[18px]">electric_meter</span>
                  <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Dòng Tiêu Thụ Motor (Ampe) — Cập Nhật Thời Gian Thực</h3>
                </div>
                <div class="flex items-center gap-3 font-mono text-[10px]">
                  <span class="flex items-center gap-1 text-emerald-400"><span class="w-2 h-2 rounded-full bg-emerald-400"></span> Motor Cắt: 24.0 A</span>
                  <span class="flex items-center gap-1 text-teal-400"><span class="w-2 h-2 rounded-full bg-teal-400"></span> Motor Ép: 38.5 A</span>
                  <span class="flex items-center gap-1 text-red-400 font-bold"><span class="w-3 h-0.5 bg-red-500"></span> Ngưỡng ngắt: 45.0 A</span>
                </div>
              </div>
              <!-- Realtime SVG Sparkline Chart -->
              <div class="h-36 w-full bg-slate-900/90 rounded-lg border border-[#334155] p-2 relative overflow-hidden flex flex-col justify-between">
                <svg class="w-full h-full" viewBox="0 0 500 100" preserveAspectRatio="none">
                  <!-- Overcurrent Limit Line (45A at y=20) -->
                  <line x1="0" y1="20" x2="500" y2="20" stroke="#EF4444" stroke-width="1.2" stroke-dasharray="4 3"></line>
                  <text x="440" y="16" fill="#EF4444" font-family="monospace" font-size="8" font-weight="bold">LIMIT: 45A</text>
                  <!-- Motor Ép (38.5A wave) -->
                  <path d="M 0,45 Q 50,42 100,48 T 200,43 T 300,46 T 400,41 T 500,44" fill="none" stroke="#14B8A6" stroke-width="2"></path>
                  <!-- Motor Cắt (24.0A wave) -->
                  <path d="M 0,70 Q 50,68 100,72 T 200,69 T 300,71 T 400,67 T 500,69" fill="none" stroke="#10B981" stroke-width="2"></path>
                </svg>
                <div class="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>-60 giây</span>
                  <span>-40 giây</span>
                  <span>-20 giây</span>
                  <span class="text-emerald-400">Hiện tại</span>
                </div>
              </div>
            </div>

            <!-- 2. Nhiệt Độ Động Cơ & Dầu Thủy Lực (°C) Line Chart -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col gap-2">
              <div class="flex items-center justify-between pb-1.5 border-b border-[#334155]">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-rose-400 text-[18px]">thermostat</span>
                  <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Biểu Đồ Kép: Nhiệt Độ Động Cơ &amp; Dầu Thủy Lực (°C)</h3>
                </div>
                <div class="flex items-center gap-3 font-mono text-[10px]">
                  <span class="text-rose-400 font-bold">● Vỏ Động cơ: 62.0°C</span>
                  <span class="text-amber-400 font-bold">● Dầu Thủy lực: 54.0°C</span>
                  <span class="text-slate-400">Ngưỡng max: 75°C</span>
                </div>
              </div>
              <div class="h-32 w-full bg-slate-900/90 rounded-lg border border-[#334155] p-2 relative flex flex-col justify-between">
                <svg class="w-full h-full" viewBox="0 0 500 80" preserveAspectRatio="none">
                  <line x1="0" y1="15" x2="500" y2="15" stroke="#EF4444" stroke-width="1" stroke-dasharray="3 3"></line>
                  <!-- Engine Temp curve -->
                  <path d="M 0,40 Q 80,38 160,41 T 320,39 T 500,38" fill="none" stroke="#F43F5E" stroke-width="2"></path>
                  <!-- Oil Temp curve -->
                  <path d="M 0,55 Q 80,53 160,56 T 320,54 T 500,53" fill="none" stroke="#F59E0B" stroke-width="2"></path>
                </svg>
                <div class="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>T-30m</span>
                  <span>T-20m</span>
                  <span>T-10m</span>
                  <span class="text-rose-400 font-bold">Hiện tại: 62.0°C / 54.0°C</span>
                </div>
              </div>
            </div>

            <!-- 3. Áp Suất Dầu Thủy Lực (Bar) Gauges -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3 shadow-sm flex items-center justify-between">
                <div>
                  <span class="text-[10px] font-headline font-bold text-slate-400 uppercase">Áp suất buồng ép trục vít</span>
                  <div class="font-mono font-bold text-2xl text-teal-300 mt-1 tabular-nums">165 bar</div>
                  <span class="text-[9px] text-slate-400 font-mono">Định mức an toàn: 150 - 180 bar</span>
                </div>
                <div class="w-14 h-14 rounded-full border-4 border-teal-500/30 border-t-teal-400 flex items-center justify-center font-mono text-xs font-bold text-white">
                  82%
                </div>
              </div>
              <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3 shadow-sm flex items-center justify-between">
                <div>
                  <span class="text-[10px] font-headline font-bold text-slate-400 uppercase">Áp suất thủy lực băng tải vớt</span>
                  <div class="font-mono font-bold text-2xl text-cyan-300 mt-1 tabular-nums">148 bar</div>
                  <span class="text-[9px] text-slate-400 font-mono">Định mức an toàn: 130 - 160 bar</span>
                </div>
                <div class="w-14 h-14 rounded-full border-4 border-cyan-500/30 border-t-cyan-400 flex items-center justify-center font-mono text-xs font-bold text-white">
                  74%
                </div>
              </div>
            </div>

          </div>

          <!-- CỘT PHẢI (35% CHIỀU RỘNG / 4 COLS LG) - CHỈ SỐ CƠ KHÍ & NHẬT KÝ LỖI -->
          <div class="lg:col-span-4 flex flex-col gap-3.5">
            
            <!-- 1. Độ rung Motor (mm/s ISO 10816) -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] mb-2">
                  <span class="font-headline font-bold text-xs uppercase text-slate-200 flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-cyan-400 text-[18px]">vibration</span> ĐỘ RUNG MOTOR (ISO 10816)
                  </span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 border border-emerald-500/50 text-emerald-400">CẤP A AN TOÀN</span>
                </div>
                <div class="flex items-baseline justify-between mb-2">
                  <span class="font-mono font-bold text-2xl text-emerald-400 tabular-nums">2.1 mm/s</span>
                  <span class="text-[10px] font-mono text-slate-400">Ngưỡng cảnh báo: 4.5 mm/s</span>
                </div>
                <!-- 3-Zone Bar (Green < 2.8 | Amber 2.8-4.5 | Red > 4.5) -->
                <div class="space-y-1">
                  <div class="w-full bg-slate-700 h-2.5 rounded-full overflow-hidden flex relative">
                    <div class="bg-emerald-500 h-full" style="width: 40%;" title="Cấp A: 0-2.8"></div>
                    <div class="bg-amber-500 h-full" style="width: 30%;" title="Cấp B: 2.8-4.5"></div>
                    <div class="bg-rose-500 h-full" style="width: 30%;" title="Cấp C/D: >4.5"></div>
                    <!-- Indicator pin -->
                    <div class="absolute top-0 bottom-0 w-1.5 bg-white shadow-xs rounded-full" style="left: 30%;"></div>
                  </div>
                  <div class="flex justify-between text-[9px] font-mono text-slate-400">
                    <span>0 mm/s (Êm)</span>
                    <span class="text-emerald-400 font-semibold">2.1 (Hiện tại)</span>
                    <span>7.0 mm/s (Rung)</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 2. Tiếng ồn Motor (dB) -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] mb-2">
                  <span class="font-headline font-bold text-xs uppercase text-slate-200 flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-blue-400 text-[18px]">volume_up</span> TIẾNG ỒN ÂM HỌC MOTOR
                  </span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 border border-emerald-500/50 text-emerald-400">ĐẠT CHUẨN</span>
                </div>
                <div class="flex items-baseline justify-between mb-2">
                  <span class="font-mono font-bold text-2xl text-white tabular-nums">76 dB(A)</span>
                  <span class="text-[10px] font-mono text-slate-400">Tiêu chuẩn hàng hải: &lt; 82 dB</span>
                </div>
                <div class="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div class="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full" style="width: 65%;"></div>
                </div>
                <div class="text-[10px] font-mono text-slate-400 mt-2 flex justify-between">
                  <span>Chẩn đoán cơ khí:</span>
                  <span class="text-emerald-400 font-semibold">✓ Ổ bi êm dịu, không rơ lắc</span>
                </div>
              </div>
            </div>

            <!-- 3. Bảng Các Hỏng Hóc (Fault Logs) -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col flex-1">
              <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] mb-2">
                <span class="font-headline font-bold text-xs uppercase text-slate-200 flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-rose-400 text-[18px]">report_problem</span> NHẬT KÝ SỰ CỐ &amp; HỎNG HÓC
                </span>
                <span class="text-[10px] font-mono text-slate-400">4 BẢN GHI GẦN NHẤT</span>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs font-mono">
                  <thead class="text-[10px] text-slate-400 border-b border-[#334155]">
                    <tr>
                      <th class="py-1">Giờ</th>
                      <th class="py-1">Mã</th>
                      <th class="py-1">Thiết bị</th>
                      <th class="py-1">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#334155] text-[11px]">
                    <tr>
                      <td class="py-1.5 text-slate-400">15:12</td>
                      <td class="py-1.5 font-bold text-amber-400">W-102</td>
                      <td class="py-1.5 text-slate-200">Băng tải ép</td>
                      <td class="py-1.5"><span class="px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 text-[9px]">Cảnh báo</span></td>
                    </tr>
                    <tr>
                      <td class="py-1.5 text-slate-400">14:35</td>
                      <td class="py-1.5 font-bold text-emerald-400">E-04</td>
                      <td class="py-1.5 text-slate-200">Dao băm cắt</td>
                      <td class="py-1.5"><span class="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 text-[9px]">Đã khắc phục</span></td>
                    </tr>
                    <tr>
                      <td class="py-1.5 text-slate-400">13:10</td>
                      <td class="py-1.5 font-bold text-blue-400">I-08</td>
                      <td class="py-1.5 text-slate-200">Radar AIS</td>
                      <td class="py-1.5"><span class="px-1.5 py-0.2 rounded bg-blue-950 text-blue-300 text-[9px]">Đã né tàu</span></td>
                    </tr>
                    <tr>
                      <td class="py-1.5 text-slate-400">11:45</td>
                      <td class="py-1.5 font-bold text-slate-300">W-201</td>
                      <td class="py-1.5 text-slate-200">Loadcell</td>
                      <td class="py-1.5"><span class="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[9px]">Đã nén -42%</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

          </div>

        </div>

      </div>
`;

// Tab 3: MÔI TRƯỜNG & AN TOÀN HÀNG HẢI (tab-environment)
const tab3_environment_html = `
      <!-- ========================================================================== -->
      <!-- TAB 3: MÔI TRƯỜNG & AN TOÀN HÀNG HẢI (UI/UX SPEC: tab-environment)        -->
      <!-- ========================================================================== -->
      <div id="page-tab-environment" class="tab-content hidden flex flex-col gap-3.5">
        
        <!-- NHÓM 1: KHÍ TƯỢNG, THỦY VĂN & AN TOÀN HÀNG HẢI (4 CARDS) -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          
          <!-- Card 1: Thời tiết -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] text-xs">
              <span class="font-headline font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <span class="material-symbols-outlined text-amber-400 text-[18px]">wb_sunny</span> THỜI TIẾT KHÍ TƯỢNG
              </span>
              <span class="text-[10px] font-mono text-emerald-400 font-bold">NẮNG NHẸ</span>
            </div>
            <div class="my-2 flex items-center justify-between">
              <div>
                <div class="font-mono font-bold text-3xl text-white tabular-nums">32.5°C</div>
                <span class="text-[11px] text-slate-400 font-mono">Độ ẩm: 68% · 1012 hPa</span>
              </div>
              <span class="material-symbols-outlined text-4xl text-amber-400">wb_sunny</span>
            </div>
            <div class="pt-2 border-t border-[#334155] text-[10px] font-mono text-slate-400 flex justify-between">
              <span>Tầm nhìn xa: &gt; 10 km</span>
              <span class="text-emerald-400">Thuận lợi vớt bèo</span>
            </div>
          </div>

          <!-- Card 2: Sức gió & Hướng gió -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] text-xs">
              <span class="font-headline font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sky-400 text-[18px]">air</span> SỨC GIÓ &amp; HƯỚNG GIÓ
              </span>
              <span class="text-[10px] font-mono text-sky-400 font-bold">CẤP 2 (3.4 m/s)</span>
            </div>
            <div class="my-2 flex items-center justify-between">
              <div>
                <div class="font-mono font-bold text-2xl text-white tabular-nums">Đông Nam (SE)</div>
                <span class="text-[11px] text-slate-400 font-mono">Vận tốc gió: 3.4 m/s (12.2 km/h)</span>
              </div>
              <!-- Small compass visual -->
              <div class="w-10 h-10 rounded-full border-2 border-dashed border-sky-400/50 flex items-center justify-center relative">
                <span class="material-symbols-outlined text-sky-400 text-[20px] transform rotate-45">navigation</span>
              </div>
            </div>
            <div class="pt-2 border-t border-[#334155] text-[10px] font-mono text-slate-400 flex justify-between">
              <span>Độ dạt do gió: 0.08 m/s</span>
              <span class="text-sky-400">Sóng gợn nhẹ</span>
            </div>
          </div>

          <!-- Card 3: Lưu lượng & Tốc độ dòng chảy -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] text-xs">
              <span class="font-headline font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <span class="material-symbols-outlined text-blue-400 text-[18px]">waves</span> DÒNG CHẢY SÔNG
              </span>
              <span class="text-[10px] font-mono text-amber-400 font-bold">NGƯỢC DÒNG</span>
            </div>
            <div class="my-2 flex items-center justify-between">
              <div>
                <div class="font-mono font-bold text-2xl text-white tabular-nums">0.8 m/s</div>
                <span class="text-[11px] text-slate-400 font-mono">Lưu lượng Q: 145.0 m³/s</span>
              </div>
              <span class="material-symbols-outlined text-3xl text-blue-400">south_east</span>
            </div>
            <div class="pt-2 border-t border-[#334155] text-[10px] font-mono text-slate-400 flex justify-between">
              <span>Triều rút: -0.15 m/h</span>
              <span class="text-amber-400 font-semibold">Tăng công suất băm cắt</span>
            </div>
          </div>

          <!-- Card 4: An toàn hàng hải (Có tàu qua lại không) -->
          <div class="bg-[#1E293B] border border-amber-500/50 rounded-xl p-3.5 shadow-sm flex flex-col justify-between animate-pulse">
            <div class="flex items-center justify-between pb-1.5 border-b border-[#334155] text-xs">
              <span class="font-headline font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <span class="material-symbols-outlined text-amber-400 text-[18px]">radar</span> RADAR AN TOÀN LUỒNG
              </span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950 text-amber-300">CÓ TÀU LẠI GẦN</span>
            </div>
            <div class="my-2 flex items-center justify-between">
              <div>
                <div class="font-mono font-bold text-2xl text-amber-400 tabular-nums">180 m</div>
                <span class="text-[11px] text-white font-semibold">Sà lan cát 500T (6 km/h)</span>
              </div>
              <!-- Radar circle simulation -->
              <div class="w-11 h-11 rounded-full border border-amber-400/60 bg-amber-950/40 relative flex items-center justify-center">
                <div class="w-6 h-6 rounded-full border border-amber-400/40"></div>
                <div class="w-1.5 h-1.5 rounded-full bg-cyan-400 absolute center"></div>
                <!-- Target blip -->
                <div class="w-2 h-2 rounded-full bg-amber-400 animate-ping absolute top-1 right-2"></div>
              </div>
            </div>
            <div class="pt-2 border-t border-[#334155] text-[10px] font-mono text-slate-300 flex justify-between">
              <span>Khoảng cách an toàn: &gt; 50m</span>
              <span class="text-amber-400 font-bold">Lệch phải né tàu</span>
            </div>
          </div>

        </div>

        <!-- NHÓM 2: CHỈ SỐ CHẤT LƯỢNG NƯỚC (QCVN 08:2023/BTNMT) -->
        <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col gap-3">
          <div class="flex items-center justify-between pb-2 border-b border-[#334155]">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-teal-400 text-[20px]">biotech</span>
              <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Chỉ Số Chất Lượng Nước Quan Trắc Thực Địa (QCVN 08:2023/BTNMT)</h3>
            </div>
            <span class="text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1">
              <span class="w-2 h-2 rounded-full bg-emerald-400"></span> ĐẠT TIÊU CHUẨN NƯỚC MẶT LOẠI B1
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            
            <!-- 1. Độ pH -->
            <div class="p-3 rounded-lg bg-slate-900/80 border border-[#334155] flex flex-col justify-between">
              <div class="flex justify-between items-center text-xs">
                <span class="text-slate-400 font-medium">Độ pH</span>
                <span class="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 text-[10px] font-mono font-bold">CHUẨN</span>
              </div>
              <div class="font-mono font-bold text-2xl text-emerald-400 my-1 tabular-nums">7.1</div>
              <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1">
                <div class="bg-emerald-500 h-full rounded-full" style="width: 50.7%;"></div>
              </div>
              <span class="text-[10px] text-slate-400 font-mono mt-1">Chuẩn an toàn: 6.5 - 8.5</span>
            </div>

            <!-- 2. Oxy hòa tan (DO) -->
            <div class="p-3 rounded-lg bg-slate-900/80 border border-[#334155] flex flex-col justify-between">
              <div class="flex justify-between items-center text-xs">
                <span class="text-slate-400 font-medium">Oxy hòa tan (DO)</span>
                <span class="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 text-[10px] font-mono font-bold">ĐẠT</span>
              </div>
              <div class="font-mono font-bold text-2xl text-cyan-400 my-1 tabular-nums">5.4 <span class="text-xs font-normal text-slate-400">mg/L</span></div>
              <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1">
                <div class="bg-cyan-500 h-full rounded-full" style="width: 67.5%;"></div>
              </div>
              <span class="text-[10px] text-slate-400 font-mono mt-1">Chuẩn sinh thái: &ge; 4.0 mg/L</span>
            </div>

            <!-- 3. Nhu cầu Oxy hóa học (COD) / CO -->
            <div class="p-3 rounded-lg bg-slate-900/80 border border-[#334155] flex flex-col justify-between">
              <div class="flex justify-between items-center text-xs">
                <span class="text-slate-400 font-medium">COD / Khí CO</span>
                <span class="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 text-[10px] font-mono font-bold">AN TOÀN</span>
              </div>
              <div class="font-mono font-bold text-2xl text-teal-400 my-1 tabular-nums">18.2 <span class="text-xs font-normal text-slate-400">mg/L</span></div>
              <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1">
                <div class="bg-teal-500 h-full rounded-full" style="width: 60.6%;"></div>
              </div>
              <span class="text-[10px] text-slate-400 font-mono mt-1">Ngưỡng tối đa: &le; 20.0 mg/L</span>
            </div>

            <!-- 4. Độ đục (NTU) & Nhiệt độ nước -->
            <div class="p-3 rounded-lg bg-slate-900/80 border border-[#334155] flex flex-col justify-between">
              <div class="flex justify-between items-center text-xs">
                <span class="text-slate-400 font-medium">Độ đục &amp; Nhiệt độ nước</span>
                <span class="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">BÌNH THƯỜNG</span>
              </div>
              <div class="font-mono font-bold text-2xl text-white my-1 tabular-nums">42 <span class="text-xs font-normal text-slate-400">NTU</span> · 28.6°C</div>
              <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1">
                <div class="bg-blue-400 h-full rounded-full" style="width: 42%;"></div>
              </div>
              <span class="text-[10px] text-slate-400 font-mono mt-1">Sau khi vớt bèo: -18% TSS</span>
            </div>

          </div>
        </div>

      </div>
`;

// Tab 4: BẢN ĐỒ, DỰ BÁO & RA QUYẾT ĐỊNH (tab-ai-decision)
const tab4_ai_decision_html = `
      <!-- ========================================================================== -->
      <!-- TAB 4: BẢN ĐỒ, DỰ BÁO & RA QUYẾT ĐỊNH (SPEC: tab-ai-decision)               -->
      <!-- ========================================================================== -->
      <div id="page-tab-ai-decision" class="tab-content hidden flex flex-col gap-3.5">
        
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          
          <!-- NỬA TRÁI (50% CHIỀU RỘNG) - BẢN ĐỒ ĐỊNH VỊ & VÙNG LỤC BÌNH (INTERACTIVE MAP) -->
          <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col justify-between">
            <div class="flex items-center justify-between pb-2 border-b border-[#334155] mb-2">
              <div class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-cyan-400 text-[18px]">satellite_alt</span>
                <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Hải Đồ GIS Sông Vệ Tinh &amp; Dự Báo Dòng Trôi Lục Bình</h3>
              </div>
              <span class="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/50 text-cyan-300 font-mono text-[10px] font-bold">RTK: ±2.5cm</span>
            </div>
            
            <!-- Map Viewport Container -->
            <div class="relative w-full h-80 rounded-lg bg-[#0b1320] border border-[#334155] overflow-hidden">
              <svg id="svg-map-rtk" class="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 320" preserveAspectRatio="none">
                <defs>
                  <pattern height="30" id="gis-grid-spec" patternUnits="userSpaceOnUse" width="30">
                    <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#1e293b" stroke-width="0.5"></path>
                  </pattern>
                </defs>
                <rect fill="#0b1320" height="100%" width="100%"></rect>
                <rect fill="url(#gis-grid-spec)" height="100%" width="100%"></rect>
                
                <!-- Waterway Corridor: Kênh Nhiêu Lộc - Thị Nghè -->
                <path d="M 50,160 C 180,120 280,80 400,100 C 540,120 680,200 810,220" fill="none" stroke="#082f49" stroke-width="80" stroke-linecap="round" stroke-linejoin="round"></path>
                <path d="M 50,160 C 180,120 280,80 400,100 C 540,120 680,200 810,220" fill="none" stroke="#0284c7" stroke-width="50" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"></path>
                
                <!-- Hyacinth Heatmap drift overlay (Tây Bắc) -->
                <ellipse cx="280" cy="110" rx="90" ry="30" fill="#10B981" fill-opacity="0.35" transform="rotate(-15 280 110)"></ellipse>
                <text x="230" y="115" fill="#34D399" font-family="Space Grotesk" font-size="11" font-weight="bold">VÙNG BÈO DỒN Ứ (+380kg)</text>
                
                <!-- Geofence Boundaries -->
                <path d="M 50,110 C 180,70 280,30 400,50 C 540,70 680,150 810,170" fill="none" stroke="#f59e0b" stroke-dasharray="6 4" stroke-width="1.5" opacity="0.8"></path>
                <path d="M 50,210 C 180,170 280,130 400,150 C 540,170 680,250 810,270" fill="none" stroke="#f59e0b" stroke-dasharray="6 4" stroke-width="1.5" opacity="0.8"></path>
                
                <!-- Cleaned Water Path (Green) -->
                <path d="M 60,160 L 180,130 L 280,95 L 360,98" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 3"></path>
                
                <!-- Unloading Station Marker: Bến số 2 -->
                <circle cx="750" cy="220" r="10" fill="#EF4444" fill-opacity="0.2"></circle>
                <circle cx="750" cy="220" r="5" fill="#EF4444"></circle>
                <text x="700" y="245" fill="#F87171" font-family="Space Grotesk" font-size="11" font-weight="bold">BẾN XẢ SỐ 2 (1.2 km)</text>
                
                <!-- ASV Boat Marker (AQUAHARVEST-ASV-01) -->
                <g transform="translate(360, 98) rotate(45)">
                  <ellipse cx="0" cy="0" fill="#0284c7" rx="18" ry="9" stroke="#ffffff" stroke-width="2"></ellipse>
                  <polygon fill="#ffffff" points="16,0 10,-6 10,6"></polygon>
                  <circle class="animate-pulse" cx="0" cy="0" fill="none" r="26" stroke="#38bdf8" stroke-dasharray="2 2" stroke-width="1.2"></circle>
                </g>
                <text x="330" y="80" fill="#38bdf8" font-family="JetBrains Mono" font-size="11" font-weight="bold">ASV-01 (TÀU VỚT)</text>
              </svg>

              <!-- Map Legend Overlay -->
              <div class="absolute bottom-2 left-2 bg-slate-900/90 backdrop-blur-xs px-2.5 py-1.5 rounded-md text-[10px] flex items-center gap-3 border border-slate-700 text-slate-200">
                <div class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500"></span><span>Vệt đã làm sạch</span></div>
                <div class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-400/40"></span><span>Heatmap trôi dạt (TB)</span></div>
                <div class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500"></span><span>Bến xả Bến 2</span></div>
              </div>
            </div>
            
            <div class="mt-2.5 pt-2 border-t border-[#334155] flex items-center justify-between text-xs font-mono text-slate-300">
              <span>Tọa độ: <strong class="text-cyan-400">10.7769°N, 106.7009°E</strong></span>
              <span>Hướng trôi dạt: <strong class="text-emerald-400">Tây Bắc (315°)</strong></span>
            </div>
          </div>

          <!-- NỬA PHẢI (50% CHIỀU RỘNG) - MODULE DỰ BÁO & RA QUYẾT ĐỊNH (AI INSIGHTS) -->
          <div class="flex flex-col gap-3.5">
            
            <!-- 1. Khối Dự Báo (Predictive Cards) -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
              <div class="flex items-center justify-between pb-1.5 border-b border-[#334155]">
                <div class="flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-indigo-400 text-[18px]">insights</span>
                  <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Khối Dự Báo Thông Minh (AI Predictive Models)</h3>
                </div>
                <span class="px-2 py-0.5 rounded bg-indigo-950 border border-indigo-500/40 text-indigo-300 font-mono text-[10px] font-bold">MÔ HÌNH LSTM</span>
              </div>

              <div class="space-y-2">
                <!-- Dự báo 1: Đầy khoang -->
                <div class="p-2.5 rounded-lg bg-slate-900/80 border border-[#334155] flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <span class="material-symbols-outlined text-amber-400 text-[20px]">hourglass_top</span>
                    <div>
                      <div class="text-xs text-slate-200 font-semibold">Dự báo thời gian đầy khoang chứa</div>
                      <div class="text-[11px] text-slate-400">Khoang chứa sẽ đầy 100% sau <strong class="text-amber-400 font-mono text-sm">45 phút</strong> nữa</div>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono text-[10px] font-bold">Ở 2.4 Tấn/h</span>
                </div>

                <!-- Dự báo 2: Bảo trì vòng bi -->
                <div class="p-2.5 rounded-lg bg-slate-900/80 border border-[#334155] flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <span class="material-symbols-outlined text-cyan-400 text-[20px]">build_circle</span>
                    <div>
                      <div class="text-xs text-slate-200 font-semibold">Dự báo bảo trì vòng bi trục cắt</div>
                      <div class="text-[11px] text-slate-400">Cần bảo dưỡng sau <strong class="text-cyan-400 font-mono text-sm">48 giờ</strong> vận hành (theo xu hướng độ rung 2.1 mm/s)</div>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px] font-bold">BẢO TRÌ DỰ ĐOÁN</span>
                </div>

                <!-- Dự báo 3: Thời tiết ngắn hạn -->
                <div class="p-2.5 rounded-lg bg-slate-900/80 border border-[#334155] flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <span class="material-symbols-outlined text-blue-400 text-[20px]">rainy</span>
                    <div>
                      <div class="text-xs text-slate-200 font-semibold">Dự báo thời tiết ngắn hạn</div>
                      <div class="text-[11px] text-slate-400">Khả năng mưa rào trong <strong class="text-blue-400 font-mono text-sm">60 phút</strong> tới (Xác suất 72%, gió tăng 5.2 m/s)</div>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-blue-950 text-blue-300 font-mono text-[10px] font-bold">XÁC SUẤT 72%</span>
                </div>
              </div>
            </div>

            <!-- 2. Khối Ra Quyết Định (Actionable Recommendations) -->
            <div class="bg-[#1E293B] border border-[#334155] rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
              <div class="flex items-center justify-between pb-1.5 border-b border-[#334155]">
                <div class="flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-rose-400 text-[18px]">psychology</span>
                  <h3 class="font-headline font-bold text-xs uppercase text-slate-200">Khối Ra Quyết Định Tự Hành (AI DSS Recommendations)</h3>
                </div>
                <span class="px-2 py-0.5 rounded bg-rose-950 border border-rose-500/40 text-rose-300 font-mono text-[10px] font-bold animate-pulse">LỆNH TỰ HÀNH</span>
              </div>

              <div class="space-y-2.5">
                <!-- Thẻ DEC-01 (Mức ưu tiên cao) -->
                <div class="p-3 rounded-lg bg-slate-900/90 border border-amber-500/50 flex flex-col gap-2">
                  <div class="flex items-center justify-between">
                    <span class="font-headline font-bold text-xs text-amber-400 flex items-center gap-1">
                      <span class="material-symbols-outlined text-[15px]">alt_route</span> DEC-01: Tối ưu tốc độ cắt &amp; dòng ngược
                    </span>
                    <span class="px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 text-[9px] font-bold uppercase">ƯU TIÊN CAO</span>
                  </div>
                  <p class="text-xs text-slate-200 leading-relaxed">
                    Mật độ lục bình dày + Dòng chảy ngược mạnh (0.8 m/s) &rarr; <strong class="text-amber-300">Khuyến nghị giảm tốc độ tàu xuống 2.5 km/h và tăng công suất cắt lên 85%.</strong>
                  </p>
                  <div class="flex justify-end gap-2 pt-1 border-t border-[#334155]">
                    <button onclick="dismissDecision('DEC-01')" class="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-headline text-[11px] font-semibold transition-all cursor-pointer">Bỏ qua</button>
                    <button onclick="applyDecision('DEC-01', '2.5 km/h')" class="px-3 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-headline text-[11px] font-bold shadow-xs transition-all cursor-pointer">Áp dụng tốc độ (2.5 km/h)</button>
                  </div>
                </div>

                <!-- Thẻ DEC-02 -->
                <div class="p-3 rounded-lg bg-slate-900/90 border border-teal-500/50 flex flex-col gap-2">
                  <div class="flex items-center justify-between">
                    <span class="font-headline font-bold text-xs text-teal-400 flex items-center gap-1">
                      <span class="material-symbols-outlined text-[15px]">compress</span> DEC-02: Tối ưu hóa nén khoang chứa
                    </span>
                    <span class="px-1.5 py-0.2 rounded bg-teal-950 text-teal-300 text-[9px] font-bold uppercase">TIẾT KIỆM NĂNG LƯỢNG</span>
                  </div>
                  <p class="text-xs text-slate-200 leading-relaxed">
                    Khoang chứa đạt 64% và cách điểm tập kết Bến Số 2 khoảng 1.2 km &rarr; <strong class="text-teal-300">Đề xuất duy trì ép tách nước tại chỗ để tăng mật độ nén khoang thêm 35%.</strong>
                  </p>
                  <div class="flex justify-end gap-2 pt-1 border-t border-[#334155]">
                    <button onclick="dismissDecision('DEC-02')" class="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-headline text-[11px] font-semibold transition-all cursor-pointer">Bỏ qua</button>
                    <button onclick="applyDecision('DEC-02', 'Duy trì ép')" class="px-3 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white font-headline text-[11px] font-bold shadow-xs transition-all cursor-pointer">Duy trì ép tách nước</button>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
`;

console.log('Tab HTML strings prepared successfully.');

module.exports = {
  tab1_operations_html,
  tab2_health_html,
  tab3_environment_html,
  tab4_ai_decision_html
};

