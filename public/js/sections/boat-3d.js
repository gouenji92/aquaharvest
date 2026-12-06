// Digital Twin 3D thời gian thực của tàu thu gom lục bình AquaHarvest (Three.js WebGL).
// Tái thiết kế chuẩn tỷ lệ theo mặt cắt ngang & góc 3/4 từ promo.mp4:
// - 2 phao Catamaran xanh dương bo tròn ngập nửa nước + sàn boong trắng
// - Khung giàn nhôm + thanh giằng chéo + mái tấm pin mặt trời cell xanh navy
// - Băng tải nghiêng khít từ mặt nước lên buồng ép kính trong suốt + phễu chữ V + 2 trụ dao cắt xanh đậm
// - Cặp cánh tay robot phân loại rác (trắng + khớp cam) + thùng nhựa trong suốt bên hông
// - Buồng ép thủy lực đỏ + lồng chứa lưới mắt cáo phía sau đuôi + cửa xả mở nghiêng + 2 chân vịt PWM
import { el } from '../control/ui.js';
import { subscribe, setActuator, setVesselMode, interlockReason, resumeOperation } from '../control/data-hub.js';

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
  g.addColorStop(0, '#132a5c');
  g.addColorStop(0.5, '#1d3f85');
  g.addColorStop(1, '#0f234c');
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

