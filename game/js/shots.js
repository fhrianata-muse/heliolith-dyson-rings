// shots.js — deterministic screenshot staging (spec §7). ?shot=N&seed=S
// snaps ring phases, places the probe and beams in exact staged poses,
// freezes the camera, and renders a fixed frame count so thumbnails are
// pixel-reproducible. Orientation is derived from the staged target point
// (the spec's degree figures use a different yaw convention, so the pose is
// recomputed from the geometry instead of copied).
HL.stageShot = function (n, ctx) {
  const shot = HL.SHOTS[n];
  if (!shot) return false;
  const state = ctx.state, flight = ctx.flight, world = ctx.world;
  const C = HL.CFG;

  // ring phases (exact)
  shot.phases.forEach(function (ph, i) {
    world.spinGroups[i].rotation.y = ph;
  });

  // probe pose
  const p = shot.probe;
  flight.pos.set(p.x, p.y, p.z);
  flight.vel.set(0, 0, 0);
  const faceTarget = n === 1 ? world.siteWorld('I-A')
    : n === 4 ? new THREE.Vector3(0, C.CORE_Y, 0)
    : new THREE.Vector3(shot.camera.look[0], shot.camera.look[1], shot.camera.look[2]);
  const yp = HL.yawPitchToward(flight.pos, faceTarget);
  flight.yaw = yp.yaw;
  flight.pitch = n === 4 ? THREE.MathUtils.degToRad(-24) : THREE.MathUtils.degToRad(p.pitch || 0);
  flight.roll = THREE.MathUtils.degToRad(p.roll || 0);
  flight.quat.setFromEuler(new THREE.Euler(flight.pitch, flight.yaw, flight.roll, 'YXZ'));
  const fwd = HL.forwardOf(flight.yaw, flight.pitch, new THREE.Vector3());
  flight.vel.copy(fwd).multiplyScalar(shot.hud.speed);
  flight.speed = shot.hud.speed;
  flight.thrusting = shot.hud.status === 'THRUST';
  flight.inRail = shot.hud.status === 'RAIL GLIDE';
  flight.inShaft = shot.hud.status === 'CORE DESCENT';
  flight.charging = false;

  // HUD state
  state.phase = 'play';
  state.fuel = shot.hud.fuel;
  state.timer = shot.hud.flare;
  state.sector = shot.hud.sector;
  state.logs = [];
  for (let i = 1; i <= shot.hud.logs; i++) state.logs.push(i);
  state.toast = null;
  state.logOpen = !!shot.hud.logExpanded;
  state.logShow = shot.hud.logId || 0;
  state.scanCd = shot.hud.scanCd ? shot.hud.scanCd * C.SCAN_CD : 0;
  state.scanAge = shot.scanR > 0 ? (shot.scanR / C.SCAN_RANGE) * C.SCAN_TIME : -1;
  if (shot.scanR > 0) state.pylonReveal[1] = C.REVEAL_TIME;

  // sector progress: gates, shutters, pylons
  const gatesOpen = n === 3 ? 2 : n === 4 ? 3 : 0;
  for (let s = 0; s < 3; s++) {
    state.gates[s] = s < gatesOpen;
    state.shutters[s] = s < gatesOpen || (n === 1 && s === 0) || (n === 2 && s === 0);
    const lit = n === 1 ? (s === 0 ? 2 : 0)
      : n === 2 ? (s === 0 ? 1 : s === 1 ? 1 : 0)
      : n === 3 ? (s < 2 ? 3 : 0)
      : 3;
    for (let i = 0; i < 3; i++) {
      state.pylons[s][i] = i < lit;
      const py = world.pylons[s * 3 + i];
      py.active = i < lit;
      if (py.active) {
        py.prismMat.color.setHex(0xffd98a);
        py.prismMat.emissive.setHex(C.PAL.gold);
        py.prismMat.emissiveIntensity = 1.8;
        py.glow.material.opacity = 0.75;
      }
    }
    const sh = world.shutters.find(function (x) { return x.sector === s; });
    if (sh) {
      sh.open = state.shutters[s];
      sh.openT = state.shutters[s] ? 1 : 0;
      sh.blades.forEach(function (b, i) {
        b.mesh.position.x = b.closed.x + sh.openT * (i - 1) * 13;
        b.mesh.position.z = b.closed.z - sh.openT * 7;
        b.mesh.rotation.y = sh.openT * 0.5 * (i - 1);
      });
    }
    world.descent[s].active = state.gates[s];
  }
  state.objective = n === 4 ? 'CORE' : (n === 3 ? 'III-A' : (n === 2 ? 'II-B' : 'I-A'));
  state.overdrive = n === 4;
  // barrier sphere must match the staged gate state instantly (the per-frame
  // lerp would leave a half-faded wash over the core shot)
  world.core.barrierMat.opacity = gatesOpen === 3 ? 0 : 0.10;

  // latched beams + live aiming beam (prism anchors — see pylonBeamPos)
  (shot.beams || []).forEach(function (b) {
    const from = world.pylonBeamPos(b[0], b[1]);
    const to = world.pylonBeamPos(b[0], b[2]);
    world.latchedBeam(from, to);
  });
  if (n === 4) {
    const from = world.pylonBeamPos(2, 2);
    world.latchedBeam(from, new THREE.Vector3(0, C.CORE_Y, 0));
  }
  if (n === 1) {
    // mid-relay: probe holds a live lock on Pylon I-3 at 60%
    state.lock.active = true;
    state.lock.sector = 0; state.lock.from = 1; state.lock.to = 2;
    state.lock.t = 0.9; state.lock.need = C.LOCK_TIME;
  }

  // fixed camera
  ctx.camera.position.set(shot.camera.pos[0], shot.camera.pos[1], shot.camera.pos[2]);
  ctx.camera.lookAt(shot.camera.look[0], shot.camera.look[1], shot.camera.look[2]);
  ctx.camera.fov = shot.camera.fov;
  ctx.camera.updateProjectionMatrix();
  ctx.cameraMode = 'fixed';

  // one world sync pass so shafts / descent tubes aim from final positions
  world.update(0.016, state, 0);
  return true;
};
