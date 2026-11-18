const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

// 1. New Compact & Visual Tab 1 Master Strip (8 Cards)
const oldOverviewMarkerStart = '<!-- 8 Ô Đồng Hồ Táp-Lô Đo Đạc Cốt Lõi -->';
const oldOverviewMarkerEnd = '<!-- ROW 1: TOP 3 COLUMNS';

const newOverviewStrip = `<!-- 8 Ô Đồng Hồ Táp-Lô Đo Đạc Cốt Lõi (GỌN & TRỰC QUAN) -->
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            
            <!-- 1. Sản lượng -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-emerald-500">scale</span> Sản lượng</span>
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">145.0 kg</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-emerald-500 h-full rounded-full" style="width: 36%;" title="36% tải trọng"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono">38.5 kg/h (Vớt)</span>
            </div>

            <!-- 2. Thời gian chạy -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-sky-500">timer</span> Thời gian</span>
                <span class="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-sm text-slate-800 dark:text-slate-200 tabular-nums">03h 45m</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-sky-500 h-full rounded-full" style="width: 47%;" title="47% ca sáng"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono">Ca: MORNING-01</span>
            </div>

            <!-- 3. Tốc độ -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-blue-500">speed</span> Tốc độ SOG</span>
                <span class="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-sm text-primary dark:text-primary-cyan tabular-nums">1.85 km/h</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-primary dark:bg-primary-cyan h-full rounded-full" style="width: 37%;"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono">1.0 kts · RTK</span>
            </div>

            <!-- 4. Khí tượng & Sức gió -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-amber-500">air</span> Gió &amp; Trời</span>
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-xs text-slate-800 dark:text-slate-200 tabular-nums">3.2 m/s · Cấp 2</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-amber-500 h-full rounded-full" style="width: 32%;"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono truncate">Nắng · SE Đông Nam</span>
            </div>

            <!-- 5. Cơ cấu Cắt & Ép tại chỗ -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-teal-500">compress</span> Cắt &amp; Ép</span>
                <span class="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-xs text-teal-600 dark:text-teal-400">CẮT · ÉP ON</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-teal-500 h-full rounded-full" style="width: 75%;"></div>
                </div>
              </div>
              <span class="text-[9px] text-teal-600 dark:text-teal-400 font-mono font-semibold">-42.5% tách nước</span>
            </div>

            <!-- 6. Tàu bè & Dòng chảy -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-indigo-500">directions_boat</span> Tàu &amp; Dòng</span>
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-xs text-amber-600 dark:text-amber-400">CÓ TÀU (85m)</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-amber-500 h-full rounded-full" style="width: 42%;"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono">Dòng 0.42 m/s</span>
            </div>

            <!-- 7. Rác lẫn (AI Vision) -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-purple-500">recycling</span> Rác lẫn vô cơ</span>
                <span class="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-xs text-purple-600 dark:text-purple-400 tabular-nums">5.2% Nhựa</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5 flex">
                  <div class="bg-emerald-500 h-full" style="width: 94.8%;"></div>
                  <div class="bg-purple-500 h-full" style="width: 5.2%;"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono">94.8% bèo sạch</span>
            </div>

            <!-- 8. Ra quyết định & Dự báo -->
            <div class="p-2 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-1 shadow-2xs">
              <div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                <span class="flex items-center gap-1"><span class="material-symbols-outlined text-[13px] text-rose-500">psychology</span> Quyết định</span>
                <span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              </div>
              <div>
                <div class="font-mono font-bold text-[11px] text-rose-600 dark:text-rose-400 truncate">Né sà lan (+3.5m)</div>
                <div class="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden mt-0.5">
                  <div class="bg-rose-500 h-full rounded-full" style="width: 100%;"></div>
                </div>
              </div>
              <span class="text-[9px] text-slate-400 font-mono">Đầy giỏ sau 28m</span>
            </div>

          </div>
        </div>

        
        `;

const idxOverviewStart = html.indexOf(oldOverviewMarkerStart);
const idxOverviewEnd = html.indexOf(oldOverviewMarkerEnd);
if (idxOverviewStart !== -1 && idxOverviewEnd !== -1) {
  html = html.substring(0, idxOverviewStart) + newOverviewStrip + html.substring(idxOverviewEnd);
  console.log('Successfully updated Tab 1 Overview strip.');
} else {
  console.error('Failed to locate Tab 1 overview strip markers.');
}

