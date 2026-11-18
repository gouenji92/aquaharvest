const fs = require('fs');

console.log('Reading public/index.html...');
let html = fs.readFileSync('public/index.html', 'utf8');

// 1. Mobile navigation bar update
const mobNavStartMarker = '<!-- STITCH MOBILE HORIZONTAL SCROLL NAV -->';
const mobNavEndMarker = '<!-- TAB 1:';

const newMobNav = `<!-- STITCH MOBILE HORIZONTAL SCROLL NAV -->
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1 mb-1 lg:hidden border-b border-[#334155]">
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
      </div>

      `;

const mStart = html.indexOf(mobNavStartMarker);
const mEnd = html.indexOf(mobNavEndMarker);
if (mStart !== -1 && mEnd !== -1) {
  html = html.substring(0, mStart) + newMobNav + html.substring(mEnd);
  console.log('Mobile nav updated.');
} else {
  console.error('Failed to locate mobile nav markers:', mStart, mEnd);
}

// Write intermediate
fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Mobile nav update saved.');
