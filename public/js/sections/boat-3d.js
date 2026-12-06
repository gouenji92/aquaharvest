// Digital Twin 3D thời gian thực của tàu thu gom lục bình AquaHarvest (Three.js WebGL).
// Tái thiết kế chuẩn tỷ lệ theo mặt cắt ngang & góc 3/4 từ promo.mp4:
// - 2 phao Catamaran xanh dương bo tròn ngập nửa nước + sàn boong trắng
// - Khung giàn nhôm + thanh giằng chéo + mái tấm pin mặt trời cell xanh navy
// - Băng tải nghiêng khít từ mặt nước lên buồng ép kính trong suốt + phễu chữ V + 2 trụ dao cắt xanh đậm
// - Cặp cánh tay robot phân loại rác (trắng + khớp cam) + thùng nhựa trong suốt bên hông
// - Buồng ép thủy lực đỏ + lồng chứa lưới mắt cáo phía sau đuôi + cửa xả mở nghiêng + 2 chân vịt PWM
import { el } from '../control/ui.js';
import { subscribe, setActuator, setVesselMode, interlockReason, resumeOperation } from '../control/data-hub.js';
import { computeSteering, drawBoxes } from './cam-ai.js';

const ACT_LABELS = {
  motor: 'Motor (Chân vịt)',
  conveyor: 'Băng tải',
  cutter: 'Dao cắt',
  press: 'Buồng ép',
  door: 'Cửa khoang chứa'
};

function tagActuator(obj, key) {
  obj.traverse((child) => { child.userData.actuator = key; });
}

const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

let threePromise = null;
function loadThree() {
  if (!threePromise) threePromise = import(THREE_CDN);
  return threePromise;
}

const CAMERA_PRESETS = {
  iso:   { theta: 0.72, phi: 1.08, radius: 7.1 },
  side:  { theta: 0.02, phi: 1.32, radius: 7.4 },
  bow:   { theta: 1.38, phi: 1.15, radius: 6.3 },
  top:   { theta: 0.62, phi: 0.30, radius: 8.6 }
};

function makeSolarTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#53659a');
  g.addColorStop(0.5, '#6274a8');
  g.addColorStop(1, '#4a5a8c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(191, 219, 254, 0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(256, 0); ctx.lineTo(256, 512); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMeshTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makePontoonGeo(THREE, length = 2.65, radius = 0.25, height = 0.44) {
  const shape = new THREE.Shape();
  const half = length / 2 - radius;
  shape.absarc(half, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  shape.absarc(-half, 0, radius, Math.PI / 2, (Math.PI * 3) / 2, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height / 2, 0);
  return geo;
}

function makeLogoTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.font = 'bold 54px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('AQUA', 128, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildBoatRig(THREE) {
  const root = new THREE.Group();

  // Bảng màu lấy mẫu trực tiếp từ promo.mp4 (khung trắng xám mờ, phao xanh sáng, băng tải xám ô-liu)
  const matPontoon = new THREE.MeshStandardMaterial({ color: 0x3474ea, roughness: 0.5, metalness: 0.04 });
  const matPontoonTop = new THREE.MeshStandardMaterial({ color: 0x6e9cf0, roughness: 0.5, metalness: 0.04 });
  const matDeck    = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.6, metalness: 0.02 });
  const matAlum    = new THREE.MeshStandardMaterial({ color: 0xd9dde3, roughness: 0.58, metalness: 0.08 });
  const matSteel   = new THREE.MeshStandardMaterial({ color: 0xb8bfc8, roughness: 0.5, metalness: 0.15 });
  const matDark    = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.1 });
  const matBlack   = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.55, metalness: 0.1 });
  const matBelt    = new THREE.MeshStandardMaterial({ color: 0x8e978a, roughness: 0.85, metalness: 0.02 });
  const matGreen   = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.55, metalness: 0.05 });
  const matGreenBox = new THREE.MeshStandardMaterial({ color: 0x166a3c, roughness: 0.55, metalness: 0.05 });
  const matBlade   = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.25, metalness: 0.7 });
  const matOrange  = new THREE.MeshStandardMaterial({ color: 0xf59e2b, roughness: 0.45, metalness: 0.05 });
  const matWhite   = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.5, metalness: 0.02 });
  const matRed     = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.5, metalness: 0.05 });
  const matYellow  = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const matFlake   = new THREE.MeshStandardMaterial({ color: 0xf2d16b, roughness: 0.7 });
  const matBeige   = new THREE.MeshStandardMaterial({ color: 0xe3cf9b, roughness: 0.6 });
  const matPlastic = new THREE.MeshPhysicalMaterial({ color: 0x2b9be6, transparent: true, opacity: 0.68, roughness: 0.1, metalness: 0, depthWrite: false });
  const matGlass   = new THREE.MeshPhysicalMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.28, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const matSolar   = new THREE.MeshStandardMaterial({ map: makeSolarTexture(THREE), roughness: 0.45, metalness: 0.1 });
  const matMesh    = new THREE.MeshStandardMaterial({ map: makeMeshTexture(THREE), transparent: true, opacity: 0.9, side: THREE.DoubleSide, roughness: 0.6 });
  const matBeacon  = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.6, roughness: 0.2 });
  const matProp    = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 });

  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const box = (w, h, d, mat, x, y, z, parent = root) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); parent.add(m); return m; };
  const bar = (p1, p2, thick = 0.075, mat = matAlum, parent = root) => {
    const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(v2, v1);
    const m = sh(new THREE.Mesh(new THREE.BoxGeometry(thick, dir.length(), thick), mat));
    m.position.copy(v1).add(v2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(m);
    return m;
  };

  // Hệ trục: mũi tàu +X, mạn phải (phía camera góc 3/4 trong video) +Z, mặt nước y = 0
  // Kích thước đo từ khung hình mặt ngang promo.mp4 (≈204 px / đơn vị, phao dài 2.75)
  const DECK_Y = 0.36, ROOF_Y = 2.18, REAR_X = -1.48, MID_X = -0.43, ROOF_FRONT_X = 0.9, FZ = 1.02;

  // 1. Hai phao catamaran bo tròn, xanh sáng, nửa chìm + mặt trên sáng hơn (đúng phản quang trong video)
  const pontoonGeo = makePontoonGeo(THREE, 2.75, 0.27, 0.42);
  const pontoonTopGeo = makePontoonGeo(THREE, 2.71, 0.25, 0.03);
  for (const s of [-1, 1]) {
    const p = sh(new THREE.Mesh(pontoonGeo, matPontoon));
    p.position.set(-0.22, 0.06, s * 0.96);
    const top = new THREE.Mesh(pontoonTopGeo, matPontoonTop);
    top.position.set(-0.22, 0.285, s * 0.96);
    root.add(p, top);
  }
  box(2.5, 0.08, 2.2, matDeck, -0.24, DECK_Y - 0.04, 0);

  // 2. Khung giàn ống vuông trắng xám: 2 cột sau, 2 cột giữa, xà mái vươn tới mũi, giằng chéo đặc trưng
  for (const s of [-1, 1]) {
    const z = s * FZ;
    bar([REAR_X, DECK_Y, z], [REAR_X, ROOF_Y, z]);
    bar([MID_X, DECK_Y, z], [MID_X, ROOF_Y, z]);
    bar([REAR_X, ROOF_Y, z], [ROOF_FRONT_X, ROOF_Y, z]);
    bar([REAR_X, ROOF_Y - 0.12, z], [MID_X, DECK_Y + 0.06, z], 0.07);    // giằng chéo từ đỉnh cột sau xuống chân cột giữa
    bar([REAR_X, ROOF_Y - 0.18, z], [ROOF_FRONT_X - 0.25, ROOF_Y - 0.18, z], 0.06); // xà mái thứ hai (khung mái 2 tầng)
    bar([REAR_X, DECK_Y + 0.04, z], [0.98, DECK_Y + 0.04, z], 0.065);
    bar([0.95, DECK_Y, s * 0.56], [0.95, 0.98, s * 0.56], 0.06);           // cột đỡ băng tải ở mép boong mũi     // viền boong
    bar([REAR_X, 0.95, z], [MID_X, 0.95, z], 0.06);                       // xà ngang giữa cabin
    bar([ROOF_FRONT_X, ROOF_Y, z], [ROOF_FRONT_X - 0.38, ROOF_Y - 0.42, z], 0.06); // chống mái trước
  }
  for (const x of [REAR_X, MID_X, ROOF_FRONT_X]) bar([x, ROOF_Y, -FZ], [x, ROOF_Y, FZ]);
  bar([REAR_X, DECK_Y + 0.04, -FZ], [REAR_X, DECK_Y + 0.04, FZ], 0.065);

  // 3. Mái pin mặt trời xanh navy kẻ ô + viền nhôm, chìa nhẹ ra 2 bên
  box(2.44, 0.06, 2.22, matAlum, -0.29, ROOF_Y + 0.07, 0);
  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.03, 2.14), matSolar);
  solarPanel.position.set(-0.29, ROOF_Y + 0.115, 0);
  root.add(solarPanel);

  // Đèn hiệu: thân trụ màu be (đúng video) + thấu kính đổi màu theo trạng thái an toàn
  const beaconBody = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 18), matBeige));
  beaconBody.position.set(REAR_X, ROOF_Y + 0.25, FZ - 0.04);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 18), matBeacon);
  beacon.position.set(REAR_X, ROOF_Y + 0.405, FZ - 0.04);
  const beaconLight = new THREE.PointLight(0x10b981, 0.6, 5);
  beaconLight.position.set(REAR_X, ROOF_Y + 0.6, FZ - 0.04);
  root.add(beaconBody, beacon, beaconLight);

  // Cảm biến mũi: hộp đen + nắp trụ xám treo dưới góc trước mái (mạn trái)
  box(0.24, 0.18, 0.2, matBlack, ROOF_FRONT_X + 0.04, ROOF_Y - 0.26, -FZ + 0.12);
  const lidar = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 18), matSteel));
  lidar.position.set(ROOF_FRONT_X + 0.04, ROOF_Y - 0.1, -FZ + 0.12);
  root.add(lidar);

  // camera quan sát băng tải: hộp đen treo trên thanh ngang trước cabin
  bar([MID_X, 1.86, 0.35], [0.22, 1.86, 0.35], 0.05);
  box(0.16, 0.14, 0.22, matBlack, 0.2, 1.75, 0.35);

  // 4. Thiết bị trong cabin: khối đen cao (tủ điện/pin), khối xanh lá, hộp đỏ đầu buồng ép
  box(0.12, 0.52, 0.2, matBlack, -1.0, 1.73, 0.42);
  box(0.18, 0.4, 0.26, matGreenBox, -0.32, 1.76, 0.18);
  box(0.22, 0.32, 0.22, matGreenBox, -0.95, DECK_Y + 0.16, -0.62);
  box(0.08, 0.32, 0.1, matBlack, -0.85, DECK_Y + 0.27, 0.5);
  box(0.36, 0.54, 0.3, matBlack, -0.62, DECK_Y + 0.27, -0.72);

  // 5. Băng tải nghiêng ~26°: đỉnh trong cabin (-0.19, 1.69) xuống chân trước mũi (2.45, 0.42)
  const BELT_TOP = [-0.19, 1.69], BELT_FOOT = [2.45, 0.42], BELT_W = 1.0;
  const BELT_LEN = Math.hypot(BELT_FOOT[0] - BELT_TOP[0], BELT_TOP[1] - BELT_FOOT[1]);
  const BELT_ANGLE = Math.atan2(BELT_TOP[1] - BELT_FOOT[1], BELT_FOOT[0] - BELT_TOP[0]);
  const conveyorGroup = new THREE.Group();
  conveyorGroup.position.set((BELT_TOP[0] + BELT_FOOT[0]) / 2, (BELT_TOP[1] + BELT_FOOT[1]) / 2, 0);
  conveyorGroup.rotation.z = -BELT_ANGLE;
  const beltBed = sh(new THREE.Mesh(new THREE.BoxGeometry(BELT_LEN, 0.1, BELT_W), matBelt));
  conveyorGroup.add(beltBed);
  for (const s of [-1, 1]) {
    // vách lưới 2 bên băng + ray lan can trắng (thấp: mép băng, cao: tay vịn) + cọc nối
    const meshWall = new THREE.Mesh(new THREE.PlaneGeometry(BELT_LEN, 0.24), matMesh);
    meshWall.position.set(0, -0.1, s * (BELT_W / 2 + 0.02));
    conveyorGroup.add(meshWall);
    bar([-BELT_LEN / 2, 0.1, s * 0.56], [BELT_LEN / 2 + 0.25, 0.1, s * 0.56], 0.06, matAlum, conveyorGroup);
    bar([-0.2, 0.26, s * 0.58], [BELT_LEN / 2 + 0.25, 0.26, s * 0.58], 0.065, matAlum, conveyorGroup);
    for (const x of [-0.2, 0.75, BELT_LEN / 2 + 0.25]) bar([x, 0.1, s * 0.56], [x, 0.26, s * 0.58], 0.055, matAlum, conveyorGroup);
  }
  bar([BELT_LEN / 2 + 0.25, 0.26, -0.58], [BELT_LEN / 2 + 0.25, 0.26, 0.58], 0.065, matAlum, conveyorGroup);
  const slats = [];
  const slatCount = 9;
  for (let i = 0; i < slatCount; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, BELT_W - 0.2), matDark);
    slat.userData.u = i / slatCount;
    conveyorGroup.add(slat);
    slats.push(slat);
  }
  // tấm dẫn hướng cam ở đỉnh băng đổ vào buồng ép
  const chute = sh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.9), matOrange));
  chute.position.set(-BELT_LEN / 2 - 0.12, 0.22, 0);
  chute.rotation.z = 0.5;
  conveyorGroup.add(chute);
  tagActuator(conveyorGroup, 'conveyor');
  root.add(conveyorGroup);

  for (const s of [-1, 1]) bar([0.85, DECK_Y + 0.04, s * FZ], [2.95, 0.03, s * 0.66], 0.065);
  // tấm gạt xám nhạt nằm sát mặt nước trước chân băng + 2 tấm chắn nghiêng nhỏ
  const scoop = sh(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.035, 1.18), matSteel));
  scoop.position.set(2.62, 0.2, 0);
  scoop.rotation.z = -0.3;
  root.add(scoop);
  for (const s of [-1, 1]) {
    const fin = sh(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.25, 0.03), matSteel));
    fin.position.set(2.45, 0.1, s * 0.64);
    fin.rotation.y = s * -0.08;
    root.add(fin);
  }

  // 6. Hai trụ dao cắt xanh đậm đứng ở 2 góc chân băng tải + lưỡi kim loại
  const cutters = [];
  for (const s of [-1, 1]) {
    const cutterPivot = new THREE.Group();
    cutterPivot.position.set(2.15, 0.3, s * 0.6);
    const drum = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 18), matGreen));
    cutterPivot.add(drum);
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.06), matBlade);
      blade.position.y = -0.22 + k * 0.14;
      blade.rotation.y = (k * Math.PI) / 3;
      cutterPivot.add(blade);
    }
    tagActuator(cutterPivot, 'cutter');
    root.add(cutterPivot);
    cutters.push(cutterPivot);
  }

  // 7. Hai cánh tay robot: cột đế trắng, khớp trụ cam, đoạn tay trắng dày, kẹp cam-đen (đúng boat_3)
  const robotArms = [];
  const makeArm = (x, z, side, baseH) => {
    const colBase = box(0.18, baseH, 0.18, matWhite, x, DECK_Y + baseH / 2, z);
    const collar = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 18), matOrange));
    collar.position.set(x, DECK_Y + baseH + 0.04, z);
    root.add(collar);
    const pivot = new THREE.Group();
    pivot.position.set(x, DECK_Y + baseH + 0.08, z);
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 18), matOrange);
    shoulder.rotation.x = Math.PI / 2;
    const upper = sh(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.78, 0.15), matWhite));
    upper.position.set(0, 0.38, 0);
    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.2, 18), matOrange);
    elbow.rotation.x = Math.PI / 2;
    elbow.position.set(0, 0.78, 0);
    const fore = sh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), matWhite));
    fore.position.set(-0.28, 0.78, 0);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 16), matOrange);
    wrist.position.set(-0.56, 0.72, 0);
    const gripPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.14), matOrange);
    gripPlate.position.set(-0.56, 0.62, 0);
    const fingerA = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.035), matBlack);
    fingerA.position.set(-0.62, 0.52, 0);
    const fingerB = fingerA.clone();
    fingerB.position.x = -0.5;
    pivot.add(shoulder, upper, elbow, fore, wrist, gripPlate, fingerA, fingerB);
    root.add(pivot);
    robotArms.push({ pivot, side });
    return colBase;
  };
  makeArm(0.38, 0.68, 1, 0.36);
  makeArm(0.86, -0.74, -1, 0.62);

  // thùng nhựa trong suốt xanh dương to ở boong mạn phải, chứa vụn nhựa vàng
  const plasticBin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.5), matPlastic);
  plasticBin.position.set(0.02, DECK_Y + 0.26, 0.66);
  root.add(plasticBin);
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.05), matFlake);
    f.position.set(0.02 + ((i * 37) % 9 - 4) * 0.055, DECK_Y + 0.06 + (i % 3) * 0.03, 0.66 + ((i * 53) % 7 - 3) * 0.05);
    f.rotation.y = i * 0.7;
    root.add(f);
  }

  // 8. Buồng ép ở giữa-sau: tấm đỏ đứng có logo trắng (nhìn từ đuôi), cụm con lăn trắng, hộp đỏ nén lên xuống
  const pressX = -0.67;
  const redPanel = box(0.05, 0.72, 0.92, matRed, REAR_X + 0.04, 1.34, 0);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.15), new THREE.MeshBasicMaterial({ map: makeLogoTexture(THREE), transparent: true }));
  logo.position.set(-0.03, 0.04, 0); logo.rotation.y = -Math.PI / 2;
  redPanel.add(logo);
  for (let i = 0; i < 6; i++) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 12), matWhite);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(REAR_X + 0.12 + i * 0.08, 1.8, 0);
    root.add(roller);
  }
  box(0.04, 0.6, 0.82, matGlass, pressX + 0.24, 1.2, 0);
  // máng con lăn trắng từ chân tấm đỏ dốc xuống nóc lồng chứa
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 12), matWhite);
    r.rotation.x = Math.PI / 2;
    r.position.set(REAR_X - 0.04 - i * 0.07, 0.96 - i * 0.03, 0);
    root.add(r);
  }
  const pressPlate = sh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.86), matRed));
  pressPlate.position.set(pressX, 1.74, 0);
  const pressStripe = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.4), matWhite);
  pressStripe.position.set(0, 0.03, 0.12);
  const pressRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 12), matSteel);
  pressRod.position.set(0, 0.28, 0);
  pressPlate.add(pressStripe, pressRod);
  tagActuator(pressPlate, 'press');
  root.add(pressPlate);

  // 9. Lồng chứa nhô ra sau đuôi: khung trắng, vách kính trong, khối lục bình ép xanh đậm, bàn con lăn trắng
  const binGroup = new THREE.Group();
  binGroup.position.set(-1.92, 0.72, 0);
  const BX = 0.4, BZ = 0.78;
  box(0.8, 0.05, 1.56, matDeck, 0, -0.36, 0, binGroup);
  for (const s of [-1, 1]) {
    const z = s * BZ;
    bar([-BX, -0.36, z], [-BX, 0.38, z], 0.06, matAlum, binGroup);
    bar([BX, -0.36, z], [BX, 0.38, z], 0.06, matAlum, binGroup);
    bar([-BX, 0.38, z], [BX, 0.38, z], 0.06, matAlum, binGroup);
    bar([-BX, -0.36, z], [BX, -0.36, z], 0.06, matAlum, binGroup);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.72), matGlass);
    side.position.set(0, 0.01, z);
    binGroup.add(side);
  }
  bar([-BX, 0.38, -BZ], [-BX, 0.38, BZ], 0.06, matAlum, binGroup);
  bar([BX, 0.38, -BZ], [BX, 0.38, BZ], 0.06, matAlum, binGroup);
  bar([-BX, -0.36, -BZ], [-BX, -0.36, BZ], 0.06, matAlum, binGroup);
  for (let i = 0; i < 7; i++) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 12), matWhite);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(0.3 - i * 0.1, 0.3, 0);
    binGroup.add(roller);
  }
  const biomassMat = new THREE.MeshStandardMaterial({ color: 0x2f5a32, roughness: 0.85, emissive: 0x052e16, emissiveIntensity: 0.2 });
  const biomass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.64, 0.9), biomassMat);
  biomass.position.y = -0.02;
  binGroup.add(biomass);
  // cửa xả: vách kính phía đuôi, bản lề dưới, mở nghiêng khi door = ON
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-BX, -0.34, 0);
  const doorPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 0.72), matGlass);
  doorPanel.rotation.y = Math.PI / 2;
  doorPanel.position.y = 0.36;
  const doorTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 1.56), matAlum);
  doorTop.position.y = 0.72;
  doorPivot.add(doorPanel, doorTop);
  binGroup.add(doorPivot);
  tagActuator(binGroup, 'door');
  root.add(binGroup);

  // 10. Chân chống đuôi hình chữ L trắng chìa ra 2 bên, cắm xuống nước, đầu chân vàng (đúng f_024/f_026)
  for (const s of [-1, 1]) {
    const zOut = s * 1.36;
    bar([-1.5, DECK_Y + 0.08, s * 1.0], [-1.5, DECK_Y + 0.08, zOut], 0.06);
    bar([-1.5, DECK_Y + 0.08, zOut], [-1.5, -0.24, zOut], 0.06);
    box(0.08, 0.06, 0.08, matYellow, -1.5, -0.26, zOut);
  }

  // 11. Hai chân vịt đuôi sau 2 phao
  const props = [];
  for (const s of [-1, 1]) {
    const z = s * 0.96;
    bar([-1.62, 0.32, z], [-1.62, -0.06, z], 0.05, matSteel);
    const propPivot = new THREE.Group();
    propPivot.position.set(-1.74, -0.04, z);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), matDark);
    hub.rotation.z = Math.PI / 2;
    propPivot.add(hub);
    for (let b = 0; b < 3; b++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.085), matProp);
      fin.rotation.x = (b * Math.PI * 2) / 3;
      propPivot.add(fin);
    }
    tagActuator(propPivot, 'motor');
    root.add(propPivot);
    props.push(propPivot);
  }

  return {
    root, slats, cutters, robotArms, pressPlate,
    biomass, biomassMat, doorPivot, props,
    beacon, matBeacon, beaconLight, matBelt,
    beltHalf: BELT_LEN / 2
  };
}

