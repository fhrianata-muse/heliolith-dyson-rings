// config.js — HELIOLITH: every tuning number, palette token, ring, site and
// discovery in one place. Nothing else in the game hard-codes a balance
// number; change it here and the HUD, physics and shots follow.
var HL = HL || {};

HL.CFG = {
  // -- palette (spec §2.1, binding) -----------------------------------------
  PAL: {
    voidInk: 0x06080d, fog: 0x070a10, obsidian: 0x141820, carbon: 0x1d222b,
    bronze: 0x6b4c35, brass: 0xb88b4a, ivory: 0xd9ceba, starlight: 0xe8fbff,
    ion: 0x38e5d8, gold: 0xf2b441, prism: 0xbee8f2, coreHalo: 0xcff6ff,
    hudInk: 0x0b0e14, hudIvory: 0xefe8d8, hudStone: 0x9e9789,
  },
  PAL_CSS: {
    voidInk: '#06080D', obsidian: '#141820', bronze: '#6B4C35',
    brass: '#B88B4A', ivory: '#D9CEBA', starlight: '#E8FBFF',
    ion: '#38E5D8', gold: '#F2B441', prism: '#BEE8F2',
    hudIvory: '#EFE8D8', hudStone: '#9E9789',
  },

  // -- flight (spec §4.1) ----------------------------------------------------
  THRUST_ACCEL: 24.0, VERNIER_ACCEL: 14.0, DRAG: 0.45,
  CRUISE_CAP: 38.0, YAW_RATE: 2.4, ROLL_MAX: 0.49, // ±28 deg
  BOOST_SURGE: 18.0, BOOST_TIME: 0.40, BOOST_COST: 5.0, BOOST_CD: 2.5,
  RAIL_SPEED: 28.0, SHAFT_SPEED: 46.0, RAIL_RADIUS: 20.0,
  VERT_SPEED: 10.0, VERT_RANGE: 18.0,

  // -- resources (spec §4.2) -------------------------------------------------
  FUEL_MAX: 100.0, FUEL_START: 100.0,
  DRAIN_THRUST: 4.0, DRAIN_VERNIER: 2.2, DRAIN_BOOST: 5.0,
  GATE_FUEL: 15.0, SOLAR_CHARGE: 1.8, SOLAR_MAX_SPEED: 8.0,
  TIMER_START: 210.0, GATE_TIME: 30.0, CORONA_PENALTY: 10.0,
  ADRIFT_SPEED: 1.0, ADRIFT_TIME: 5.0, CORONA_RADIUS: 42.0,

  // -- scan (spec §4.3) ------------------------------------------------------
  SCAN_RANGE: 55.0, SCAN_TIME: 1.1, SCAN_CD: 4.0, SCAN_LATCH: 16.0,
  REVEAL_TIME: 6.0,

  // -- relay (spec §4.4) -----------------------------------------------------
  CATCH_RANGE: 20.0, AIM_CONE: 25.0, AIM_CONE_OD: 40.0, // 20u (was 14): playtesting showed the probe orbits a pylon at 15-16u on the rail and cannot close the last 1-2u — the rail's radial damper + tangential sustain fight a radial approach, so 14u made the relay nearly unachievable; 20u keeps the challenge in holding the aim, not in precision parking
  LOCK_TIME: 1.5, LOCK_TIME_OD: 0.6, BUMP_SPEED: 5.0, BOOST_LATCH: 12.0,

  // -- world (spec §3.1) -----------------------------------------------------
  STAR_RADIUS: 16.0, CORE_RING_R: 48.0, CORE_Y: -14.0, WIN_RADIUS: 12.0, // FIX-R2: STAR_RADIUS 22 -> 16 — smaller white core ball so the star separates from the ivory monoliths in shot 4 (the wide soft corona now carries the "star" read instead)
  RINGS: [
    { key: 'I', name: 'PENUMBRA', title: 'Penumbra Colonnade', radius: 340,
      width: 44, archH: 54, gateH: 64, tiltX: 5, tiltZ: 0, speed: 0.012,
      piers: 36, arches: 36, plates: 72 },
    { key: 'II', name: 'FOUNDRY', title: 'Astrolabe Foundry', radius: 220,
      width: 38, archH: 46, gateH: 52, tiltX: 0, tiltZ: -7, speed: -0.020,
      piers: 28, arches: 28, plates: 56 },
    { key: 'III', name: 'CHOIR', title: 'Prism Choir', radius: 120,
      width: 32, archH: 40, gateH: 46, tiltX: 9, tiltZ: 9, speed: 0.032,
      piers: 32, arches: 32, plates: 64 },
  ],
};

