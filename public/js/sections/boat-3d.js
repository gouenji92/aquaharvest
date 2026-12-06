// Digital Twin 3D thời gian thực của tàu thu gom lục bình AquaHarvest (Three.js WebGL).
// Tái thiết kế đúng cấu trúc catamaran từ promo.mp4: 2 phao xanh, khung giàn nhôm, mái solar,
// dao cắt 2 bên mũi, băng tải thanh gạt + phễu V, cánh tay robot trắng-cam, buồng ép đỏ,
// khoang chứa lưới dâng theo % tải, cửa xả đuôi, 2 chân vịt PWM và đèn hiệu E-Stop.
import { el } from '../control/ui.js';
import { subscribe } from '../control/data-hub.js';

const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

let threePromise = null;
function loadThree() {
  if (!threePromise) threePromise = import(THREE_CDN);
  return threePromise;
}

const CAMERA_PRESETS = {
  iso:   { theta: 0.78, phi: 1.06, radius: 7.4 },
  bow:   { theta: 0.18, phi: 1.18, radius: 6.4 },
  top:   { theta: 0.65, phi: 0.34, radius: 8.6 },
  stern: { theta: 2.68, phi: 1.08, radius: 6.8 }
};

function makeSolarTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#172e63';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBoatRig(THREE) {
  const root = new THREE.Group();

  // Vật liệu chuẩn theo thiết kế tàu trong video
  const matPontoon = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.32, metalness: 0.15 });
  const matDeck    = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.25 });
  const matFrame   = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.65 });
  const matDark    = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });
  const matBelt    = new THREE.MeshStandardMaterial({ color: 0x3f4f42, roughness: 0.78, metalness: 0.1 });
  const matSlat    = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.7 });
  const matGreen   = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4, metalness: 0.25 });
  const matLeaf    = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, metalness: 0.05 });
  const matBlade   = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
  const matOrange  = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.2 });
  const matWhite   = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.15 });
  const matRed     = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 });
  const matPlastic = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, roughness: 0.15 });
  const matSolar   = new THREE.MeshStandardMaterial({ map: makeSolarTexture(THREE), roughness: 0.22, metalness: 0.55 });
  const matBeacon  = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.2 });
  const matCage    = new THREE.MeshStandardMaterial({ color: 0x64748b, wireframe: true });
  const matProp    = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.75 });

  // 1. Hai phao Catamaran song song (trái z=-1.05, phải z=+1.05; mũi tàu hướng +X)
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.42, 0.56), matPontoon);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 16), matPontoon);
    nose.position.x = 1.35;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 16), matPontoon);
    tail.position.x = -1.35;
    pGroup.add(body, nose, tail);
    pGroup.position.set(-0.2, 0.12, side * 1.02);
    root.add(pGroup);
  }

  // Sàn boong chính
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.12, 2.32), matDeck);
  deck.position.set(-0.22, 0.38, 0);
  root.add(deck);

  // 2. Khung giàn ống thép nhôm & giằng chéo đỡ mái Solar
  const addBar = (p1, p2, r = 0.045) => {
    const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(v2, v1);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), matFrame);
    m.position.copy(v1).add(v2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    root.add(m);
  };
  for (const s of [-1, 1]) {
    const z = s * 1.05;
    addBar([-1.35, 0.42, z], [-1.35, 2.15, z]); // cột sau
    addBar([0.35, 0.42, z], [0.35, 2.15, z]);   // cột trước
    addBar([-1.35, 2.15, z], [0.85, 2.15, z]);  // thanh mái dọc
    addBar([-1.35, 2.05, z], [0.25, 0.45, z], 0.035); // thanh giằng chéo đặc trưng
  }
  addBar([-1.35, 2.15, -1.05], [-1.35, 2.15, 1.05]);
  addBar([0.85, 2.15, -1.05], [0.85, 2.15, 1.05]);

  // 3. Mái tấm pin mặt trời + đèn Beacon + cụm Radar/Camera mũi
  const solarFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 2.26), matFrame);
  solarFrame.position.set(-0.25, 2.22, 0);
  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.04, 2.12), matSolar);
  solarPanel.position.set(-0.25, 2.26, 0);
  root.add(solarFrame, solarPanel);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 14), matBeacon);
  beacon.position.set(-1.22, 2.36, 0.92);
  const beaconLight = new THREE.PointLight(0xf59e0b, 0.8, 5);
  beaconLight.position.set(-1.22, 2.52, 0.92);
  root.add(beacon, beaconLight);

  // Radar/Camera mũi treo dưới thanh trước mái
  const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.22), matDark);
  camBox.position.set(0.92, 1.96, 0);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), matPlastic);
  camLens.rotation.z = Math.PI / 2;
  camLens.position.set(1.06, 1.96, 0);
  const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 14), matWhite);
  radar.position.set(0.86, 2.12, 0);
  root.add(camBox, camLens, radar);

  // 4. Cụm Băng Tải Nghiêng Phía Mũi (~33 độ) + Phễu gom V + Thanh gạt + Lục bình trôi
  const conveyorGroup = new THREE.Group();
  conveyorGroup.position.set(1.38, 0.68, 0);
  conveyorGroup.rotation.z = -0.56;
  const beltBed = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.12, 1.16), matBelt);
  conveyorGroup.add(beltBed);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.26, 0.07), matFrame);
    rail.position.set(0, 0.1, s * 0.61);
    conveyorGroup.add(rail);
  }
  const slats = [];
  const slatCount = 10;
  for (let i = 0; i < slatCount; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 1.12), matSlat);
    slat.userData.u = i / slatCount;
    conveyorGroup.add(slat);
    slats.push(slat);
  }
  // Cụm lục bình nhỏ chạy theo băng tải
  const plants = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), matLeaf);
    p.scale.set(1.1, 0.7, 1.1);
    p.userData.u = (i + 0.35) / 4;
    p.position.z = (i % 2 === 0 ? -0.22 : 0.22);
    conveyorGroup.add(p);
    plants.push(p);
  }
  // Tấm dẫn hướng cam ở đỉnh băng tải
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 1.05), matOrange);
  chute.position.set(-1.35, 0.18, 0);
  chute.rotation.z = 0.45;
  conveyorGroup.add(chute);
  root.add(conveyorGroup);

  // 2 cánh phễu gom chữ V phía mũi nước
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.05), matFrame);
    wing.position.set(2.82, 0.06, s * 0.88);
    wing.rotation.y = s * -0.42;
    root.add(wing);
  }

  // 5. Cặp Trụ Dao Cắt màu xanh đậm + Lưỡi dao kim loại xoay ở mũi băng tải
  const cutters = [];
  for (const s of [-1, 1]) {
    const cutterPivot = new THREE.Group();
    cutterPivot.position.set(2.42, 0.18, s * 0.62);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 14), matGreen);
    cutterPivot.add(drum);
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.08), matBlade);
      blade.position.y = -0.18 + k * 0.16;
      blade.rotation.y = (k * Math.PI) / 3;
      cutterPivot.add(blade);
    }
    root.add(cutterPivot);
    cutters.push(cutterPivot);
  }

  // 6. Cặp Cánh Tay Robot Phân Loại Rác (trắng + khớp cam) + Thùng rác trong suốt xanh nhạt
  const robotArms = [];
  for (const s of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.36, 12), matWhite);
    base.position.set(0.65, 0.62, s * 0.88);
    const joint1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), matOrange);
    joint1.position.set(0.65, 0.82, s * 0.88);
    const armPivot = new THREE.Group();
    armPivot.position.set(0.65, 0.82, s * 0.88);
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), matWhite);
    lowerArm.position.set(0.16, 0.3, 0);
    lowerArm.rotation.z = -0.45;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), matOrange);
    elbow.position.set(0.32, 0.6, 0);
    const foreArm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.08), matWhite);
    foreArm.position.set(0.55, 0.54, -s * 0.18);
    foreArm.rotation.y = s * 0.45;
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.18), matDark);
    claw.position.set(0.76, 0.46, -s * 0.32);
    armPivot.add(lowerArm, elbow, foreArm, claw);
    root.add(base, joint1, armPivot);
    robotArms.push({ pivot: armPivot, side: s });
  }
  const plasticBin = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.46), matPlastic);
  plasticBin.position.set(0.28, 0.68, 0.82);
  root.add(plasticBin);

  // 7. Buồng Ép Thủy Lực màu Đỏ + 2 Trụ Xanh ở giữa thân tàu
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.16), matGreen);
    col.position.set(-0.35, 1.35, s * 0.58);
    root.add(col);
  }
  const pressPlate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 1.04), matRed);
  pressPlate.position.set(-0.35, 1.72, 0);
  root.add(pressPlate);

  // 8. Khoang Chứa Lưới phía đuôi + Khối sinh khối dâng theo % + Cửa xả mở nghiêng
  const binGroup = new THREE.Group();
  binGroup.position.set(-1.58, 0.82, 0);
  const binCage = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.88, 1.36), matCage);
  const binBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 1.36), matDark);
  binBase.position.y = -0.42;
  const biomassMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, emissive: 0x000000, emissiveIntensity: 0.25 });
  const biomass = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.78, 1.24), biomassMat);
  biomass.position.y = -0.38;
  binGroup.add(binCage, binBase, biomass);

  // Cửa xả khoang sau (bản lề ở cạnh dưới sau)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.53, -0.4, 0);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 1.32), matFrame);
  doorPanel.position.y = 0.41;
  doorPivot.add(doorPanel);
  binGroup.add(doorPivot);
  root.add(binGroup);

  // 9. Hai Chân Vịt Đuôi (Port z=-1.02, Starboard z=+1.02)
  const props = [];
  for (const s of [-1, 1]) {
    const propPivot = new THREE.Group();
    propPivot.position.set(-1.72, 0.08, s * 1.02);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 10), matDark);
    hub.rotation.z = Math.PI / 2;
    propPivot.add(hub);
    for (let b = 0; b < 3; b++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.09), matProp);
      fin.rotation.x = (b * Math.PI * 2) / 3;
      propPivot.add(fin);
    }
    root.add(propPivot);
    props.push(propPivot);
  }

  return {
    root, slats, plants, cutters, robotArms, pressPlate,
    biomass, biomassMat, doorPivot, props,
    beacon, matBeacon, beaconLight, matBelt
  };
}

