"use client";
import { useEffect, useRef } from "react";
import * as PIXI from "pixi.js";
import { generateSprite, Pix, SPRITE_META, rng } from "@/game/sprites";
import { c } from "@/game/palette";
import { useStore, Placed } from "@/game/store";

const TW = 32, TH = 16, GRID = 30;
const iso = (gx: number, gy: number, h = 0) => ({ x: (gx - gy) * TW / 2, y: (gx + gy) * TH / 2 - h * 8 });

function heightAt(gx: number, gy: number) {
  const dx = gx - GRID / 2, dy = gy - GRID / 2;
  const d = Math.sqrt(dx * dx + dy * dy) / (GRID / 2);
  if (d > 0.92) return -1; // ocean
  let h = Math.max(0, Math.floor((1 - d) * 4.2 + Math.sin(gx * 0.7) * 0.4));
  // koi pond basin
  const pd = Math.hypot(gx - 10, gy - 19);
  if (pd < 2.6) return -2;
  // rice paddy terraces on the south-east slope
  if (gx > 17 && gy > 16 && d < 0.8) h = Math.min(h, 1 + ((gx + gy) % 3 === 0 ? 0 : 0));
  return h;
}
const isPaddy = (gx: number, gy: number) => gx > 17 && gy > 16 && heightAt(gx, gy) >= 0;

function tilePix(gx: number, gy: number, frame: number): Pix {
  const h = heightAt(gx, gy);
  const p = new Pix(TW + 2, TH + 40);
  const cx = TW / 2 + 1, topY = 20;
  const rand = rng(gx * 131 + gy * 17);
  if (h === -1 || h === -2) {
    // water with dithered depth + animated sparkle frames (whole pixels)
    const deep = h === -1 && Math.hypot(gx - 15, gy - 15) > 12;
    p.diamond(cx, topY, TW / 2, c("water", deep ? 1 : 2), c("water", 3), c("water", deep ? 0 : 1));
    for (let i = 0; i < 7; i++) {
      const x = 4 + rand() * 26, y = topY - 5 + rand() * 10;
      if ((i + frame) % 3 === 0) { p.set(x, y, c("water", 4)); p.set(x + 1, y, c("water", 4)); }
    }
    if (h === -2) { // koi: orange/white whole-pixel fish, frame offsets
      const kx = 8 + ((frame * 2 + gx) % 14), ky = topY + ((gy + frame) % 3) - 1;
      p.rect(kx, ky, 4, 2, "#e8763a"); p.set(kx + 4, ky, "#fff3e0"); p.set(kx - 1, ky, "#e8763a");
      p.rect(20 - (frame % 6), topY + 3, 3, 2, "#f5f0e6");
      p.set(6, topY - 3, c("foliage", 3)); p.set(7, topY - 3, c("foliage", 4)); // lily pad
    }
    return p;
  }
  const beach = h === 0;
  const topRamp = beach ? "sand" : isPaddy(gx, gy) ? "rice" : "grass";
  // terraced cliff: earth sides, height in 8px steps
  if (h > 0) p.isoBox(cx, topY, TW / 2, h * 8, "earth", topRamp as never);
  else p.diamond(cx, topY, TW / 2, c(topRamp as never, 3), c(topRamp as never, 4), c(topRamp as never, 2));
  if (isPaddy(gx, gy)) { // flooded paddy sheen + rice rows
    for (let i = 0; i < 10; i++) p.set(5 + rand() * 24, topY - 5 + rand() * 10, c("water", 3));
    for (let x = 4; x < 30; x += 4) p.set(x, topY + Math.abs(x - 16) / 2 - 4, c("rice", 4));
  } else if (!beach) {
    for (let i = 0; i < 9; i++) { const x = 4 + rand() * 26, y = topY - 5 + rand() * 10; p.set(x, y, c("grass", rand() > 0.5 ? 4 : 1)); }
    if (rand() > 0.82) p.set(10 + rand() * 14, topY - 2, c("sakura", 3)); // stray petal
  } else {
    for (let i = 0; i < 6; i++) p.set(5 + rand() * 24, topY - 4 + rand() * 8, c("sand", 2));
  }
  return p;
}

