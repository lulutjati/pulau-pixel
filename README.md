# Pulau Pixel

Pulau pixel-art isometrik Jepang yang bisa dijelajahi dan dihias.
Next.js App Router + TypeScript strict, PixiJS v8 (WebGPU, fallback WebGL),
zustand, Tweakpane (dev-only). Semua sprite digenerate di kode saat boot.

## Jalan lokal
npm install
npm run dev   # http://localhost:3000/pulau-pixel/
npm run build # static export ke out/

## Kontrol
Seret: geser kamera · roda mouse / tombol: zoom integer 2x-5x ·
klik: tanam item terpilih · V: varian · R: putar (mirror) ·
alat Hapus: klik objek untuk menghapus.

## Struktur
- game/palette.ts — ramp warna material
- game/sprites.ts — generator sprite pixel-by-pixel + metadata registry
- game/store.ts — zustand store (UI <-> engine)
- components/Game.tsx — engine Pixi (client-only, ssr:false)
- app/page.tsx — UI glassy (React hanya UI)

## Deploy GitHub Pages
Live: https://lulutjati.github.io/pulau-pixel/
Push ke branch main memicu workflow .github/workflows/deploy.yml:
npm ci, npm run build (static export, basePath /pulau-pixel), lalu deploy out/ ke GitHub Pages.
Update berikutnya cukup push perubahan source ke main; tidak perlu commit folder out/.
