// ~48 colors, material ramps. Index 0..4 = darkest..lightest per ramp.
// Shadows lean blue/purple, highlights lean warm yellow.
export const RAMPS = {
  grass:    ["#2e6b4f", "#3f8f5f", "#57b06e", "#7cc97e", "#a8e08a"],
  foliage:  ["#1f4d3a", "#2c6e4a", "#3f9259", "#5db36b", "#8fd07e"],
  sakura:   ["#b45a7d", "#d97b9b", "#f0a3ba", "#fbc4d4", "#ffe3ec"],
  maple:    ["#7a2e35", "#a83a3a", "#cf5535", "#e88a3c", "#f7c65c"],
  bark:     ["#3a2a33", "#57403a", "#75543f", "#96714e", "#b8935f"],
  wood:     ["#4a3325", "#6b4a30", "#8a6238", "#ab8049", "#c9a25e"],
  plaster:  ["#b8a88f", "#d3c3a4", "#e8dcbf", "#f5ecd6", "#fff8e6"],
  roof:     ["#2e3a52", "#3f4f6e", "#55688c", "#7286ab", "#97aacc"],
  stone:    ["#4a4a5e", "#65657a", "#83839a", "#a3a3b8", "#c6c6d6"],
  sand:     ["#c9a86a", "#e0c184", "#f0d69c", "#f9e8ba", "#fff6d9"],
  water:    ["#14666e", "#1b8a94", "#26b3b8", "#4fd1c5", "#9bf0dd"],
  earth:    ["#4a2f2b", "#6b4433", "#8a5c3d", "#a87a4c", "#c69a5f"],
  lacquer:  ["#6e1f2b", "#9c2b33", "#c73e3a", "#e85d45", "#ff8a5c"],
  paper:    ["#d9c9a3", "#eadfc0", "#f7efda", "#fff6e3", "#fffdf2"],
  rice:     ["#4a7a4f", "#6ba85e", "#93cc72", "#bfe38a", "#e6f5ae"],
} as const;
export type RampName = keyof typeof RAMPS;
export const c = (r: RampName, i: number) => RAMPS[r][Math.max(0, Math.min(4, i))];
