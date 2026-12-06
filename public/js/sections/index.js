// Điểm vào các section phong phú: mount một lần, update mỗi khi data-hub báo đổi.
// Task sau thêm section bằng cách import module và nối vào MODULES.
import { start, state, subscribe, emergencyStop, selectBoat } from '../control/data-hub.js';
import { computeView } from '../control/views.js';
import * as fleetUi from './fleet-ui.js';
import * as overview from './overview.js';
import * as control from './control.js';
import * as maint from './maint.js';
import * as sensor from './sensor.js';
import * as prelim from './prelim.js';
import * as weather from './weather.js';
import * as compost from './compost.js';
import { ensureArtStyles, syncArt } from './art.js';
import { syncLegacyUI } from './sync-legacy.js';
import { mountRealMap, syncRealMaps, invalidateAllRealMaps } from './real-map.js';
import { initCamAI } from './cam-ai.js';

ensureArtStyles();
syncLegacyUI();
initCamAI();
mountRealMap('real-map-overview', { defaultLayer: 'sat', zoom: 14, zoomControl: false, layerToggle: false });
mountRealMap('real-map-rtk', { defaultLayer: 'sat', zoom: 15 });
mountRealMap('real-map-heatmap', { defaultLayer: 'sat', zoom: 14, heatmap: true });
window.ahInvalidateMaps = invalidateAllRealMaps;
window.ahSelectBoat = selectBoat;
window.ahGetActiveBoatId = () => state.activeBoatId;
const MODULES = [fleetUi, overview, control, maint, sensor, prelim, weather, compost];

const mounted = [];
for (const mod of MODULES) {
  for (const sec of mod.sections) {
    const root = document.getElementById(sec.id);
    if (!root) continue;
    try { sec.mount(root); } catch (err) { console.error(`[sections] mount ${sec.id}:`, err); continue; }
    mounted.push({ sec, root });
  }
}

function render(s) {
  const view = computeView(s);
  syncRealMaps(s);
  for (const { sec, root } of mounted) {
    try { sec.update(root, s, view); syncArt(root, s, view); } catch (err) { console.error(`[sections] ${sec.id}:`, err); }
  }
}

// E-Stop gốc (inline script) không qua data-hub: khi không có server, đồng bộ trạng thái cơ cấu tại đây.
document.querySelectorAll('.btn-estop').forEach((b) => b.addEventListener('click', () => { if (state.link.mode !== 'live') emergencyStop(); }));

subscribe(render);
render(state);
if (typeof document !== 'undefined' && document.body) document.body.classList.add('ah-ready');
start();
