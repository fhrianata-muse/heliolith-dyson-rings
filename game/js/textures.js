// textures.js — procedural canvas textures, synthesized once at startup.
// Zero external fetches. All 512x512, seeded so every load looks identical.
HL.buildTextures = function () {
  const rng = HL.mulberry32(20261204);
  const out = {};

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  // Weathered basalt: dark slate base, Voronoi-ish fracture lines, micro
  // pitting, recessed panel-grid grooves (spec §2.3).
  (function basalt() {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#181c24'; g.fillRect(0, 0, 512, 512);
    // large tonal blotches
    for (let i = 0; i < 90; i++) {
      const x = rng() * 512, y = rng() * 512, r = 18 + rng() * 70;
      const v = 18 + Math.floor(rng() * 22);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(' + v + ',' + (v + 3) + ',' + (v + 9) + ',0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // fracture lines: random walks
    g.strokeStyle = 'rgba(6,8,12,0.85)'; g.lineWidth = 1.4;
    for (let i = 0; i < 46; i++) {
      let x = rng() * 512, y = rng() * 512, a = rng() * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 9; s++) {
        a += (rng() - 0.5) * 1.1;
        x += Math.cos(a) * (14 + rng() * 26);
        y += Math.sin(a) * (14 + rng() * 26);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // micro-pitting
    for (let i = 0; i < 2600; i++) {
      const v = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
      g.fillStyle = v;
      g.fillRect(rng() * 512, rng() * 512, 1 + rng() * 2, 1 + rng() * 2);
    }
    // panel grid grooves
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 128 + 2, 0); g.lineTo(i * 128 + 2, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * 128 + 2); g.lineTo(512, i * 128 + 2); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    out.basalt = tex;
  })();

  // Brushed brass / oxidized bronze: directional streaks + verdigris patina
  // pooled along edges and rivet seams (spec §2.3).
  (function brass() {
    const [c, g] = canvas(512, 512);
    const base = g.createLinearGradient(0, 0, 512, 0);
    base.addColorStop(0, '#7a5a34'); base.addColorStop(0.5, '#a67c3d');
    base.addColorStop(1, '#6b4c2e');
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    // anisotropic horizontal streaks
    for (let i = 0; i < 900; i++) {
      const y = rng() * 512, x = rng() * 512, len = 20 + rng() * 120;
      g.strokeStyle = rng() > 0.5 ? 'rgba(255,220,150,0.07)' : 'rgba(40,24,8,0.10)';
      g.lineWidth = 0.8 + rng() * 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rng() - 0.5) * 3); g.stroke();
    }
    // verdigris pooling
    for (let i = 0; i < 60; i++) {
      const x = rng() * 512, y = rng() * 512, r = 4 + rng() * 22;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(74,122,96,0.30)');
      grad.addColorStop(1, 'rgba(74,122,96,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // rivet seams
    g.fillStyle = 'rgba(30,18,6,0.55)';
    for (let y = 32; y < 512; y += 128) {
      for (let x = 16; x < 512; x += 32) {
        g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,225,160,0.25)';
        g.beginPath(); g.arc(x - 1, y - 1, 1.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(30,18,6,0.55)';
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    out.brass = tex;
  })();

  // Carved ivory stone: travertine striations + engraved astrolabe ticks.
  (function ivory() {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#d9ceba'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 130; i++) {
      const y = rng() * 512;
      g.strokeStyle = rng() > 0.5 ? 'rgba(120,100,70,0.10)' : 'rgba(255,250,235,0.12)';
      g.lineWidth = 0.7 + rng() * 2.2;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(170, y + (rng() - 0.5) * 14, 340, y + (rng() - 0.5) * 14, 512, y);
      g.stroke();
    }
    // engraved degree ticks along a band
    g.strokeStyle = 'rgba(90,72,48,0.55)'; g.lineWidth = 1.5;
    for (let x = 0; x < 512; x += 16) {
      const len = (x % 64 === 0) ? 26 : 12;
      g.beginPath(); g.moveTo(x, 300); g.lineTo(x, 300 + len); g.stroke();
    }
    g.strokeStyle = 'rgba(90,72,48,0.35)';
    g.beginPath(); g.moveTo(0, 300); g.lineTo(512, 300); g.stroke();
    g.beginPath(); g.moveTo(0, 328); g.lineTo(512, 328); g.stroke();
    // speckle
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(90,70,45,0.07)';
      g.fillRect(rng() * 512, rng() * 512, 1.5, 1.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    out.ivory = tex;
  })();

  // Soft radial glow sprite (fake-bloom halos, thruster glow, scan rings).
  (function glow() {
    const [c, g] = canvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    out.glow = new THREE.CanvasTexture(c);
  })();

  // God-ray shaft gradient: bright at the slit, fading along the cone.
  (function shaft() {
    const [c, g] = canvas(64, 256);
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 256);
    out.shaft = new THREE.CanvasTexture(c);
  })();

  return out;
};
