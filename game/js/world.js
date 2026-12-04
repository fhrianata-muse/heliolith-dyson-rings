// world.js — builds the Dyson megastructure: white dwarf Aurelia-0, three
// concentric tilted rotating rings (InstancedMesh batches), 9 named sites,
// 9 prism pylons, 3 aperture shutters, rail-currents, god-ray shafts and
// the Singing Core. One owner for all of it (game_dev_workflow rule 2).
HL.buildWorld = function (scene, tex) {
  const C = HL.CFG, P = C.PAL;
  const world = {
    ringGroups: [], spinGroups: [], sites: {}, pylons: [], shutters: [],
    shafts: [], rails: [], descent: [], core: null, star: null,
  };
  const rng = HL.mulberry32(777);

  // -- shared materials ------------------------------------------------------
  const M = {
    obsidian: new THREE.MeshStandardMaterial({ map: tex.basalt, color: 0xb8bec8, roughness: 0.78, metalness: 0.15 }),
    carbon: new THREE.MeshStandardMaterial({ color: P.carbon, roughness: 0.88, metalness: 0.25 }),
    bronze: new THREE.MeshStandardMaterial({ map: tex.brass, color: 0xcfa878, roughness: 0.48, metalness: 0.78 }),
    brass: new THREE.MeshStandardMaterial({ map: tex.brass, color: 0xe8c890, roughness: 0.32, metalness: 0.88 }),
    ivory: new THREE.MeshStandardMaterial({ map: tex.ivory, color: 0xa89a78, roughness: 0.68, metalness: 0.05 }),
    gold: new THREE.MeshStandardMaterial({ color: P.gold, roughness: 0.3, metalness: 0.9, emissive: P.gold, emissiveIntensity: 0.35 }),
    goldHot: new THREE.MeshStandardMaterial({ color: 0xffe9a3, roughness: 0.25, metalness: 0.6, emissive: P.gold, emissiveIntensity: 1.4 }),
    prismGlass: new THREE.MeshStandardMaterial({ color: P.prism, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85, emissive: P.prism, emissiveIntensity: 0.12 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.9, metalness: 0.1 }),
  };
  world.materials = M;

  // -- starfield: clustered, brightness-varied, never uniform (REFERENCES #2)
  (function starfield() {
    const positions = [], colors = [];
    const clusters = [];
    for (let i = 0; i < 26; i++) {
      const dir = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
      clusters.push({ dir, dist: 900 + rng() * 1500, n: 18 + Math.floor(rng() * 55), spread: 60 + rng() * 160 });
    }
    for (const cl of clusters) {
      for (let i = 0; i < cl.n; i++) {
        const p = cl.dir.clone().multiplyScalar(cl.dist);
        p.x += (rng() - 0.5) * cl.spread * 2;
        p.y += (rng() - 0.5) * cl.spread * 2;
        p.z += (rng() - 0.5) * cl.spread * 2;
        positions.push(p.x, p.y, p.z);
        const b = 0.35 + rng() * 0.65;
        const warm = rng();
        colors.push(b * (warm > 0.8 ? 1 : 0.85), b * 0.92, b * (warm > 0.8 ? 0.75 : 1));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: false, vertexColors: true, fog: false });
    const pts = new THREE.Points(geo, mat);
    pts.name = 'starfield';
    scene.add(pts);
    // one thin teal nebula band, low and behind the rings — not a full-sky fog
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.SpriteMaterial({ map: tex.glow, color: i % 2 ? 0x1d6a66 : 0x8a6a2a, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(sm);
      const a = (i / 6) * Math.PI * 2 + 0.4;
      sp.position.set(Math.cos(a) * 1500, -260 + i * 40, Math.sin(a) * 1500);
      sp.scale.set(900, 260, 1);
      scene.add(sp);
    }
  })();

  // -- Aurelia-0, the white dwarf --------------------------------------------
  // FIX-R2: the R1 star read as one overexposed white blob — the bright
  // core+glow (170u @ 0.95 + halo 260u) washed out the gold focal ring and
  // the ivory monoliths, so the star was indistinguishable from them.
  // Core ball smaller (STAR_RADIUS 22 -> 16), bright glow smaller + dimmer,
  // and the corona is now a WIDE, FAINT, GRADED falloff (halo 340u @ 0.10
  // + warm outer veil 520u @ 0.05) instead of a second bright disc.
  (function star() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(C.STAR_RADIUS, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xf4feff, fog: false, toneMapped: false })); // FIX-R1: toneMapped false — ACES filmic was crushing the star to a flat grey disc; the core must render at full brilliance
    g.add(core);
    const glowMat = new THREE.SpriteMaterial({ map: tex.glow, color: P.starlight, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(200, 200, 1); // FIX-R2: wider but much softer corona (was 170 @ 0.95)
    g.add(glow);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0x9fd8e8, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    halo.scale.set(340, 340, 1); // FIX-R2: was 260 @ 0.20
    g.add(halo);
    // FIX-R2: warm outer veil — the faintest, widest corona layer, so the
    // falloff grades star-white -> cool halo -> warm gold -> void.
    const veil = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: P.gold, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    veil.scale.set(520, 520, 1);
    g.add(veil);
    const light = new THREE.PointLight(P.coreHalo, 1.4, 420, 1.2);
    g.add(light);
    scene.add(g);
    world.star = g;
  })();

  // -- god-ray shaft shader (spec §8.3): longitudinal fade x fresnel --------
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(0xddf9ff) }, peak: { value: 0.14 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      uniform vec3 color; uniform float peak;
      void main() {
        float along = pow(vUv.y, 1.6); // v=1 at the apex (the slit): brightest there
        float fres = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.2);
        float a = peak * along * (0.35 + 0.65 * fres);
        gl_FragColor = vec4(color, a);
      }`,
  });

  function addShaft(parent, localPos, dirOut, len, radius) {
    const geo = new THREE.ConeGeometry(radius, len, 12, 1, true);
    geo.translate(0, -len / 2, 0); // apex at origin, opens downward
    const cone = new THREE.Mesh(geo, shaftMat);
    cone.position.copy(localPos);
    cone.lookAt(localPos.clone().add(dirOut));
    cone.rotateX(-Math.PI / 2); // cone axis along the look direction
    cone.visible = false;
    parent.add(cone);
    return cone;
  }

  // -- rings ------------------------------------------------------------------
  const dummy = new THREE.Object3D();
  C.RINGS.forEach(function (ring, ri) {
    const tilt = new THREE.Group();
    tilt.rotation.x = THREE.MathUtils.degToRad(ring.tiltX);
    tilt.rotation.z = THREE.MathUtils.degToRad(ring.tiltZ);
    scene.add(tilt);
    const spin = new THREE.Group();
    tilt.add(spin);
    world.ringGroups.push(tilt);
    world.spinGroups.push(spin);

    const deckMat = ri === 0 ? M.obsidian : (ri === 1 ? M.bronze : M.ivory);
    // deck band: flattened torus
    const deck = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, ring.width / 2, 10, 110), deckMat);
    deck.rotation.x = Math.PI / 2;
    deck.scale.set(1, 1, 0.22);
    deck.receiveShadow = true;
    spin.add(deck);
    // inner track inlay (ivory line the rail-current follows)
    const track = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 1.4, 6, 110),
      new THREE.MeshBasicMaterial({ color: P.ion, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
    track.rotation.x = Math.PI / 2;
    track.position.y = 1.2;
    spin.add(track);
    world.rails.push(track);

    // piers (instanced): fractured monolith columns around the ring
    const pierGeo = new THREE.BoxGeometry(6, ring.archH, 5);
    const piers = new THREE.InstancedMesh(pierGeo, ri === 2 ? M.ivory : M.obsidian, ring.piers);
    for (let i = 0; i < ring.piers; i++) {
      const a = (i / ring.piers) * Math.PI * 2;
      const h = ring.archH * (0.82 + 0.18 * Math.sin(i * 2.7 + ri));
      dummy.position.set(Math.cos(a) * ring.radius, h / 2 - 2, Math.sin(a) * ring.radius);
      dummy.rotation.set(0, -a, (rng() - 0.5) * 0.05);
      dummy.scale.set(1, h / ring.archH, 1);
      dummy.updateMatrix();
      piers.setMatrixAt(i, dummy.matrix);
    }
    piers.castShadow = true; piers.receiveShadow = true;
    spin.add(piers);

    // arch ribs: beams joining pier tops across the deck
    const chord = 2 * Math.PI * ring.radius / ring.arches;
    const archGeo = new THREE.BoxGeometry(chord * 0.92, 4.5, 6);
    const arches = new THREE.InstancedMesh(archGeo, ri === 1 ? M.brass : M.bronze, ring.arches);
    for (let i = 0; i < ring.arches; i++) {
      const a = ((i + 0.5) / ring.arches) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * ring.radius, ring.archH - 2, Math.sin(a) * ring.radius);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      arches.setMatrixAt(i, dummy.matrix);
    }
    arches.castShadow = true;
    spin.add(arches);

    // deck plates
    const plateGeo = new THREE.BoxGeometry(ring.width * 0.86, 1.4, chord * 0.86);
    const plates = new THREE.InstancedMesh(plateGeo, M.carbon, ring.plates);
    for (let i = 0; i < ring.plates; i++) {
      const a = (i / ring.plates) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * ring.radius, -2.5, Math.sin(a) * ring.radius);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.updateMatrix();
      plates.setMatrixAt(i, dummy.matrix);
    }
    plates.receiveShadow = true;
    spin.add(plates);

    // sector II: big gear-ring; sector III: golden collar rings
    if (ri === 1) {
      const gear = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 2.4, 8, 90), M.brass);
      gear.rotation.x = Math.PI / 2; gear.position.y = 10;
      gear.castShadow = true;
      spin.add(gear);
      // gear teeth so the ring reads as a gear, not a pipe — protruding
      // beyond the tube surface (tube r 2.4, teeth span R+0.5 .. R+4.5)
      const toothGeo = new THREE.BoxGeometry(6.5, 4.5, 4.0);
      const teeth = new THREE.InstancedMesh(toothGeo, M.bronze, 28);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * (ring.radius + 2.2), 10, Math.sin(a) * (ring.radius + 2.2));
        dummy.rotation.set(0, -a, 0);
        dummy.updateMatrix();
        teeth.setMatrixAt(i, dummy.matrix);
      }
      teeth.castShadow = true;
      spin.add(teeth);
    }
    if (ri === 2) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 1.6, 6, 90), M.gold);
      collar.rotation.x = Math.PI / 2; collar.position.y = 6;
      spin.add(collar);
    }
  });

  // -- helpers ---------------------------------------------------------------
  function localPos(sector, thetaDeg, y) {
    const a = THREE.MathUtils.degToRad(thetaDeg);
    const R = C.RINGS[sector].radius;
    return new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R);
  }
  function outward(sector, thetaDeg) {
    const a = THREE.MathUtils.degToRad(thetaDeg);
    return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).normalize();
  }

  // -- sites ------------------------------------------------------------------
  HL.SITES.forEach(function (s) {
    const spin = world.spinGroups[s.sector];
    const anchor = new THREE.Group();
    anchor.position.copy(localPos(s.sector, s.theta, s.y));
    anchor.rotation.y = -THREE.MathUtils.degToRad(s.theta);
    spin.add(anchor);
    // plinth shared by all sites
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 2.4, 8), M.obsidian);
    plinth.position.y = -1.2; plinth.receiveShadow = true; plinth.castShadow = true;
    anchor.add(plinth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: P.gold, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    beacon.scale.set(10, 10, 1); beacon.position.y = 8;
    anchor.add(beacon);

    if (s.id === 'I-B') {
      const gnomon = new THREE.Mesh(new THREE.ConeGeometry(1.6, 16, 4), M.brass);
      gnomon.position.set(0, 9, 0); gnomon.rotation.z = 0.5; gnomon.castShadow = true;
      anchor.add(gnomon);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 1, 24), M.ivory);
      dial.position.y = 1.5; anchor.add(dial);
    } else if (s.id === 'I-A') {
      [-14, 14].forEach(function (off) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(9, 64, 9), M.obsidian);
        tower.position.set(off, 32, -6); tower.castShadow = true; tower.receiveShadow = true;
        anchor.add(tower);
        const band = new THREE.Mesh(new THREE.BoxGeometry(10, 2.5, 10), M.bronze);
        band.position.set(off, 30, -6); anchor.add(band);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3, 10.5), M.bronze);
        cap.position.set(off, 65, -6); anchor.add(cap);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(36, 5, 6), M.bronze);
      lintel.position.set(0, 62, -6); lintel.castShadow = true; anchor.add(lintel);
    } else if (s.id === 'I-C') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.obsidian);
      dome.position.y = 0; dome.scale.y = 0.7; dome.castShadow = true;
      anchor.add(dome);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(10, 0.9, 6, 24, Math.PI), M.bronze);
      rib.rotation.set(0, 0, 0); rib.position.y = 1; rib.rotation.x = 0.4;
      anchor.add(rib);
    } else if (s.id === 'II-A') {
      const gear = new THREE.Mesh(new THREE.TorusGeometry(11, 2.2, 8, 28), M.brass);
      gear.position.y = 12; gear.rotation.y = Math.PI / 2; gear.castShadow = true;
      anchor.add(gear);
      [-9, 9].forEach(function (off) {
        const block = new THREE.Mesh(new THREE.BoxGeometry(4, 12, 4), M.carbon);
        block.position.set(off, 6, 0); block.castShadow = true;
        anchor.add(block);
      });
    } else if (s.id === 'II-B') {
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(26, 2.5, 3), M.carbon);
      gantry.position.set(0, 4, -14); gantry.castShadow = true;
      anchor.add(gantry);
      [-11, 11].forEach(function (off) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(2.5, 14, 2.5), M.carbon);
        leg.position.set(off, -3, -14); anchor.add(leg);
      });
    } else if (s.id === 'II-C') {
      const dish = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.bronze);
      dish.position.y = 2; dish.rotation.x = Math.PI * 0.72; dish.scale.set(1, 0.6, 1);
      dish.castShadow = true;
      anchor.add(dish);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 8, 8), M.carbon);
      stem.position.y = -2; anchor.add(stem);
    } else if (s.id === 'III-A') {
      for (let i = -2; i <= 2; i++) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.1, 26 + (2 - Math.abs(i)) * 6, 10), M.ivory);
        pipe.position.set(i * 4.4, 13 + (2 - Math.abs(i)) * 3, -4);
        pipe.castShadow = true;
        anchor.add(pipe);
      }
    } else if (s.id === 'III-B') {
      [-6, 6].forEach(function (off) {
        const spire = new THREE.Mesh(new THREE.OctahedronGeometry(4.5), M.prismGlass);
        spire.position.set(off, 12, 0); spire.scale.y = 2.4; spire.castShadow = true;
        anchor.add(spire);
      });
      const chute = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 3, 12, 1, true), M.gold);
      chute.position.y = 1; anchor.add(chute);
    } else if (s.id === 'III-C') {
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 2), M.ivory);
      baffle.position.set(0, 7, -8); baffle.rotation.x = -0.25; baffle.castShadow = true;
      anchor.add(baffle);
      const wreck = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.ConeGeometry(2, 7, 5), M.brass);
      hull.rotation.z = 1.2; wreck.add(hull);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 3), M.gold);
      sail.position.set(2, 1.5, 0); sail.rotation.z = 0.5; wreck.add(sail);
      wreck.position.set(0, 2, 2); wreck.rotation.y = 0.8;
      anchor.add(wreck);
    }

    world.sites[s.id] = { def: s, anchor, beacon };
  });

  // -- pylons -----------------------------------------------------------------
  HL.PYLONS.forEach(function (thetas, sector) {
    thetas.forEach(function (theta, idx) {
      const spin = world.spinGroups[sector];
      const g = new THREE.Group();
      g.position.copy(localPos(sector, theta, HL.SITES.find(function (s) { return s.sector === sector && s.kind !== 'detour'; })?.y || 0));
      // place pylons on the deck line (y from their sector's shutter site)
      g.position.y = HL.SITES.filter(function (s) { return s.sector === sector; })[0].y;
      spin.add(g);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.6, 1.6, 8), M.brass);
      base.position.y = 0.8; base.castShadow = true;
      g.add(base);
      const prismMat = new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.9, emissive: 0x0a0f14, emissiveIntensity: 0.4 });
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), prismMat);
      prism.scale.y = 2.0; prism.position.y = 7; prism.castShadow = true;
      g.add(prism);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.4, 8, 20), M.gold);
      collar.rotation.x = Math.PI / 2; collar.position.y = 3.6;
      g.add(collar);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: P.gold, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(14, 14, 1); glow.position.y = 7;
      g.add(glow);
      world.pylons.push({ sector, idx, group: g, prism, prismMat, glow, active: false, revealed: false });
    });
  });

  // -- aperture shutters + light shafts ---------------------------------------
  HL.SITES.filter(function (s) { return s.kind === 'shutter'; }).forEach(function (s) {
    const spin = world.spinGroups[s.sector];
    const anchor = world.sites[s.id].anchor;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 5, 24), M.bronze);
    drum.position.set(0, 6, -16); drum.castShadow = true;
    anchor.add(drum);
    const blades = [];
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(20, 1.6, 7), M.brass);
      blade.position.set(-8 + i * 8, 9.5 + i * 0.4, -16);
      blade.castShadow = true;
      anchor.add(blade);
      blades.push({ mesh: blade, closed: blade.position.clone() });
    }
    // counterweight latch: glowing bronze block beside the drum
    const cwMat = new THREE.MeshStandardMaterial({ color: P.bronze, roughness: 0.4, metalness: 0.8, emissive: P.gold, emissiveIntensity: 0.9 });
    const cw = new THREE.Mesh(new THREE.BoxGeometry(4.5, 6, 4.5), cwMat);
    cw.position.set(14, 4, -14); cw.castShadow = true;
    anchor.add(cw);
    const cwGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: P.gold, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    cwGlow.scale.set(16, 16, 1); cwGlow.position.copy(cw.position);
    anchor.add(cwGlow);
    // 3 diagonal shafts at the GATE site, revealed when the shutter opens:
    // the starlight pours through the gate's slit-apertures (the cover shot
    // frames the gate, so the shafts must live there, not at the shutter)
    const shafts = [];
    const gateTheta = HL.PYLONS[s.sector][2];
    // FIX-R2: spread the three shafts WIDE (-12/0/+12 deg, was -6/0/+6) and
    // vary their lengths (150/130/110) + narrower cones (r 11, was 14) so
    // each shaft reads as its own band instead of one pale fan.
    // FIX-R2b: rotate every shaft direction +30 deg around Y (tangential).
    // Radial shafts point almost straight at the shot-1 camera (gate theta
    // 0, camera azimuth ~9 deg), so the middle shaft read end-on as a blob
    // and the outer two merged into one fan. Parallel tangential shafts keep
    // their ~70u origin separation and cross the frame as 3 countable
    // diagonal bands. Purely visual; no gameplay code reads shaft dirs.
    const shaftSpread = [-12, 0, 12], shaftLen = [150, 130, 110];
    for (let i = 0; i < 3; i++) {
      const dir = outward(s.sector, gateTheta + shaftSpread[i]);
      dir.y = 0.35; dir.normalize();
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(30));
      const pos = localPos(s.sector, gateTheta + shaftSpread[i], s.y + 8);
      const cone = addShaft(spin, pos, dir, shaftLen[i], 11);
      shafts.push(cone);
    }
    world.shutters.push({ sector: s.sector, siteId: s.id, blades, cw, cwMat, cwGlow, openT: 0, open: false });
    world.shafts.push({ sector: s.sector, cones: shafts });
  });

  // -- descent shafts (gate -> next sector entry), built once, aimed per frame
  function makeDescent(fromSiteId, toSiteId) {
    const geo = new THREE.CylinderGeometry(6, 6, 1, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color: P.ion, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6, 0.5, 6, 24), new THREE.MeshBasicMaterial({ color: P.gold, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    rim.visible = false;
    scene.add(rim);
    return { mesh, rim, fromSiteId, toSiteId, active: false };
  }
  world.descent.push(makeDescent('I-A', 'II-A'));
  world.descent.push(makeDescent('II-B', 'III-A'));
  world.descent.push(makeDescent('III-B', 'CORE'));

  // -- Singing Core: 6 monoliths + gold focal ring + orbiting shards ---------
  (function core() {
    const g = new THREE.Group();
    const orbit = new THREE.Group();
    g.add(orbit);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const mono = new THREE.Mesh(new THREE.BoxGeometry(4, 18, 4), i % 2 ? M.ivory : M.gold);
      mono.position.set(Math.cos(a) * C.CORE_RING_R, C.CORE_Y, Math.sin(a) * C.CORE_RING_R);
      mono.rotation.y = -a;
      mono.castShadow = true;
      orbit.add(mono);
    }
    // focal ring: unlit molten gold — under the starlight rig the lit
    // goldHot standard material blew out to white; the ring must read GOLD
    const focal = new THREE.Mesh(new THREE.TorusGeometry(C.CORE_RING_R, 1.4, 8, 80), new THREE.MeshBasicMaterial({ color: P.gold }));
    focal.rotation.x = Math.PI / 2; focal.position.y = C.CORE_Y;
    g.add(focal);
    for (let i = 0; i < 8; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), M.prismGlass);
      const a = (i / 8) * Math.PI * 2 + 0.3;
      shard.position.set(Math.cos(a) * (C.CORE_RING_R + 8), C.CORE_Y + (i % 2 ? 6 : -6), Math.sin(a) * (C.CORE_RING_R + 8));
      orbit.add(shard);
    }
    const barrierMat = new THREE.MeshBasicMaterial({ color: 0xf2b441, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const barrier = new THREE.Mesh(new THREE.SphereGeometry(52, 24, 16), barrierMat);
    barrier.position.y = C.CORE_Y;
    g.add(barrier);
    scene.add(g);
    world.core = { group: g, orbit, barrier, barrierMat };
  })();

  // -- beams ------------------------------------------------------------------
  world.beamMat = new THREE.MeshBasicMaterial({ color: P.gold }); // FIX-R1: deep gold core (was pale 0xffe9a3) — pale core + additive sheath blew out to white on bright backgrounds; a saturated gold line reads GOLD against deck and star glow
  world.beamSheathMat = new THREE.MeshBasicMaterial({ color: P.gold, transparent: true, opacity: 0.50, blending: THREE.AdditiveBlending, depthWrite: false }); // FIX-R2b: 0.65 blew the sheath out to white at close range (shot 1 aim beam read as a white slab); 0.50 keeps the gold core visible while the wider sheath still reads at vista distance
  world.latchedBeams = [];
  world.aimBeam = null; // cylinder reused for the live aiming beam
  world.aimSheath = null;

  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
  world.beamBetween = function (mesh, from, to, radius) {
    _d.subVectors(to, from);
    const len = _d.length();
    mesh.position.copy(from).addScaledVector(_d, 0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _d.normalize());
  };

  world.latchedBeam = function (from, to) {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 8), world.beamMat); // FIX-R2b: 0.45u core (R2 0.5 blew out to a white slab at close range in shot 1; R1 0.3 was invisible at vista distance)
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 1, 8, 1, true), world.beamSheathMat); // FIX-R2: 1.8u sheath (was 1.4)
    world.beamBetween(core, from, to);
    world.beamBetween(sheath, from, to);
    scene.add(core); scene.add(sheath);
    world.latchedBeams.push(core, sheath);
  };

  // -- per-frame update -------------------------------------------------------
  const _v = new THREE.Vector3();
  world.update = function (dt, state, time) {
    C.RINGS.forEach(function (ring, ri) {
      world.spinGroups[ri].rotation.y += ring.speed * dt;
    });
    // shutters slide open; counterweight glow pulses while closed
    world.shutters.forEach(function (sh) {
      const target = sh.open ? 1 : 0;
      sh.openT += (target - sh.openT) * Math.min(1, dt * 1.6);
      sh.blades.forEach(function (b, i) {
        b.mesh.position.x = b.closed.x + sh.openT * (i - 1) * 13;
        b.mesh.position.z = b.closed.z - sh.openT * 7;
        b.mesh.rotation.y = sh.openT * 0.5 * (i - 1);
      });
      const pulse = 0.6 + 0.4 * Math.sin(time * 3.2);
      sh.cwMat.emissiveIntensity = sh.open ? 0.05 : pulse;
      sh.cwGlow.material.opacity = sh.open ? 0 : 0.35 + 0.3 * pulse;
    });
    // shafts visible when their shutter is open, gently breathing
    world.shafts.forEach(function (sh) {
      const open = world.shutters.find(function (s) { return s.sector === sh.sector; }).open;
      sh.cones.forEach(function (cone, i) {
        cone.visible = open;
        if (open) shaftMat.uniforms.peak.value = 0.34 + 0.04 * Math.sin(time * 1.4 + i * 2.1); // FIX-R1: brighter god-rays so all three gate shafts read in the cover shot
      });
    });
    // pylon glow pulse
    world.pylons.forEach(function (p) {
      const target = p.active ? 0.75 : (p.revealed ? 0.4 : 0);
      p.glow.material.opacity += (target - p.glow.material.opacity) * Math.min(1, dt * 4);
    });
    // core orbit + barrier fade when all gates open
    world.core.orbit.rotation.y += dt * 0.05;
    const allGates = state.gates[0] && state.gates[1] && state.gates[2];
    world.core.barrierMat.opacity += ((allGates ? 0.0 : 0.10) - world.core.barrierMat.opacity) * Math.min(1, dt * 2);
    // descent shafts: aim from gate site to next entry site
    world.descent.forEach(function (d, i) {
      if (!d.active) { d.mesh.visible = false; d.rim.visible = false; return; }
      const from = d.fromSiteId === 'CORE' ? null : world.siteWorld(d.fromSiteId);
      let to;
      if (d.toSiteId === 'CORE') to = new THREE.Vector3(0, C.CORE_Y, 0);
      else to = world.siteWorld(d.toSiteId);
      if (!from) return;
      d.mesh.visible = true; d.rim.visible = true;
      world.beamBetween(d.mesh, from, to, 6);
      d.rim.position.copy(to);
      d.rim.lookAt(0, to.y, 0);
      d.rim.material.opacity = 0.45 + 0.25 * Math.sin(time * 2.4);
    });
    // rail track shimmer
    world.rails.forEach(function (rail, i) {
      rail.material.opacity = 0.22 + 0.1 * Math.sin(time * 1.8 + i * 2.0);
    });
  };

  world.siteWorld = function (siteId) {
    const s = world.sites[siteId];
    return s.anchor.getWorldPosition(new THREE.Vector3());
  };
  world.pylonWorld = function (sector, idx) {
    const p = world.pylons[sector * 3 + idx];
    return p.group.getWorldPosition(new THREE.Vector3());
  };
  // FIX-R1: beam anchor = the prism TIP (group + 11u). The prism is an
  // octahedron centred at local y=7 with half-height 4.4, so its tip is at
  // +11. Beams drawn from pylonWorld (group origin) run INSIDE the deck
  // torus band (deck top ≈ y+4.8 ring I, +4.2 ring II, +3.5 ring III) and
  // are invisible from every angle — that is why no gold beam appeared in
  // any staged shot. The tip sits clear of the deck on every ring, so
  // beams must anchor there. Gameplay (catch range / aim) still uses
  // pylonWorld; only the drawn beam moves.
  world.pylonBeamPos = function (sector, idx) {
    return world.pylonWorld(sector, idx).add(new THREE.Vector3(0, 11, 0));
  };
  world.shutterWorld = function (sector) {
    const sh = world.shutters.find(function (s) { return s.sector === sector; });
    return sh.cw.getWorldPosition(new THREE.Vector3());
  };

  return world;
};