function buildBoatRig(THREE) {
  const root = new THREE.Group();

  // Vật liệu chuẩn công nghiệp khớp bảng màu video gốc
  const matPontoon = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.28, metalness: 0.18 });
  const matDeck    = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.18 });
  const matAlum    = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.26, metalness: 0.68 });
  const matSteel   = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.72 });
  const matDark    = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.42 });
  const matBelt    = new THREE.MeshStandardMaterial({ color: 0x4b5c49, roughness: 0.82, metalness: 0.08 });
  const matGreen   = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.38, metalness: 0.28 });
  const matLeaf    = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, metalness: 0.05 });
  const matBlade   = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.92 });
  const matOrange  = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.32, metalness: 0.22 });
  const matWhite   = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.16 });
  const matRed     = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.32 });
  const matPlastic = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, roughness: 0.12, metalness: 0.05 });
  const matGlass   = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.24, roughness: 0.08, side: THREE.DoubleSide });
  const matSolar   = new THREE.MeshStandardMaterial({ map: makeSolarTexture(THREE), roughness: 0.2, metalness: 0.55 });
  const matMesh    = new THREE.MeshStandardMaterial({ map: makeMeshTexture(THREE), transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.5 });
  const matBeacon  = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.7, roughness: 0.2 });
  const matProp    = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.78 });

  const enableShadow = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // 1. Hai phao Catamaran bo tròn mượt ngập nửa thân dưới nước (trái z=-0.96, phải z=+0.96; mũi hướng +X)
  const pontoonGeo = makePontoonGeo(THREE, 2.75, 0.26, 0.44);
  for (const s of [-1, 1]) {
    const p = enableShadow(new THREE.Mesh(pontoonGeo, matPontoon));
    p.position.set(-0.22, 0.04, s * 0.96);
    root.add(p);
  }

  // Sàn boong chính nằm khít trên 2 phao
  const deck = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.10, 2.18), matDeck));
  deck.position.set(-0.26, 0.31, 0);
  root.add(deck);

  // 2. Khung giàn hộp nhôm vuông chuẩn mặt cắt ngang + giằng chéo 2 bên
  const addSquareBar = (p1, p2, thick = 0.075) => {
    const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(v2, v1);
    const len = dir.length();
    const m = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), matAlum));
    m.position.copy(v1).add(v2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    root.add(m);
  };
  for (const s of [-1, 1]) {
    const z = s * 1.02;
    addSquareBar([-1.38, 0.34, z], [-1.38, 2.12, z]); // cột sau
    addSquareBar([-0.28, 0.34, z], [-0.28, 2.12, z]); // cột giữa đỡ buồng ép
    addSquareBar([-1.38, 2.12, z], [0.76, 2.12, z]);  // xà mái dọc vươn về trước
    addSquareBar([-1.38, 2.02, z], [-0.28, 0.36, z], 0.06); // giằng chéo đặc trưng bên hông
    addSquareBar([-1.38, 0.36, z], [0.85, 0.36, z], 0.06);  // thanh viền boong
    // Khung lan can nối từ mũi phao ra đầu băng tải
    addSquareBar([0.82, 0.36, s * 0.68], [2.42, 0.08, s * 0.68], 0.055);
    addSquareBar([0.82, 0.78, s * 0.68], [2.42, 0.36, s * 0.68], 0.055);
    addSquareBar([0.82, 0.36, s * 0.68], [0.82, 0.78, s * 0.68], 0.055);
    addSquareBar([2.42, 0.08, s * 0.68], [2.42, 0.36, s * 0.68], 0.055);
  }
  addSquareBar([-1.38, 2.12, -1.02], [-1.38, 2.12, 1.02]);
  addSquareBar([0.76, 2.12, -1.02], [0.76, 2.12, 1.02]);
  addSquareBar([-0.28, 2.12, -1.02], [-0.28, 2.12, 1.02]);

  // 3. Mái tấm pin mặt trời + đèn Beacon sau mái + Radar/Camera treo dưới mũi mái
  const solarFrame = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 2.22), matAlum));
  solarFrame.position.set(-0.30, 2.19, 0);
  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.04, 2.08), matSolar);
  solarPanel.position.set(-0.30, 2.24, 0);
  root.add(solarFrame, solarPanel);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.22, 16), matBeacon);
  beacon.position.set(-1.32, 2.34, 0.94);
  const beaconLight = new THREE.PointLight(0xf59e0b, 0.7, 5);
  beaconLight.position.set(-1.32, 2.52, 0.94);
  root.add(beacon, beaconLight);

  // Cụm Radar tròn trắng-đen & Camera mũi treo dưới thanh trước mái (đúng boat_1.jpg)
  const radarStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 10), matDark);
  radarStem.position.set(0.84, 2.02, 0);
  const radarDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.12, 16), matWhite);
  radarDisc.position.set(0.84, 1.92, 0);
  const radarBand = new THREE.Mesh(new THREE.CylinderGeometry(0.143, 0.143, 0.04, 16), matDark);
  radarBand.position.set(0.84, 1.92, 0);
  const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.20), matDark);
  camBox.position.set(0.70, 1.88, 0.24);
  root.add(radarStem, radarDisc, radarBand, camBox);

  // 4. Cụm Băng Tải Nghiêng khít thân (~36°) + Tấm dẫn hướng cam + 12 thanh gạt + Lục bình trôi
  const conveyorGroup = new THREE.Group();
  conveyorGroup.position.set(1.16, 0.76, 0);
  conveyorGroup.rotation.z = -0.64;
  const beltBed = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.12, 1.18), matBelt));
  conveyorGroup.add(beltBed);
  for (const s of [-1, 1]) {
    const sideWall = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.24, 0.07), matAlum));
    sideWall.position.set(0, 0.08, s * 0.62);
    conveyorGroup.add(sideWall);
  }
  const slats = [];
  const slatCount = 12;
  for (let i = 0; i < slatCount; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 1.14), matSteel);
    slat.userData.u = i / slatCount;
    conveyorGroup.add(slat);
    slats.push(slat);
  }
  const plants = [];
  for (let i = 0; i < 4; i++) {
    const pGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.10, 0), matLeaf);
    base.scale.set(1.2, 0.65, 1.2);
    const flower = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6), new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.5 }));
    flower.position.y = 0.08;
    pGroup.add(base, flower);
    pGroup.userData.u = (i + 0.25) / 4;
    pGroup.position.z = (i % 2 === 0 ? -0.24 : 0.24);
    conveyorGroup.add(pGroup);
    plants.push(pGroup);
  }
  // Tấm dẫn hướng cam ở đỉnh băng tải đổ vào buồng ép
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 1.10), matOrange);
  chute.position.set(-1.32, 0.16, 0);
  chute.rotation.z = 0.52;
  conveyorGroup.add(chute);
  tagActuator(conveyorGroup, 'conveyor');
  root.add(conveyorGroup);

  // 2 cánh phễu gom chữ V lớn phía mũi ngập nửa dưới nước
  for (const s of [-1, 1]) {
    const wing = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.05), matSteel));
    wing.position.set(2.58, 0.04, s * 0.86);
    wing.rotation.y = s * -0.44;
    root.add(wing);
  }

  // 5. Cặp Trụ Dao Cắt màu xanh đậm + 3 tầng lưỡi kim loại sắc ở 2 bên mũi băng tải
  const cutters = [];
  for (const s of [-1, 1]) {
    const cutterPivot = new THREE.Group();
    cutterPivot.position.set(2.26, 0.16, s * 0.60);
    const drum = enableShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 16), matGreen));
    cutterPivot.add(drum);
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.075), matBlade);
      blade.position.y = -0.16 + k * 0.15;
      blade.rotation.y = (k * Math.PI) / 3;
      cutterPivot.add(blade);
    }
    tagActuator(cutterPivot, 'cutter');
    root.add(cutterPivot);
    cutters.push(cutterPivot);
  }

  // 6. Cặp Cánh Tay Robot Phân Loại Rác (trắng + khớp cam đậm) đặt ngay mép băng tải + Thùng nhựa xanh trong suốt
  const robotArms = [];
  for (const s of [-1, 1]) {
    const zPos = s * 0.82;
    const ped = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), matSteel));
    ped.position.set(0.55, 0.52, zPos);
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 14), matOrange);
    baseCyl.position.set(0.55, 0.72, zPos);
    const armPivot = new THREE.Group();
    armPivot.position.set(0.55, 0.80, zPos);
    const lowerArm = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.11), matWhite));
    lowerArm.position.set(-0.12, 0.30, 0);
    lowerArm.rotation.z = 0.38;
    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 14), matOrange);
    elbow.rotation.x = Math.PI / 2;
    elbow.position.set(-0.24, 0.60, 0);
    const foreArm = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.09), matWhite));
    foreArm.position.set(0.04, 0.68, -s * 0.18);
    foreArm.rotation.y = s * 0.52;
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), matOrange);
    wrist.position.set(0.28, 0.64, -s * 0.34);
    const clawL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), matDark);
    clawL.position.set(0.28, 0.54, -s * 0.30);
    const clawR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), matDark);
    clawR.position.set(0.28, 0.54, -s * 0.38);
    armPivot.add(lowerArm, elbow, foreArm, wrist, clawL, clawR);
    root.add(ped, baseCyl, armPivot);
    robotArms.push({ pivot: armPivot, side: s });
  }
  const plasticBin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.48), matPlastic);
  plasticBin.position.set(0.14, 0.58, 0.78);
  root.add(plasticBin);

  // 7. Buồng Ép Thủy Lực màu Đỏ + 2 Trụ Xanh + Vách kính trong suốt ở giữa khung chính
  for (const s of [-1, 1]) {
    const col = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.16), matGreen));
    col.position.set(-0.62, 1.32, s * 0.54);
    const glassWall = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.92), matGlass);
    glassWall.position.set(-0.62, 0.92, s * 0.58);
    root.add(col, glassWall);
  }
  const pressPlate = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 1.02), matRed));
  pressPlate.position.set(-0.62, 1.72, 0);
  const pressRod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.46, 12), matSteel);
  pressRod.position.set(0, 0.28, 0);
  pressPlate.add(pressRod);
  tagActuator(pressPlate, 'press');
  root.add(pressPlate);

  // 8. Lồng Chứa Sinh Khối Lưới Mắt Cáo nhô ra phía đuôi tàu (đúng boat_1.jpg) + Cửa xả mở nghiêng
  const binGroup = new THREE.Group();
  binGroup.position.set(-1.90, 0.72, 0);
  const binFloor = enableShadow(new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 1.24), matDeck));
  binFloor.position.y = -0.36;
  // Khung hộp thép quanh lồng chứa
  const addBinBar = (p1, p2) => {
    const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(v2, v1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.045, dir.length(), 0.045), matAlum);
    m.position.copy(v1).add(v2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    binGroup.add(m);
  };
  for (const s of [-1, 1]) {
    const z = s * 0.62;
    addBinBar([-0.49, -0.36, z], [-0.49, 0.36, z]);
    addBinBar([0.49, -0.36, z], [0.49, 0.36, z]);
    addBinBar([-0.49, 0.36, z], [0.49, 0.36, z]);
    addBinBar([-0.49, -0.36, z], [0.49, -0.36, z]);
    const sideMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.70), matMesh);
    sideMesh.position.set(0, 0, z);
    binGroup.add(sideMesh);
  }
  addBinBar([-0.49, 0.36, -0.62], [-0.49, 0.36, 0.62]);
  addBinBar([0.49, 0.36, -0.62], [0.49, 0.36, 0.62]);

  const biomassMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, emissive: 0x052e16, emissiveIntensity: 0.25 });
  const biomass = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.64, 1.14), biomassMat);
  biomass.position.y = -0.32;
  binGroup.add(binFloor, biomass);

  // Cửa xả phía sau lồng chứa (mở nghiêng 65° khi door=ON)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.49, -0.34, 0);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.70, 1.20), matMesh);
  doorPanel.position.y = 0.35;
  const doorTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 1.24), matAlum);
  doorTop.position.y = 0.70;
  doorPivot.add(doorPanel, doorTop);
  binGroup.add(doorPivot);
  tagActuator(binGroup, 'door');
  root.add(binGroup);

  // 9. Hai Chân Vịt Đuôi gắn sau 2 phao Catamaran + Thanh đỡ chân vịt
  const props = [];
  for (const s of [-1, 1]) {
    const z = s * 0.96;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), matSteel);
    strut.position.set(-1.66, 0.14, z);
    root.add(strut);
    const propPivot = new THREE.Group();
    propPivot.position.set(-1.74, -0.02, z);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), matDark);
    hub.rotation.z = Math.PI / 2;
    propPivot.add(hub);
    for (let b = 0; b < 3; b++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.32, 0.085), matProp);
      fin.rotation.x = (b * Math.PI * 2) / 3;
      propPivot.add(fin);
    }
    tagActuator(propPivot, 'motor');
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
    class: 'relative w-full h-full min-h-[360px] lg:min-h-[500px] flex flex-col bg-gradient-to-b from-[#0b1f38] via-[#09283e] to-[#061829] overflow-hidden select-none'
  });

  const canvasHost = el('div', { class: 'relative flex-1 w-full h-full cursor-grab active:cursor-grabbing' });
  const loadingMsg = el('div', {
    class: 'absolute inset-0 flex items-center justify-center text-xs font-mono text-cyan-300/90 pointer-events-none'
  }, 'Đang khởi tạo mô hình 3D tàu AquaHarvest…');

  // Khung Camera Mũi Tàu PiP (góc trên trái): FPV 3D gắn mũi tàu + tùy chọn bật Webcam thật
  let pipOpen = true;
  let realCamStream = null;
  const pipVideo = el('video', {
    class: 'hidden absolute inset-0 w-full h-full object-cover bg-black',
    autoplay: '', muted: '', playsinline: ''
  });
  pipVideo.muted = true;
  pipVideo.playsInline = true;

  const pipRealBtn = el('button', {
    type: 'button',
    title: 'Chuyển giữa Camera 3D mũi tàu và Webcam thật',
    class: 'px-1.5 py-0.5 rounded bg-white/10 hover:bg-cyan-500/30 text-[9px] font-bold text-cyan-200 cursor-pointer'
  }, 'Cam thật');

  const pipToggleBtn = el('button', {
    type: 'button',
    title: 'Thu gọn / mở khung Camera mũi tàu',
    class: 'px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[9px] font-bold text-slate-200 cursor-pointer'
  }, '—');

  const pipFrame = el('div', {
    id: 'boat3d-bow-pip',
    class: 'absolute top-2.5 left-2.5 z-20 w-[210px] h-[132px] rounded-xl overflow-hidden border border-cyan-400/45 bg-slate-950/35 shadow-[0_10px_28px_rgba(0,0,0,0.55)] pointer-events-auto flex flex-col justify-between transition-all'
  },
    pipVideo,
    el('div', { class: 'relative z-10 flex items-center justify-between gap-1 px-2 py-1 bg-slate-950/75 backdrop-blur-md border-b border-white/10 text-[9px] font-mono text-cyan-200' },
      el('span', { class: 'inline-flex items-center gap-1 font-bold' },
        el('span', { class: 'w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse' }), 'CAM MŨI TÀU'),
      el('div', { class: 'flex items-center gap-1' }, pipRealBtn, pipToggleBtn)
    ),
    el('div', { class: 'relative z-10 flex items-center justify-between px-2 py-0.5 bg-gradient-to-t from-slate-950/80 to-transparent text-[9px] font-mono text-slate-300 pointer-events-none' },
      el('span', {}, 'FPV · 1080p'),
      el('span', { class: 'text-emerald-300' }, 'LIVE')
    )
  );

  const stopRealCam = () => {
    if (realCamStream) {
      realCamStream.getTracks().forEach((t) => t.stop());
      realCamStream = null;
    }
    pipVideo.srcObject = null;
    pipVideo.classList.add('hidden');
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
      pipVideo.play().catch(() => {});
      pipRealBtn.textContent = 'Cam 3D';
    } catch {
      if (typeof window.scadaToast === 'function') window.scadaToast('Không mở được webcam (đang dùng Camera 3D mũi tàu)', 'warn');
    }
  });
  pipToggleBtn.addEventListener('click', () => {
    pipOpen = !pipOpen;
    pipFrame.style.height = pipOpen ? '132px' : '26px';
    pipToggleBtn.textContent = pipOpen ? '—' : '+';
    if (!pipOpen) stopRealCam();
  });

  const hoverHint = el('div', {
    class: 'absolute top-2.5 left-1/2 -translate-x-1/2 z-10 hidden md:block px-2.5 py-1 rounded-full bg-slate-950/70 backdrop-blur-md border border-cyan-400/25 text-[10px] font-mono text-cyan-200 pointer-events-none whitespace-nowrap'
  }, 'Giữ W/A/S/D hoặc cụm lái góc phải để chạy tàu · Click 3D bật cơ cấu');

  const presetBar = el('div', {
    class: 'absolute top-2.5 right-2.5 z-10 flex items-center gap-1 p-1 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 text-[10px] font-semibold'
  });

  // Nút mở khóa nhanh khi tàu đang RTB / đầy khoang để lái thử ngay
  const unlockBtn = el('button', {
    type: 'button',
    class: 'hidden pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/90 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold shadow cursor-pointer active:scale-95'
  }, 'Mở khóa / Xả tải');
  unlockBtn.addEventListener('click', async () => {
    const res = await resumeOperation();
    if (typeof window.scadaToast === 'function') {
      window.scadaToast(res && res.ok ? 'Đã xả tải & mở khóa điều khiển tàu!' : 'Không mở khóa được', res && res.ok ? 'ok' : 'warn');
    }
  });

  // Cụm chuyển nhanh 3 chế độ tàu ngay trên khung 3D (Tự động | Bán tự động | Thủ công)
  const mode3dBtns = [
    ['AUTO', 'Tự động'],
    ['SEMI_AUTO', 'Bán tự động'],
    ['MANUAL', 'Thủ công']
  ].map(([mId, lbl]) => {
    const b = el('button', {
      type: 'button',
      'data-3d-mode': mId,
      class: 'px-2 py-0.5 rounded-full text-[9px] font-bold text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap'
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
    class: 'flex items-center gap-0.5 p-0.5 rounded-full bg-slate-900/90 border border-white/15 mb-1'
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
      class: `w-9 h-8 rounded-lg bg-slate-900/85 hover:bg-cyan-500/30 active:bg-cyan-500/60 border border-white/20 text-white text-xs font-extrabold flex items-center justify-center shadow cursor-pointer select-none touch-none ${extra}`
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
    class: 'w-9 h-8 rounded-lg bg-red-600/85 hover:bg-red-500 border border-red-300/40 text-white text-[10px] font-extrabold flex items-center justify-center shadow cursor-pointer'
  }, '■');
  stopBtn.addEventListener('click', () => {
    driveState.fwd = 0; driveState.turn = 0;
    lastSentKey = '';
    sendThrust(0, 0);
  });

  const dpadLabel = el('div', { class: 'text-[9px] font-mono text-cyan-300 font-bold tracking-wider' }, 'LÁI TÀU (WASD)');
  const dpad = el('div', {
    class: 'absolute bottom-14 right-2.5 z-20 pointer-events-auto p-1.5 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-cyan-400/30 shadow-lg flex flex-col items-center gap-1'
  },
    mode3dBar,
    dpadLabel,
    makePadBtn('▲', 'Tiến (W)', () => { driveState.fwd = 1; }, () => { if (driveState.fwd === 1) driveState.fwd = 0; }),
    el('div', { class: 'flex items-center gap-1' },
      makePadBtn('◀', 'Rẽ trái (A)', () => { driveState.turn = 1; }, () => { if (driveState.turn === 1) driveState.turn = 0; }),
      stopBtn,
      makePadBtn('▶', 'Rẽ phải (D)', () => { driveState.turn = -1; }, () => { if (driveState.turn === -1) driveState.turn = 0; })
    ),
    makePadBtn('▼', 'Lùi (S)', () => { driveState.fwd = -1; }, () => { if (driveState.fwd === -1) driveState.fwd = 0; })
  );

  const makeControlBtn = (key, label) => {
    const dot = el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0' });
    const val = el('span', { class: 'font-mono font-bold text-slate-200 tabular-nums' }, 'TẮT');
    const chip = el('button', {
      type: 'button',
      title: `Bật / tắt ${ACT_LABELS[key] || label}`,
      class: 'pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/75 hover:bg-slate-900/95 backdrop-blur-md border border-white/15 hover:border-cyan-400/60 text-[10px] text-slate-200 whitespace-nowrap transition-colors cursor-pointer active:scale-95'
    }, dot, label + ':', val);
    chip.addEventListener('click', () => trigger3DActuator(key));
    return { chip, dot, val };
  };
  const makeReadout = (label) => {
    const dot = el('span', { class: 'w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0' });
    const val = el('span', { class: 'font-mono font-bold text-slate-200 tabular-nums' }, '0%');
    const chip = el('span', {
      class: 'inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/12 text-[10px] text-slate-300 whitespace-nowrap'
    }, dot, label + ':', val);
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
  const hudBar = el('div', {
    class: 'absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none'
  },
    el('div', { class: 'flex flex-wrap items-center gap-1.5' },
      hud.cutter.chip, hud.conveyor.chip, hud.press.chip, hud.door.chip, hud.prop.chip, hud.bin.chip, unlockBtn),
    el('span', { class: 'px-2 py-0.5 rounded-full bg-slate-950/65 border border-white/10 text-[10px] text-slate-400 font-mono' }, 'Kéo xoay 360° · Cuộn Zoom')
  );

  wrap.append(canvasHost, loadingMsg, pipFrame, hoverHint, presetBar, dpad, hudBar);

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

  [['iso', '3/4'], ['side', 'Mặt ngang'], ['bow', 'Mũi tàu'], ['top', 'Từ trên']].forEach(([k, label]) => {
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
    scene.fog = new THREE.FogExp2(0x092439, 0.032);

    const camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.1, 80);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    canvasHost.append(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';

    // Ánh sáng studio SCADA + bóng đổ mềm
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f3c56, 1.05));
    const sun = new THREE.DirectionalLight(0xffffff, 1.55);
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

    const fill = new THREE.DirectionalLight(0x38bdf8, 0.65);
    fill.position.set(-7, 5, -5);
    scene.add(fill);

    // Mặt nước xanh ngọc phản chiếu nhận bóng đổ + lưới tọa độ
    const waterGeo = new THREE.PlaneGeometry(46, 46, 36, 36);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0e4d64, roughness: 0.20, metalness: 0.52, transparent: true, opacity: 0.90
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.02;
    water.receiveShadow = true;
    scene.add(water);

    const grid = new THREE.GridHelper(32, 28, 0x38bdf8, 0x0f324d);
    grid.position.y = -0.01;
    grid.material.opacity = 0.22;
    grid.material.transparent = true;
    scene.add(grid);

    const rig = buildBoatRig(THREE);
    scene.add(rig.root);

    // Camera góc nhìn thứ nhất gắn ngay trên mũi tàu (FPV Bow Camera)
    const bowCamera = new THREE.PerspectiveCamera(58, 210 / 132, 0.1, 60);
    bowCamera.position.set(0.85, 1.88, 0);
    bowCamera.lookAt(5.5, 0.15, 0);
    rig.root.add(bowCamera);

    // Đám lục bình nổi trên mặt nước trôi thực tế khi tàu di chuyển
    const waterPlants = [];
    const wpLeafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 });
    const wpFlowerMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.5 });
    for (let i = 0; i < 26; i++) {
      const g = new THREE.Group();
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.04, 0), wpLeafMat);
      leaf.scale.set(1.25, 0.45, 1.25);
      g.add(leaf);
      if (i % 2 === 0) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), wpFlowerMat);
        fl.position.y = 0.1;
        g.add(fl);
      }
      g.position.set((Math.random() - 0.3) * 24, 0.03, (Math.random() - 0.5) * 18);
      scene.add(g);
      waterPlants.push(g);
    }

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

      const speed = isEstop ? 0 : Math.abs(nav.speed_kmh || 0);
      const lPwmLive = isEstop ? 0 : (driveState.fwd || driveState.turn ? (driveState.fwd * 185 - driveState.turn * 125) : (p.motor_left_pwm || (a.motor ? 120 : 0)));
      const rPwmLive = isEstop ? 0 : (driveState.fwd || driveState.turn ? (driveState.fwd * 185 + driveState.turn * 125) : (p.motor_right_pwm || (a.motor ? 120 : 0)));
      const thrustFwd = (lPwmLive + rPwmLive) / 370; // -1 .. +1
      const thrustTurn = (rPwmLive - lPwmLive) / 250; // xoay mũi trái/phải

      // Tàu nghiêng & xoay theo lệnh lái thật sự + trôi mặt nước & lục bình
      rig.root.position.y = Math.sin(t * 2.0) * 0.045;
      rig.root.rotation.y += thrustTurn * dt * 1.15;
      rig.root.rotation.z = Math.sin(t * 1.4) * 0.02 + thrustFwd * 0.04;
      rig.root.rotation.x = Math.cos(t * 1.7) * 0.018 + thrustTurn * 0.06;

      const moveSpeed = thrustFwd * 3.8 + (speed > 0.1 && !driveState.fwd ? speed * 0.6 : 0);
      const cosH = Math.cos(rig.root.rotation.y), sinH = Math.sin(rig.root.rotation.y);
      grid.position.x = ((grid.position.x - cosH * moveSpeed * dt) % 1.14);
      grid.position.z = ((grid.position.z + sinH * moveSpeed * dt) % 1.14);
      for (const wp of waterPlants) {
        wp.position.x -= cosH * moveSpeed * dt;
        wp.position.z += sinH * moveSpeed * dt;
        wp.position.y = 0.03 + Math.sin(t * 2.2 + wp.position.x) * 0.02;
        if (wp.position.x < -12) wp.position.x += 24;
        if (wp.position.x > 12) wp.position.x -= 24;
        if (wp.position.z < -9) wp.position.z += 18;
        if (wp.position.z > 9) wp.position.z -= 18;
      }

      // 1. Dao cắt xoay thực tế
      if (a.cutter && !isEstop) {
        rig.cutters[0].rotation.y += dt * 12.0;
        rig.cutters[1].rotation.y -= dt * 12.0;
      }

      // 2. Băng tải thanh gạt + lục bình chạy lên buồng ép
      if (a.conveyor && !isEstop && !stall) {
        beltOffset = (beltOffset + dt * 0.44) % 1;
      }
      rig.slats.forEach((s) => {
        const u = (s.userData.u + beltOffset) % 1;
        s.position.set(1.22 - u * 2.44, 0.09, 0);
      });
      rig.plants.forEach((pl) => {
        const u = (pl.userData.u + beltOffset) % 1;
        pl.position.x = 1.12 - u * 2.24;
        pl.position.y = 0.17;
        pl.visible = !!(a.conveyor && !isEstop);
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

      // Render cảnh chính toàn khung
      const fullW = canvasHost.clientWidth || 640;
      const fullH = canvasHost.clientHeight || 420;
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, fullW, fullH);
      renderer.render(scene, camera);

      // Render Camera Mũi Tàu FPV vào đúng khung PiP góc trên trái (khi đang mở & không bật webcam thật)
      if (pipOpen && !realCamStream && fullW > 320 && fullH > 220) {
        const pipW = 210, pipH = 132, pad = 10;
        const pipY = Math.max(0, fullH - pipH - pad);
        bowCamera.aspect = pipW / pipH;
        bowCamera.updateProjectionMatrix();
        renderer.setScissorTest(true);
        renderer.setScissor(pad, pipY, pipW, pipH);
        renderer.setViewport(pad, pipY, pipW, pipH);
        renderer.clearDepth();
        renderer.render(scene, bowCamera);
        renderer.setScissorTest(false);
      }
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
