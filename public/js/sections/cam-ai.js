// Camera trực tiếp trên trình duyệt + nhận diện Roboflow (obj-detection-a8pdx/2) vẽ bounding box realtime lên canvas.
// Tự động thử webcam trình duyệt trước; nếu Chrome/Windows báo NotReadableError -> chuyển mượt sang MJPEG /api/ai/cam-stream (CAP_DSHOW).

let stream = null;
let mode = null; // 'webrtc' | 'mjpeg' | 'video'
let videoObjectUrl = null;
let running = false;
let timer = null;
let inFlight = false;
let lastPreds = [];
let lastSize = { w: 640, h: 480 };
let expanded = false;
let autoPilot = false;
let lastPilotConveyor = null;

export function computeSteering(preds, w, h, basePwm = 120, kp = 70) {
  const targets = preds.filter((p) => p.class_label === 'hyacinth');
  const pool = targets.length ? targets : preds;
  if (!pool.length) return { left: 0, right: 0, conveyor: false, dir: 'Chờ mục tiêu' };
  const best = pool.reduce((a, b) => {
    const sa = (a.bbox[2] * a.bbox[3]) * (0.5 + a.bbox[1] / Math.max(h, 1));
    const sb = (b.bbox[2] * b.bbox[3]) * (0.5 + b.bbox[1] / Math.max(h, 1));
    return sb > sa ? b : a;
  });
  const ex = (best.bbox[0] - w / 2) / Math.max(w / 2, 1);
  const left = Math.round(Math.max(0, Math.min(255, basePwm + kp * ex)));
  const right = Math.round(Math.max(0, Math.min(255, basePwm - kp * ex)));
  const straight = Math.abs(ex) < 0.18;
  const dir = straight ? 'THẲNG (VỚT)' : (ex > 0 ? 'RẼ PHẢI →' : '← RẼ TRÁI');
  return { left, right, conveyor: targets.length > 0, dir };
}

export function drawBoxes(canvas, mediaEl, preds, srcW, srcH) {
  const rect = mediaEl.getBoundingClientRect();
  const cw = Math.max(1, Math.round(rect.width));
  const ch = Math.max(1, Math.round(rect.height));
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, cw, ch);

  const bboxBtn = document.getElementById('txt-bbox');
  if (bboxBtn && bboxBtn.textContent.includes('TẮT')) return;

  ctx.strokeStyle = 'rgba(226,232,240,0.45)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(cw / 2, 0); ctx.lineTo(cw / 2, ch); ctx.stroke();
  ctx.setLineDash([]);

  const sx = cw / Math.max(srcW, 1);
  const sy = ch / Math.max(srcH, 1);

  for (const p of preds) {
    if (!Array.isArray(p.bbox) || p.bbox.length < 4) continue;
    const [cx, cy, bw, bh] = p.bbox;
    const x = (cx - bw / 2) * sx;
    const y = (cy - bh / 2) * sy;
    const w = bw * sx;
    const h = bh * sy;
    const color = p.class_label === 'hyacinth' ? '#10b981' : (p.class_label === 'plastic_waste' ? '#a855f7' : '#f59e0b');

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = `${color}28`;
    ctx.fillRect(x, y, w, h);

    const label = `${p.raw_class || p.class_label} ${Math.round((p.confidence_score || 0) * 100)}%`;
    ctx.font = 'bold 12px JetBrains Mono, monospace';
    const tw = ctx.measureText(label).width + 10;
    const ly = Math.max(18, y);
    ctx.fillStyle = color;
    ctx.fillRect(x, ly - 18, tw, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 5, ly - 5);
  }
}

