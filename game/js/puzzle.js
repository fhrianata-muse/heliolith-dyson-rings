// puzzle.js — the relay puzzle: scan pulses, aperture shutters, the
// three-pylon mirror-sail chain per sector, discoveries, gate rewards and
// objective routing. Gameplay rules live here; physics only moves the probe.
HL.setMessage = function (state, text, dur) {
  state.message = text; state.messageT = dur || 2.5;
};

HL.openShutter = function (world, state, sector, how) {
  const sh = world.shutters.find(function (s) { return s.sector === sector; });
  if (!sh || sh.open) return;
  sh.open = true;
  state.shutters[sector] = true;
  HL.ignitePylon(world, state, sector, 0);
  HL.audio.shutter();
  const ring = HL.CFG.RINGS[sector];
  HL.setMessage(state, 'APERTURE ' + ring.key + ' OPEN — ' + how + ' — EMITTER PYLON LIVE', 3.5);
  HL.routeObjective(state);
};

HL.ignitePylon = function (world, state, sector, idx) {
  const p = world.pylons[sector * 3 + idx];
  if (!p || p.active) return;
  p.active = true;
  state.pylons[sector][idx] = true;
  p.prismMat.color.setHex(0xffd98a);
  p.prismMat.emissive.setHex(HL.CFG.PAL.gold);
  p.prismMat.emissiveIntensity = 1.8;
  // permanent latched beam back to the previous pylon in the chain
  // (anchored at the prisms, clear of the deck — see pylonBeamPos)
  if (idx > 0) {
    const prev = world.pylonBeamPos(sector, idx - 1);
    const here = world.pylonBeamPos(sector, idx);
    world.latchedBeam(prev, here);
  }
};

// Fire the active scan pulse: reveal pylons, unlock discoveries in range,
// trip a counterweight latch within 16u (spec §4.3).
HL.fireScan = function (world, state, flight) {
  if (state.scanCd > 0 || state.phase !== 'play') return false;
  state.scanCd = HL.CFG.SCAN_CD;
  state.scanAge = 0;
  HL.audio.scan();
  const C = HL.CFG;
  // counterweight latch
  world.shutters.forEach(function (sh) {
    if (sh.open) return;
    const cw = world.shutterWorld(sh.sector);
    if (flight.pos.distanceTo(cw) <= C.SCAN_LATCH) HL.openShutter(world, state, sh.sector, 'SCAN RESONANCE');
  });
  // discoveries within 55u
  HL.SITES.forEach(function (s) {
    if (state.logs.indexOf(s.log) >= 0) return;
    const wp = world.siteWorld(s.id);
    if (flight.pos.distanceTo(wp) <= C.SCAN_RANGE) HL.unlockLog(world, state, s.log);
  });
  // reveal dormant pylons in this sector for 6s
  const sector = HL.sectorOf(flight.pos);
  if (sector >= 0) state.pylonReveal[sector] = C.REVEAL_TIME;
  return true;
};

HL.unlockLog = function (world, state, logId) {
  if (state.logs.indexOf(logId) >= 0) return;
  state.logs.push(logId);
  const log = HL.LOGS[logId];
  const site = HL.SITES.find(function (s) { return s.log === logId; });
  state.toast = { id: logId, title: log.title, sector: log.sector, effect: log.effect };
  state.toastT = 6;
  HL.audio.discovery();
  if (site && site.fuel) {
    state.fuel = Math.min(HL.CFG.FUEL_MAX, state.fuel + site.fuel);
  }
  if (site && site.time) {
    state.timer += site.time;
  }
  if (site && site.slipstream) state.slipstream = true;
  if (site && site.overdrive) state.overdrive = true;
  HL.setMessage(state, 'DISCOVERED #' + String(logId).padStart(2, '0') + ' — ' + log.title.toUpperCase(), 3);
  HL.routeObjective(state);
};

// Which ring is the probe nearest (by horizontal radius)?
HL.sectorOf = function (pos) {
  const r = Math.hypot(pos.x, pos.z);
  let best = -1, bestDr = 1e9;
  HL.CFG.RINGS.forEach(function (ring, i) {
    const dr = Math.abs(r - ring.radius);
    if (dr < bestDr) { bestDr = dr; best = i; }
  });
  return bestDr < 90 ? best : -1;
};

