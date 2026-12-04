// main.js — boots HELIOLITH: renderer, starlight rig, camera, the loop that
// ties input to physics to puzzle to HUD. Also stages deterministic frames
// for the entry screenshots (?shot=N) and an autopilot (?auto=1) used to
// prove the game can be won and lost with real input paths.

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(HL.CFG.PAL.voidInk);
scene.fog = new THREE.FogExp2(HL.CFG.PAL.fog, 0.00085);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 6000);
let cameraMode = 'chase';

// -- lighting rig (spec §2.2) --------------------------------------------------
const sunLight = new THREE.DirectionalLight(HL.CFG.PAL.starlight, 3.6);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -95; sunLight.shadow.camera.right = 95;
sunLight.shadow.camera.top = 95; sunLight.shadow.camera.bottom = -95;
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 420;
sunLight.shadow.bias = -0.00035;
sunLight.shadow.normalBias = 0.045;
scene.add(sunLight);
scene.add(sunLight.target);
const hemi = new THREE.HemisphereLight(0x1e2e44, 0x0e1118, 0.55);
scene.add(hemi);
// dim cool fill from the camera side so the star-shadowed faces of the rings
// stay legible instead of crushing to black (the key light alone lights
// only the star-facing sides, which the chase camera rarely sees)
const fillLight = new THREE.DirectionalLight(0x8fb4d8, 0.25);
fillLight.position.set(0.5, 0.35, 0.8);
scene.add(fillLight);
scene.add(fillLight.target);

// -- world, probe, state ---------------------------------------------------------
const textures = HL.buildTextures();
const world = HL.buildWorld(scene, textures);
const probe = HL.buildProbe(scene, textures);
const scanWave = HL.buildScanWave(scene);
const hud = HL.buildHud(world);
const state = HL.newState();
state.logOpen = false;

// spawn: Sector I entry anchor, theta +55, y +6 (spec §3.2)
const spawnLocal = new THREE.Vector3(
  Math.cos(THREE.MathUtils.degToRad(55)) * 340, 6,
  Math.sin(THREE.MathUtils.degToRad(55)) * 340);
const spawnPos = world.spinGroups[0].localToWorld(spawnLocal.clone());
const spawnAim = HL.yawPitchToward(spawnPos, world.siteWorld('I-B'));
let flight = HL.createFlight(spawnPos, spawnAim.yaw);
flight.pitch = spawnAim.pitch;

const scanCdEl = document.getElementById('scan-cd');

// -- cross-module hooks used by input.js (assigned before input is built) -------
let camOffset = { yaw: 0, pitch: 0, idle: 99 };
HL.userGesture = function () {
  HL.audio.start();
  if (state.phase === 'title') startGame();
};
HL.toggleLog = function () {
  if (state.phase !== 'play') return;
  state.logOpen = !state.logOpen;
};
HL.recenterCamera = function () { camOffset.yaw = 0; camOffset.pitch = 0; };
HL.togglePause = function () {
  if (state.phase === 'play') {
    state.phase = 'paused';
    hud.showOverlay('<span style="font-size:30px">PAUSED</span><br>Timer and physics frozen.<br><br>' +
      '<b>W/S</b> thrust &nbsp; <b>A/D</b> yaw &nbsp; <b>Q/E</b> descend/ascend<br>' +
      '<b>Shift</b> boost &nbsp; <b>F</b> scan &nbsp; <b>Tab</b> discovery log &nbsp; <b>R</b> recenter<br><br>' +
      '<span class="overlay-key">Esc / H</span> to resume.');
  } else if (state.phase === 'paused') {
    state.phase = 'play';
    hud.hideOverlay();
  }
};

const input = HL.createInput();

// -- aim beam (live relay beam while a lock is held) ------------------------------
const aimCore = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 8), world.beamMat); // FIX-R2b: match the thickened latched beams (was 0.3; R2 0.5 blew out white at close range)
const aimSheath = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1, 8, 1, true), world.beamSheathMat); // FIX-R2: was 1.0
aimCore.visible = false; aimSheath.visible = false;
scene.add(aimCore); scene.add(aimSheath);

