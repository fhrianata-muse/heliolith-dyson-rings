// probe.js — the Helios-IV mirror-probe: needle fuselage, twin crescent
// mirror-sail wings, gyro-ring, ion nozzle, and the segmented turquoise
// ribbon trail that bends through turns (spec §2.4).
HL.buildProbe = function (scene, tex) {
  const P = HL.CFG.PAL;
  const group = new THREE.Group();
  const parts = {};

  const carbon = new THREE.MeshStandardMaterial({ color: P.carbon, roughness: 0.85, metalness: 0.3 });
  const ivory = new THREE.MeshStandardMaterial({ color: P.ivory, roughness: 0.6, metalness: 0.1 });
  const brass = new THREE.MeshStandardMaterial({ color: P.brass, roughness: 0.3, metalness: 0.9 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a44b, roughness: 0.22, metalness: 0.95, emissive: P.gold, emissiveIntensity: 0.25 });
  parts.goldMat = gold;

  // fuselage: forward needle (nose at -Z in local space? we fly +forward =
  // local -Z; build nose toward -Z so lookAt-style yaw math matches)
  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.4, 8), carbon);
  fuselage.rotation.x = -Math.PI / 2; // cone tip toward -Z
  fuselage.position.z = -0.4;
  fuselage.castShadow = true;
  group.add(fuselage);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 2.6), ivory);
  spine.position.set(0, 0.28, 0.4);
  group.add(spine);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
    new THREE.MeshStandardMaterial({ color: P.gold, emissive: P.gold, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.8 }));
  noseTip.position.set(0, 0, -2.15);
  group.add(noseTip);

  // crescent mirror-sails: swept-forward triangles, extruded with bevel
  function sailShape(mirror) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(mirror * 2.9, 0.9);
    s.lineTo(mirror * 2.2, -0.4);
    s.lineTo(mirror * 0.9, -1.5);
    s.lineTo(0, -1.1);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    geo.rotateX(-Math.PI / 2); // lay flat: shape XY -> XZ plane
    return geo;
  }
  const sailL = new THREE.Group();
  const sailR = new THREE.Group();
  const sailMeshL = new THREE.Mesh(sailShape(-1), gold);
  const sailMeshR = new THREE.Mesh(sailShape(1), gold);
  sailMeshL.castShadow = true; sailMeshR.castShadow = true;
  sailL.add(sailMeshL); sailR.add(sailMeshR);
  sailL.position.set(-0.4, 0.05, 0.2);
  sailR.position.set(0.4, 0.05, 0.2);
  group.add(sailL); group.add(sailR);
  parts.sailL = sailL; parts.sailR = sailR;
  // ivory spine ribs on the sails
  [-1, 1].forEach(function (m) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 2.0), ivory);
    rib.position.set(m * 1.5, 0.16, -0.1);
    rib.rotation.y = m * 0.5;
    group.add(rib);
  });

  // gyro-ring around the ion thruster
  const gyro = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 8, 24), brass);
  gyro.position.set(0, 0, 1.9);
  group.add(gyro);
  parts.gyro = gyro;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.9, 10),
    new THREE.MeshStandardMaterial({ color: P.ion, emissive: P.ion, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.4 }));
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0, 1.8);
  group.add(nozzle);
  parts.nozzleMat = nozzle.material;
  const nozzleGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: P.ion, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
  nozzleGlow.scale.set(4, 4, 1);
  nozzleGlow.position.set(0, 0, 2.6);
  group.add(nozzleGlow);
  parts.nozzleGlow = nozzleGlow;

  // scan antenna: long thin mast ahead of the nose
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), brass);
  antenna.rotation.x = Math.PI / 2;
  antenna.position.set(0, 0.35, -2.6);
  group.add(antenna);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshStandardMaterial({ color: P.ion, emissive: P.ion, emissiveIntensity: 2.0 }));
  antennaTip.position.set(0, 0.35, -4.2);
  group.add(antennaTip);
  parts.antennaTip = antennaTip;

  // vernier puff sprites (lateral thrusters)
  parts.puffs = [];
  [[-1.4, 0, 0.6], [1.4, 0, 0.6]].forEach(function (p) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: P.ion, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(p[0], p[1], p[2]);
    sp.scale.set(2.2, 2.2, 1);
    group.add(sp);
    parts.puffs.push(sp);
  });

  // ion ribbon: triangle strip rebuilt each frame from the trail history
  const RIBBON_N = 26;
  const ribbonGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array(RIBBON_N * 2 * 3);
  const rCol = new Float32Array(RIBBON_N * 2 * 3);
  const rIdx = [];
  for (let i = 0; i < RIBBON_N - 1; i++) {
    const a = i * 2;
    rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  ribbonGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
  ribbonGeo.setIndex(rIdx);
  const ribbonMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  const trail = []; // {pos, right, age}
  const probe = {
    group, parts, ribbon, trail,
    update: function (dt, state, pos, quat, thrusting, vernier, speed, time, recordTrail) {
      group.position.copy(pos);
      group.quaternion.copy(quat);
      // banking roll is baked into the quaternion by physics; sails tilt
      // forward 15 deg while a relay lock is held
      const lockTilt = (state.lock.active ? 0.26 : 0) ;
      parts.sailL.rotation.x = lockTilt;
      parts.sailR.rotation.x = lockTilt;
      parts.goldMat.emissiveIntensity = state.lock.active ? 1.6 : 0.25;
      parts.gyro.rotation.z += dt * (0.6 + speed * 0.06);
      parts.nozzleMat.emissiveIntensity = thrusting ? 1.6 : 0.7;
      parts.nozzleGlow.material.opacity = thrusting ? 0.35 : 0.08;
      parts.nozzleGlow.scale.setScalar(thrusting ? 2.2 : 1.6);
      parts.antennaTip.material.emissiveIntensity = state.scanCd > 0 ? 0.4 : 2.0 + Math.sin(time * 4) * 0.6;
      parts.puffs[0].material.opacity = vernier < -0.2 ? 0.8 : 0;
      parts.puffs[1].material.opacity = vernier > 0.2 ? 0.8 : 0;

      // ribbon trail: record nozzle world position each frame (skipped for
      // staged stills, where the seeded trail is the composition)
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
      if (recordTrail !== false) {
        const nozzleWorld = group.localToWorld(new THREE.Vector3(0, 0, 2.4));
        trail.unshift({ pos: nozzleWorld, right: right.clone(), age: 0 });
        if (trail.length > RIBBON_N) trail.pop();
      }
      const width = thrusting ? 0.34 : 0.18;
      for (let i = 0; i < RIBBON_N; i++) {
        const t = trail[Math.min(i, trail.length - 1)];
        const fade = t ? (1 - i / RIBBON_N) * (thrusting ? 1 : 0.45) : 0;
        const w = width * (1 - i / RIBBON_N * 0.8);
        const p = t ? t.pos : pos;
        const r = t ? t.right : right;
        rPos[i * 6] = p.x + r.x * w; rPos[i * 6 + 1] = p.y + r.y * w; rPos[i * 6 + 2] = p.z + r.z * w;
        rPos[i * 6 + 3] = p.x - r.x * w; rPos[i * 6 + 4] = p.y - r.y * w; rPos[i * 6 + 5] = p.z - r.z * w;
        const c = 0.22 + 0.78 * fade;
        rCol[i * 6] = 0.22 * c; rCol[i * 6 + 1] = 0.9 * c; rCol[i * 6 + 2] = 0.85 * c;
        rCol[i * 6 + 3] = 0.22 * c; rCol[i * 6 + 4] = 0.9 * c; rCol[i * 6 + 5] = 0.85 * c;
      }
      ribbonGeo.attributes.position.needsUpdate = true;
      ribbonGeo.attributes.color.needsUpdate = true;
    },
  };
  scene.add(group);
  return probe;
};
