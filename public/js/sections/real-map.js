// Bản đồ thực Leaflet (OSM + Vệ tinh Esri) dùng chung cho 4 vị trí:
// 1) Vị trí hiện tại của tàu (Tổng quan)
// 2) Hải đồ GIS Đường Thủy Vệ Tinh & Lộ Trình RTK (Điều khiển)
// 3) Bản đồ nhiệt sinh khối AI (Cảm biến)
// 4) Quỹ đạo & chuyến vớt (Sơ bộ)

// Tim lòng Kênh Nhiêu Lộc - Thị Nghè (48 đỉnh trích từ OSM waterway=canal, sai số <= 5m)
const CANAL_CENTERLINE = [
  [10.79175, 106.68215], [10.79224, 106.68302], [10.79240, 106.68369], [10.79242, 106.68437],
  [10.79223, 106.68571], [10.79238, 106.68605], [10.79273, 106.68632], [10.79303, 106.68639],
  [10.79330, 106.68630], [10.79415, 106.68528], [10.79475, 106.68499], [10.79633, 106.68485],
  [10.79658, 106.68496], [10.79684, 106.68520], [10.79695, 106.68542], [10.79697, 106.68571],
  [10.79671, 106.68614], [10.79518, 106.68687], [10.79500, 106.68702], [10.79486, 106.68731],
  [10.79488, 106.68769], [10.79556, 106.68909], [10.79579, 106.69055], [10.79578, 106.69092],
  [10.79559, 106.69148], [10.79486, 106.69263], [10.79482, 106.69287], [10.79499, 106.69390],
  [10.79490, 106.69425], [10.79476, 106.69441], [10.79451, 106.69452], [10.79398, 106.69451],
  [10.79371, 106.69459], [10.79351, 106.69479], [10.79344, 106.69498], [10.79365, 106.69684],
  [10.79350, 106.69952], [10.79287, 106.70292], [10.79209, 106.70563], [10.79168, 106.70635],
  [10.79128, 106.70674], [10.79087, 106.70698], [10.78896, 106.70763], [10.78837, 106.70806],
  [10.78773, 106.70874], [10.78751, 106.70921], [10.78746, 106.70965], [10.78775, 106.71159]
];

const DEFAULT_WP = [
  { lat: 10.79175, lng: 106.68215, name: 'Cầu Công Lý' },
  { lat: 10.79486, lng: 106.68731, name: 'Cầu Trần Khánh Dư' },
  { lat: 10.79578, lng: 106.69092, name: 'Cầu Kiệu' },
  { lat: 10.79365, lng: 106.69684, name: 'Cầu Hoàng Hoa Thám' },
  { lat: 10.79168, lng: 106.70635, name: 'Cầu Bùi Hữu Nghĩa' },
  { lat: 10.78775, lng: 106.71159, name: 'Cầu Thị Nghè' }
];

const HEAT_ZONES = [
  { lat: 10.79684, lng: 106.68520, r: 140, color: '#ef4444', fill: '#ef4444', label: 'Điểm nóng A: 92% lục bình (~11.4 Tấn)' },
  { lat: 10.79490, lng: 106.69425, r: 120, color: '#f59e0b', fill: '#f59e0b', label: 'Điểm nóng B: 68% lục bình (~8.2 Tấn)' },
  { lat: 10.79168, lng: 106.70635, r: 110, color: '#f59e0b', fill: '#fbbf24', label: 'Điểm nóng C: 54% lục bình (~4.9 Tấn)' },
  { lat: 10.79175, lng: 106.68215, r: 80, color: '#10b981', fill: '#10b981', label: 'Khu vực đã dọn sạch (4%)' }
];

const instances = new Map();

function boatDivIcon(heading = 65, isActive = true) {
  const fill = isActive ? '#0284c7' : '#10b981';
  const stroke = isActive ? '#38bdf8' : '#6ee7b7';
  const size = isActive ? 30 : 24;
  return window.L.divIcon({
    className: 'ah-boat-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;display:grid;place-items:center;transform:rotate(${heading}deg);transition:transform .3s ease">
      <svg viewBox="0 0 32 32" width="${size - 2}" height="${size - 2}">
        <circle cx="16" cy="16" r="14" fill="${fill}" fill-opacity="${isActive ? '0.24' : '0.16'}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="3 2"/>
        <path d="M16 4 L23 24 L16 19.5 L9 24 Z" fill="${fill}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </div>`
  });
}

function makeTileLayer(mode) {
  if (mode === 'sat') {
    return window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, attribution: 'Esri Satellite'
    });
  }
  return window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© OpenStreetMap'
  });
}