// Relay lock update: near an active pylon, aim at the next dormant one and
// hold. Returns nothing; mutates state.lock and ignites on completion.
HL.updateRelay = function (world, state, flight, dt) {
  const C = HL.CFG;
  const lock = state.lock;
  lock.active = false;
  if (state.phase !== 'play') return;
  // B2: only wipe the lock when NO chain candidate exists at all. When a
  // candidate pylon is in range but the aim slips, the decay above (dt*2)
  // must survive the frame — the old trailing `if (!lock.active) lock.t = 0`
  // erased it in the same frame, so a lock had to be held without a single
  // slipped frame.
  let hadCandidate = false;
  for (let sector = 0; sector < 3; sector++) {
    if (state.gates[sector]) continue;
    let source = -1;
    for (let i = 0; i < 3; i++) if (state.pylons[sector][i]) source = i;
    if (source < 0 || source >= 2) continue; // nothing to chain from, or done
    const srcPos = world.pylonWorld(sector, source);
    if (flight.pos.distanceTo(srcPos) > C.CATCH_RANGE) continue;
    hadCandidate = true;
    const tgtPos = world.pylonWorld(sector, source + 1);
    const toTgt = new THREE.Vector3().subVectors(tgtPos, flight.pos);
    const fwd = HL.forwardOf(flight.yaw, flight.pitch, new THREE.Vector3());
    const horiz = new THREE.Vector3(toTgt.x, 0, toTgt.z).normalize();
    const fwdH = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
    const angle = Math.acos(THREE.MathUtils.clamp(fwdH.dot(horiz), -1, 1)) * 180 / Math.PI;
    const cone = state.overdrive ? C.AIM_CONE_OD : C.AIM_CONE;
    if (angle <= cone) {
      lock.active = true;
      lock.sector = sector; lock.from = source; lock.to = source + 1;
      const need = state.overdrive ? C.LOCK_TIME_OD : C.LOCK_TIME;
      lock.t += dt;
      lock.need = need;
      if (lock.t >= need) {
        HL.ignitePylon(world, state, sector, source + 1);
        HL.audio.relay();
        lock.t = 0;
        lock.active = false;
        if (source + 1 === 2) HL.openGate(world, state, sector);
        else HL.setMessage(state, 'PYLON ' + HL.CFG.RINGS[sector].key + '-' + (source + 2) + ' IGNITED — ' + (2 - source) + ' TO THE GATE', 2.5);
      }
      return; // one chain at a time
    } else {
      lock.t = Math.max(0, lock.t - dt * 2); // decay when aim slips
    }
  }
  if (!lock.active && !hadCandidate) lock.t = 0;
};

HL.openGate = function (world, state, sector) {
  state.gates[sector] = true;
  // B1: advance the HUD astrolabe to the next sector.
  // B5 (FIX-R2): never let the sector move BACKWARD — a player can open a
  // later gate first (scan trips any shutter), and openGate(0) afterwards
  // used to set sector=1 after sector was already 2.
  state.sector = Math.max(state.sector, sector + 1);
  state.fuel = Math.min(HL.CFG.FUEL_MAX, state.fuel + HL.CFG.GATE_FUEL);
  state.timer += HL.CFG.GATE_TIME;
  const ring = HL.CFG.RINGS[sector];
  world.descent[sector].active = true;
  HL.audio.gate();
  if (sector < 2) {
    HL.setMessage(state, 'SECTOR ' + ring.key + ' AWAKENED — +' + HL.CFG.GATE_FUEL + ' FUEL · +30s — DESCENT SHAFT OPEN', 4);
  } else {
    HL.setMessage(state, 'ALL SECTORS AWAKENED — THE SINGING CORE IS OPEN', 4);
  }
  HL.routeObjective(state);
};

// Objective routing: shutter site -> gate site -> next sector shutter -> core.
// The relay chain starts at pylon 0, which sits ON the shutter site, and
// continues from pylon 1 (mid-span) toward the gate — so while pylon 1 is
// still dormant the objective must stay on the shutter site, not jump to
// the gate: a probe sent to the gate (28 deg away) can never start the
// relay, and a human player would be stranded there with no guidance.
HL.routeObjective = function (state) {
  const sectors = [
    { shutter: 'I-B', gate: 'I-A', si: 0 },
    { shutter: 'II-A', gate: 'II-B', si: 1 },
    { shutter: 'III-A', gate: 'III-B', si: 2 },
  ];
  for (const s of sectors) {
    if (!state.shutters[s.si]) { state.objective = s.shutter; return; }
    if (!state.pylons[s.si][1]) { state.objective = s.shutter; return; }
    if (!state.gates[s.si]) { state.objective = s.gate; return; }
  }
  state.objective = 'CORE';
};

// Bump detection: probe hits a closed counterweight faster than 5 u/s.
HL.checkBump = function (world, state, flight) {
  if (state.phase !== 'play') return;
  world.shutters.forEach(function (sh) {
    if (sh.open) return;
    const cw = world.shutterWorld(sh.sector);
    if (flight.pos.distanceTo(cw) < 5.5 && flight.speed > HL.CFG.BUMP_SPEED) {
      HL.openShutter(world, state, sh.sector, 'COUNTERWEIGHT BUMP');
    }
  });
};

// Scan wave mesh: an expanding wireframe sphere, driven by state.scanAge.
HL.buildScanWave = function (scene) {
  const geo = new THREE.SphereGeometry(1, 16, 10);
  const mat = new THREE.MeshBasicMaterial({ color: HL.CFG.PAL.ion, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  scene.add(mesh);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48),
    new THREE.MeshBasicMaterial({ color: HL.CFG.PAL.ion, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.visible = false;
  scene.add(ring);
  return {
    update: function (state, pos) {
      if (state.scanAge < 0 || state.scanAge > HL.CFG.SCAN_TIME) {
        mesh.visible = false; ring.visible = false;
        return;
      }
      const r = HL.CFG.SCAN_RANGE * (state.scanAge / HL.CFG.SCAN_TIME);
      mesh.visible = true; ring.visible = true;
      mesh.position.copy(pos);
      mesh.scale.setScalar(Math.max(0.01, r));
      mesh.material.opacity = 0.38 * (1 - state.scanAge / HL.CFG.SCAN_TIME);
      ring.position.copy(pos);
      ring.scale.setScalar(Math.max(0.01, r));
      ring.material.opacity = 0.8 * (1 - state.scanAge / HL.CFG.SCAN_TIME);
      ring.lookAt(pos.x, pos.y + 1, pos.z);
    },
  };
};