export function buildBoat3DStage() {
  const wrap = el('div', {
    id: 'overview-stage-3d-slot',
    class: 'relative w-full h-full min-h-[360px] lg:min-h-[500px] flex flex-col bg-[#061120] overflow-hidden select-none'
  });

  const canvasHost = el('div', { class: 'relative flex-1 w-full h-full cursor-grab active:cursor-grabbing' });
  const loadingMsg = el('div', {
    class: 'absolute inset-0 flex items-center justify-center text-xs font-mono text-cyan-300/90 pointer-events-none'
  }, 'Đang khởi tạo mô hình 3D tàu AquaHarvest…');

  // Nút chọn góc nhìn nhanh góc trên phải
  const presetBar = el('div', {
    class: 'absolute top-2.5 right-2.5 z-10 flex items-center gap-1 p-1 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 text-[10px] font-semibold'
  });

  // Dải HUD trạng thái cơ cấu realtime góc dưới trái
  const makeBadge = (label) => {
    const dot = el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0' });
    const val = el('span', { class: 'font-mono font-bold text-slate-200 tabular-nums' }, 'TẮT');
    const chip = el('span', {
      class: 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/12 text-[10px] text-slate-300 whitespace-nowrap'
    }, dot, label + ':', val);
    return { chip, dot, val };
  };
  const hud = {
    cutter: makeBadge('Dao cắt'),
    conveyor: makeBadge('Băng tải'),
    press: makeBadge('Ép'),
    door: makeBadge('Cửa'),
    prop: makeBadge('Chân vịt'),
    bin: makeBadge('Khoang')
  };
  const hudBar = el('div', {
    class: 'absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none'
  },
    el('div', { class: 'flex flex-wrap items-center gap-1.5' },
      hud.cutter.chip, hud.conveyor.chip, hud.press.chip, hud.door.chip, hud.prop.chip, hud.bin.chip),
    el('span', { class: 'px-2 py-0.5 rounded-full bg-slate-950/65 border border-white/10 text-[10px] text-slate-400 font-mono' }, 'Kéo xoay 360° · Cuộn để Zoom')
  );

  wrap.append(canvasHost, loadingMsg, presetBar, hudBar);

  if (typeof window === 'undefined') return { el: wrap, setVisible: () => {} };

  let visible = true;
  let liveState = {
    actuators: { motor: false, conveyor: false, cutter: false, press: false, door: false },
    power: { motor_left_pwm: 0, motor_right_pwm: 0, bin_load_mass_kg: 0, conveyor_current_a: 0 },
    navigation: { nav_mode: 'AUTO_CRUISE', speed_kmh: 0, heading_deg: 0 }
  };

  const setChip = (item, text, tone) => {
    item.val.textContent = text;
    item.dot.className = 'w-1.5 h-1.5 rounded-full shrink-0 ' + (
      tone === 'on' ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' :
      tone === 'warn' ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]' :
      tone === 'crit' ? 'bg-red-500 shadow-[0_0_8px_#ef4444] animate-pulse' :
      'bg-slate-500'
    );
  };

  const updateHud = (s) => {
    const a = s.actuators || {};
    const p = s.power || {};
    const nav = s.navigation || {};
    const isEstop = nav.nav_mode === 'EMERGENCY_HALT';
    const stall = (p.conveyor_current_a || 0) > 12;
    const binPct = Math.max(0, Math.min(100, Math.round(p.bin_load_mass_kg || 0)));
    setChip(hud.cutter, a.cutter && !isEstop ? 'XOAY' : 'TẮT', a.cutter && !isEstop ? 'on' : 'off');
    setChip(hud.conveyor, stall ? 'KẸT >12A' : (a.conveyor && !isEstop ? 'CHẠY' : 'DỪNG'), stall ? 'crit' : (a.conveyor && !isEstop ? 'on' : 'off'));
    setChip(hud.press, a.press && !isEstop ? 'ÉP' : 'TẮT', a.press && !isEstop ? 'on' : 'off');
    setChip(hud.door, a.door ? 'MỞ' : 'ĐÓNG', a.door ? 'warn' : 'off');
    const lPwm = Math.round(p.motor_left_pwm || 0), rPwm = Math.round(p.motor_right_pwm || 0);
    setChip(hud.prop, isEstop ? 'E-STOP' : `${lPwm}/${rPwm}`, isEstop ? 'crit' : ((lPwm || rPwm) ? 'on' : 'off'));
    setChip(hud.bin, `${binPct}%`, binPct >= 95 ? 'crit' : (binPct >= 80 ? 'warn' : 'on'));
  };

  const unsub = subscribe((s) => {
    liveState = s;
    updateHud(s);
  });

  // Camera orbit state
  let targetCam = { ...CAMERA_PRESETS.iso };
  let camState = { ...CAMERA_PRESETS.iso };

  [['iso', '3/4'], ['bow', 'Mũi tàu'], ['top', 'Từ trên'], ['stern', 'Đuôi']].forEach(([k, label]) => {
    const b = el('button', {
      type: 'button',
      class: 'px-2 py-0.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer'
    }, label);
    b.addEventListener('click', () => { targetCam = { ...CAMERA_PRESETS[k] }; });
    presetBar.append(b);
  });

  let renderer = null, rafId = 0, ro = null;

  loadThree().then((THREE) => {
    loadingMsg.remove();
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x061426, 0.042);

    const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 80);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    canvasHost.append(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';

    // Ánh sáng studio SCADA + mặt trời
    scene.add(new THREE.HemisphereLight(0xbae6fd, 0x0c4a6e, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(6, 10, 5);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x22d3ee, 0.6);
    rim.position.set(-7, 4, -6);
    scene.add(rim);

    // Mặt nước 3D + lưới radar nhẹ
    const waterGeo = new THREE.PlaneGeometry(42, 42, 32, 32);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0b3b52, roughness: 0.24, metalness: 0.55, transparent: true, opacity: 0.88
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.02;
    scene.add(water);

    const grid = new THREE.GridHelper(32, 28, 0x0ea5e9, 0x0f2942);
    grid.position.y = -0.01;
    grid.material.opacity = 0.28;
    grid.material.transparent = true;
    scene.add(grid);

    // Dựng tàu AquaHarvest 3D
    const rig = buildBoatRig(THREE);
    scene.add(rig.root);

    // Kéo xoay & Zoom bằng chuột / cảm ứng
    let dragging = false, lastX = 0, lastY = 0;
    canvasHost.addEventListener('pointerdown', (e) => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      canvasHost.setPointerCapture(e.pointerId);
    });
    canvasHost.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      targetCam.theta -= (e.clientX - lastX) * 0.008;
      targetCam.phi = Math.max(0.22, Math.min(1.42, targetCam.phi - (e.clientY - lastY) * 0.006));
      lastX = e.clientX; lastY = e.clientY;
    });
    const endDrag = () => { dragging = false; };
    canvasHost.addEventListener('pointerup', endDrag);
    canvasHost.addEventListener('pointercancel', endDrag);
    canvasHost.addEventListener('wheel', (e) => {
      e.preventDefault();
      targetCam.radius = Math.max(4.0, Math.min(13.0, targetCam.radius + e.deltaY * 0.004));
    }, { passive: false });

    const resize = () => {
      if (!renderer) return;
      const w = Math.max(240, canvasHost.clientWidth);
      const h = Math.max(240, canvasHost.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    ro = new ResizeObserver(resize);
    ro.observe(canvasHost);
    resize();

    let lastT = performance.now();
    let beltOffset = 0;
    let pressPhase = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (!visible || document.hidden) { lastT = now; return; }
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const t = now * 0.001;

      // Mượt camera
      camState.theta += (targetCam.theta - camState.theta) * 0.12;
      camState.phi += (targetCam.phi - camState.phi) * 0.12;
      camState.radius += (targetCam.radius - camState.radius) * 0.12;
      camera.position.set(
        camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta),
        camState.radius * Math.cos(camState.phi) + 0.85,
        camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta)
      );
      camera.lookAt(0.15, 0.85, 0);

      const a = liveState.actuators || {};
      const p = liveState.power || {};
      const nav = liveState.navigation || {};
      const isEstop = nav.nav_mode === 'EMERGENCY_HALT';
      const stall = (p.conveyor_current_a || 0) > 12;

      // Tàu dập dềnh theo sóng
      const speed = isEstop ? 0 : Math.abs(nav.speed_kmh || 0);
      rig.root.position.y = Math.sin(t * 2.1) * 0.055;
      rig.root.rotation.z = Math.sin(t * 1.5) * 0.025 + Math.min(0.04, speed * 0.015);
      rig.root.rotation.x = Math.cos(t * 1.8) * 0.02;

      // 1. Dao cắt xoay thực tế
      if (a.cutter && !isEstop) {
        rig.cutters[0].rotation.y += dt * 11.5;
        rig.cutters[1].rotation.y -= dt * 11.5;
      }

      // 2. Băng tải thanh gạt + lục bình trôi lên
      if (a.conveyor && !isEstop && !stall) {
        beltOffset = (beltOffset + dt * 0.42) % 1;
      }
      rig.slats.forEach((s) => {
        const u = (s.userData.u + beltOffset) % 1;
        s.position.set(1.24 - u * 2.48, 0.09, 0);
      });
      rig.plants.forEach((pl) => {
        const u = (pl.userData.u + beltOffset) % 1;
        pl.position.x = 1.15 - u * 2.3;
        pl.position.y = 0.17;
        pl.visible = !!(a.conveyor && !isEstop);
      });
      rig.matBelt.emissive.setHex(stall ? 0x991b1b : 0x000000);

      // 3. Cánh tay robot phân loại chuyển động khi đang thu gom
      const armActive = (a.conveyor || a.cutter) && !isEstop;
      rig.robotArms.forEach(({ pivot, side }, idx) => {
        const targetRot = armActive ? Math.sin(t * 2.6 + idx * 1.7) * 0.28 : 0;
        pivot.rotation.y += (targetRot - pivot.rotation.y) * 0.1;
        pivot.rotation.z = side * (armActive ? Math.cos(t * 2.2 + idx) * 0.08 : 0);
      });

      // 4. Buồng ép đỏ nén lên xuống
      if (a.press && !isEstop) pressPhase += dt * 3.2;
      const pressY = (a.press && !isEstop) ? 1.50 + Math.sin(pressPhase) * 0.24 : 1.74;
      rig.pressPlate.position.y += (pressY - rig.pressPlate.position.y) * 0.14;

      // 5. Khoang chứa dâng theo % tải + cảnh báo màu
      const binFrac = Math.max(0.04, Math.min(1, (p.bin_load_mass_kg || 0) / 100));
      rig.biomass.scale.y += (binFrac - rig.biomass.scale.y) * 0.1;
      rig.biomass.position.y = -0.40 + (0.78 * rig.biomass.scale.y) / 2;
      rig.biomassMat.emissive.setHex(binFrac >= 0.95 ? 0x7f1d1d : (binFrac >= 0.80 ? 0x78350f : 0x052e16));

      // 6. Cửa xả khoang sau mở nghiêng 65° khi bật
      const targetDoor = a.door ? 1.15 : 0;
      rig.doorPivot.rotation.z += (targetDoor - rig.doorPivot.rotation.z) * 0.12;

      // 7. Chân vịt trái/phải xoay theo PWM thực tế
      const lPwm = isEstop ? 0 : (p.motor_left_pwm || (a.motor ? 120 : 0));
      const rPwm = isEstop ? 0 : (p.motor_right_pwm || (a.motor ? 120 : 0));
      rig.props[0].rotation.x += dt * (lPwm / 12);
      rig.props[1].rotation.x += dt * (rPwm / 12);

      // 8. Đèn hiệu Beacon (Đỏ chớp nhanh khi E-Stop / Stall, Cam khi RTB, Xanh/Vàng nhẹ khi ổn định)
      if (isEstop || stall) {
        const pulse = Math.sin(t * 14) > 0 ? 1.8 : 0.2;
        rig.matBeacon.color.setHex(0xef4444);
        rig.matBeacon.emissive.setHex(0xef4444);
        rig.matBeacon.emissiveIntensity = pulse;
        rig.beaconLight.color.setHex(0xef4444);
        rig.beaconLight.intensity = pulse * 1.4;
      } else if (nav.nav_mode === 'RETURN_TO_BASE') {
        rig.matBeacon.color.setHex(0xf59e0b);
        rig.matBeacon.emissive.setHex(0xf59e0b);
        rig.matBeacon.emissiveIntensity = 0.8 + Math.sin(t * 6) * 0.4;
        rig.beaconLight.color.setHex(0xf59e0b);
        rig.beaconLight.intensity = 1.0;
      } else {
        rig.matBeacon.color.setHex(0x34d399);
        rig.matBeacon.emissive.setHex(0x10b981);
        rig.matBeacon.emissiveIntensity = 0.65;
        rig.beaconLight.color.setHex(0x10b981);
        rig.beaconLight.intensity = 0.7;
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);
  }).catch(() => {
    loadingMsg.textContent = 'Không thể tải WebGL Three.js (chuyển sang tab Video 3D để xem).';
  });

  window.addEventListener('pagehide', () => {
    unsub();
    if (rafId) cancelAnimationFrame(rafId);
    if (ro) ro.disconnect();
    if (renderer) renderer.dispose();
  }, { once: true });

  return {
    el: wrap,
    setVisible: (v) => { visible = !!v; }
  };
}