export function mountRealMap(containerId, opts = {}) {
  if (typeof window === 'undefined' || !window.L) return null;
  const host = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
  if (!host) return null;
  const key = host.id || containerId;
  if (instances.has(key)) return instances.get(key);

  const L = window.L;
  const mode = opts.defaultLayer || 'osm';
  const map = L.map(host, {
    center: [10.7935, 106.6950],
    zoom: opts.zoom || 14,
    zoomControl: opts.zoomControl !== false,
    attributionControl: true
  });

  let tileLayer = makeTileLayer(mode).addTo(map);
  const hasCustomWp = Boolean(opts.waypoints && opts.waypoints.length);
  const wps = hasCustomWp ? opts.waypoints : DEFAULT_WP;
  const coords = hasCustomWp ? wps.map((w) => [w.lat, w.lng]) : CANAL_CENTERLINE;

  // Hành lang kênh + tuyến dự kiến bám sát tim lòng sông
  const corridor = L.polyline(coords, { color: '#0ea5e9', weight: 8, opacity: 0.38, lineCap: 'round', lineJoin: 'round' }).addTo(map);
  const route = L.polyline(coords, { color: '#f59e0b', weight: 2, dashArray: '6 5', opacity: 0.92 }).addTo(map);
  const trail = L.polyline([], { color: '#10b981', weight: 4, opacity: 0.95 }).addTo(map);

  // Điểm cầu / mốc hành trình (bám đúng tim lòng kênh)
  wps.forEach((w, i) => {
    const isEdge = i === 0 || i === wps.length - 1;
    L.circleMarker([w.lat, w.lng], {
      radius: isEdge ? 6 : 4,
      color: '#ffffff', weight: 2,
      fillColor: i === 0 ? '#10b981' : (i === wps.length - 1 ? '#ef4444' : '#38bdf8'),
      fillOpacity: 1
    }).bindTooltip(w.name || `WP${i + 1}`, { direction: 'top', offset: [0, -6] }).addTo(map);
  });

  // Vùng nhiệt sinh khối AI nếu là bản đồ heatmap
  if (opts.heatmap) {
    HEAT_ZONES.forEach((z) => {
      L.circle([z.lat, z.lng], {
        radius: z.r, color: z.color, weight: 1.5, fillColor: z.fill, fillOpacity: 0.38
      }).bindTooltip(z.label, { sticky: true }).addTo(map);
    });
  }

  // Marker tàu ASV
  const boat = L.marker([10.79175, 106.68215], { icon: boatDivIcon(65), zIndexOffset: 500 })
    .bindTooltip('Tàu ASV BOAT_01', { direction: 'top', offset: [0, -14] })
    .addTo(map);

  // Nút chuyển nhanh Bản đồ / Vệ tinh
  if (opts.layerToggle !== false) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'leaflet-bar cursor-pointer px-2 py-1 text-[10px] font-semibold bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 rounded-md shadow border border-slate-300 dark:border-slate-600 hover:bg-sky-50 dark:hover:bg-slate-800';
    btn.style.cssText = 'position:absolute;top:8px;left:46px;z-index:450';
    let cur = mode;
    btn.textContent = cur === 'sat' ? 'Bản đồ đường' : 'Ảnh vệ tinh';
    btn.onclick = (e) => {
      e.stopPropagation();
      map.removeLayer(tileLayer);
      cur = cur === 'sat' ? 'osm' : 'sat';
      tileLayer = makeTileLayer(cur).addTo(map);
      btn.textContent = cur === 'sat' ? 'Bản đồ đường' : 'Ảnh vệ tinh';
    };
    host.append(btn);
  }

  map.fitBounds(corridor.getBounds(), { padding: [22, 22] });

  const inst = { map, boat, peerMarkers: new Map(), trail, route, corridor, lastSig: '' };
  instances.set(key, inst);
  return inst;
}

export function syncRealMaps(state) {
  if (!state || !window.L) return;
  const n = state.navigation || {};
  const activeId = state.activeBoatId || 'BOAT_01';
  const lat = Number.isFinite(n.latitude) ? n.latitude : 10.79175;
  const lng = Number.isFinite(n.longitude) ? n.longitude : 106.68215;
  const heading = Number.isFinite(n.heading_deg) ? n.heading_deg : 65;
  const trackPts = Array.isArray(state.track) ? state.track.map((p) => [p.lat, p.lng]) : [];
  const peers = Array.isArray(state.fleet) ? state.fleet.filter((b) => b.device_id !== activeId && Number.isFinite(b.latitude) && Number.isFinite(b.longitude)) : [];
  const peerSig = peers.map((b) => `${b.device_id}:${b.latitude.toFixed(4)},${b.longitude.toFixed(4)}`).join('|');

  for (const inst of instances.values()) {
    const sig = `${activeId}|${lat.toFixed(5)}|${lng.toFixed(5)}|${Math.round(heading)}|${trackPts.length}|${peerSig}`;
    if (inst.lastSig === sig) continue;
    inst.lastSig = sig;
    inst.boat.setLatLng([lat, lng]);
    inst.boat.setIcon(boatDivIcon(heading, true));
    inst.boat.setTooltipContent(`Tàu đang chọn: ${activeId}`);
    if (trackPts.length > 1) inst.trail.setLatLngs(trackPts);
    else inst.trail.setLatLngs([]);

    // Đồng bộ marker các tàu khác trong đội (click để chuyển điều khiển)
    const activePeerIds = new Set(peers.map((b) => b.device_id));
    for (const [id, marker] of inst.peerMarkers.entries()) {
      if (!activePeerIds.has(id)) {
        inst.map.removeLayer(marker);
        inst.peerMarkers.delete(id);
      }
    }
    for (const b of peers) {
      const tip = `${b.device_id} · Pin ${Math.round(b.battery_soc ?? 0)}% · Click để điều khiển`;
      let m = inst.peerMarkers.get(b.device_id);
      if (!m) {
        m = window.L.marker([b.latitude, b.longitude], { icon: boatDivIcon(b.heading_deg || 65, false), zIndexOffset: 420 })
          .bindTooltip(tip, { direction: 'top', offset: [0, -12] })
          .on('click', () => typeof window !== 'undefined' && window.ahSelectBoat && window.ahSelectBoat(b.device_id))
          .addTo(inst.map);
        inst.peerMarkers.set(b.device_id, m);
      } else {
        m.setLatLng([b.latitude, b.longitude]);
        m.setIcon(boatDivIcon(b.heading_deg || 65, false));
        m.setTooltipContent(tip);
      }
    }
  }
}

export function invalidateAllRealMaps() {
  for (const inst of instances.values()) {
    setTimeout(() => {
      try { inst.map.invalidateSize(); } catch {}
    }, 60);
  }
}