// 2. New Compact & Visual Tab 2 Marine Switchboard Console (4 Bays)
const oldControlMarkerStart = '<!-- ================= TÁP-LÔ ĐIỆN CÔNG NGHIỆP: CƠ CẤU CHẤP HÀNH, BĂNG TẢI, DAO CẮT & MÁY ÉP TẠI CHỖ ================= -->';
const oldControlMarkerEnd = '<!-- ROW 2: CAMERA AI YOLO11 (6 cols) + ĐIỀU KHIỂN ĐỘNG CƠ / BĂNG TẢI (6 cols) -->';

const newControlConsole = `<!-- ================= TÁP-LÔ ĐIỆN HÀNG HẢI & VẬN HÀNH TRUNG TÂM (4 BAYS COMPACT & TRỰC QUAN) ================= -->
        <div class="bg-surface-card dark:bg-dark-surface rounded-xl border border-outline-variant dark:border-dark-border p-3 shadow-xs flex flex-col gap-2.5">
          <!-- Header Bar -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant dark:border-dark-border pb-2">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary dark:text-primary-cyan text-[18px]">developer_board</span>
              <h2 class="font-headline font-bold text-xs uppercase text-primary dark:text-primary-cyan tracking-wide">Táp-Lô Điều Khiển Điện Khí Hàng Hải &amp; Sức Khỏe Động Cơ (Marine Console)</h2>
            </div>
            <div class="flex items-center gap-3 text-[10px] font-mono">
              <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> 4 CỤM ĐỒNG BỘ 100%
              </span>
              <span class="text-slate-400">BUS 25.6V DC · RS485/CAN</span>
            </div>
          </div>

          <!-- 4 BAYS COMPACT GRID (1 hàng 4 cột trên desktop, 2 cột trên tablet) -->
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
            
            <!-- BAY 1: CƠ CẤU BĂM CẮT & ÉP TÁCH NƯỚC TẠI CHỖ -->
            <div class="p-2.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-2">
              <div class="space-y-2">
                <!-- Header Bay 1 -->
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-dark-border pb-1.5">
                  <span class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 font-headline">
                    <span class="material-symbols-outlined text-[15px] text-amber-500">hardware</span> Băm Cắt &amp; Ép Tại Chỗ
                  </span>
                  <span class="text-[9px] font-mono text-slate-400">2 ACTUATORS</span>
                </div>

                <!-- Sub-block 1: Dao băm cắt -->
                <div class="p-2 rounded bg-white dark:bg-dark-surface border border-slate-100 dark:border-dark-border space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Dao Băm Sơ Bộ:
                    </span>
                    <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800" id="status-cutter">CÓ CẮT (ON)</span>
                  </div>
                  <!-- RPM Progress Gauge -->
                  <div class="space-y-0.5">
                    <div class="flex justify-between text-[10px] font-mono">
                      <span class="text-slate-500">Vòng tua: <strong class="text-slate-800 dark:text-slate-200">850 RPM</strong></span>
                      <span class="text-slate-400">3.4A · 41.2°C</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div class="bg-amber-500 h-full rounded-full" style="width: 71%;"></div>
                    </div>
                  </div>
                  <button onclick="toggleCutter()" class="w-full py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-700 dark:text-amber-300 font-headline text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer" id="btn-cutter-toggle">
                    <span class="material-symbols-outlined text-[12px]">power_settings_new</span>
                    <span>ĐẢO TRẠNG THÁI CẮT</span>
                  </button>
                </div>

                <!-- Sub-block 2: Máy ép tách nước -->
                <div class="p-2 rounded bg-white dark:bg-dark-surface border border-slate-100 dark:border-dark-border space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                      <span class="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span> Ép Nước Tại Chỗ:
                    </span>
                    <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-400 border border-teal-300 dark:border-teal-800" id="status-press">CÓ ÉP (ON)</span>
                  </div>
                  <!-- Water reduction progress bar -->
                  <div class="space-y-0.5">
                    <div class="flex justify-between text-[10px] font-mono">
                      <span class="text-teal-600 dark:text-teal-400 font-bold">Tách nước: -42.5%</span>
                      <span class="text-slate-400">4.5 bar · 5.8A</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div class="bg-teal-500 h-full rounded-full" style="width: 75%;"></div>
                    </div>
                  </div>
                  <button onclick="togglePress()" class="w-full py-1 rounded bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/40 text-teal-700 dark:text-teal-300 font-headline text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer" id="btn-press-toggle">
                    <span class="material-symbols-outlined text-[12px]">tune</span>
                    <span>ĐẢO TRẠNG THÁI ÉP</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- BAY 2: SỨC KHỎE ĐỘNG CƠ & TẢI ĐIỆN (ISO 10816-3) -->
            <div class="p-2.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-2">
              <div class="space-y-2">
                <!-- Header Bay 2 -->
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-dark-border pb-1.5">
                  <span class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 font-headline">
                    <span class="material-symbols-outlined text-[15px] text-cyan-500">vibration</span> Sức Khỏe Motor (ISO 10816)
                  </span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">CẤP A AN TOÀN</span>
                </div>

                <!-- Metric 1: Độ rung motor -->
                <div class="space-y-0.5">
                  <div class="flex justify-between text-[11px] font-mono">
                    <span class="text-slate-500 flex items-center gap-1">Độ rung:</span>
                    <span class="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">2.10 mm/s <span class="text-[9px] text-slate-400 font-normal">(&lt;4.5)</span></span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div class="bg-emerald-500 h-full rounded-full" style="width: 46%;"></div>
                  </div>
                </div>

                <!-- Metric 2: Tiếng ồn âm học -->
                <div class="space-y-0.5">
                  <div class="flex justify-between text-[11px] font-mono">
                    <span class="text-slate-500">Tiếng ồn âm học:</span>
                    <span class="font-bold text-slate-800 dark:text-slate-200 tabular-nums">68.4 dB(A) <span class="text-[9px] text-slate-400 font-normal">(&lt;82)</span></span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div class="bg-emerald-400 h-full rounded-full" style="width: 55%;"></div>
                  </div>
                </div>

                <!-- Metric 3: Nhiệt độ motor -->
                <div class="space-y-0.5">
                  <div class="flex justify-between text-[11px] font-mono">
                    <span class="text-slate-500">Nhiệt độ vỏ motor:</span>
                    <span class="font-bold text-slate-800 dark:text-slate-200 tabular-nums">42.5°C <span class="text-[9px] text-slate-400 font-normal">(&lt;75)</span></span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div class="bg-sky-500 h-full rounded-full" style="width: 56%;"></div>
                  </div>
                </div>

                <!-- Metric 4: Dòng tiêu thụ tổng -->
                <div class="space-y-0.5">
                  <div class="flex justify-between text-[11px] font-mono">
                    <span class="text-slate-500">Dòng tiêu thụ:</span>
                    <span class="font-bold text-primary dark:text-primary-cyan tabular-nums">14.8 A <span class="text-[9px] text-slate-400 font-normal">(BLDC)</span></span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div class="bg-primary dark:bg-primary-cyan h-full rounded-full" style="width: 59%;"></div>
                  </div>
                </div>
              </div>

              <!-- Bay 2 Footer Status -->
              <div class="pt-1.5 border-t border-slate-200 dark:border-dark-border flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>Ổ bi: Êm dịu</span>
                <span class="text-emerald-500 font-bold">✓ Cân bằng động</span>
              </div>
            </div>

            <!-- BAY 3: GIAO THÔNG THỦY & KHÍ TƯỢNG (RADAR & DÒNG CHẢY) -->
            <div class="p-2.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-2">
              <div class="space-y-2">
                <!-- Header Bay 3 -->
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-dark-border pb-1.5">
                  <span class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 font-headline">
                    <span class="material-symbols-outlined text-[15px] text-blue-500">radar</span> Luồng Lạch &amp; Khí Tượng
                  </span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 flex items-center gap-1 animate-pulse">
                    <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> CÓ TÀU
                  </span>
                </div>

                <!-- Radar Warning Card -->
                <div class="p-2 rounded bg-amber-500/10 border border-amber-400/30 flex items-center justify-between">
                  <div>
                    <div class="text-[10px] text-amber-700 dark:text-amber-300 font-bold flex items-center gap-1">
                      <span class="material-symbols-outlined text-[13px]">directions_boat</span> Sà lan cát 500T (85m)
                    </div>
                    <div class="text-[9px] font-mono text-slate-500 dark:text-slate-400">Ngược chiều · Vận tốc 6 km/h</div>
                  </div>
                  <div class="text-right font-mono">
                    <div class="text-xs font-bold text-amber-600 dark:text-amber-400">85 m</div>
                    <div class="text-[8px] text-slate-400">KHOẢNG CÁCH</div>
                  </div>
                </div>

                <!-- Flow & Hydrology -->
                <div class="space-y-1 text-[11px] font-mono">
                  <div class="flex justify-between">
                    <span class="text-slate-500">Lưu lượng dòng:</span>
                    <span class="font-bold text-slate-800 dark:text-slate-200 tabular-nums">0.42 m/s · 125 m³/s</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-slate-500">Thủy triều:</span>
                    <span class="font-bold text-sky-600 dark:text-sky-400 tabular-nums">Triều rút (-0.15 m/h)</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-slate-500">Sức gió:</span>
                    <span class="font-bold text-slate-800 dark:text-slate-200 tabular-nums">3.2 m/s · Cấp 2 SE</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-slate-500">Thời tiết:</span>
                    <span class="font-bold text-slate-800 dark:text-slate-200">Trời nắng · 31.5°C</span>
                  </div>
                </div>
              </div>

              <!-- Bay 3 Footer -->
              <div class="pt-1.5 border-t border-slate-200 dark:border-dark-border flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>Luồng kênh: 35m</span>
                <span class="text-sky-500 font-bold">Mớn nước: 0.3m</span>
              </div>
            </div>

            <!-- BAY 4: TRÍ TUỆ NHÂN TẠO (AI VISION, DỰ BÁO & RA QUYẾT ĐỊNH) -->
            <div class="p-2.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant dark:border-dark-border flex flex-col justify-between gap-2">
              <div class="space-y-2">
                <!-- Header Bay 4 -->
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-dark-border pb-1.5">
                  <span class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 font-headline">
                    <span class="material-symbols-outlined text-[15px] text-purple-500">psychology</span> Phân Loại Rác &amp; AI
                  </span>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-400 border border-purple-300 dark:border-purple-800">5.2% RÁC</span>
                </div>

                <!-- Visual Debris Sorter Bar (Có rác lẫn không) -->
                <div class="space-y-1">
                  <div class="flex justify-between text-[10px] font-mono">
                    <span class="text-emerald-600 dark:text-emerald-400 font-bold">🌿 Bèo: 94.8%</span>
                    <span class="text-purple-600 dark:text-purple-400 font-bold">🗑️ Rác: 5.2%</span>
                  </div>
                  <div class="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden flex">
                    <div class="bg-emerald-500 h-full" style="width: 94.8%;" title="Bèo sạch: 94.8%"></div>
                    <div class="bg-purple-500 h-full" style="width: 5.2%;" title="Rác vô cơ: 5.2%"></div>
                  </div>
                </div>

                <!-- Dự báo AI (LSTM) -->
                <div class="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                  <div class="p-1 rounded bg-white dark:bg-dark-surface border border-slate-100 dark:border-dark-border">
                    <span class="text-slate-400 block text-[9px]">DỰ BÁO TÍCH TỤ:</span>
                    <strong class="text-slate-800 dark:text-slate-200">+380 kg (2h)</strong>
                  </div>
                  <div class="p-1 rounded bg-white dark:bg-dark-surface border border-slate-100 dark:border-dark-border">
                    <span class="text-slate-400 block text-[9px]">ĐẦY GIỎ SAU:</span>
                    <strong class="text-amber-500">28 phút</strong>
                  </div>
                </div>

                <!-- Ra Quyết Định Tự Hành (AI DSS) -->
                <div class="p-1.5 rounded bg-rose-500/10 border border-rose-400/30 text-[10px] space-y-1">
                  <div class="flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                    <span class="material-symbols-outlined text-[13px]">alt_route</span> Quyết định: Né sà lan
                  </div>
                  <div class="text-[9px] text-slate-600 dark:text-slate-400 font-mono">Giảm tốc 1.2 km/h · Ép mạn phải +3.5m</div>
                </div>
              </div>

              <!-- Bay 4 Button Action -->
              <button onclick="approveAIDecision()" class="w-full py-1.5 rounded bg-primary hover:bg-primary-cyan hover:text-slate-900 text-white font-headline text-[10px] font-bold shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1">
                <span class="material-symbols-outlined text-[13px]">check_circle</span>
                <span>CHẤP THUẬN TỰ HÀNH</span>
              </button>
            </div>

          </div>
        </div>

        
        `;

const idxControlStart = html.indexOf(oldControlMarkerStart);
const idxControlEnd = html.indexOf(oldControlMarkerEnd);
if (idxControlStart !== -1 && idxControlEnd !== -1) {
  html = html.substring(0, idxControlStart) + newControlConsole + html.substring(idxControlEnd);
  console.log('Successfully updated Tab 2 Control console.');
} else {
  console.error('Failed to locate Tab 2 control markers.');
}

// Write back to public/index.html and sync to index.html
fs.writeFileSync('public/index.html', html, 'utf8');
fs.writeFileSync('index.html', html, 'utf8');
console.log('Saved both public/index.html and index.html');
