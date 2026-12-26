"use client";
import dynamic from "next/dynamic";
import { useStore, ITEMS } from "@/game/store";

const Game = dynamic(() => import("@/components/Game"), { ssr: false });

const glass: React.CSSProperties = {
  background: "rgba(255,255,255,0.55)",
  backdropFilter: "blur(14px) saturate(1.4)",
  WebkitBackdropFilter: "blur(14px) saturate(1.4)",
  border: "1px solid rgba(255,255,255,0.7)",
  borderRadius: 20,
  boxShadow: "0 8px 32px rgba(20,70,90,0.25)",
  color: "#173a45",
};
const btn = (active: boolean): React.CSSProperties => ({
  border: "none", borderRadius: 14, padding: "8px 12px", fontWeight: 600, fontSize: 13,
  background: active ? "#e85d45" : "rgba(255,255,255,0.65)",
  color: active ? "#fff" : "#173a45",
  boxShadow: active ? "0 4px 14px rgba(232,93,69,0.45)" : "none",
});

export default function Page() {
  const s = useStore();
  return (
    <main style={{ position: "relative", height: "100dvh", width: "100vw" }}>
      <Game />
      <div style={{ ...glass, position: "absolute", top: 16, left: 16, padding: "12px 18px" }}>
        <div style={{ fontSize: 20, fontWeight: 800 }}>🏝️ Pulau Pixel</div>
        <div style={{ fontSize: 12, opacity: 0.75 }}>Seret untuk geser · roda mouse zoom · V varian · R putar</div>
      </div>
      <div style={{ ...glass, position: "absolute", top: 16, right: 16, padding: 10, display: "flex", gap: 6, flexWrap: "wrap", maxWidth: 340 }}>
        {(["pan", "place", "erase"] as const).map((t) => (
          <button key={t} style={btn(s.tool === t)} onClick={() => s.set({ tool: t })}>
            {t === "pan" ? "✋ Geser" : t === "place" ? "🌸 Tanam" : "🧹 Hapus"}
          </button>
        ))}
        <button style={btn(false)} onClick={() => s.set({ variant: (s.variant + 1) % 4 })}>Varian {s.variant + 1}</button>
        <button style={btn(false)} onClick={() => s.set({ facing: (s.facing + 1) % 2 })}>Putar</button>
        <button style={btn(false)} onClick={() => s.set({ zoom: Math.max(2, s.zoom - 1) })}>−</button>
        <span style={{ alignSelf: "center", fontWeight: 700, fontSize: 13 }}>{s.zoom}×</span>
        <button style={btn(false)} onClick={() => s.set({ zoom: Math.min(5, s.zoom + 1) })}>+</button>
        <button style={btn(false)} onClick={() => s.set({ timeOfDay: (s.timeOfDay + 1) % 4 })}>
          {["🌅 Fajar", "☀️ Siang", "🌇 Senja", "🌙 Malam"][s.timeOfDay]}
        </button>
        <button style={btn(false)} onClick={() => s.set({ season: (s.season + 1) % 4 })}>
          {["🌸 Semi", "🌿 Panas", "🍁 Gugur", "❄️ Dingin"][s.season]}
        </button>
      </div>
      <div style={{ ...glass, position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)", padding: 10, display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", maxWidth: "94vw" }}>
        {ITEMS.map((it) => (
          <button key={it.key} style={btn(s.selected === it.key && s.tool === "place")}
            onClick={() => s.set({ selected: it.key, tool: "place" })}>
            {it.label}
          </button>
        ))}
      </div>
    </main>
  );
}
