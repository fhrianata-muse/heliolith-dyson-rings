# LOOK.md — HELIOLITH

## Ide dalam satu detik
Probe cermin kecil menyelaraskan berkas cahaya bintang melintasi megastruktur
cincin Dyson raksasa mengelilingi katai putih. Arsitektur monumental + god-ray
diagonal + busur relay emas — bukan titik-titik di kehampaan hitam.

## Palet (mengikat — dari spesifikasi mekanik §2.1)
| Token | Hex | Peran |
|---|---|---|
| Void Ink | `#06080D` | Langit ruang angkasa, fog `#070A10` density 0.00085 |
| Obsidian Charcoal | `#141820` | Monolit cincin, lambung probe — roughness 0.78, metalness 0.15 |
| Matte Carbon Strut | `#1D222B` | Truss cantilever, rel aperture — roughness 0.88 |
| Oxidized Bronze | `#6B4C35` | Arch colonnade, drum shutter, counterweight — metalness 0.78 |
| Brushed Brass | `#B88B4A` | Trim probe, bevel astrolabe, collar pylon — metalness 0.88 |
| Warm Ivory Stone | `#D9CEBA` | Spire organ cincin dalam, monolit harmonik |
| Starlight | `#E8FBFF` | Fotosfer katai putih, key light, god-ray — emissive 3.2 |
| Turquoise Ion | `#38E5D8` | Ribbon exhaust probe, scan ring, rail-current — emissive 1.8 |
| Molten Gold | `#F2B441` | Beam relay, prism core, SATU-SATUNYA aksen HUD — emissive 2.6 |
| Prism Glass | `#BEE8F2` | Lensa pylon, resonator core — roughness 0.08, rim 0.85 |

## Cahaya
- SATU key light tajam dari pusat (directional, bayangan keras 2048×2048,
  frustum mengikuti probe, texel-snapped) — warna `#E8FBFF`, intensitas 3.6.
- Point halo di pusat `#CFF6FF` intensitas 2.4, jangkauan 420u, tanpa bayangan.
- Hemisphere fill dingin (sky `#1E2E44`, ground `#0E1118`, 0.42) supaya bayangan
  tetap terbaca sebagai slate gelap, bukan hitam pekat.
- God-ray cones aditif di belakang tiap slit-aperture terbuka, radial dari pusat.
- Fake-bloom (TIDAK ada EffectComposer di UMD r149): emissive tinggi + glow
  sprite aditif di bintang, beam, dan nozzle ion.

## Material
Tekstur prosedural canvas 512×512, dibuat sekali saat startup, tanpa fetch:
basalt retak (Voronoi + pitting + panel grid), brass/bronze (streak anisotropik
+ patina verdigris di tepi), ivory (striasi travertine + tick astrolabe).
TIDAK ada gradien ungu generik. TIDAK ada bintang titik acak merata (gugus +
variasi kecerahan). TIDAK ada kapal segitiga datar.

## Kamera
Chase 3/4 di belakang probe, FOV 46–54. Lambung probe terlihat di tepi bawah
frame (rasa "duduk di kapal"). Orbit trim drag ±35°, R untuk recenter.

## Probe — Helios-IV
Panjang 4.4u, wingspan 5.6u. Fuselage jarum matte-carbon, twin crescent
mirror-sail emas di depan, gyro-ring di belakang nozzle ion turquoise.
Satu ciri siluet: sail segitiga emas reflektif + antena scan panjang + trim
emas di lambung ivory. Trail ion turquoise 14u saat thrust, membengkok di
belokan. Saat relay: sail miring 15° ke depan, tepi depan menyala emas.

## HUD
Panel obsidian `#0B0E14` 78% opacity, hairline `#544D40` 35%, sudut chamfer
8px. Angka resource BESAR 38px tabular: FUEL + FLARE kiri-atas, astrolabe
sektor tengah-atas, Discovery Log kanan-atas (field journal monospace, stempel
DISCOVERED), minimap radial kiri-bawah, speed/action kanan-bawah. Marker situs
di dunia: diamond hollow + nama + jarak, hanya 2–3 target terdekat.

## Momen cover — "The Solstice Gate"
Probe kecil gold-trimmed + ribbon ion turquoise di bayangan dalam sebelum arch
cincin obsidian-bronze retak setinggi 64u; tiga shaft starlight diagonal
menembus slit-aperture berputar; busur relay emas membentang di jurang.
Itu screenshot 1.