export function buildBoat3DStage() {
  const wrap = el('div', {
    id: 'overview-stage-3d-slot',
    class: 'w-full h-full flex flex-col gap-3 p-3 bg-[#0B0F19] select-none'
  });

  const canvasHost = el('div', { class: 'relative w-full h-[300px] lg:h-[340px] cursor-grab active:cursor-grabbing bg-[#0B0F19]' });
  const loadingMsg = el('div', {
    class: 'absolute inset-0 flex items-center justify-center text-xs font-mono text-cyan-300/90 pointer-events-none'
  }, 'Đang khởi tạo mô hình 3D tàu AquaHarvest…');
  canvasHost.append(loadingMsg);

  const presetBar = el('div', {
    class: 'flex items-center gap-0.5 text-[10px] font-semibold'
  });

  // Khung 1: Riêng mô hình tàu 3D (5/12 cột, không có overlay đè lên tàu)
  const boatCard = el('div', {
    class: 'md:col-span-5 flex flex-col rounded-xl overflow-hidden border border-slate-800 bg-[#0B0F19]'
  },
    el('div', { class: 'flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-950/90 border-b border-slate-800/90' },
      el('span', { class: 'text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300 whitespace-nowrap' }, 'Mô hình tàu 3D'),
      presetBar
    ),
    canvasHost
  );

  // Khung 2: Riêng Camera mũi tàu FPV 3D (tỷ lệ 5/12 chuẩn khung camera, hỗ trợ Webcam thật + AI nhận diện & tự động điều khiển)
  let realCamStream = null;
  let aiTimer = null;
  let aiInFlight = false;
  let aiAutoPilot = true;
  let lastAiConveyor = null;
  const aiCapture = typeof document !== 'undefined' ? document.createElement('canvas') : null;

  const bowCanvas = el('canvas', {
    class: 'w-full h-full block bg-[#0B0F19]'
  });
  const pipVideo = el('video', {
    class: 'hidden absolute inset-0 w-full h-full object-cover bg-black',
    autoplay: '', muted: '', playsinline: ''
  });
  pipVideo.muted = true;
  pipVideo.playsInline = true;

  const aiOverlay = el('canvas', {
    class: 'hidden absolute inset-0 w-full h-full pointer-events-none z-10'
  });
  const aiStatusText = el('span', { class: 'truncate font-mono text-[10px] text-emerald-300' }, 'AI: Đang quét...');
  const aiPilotBtn = el('button', {
    type: 'button',
    title: 'Bật / tắt AI tự động lái & vớt theo camera thật',
    class: 'px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-[9px] font-bold text-emerald-200 cursor-pointer shrink-0'
  }, 'AI Tự lái: BẬT');
  const aiHudBar = el('div', {
    class: 'hidden absolute bottom-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-2.5 py-1 bg-slate-950/80 backdrop-blur-sm border-t border-slate-800'
  }, aiStatusText, aiPilotBtn);

  aiPilotBtn.addEventListener('click', () => {
    aiAutoPilot = !aiAutoPilot;
    aiPilotBtn.textContent = aiAutoPilot ? 'AI Tự lái: BẬT' : 'AI Tự lái: TẮT';
    aiPilotBtn.className = aiAutoPilot
      ? 'px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-[9px] font-bold text-emerald-200 cursor-pointer shrink-0'
      : 'px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-bold text-slate-300 cursor-pointer shrink-0';
    if (!aiAutoPilot) {
      lastAiConveyor = null;
      const devId = liveState.activeBoatId || 'BOAT_01';
      fetch('/api/commands/thrust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: devId, left_pwm: 0, right_pwm: 0, source: 'ai' })
      }).catch(() => {});
    }
  });

  const pipRealBtn = el('button', {
    type: 'button',
    title: 'Chuyển giữa Camera 3D mũi tàu và Webcam thật (tự động chạy AI nhận diện)',
    class: 'px-2 py-0.5 rounded-md bg-slate-800 hover:bg-cyan-500/25 border border-slate-700 text-[10px] font-bold text-cyan-200 cursor-pointer transition-colors'
  }, 'Cam thật');

  const camCard = el('div', {
    id: 'boat3d-bow-pip',
    class: 'md:col-span-7 flex flex-col rounded-xl overflow-hidden border border-slate-800 bg-[#0B0F19]'
  },
    el('div', { class: 'flex items-center justify-between gap-1.5 px-3 py-1.5 bg-slate-950/90 border-b border-slate-800/90' },
      el('span', { class: 'inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-200 whitespace-nowrap' },
        el('span', { class: 'w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse' }), 'Camera mũi tàu'),
      pipRealBtn
    ),
    el('div', { class: 'relative w-full h-[300px] lg:h-[340px] bg-[#0B0F19] overflow-hidden' },
      bowCanvas,
      pipVideo,
      aiOverlay,
      aiHudBar
    )
  );

  const aiCmdDot = el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0' });
  const aiCmdDir = el('span', { class: 'font-mono text-[10px] font-bold text-slate-200 truncate' }, 'CHỜ CAM THẬT');
  const aiCmdPwm = el('span', { class: 'font-mono text-[10px] font-bold text-cyan-300 tabular-nums' }, '0 / 0');
  const aiCmdHarvest = el('span', { class: 'font-mono text-[10px] font-bold text-slate-400 truncate' }, 'DỪNG');
  const aiCmdMeta = el('span', { class: 'font-mono text-[10px] font-bold text-slate-300 tabular-nums truncate' }, '0 mục tiêu');
  const aiLogList = el('div', { class: 'flex flex-col gap-0.5 font-mono text-[9.5px] text-slate-400 leading-tight' },
    el('div', { class: 'text-slate-500' }, 'Bật "Cam thật" trên khung Camera mũi tàu để AI nhận diện & xuất lệnh tự động.')
  );
  const aiLogRows = [];

  const updateAiCmdPanel = ({ active = false, dir, left = 0, right = 0, harvestText, harvestTone = 'off', meta, logLine }) => {
    aiCmdDot.className = 'w-1.5 h-1.5 rounded-full shrink-0 ' + (
      harvestTone === 'crit' ? 'bg-red-500 animate-pulse' :
      active ? 'bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse' : 'bg-slate-500'
    );
    if (dir !== undefined) aiCmdDir.textContent = dir;
    aiCmdPwm.textContent = `${left} / ${right}`;
    if (harvestText !== undefined) {
      aiCmdHarvest.textContent = harvestText;
      aiCmdHarvest.className = 'font-mono text-[10px] font-bold truncate ' + (
        harvestTone === 'on' ? 'text-emerald-400' :
        harvestTone === 'crit' ? 'text-red-400' :
        harvestTone === 'warn' ? 'text-amber-300' : 'text-slate-400'
      );
    }
    if (meta !== undefined) aiCmdMeta.textContent = meta;
    if (logLine) {
      const ts = new Date().toTimeString().slice(0, 8);
      aiLogRows.unshift(`${ts} · ${logLine}`);
      if (aiLogRows.length > 3) aiLogRows.pop();
      aiLogList.replaceChildren(...aiLogRows.map((line, i) => el('div', {
        class: i === 0 ? 'text-cyan-200 truncate' : 'text-slate-500 truncate'
      }, line)));
    }
  };

  const stopCamAI = () => {
    if (aiTimer) { clearInterval(aiTimer); aiTimer = null; }
    aiInFlight = false;
    lastAiConveyor = null;
    const ctx = aiOverlay.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, aiOverlay.width, aiOverlay.height);
    aiOverlay.classList.add('hidden');
    aiHudBar.classList.add('hidden');
    updateAiCmdPanel({ active: false, dir: 'CHỜ CAM THẬT', left: 0, right: 0, harvestText: 'DỪNG', harvestTone: 'off', meta: '0 mục tiêu' });
  };

  const runCamAIDetect = async () => {
    if (!realCamStream || !aiCapture || aiInFlight || document.hidden || !visible || pipVideo.readyState < 2) return;
    aiInFlight = true;
    const t0 = performance.now();
    try {
      const vw = pipVideo.videoWidth || 640;
      const vh = pipVideo.videoHeight || 480;
      const scale = Math.min(1, 640 / Math.max(vw, 1));
      const tw = Math.round(vw * scale);
      const th = Math.round(vh * scale);
      aiCapture.width = tw;
      aiCapture.height = th;
      aiCapture.getContext('2d').drawImage(pipVideo, 0, 0, tw, th);
      const b64 = aiCapture.toDataURL('image/jpeg', 0.72).split(',')[1];

      const res = await fetch('/api/ai/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: b64 })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || `HTTP ${res.status}`);

      const preds = json.data || [];
      drawBoxes(aiOverlay, pipVideo, preds, tw, th);
      const steer = computeSteering(preds, tw, th);
      const ms = Math.round(performance.now() - t0);
      aiStatusText.textContent = `AI: ${preds.length} mục tiêu · ${steer.dir} · ${ms}ms`;

      // Điều khiển tự động an toàn: tôn trọng E-Stop, RTB, đầy khoang (>=95%), pin yếu (<=20%), kẹt băng tải (>12A)
      const nav = liveState.navigation || {};
      const pwr = liveState.power || {};
      const blocked = nav.nav_mode === 'EMERGENCY_HALT' || nav.nav_mode === 'RETURN_TO_BASE'
        || (pwr.bin_load_mass_kg || 0) >= 95 || (pwr.battery_soc ?? 100) <= 20 || (pwr.conveyor_current_a || 0) > 12;
      if (aiAutoPilot && !blocked) {
        const devId = liveState.activeBoatId || 'BOAT_01';
        fetch('/api/commands/thrust', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_id: devId, left_pwm: steer.left, right_pwm: steer.right, source: 'ai' })
        }).catch(() => {});
        if (lastAiConveyor !== steer.conveyor) {
          lastAiConveyor = steer.conveyor;
          const actConv = steer.conveyor ? 'CONVEYOR_START' : 'CONVEYOR_STOP';
          const actCut = steer.conveyor ? 'CUTTER_START' : 'CUTTER_STOP';
          fetch('/api/commands/actuator', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ device_id: devId, action: actConv, source: 'ai' })
          }).catch(() => {});
          fetch('/api/commands/actuator', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ device_id: devId, action: actCut, source: 'ai' })
          }).catch(() => {});
        }
        updateAiCmdPanel({
          active: true,
          dir: steer.dir,
          left: steer.left,
          right: steer.right,
          harvestText: steer.conveyor ? 'BẬT BĂNG TẢI + DAO' : 'TẠM DỪNG',
          harvestTone: steer.conveyor ? 'on' : 'off',
          meta: `${preds.length} mục tiêu · ${ms}ms`,
          logLine: `${steer.dir} · PWM ${steer.left}/${steer.right} · ${steer.conveyor ? 'VỚT' : 'CHỜ'}`
        });
      } else {
        updateAiCmdPanel({
          active: false,
          dir: blocked ? 'KHÓA AN TOÀN' : `${steer.dir} (CHỈ XEM)`,
          left: 0,
          right: 0,
          harvestText: blocked ? 'BỊ KHÓA' : 'TẮT TỰ LÁI',
          harvestTone: blocked ? 'crit' : 'warn',
          meta: `${preds.length} mục tiêu · ${ms}ms`,
          logLine: blocked ? `Chặn lệnh AI (${nav.nav_mode || 'AN TOÀN'})` : undefined
        });
      }
    } catch (err) {
      aiStatusText.textContent = `AI: ${err.message || 'Đang kết nối...'}`;
      updateAiCmdPanel({ active: false, dir: 'LỖI AI', left: 0, right: 0, harvestText: 'DỪNG', harvestTone: 'crit', meta: err.message || 'Lỗi kết nối' });
    } finally {
      aiInFlight = false;
    }
  };

  const stopRealCam = () => {
    stopCamAI();
    if (realCamStream) {
      realCamStream.getTracks().forEach((t) => t.stop());
      realCamStream = null;
    }
    pipVideo.srcObject = null;
    pipVideo.classList.add('hidden');
    bowCanvas.classList.remove('hidden');
    pipRealBtn.textContent = 'Cam thật';
  };
  pipRealBtn.addEventListener('click', async () => {
    if (realCamStream) { stopRealCam(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (typeof window.scadaToast === 'function') window.scadaToast('Trình duyệt không hỗ trợ webcam', 'warn');
      return;
    }
    try {
      realCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      pipVideo.srcObject = realCamStream;
      pipVideo.classList.remove('hidden');
      bowCanvas.classList.add('hidden');
      aiOverlay.classList.remove('hidden');
      aiHudBar.classList.remove('hidden');
      aiStatusText.textContent = 'AI: Đang khởi động nhận diện...';
      await pipVideo.play().catch(() => {});
      pipRealBtn.textContent = 'Cam 3D';
      runCamAIDetect();
      aiTimer = setInterval(runCamAIDetect, 700);
    } catch {
      if (typeof window.scadaToast === 'function') window.scadaToast('Không mở được webcam (đang dùng Camera 3D mũi tàu)', 'warn');
    }
  });

  // Nút mở khóa nhanh khi tàu đang RTB / đầy khoang để lái thử ngay
  const unlockBtn = el('button', {
    type: 'button',
    class: 'hidden inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold shadow cursor-pointer active:scale-95'
  }, 'Mở khóa / Xả tải');
  unlockBtn.addEventListener('click', async () => {
    const res = await resumeOperation();
    if (typeof window.scadaToast === 'function') {
      window.scadaToast(res && res.ok ? 'Đã xả tải & mở khóa điều khiển tàu!' : 'Không mở khóa được', res && res.ok ? 'ok' : 'warn');
    }
  });

  // Cụm chuyển nhanh 3 chế độ tàu (Tự động | Bán tự động | Thủ công)
  const mode3dBtns = [
    ['AUTO', 'Tự động'],
    ['SEMI_AUTO', 'Bán tự động'],
    ['MANUAL', 'Thủ công']
  ].map(([mId, lbl]) => {
    const b = el('button', {
      type: 'button',
      'data-3d-mode': mId,
      class: 'flex-1 px-2 py-1 rounded-md text-[10px] font-bold text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap'
    }, lbl);
    b.addEventListener('click', async () => {
      const res = await setVesselMode(mId);
      if (typeof window.scadaToast === 'function') {
        window.scadaToast(res.ok ? `Đã chuyển sang chế độ ${lbl}` : (res.message || 'Không đổi được chế độ'), res.ok ? 'ok' : 'warn');
      }
    });
    return b;
  });
  const mode3dBar = el('div', {
    class: 'inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800'
  }, ...mode3dBtns);

  const isManualDriveAllowed = () => {
    const nav = liveState.navigation || {};
    if (nav.nav_mode === 'EMERGENCY_HALT') return false;
    if (nav.nav_mode === 'MANUAL') return true;
    if (nav.nav_mode === 'SEMI_AUTO') {
      const sc = nav.semi_config || { auto_nav: true };
      return !sc.auto_nav;
    }
    return false;
  };

  // Cụm D-Pad điều khiển lái tàu thật (giữ để chạy, thả để dừng, gửi POST /api/commands/thrust)
  const driveState = { fwd: 0, turn: 0 };
  let lastSentKey = '';
  const sendThrust = (leftPwm, rightPwm) => {
    const k = `${leftPwm},${rightPwm}`;
    if (k === lastSentKey) return;
    lastSentKey = k;
    const isEstop = liveState.navigation && liveState.navigation.nav_mode === 'EMERGENCY_HALT';
    if (isEstop && (leftPwm !== 0 || rightPwm !== 0)) {
      if (typeof window.scadaToast === 'function') window.scadaToast('Đang E-STOP — hãy nhả E-Stop trước khi lái tàu!', 'crit');
      return;
    }
    if ((leftPwm !== 0 || rightPwm !== 0) && !isManualDriveAllowed()) {
      if (typeof window.scadaToast === 'function') window.scadaToast('Đang ở chế độ Tự lái — bấm "Thủ công" hoặc tắt Tự lái để điều khiển tay!', 'warn');
      return;
    }
    const devId = liveState.activeBoatId || 'BOAT_01';
    fetch('/api/commands/thrust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_id: devId, left_pwm: leftPwm, right_pwm: rightPwm })
    }).catch(() => {});
  };
  const applyDrive = () => {
    const isEstop = liveState.navigation && liveState.navigation.nav_mode === 'EMERGENCY_HALT';
    if (isEstop) { driveState.fwd = 0; driveState.turn = 0; sendThrust(0, 0); return; }
    let l = driveState.fwd * 185 - driveState.turn * 125;
    let r = driveState.fwd * 185 + driveState.turn * 125;
    l = Math.max(-220, Math.min(220, Math.round(l)));
    r = Math.max(-220, Math.min(220, Math.round(r)));
    sendThrust(l, r);
  };

  const makePadBtn = (label, title, onDown, onUp, extra = '') => {
    const b = el('button', {
      type: 'button',
      title,
      class: `w-7 h-6 rounded-md bg-slate-900/85 hover:bg-cyan-500/30 active:bg-cyan-500/60 border border-white/15 text-white text-[10px] font-extrabold flex items-center justify-center shadow cursor-pointer select-none touch-none ${extra}`
    }, label);
    const down = (e) => { e.preventDefault(); b.classList.add('ring-2', 'ring-cyan-400'); onDown(); applyDrive(); };
    const up = () => { b.classList.remove('ring-2', 'ring-cyan-400'); onUp(); applyDrive(); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    return b;
  };
  const stopBtn = el('button', {
    type: 'button',
    title: 'Dừng tàu (Space)',
    class: 'w-7 h-6 rounded-md bg-red-600/85 hover:bg-red-500 border border-red-300/40 text-white text-[9px] font-extrabold flex items-center justify-center shadow cursor-pointer'
  }, '■');
  stopBtn.addEventListener('click', () => {
    driveState.fwd = 0; driveState.turn = 0;
    lastSentKey = '';
    sendThrust(0, 0);
  });

  const dpadLabel = el('span', { class: 'text-[9px] font-mono text-cyan-300 font-bold tracking-wider' }, 'LÁI TÀU (WASD)');
  const dpadGrid = el('div', {
    class: 'flex flex-col items-center gap-0.5 shrink-0'
  },
    makePadBtn('▲', 'Tiến (W)', () => { driveState.fwd = 1; }, () => { if (driveState.fwd === 1) driveState.fwd = 0; }),
    el('div', { class: 'flex items-center gap-0.5' },
      makePadBtn('◀', 'Rẽ trái (A)', () => { driveState.turn = 1; }, () => { if (driveState.turn === 1) driveState.turn = 0; }),
      stopBtn,
      makePadBtn('▶', 'Rẽ phải (D)', () => { driveState.turn = -1; }, () => { if (driveState.turn === -1) driveState.turn = 0; })
    ),
    makePadBtn('▼', 'Lùi (S)', () => { driveState.fwd = -1; }, () => { if (driveState.fwd === -1) driveState.fwd = 0; })
  );

  const makeControlBtn = (key, label) => {
    const dot = el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0' });
    const val = el('span', { class: 'font-mono text-[10px] font-bold text-slate-100 tabular-nums leading-none' }, 'TẮT');
    const chip = el('button', {
      type: 'button',
      title: `Bật / tắt ${ACT_LABELS[key] || label}`,
      class: 'flex flex-col items-start justify-center gap-1 px-2 py-1.5 hover:bg-slate-800/75 text-left transition-colors cursor-pointer active:bg-slate-800'
    },
      el('span', { class: 'text-[8px] font-medium uppercase tracking-wider text-slate-400 leading-none whitespace-nowrap' }, label),
      el('span', { class: 'inline-flex items-center gap-1 whitespace-nowrap' }, dot, val)
    );
    chip.addEventListener('click', () => trigger3DActuator(key));
    return { chip, dot, val };
  };
  const makeReadout = (label) => {
    const dot = el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0' });
    const val = el('span', { class: 'font-mono text-[10px] font-bold text-slate-100 tabular-nums leading-none' }, '0%');
    const chip = el('div', {
      class: 'flex flex-col items-start justify-center gap-1 px-2 py-1.5 text-left'
    },
      el('span', { class: 'text-[8px] font-medium uppercase tracking-wider text-slate-400 leading-none whitespace-nowrap' }, label),
      el('span', { class: 'inline-flex items-center gap-1 whitespace-nowrap' }, dot, val)
    );
    return { chip, dot, val };
  };
  const hud = {
    cutter: makeControlBtn('cutter', 'Dao cắt'),
    conveyor: makeControlBtn('conveyor', 'Băng tải'),
    press: makeControlBtn('press', 'Ép'),
    door: makeControlBtn('door', 'Cửa'),
    prop: makeControlBtn('motor', 'Motor'),
    bin: makeReadout('Khoang')
  };
  const statusTable = el('div', {
    role: 'region',
    'aria-label': 'Trạng thái hoạt động tàu',
    class: 'w-full grid grid-cols-3 sm:grid-cols-6 rounded-lg overflow-hidden bg-slate-900/75 border border-slate-800 divide-x divide-y sm:divide-y-0 divide-slate-800'
  }, hud.cutter.chip, hud.conveyor.chip, hud.press.chip, hud.door.chip, hud.prop.chip, hud.bin.chip);

  // Khung 3: Thanh nút điều khiển & trạng thái thu gọn tối đa (7/12 hàng dưới)
  const ctrlCard = el('div', {
    class: 'md:col-span-7 flex flex-col rounded-xl overflow-hidden border border-slate-800 bg-[#0B0F19]'
  },
    el('div', { class: 'flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-950/90 border-b border-slate-800/90' },
      el('div', { class: 'flex items-center gap-2' },
        el('span', { class: 'text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300 whitespace-nowrap' }, 'Điều khiển'),
        dpadLabel
      ),
      el('div', { class: 'flex items-center gap-1.5' }, mode3dBar, unlockBtn)
    ),
    el('div', { class: 'flex flex-col sm:flex-row items-center gap-2.5 px-2.5 py-2' },
      dpadGrid,
      el('div', { class: 'flex-1 w-full' }, statusTable)
    )
  );

  // Khung 4: Riêng khung thể hiện lệnh điều khiển của AI (5/12 hàng dưới)
  const makeAiCell = (lbl, valEl) => el('div', { class: 'flex flex-col gap-0.5 px-2 py-1 min-w-0' },
    el('span', { class: 'text-[8px] font-medium uppercase tracking-wider text-slate-400 leading-none' }, lbl),
    valEl
  );
  const aiCmdCard = el('div', {
    id: 'boat3d-ai-cmd-panel',
    class: 'md:col-span-5 flex flex-col rounded-xl overflow-hidden border border-slate-800 bg-[#0B0F19]'
  },
    el('div', { class: 'flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-950/90 border-b border-slate-800/90' },
      el('span', { class: 'inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300 whitespace-nowrap' },
        aiCmdDot, 'Lệnh điều khiển AI'),
      el('span', { class: 'text-[9px] font-mono text-slate-400 whitespace-nowrap' }, 'Vision Autopilot')
    ),
    el('div', { class: 'flex-1 flex flex-col justify-between gap-1.5 p-2' },
      el('div', { class: 'grid grid-cols-2 sm:grid-cols-4 rounded-lg bg-slate-900/75 border border-slate-800 divide-x divide-y sm:divide-y-0 divide-slate-800' },
        makeAiCell('Hướng lái', aiCmdDir),
        makeAiCell('PWM L / R', aiCmdPwm),
        makeAiCell('Thu gom', aiCmdHarvest),
        makeAiCell('Nhận diện', aiCmdMeta)
      ),
      el('div', { class: 'px-2 py-1 rounded-md bg-slate-950/80 border border-slate-800/80' }, aiLogList)
    )
  );

  const topRow = el('div', {
    class: 'w-full grid grid-cols-1 md:grid-cols-12 gap-3'
  }, boatCard, camCard);

  const bottomRow = el('div', {
    class: 'w-full grid grid-cols-1 md:grid-cols-12 gap-3'
  }, ctrlCard, aiCmdCard);

  wrap.append(topRow, bottomRow);

  if (typeof window === 'undefined') return { el: wrap, setVisible: () => {} };

  let visible = true;
  let liveState = {
    actuators: { motor: false, conveyor: false, cutter: false, press: false, door: false },
    power: { motor_left_pwm: 0, motor_right_pwm: 0, bin_load_mass_kg: 0, conveyor_current_a: 0 },
    navigation: { nav_mode: 'AUTO_CRUISE', speed_kmh: 0, heading_deg: 0 }
  };

  async function trigger3DActuator(key) {
    const cur = !!(liveState.actuators && liveState.actuators[key]);
    const nextOn = !cur;
    const lock = nextOn ? interlockReason(key) : null;
    if (lock) {
      if (typeof window.scadaToast === 'function') window.scadaToast(`Khoá ${ACT_LABELS[key] || key}: ${lock}`, 'warn');
      return;
    }
    if (key === 'door' && nextOn && typeof window.scadaConfirm === 'function') {
      const ok = await window.scadaConfirm({
        title: 'Mở cửa xả tải khoang chứa?',
        message: 'Đảm bảo tàu đã cập trạm tiếp nhận trước khi xả lục bình ra khỏi khoang.',
        confirmText: 'Mở cửa xả',
        danger: true
      });
      if (!ok) return;
    }
    const t0 = performance.now();
    const res = await setActuator(key, nextOn);
    const ms = Math.round(performance.now() - t0);
    if (typeof window.scadaToast === 'function') {
      if (res && res.ok) {
        window.scadaToast(`${ACT_LABELS[key] || key}: Đã ${nextOn ? 'bật' : 'tắt'} · ${ms}ms`, 'ok');
      } else {
        window.scadaToast((res && res.message) || `Không điều khiển được ${ACT_LABELS[key] || key}`, 'crit');
      }
    }
  }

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
    unlockBtn.classList.toggle('hidden', !(binPct >= 95 || nav.nav_mode === 'RETURN_TO_BASE'));
    const curMode = nav.nav_mode || 'AUTO';
    mode3dBtns.forEach((b) => {
      const act = b.dataset['3dMode'] === curMode;
      b.classList.toggle('bg-cyan-500', act);
      b.classList.toggle('text-slate-950', act);
      b.classList.toggle('text-slate-300', !act);
    });
    const canDrive = isManualDriveAllowed();
    dpadLabel.textContent = canDrive ? 'LÁI TÀU (WASD)' : 'ĐANG TỰ LÁI (KHÓA TAY)';
    dpadLabel.className = 'text-[9px] font-mono font-bold tracking-wider ' + (canDrive ? 'text-cyan-300' : 'text-amber-300');
  };

  const unsub = subscribe((s) => {
    liveState = s;
    updateHud(s);
  });

  let targetCam = { ...CAMERA_PRESETS.iso };
  let camState = { ...CAMERA_PRESETS.iso };

  [['iso', '3/4'], ['side', 'Ngang'], ['bow', 'Mũi'], ['top', 'Trên']].forEach(([k, label]) => {
    const b = el('button', {
      type: 'button',
      class: 'px-1.5 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer'
    }, label);
    b.addEventListener('click', () => { targetCam = { ...CAMERA_PRESETS[k] }; });
    presetBar.append(b);
  });

  let renderer = null, rafId = 0, ro = null;

  loadThree().then((THREE) => {
    loadingMsg.remove();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f19);

    const camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.1, 80);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    canvasHost.append(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';

    // Ánh sáng studio SCADA tối giúp nổi khối mô hình tàu 3D
    scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 1.45);
    sun.position.set(6, 11, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 26;
    sun.shadow.camera.left = -5;
    sun.shadow.camera.right = 5;
    sun.shadow.camera.top = 5;
    sun.shadow.camera.bottom = -5;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0x38bdf8, 0.45);
    fill.position.set(-7, 5, -5);
    scene.add(fill);

    const rig = buildBoatRig(THREE);
    scene.add(rig.root);

    // Camera góc nhìn thứ nhất gắn ngay trên mũi tàu (FPV Bow Camera)
    const bowCamera = new THREE.PerspectiveCamera(58, 210 / 132, 0.1, 60);
    bowCamera.position.set(0.85, 1.88, 0);
    bowCamera.lookAt(5.5, 0.15, 0);
    rig.root.add(bowCamera);

    // Hỗ trợ lái tàu bằng bàn phím W/A/S/D hoặc phím mũi tên khi khung 3D hiển thị
    const onKeyDown = (e) => {
      if (!visible) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') { driveState.fwd = 1; applyDrive(); }
      else if (k === 's' || k === 'arrowdown') { driveState.fwd = -1; applyDrive(); }
      else if (k === 'a' || k === 'arrowleft') { driveState.turn = 1; applyDrive(); }
      else if (k === 'd' || k === 'arrowright') { driveState.turn = -1; applyDrive(); }
      else if (k === ' ') { driveState.fwd = 0; driveState.turn = 0; lastSentKey = ''; sendThrust(0, 0); }
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if ((k === 'w' || k === 'arrowup') && driveState.fwd === 1) { driveState.fwd = 0; applyDrive(); }
      else if ((k === 's' || k === 'arrowdown') && driveState.fwd === -1) { driveState.fwd = 0; applyDrive(); }
      else if ((k === 'a' || k === 'arrowleft') && driveState.turn === 1) { driveState.turn = 0; applyDrive(); }
      else if ((k === 'd' || k === 'arrowright') && driveState.turn === -1) { driveState.turn = 0; applyDrive(); }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const pickActuator = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(rig.root.children, true);
      for (const h of hits) {
        if (h.object && h.object.userData && h.object.userData.actuator) return h.object.userData.actuator;
      }
      return null;
    };

    let dragging = false, downX = 0, downY = 0, lastX = 0, lastY = 0;
    canvasHost.addEventListener('pointerdown', (e) => {
      dragging = true; downX = lastX = e.clientX; downY = lastY = e.clientY;
      canvasHost.setPointerCapture(e.pointerId);
    });
    canvasHost.addEventListener('pointermove', (e) => {
      if (dragging) {
        targetCam.theta -= (e.clientX - lastX) * 0.008;
        targetCam.phi = Math.max(0.22, Math.min(1.42, targetCam.phi - (e.clientY - lastY) * 0.006));
        lastX = e.clientX; lastY = e.clientY;
        return;
      }
      const key = pickActuator(e.clientX, e.clientY);
      canvasHost.style.cursor = key ? 'pointer' : 'grab';
      hoverHint.textContent = key
        ? `Click để bật/tắt: ${ACT_LABELS[key]}`
        : 'Click trực tiếp lên bộ phận 3D hoặc nút bên dưới để điều khiển';
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (e && e.type === 'pointerup' && Math.hypot(e.clientX - downX, e.clientY - downY) <= 6) {
        const key = pickActuator(e.clientX, e.clientY);
        if (key) trigger3DActuator(key);
      }
    };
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

      camState.theta += (targetCam.theta - camState.theta) * 0.12;
      camState.phi += (targetCam.phi - camState.phi) * 0.12;
      camState.radius += (targetCam.radius - camState.radius) * 0.12;
      camera.position.set(
        camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta),
        camState.radius * Math.cos(camState.phi) + 0.90,
        camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta)
      );
      camera.lookAt(0.05, 0.85, 0);

      const a = liveState.actuators || {};
      const p = liveState.power || {};
      const nav = liveState.navigation || {};
      const isEstop = nav.nav_mode === 'EMERGENCY_HALT';
      const stall = (p.conveyor_current_a || 0) > 12;

      const lPwmLive = isEstop ? 0 : (driveState.fwd || driveState.turn ? (driveState.fwd * 185 - driveState.turn * 125) : (p.motor_left_pwm || (a.motor ? 120 : 0)));
      const rPwmLive = isEstop ? 0 : (driveState.fwd || driveState.turn ? (driveState.fwd * 185 + driveState.turn * 125) : (p.motor_right_pwm || (a.motor ? 120 : 0)));

      // Thân tàu đứng yên cố định (không giả lập lênh đênh), chỉ đồng bộ các động cơ/cơ cấu
      rig.root.position.set(0, 0, 0);
      rig.root.rotation.set(0, 0, 0);

      // 1. Dao cắt xoay thực tế
      if (a.cutter && !isEstop) {
        rig.cutters[0].rotation.y += dt * 12.0;
        rig.cutters[1].rotation.y -= dt * 12.0;
      }

      // 2. Băng tải thanh gạt chạy lên buồng ép
      if (a.conveyor && !isEstop && !stall) {
        beltOffset = (beltOffset + dt * 0.44) % 1;
      }
      rig.slats.forEach((s) => {
        const u = (s.userData.u + beltOffset) % 1;
        s.position.set(rig.beltHalf - 0.04 - u * (rig.beltHalf * 2 - 0.08), 0.08, 0);
      });
      rig.matBelt.emissive.setHex(stall ? 0x991b1b : 0x000000);

      // 3. Cặp cánh tay robot phân loại rác gắp nhịp nhàng
      const armActive = (a.conveyor || a.cutter) && !isEstop;
      rig.robotArms.forEach(({ pivot, side }, idx) => {
        const targetRot = armActive ? Math.sin(t * 2.5 + idx * 1.6) * 0.26 : 0;
        pivot.rotation.y += (targetRot - pivot.rotation.y) * 0.1;
        pivot.rotation.z = side * (armActive ? Math.cos(t * 2.1 + idx) * 0.07 : 0);
      });

      // 4. Buồng ép đỏ nén lên xuống
      if (a.press && !isEstop) pressPhase += dt * 3.4;
      const pressY = (a.press && !isEstop) ? 1.48 + Math.sin(pressPhase) * 0.24 : 1.74;
      rig.pressPlate.position.y += (pressY - rig.pressPlate.position.y) * 0.14;

      // 5. Khoang lưới chứa dâng theo % tải
      const binFrac = Math.max(0.05, Math.min(1, (p.bin_load_mass_kg || 0) / 100));
      rig.biomass.scale.y += (binFrac - rig.biomass.scale.y) * 0.1;
      rig.biomass.position.y = -0.34 + (0.64 * rig.biomass.scale.y) / 2;
      rig.biomassMat.emissive.setHex(binFrac >= 0.95 ? 0x7f1d1d : (binFrac >= 0.80 ? 0x78350f : 0x052e16));

      // 6. Cửa xả mở nghiêng 65°
      const targetDoor = a.door ? 1.15 : 0;
      rig.doorPivot.rotation.z += (targetDoor - rig.doorPivot.rotation.z) * 0.12;

      // 7. Chân vịt trái/phải xoay theo PWM thực tế (kể cả khi đang nhấn lái WASD/D-Pad)
      rig.props[0].rotation.x += dt * (lPwmLive / 10);
      rig.props[1].rotation.x += dt * (rPwmLive / 10);

      // 8. Đèn hiệu Beacon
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

      // 1. Render Camera Mũi Tàu FPV sang khung riêng (dùng chung 1 WebGL context, không đè lên tàu 3D)
      const bowCtx = bowCanvas.getContext('2d');
      if (!realCamStream && bowCtx && bowCanvas.clientWidth > 20 && bowCanvas.clientHeight > 20) {
        const bw = bowCanvas.clientWidth;
        const bh = bowCanvas.clientHeight;
        if (bowCanvas.width !== bw || bowCanvas.height !== bh) {
          bowCanvas.width = bw;
          bowCanvas.height = bh;
        }
        bowCamera.aspect = bw / bh;
        bowCamera.updateProjectionMatrix();
        renderer.render(scene, bowCamera);
        bowCtx.drawImage(renderer.domElement, 0, 0, bw, bh);
      }

      // 2. Render mô hình tàu 3D sạch vào Khung 1
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);
  }).catch(() => {
    loadingMsg.textContent = 'Không thể tải WebGL Three.js (chuyển sang tab Video 3D để xem).';
  });

  window.addEventListener('pagehide', () => {
    unsub();
    stopRealCam();
    if (rafId) cancelAnimationFrame(rafId);
    if (ro) ro.disconnect();
    if (renderer) renderer.dispose();
  }, { once: true });

  return {
    el: wrap,
    setVisible: (v) => { visible = !!v; }
  };
}
