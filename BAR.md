# BAR.md — HELIOLITH (best-space-exploration-game-20261204-1200)

## Juri & kriteria (berurutan, dari RULES)
Juri: z-ai/glm-5.3-flash pairwise atas contact sheet screenshot + outline
source (1.536 token input). Kriteria berurutan:
1. Game lengkap terlihat — kapal, planet/situs layak dicapai, angka resource,
   log penemuan.
2. Fun/depth — fuel + waktu membuat rute jadi keputusan, discovery mengubah
   langkah berikut, peta memberi imbalan pergi lebih jauh.
3. Feel/polish — thrust/drift terlihat, scan menjawab, discovery mendarat.
4. Look/originality — planet/bintang/permukaan terbaca sebagai tempat dalam
   satu frame, siluet kapal dikenali, interface cocok fiksi.
5. Struktur — source terpisah per file satu tugas, nama sesuai fungsinya.

## Garis bayar
Masuk 200 besar dev board (cut final heat) → 3 Swiss + playoff top 40 →
50 besar dibayar. Pool $175 (50 tempat: #1 $35 … #33–50 $1). Lapangan ditaksir
4.000–6.000 entry. Peluang masuk zona bayar: 1%.

## Scorecard premium (gate internal)
Kategori: Hero / Rings & world / Instruments & HUD / Light & mood /
Screenshot composition / Game depth / Originality. Tiap kategori ≥2,
rata-rata ≥2,3, NOL automatic failure:
- placeholder-dominated frame
- primitive+glow hero
- peran tak terbedakan (pylon vs shutter vs strut)
- fog/kegelapan pengganti geometri
- HUD stat-cards (angka kecil tak terbaca)
- tanpa diagnostics (draw calls / frame time / triangles tidak diukur)

## Budget
- <10 ms/frame, <140 draw calls (hard cap <300), <180.000 triangles
  (laptop 1440×900; target ukur di 1280×720).
- Screenshot 1280×720 JPEG, tiap file ≤256 KiB, konten padat (bukan langit
  kosong).
- Game ≤993 file / 48 MiB; dossier ≤1,5 MiB; teks source ≤160 KiB.

## 4 screenshot (deterministik `?shot=N&seed=…`)
1. Cover — The Solstice Gate (probe di bayangan arch, relay emas, 3 shaft).
2. Shadow-corridor scan — Sector II, scan ring teal aktif, counterweight.
3. Orbital vista — 3 cincin konsentris + katai putih + beam cascade + rail.
4. Core descent — dive ke Singing Core, fuel rendah, log 8/9.

## Gate build
Fase 1 greybox playable → Fase 2 forms→materials→lighting→effects →
Fase 3 evidence (scorecard + diagnostics) → Fase 4 playtest (menang + kalah
+ restart, tanpa console error, desktop + HP). Reviewer independen menilai
semua dimensi rubric ≥8/10, nol bug fungsional, bukti konkret. Submit final
≥2 jam sebelum deadline (7 Des 17:00 WIB).
