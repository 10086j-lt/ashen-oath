import type { RunState } from "./types";

/** mulberry32：状态保存在 RunState.rng 上，保证可复现 */
export function nextRandom(run: Pick<RunState, "rng">): number {
  let t = (run.rng = (run.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(run: Pick<RunState, "rng">, min: number, max: number): number {
  return Math.floor(nextRandom(run) * (max - min + 1)) + min;
}

export function shuffleInPlace<T>(run: Pick<RunState, "rng">, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(run) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** 不依赖运行状态的稳定哈希，用于根据种子派生初始 rng 状态 */
export function seedToRng(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