const GRADE_FRAG = `
varying vec2 vTextureCoord;
uniform sampler2D uTexture;
uniform vec3 uTint;
uniform float uSteps;
float bayer(vec2 p){ int x=int(mod(p.x,4.0)); int y=int(mod(p.y,4.0));
  int m[16]; m[0]=0;m[1]=8;m[2]=2;m[3]=10;m[4]=12;m[5]=4;m[6]=14;m[7]=6;
  m[8]=3;m[9]=11;m[10]=1;m[11]=9;m[12]=15;m[13]=7;m[14]=13;m[15]=5;
  return float(m[y*4+x])/16.0-0.5; }
void main(){
  vec4 col = texture2D(uTexture, vTextureCoord);
  col.rgb *= uTint;
  float d = bayer(gl_FragCoord.xy) / uSteps;
  col.rgb = floor((col.rgb + d) * uSteps) / uSteps; // palette-ish steps + Bayer
  gl_FragColor = col;
}`;
const TINTS = [
  [1.05, 0.85, 0.75], [1, 1, 1], [1.1, 0.72, 0.62], [0.55, 0.62, 0.95], // dawn day dusk night
];

export default function Game() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let destroyed = false;
    let app: PIXI.Application | null = null;
    const cleanups: (() => void)[] = [];

    (async () => {
      PIXI.TextureSource.defaultOptions.scaleMode = "nearest";
      const initOpts = {
        antialias: false,
        roundPixels: true,
        background: 0x63c7cf,
        resizeTo: hostRef.current ?? undefined,
      };
      try {
        app = new PIXI.Application();
        await app.init({ ...initOpts, preference: "webgpu" as never });
      } catch {
        app = new PIXI.Application();
        await app.init({ ...initOpts, preference: "webgl" as never });
      }
      if (destroyed) { app.destroy(true); return; }
      hostRef.current?.appendChild(app.canvas);
      app.canvas.style.imageRendering = "pixelated";
      app.canvas.style.touchAction = "none";

      const texCache = new Map<string, PIXI.Texture>();
      const tex = (key: string, variant = 0, facing = 0, frame = 0) => {
        const id = `${key}|${variant}|${facing}|${frame}`;
        if (!texCache.has(id)) texCache.set(id, PIXI.Texture.from(generateSprite(key, variant, facing, frame).toCanvas()));
        return texCache.get(id)!;
      };

      const world = new PIXI.Container();
      const tileLayer = new PIXI.Container();
      const objLayer = new PIXI.Container();
      objLayer.sortableChildren = true;
      const cloudLayer = new PIXI.Container();
      world.addChild(tileLayer, objLayer, cloudLayer);

      // terrain
      const waterTiles: { s: PIXI.Sprite; gx: number; gy: number }[] = [];
      for (let gy = 0; gy < GRID; gy++) for (let gx = 0; gx < GRID; gx++) {
        const h = heightAt(gx, gy);
        const s = new PIXI.Sprite(PIXI.Texture.from(tilePix(gx, gy, 0).toCanvas()));
        const pos = iso(gx, gy, Math.max(0, h));
        s.anchor.set(0.5, 20 / 56);
        s.position.set(Math.round(pos.x), Math.round(pos.y));
        s.zIndex = gx + gy;
        tileLayer.addChild(s);
        if (h < 0) waterTiles.push({ s, gx, gy });
      }
      tileLayer.sortableChildren = true;

      // cloud shadows: dithered dark blobs drifting whole pixels
      const cloudPix = new Pix(90, 44);
      const crand = rng(42);
      for (let i = 0; i < 7; i++) cloudPix.clump(15 + crand() * 60, 14 + crand() * 16, 10 + crand() * 8, "stone", crand);
      const cloudTex = PIXI.Texture.from(cloudPix.toCanvas());
      const clouds: PIXI.Sprite[] = [];
      for (let i = 0; i < 5; i++) {
        const s = new PIXI.Sprite(cloudTex);
        s.tint = 0x1d4a55; s.alpha = 0.22;
        s.position.set(-300 + i * 220, -80 + i * 90);
        clouds.push(s); cloudLayer.addChild(s);
      }

      // low-res render texture: 1 texel = 1 art pixel, integer upscale blit
      let rt = PIXI.RenderTexture.create({ width: 640, height: 400, scaleMode: "nearest" });
      const screen = new PIXI.Sprite(rt);
      screen.texture.source.scaleMode = "nearest";
      app.stage.addChild(screen);

      // grade filter (WebGL); WebGPU falls back to tint on the blit sprite
      let grade: PIXI.Filter | null = null;
      try {
        grade = PIXI.Filter.from({ gl: { vertex: PIXI.defaultFilterVert, fragment: GRADE_FRAG },
          resources: { uTint: { value: new Float32Array([1, 1, 1]), type: "vec3<f32>" },
                       uSteps: { value: 14, type: "f32" } } } as never);
        screen.filters = [grade];
      } catch { grade = null; }

      // camera (float) -> whole-pixel world offset + sub-pixel remainder on blit
      let camX = 0, camY = -190;
      const layout = () => {
        if (!app) return;
        const zoom = useStore.getState().zoom;
        const w = Math.ceil(app.screen.width / zoom), h = Math.ceil(app.screen.height / zoom);
        if (rt.width !== w || rt.height !== h) {
          rt.destroy(true);
          rt = PIXI.RenderTexture.create({ width: w, height: h, scaleMode: "nearest" });
          screen.texture = rt;
        }
        screen.scale.set(zoom);
        const rx = camX - Math.floor(camX), ry = camY - Math.floor(camY);
        screen.position.set(-Math.round(rx * zoom), -Math.round(ry * zoom));
        world.position.set(Math.floor(camX) + w / 2, Math.floor(camY) + h / 3);
      };

      // placed objects, synced from store (engine never writes React state per frame)
      const objSprites = new Map<number, PIXI.Sprite>();
      const syncPlaced = (placed: Placed[]) => {
        const seen = new Set<number>();
        for (const p of placed) {
          seen.add(p.id);
          let s = objSprites.get(p.id);
          if (!s) { s = new PIXI.Sprite(); objSprites.set(p.id, s); objLayer.addChild(s); }
          const meta = SPRITE_META[p.key];
          s.anchor.set(meta.anchorX, meta.anchorY);
          const pos = iso(p.gx, p.gy, Math.max(0, heightAt(p.gx, p.gy)));
          s.position.set(Math.round(pos.x), Math.round(pos.y) + 6);
          s.zIndex = (p.gx + p.gy) * 10 + 5;
          s.texture = tex(p.key, p.variant, p.facing, 0);
          (s as unknown as { _p: Placed })._p = p;
        }
        for (const [id, s] of objSprites) if (!seen.has(id)) { s.destroy(); objSprites.delete(id); }
      };
      syncPlaced(useStore.getState().placed);
      const unsub = useStore.subscribe((s) => syncPlaced(s.placed));
      cleanups.push(unsub);

      // starter decoration so the island reads immediately
      if (useStore.getState().placed.length === 0) {
        const starter: [string, number, number][] = [
          ["shrine", 14, 12], ["torii", 12, 15], ["sakura", 11, 12], ["sakura", 17, 11],
          ["pine", 13, 9], ["house", 18, 14], ["watermill", 9, 17], ["bridge", 11, 18],
          ["lantern", 13, 14], ["lantern", 15, 15], ["maple", 19, 12], ["rock", 8, 14],
          ["flowers", 16, 16], ["pine", 10, 10], ["sakura", 15, 18],
        ];
        starter.forEach(([key, gx, gy], i) =>
          useStore.getState().addPlaced({ id: i + 1, key, gx, gy, variant: i % 3, facing: 0 }));
      }

      // ghost preview
      const ghost = new PIXI.Sprite();
      ghost.alpha = 0.65; ghost.visible = false; ghost.zIndex = 9999;
      objLayer.addChild(ghost);

      const toGrid = (sx: number, sy: number) => {
        const zoom = useStore.getState().zoom;
        const w = rt.width, h = rt.height;
        const wx = sx / zoom - (Math.floor(camX) + w / 2);
        const wy = sy / zoom - (Math.floor(camY) + h / 3);
        const gx = Math.round((wx / (TW / 2) + wy / (TH / 2)) / 2);
        const gy = Math.round((wy / (TH / 2) - wx / (TW / 2)) / 2);
        return { gx, gy };
      };

      let dragging = false, lastX = 0, lastY = 0, moved = 0;
      const el = app.canvas;
      const onDown = (e: PointerEvent) => { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; };
      const onMove = (e: PointerEvent) => {
        const st = useStore.getState();
        if (dragging && (st.tool === "pan" || e.buttons === 2 || moved > 6)) {
          camX += (e.clientX - lastX) / st.zoom; camY += (e.clientY - lastY) / st.zoom;
          moved += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
        } else if (dragging) moved += Math.abs(e.clientX - lastX);
        lastX = e.clientX; lastY = e.clientY;
        if (st.tool === "place") {
          const { gx, gy } = toGrid(e.clientX, e.clientY);
          const ok = gx >= 0 && gy >= 0 && gx < GRID && gy < GRID && heightAt(gx, gy) >= 0;
          ghost.visible = ok;
          if (ok) {
            ghost.texture = tex(st.selected, st.variant, st.facing, 0);
            const meta = SPRITE_META[st.selected];
            ghost.anchor.set(meta.anchorX, meta.anchorY);
            const pos = iso(gx, gy, Math.max(0, heightAt(gx, gy)));
            ghost.position.set(Math.round(pos.x), Math.round(pos.y) + 6);
          }
        } else ghost.visible = false;
      };
      const onUp = (e: PointerEvent) => {
        const wasDrag = moved > 6;
        dragging = false;
        if (wasDrag) return;
        const st = useStore.getState();
        const { gx, gy } = toGrid(e.clientX, e.clientY);
        if (st.tool === "place" && gx >= 0 && gy >= 0 && gx < GRID && gy < GRID && heightAt(gx, gy) >= 0) {
          st.addPlaced({ id: Date.now(), key: st.selected, gx, gy, variant: st.variant, facing: st.facing });
        } else if (st.tool === "erase") {
          const hit = [...st.placed].reverse().find((p) => Math.abs(p.gx - gx) <= 1 && Math.abs(p.gy - gy) <= 1);
          if (hit) st.removePlaced(hit.id);
        }
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const st = useStore.getState();
        const z = Math.max(2, Math.min(5, st.zoom + (e.deltaY < 0 ? 1 : -1)));
        if (z !== st.zoom) st.set({ zoom: z });
      };
      const onKey = (e: KeyboardEvent) => {
        const st = useStore.getState();
        if (e.key === "v" || e.key === "V") st.set({ variant: (st.variant + 1) % 4 });
        if (e.key === "r" || e.key === "R") st.set({ facing: (st.facing + 1) % 2 });
      };
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("wheel", onWheel, { passive: false });
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      window.addEventListener("keydown", onKey);
      cleanups.push(() => {
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKey);
      });

      // dev-only Tweakpane
      if (process.env.NODE_ENV === "development") {
        import("tweakpane").then(({ Pane }) => {
          if (destroyed) return;
          const pane = new Pane({ title: "Pulau Pixel (dev)" }) as unknown as { addBinding: (o: object, k: string, opts: object) => { on: (e: string, cb: (ev: { value: number }) => void) => void }; dispose: () => void };
          const params = { zoom: 3, timeOfDay: 1, season: 0 };
          pane.addBinding(params, "zoom", { min: 2, max: 5, step: 1 }).on("change", (ev) => useStore.getState().set({ zoom: ev.value }));
          pane.addBinding(params, "timeOfDay", { min: 0, max: 3, step: 1 }).on("change", (ev) => useStore.getState().set({ timeOfDay: ev.value }));
          pane.addBinding(params, "season", { min: 0, max: 3, step: 1 }).on("change", (ev) => useStore.getState().set({ season: ev.value }));
          cleanups.push(() => pane.dispose());
        }).catch(() => {});
      }

      let frame = 0, acc = 0;
      const tick = (ticker: PIXI.Ticker) => {
        if (!app || destroyed) return;
        acc += ticker.deltaMS;
        if (acc > 280) { // frame-based animation, whole-pixel offsets only
          acc = 0; frame++;
          for (const t of waterTiles) t.s.texture = PIXI.Texture.from(tilePix(t.gx, t.gy, frame % 3).toCanvas());
          for (const s of objSprites.values()) {
            const p = (s as unknown as { _p: Placed })._p;
            if (p && SPRITE_META[p.key].frames > 1) s.texture = tex(p.key, p.variant, p.facing, frame % 4);
          }
          for (const cl of clouds) {
            cl.x += 1; if (cl.x > 520) cl.x = -420;
          }
        }
        const st = useStore.getState();
        const tint = TINTS[st.timeOfDay];
        const seasonTint = [[1, 0.98, 1.02], [1.02, 1.02, 0.96], [1.06, 0.92, 0.85], [0.92, 0.97, 1.08]][st.season];
        if (grade) {
          const res = (grade as unknown as { resources: Record<string, { value: Float32Array }> }).resources;
          if (res.uTint) res.uTint.value.set([tint[0] * seasonTint[0], tint[1] * seasonTint[1], tint[2] * seasonTint[2]]);
        } else {
          screen.tint = PIXI.Color.shared.setValue([tint[0] * seasonTint[0], tint[1] * seasonTint[1], tint[2] * seasonTint[2]]).toNumber();
        }
        layout();
        app.renderer.render({ container: world, target: rt });
      };
      app.ticker.add(tick);
      cleanups.push(() => app?.ticker.remove(tick));
    })().catch((err) => { console.error(err); if (hostRef.current) hostRef.current.innerHTML = `<pre style="color:red;background:white;padding:20px">${String(err && err.stack || err)}</pre>`; });

    return () => {
      destroyed = true;
      cleanups.forEach((fn) => { try { fn(); } catch { /* noop */ } });
      if (app) { app.destroy(true, { children: true, texture: true }); app = null; }
    };
  }, []);

  return <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />;
}
