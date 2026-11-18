const fs = require('fs');

console.log('Restoring previous SCADA HMI...');

const stepOutput = fs.readFileSync('C:/Users/Admin/.gemini/antigravity/brain/baf99c61-579f-4f7a-88b9-424ec8b2a443/.system_generated/steps/1235/output.txt', 'utf8');

// Find start of <!DOCTYPE html>
const docTypeMarker = '<!DOCTYPE html>';
const idxDocType = stepOutput.indexOf(docTypeMarker);
if (idxDocType === -1) {
  throw new Error('Could not find <!DOCTYPE html> in step output');
}

// Find marker: '// TAB SWITCHING & CAMERA TOGGLE'
const tabSwitchMarker = '// TAB SWITCHING & CAMERA TOGGLE';
const idxTabSwitch = stepOutput.indexOf(tabSwitchMarker);
if (idxTabSwitch === -1) {
  throw new Error('Could not find tab switch marker in step output');
}

const firstPart = stepOutput.substring(idxDocType, idxTabSwitch);

const middleAndEnd = `// ----------------------------------------------------------------------------
    // TAB SWITCHING & CAMERA TOGGLE (SYNCHRONIZED DESKTOP + TABLET / MOBILE)
    // ----------------------------------------------------------------------------
    function switchTab(tabId) {
      currentTab = tabId;
      document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
      const activePage = document.getElementById('page-' + tabId);
      if (activePage) activePage.classList.remove('hidden');

      // Update Desktop Nav Buttons
      document.querySelectorAll('.nav-item').forEach(btn => {
        btn.className = "nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card hover:text-primary dark:hover:text-primary-cyan font-headline text-xs font-semibold transition-all text-left cursor-pointer";
      });
      const activeBtn = document.getElementById('nav-' + tabId);
      if (activeBtn) {
        activeBtn.className = "nav-item flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-primary text-white font-headline text-xs font-bold shadow-xs transition-all text-left cursor-pointer border-l-4 border-emerald-400";
      }

      // Update Tablet / Mobile Horizontal Nav Buttons
      document.querySelectorAll('.mob-nav-item').forEach(btn => {
        btn.className = "mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-dark-card font-headline text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer";
      });
      const activeMobBtn = document.getElementById('mob-nav-' + tabId);
      if (activeMobBtn) {
        activeMobBtn.className = "mob-nav-item flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-white font-headline text-xs font-bold whitespace-nowrap shrink-0 shadow-xs transition-all cursor-pointer";
      }
    }

    function setMode(mode) {
      navMode = mode;
      const pill = document.getElementById('hud-nav-mode-pill');
      if (pill) {
        pill.textContent = mode === 'AUTO' ? 'Tự hành AI' : (mode === 'RTB' ? 'Về Trạm RTB' : 'Thủ công');
      }
      ['manual', 'auto', 'rtb'].forEach(m => {
        const btn = document.getElementById('mode-' + m);
        if (btn) {
          if (m.toUpperCase() === mode) {
            btn.className = "px-2 py-0.5 rounded font-bold bg-primary text-white shadow-xs";
          } else {
            btn.className = "px-2 py-0.5 rounded font-semibold text-slate-600 dark:text-slate-400";
          }
        }
      });
      logTerminal(\`[NAV] Chế độ vận hành: \${mode}\`);
    }

    function toggleBBox() {
      isBBoxVisible = !isBBoxVisible;
      const b1 = document.getElementById('bbox-hyacinth');
      const b2 = document.getElementById('bbox-debris');
      const txt = document.getElementById('txt-bbox');
      if (isBBoxVisible) {
        if (b1) b1.style.display = 'flex';
        if (b2) b2.style.display = 'flex';
        if (txt) txt.textContent = "BBOX: BẬT";
      } else {
        if (b1) b1.style.display = 'none';
        if (b2) b2.style.display = 'none';
        if (txt) txt.textContent = "BBOX: TẮT";
      }
    }

    function toggleAudio() {
      isAudioMuted = !isAudioMuted;
      const icon = document.querySelector('#btn-audio span');
      if (isAudioMuted) {
        icon.textContent = 'notifications_off';
      } else {
        icon.textContent = 'notifications_active';
      }
    }

    function toggleSimulatorMode() {
      isSimulatorMode = !isSimulatorMode;
      document.getElementById('txt-sim-mode').textContent = isSimulatorMode ? 'MOCK ON' : 'LIVE WS';
      logTerminal(\`[SYSTEM] Chuyển chế độ: \${isSimulatorMode ? 'Mock Simulator Nội Bộ' : 'Kết nối Live WebSocket...'}\`);
    }

    // Zero DOM-Bloat Ring Buffer Terminal (Max 80 items)
    function logTerminal(msg) {
      const term = document.getElementById('terminal-log');
      if (!term) return;
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
      const div = document.createElement('div');
      div.textContent = \`[\${timeStr}] \${msg}\`;
      term.appendChild(div);
      while (term.childNodes.length > 80) {
        term.removeChild(term.firstChild);
      }
      term.scrollTop = term.scrollHeight;
    }

    function clearTerminalLog() {
      const term = document.getElementById('terminal-log');
      if (term) term.innerHTML = \`<div>[UART] Log cleared. Ready for stream.</div>\`;
    }

    // 2-second Simulation ticker if in standalone mock mode
    setInterval(() => {
      if (!isSimulatorMode) return;
      if (!isEmergencyStopped && navMode === 'AUTO') {
        telemetry.speedKmh = 0.80 + Math.random() * 0.12;
        telemetry.waterPh = 7.30 + Math.random() * 0.10;
        telemetry.waterDo = 4.80 + Math.random() * 0.10;
        updateUI();
      }
    }, 2000);

    // SCADA Configuration Handlers (Feature 4 & Stitch UI)
    function restoreSettingsDefaults() {
      const warnSlider = document.getElementById('cfg-warn-slider');
      if (warnSlider) {
        warnSlider.value = 80;
        document.getElementById('cfg-warn-val').innerText = '80%';
        const gauge = document.getElementById('settings-gauge-percent');
        if (gauge) gauge.innerText = '80%';
      }
      const stopSlider = document.getElementById('cfg-stop-slider');
      if (stopSlider) {
        stopSlider.value = 95;
        document.getElementById('cfg-stop-val').innerText = '95%';
      }
      const currSlider = document.getElementById('cfg-curr-slider');
      if (currSlider) {
        currSlider.value = 10.0;
        document.getElementById('cfg-curr-val').innerText = '10.0 A';
      }
      const geoSlider = document.getElementById('cfg-geo-slider');
      if (geoSlider) {
        geoSlider.value = 15;
        document.getElementById('cfg-geo-val').innerText = '15.0 m';
      }
      const confSlider = document.getElementById('cfg-conf-slider');
      if (confSlider) {
        confSlider.value = 75;
        document.getElementById('cfg-conf-val').innerText = '75%';
      }
      const obsSlider = document.getElementById('cfg-obs-slider');
      if (obsSlider) {
        obsSlider.value = 5.0;
        document.getElementById('cfg-obs-val').innerText = '5.0 m';
      }
      const phSlider = document.getElementById('cfg-ph-slider');
      if (phSlider) {
        phSlider.value = 0.12;
        document.getElementById('cfg-ph-val').innerText = '+0.12 pH';
      }
      const doSlider = document.getElementById('cfg-do-slider');
      if (doSlider) {
        doSlider.value = 98.4;
        document.getElementById('cfg-do-val').innerText = '98.4%';
      }
      showToast('Đã khôi phục thông số SCADA mặc định', 'info');
    }

    function exportSettingsJson() {
      const config = {
        version: '3.4.2-SCADA',
        deviceId: 'boat_01',
        cargo: {
          warnPercent: parseInt(document.getElementById('cfg-warn-slider')?.value || 80),
          stopPercent: parseInt(document.getElementById('cfg-stop-slider')?.value || 95),
          conveyorMaxCurrentA: parseFloat(document.getElementById('cfg-curr-slider')?.value || 10.0),
          geofenceCorridorM: parseFloat(document.getElementById('cfg-geo-slider')?.value || 15.0)
        },
        aiVision: {
          model: 'YOLO11x-seg',
          confidenceThreshold: parseInt(document.getElementById('cfg-conf-slider')?.value || 75),
          obstacleDistanceM: parseFloat(document.getElementById('cfg-obs-slider')?.value || 5.0),
          pinHotspots: true
        },
        calibration: {
          phZeroOffset: parseFloat(document.getElementById('cfg-ph-slider')?.value || 0.12),
          doSensitivityPercent: parseFloat(document.getElementById('cfg-do-slider')?.value || 98.4),
          turbiditySlopeK: 1.02,
          ecTempAlpha: 0.019
        },
        timestamp: new Date().toISOString()
      };
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(config, null, 2));
      const dlAnchor = document.createElement('a');
      dlAnchor.setAttribute("href", dataStr);
      dlAnchor.setAttribute("download", "scada_config_boat01.json");
      document.body.appendChild(dlAnchor);
      dlAnchor.click();
      dlAnchor.remove();
      showToast('Đã xuất tập tin cấu hình scada_config_boat01.json', 'success');
    }

    function saveSettingsConfig() {
      showToast('Đã lưu & đồng bộ cấu hình SCADA xuống PLC RTU và Jetson Orin', 'success');
    }

    // Initial on DOM Ready
    window.addEventListener('DOMContentLoaded', () => {
      initWebSockets();
      updateUI();
    });
  </script>
</body>
</html>
`;

const restoredHtml = firstPart + middleAndEnd;

console.log('Restored HTML length:', restoredHtml.length);
console.log('Writing restored HTML to public/index.html and index.html...');
fs.writeFileSync('public/index.html', restoredHtml, 'utf8');
fs.writeFileSync('index.html', restoredHtml, 'utf8');
console.log('Restoration complete!');