// Sites: theta in degrees in the ring's local frame, y in world units.
// Each sector: shutter site (opens the aperture), gate site (holds pylon 3),
// detour site (optional scan reward). Pylon thetas are listed per sector.
HL.SITES = [
  // Sector I
  { id: 'I-B', sector: 0, kind: 'shutter', name: 'SUNDIAL MONOLITH',
    theta: 28, y: 4, log: 1 },
  { id: 'I-A', sector: 0, kind: 'gate', name: 'SOLSTICE GATE',
    theta: 0, y: 0, log: 3 },
  { id: 'I-C', sector: 0, kind: 'detour', name: 'ORRERY VAULT',
    theta: -48, y: -10, log: 2, fuel: 35, slipstream: true },
  // Sector II
  { id: 'II-A', sector: 1, kind: 'shutter', name: 'COUNTERWEIGHT FOUNDRY',
    theta: 18, y: -4, log: 4 },
  { id: 'II-B', sector: 1, kind: 'gate', name: 'PENDULUM CHASM',
    theta: 68, y: 2, log: 6 },
  { id: 'II-C', sector: 1, kind: 'detour', name: 'CRUCIBLE CONDENSER',
    theta: -42, y: -12, log: 5, fuel: 30, time: 30 },
  // Sector III
  { id: 'III-A', sector: 2, kind: 'shutter', name: 'IVORY BELFRY',
    theta: 20, y: -6, log: 7 },
  { id: 'III-B', sector: 2, kind: 'gate', name: 'DIAPASON BRIDGE',
    theta: 88, y: -8, log: 9 },
  { id: 'III-C', sector: 2, kind: 'detour', name: 'WHISPERING APSE',
    theta: -35, y: -14, log: 8, fuel: 25, overdrive: true },
];

// Pylon thetas per sector: [emitter, mid-span, gate receptor].
HL.PYLONS = [
  [28, 12, 0],    // I-1 at shutter site, I-2 mid-span, I-3 on the gate
  [18, 44, 68],   // II-1, II-2, II-3 (gate receptor at Pendulum Chasm)
  [20, 54, 88],   // III-1, III-2, III-3 (core gate receptor)
];

// Spawn anchor: Sector I entry beacon, theta +55, y +6 (spec §3.2).
HL.SPAWN = { sector: 0, theta: 55, y: 6 };