// -- overlays ---------------------------------------------------------------------
function startGame() {
  if (state.phase !== 'title') return;
  state.phase = 'play';
  hud.hideOverlay();
  HL.audio.start();
  HL.setMessage(state, 'HELIOS-IV AWAKE — FOLLOW THE GOLD MARKER: ' + state.objective, 4);
}
function resetRun() {
  // world dynamic bits back to dormant
  world.pylons.forEach(function (p) {
    p.active = false;
    p.prismMat.color.setHex(0x2a3542);
    p.prismMat.emissive.setHex(0x0a0f14);
    p.prismMat.emissiveIntensity = 0.4;
    p.glow.material.opacity = 0;
  });
  world.latchedBeams.forEach(function (b) { scene.remove(b); });
  world.latchedBeams.length = 0;
  world.shutters.forEach(function (sh) { sh.open = false; sh.openT = 0; });
  world.descent.forEach(function (d) { d.active = false; });
  const fresh = HL.newState();
  fresh.logOpen = false;
  Object.keys(fresh).forEach(function (k) { state[k] = fresh[k]; });
  flight = HL.createFlight(spawnPos, spawnAim.yaw);
  flight.pitch = spawnAim.pitch;
  camOffset.yaw = 0; camOffset.pitch = 0;
  state.phase = 'play';
  hud.hideOverlay();
}
hud.showOverlay(
  '<h1>HELIOLITH</h1><h2>Three rings. One star. Align the light.</h2>' +
  '<div class="overlay-body">Pilot Helios-IV through the Dyson rings of Aurelia-0.<br>' +
  'Scan pylons (<span class="overlay-key">F</span>), nudge the brass shutters, chain the golden relays,<br>' +
  'and reach the Singing Core before the flare timer hits zero.<br>' +
  '<span class="overlay-key">W/S</span> thrust &nbsp; <span class="overlay-key">A/D</span> yaw &nbsp; ' +
  '<span class="overlay-key">Q/E</span> ascend/descend &nbsp; <span class="overlay-key">Shift</span> boost<br><br>' +
  '<span class="overlay-key">Click to take the controls.</span></div>');
document.getElementById('overlay').addEventListener('click', function () { HL.userGesture(); });
window.addEventListener('keydown', function (e) {
  if (state.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) startGame();
  if ((state.phase === 'won' || state.phase === 'lost') && e.code === 'KeyR') resetRun();
});

// -- camera -----------------------------------------------------------------------
const _desired = new THREE.Vector3(), _look = new THREE.Vector3(),
  _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function updateCamera(dt, snap) {
  if (cameraMode === 'fixed') return; // staged shots hold the frame
  HL.forwardOf(flight.yaw, flight.pitch, _fwd);
  _right.crossVectors(_fwd, _up).normalize();
  // orbit trim from drag: rotate the chase offset around the probe
  const cy = Math.cos(camOffset.yaw), sy = Math.sin(camOffset.yaw);
  const fx = _fwd.x * cy - _fwd.z * sy, fz = _fwd.x * sy + _fwd.z * cy;
  _desired.copy(flight.pos)
    .addScaledVector(new THREE.Vector3(fx, 0, fz), -13)
    .addScaledVector(_right, 2.2)
    .add(new THREE.Vector3(0, 4.5 + camOffset.pitch * 6, 0));
  if (snap) camera.position.copy(_desired);
  else camera.position.lerp(_desired, 1 - Math.pow(0.001, dt));
  _look.copy(flight.pos).addScaledVector(_fwd, 14).add(new THREE.Vector3(0, 1, 0));
  camera.lookAt(_look);
  // trim decays 1.2s after the drag ends
  if (Math.abs(input.dragYaw) > 0.01 || Math.abs(input.dragPitch) > 0.01) {
    camOffset.yaw = THREE.MathUtils.clamp(camOffset.yaw + input.dragYaw * dt * 1.2, -0.6, 0.6);
    camOffset.pitch = THREE.MathUtils.clamp(camOffset.pitch + input.dragPitch * dt * 0.8, -0.5, 0.5);
    camOffset.idle = 0;
  } else {
    camOffset.idle += dt;
    if (camOffset.idle > 1.2) {
      camOffset.yaw *= Math.pow(0.2, dt);
      camOffset.pitch *= Math.pow(0.2, dt);
    }
  }
}

