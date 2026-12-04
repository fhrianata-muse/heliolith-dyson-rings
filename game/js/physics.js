// physics.js — probe kinematics, magnetic rail-currents, fuel & flare timer,
// win/lose. Pure numbers in, mutated flight + state out; no rendering here.
HL.createFlight = function (spawnPos, spawnYaw) {
  return {
    pos: spawnPos.clone(), vel: new THREE.Vector3(),
    yaw: spawnYaw, pitch: 0, roll: 0,
    quat: new THREE.Quaternion(),
    speed: 0, thrusting: false, vernier: 0, inRail: false, inShaft: false,
    charging: false, boostFlash: 0,
  };
};

// Forward vector from yaw/pitch (three.js YXZ Euler, nose = local -Z).
HL.forwardOf = function (yaw, pitch, out) {
  out = out || new THREE.Vector3();
  const cp = Math.cos(pitch);
  out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  return out;
};

HL.yawPitchToward = function (from, to) {
  const d = new THREE.Vector3().subVectors(to, from).normalize();
  return {
    yaw: Math.atan2(-d.x, -d.z),
    pitch: Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)),
  };
};

HL.stepPhysics = function (dt, input, flight, state, world) {
  const C = HL.CFG;
  const f = flight;

  // -- yaw / pitch ------------------------------------------------------------
  const yawRate = input.yaw * C.YAW_RATE;
  f.yaw += yawRate * dt;
  const targetPitch = THREE.MathUtils.clamp(input.vert * 0.35, -0.4, 0.4);
  f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 3);
  const targetRoll = THREE.MathUtils.clamp(-input.yaw * C.ROLL_MAX, -C.ROLL_MAX, C.ROLL_MAX);
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 4);
  f.quat.setFromEuler(new THREE.Euler(f.pitch, f.yaw, f.roll, 'YXZ'));

  const fwd = HL.forwardOf(f.yaw, f.pitch, new THREE.Vector3());
  const hasFuel = state.fuel > 0;

  // -- thrust / brake / vertical ----------------------------------------------
  f.thrusting = false;
  f.vernier = 0;
  if (input.thrust && hasFuel) {
    f.vel.addScaledVector(fwd, C.THRUST_ACCEL * dt);
    state.fuel = Math.max(0, state.fuel - C.DRAIN_THRUST * dt);
    f.thrusting = true;
  }
  if (input.brake) {
    // Brake is a velocity damp, not just retro-thrust along the nose: a
    // retro-burn cannot stop a probe moving perpendicular to its nose
    // (the usual case when turning onto a target), so it would overshoot
    // every capture. Rate 2.2/s matches the vernier theme.
    f.vel.multiplyScalar(Math.exp(-2.2 * dt));
    if (hasFuel) state.fuel = Math.max(0, state.fuel - C.DRAIN_VERNIER * dt);
    f.vernier = -1;
  }
  if (input.vert !== 0) {
    f.vel.y += input.vert * C.VERNIER_ACCEL * dt;
    if (hasFuel) state.fuel = Math.max(0, state.fuel - C.DRAIN_VERNIER * dt);
    f.vernier = input.vert;
  }
  f.vel.y = THREE.MathUtils.clamp(f.vel.y, -C.VERT_SPEED, C.VERT_SPEED);

  // -- boost ------------------------------------------------------------------
  if (input.boost && state.boostCd <= 0 && hasFuel && state.fuel >= C.DRAIN_BOOST) {
    f.vel.addScaledVector(fwd, C.BOOST_SURGE);
    state.fuel -= C.DRAIN_BOOST;
    state.boostCd = C.BOOST_CD;
    state.boostAge = 0;
    f.boostFlash = 0.4;
    HL.audio.boost();
    // kinetic shockwave trips a nearby counterweight latch (spec §4.4)
    world.shutters.forEach(function (sh) {
      if (sh.open) return;
      const cw = world.shutterWorld(sh.sector);
      if (f.pos.distanceTo(cw) <= C.BOOST_LATCH) HL.openShutter(world, state, sh.sector, 'BOOST');
    });
  }

  // -- magnetic space drag ------------------------------------------------------
  f.vel.multiplyScalar(Math.exp(-C.DRAG * dt));

  // -- rail-currents: zero-fuel tangential glide near a ring midline -----------
  const r = Math.hypot(f.pos.x, f.pos.z);
  let inRail = false, railSpeed = C.RAIL_SPEED;
  let nearestRing = null, nearestDr = 1e9;
  C.RINGS.forEach(function (ring) {
    const dr = Math.abs(r - ring.radius);
    if (dr < nearestDr) { nearestDr = dr; nearestRing = ring; }
  });
  // The rings are tilted (I +5 deg X, II -7 deg Z, III +9 deg XZ), so the
  // ring plane's height varies by up to +-30u around the circle. The rail
  // zone must be measured against the plane height at the probe's (x, z),
  // not against world y = 0 — a world-y check drops the probe out of the
  // rail on the high side of every ring (y up to +30) and strands it.
  let planeY = 0;
  if (nearestRing) {
    planeY = -f.pos.z * Math.sin(THREE.MathUtils.degToRad(nearestRing.tiltX || 0))
      + f.pos.x * Math.sin(THREE.MathUtils.degToRad(nearestRing.tiltZ || 0));
  }
  if (nearestRing && nearestDr < C.RAIL_RADIUS && Math.abs(f.pos.y - planeY) < 16) {
    inRail = true;
    const tang = new THREE.Vector3(-f.pos.z / r, 0, f.pos.x / r); // CCW tangent
    const tangSpeed = f.vel.dot(tang);
    // The current sustains the direction the probe is already travelling:
    // a one-way current would fight the player on half of every leg (the
    // sites are laid out against each ring's rotation), so the rail carries
    // you either way round the ring at 28 u/s for zero fuel. Steering wins
    // over the current: while thrusting, the rail follows the thrust
    // direction, so a player can turn around on the ring. Gain 0.35 keeps
    // the rail's pull (~10 u/s^2) weaker than main thrust (24 u/s^2) — the
    // old 1.4 gain (~39 u/s^2) made the rail a wall no thrust could reverse.
    let dir;
    if (input.thrust) {
      const fwdTang = fwd.dot(tang);
      dir = Math.abs(fwdTang) > 0.3 ? Math.sign(fwdTang)
        : (Math.abs(tangSpeed) > 2 ? Math.sign(tangSpeed) : (nearestRing.speed >= 0 ? 1 : -1));
    } else {
      dir = Math.abs(tangSpeed) > 2 ? Math.sign(tangSpeed)
        : (nearestRing.speed >= 0 ? 1 : -1);
    }
    const target = railSpeed * dir;
    const newTang = THREE.MathUtils.lerp(tangSpeed, target, Math.min(1, dt * 0.35));
    f.vel.addScaledVector(tang, newTang - tangSpeed);
    // The current cancels drag along the track, so the glide actually holds
    // 28 u/s: drag (0.45/s) would otherwise cap the rail at ~12 u/s, and a
    // high gain would make the rail a wall no thrust could reverse.
    f.vel.addScaledVector(tang, tangSpeed * C.DRAG * dt);
    // gentle vertical spring keeps the probe on the tilted plane as it rides
    f.vel.y += (planeY - f.pos.y) * 0.6 * dt;
    // gentle radial pull keeps the probe on the current instead of drifting off
    const radial = new THREE.Vector3(f.pos.x / r, 0, f.pos.z / r);
    const radSpeed = f.vel.dot(radial);
    f.vel.addScaledVector(radial, -radSpeed * Math.min(1, dt * 0.8));
    // position spring toward the midline (velocity damping alone cannot
    // recover a probe sitting still 15u off the line)
    f.vel.addScaledVector(radial, -(r - nearestRing.radius) * 0.25 * dt);
  } else if (nearestRing && nearestDr < 30 && Math.abs(f.pos.y - planeY) < 30) {
    // Magnetic capture: just outside the rail, a gentle pull guides a
    // drifting probe back onto the current instead of stranding it in a
    // dead band where no force acts (the deck is 44u wide; the rail is 20u).
    const radial = new THREE.Vector3(f.pos.x / r, 0, f.pos.z / r);
    const radSpeed = f.vel.dot(radial);
    f.vel.addScaledVector(radial, -radSpeed * Math.min(1, dt * 0.4));
    f.vel.addScaledVector(radial, -(r - nearestRing.radius) * 0.5 * dt);
    f.vel.y += (planeY - f.pos.y) * 0.3 * dt;
  }

  // -- descent shafts & slipstream: 46 u/s corridors, zero fuel ---------------
  let inShaft = false;
  const shaftTargets = [];
  world.descent.forEach(function (d, i) {
    if (!d.active) return;
    const from = world.siteWorld(d.fromSiteId);
    const to = d.toSiteId === 'CORE' ? new THREE.Vector3(0, C.CORE_Y, 0) : world.siteWorld(d.toSiteId);
    shaftTargets.push({ from, to });
  });
  if (state.slipstream) {
    shaftTargets.push({ from: world.siteWorld('I-C'), to: world.siteWorld('II-A'), slip: true });
  }
  const _p = new THREE.Vector3(), _seg = new THREE.Vector3(), _dir = new THREE.Vector3();
  shaftTargets.forEach(function (s) {
    _seg.subVectors(s.to, s.from);
    const lenSq = _seg.lengthSq();
    const t = THREE.MathUtils.clamp(_p.subVectors(f.pos, s.from).dot(_seg) / lenSq, 0, 1);
    const closest = _p.copy(s.from).addScaledVector(_seg, t);
    if (f.pos.distanceTo(closest) < 15) {
      inShaft = true;
      _dir.copy(_seg).normalize();
      const along = f.vel.dot(_dir);
      const target = C.SHAFT_SPEED;
      f.vel.addScaledVector(_dir, (target - along) * Math.min(1, dt * 2.2));
    }
  });
  f.inRail = inRail; f.inShaft = inShaft;

  // -- free-space cruise cap ----------------------------------------------------
  if (!inShaft) {
    const sp = f.vel.length();
    if (sp > C.CRUISE_CAP) f.vel.multiplyScalar(C.CRUISE_CAP / sp);
  }

  // -- integrate ----------------------------------------------------------------
  f.pos.addScaledVector(f.vel, dt);
  f.speed = f.vel.length();
  f.boostFlash = Math.max(0, f.boostFlash - dt);

  // -- solar trickle charge inside an open starlight shaft ----------------------
  // FIX-R3 (B7): the charge corridor IS the visible shaft — built from each
  // cone's live world transform in world.shafts (the same cones world.js
  // renders at the GATE site, spread -12/0/+12 deg, +30 deg tangential
  // rotation, lengths 150/130/110). The old corridor used the SHUTTER
  // anchor + a radial direction (~166u away, different heading), so a
  // probe parked inside a visible shaft did not charge while a probe on
  // an invisible radial line did. A cone widens from 0 at its apex to
  // 11u at its far end, so the allowed radius grows along the shaft.
  f.charging = false;
  if (f.speed < C.SOLAR_MAX_SPEED) {
    const _base = new THREE.Vector3(), _q = new THREE.Quaternion();
    const _axis = new THREE.Vector3(0, -1, 0); // cone geometry: apex at origin, opens toward -Y
    for (const sh of world.shutters) {
      if (!sh.open) continue;
      const entry = world.shafts.find(function (s) { return s.sector === sh.sector; });
      if (!entry) continue;
      for (const cone of entry.cones) {
        const len = cone.geometry.parameters.height;
        cone.getWorldPosition(_base);
        cone.getWorldQuaternion(_q);
        _dir.copy(_axis).applyQuaternion(_q);
        _seg.copy(_dir).multiplyScalar(len);
        const t = THREE.MathUtils.clamp(_p.subVectors(f.pos, _base).dot(_seg) / _seg.lengthSq(), 0, 1);
        const closest = _p.copy(_base).addScaledVector(_seg, t);
        if (f.pos.distanceTo(closest) < 11 * t + 2) {
          state.fuel = Math.min(C.FUEL_MAX, state.fuel + C.SOLAR_CHARGE * dt);
          f.charging = true;
          break;
        }
      }
      if (f.charging) break;
    }
  }

  // -- corona proximity penalty (sealed core only) ------------------------------
  const allGates = state.gates[0] && state.gates[1] && state.gates[2];
  if (state.coronaCd > 0) state.coronaCd -= dt;
  if (r < C.CORONA_RADIUS && !allGates && state.coronaCd <= 0) {
    const out = new THREE.Vector3(f.pos.x / (r || 1), 0, f.pos.z / (r || 1));
    f.vel.addScaledVector(out, 24);
    state.timer = Math.max(0, state.timer - C.CORONA_PENALTY);
    state.coronaCd = 3;
    HL.setMessage(state, 'CORONA REPULSION — −10s FLARE', 2.5);
    HL.audio.alarm();
  }

  // -- timer, cooldowns, adrift --------------------------------------------------
  state.timer -= dt;
  state.scanCd = Math.max(0, state.scanCd - dt);
  state.boostCd = Math.max(0, state.boostCd - dt);
  if (state.boostAge >= 0) state.boostAge += dt;
  if (state.scanAge >= 0) state.scanAge += dt;

  const stranded = state.fuel <= 0 && f.speed < C.ADRIFT_SPEED && !inRail && !inShaft && !f.charging;
  state.adrift = stranded ? state.adrift + dt : 0;

  // -- win / lose ------------------------------------------------------------------
  if (!state.won && !state.lost) {
    if (allGates && r > 30 && r < 60 && Math.abs(f.pos.y - C.CORE_Y) < 14) {
      state.won = true; state.phase = 'won';
      HL.audio.win();
    } else if (state.timer <= 0) {
      state.timer = 0; state.lost = 'FLARE'; state.phase = 'lost';
      HL.audio.lose();
    } else if (state.adrift >= C.ADRIFT_TIME) {
      state.lost = 'ADRIFT'; state.phase = 'lost';
      HL.audio.lose();
    }
  }
  return f;
};