// Field-journal entries. #01, #02, #04, #05, #08 follow the spec verbatim;
// #03, #06, #07, #09 are written in the same voice for the sites the spec
// names but does not script.
HL.LOGS = {
  1: { sector: 'PENUMBRA COLONNADE', title: 'The Sundial Threshold',
    body: 'The outer brass gnomon still tracks Aurelia-0 with sub-arcsecond patience, though centuries of micrometeorite shear have fractured its obsidian plinth. Tripping the counterweight floodlights the chasm below in razor-sharp cyan glare.',
    effect: 'Aperture I aligned — Sector I Emitter Pylon active; Penumbra Slipstream vector marked.' },
  2: { sector: 'PENUMBRA COLONNADE', title: 'Vault of the First Orrery',
    body: 'Behind the dead shadow-rib lies a collapsed bronze ceiling-map charting when all three rings sang in unison without pilot intervention. Its auxiliary hydrazine-capacitor cell remains sealed at full pressure beneath the dust.',
    effect: '+35 FUEL recovered — Penumbra Outer Slipstream unlocked (bypasses Sector II entry shear).' },
  3: { sector: 'PENUMBRA COLONNADE', title: 'The Solstice Gate',
    body: 'Twin fractured towers span a chasm the builders never bothered to bridge — the gate was meant to be opened by light, not by walking. The keystone receptor still hums at the exact pitch of the white dwarf.',
    effect: 'Gate Receptor I-3 armed — chain the relay to split the brass iris and open Descent Shaft I.' },
  4: { sector: 'ASTROLABE FOUNDRY', title: 'Gears of the Counter-Spin',
    body: 'Unlike the serene outer colonnade, Sector II turns opposite the star\u2019s magnetic tide, grinding massive carbon counterweights across three rotating slit-drums. You must read the shadow cadence before committing a relay beam across the span.',
    effect: 'Foundry Shutter cadence calibrated — Shutter II phase preview visible on Astrolabe radar.' },
  5: { sector: 'ASTROLABE FOUNDRY', title: 'The Crucible Condenser',
    body: 'An auxiliary parabolic dish clings to the foundry\u2019s outer skirt, half-melted from an ancient coronal surge yet humming with trapped magnetic coolant. Purging its valves vents cold helium vapor straight across our heat-shield coils.',
    effect: '+30 FUEL recovered · +30s FLARE BUFFER added to Mission Timer.' },
  6: { sector: 'ASTROLABE FOUNDRY', title: 'The Pendulum Chasm',
    body: 'A severed carbon gantry bridges a seventy-five-unit drop with nothing below but the white dwarf itself. The gate receptor hangs at the far end, patient as a held breath, waiting for a mirror-sail to carry the light across.',
    effect: 'Chasm span charted — relay across the drop to ignite Descent Shaft II toward the Prism Choir.' },
  7: { sector: 'PRISM CHOIR', title: 'The Ivory Belfry',
    body: 'Five fluted organ pipes of warm ivory stone frame a crystalline shutter-prism that has not sung in four centuries. The ring turns briskly here; light-shafts sweep the belfry like a lighthouse beam and are gone just as fast.',
    effect: 'Aperture III aligned — Sector III Emitter Pylon active; time the rail-current to the sweep.' },
  8: { sector: 'PRISM CHOIR', title: 'First Pilot\u2019s Testament',
    body: 'Inside the quiet ivory apse rests Helios-III, its mirror-sail fused permanently to the choir\u2019s harmonic pitch by the last great flare. Recovering its crystalline tuning fork attunes our own gold wings to instantaneous prism resonance.',
    effect: '+25 FUEL recovered · RESONANT OVERDRIVE active (Relay lock time halved: 1.5s → 0.6s).' },
  9: { sector: 'PRISM CHOIR', title: 'The Diapason Bridge',
    body: 'Twin faceted prism-glass spires hum above an open vertical chute pointing directly toward the core. Six core mirrors wait below in the dark, each one tuned to a different note of the same chord.',
    effect: 'Core Gate Receptor III-3 armed — complete the chain to align all six core mirrors.' },
};

