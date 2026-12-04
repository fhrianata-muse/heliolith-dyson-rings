// hud.js — the diegetic astrolabe HUD (spec §5): DOM overlay, zero WebGL
// draws. Fuel + Flare numerals 38px tabular, sector astrolabe, Discovery
// Log ledger, radial minimap canvas, speed/action strip, in-world markers.
HL.buildHud = function (world) {
  const $ = function (id) { return document.getElementById(id); };
  const els = {
    fuel: $('hud-fuel'), flare: $('hud-flare'),
    fuelBar: $('fuel-fill'), fuelBox: $('hud-resources'),
    sectorNodes: [$('node-0'), $('node-1'), $('node-2'), $('node-core')],
    sectorTitle: $('hud-sector-title'), pips: $('hud-pips'),
    logCount: $('log-count'), logBody: $('log-body'), logPanel: $('hud-log'),
    logExpanded: $('log-expanded'),
    speed: $('hud-speed'), status: $('hud-status'),
    scanCd: $('scan-cd'), scanBtn: $('btn-scan'),
    boostBtn: $('btn-boost'), boostPip: $('boost-pip'),
    message: $('hud-message'), toast: $('hud-toast'),
    minimap: $('minimap'),
    markers: $('markers'),
    overlay: $('overlay'), overlayBody: $('overlay-body'),
  };
  const mm = els.minimap.getContext('2d');
  const markerPool = [];
  for (let i = 0; i < 3; i++) {
    const d = document.createElement('div');
    d.className = 'marker';
    els.markers.appendChild(d);
    markerPool.push(d);
  }

  function fmtTime(t) {
    const s = Math.max(0, Math.ceil(t));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function sectorName(i) {
    return i < 3 ? HL.CFG.RINGS[i].key + ' · ' + HL.CFG.RINGS[i].name : 'CORE';
  }

  function update(state, flight, world, dt, camera) {
    // -- top-left resources ---------------------------------------------------
    els.fuel.textContent = Math.round(state.fuel);
    els.flare.textContent = fmtTime(state.timer);
    els.fuelBar.style.width = (state.fuel / HL.CFG.FUEL_MAX * 100) + '%';
    els.fuel.classList.toggle('alert', state.fuel < 20);
    els.flare.classList.toggle('alert', state.timer < 30);
    // -- top-centre astrolabe --------------------------------------------------
    for (let i = 0; i < 3; i++) {
      const n = els.sectorNodes[i];
      n.classList.toggle('done', state.gates[i]);
      n.classList.toggle('current', !state.gates[i] && state.sector === i);
    }
    els.sectorNodes[3].classList.toggle('done', state.gates[0] && state.gates[1] && state.gates[2]);
    const cur = state.sector < 3 ? state.sector : 2;
    const lit = state.pylons[cur].filter(Boolean).length;
    els.pips.textContent = '●'.repeat(lit) + '○'.repeat(3 - lit);
    if (state.gates[0] && state.gates[1] && state.gates[2]) {
      els.sectorTitle.textContent = '3/3 SECTORS AWAKENED · ENTER CORE';
    } else {
      els.sectorTitle.textContent = sectorName(cur) + ' — ' + HL.CFG.RINGS[cur].title.toUpperCase();
    }
    // -- discovery log ---------------------------------------------------------
    // FIX-R2: compact mode (Tab closed, the staged default) shows the log
    // head + enlarged title + EFFECT only — the prose body is hidden here
    // and stays available in the expanded ledger (Tab). At 12px the body
    // was ~3px tall in a 320px contact-sheet thumbnail: unreadable.
    els.logPanel.classList.toggle('compact', !state.logOpen);
    els.logCount.textContent = state.logs.length + ' / 9';
    const last = state.logShow ? HL.LOGS[state.logShow]
      : state.logs.length ? HL.LOGS[state.logs[state.logs.length - 1]] : null;
    if (last) {
      const id = state.logShow || state.logs[state.logs.length - 1];
      els.logBody.innerHTML =
        '<div class="log-head">[LOG #' + String(id).padStart(2, '0') + ' · ' + last.sector + ']</div>' +
        '<div class="log-title">' + last.title + '</div>' +
        (state.logOpen ? '<div class="log-body">' + last.body + '</div>' : '') +
        '<div class="log-effect">EFFECT: ' + last.effect + '</div>';
    } else {
      els.logBody.innerHTML = '<div class="log-body">No discoveries yet. Press <b>F</b> near a site to scan it.</div>';
    }
    // expanded ledger (Tab): all unlocked slots, chronological
    if (state.logOpen) {
      let html = '';
      for (let i = 1; i <= 9; i++) {
        if (state.logs.indexOf(i) >= 0) {
          const l = HL.LOGS[i];
          html += '<div class="log-slot"><b>#' + String(i).padStart(2, '0') + ' ' + l.title + '</b><br>' + l.effect + '</div>';
        } else {
          html += '<div class="log-slot dim">#' + String(i).padStart(2, '0') + ' — undiscovered</div>';
        }
      }
      els.logExpanded.innerHTML = html;
      els.logExpanded.classList.remove('hidden');
    } else {
      els.logExpanded.classList.add('hidden');
    }
    // -- bottom-right speed & actions -------------------------------------------
    els.speed.textContent = Math.round(flight.speed) + ' u/s';
    let status = flight.charging ? 'SOLAR CHARGE' : flight.inShaft ? 'CORE DESCENT' : flight.inRail ? 'RAIL GLIDE' : flight.thrusting ? 'THRUST' : 'DRIFT';
    if (state.lock.active) status = 'RELAY LOCK ' + Math.round(state.lock.t / state.lock.need * 100) + '%';
    els.status.textContent = status;
    els.status.classList.toggle('gold', status === 'RAIL GLIDE' || status === 'SOLAR CHARGE' || status === 'CORE DESCENT');
    const scanFrac = state.scanCd > 0 ? 1 - state.scanCd / HL.CFG.SCAN_CD : 1;
    els.scanCd.style.setProperty('--cd', (scanFrac * 360) + 'deg');
    els.scanBtn.classList.toggle('ready', state.scanCd <= 0);
    els.boostBtn.classList.toggle('ready', state.boostCd <= 0);
    els.boostPip.textContent = state.boostCd <= 0 ? '●' : '○';
    // -- centre message + toast ---------------------------------------------------
    if (state.messageT > 0) {
      state.messageT -= dt;
      els.message.textContent = state.message;
      els.message.classList.remove('hidden');
    } else {
      els.message.classList.add('hidden');
    }
    if (state.toast && state.toastT > 0) {
      state.toastT -= dt;
      const t = state.toast;
      els.toast.innerHTML = '<div class="toast-stamp">DISCOVERED</div><div class="toast-title">' + t.title + '</div><div class="toast-effect">' + t.effect + '</div>';
      els.toast.classList.remove('hidden');
    } else {
      els.toast.classList.add('hidden');
    }
    // -- minimap -------------------------------------------------------------------
    drawMinimap(state, flight, world);
    // -- in-world markers ------------------------------------------------------------
    drawMarkers(state, flight, world, camera);
  }

  function drawMinimap(state, flight, world) {
    const W = 136, C0 = W / 2;
    mm.clearRect(0, 0, W, W);
    mm.strokeStyle = 'rgba(239,232,216,0.25)';
    mm.lineWidth = 1;
    HL.CFG.RINGS.forEach(function (ring, i) {
      const rr = C0 * ring.radius / 360;
      mm.beginPath(); mm.arc(C0, C0, rr, 0, Math.PI * 2); mm.stroke();
      // rotation slit: a gap that rotates with the ring phase
      const ph = world.spinGroups[i].rotation.y;
      mm.strokeStyle = '#06080d';
      mm.lineWidth = 3;
      mm.beginPath(); mm.arc(C0, C0, rr, ph, ph + 0.5); mm.stroke();
      mm.strokeStyle = 'rgba(239,232,216,0.25)';
      mm.lineWidth = 1;
    });
    // core
    mm.fillStyle = '#e8fbff';
    mm.beginPath(); mm.arc(C0, C0, 4, 0, Math.PI * 2); mm.fill();
    // pylons: gold dots when active
    world.pylons.forEach(function (p) {
      if (!p.active && state.pylonReveal[p.sector] <= 0) return;
      const wp = p.group.getWorldPosition(new THREE.Vector3());
      const x = C0 + wp.x / 360 * C0, y = C0 + wp.z / 360 * C0;
      mm.fillStyle = p.active ? '#f2b441' : 'rgba(242,180,65,0.4)';
      mm.beginPath(); mm.arc(x, y, p.active ? 3 : 2, 0, Math.PI * 2); mm.fill();
    });
    // unscanned detour sites: hollow ivory diamonds
    HL.SITES.forEach(function (s) {
      if (s.kind !== 'detour' || state.logs.indexOf(s.log) >= 0) return;
      const wp = world.siteWorld(s.id);
      const x = C0 + wp.x / 360 * C0, y = C0 + wp.z / 360 * C0;
      mm.strokeStyle = '#efe8d8';
      mm.beginPath();
      mm.moveTo(x, y - 4); mm.lineTo(x + 4, y); mm.lineTo(x, y + 4); mm.lineTo(x - 4, y);
      mm.closePath(); mm.stroke();
    });
    // player chevron
    const px = C0 + flight.pos.x / 360 * C0, py = C0 + flight.pos.z / 360 * C0;
    mm.save();
    mm.translate(px, py);
    mm.rotate(Math.atan2(flight.pos.x, flight.pos.z) + flight.yaw);
    mm.fillStyle = '#38e5d8';
    mm.beginPath(); mm.moveTo(0, -6); mm.lineTo(4.5, 5); mm.lineTo(0, 2.5); mm.lineTo(-4.5, 5); mm.closePath(); mm.fill();
    mm.restore();
    // vector to next objective
    let target = null;
    if (state.objective === 'CORE') target = new THREE.Vector3(0, 0, 0);
    else target = world.siteWorld(state.objective);
    if (target) {
      mm.strokeStyle = '#f2b441';
      mm.setLineDash([4, 4]);
      mm.beginPath(); mm.moveTo(px, py);
      mm.lineTo(C0 + target.x / 360 * C0, C0 + target.z / 360 * C0); mm.stroke();
      mm.setLineDash([]);
    }
  }

  const _v = new THREE.Vector3();
  function drawMarkers(state, flight, world, camera) {
    const cands = [];
    HL.SITES.forEach(function (s) {
      if (state.logs.indexOf(s.log) >= 0 && s.kind === 'detour') return;
      const wp = world.siteWorld(s.id);
      const d = flight.pos.distanceTo(wp);
      if (d < 280) cands.push({ s, wp, d });
    });
    if (state.objective === 'CORE') {
      cands.push({ s: { id: 'CORE', name: 'THE SINGING CORE' }, wp: new THREE.Vector3(0, HL.CFG.CORE_Y, 0), d: flight.pos.distanceTo(new THREE.Vector3(0, HL.CFG.CORE_Y, 0)) });
    }
    cands.sort(function (a, b) { return a.d - b.d; });
    const vw = window.innerWidth, vh = window.innerHeight;
    markerPool.forEach(function (el, i) {
      const c = cands[i];
      if (!c) { el.classList.add('hidden'); return; }
      _v.copy(c.wp).project(camera);
      if (_v.z > 1) { el.classList.add('hidden'); return; }
      const x = (_v.x * 0.5 + 0.5) * vw, y = (-_v.y * 0.5 + 0.5) * vh;
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      const gold = c.s.id === state.objective || c.s.id === 'CORE';
      el.innerHTML = '<span class="diamond' + (gold ? ' gold' : '') + '"></span>' +
        '<span class="marker-label' + (gold ? ' gold' : '') + '">' + c.s.name + ' · ' + Math.round(c.d) + 'u</span>';
      el.classList.remove('hidden');
    });
  }

  function showOverlay(html) {
    els.overlayBody.innerHTML = html;
    els.overlay.classList.remove('hidden');
  }
  function hideOverlay() {
    els.overlay.classList.add('hidden');
  }

  return { update, showOverlay, hideOverlay, els };
};