window.addEventListener('resize', function () {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// -- autopilot (?auto=1): proves the win path with real input only ---------------
const autoMode = new URLSearchParams(window.location.search).get('auto') === '1';
const _auto = { logT: 0, done: false };
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
// Ring-plane height at world (x, z): the rings are tilted, so the plane
// height varies by up to +-30u around the circle. An aim point built from
// another point's y sits up to 30u off the plane and drags the probe out of
// the rail.
function planeYAt(x, z) {
  let best = null, bd = 1e9;
  HL.CFG.RINGS.forEach(function (ring) {
    const dr = Math.abs(Math.hypot(x, z) - ring.radius);
    if (dr < bd) { bd = dr; best = ring; }
  });
  if (!best) return 0;
  return -z * Math.sin(THREE.MathUtils.degToRad(best.tiltX || 0))
    + x * Math.sin(THREE.MathUtils.degToRad(best.tiltZ || 0));
}

function autoInput(dt) {
  window.__autoCount = window.__autoCount || { relayPos: 0, relay: 0, shutterScan: 0, main: 0 };
  const out = { thrust: false, brake: false, yaw: 0, vert: 0, boost: false, scan: false };
  // relay mode: near an active pylon, hold aim on the next one.
  // The main path already flies the probe to the source pylon (cruise +
  // brake); the relay only takes over to HOLD aim once inside the game's
  // 14u lock range. A separate positioning branch kept orbiting at 15u
  // (rail radial damper vs thrust, yaw 180-degree flips) — deleted.
  for (let sector = 0; sector < 3; sector++) {
    if (state.gates[sector]) continue;
    let source = -1;
    for (let i = 0; i < 3; i++) if (state.pylons[sector][i]) source = i;
    if (source >= 0 && source < 2) {
      const srcPos = world.pylonWorld(sector, source);
      const dSrc = flight.pos.distanceTo(srcPos);
      if (dSrc < 20) { // match the game's CATCH_RANGE so hold-aim engages as soon as the lock can
        const tgt = world.pylonWorld(sector, source + 1);
        const want = HL.yawPitchToward(flight.pos, tgt);
        const err = wrapAngle(want.yaw - flight.yaw);
        window.__autoRelay = { err: err, dSrc: dSrc, sector: sector, source: source };
        out.yaw = THREE.MathUtils.clamp(err * 2.5, -1, 1);
        const dyR = tgt.y - flight.pos.y;
        out.vert = Math.abs(dyR) > 6 ? THREE.MathUtils.clamp(dyR * 0.15, -0.6, 0.6) : 0;
        if (flight.speed > 3) out.brake = true;
        window.__autoCount.relay++;
        window.__autoMode = 'relay';
        return out;
      }
    }
  }
  // target: objective site, or the chalice ring for the core
  let target;
  if (state.objective === 'CORE') {
    const a = Math.atan2(flight.pos.z, flight.pos.x);
    target = new THREE.Vector3(Math.cos(a) * 48, HL.CFG.CORE_Y, Math.sin(a) * 48);
  } else {
    target = world.siteWorld(state.objective);
  }
  // shutter sites: go for the counterweight, scan it from 14u
  const objSite = HL.SITES.find(function (s) { return s.id === state.objective; });
  if (objSite && objSite.kind === 'shutter' && !state.shutters[objSite.sector]) {
    const cw = world.shutterWorld(objSite.sector);
    const dCw = flight.pos.distanceTo(cw);
    if (dCw < 60) {
      target = cw;
      if (dCw < 15 && state.scanCd <= 0) { out.scan = true; window.__autoMode = 'shutter-scan'; return out; }
      if (dCw < 8 && flight.speed < 3) { out.scan = true; window.__autoMode = 'shutter-scan'; return out; }
    }
  }
  // Relay positioning: if a sector has an active pylon and its gate is
  // closed, the probe must stand at the source pylon to chain the relay —
  // target the source pylon itself, not the objective site (the gate is the
  // END of the chain, 28 deg from where the relay starts).
  let relayTarget = null;
  for (let sector = 0; sector < 3; sector++) {
    if (state.gates[sector]) continue;
    let source = -1;
    for (let i = 0; i < 3; i++) if (state.pylons[sector][i]) source = i;
    if (source >= 0 && source < 2) { relayTarget = world.pylonWorld(sector, source); break; }
  }
  if (relayTarget) target = relayTarget;
  const d = new THREE.Vector3().subVectors(target, flight.pos);
  const dist = d.length();
  // Tangential aim: while far from a same-ring target, steer at a point 57
  // deg ahead along the ring, not at the target itself. A direct aim makes
  // the nose sweep through the radial direction on every reversal, thrusting
  // the probe off the rail; a tangential aim keeps the nose on the ring and
  // lets the current do the work. Inside 60u, aim direct for the approach.
  // dirSign is the angular direction to the target (+1 CCW, -1 CW).
  let dirSign = 0;
  const rNow = Math.hypot(flight.pos.x, flight.pos.z);
  const rTgt = Math.hypot(target.x, target.z);
  if (Math.abs(rNow - rTgt) < 30) {
    const aNow = Math.atan2(flight.pos.z, flight.pos.x);
    const aTgt = Math.atan2(target.z, target.x);
    let da = aTgt - aNow;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    dirSign = Math.sign(da);
    if (dist > 60) {
      const aAim = aNow + dirSign * 1.0;
      const ax = Math.cos(aAim) * rNow, az = Math.sin(aAim) * rNow;
      target = new THREE.Vector3(ax, planeYAt(ax, az), az);
    }
  }
  const want = HL.yawPitchToward(flight.pos, target);
  const err = wrapAngle(want.yaw - flight.yaw);
  out.yaw = THREE.MathUtils.clamp(err * 2.2, -1, 1);
  // Vertical control follows the ring plane at the probe's OWN position,
  // not the target's y: the plane height varies by up to 30u around the
  // ring, so chasing the aim point's y (57 deg ahead) burns vernier fuel
  // fighting a height the probe is not at yet.
  const planeY = planeYAt(flight.pos.x, flight.pos.z);
  const dyM = planeY - flight.pos.y;
  // No vernier while on the rail: the rail's own vertical spring (0.6) pulls
  // the probe onto the tilted plane for free — verniering there burns 2.2
  // fuel/s fighting a height the spring already corrects.
  out.vert = (!flight.inRail && Math.abs(dyM) > 8) ? THREE.MathUtils.clamp(dyM * 0.2, -1, 1) : 0;
  // Ride the rail for free: thrust only to build up speed, never while the
  // current is already carrying the probe at cruise — except when the rail
  // is carrying it the WRONG way round the ring (a sustained cruise the
  // wrong way would otherwise never be reversed).
  // Approach speed profile: the rail cruise (28 u/s) is free, so the probe
  // must NOT brake early — braking from 120u out fights the rail's sustain
  // for the whole approach (brake 2.2 fuel/s vs rail pushing back to 28).
  // Cruise at 28 until 60u out, 15 through the approach (a moving
  // counterweight travels at ~4.6 u/s, so a 6 u/s approach never closes the
  // gap — it formation-flies 16u behind it forever), then brake hard to 6
  // inside 20u for the capture (relay lock needs <14u, counterweight scan
  // <16u; stopping from 15 at 2.2/s damp takes ~7u, so 20u is enough).
  const targetSpeed = dist < 20 ? 10 : (dist < 60 ? 15 : 28); // 10 u/s close-in: a pylon moves at ~4.4 u/s, so 6 u/s closes at only 1.6 u/s and burns the fuel budget before arrival; the relay hold-aim brakes once inside 14u
  if (flight.inRail) {
    const tang = new THREE.Vector3(-flight.pos.z, 0, flight.pos.x).normalize();
    const tangSpeed = flight.vel.dot(tang);
    const wrongWay = dirSign !== 0 && tangSpeed * dirSign < -2;
    if (flight.speed > targetSpeed + 2) out.brake = true;
    // thrust deadband: the rail holds ~28 on its own, so only top the speed
    // up below 24 — thrusting at 26-27 just burns 4 fuel/s for nothing.
    // (want = min(targetSpeed, 24) so a 15 approach does not top up to 24.)
    else if ((flight.speed < Math.min(targetSpeed, 24) || wrongWay) && Math.abs(err) < 0.9) out.thrust = true;
  } else {
    if (Math.abs(err) < 0.7 && dist > 10 && flight.speed < targetSpeed) out.thrust = true;
    if (dist < 120 && flight.speed > targetSpeed + 2) out.brake = true;
  }
  // opportunistic scan of unscanned sites in range
  if (state.scanCd <= 0) {
    for (const s of HL.SITES) {
      if (state.logs.indexOf(s.log) >= 0) continue;
      if (flight.pos.distanceTo(world.siteWorld(s.id)) < 50) { out.scan = true; break; }
    }
  }
  window.__autoMode = 'main';
  window.__autoCount.main++;
  window.__autoDbg = {
    target: [Math.round(target.x), Math.round(target.y), Math.round(target.z)],
    wantYaw: Math.round(want.yaw * 180 / Math.PI), err: Math.round(err * 180 / Math.PI),
    dirSign, dist: Math.round(dist), yaw: Math.round(flight.yaw * 180 / Math.PI),
    tang: Math.round(flight.vel.dot(new THREE.Vector3(-flight.pos.z, 0, flight.pos.x).normalize())),
  };
  window.__autoOut = { thrust: out.thrust, brake: out.brake, yaw: Math.round(out.yaw * 100) / 100, vert: Math.round(out.vert * 100) / 100, scan: out.scan };
  return out;
}

// -- screenshot staging -------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const shotNum = parseInt(params.get('shot') || '0', 10);
const isStaged = shotNum >= 1 && shotNum <= 4;
if (isStaged) {
  HL.stageShot(shotNum, { state, flight, world, camera });
  cameraMode = 'fixed';
  hud.hideOverlay();
  // ribbon pre-seeded so the ion trail reads in the still frame, with a
  // gentle bend like a real turn instead of a straight ruler line
  for (let i = 0; i < 26; i++) {
    const back = HL.forwardOf(flight.yaw, flight.pitch, new THREE.Vector3()).multiplyScalar(-i * 1.0);
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(flight.quat).multiplyScalar(Math.sin(i * 0.16) * i * 0.12);
    const nozzleOff = new THREE.Vector3(0, 0, 2.4).applyQuaternion(flight.quat);
    probe.trail.push({ pos: flight.pos.clone().add(back).add(side).add(nozzleOff), right: new THREE.Vector3(1, 0, 0).applyQuaternion(flight.quat), age: 0 });
  }
}
if (autoMode) {
  state.phase = 'play';
  hud.hideOverlay();
  console.log('[auto] autopilot engaged');
}

// -- diagnostics -----------------------------------------------------------------------
window.__diag = { calls: 0, triangles: 0, frameMs: 0, fps: 0 };
const diagMode = params.get('diag') === '1';
const diagEl = document.getElementById('diag');
if (diagMode) diagEl.classList.remove('hidden');
window.HELIOLITH = { state, flight, world, probe, input, renderer, scene, camera };

// -- the loop -----------------------------------------------------------------------------
const clock = new THREE.Clock();
let framesRendered = 0, frameMsAvg = 0, diagT = 0;

function animate() {
  if (!(isStaged && framesRendered > 10)) requestAnimationFrame(animate);
  const t0 = performance.now();
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  if (!isStaged) {
    let inp;
    if (autoMode && state.phase === 'play') {
      inp = autoInput(dt);
      if (inp.scan) HL.fireScan(world, state, flight);
    } else {
      inp = input.read();
      if (state.phase === 'play') {
        if (inp.scan) HL.fireScan(world, state, flight);
      }
    }
    input.consumeEdges();
    if (state.phase === 'play') {
      HL.stepPhysics(dt, inp, flight, state, world);
      HL.updateRelay(world, state, flight, dt);
      HL.checkBump(world, state, flight);
      if (state.pylonReveal[0] > 0) state.pylonReveal[0] -= dt;
      if (state.pylonReveal[1] > 0) state.pylonReveal[1] -= dt;
      if (state.pylonReveal[2] > 0) state.pylonReveal[2] -= dt;
      // pylon reveal flag on meshes
      world.pylons.forEach(function (p) {
        p.revealed = state.pylonReveal[p.sector] > 0 && !p.active;
        if (p.revealed) {
          p.prismMat.emissive.setHex(HL.CFG.PAL.gold);
          p.prismMat.emissiveIntensity = 0.7;
        } else if (!p.active) {
          p.prismMat.emissive.setHex(0x0a0f14);
          p.prismMat.emissiveIntensity = 0.4;
        }
      });
      HL.audio.setHum(flight.thrusting, flight.thrusting ? 1 : 0);
    } else {
      HL.audio.setHum(false, 0);
    }
    if (state.phase === 'won' || state.phase === 'lost') {
      if (!animate._endShown) {
        animate._endShown = true;
        if (state.phase === 'won') {
          hud.showOverlay('<span style="font-size:34px">THE CORE SINGS</span><br>' +
            'All three rings aligned. Helios-IV rests in the Harmonic Chalice.<br>' +
            'Fuel left: <b>' + Math.round(state.fuel) + '</b> &nbsp;·&nbsp; Time left: <b>' +
            Math.floor(state.timer / 60) + ':' + String(Math.floor(state.timer % 60)).padStart(2, '0') + '</b> &nbsp;·&nbsp; Discoveries: <b>' +
            state.logs.length + ' / 9</b><br><br><span class="overlay-key">R</span> to fly again.');
        } else {
          const why = state.lost === 'FLARE'
            ? 'The coronal flare swept the rings. Telemetry cut to static.'
            : 'Probe adrift — reaction mass exhausted.';
          hud.showOverlay('<span style="font-size:34px">EXPEDITION LOST — ' + state.lost + '</span><br>' + why +
            '<br>Discoveries: <b>' + state.logs.length + ' / 9</b> &nbsp;·&nbsp; Sectors awakened: <b>' +
            state.gates.filter(Boolean).length + ' / 3</b><br><br><span class="overlay-key">R</span> to fly again.');
        }
      }
    } else {
      animate._endShown = false;
    }
    if (autoMode && ! _auto.done && (state.phase === 'won' || state.phase === 'lost')) {
      _auto.done = true;
      window.__autoDone = { result: state.phase, lost: state.lost || null, elapsed: Math.round(state.elapsed), fuel: Math.round(state.fuel), timer: Math.round(state.timer), logs: state.logs.length, gates: state.gates.filter(Boolean).length };
      console.log('[auto] DONE', JSON.stringify(window.__autoDone));
    }
    state.elapsed += dt;
  } else {
    // staged: keep the world breathing just enough for glow, hold the pose
    world.update(0.016, state, time);
  }

  // probe visuals + ribbon (staged stills keep the seeded trail untouched)
  probe.update(dt, state, flight.pos, flight.quat, flight.thrusting, flight.vernier, flight.speed, time, !isStaged);
  scanWave.update(state, flight.pos);

  // live aim beam while a lock is held
  if (state.lock.active) {
    const from = probe.group.localToWorld(new THREE.Vector3(0, 0.35, -2.2));
    const to = world.pylonBeamPos(state.lock.sector, state.lock.to);
    world.beamBetween(aimCore, from, to);
    world.beamBetween(aimSheath, from, to);
    const prog = state.lock.t / state.lock.need;
    aimCore.visible = true; aimSheath.visible = true;
    aimSheath.material.opacity = 0.15 + 0.35 * prog;
    aimCore.scale.x = aimCore.scale.z = 1 + prog * 0.6;
  } else {
    aimCore.visible = false; aimSheath.visible = false;
  }

  // starlight follows the probe (spec §8.2): from the star, through the probe
  const starDir = flight.pos.clone().normalize();
  sunLight.position.copy(flight.pos).addScaledVector(starDir, 300);
  // texel-snapped target (190u / 2048px ≈ 0.0928u) kills shadow shimmer
  const snap = 0.0928;
  sunLight.target.position.set(
    Math.round(flight.pos.x / snap) * snap,
    Math.round(flight.pos.y / snap) * snap,
    Math.round(flight.pos.z / snap) * snap);
  sunLight.target.updateMatrixWorld();

  if (!isStaged) world.update(dt, state, time);
  updateCamera(dt, isStaged || state.phase === 'title');
  hud.update(state, flight, world, dt, camera);

  renderer.render(scene, camera);
  framesRendered++;
  const frameMs = performance.now() - t0;
  frameMsAvg = frameMsAvg * 0.9 + frameMs * 0.1;
  diagT += dt;
  if (diagT > 0.5) {
    diagT = 0;
    const info = renderer.info.render;
    window.__diag.calls = info.calls;
    window.__diag.triangles = info.triangles;
    window.__diag.frameMs = Math.round(frameMsAvg * 10) / 10;
    window.__diag.fps = Math.round(1000 / Math.max(1, frameMsAvg));
    if (diagMode) {
      diagEl.textContent = 'draw ' + info.calls + ' · tris ' + info.triangles.toLocaleString() +
        ' · ' + window.__diag.frameMs + ' ms · ' + window.__diag.fps + ' fps';
    }
  }
  if (isStaged && framesRendered > 10) window.__shotReady = true;
}
animate();

// -- fast-forward hook (logic-only playtests) ------------------------------------------
// Runs the game update at fixed 60 Hz steps without rendering. Headless
// SwiftShader throttles requestAnimationFrame to ~1 fps, so a real-time
// autopilot would take over an hour of wall clock to finish a 300 s game;
// __ff replays the same update sequence (autoInput, physics, relay, bump,
// reveal, probe visuals, world update) in a tight loop instead. Rendering,
// camera and HUD are untouched, so this validates game logic only.
window.__ff = function (seconds) {
  const steps = Math.max(1, Math.round(seconds * 60));
  for (let i = 0; i < steps; i++) {
    const dt = 1 / 60;
    if (isStaged) { world.update(0.016, state, clock.elapsedTime); continue; }
    let inp;
    if (autoMode && state.phase === 'play') {
      inp = autoInput(dt);
      if (inp.scan) HL.fireScan(world, state, flight);
    } else {
      inp = input.read();
      if (state.phase === 'play' && inp.scan) HL.fireScan(world, state, flight);
    }
    input.consumeEdges();
    if (state.phase === 'play') {
      HL.stepPhysics(dt, inp, flight, state, world);
      HL.updateRelay(world, state, flight, dt);
      HL.checkBump(world, state, flight);
      if (state.pylonReveal[0] > 0) state.pylonReveal[0] -= dt;
      if (state.pylonReveal[1] > 0) state.pylonReveal[1] -= dt;
      if (state.pylonReveal[2] > 0) state.pylonReveal[2] -= dt;
      world.pylons.forEach(function (p) {
        p.revealed = state.pylonReveal[p.sector] > 0 && !p.active;
        if (p.revealed) { p.prismMat.emissive.setHex(HL.CFG.PAL.gold); p.prismMat.emissiveIntensity = 0.7; }
        else if (!p.active) { p.prismMat.emissive.setHex(0x0a0f14); p.prismMat.emissiveIntensity = 0.4; }
      });
      HL.audio.setHum(flight.thrusting, flight.thrusting ? 1 : 0);
    } else {
      HL.audio.setHum(false, 0);
    }
    if (autoMode && !_auto.done && (state.phase === 'won' || state.phase === 'lost')) {
      _auto.done = true;
      window.__autoDone = { result: state.phase, lost: state.lost || null, elapsed: Math.round(state.elapsed), fuel: Math.round(state.fuel), timer: Math.round(state.timer), logs: state.logs.length, gates: state.gates.filter(Boolean).length };
      console.log('[auto] DONE', JSON.stringify(window.__autoDone));
    }
    state.elapsed += dt;
    probe.update(dt, state, flight.pos, flight.quat, flight.thrusting, flight.vernier, flight.speed, clock.elapsedTime, true);
    scanWave.update(state, flight.pos);
    if (!isStaged) world.update(dt, state, clock.elapsedTime);
    if (window.__autoDone) break;
  }
  return window.__autoDone || null;
};