export function initCamAI() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const btn = document.getElementById('btn-cam-ai-toggle');
  const videoBtn = document.getElementById('btn-cam-ai-video');
  const fileInput = document.getElementById('cam-ai-file');
  const pilotBtn = document.getElementById('btn-cam-ai-pilot');
  const expandBtn = document.getElementById('btn-cam-ai-expand');
  const card = document.getElementById('cam-ai-card');
  const viewport = document.getElementById('cam-ai-viewport');
  const video = document.getElementById('cam-ai-video');
  const mjpeg = document.getElementById('cam-ai-mjpeg');
  const canvas = document.getElementById('cam-ai-canvas');
  const staticEl = document.getElementById('cam-ai-static');
  const statusEl = document.getElementById('cam-ai-status');
  const summaryEl = document.getElementById('cam-ai-summary');
  const hudCount = document.getElementById('cam-hud-count');
  const hudConf = document.getElementById('cam-hud-conf');
  const hudDir = document.getElementById('cam-hud-dir');
  const hudPwmL = document.getElementById('cam-hud-pwml');
  const hudPwmR = document.getElementById('cam-hud-pwmr');
  const hudPilot = document.getElementById('cam-hud-pilot-state');
  const hudList = document.getElementById('cam-hud-list');
  if (!btn || !video || !canvas || btn.dataset.bound) return;
  btn.dataset.bound = '1';

  const captureCanvas = document.createElement('canvas');
  const activeMedia = () => (mode === 'mjpeg' ? mjpeg : video);

  const showLayer = (which) => {
    if (staticEl) staticEl.classList.toggle('hidden', which !== 'static');
    video.classList.toggle('hidden', which !== 'webrtc' && which !== 'video');
    if (mjpeg) mjpeg.classList.toggle('hidden', which !== 'mjpeg');
    canvas.classList.toggle('hidden', which === 'static');
  };

  function toggleExpand() {
    if (!card || !viewport || !expandBtn) return;
    expanded = !expanded;
    if (expanded) {
      card.classList.add('fixed', 'inset-4', 'z-[999]', 'shadow-2xl');
      viewport.classList.remove('h-[440px]');
      viewport.classList.add('flex-1', 'h-[calc(100vh-8.5rem)]');
      expandBtn.textContent = 'Thu nhỏ';
      expandBtn.title = 'Thu nhỏ khung camera (ESC)';
    } else {
      card.classList.remove('fixed', 'inset-4', 'z-[999]', 'shadow-2xl');
      viewport.classList.remove('flex-1', 'h-[calc(100vh-8.5rem)]');
      viewport.classList.add('h-[440px]');
      expandBtn.textContent = 'Phóng to';
      expandBtn.title = 'Phóng to khung camera';
    }
    if (running) setTimeout(() => drawBoxes(canvas, activeMedia(), lastPreds, lastSize.w, lastSize.h), 60);
  }

  function updateHud(preds, steer) {
    if (hudCount) hudCount.textContent = String(preds.length);
    const maxConf = preds.length ? Math.round(Math.max(...preds.map((p) => p.confidence_score || 0)) * 100) : null;
    if (hudConf) hudConf.textContent = maxConf !== null ? `${maxConf}%` : '--';
    if (hudDir) hudDir.textContent = steer.dir;
    if (hudPwmL) hudPwmL.textContent = String(steer.left);
    if (hudPwmR) hudPwmR.textContent = String(steer.right);
    if (hudList) {
      hudList.replaceChildren(...(preds.length
        ? preds.slice(0, 6).map((p) => {
            const li = document.createElement('li');
            li.className = 'flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-surface-container-low dark:bg-dark-card border border-outline-variant/70 dark:border-dark-border';
            const left = document.createElement('span');
            left.className = 'font-semibold text-slate-800 dark:text-slate-100 truncate';
            left.textContent = p.raw_class || p.class_label;
            const right = document.createElement('span');
            right.className = 'font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0';
            right.textContent = `${Math.round((p.confidence_score || 0) * 100)}%`;
            li.append(left, right);
            return li;
          })
        : [Object.assign(document.createElement('li'), {
            className: 'text-slate-500 dark:text-slate-400 text-[11px]',
            textContent: running ? 'Chưa phát hiện lục bình trong khung hình.' : 'Chưa có đối tượng — bấm "Bật Camera AI" để bắt đầu quét.'
          })]));
    }
  }

  async function sendAutoPilot(steer) {
    if (!autoPilot) return;
    try {
      await fetch('/api/commands/thrust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ left_pwm: steer.left, right_pwm: steer.right, source: 'ai' })
      });
      if (lastPilotConveyor !== steer.conveyor) {
        lastPilotConveyor = steer.conveyor;
        await fetch('/api/commands/actuator', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: steer.conveyor ? 'CONVEYOR_START' : 'CONVEYOR_STOP', source: 'ai' })
        });
      }
    } catch {}
  }

  async function detectOnce(force = false) {
    const media = activeMedia();
    if (!running || inFlight || document.hidden) return;
    if ((mode === 'webrtc' || mode === 'video') && video.readyState < 2) return;
    if (mode === 'video' && video.paused && !force) return;
    if (mode === 'mjpeg' && (!mjpeg || !mjpeg.complete || !mjpeg.naturalWidth)) return;
    inFlight = true;
    const t0 = performance.now();
    try {
      const vw = mode === 'mjpeg' ? (mjpeg.naturalWidth || 640) : (video.videoWidth || 640);
      const vh = mode === 'mjpeg' ? (mjpeg.naturalHeight || 480) : (video.videoHeight || 480);
      const scale = Math.min(1, 640 / Math.max(vw, 1));
      const tw = Math.round(vw * scale);
      const th = Math.round(vh * scale);
      captureCanvas.width = tw;
      captureCanvas.height = th;
      captureCanvas.getContext('2d').drawImage(media, 0, 0, tw, th);
      const b64 = captureCanvas.toDataURL('image/jpeg', 0.72).split(',')[1];

      const res = await fetch('/api/ai/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: b64 })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || `HTTP ${res.status}`);

      lastPreds = json.data || [];
      lastSize = { w: tw, h: th };
      drawBoxes(canvas, media, lastPreds, tw, th);
      const ms = Math.round(performance.now() - t0);
      const steer = computeSteering(lastPreds, tw, th);
      updateHud(lastPreds, steer);
      sendAutoPilot(steer);
      const modeTag = mode === 'mjpeg' ? 'DSHOW' : (mode === 'video' ? 'VIDEO' : 'CAM');
      if (statusEl) statusEl.textContent = `LIVE (${modeTag}) · ${ms} ms`;
      if (summaryEl) summaryEl.textContent = `${lastPreds.length} đối tượng · ${steer.dir}`;
    } catch (err) {
      if (statusEl) statusEl.textContent = `Lỗi AI: ${err.message}`;
    } finally {
      inFlight = false;
    }
  }

  function stopCamera() {
    running = false;
    clearInterval(timer);
    timer = null;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    video.pause();
    video.srcObject = null;
    video.removeAttribute('src');
    video.controls = false;
    video.loop = false;
    if (videoObjectUrl) {
      URL.revokeObjectURL(videoObjectUrl);
      videoObjectUrl = null;
    }
    if (mode === 'mjpeg') {
      if (mjpeg) mjpeg.src = '';
      fetch('/api/ai/cam-stop', { method: 'POST' }).catch(() => {});
    }
    mode = null;
    lastPreds = [];
    showLayer('static');
    btn.textContent = 'Bật Camera AI';
    btn.className = 'px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer transition-colors';
    if (statusEl) statusEl.textContent = 'Detection: Sẵn sàng';
  }

  async function tryBrowserCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      mode = 'webrtc';
      showLayer('webrtc');
      video.srcObject = stream;
      await video.play();
      return true;
    } catch {
      return false;
    }
  }

  function startServerMjpegCam() {
    return new Promise((resolve, reject) => {
      if (!mjpeg) return reject(new Error('Thiếu thẻ MJPEG'));
      mode = 'mjpeg';
      showLayer('mjpeg');
      const onLoad = () => { mjpeg.removeEventListener('error', onErr); resolve(true); };
      const onErr = () => { mjpeg.removeEventListener('load', onLoad); reject(new Error('Không mở được webcam máy tính')); };
      mjpeg.addEventListener('load', onLoad, { once: true });
      mjpeg.addEventListener('error', onErr, { once: true });
      const camPath = `/api/ai/cam-stream?t=${Date.now()}`;
      mjpeg.src = typeof window.apiUrl === 'function' ? window.apiUrl(camPath) : camPath;
    });
  }

  async function startCamera() {
    btn.disabled = true;
    btn.textContent = 'Đang mở cam…';
    if (statusEl) statusEl.textContent = 'Đang kết nối camera…';
    try {
      const okWeb = await tryBrowserCam();
      if (!okWeb) {
        if (statusEl) statusEl.textContent = 'Chuyển sang luồng Camera DirectShow…';
        await startServerMjpegCam();
      }
      running = true;
      btn.textContent = 'Tắt Camera';
      btn.className = 'px-2.5 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold cursor-pointer transition-colors';
      if (statusEl) statusEl.textContent = 'Đang nhận diện…';
      detectOnce();
      timer = setInterval(detectOnce, 850);
    } catch (err) {
      if (statusEl) statusEl.textContent = `Lỗi cam: ${err.message}`;
      if (summaryEl) summaryEl.textContent = err.message;
      stopCamera();
    } finally {
      btn.disabled = false;
    }
  }

  if (pilotBtn) {
    pilotBtn.addEventListener('click', () => {
      autoPilot = !autoPilot;
      lastPilotConveyor = null;
      pilotBtn.textContent = autoPilot ? 'Tự lái AI: BẬT' : 'Tự lái AI: TẮT';
      pilotBtn.className = autoPilot
        ? 'px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer transition-colors shadow-xs'
        : 'px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors';
      if (hudPilot) hudPilot.textContent = autoPilot ? 'Đang gửi lệnh lái + vớt' : 'Chỉ quan sát';
    });
  }

  async function startVideoFile(file) {
    if (!file) return;
    stopCamera();
    try {
      videoObjectUrl = URL.createObjectURL(file);
      mode = 'video';
      video.src = videoObjectUrl;
      video.controls = true;
      video.loop = true;
      video.muted = true;
      showLayer('video');
      await video.play();
      running = true;
      btn.textContent = 'Dừng Video';
      btn.className = 'px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs';
      if (statusEl) statusEl.textContent = `Đang quét video: ${file.name}`;
      detectOnce(true);
      timer = setInterval(() => detectOnce(false), 750);
    } catch (err) {
      if (statusEl) statusEl.textContent = `Lỗi phát video: ${err.message}`;
      stopCamera();
    }
  }

  if (videoBtn && fileInput) {
    videoBtn.addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    fileInput.addEventListener('change', () => { if (fileInput.files && fileInput.files[0]) startVideoFile(fileInput.files[0]); });
  }
  video.addEventListener('seeked', () => { if (running && mode === 'video') detectOnce(true); });

  btn.addEventListener('click', () => (running ? stopCamera() : startCamera()));
  if (expandBtn) expandBtn.addEventListener('click', toggleExpand);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && expanded) toggleExpand(); });
  window.addEventListener('resize', () => { if (running) drawBoxes(canvas, activeMedia(), lastPreds, lastSize.w, lastSize.h); });
  window.addEventListener('pagehide', stopCamera, { once: true });
}