// Deterministic shot staging (spec §7).
HL.SHOTS = {
  1: { seed: 1042, phases: [0.00, 1.15, -0.72],
    // FIX-R1: camera moved OUTSIDE ring I (x>340) looking inward — the gate
    // towers' starlit faces now face the camera (they were dark from the
    // star side), the star + rings II/III fill the old black void, and the
    // relay beam + 3 gate shafts cross the frame in front of the towers.
    // FIX-R1b: look tilted up (30u) so the bronze lintel spanning the twin
    // towers (y=62) stays inside the top of the frame — the towers read as
    // ONE gate, not two piers.
    probe: { x: 350, y: 2, z: 26, yaw: -142, pitch: 4, roll: -14 },
    camera: { pos: [396, 10, 64], look: [318, 30, 6], fov: 52 },
    hud: { fuel: 78, flare: 167, sector: 0, pylons: 2, logs: 2, logId: 1,
      speed: 26, status: 'THRUST', scanCd: 0 },
    beams: [[0, 1, 2]], scanR: 0 },
  2: { seed: 2084, phases: [0.42, -0.35, 0.88],
    // FIX-R1: camera pulled back ~2x (probe ~60u away) so the gear ring +
    // counterweight read as foundry machinery, not a brass pipe filling the
    // frame; scan frozen earlier (scanR 16: wavefront opacity ~0.27, ring
    // ~0.57) so the teal scan sphere is visible; log COMPACT (the expanded
    // ledger covered a third of the frame in unreadable small text).
    probe: { x: 182, y: -6, z: 164, yaw: 38, pitch: 0, roll: 18 },
    camera: { pos: [214, 18, 210], look: [168, -2, 138], fov: 50 },
    hud: { fuel: 52, flare: 118, sector: 1, pylons: 1, logs: 4, logId: 4,
      speed: 19, status: 'DRIFT', scanCd: 0.35, logExpanded: false },
    beams: [], scanR: 16 },
  3: { seed: 3190, phases: [0.95, -1.10, 1.45],
    // FIX-R1: the old vista put the ring I/II relay chains BEHIND the camera
    // (zero gold beams in a "beam cascade" frame). Probe + camera moved to
    // the ring II chain (pylons II-1/2/3 at ~(34,-4,217)/(-65,-4,210)/
    // (-145,-4,166)): the gold chain crosses the frame, the probe rides the
    // rail beside pylon II-2, and the star + ring III arc fill the background
    // instead of black void.
    // FIX-R1g: v6 sat the camera 30u outside ring I's 44u-thick deck tube, so
    // the deck filled the frame as a wall and hid the star. Camera raised
    // to y=150 (17 deg above the ring plane) and pulled back to R=480: the
    // rings now read as OPEN ELLIPSES filling the frame, the star sits
    // 12 deg off-axis upper-centre, both I-beams cross the lower centre,
    // the deck is a flat annulus at the bottom, void minimal. Probe stays
    // on the rail at 171u (~25px + 26u ribbon) — the beams and rings are
    // the subject here; the probe is small but readable with its ribbon.
    probe: { x: 298, y: 4, z: -251, yaw: 146, pitch: -12, roll: 10 },
    camera: { pos: [368, 150, -309], look: [230, 10, -210], fov: 55 },
    hud: { fuel: 61, flare: 96, sector: 1, pylons: 3, logs: 5, logId: 5,
      speed: 46, status: 'RAIL GLIDE', scanCd: 0 },
    beams: [[0, 0, 1], [0, 1, 2], [1, 0, 1], [1, 1, 2]], scanR: 0 },
  4: { seed: 4401, phases: [1.62, -2.05, 0.18],
    // FIX-R1: probe + camera moved to the ring III chain's star side so the
    // III-1→III-2→III-3 gold beams and the III-3→core beam are in frame
    // (the old camera sat inside the chain's arc and all three beams fell
    // outside it); probe ~53u from the camera so it reads ~2x larger.
    // Camera azimuth 51.5 deg puts the star ray between ring III piers
    // (11.25 deg spacing) instead of behind one.
    // FIX-R1f: v5 (camera inside ring II, R=180) put the camera 60u from
    // ring III's piers/monoliths — giant white slabs filled the frame and
    // hid the probe. REVERTED to the v3 framing (azimuth 57.9 deg, R=250),
    // the best shot 4 so far: the ring II 57-deg pier sits at the right
    // edge, the probe is ~56u out and big, the star + gold focal arc +
    // III chain are centred. The star is now brilliant (toneMapped false),
    // so the ring III 53-deg pier crossing its left edge reads as depth,
    // not a grey wedge.
    // FIX-R2b: v2 (camera 80,60,145) fixed the star + focal ellipse, but
    // the camera sat only ~45u from ring III's near-arc arches, so giant
    // gold arch planks filled the middle of the frame and hid the probe.
    // v3 pulls the camera back and up (R=255, y=110): the near arches
    // shrink to a lower-frame band, the sightline still clears the pier
    // tops, the focal ellipse stays open (~23 deg elevation), and the
    // probe is staged on the lower view ray (85,45,175), ~89u out (~20px)
    // so it reads lower-centre under the star instead of behind a pier.
    probe: { x: 85, y: 45, z: 175, yaw: -125, pitch: -24, roll: 8 },
    camera: { pos: [110, 110, 230], look: [20, -12, 40], fov: 58 },
    hud: { fuel: 18, flare: 38, sector: 2, pylons: 3, logs: 8, logId: 8,
      speed: 34, status: 'CORE DESCENT', scanCd: 0 },
    beams: [[2, 0, 1], [2, 1, 2]], scanR: 0 },
};

// Fresh game state. The loop mutates this; shots overwrite slices of it.
HL.newState = function () {
  return {
    phase: 'title', // title | play | paused | won | lost
    fuel: HL.CFG.FUEL_START, timer: HL.CFG.TIMER_START,
    elapsed: 0, adrift: 0, coronaCd: 0,
    sector: 0, // current sector index (furthest gate opened)
    gates: [false, false, false],
    shutters: [false, false, false],
    pylons: [[false, false, false], [false, false, false], [false, false, false]],
    pylonReveal: [0, 0, 0], // per-sector reveal timer (scan highlight)
    logs: [], // unlocked log ids in order
    slipstream: false, overdrive: false,
    scanCd: 0, scanAge: -1, boostCd: 0, boostAge: -1,
    lock: { active: false, sector: 0, from: 0, to: 0, t: 0 },
    objective: 'I-B', // site id the player is routed to next
    message: '', messageT: 0,
    toast: null, toastT: 0,
    won: false, lost: '', restarts: 0,
  };
};
