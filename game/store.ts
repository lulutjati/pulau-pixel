import { create } from "zustand";

export type Tool = "pan" | "place" | "erase";
export interface Placed { id: number; key: string; gx: number; gy: number; variant: number; facing: number }

interface State {
  tool: Tool;
  selected: string;
  variant: number;
  facing: number;
  zoom: number; // integer 2..5
  timeOfDay: number; // 0 dawn 1 day 2 dusk 3 night
  season: number; // 0 spring 1 summer 2 autumn 3 winter
  placed: Placed[];
  set: (p: Partial<State>) => void;
  addPlaced: (p: Placed) => void;
  removePlaced: (id: number) => void;
}
export const useStore = create<State>((set) => ({
  tool: "place",
  selected: "sakura",
  variant: 0,
  facing: 0,
  zoom: 3,
  timeOfDay: 1,
  season: 0,
  placed: [],
  set: (p) => set(p),
  addPlaced: (p) => set((s) => ({ placed: [...s.placed, p] })),
  removePlaced: (id) => set((s) => ({ placed: s.placed.filter((x) => x.id !== id) })),
}));

export const ITEMS = [
  { key: "torii", label: "Torii" },
  { key: "shrine", label: "Kuil" },
  { key: "house", label: "Rumah" },
  { key: "watermill", label: "Kincir Air" },
  { key: "sakura", label: "Sakura" },
  { key: "pine", label: "Pinus" },
  { key: "maple", label: "Maple" },
  { key: "lantern", label: "Lentera" },
  { key: "bridge", label: "Jembatan" },
  { key: "rock", label: "Batu" },
  { key: "flowers", label: "Bunga" },
];
