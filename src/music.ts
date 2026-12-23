/**
 * 灰烬誓约 · 程序化配乐（Web Audio API，无外部音频素材）
 *
 * 全部音符、和声、低音、鼓点都在运行时用振荡器与噪声合成：原创五线动机 + 场景化编曲。
 * 浏览器自动播放策略：AudioContext 只在首次 pointerdown / keydown / touchend 后创建并 resume；
 * 在此之前只记住"想要的场景"，不发声。没有 AudioContext 的环境（测试/SSR/旧浏览器）静默降级。
 *
 * 场景：title（标题）· map（地图/奖励/商店/休息）· battle（普通战斗）· elite / boss（精英与
 * Boss，同曲加强）· victory / defeat（胜利/失败乐句）· ending（终局选择）。
 */
import { loadSettings } from "./settings";

export type MusicScene = "title" | "map" | "battle" | "elite" | "boss" | "victory" | "defeat" | "ending";

export const MUSIC_SCENE_LABEL: Record<MusicScene, string> = {
  title: "标题 · 余烬序曲",
  map: "行路 · 灰烬之塔",
  battle: "战斗 · 铁与誓",
  elite: "精英 · 铁与誓（加强）",
  boss: "首领 · 长夜加冕",
  victory: "胜利 · 余烬重燃",
  defeat: "失败 · 熄灭之歌",
  ending: "终局 · 王座前的抉择",
};

export const MUSIC_SCENE_SHORT: Record<MusicScene, string> = {
  title: "余烬序曲",
  map: "灰烬之塔",
  battle: "铁与誓",
  elite: "铁与誓·加强",
  boss: "长夜加冕",
  victory: "余烬重燃",
  defeat: "熄灭之歌",
  ending: "王座前的抉择",
};

const MUTE_KEY = "ashen-oath-muted";

/** 根据 run.phase 与遭遇类型决定配乐场景 */
export function musicSceneFor(phase: string, encounterKind?: string | null): MusicScene {
  switch (phase) {
    case "title":
      return "title";
    case "combat":
      return encounterKind === "boss" ? "boss" : encounterKind === "elite" ? "elite" : "battle";
    case "victory":
      return "victory";
    case "defeat":
      return "defeat";
    case "ending":
      return "ending";
    default:
      // map / reward / boss-reward / rest / treasure / shop / event 都回到行路主题
      return "map";
  }
}

/* -------------------------------------------------------------------------- */
/* 乐理与场景数据                                                              */
/* -------------------------------------------------------------------------- */

const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

type LeadVoice = "bell" | "harp" | "lead" | "brass" | "fanfare";
type PadKind = "soft" | "warm" | "brass";
interface DrumLayer {
  pattern: string;
  gain: number;
}

interface SceneDef {
  bpm: number;
  bars: number;
  /** 旋律声部的 0 级音 MIDI（60 = C4） */
  root: number;
  scale: number[];
  /** 每小节的和弦根音（音阶级数） */
  chords: number[];
  /** 每小节 16 个十六分音符格：'.' 休止，'0'-'9' 为音阶级数 */
  melody: string[];
  melodyVoice: LeadVoice;
  melodyGain: number;
  /** 每个旋律音持续的十六分音符格数（含释音前保持） */
  melodyDurSteps: number;
  melodyRelease: number;
  arp?: { mask: string; cycle: number[]; shift: number; gain: number; voice: "harp" | "spark" };
  bass?: { mask: string; cycle: number[]; shift: number; gain: number; voice: "pluck" | "saw" };
  pad?: { gain: number; shift: number; cutoff: number; kind: PadKind };
  padHigh?: { gain: number; cutoff: number };
  kick?: DrumLayer;
  tom?: DrumLayer;
  snare?: DrumLayer;
  hat?: DrumLayer;
  boom?: DrumLayer;
  /** 整曲增益（0-1），用于区分同曲的强弱 */
  gain: number;
  fadeIn: number;
}

const TITLE_DEF: SceneDef = {
  bpm: 76,
  bars: 8,
  root: 62, // D4 · Dorian，肃穆而有微光
  scale: DORIAN,
  chords: [0, 5, 2, 6, 0, 3, 5, 4],
  melody: [
    "7...5...4...3...",
    "4...2...1.......",
    "5...7...8...7...",
    "6...4...2.......",
    "5...4...3...1...",
    "3...4...5...7...",
    "8...7...5...4...",
    "2...1...0.......",
  ],
  melodyVoice: "bell",
  melodyGain: 0.105,
  melodyDurSteps: 5,
  melodyRelease: 0.9,
  arp: { mask: "x.x.x...x.x.x...", cycle: [0, 2, 4, 7, 4, 2], shift: 7, gain: 0.05, voice: "harp" },
  bass: { mask: "x.......x.......", cycle: [0, 7], shift: -14, gain: 0.2, voice: "pluck" },
  pad: { gain: 0.052, shift: -7, cutoff: 760, kind: "soft" },
  padHigh: { gain: 0.018, cutoff: 1400 },
  kick: { pattern: "x.......x.......", gain: 0.12 },
  gain: 0.86,
  fadeIn: 1.2,
};

const MAP_DEF: SceneDef = {
  bpm: 96,
  bars: 8,
  root: 57, // A3 · Aeolian，行路的脚步
  scale: AEOLIAN,
  chords: [0, 6, 5, 6, 0, 3, 5, 4],
  melody: [
    "7...7.6.5...3...",
    "4...5...7...8...",
    "8...7...5...4...",
    "3...1...2.......",
    "0...2...3...5...",
    "4...3...2...1...",
    "5...7...8...7...",
    "6...4...5.......",
  ],
  melodyVoice: "harp",
  melodyGain: 0.11,
  melodyDurSteps: 3,
  melodyRelease: 0.45,
  arp: { mask: "x.xxx.x.x.xxx.x.", cycle: [0, 2, 4, 7, 4, 2], shift: 7, gain: 0.05, voice: "harp" },
  bass: { mask: "x...x...x.x.x...", cycle: [0, 0, 7, 0, 7, 0], shift: -7, gain: 0.21, voice: "pluck" },
  pad: { gain: 0.04, shift: -7, cutoff: 900, kind: "warm" },
  kick: { pattern: "x.......x.......", gain: 0.2 },
  snare: { pattern: "....x.......x...", gain: 0.075 },
  hat: { pattern: "x.x.x.x.x.x.x.x.", gain: 0.035 },
  gain: 0.9,
  fadeIn: 0.8,
};

const BATTLE_DEF: SceneDef = {
  bpm: 132,
  bars: 8,
  root: 64, // E4 · Aeolian
  scale: AEOLIAN,
  chords: [0, 0, 5, 6, 0, 0, 3, 6],
  melody: [
    "7.7.5.7.8...7.5.",
    "7.7.5.7.9...8.7.",
    "8...7.5.4...5.4.",
    "5...7.8.9...8.7.",
    "7.7.5.7.8...7.5.",
    "7.7.5.7.9...8.7.",
    "5...4.3.2...3.4.",
    "4...5.6.7...8...",
  ],
  melodyVoice: "lead",
  melodyGain: 0.075,
  melodyDurSteps: 1.4,
  melodyRelease: 0.12,
  arp: { mask: "x.xxx.xxx.xxx.xx", cycle: [0, 2, 4, 7, 4, 2], shift: 7, gain: 0.034, voice: "harp" },
  bass: { mask: "x.x.x.xxx.x.x.xx", cycle: [0, 0, 7, 0, 7, 0, 7, 12, 0, 7, 0, 7], shift: -14, gain: 0.24, voice: "saw" },
  pad: { gain: 0.045, shift: -7, cutoff: 820, kind: "warm" },
  kick: { pattern: "x..xx...x...x..x", gain: 0.34 },
  snare: { pattern: "....x.......x...", gain: 0.17 },
  hat: { pattern: "x.x.x.x.x.x.x.x.", gain: 0.055 },
  tom: { pattern: "..............x.", gain: 0.2 },
  gain: 0.92,
  fadeIn: 0.35,
};

const BOSS_DEF: SceneDef = {
  bpm: 150,
  bars: 8,
  root: 60, // C4 · 和声小调，长夜加冕
  scale: HARMONIC_MINOR,
  chords: [0, 0, 5, 4, 0, 0, 5, 4],
  melody: [
    "7...7.8.7...5.7.",
    "8...9.8.7...5.4.",
    "9...8.7.5...4.5.",
    "7...8.9.8...7.5.",
    "7...7.8.9...8.7.",
    "8...9.8.7...5.4.",
    "9...8.7.5...4.5.",
    "5...6.7.8...9.8.",
  ],
  melodyVoice: "brass",
  melodyGain: 0.085,
  melodyDurSteps: 1.5,
  melodyRelease: 0.16,
  arp: { mask: "xxxxxxxxxxxxxxxx", cycle: [0, 2, 4, 7, 4, 2], shift: 0, gain: 0.028, voice: "spark" },
  bass: { mask: "x.xx..x.x.xx..x.", cycle: [0, 0, 7, 0, 7, 12, 0, 7, 0, 7, 12, 7], shift: -14, gain: 0.27, voice: "saw" },
  pad: { gain: 0.056, shift: -7, cutoff: 1000, kind: "brass" },
  padHigh: { gain: 0.022, cutoff: 1700 },
  kick: { pattern: "x...x...x...x..x", gain: 0.42 },
  tom: { pattern: "....x.x.....x.x.", gain: 0.24 },
  snare: { pattern: "....x.......x...", gain: 0.2 },
  hat: { pattern: "xxxxxxxxxxxxxxxx", gain: 0.036 },
  boom: { pattern: "x...............", gain: 0.34 },
  gain: 1,
  fadeIn: 0.3,
};

const ELITE_DEF: SceneDef = {
  ...BOSS_DEF,
  gain: 0.82,
  fadeIn: 0.4,
  arp: { ...BOSS_DEF.arp!, gain: 0.02 },
  hat: { pattern: "x.x.x.x.x.x.x.x.", gain: 0.04 },
  boom: undefined,
};

const VICTORY_DEF: SceneDef = {
  bpm: 108,
  bars: 4,
  root: 62, // D4 · 大调号角
  scale: MAJOR,
  chords: [0, 3, 4, 0],
  melody: [
    "0...2...4...7...",
    "7...8...7.5.4...",
    "4...5...7...9...",
    "8...7...4.......",
  ],
  melodyVoice: "fanfare",
  melodyGain: 0.075,
  melodyDurSteps: 3.4,
  melodyRelease: 0.5,
  arp: { mask: "x.x.x.x.x.x.x.x.", cycle: [0, 2, 4, 7, 4, 2], shift: 7, gain: 0.04, voice: "harp" },
  bass: { mask: "x...x...x...x...", cycle: [0, 7, 0, 7], shift: -14, gain: 0.22, voice: "pluck" },
  pad: { gain: 0.05, shift: -7, cutoff: 1200, kind: "warm" },
  kick: { pattern: "x...x...x...x...", gain: 0.26 },
  snare: { pattern: "....x.......x...", gain: 0.12 },
  hat: { pattern: "x.x.x.x.x.x.x.x.", gain: 0.045 },
  gain: 0.9,
  fadeIn: 0.15,
};

const DEFEAT_DEF: SceneDef = {
  bpm: 56,
  bars: 4,
  root: 50, // D3 · 低沉的丧钟
  scale: AEOLIAN,
  chords: [0, 5, 3, 0],
  melody: [
    "7...5...4...2...",
    "1...0...........",
    "5...4...3...1...",
    "0...............",
  ],
  melodyVoice: "bell",
  melodyGain: 0.12,
  melodyDurSteps: 6,
  melodyRelease: 1.6,
  arp: { mask: "x.......x.......", cycle: [0, 4, 2, 4], shift: 7, gain: 0.026, voice: "harp" },
  bass: { mask: "x...............", cycle: [0], shift: -7, gain: 0.2, voice: "pluck" },
  pad: { gain: 0.06, shift: -7, cutoff: 480, kind: "soft" },
  padHigh: { gain: 0.016, cutoff: 900 },
  tom: { pattern: "x...............", gain: 0.18 },
  gain: 0.9,
  fadeIn: 0.5,
};

const ENDING_DEF: SceneDef = {
  bpm: 66,
  bars: 8,
  root: 62,
  scale: DORIAN,
  chords: [0, 5, 2, 6, 0, 3, 5, 4],
  melody: [
    "7...8...7...5...",
    "4...5...4...2...",
    "5...7...8...9...",
    "8...7...5.......",
    "7...5...4...3...",
    "4...5...7...8...",
    "9...8...7...5...",
    "4...2...0.......",
  ],
  melodyVoice: "bell",
  melodyGain: 0.105,
  melodyDurSteps: 5,
  melodyRelease: 1.1,
  arp: { mask: "x.x.x.x.x.x.x.x.", cycle: [0, 2, 4, 7, 4, 2], shift: 7, gain: 0.048, voice: "harp" },
  bass: { mask: "x.......x.......", cycle: [0, 7], shift: -14, gain: 0.2, voice: "pluck" },
  pad: { gain: 0.06, shift: -7, cutoff: 950, kind: "warm" },
  padHigh: { gain: 0.024, cutoff: 1600 },
  kick: { pattern: "x.......x.......", gain: 0.11 },
  gain: 0.9,
  fadeIn: 0.9,
};

const SCENES: Record<MusicScene, SceneDef> = {
  title: TITLE_DEF,
  map: MAP_DEF,
  battle: BATTLE_DEF,
  elite: ELITE_DEF,
  boss: BOSS_DEF,
  victory: VICTORY_DEF,
  defeat: DEFEAT_DEF,
  ending: ENDING_DEF,
};

/* -------------------------------------------------------------------------- */
/* 运行状态                                                                    */
/* -------------------------------------------------------------------------- */

interface Bus {
  dry: GainNode;
  send: GainNode;
}

interface Voice {
  scene: MusicScene;
  def: SceneDef;
  out: GainNode;
  bus: Bus;
  timer: number;
  step: number;
  nextTime: number;
  stepDur: number;
  loopSteps: number;
  arpIndex: number;
  bassIndex: number;
  gainScale: number;
  stopped: boolean;
}

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let reverbBuffer: AudioBuffer | null = null;
let activeVoice: Voice | null = null;
let desiredScene: MusicScene | null = null;
let initialized = false;
let unlocked = false;
let failed = false;
let muted = false;
let lastAppliedVolume = -1;
let pollTimer: number | null = null;
const stateListeners = new Set<() => void>();

try {
  if (typeof window !== "undefined") {
    muted = window.localStorage.getItem(MUTE_KEY) === "1";
  }
} catch {
  muted = false;
}

function audioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function emitState(): void {
  stateListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // 监听器异常不影响音乐
    }
  });
}

export function subscribeMusicState(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export interface MusicDebugState {
  scene: MusicScene | null;
  desiredScene: MusicScene | null;
  unlocked: boolean;
  contextState: string | null;
  muted: boolean;
  volume: number;
}

/** 供 UI/验证脚本读取的只读状态（不参与游戏逻辑） */
export function getMusicState(): MusicDebugState {
  return {
    scene: activeVoice?.scene ?? null,
    desiredScene,
    unlocked,
    contextState: ctx?.state ?? null,
    muted,
    volume: lastAppliedVolume,
  };
}

/* -------------------------------------------------------------------------- */
/* 电平与设置                                                                  */
/* -------------------------------------------------------------------------- */

function targetVolume(): number {
  if (muted) return 0;
  try {
    const s = loadSettings();
    const v = (Math.max(0, s.masterVolume) / 100) * (Math.max(0, s.musicVolume) / 100);
    // 0.58 为整体配乐留出动态余量，避免叠加打击乐时削波
    return Math.max(0, Math.min(1, v)) * 0.58;
  } catch {
    return 0;
  }
}

function applyVolume(force = false): void {
  const next = targetVolume();
  if (!force && Math.abs(next - lastAppliedVolume) < 0.0005) return;
  lastAppliedVolume = next;
  if (masterGain && ctx) {
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(next, now, 0.06);
    } catch {
      masterGain.gain.value = next;
    }
  }
}

/** 设置保存（音量/恢复默认）后调用，立即重算 BGM 音量 */
export function refreshMusic(): void {
  applyVolume();
}

/** 右上角静音开关（与音效共用） */
export function setMusicMuted(value: boolean): void {
  muted = value;
  applyVolume();
}

/* -------------------------------------------------------------------------- */
/* AudioContext 与总线                                                         */
/* -------------------------------------------------------------------------- */

function makeNoiseBuffer(context: AudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * 1.5);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function makeReverbBuffer(context: AudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * 2.2);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 2.6);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
  }
  return buffer;
}

/** 惰性创建 AudioContext（只能在用户手势内或之后调用） */
function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  if (failed) return null;
  const Ctor = audioContextCtor();
  if (!Ctor) {
    failed = true;
    return null;
  }
  try {
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 22;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;
    masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);
    noiseBuffer = makeNoiseBuffer(ctx);
    reverbBuffer = makeReverbBuffer(ctx);
    lastAppliedVolume = -1;
    applyVolume(true);
    return ctx;
  } catch {
    ctx = null;
    masterGain = null;
    failed = true;
    return null;
  }
}

function createVoice(scene: MusicScene): Voice | null {
  if (!ctx || !masterGain || !reverbBuffer) return null;
  const def = SCENES[scene];
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(masterGain);
  // 每个场景自带混响：交叉淡出时旧乐句的残响随旧总线一起淡出
  const convolver = ctx.createConvolver();
  convolver.buffer = reverbBuffer;
  convolver.connect(out);
  const dry = ctx.createGain();
  dry.gain.value = 1;
  dry.connect(out);
  const send = ctx.createGain();
  send.gain.value = 0.32;
  send.connect(convolver);
  const stepDur = 60 / def.bpm / 4;
  const now = ctx.currentTime + 0.06;
  const voice: Voice = {
    scene,
    def,
    out,
    bus: { dry, send },
    timer: 0,
    step: 0,
    nextTime: now,
    stepDur,
    loopSteps: def.bars * 16,
    arpIndex: 0,
    bassIndex: 0,
    gainScale: def.gain,
    stopped: false,
  };
  try {
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + def.fadeIn);
  } catch {
    out.gain.value = 1;
  }
  return voice;
}

function disposeVoice(voice: Voice, fadeSeconds: number): void {
  if (voice.stopped) return;
  voice.stopped = true;
  if (voice.timer) window.clearInterval(voice.timer);
  const c = ctx;
  if (!c) return;
  const now = c.currentTime;
  try {
    const current = voice.out.gain.value;
    voice.out.gain.cancelScheduledValues(now);
    voice.out.gain.setValueAtTime(current, now);
    voice.out.gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
  } catch {
    // 忽略
  }
  window.setTimeout(
    () => {
      try {
        voice.out.disconnect();
        voice.bus.dry.disconnect();
        voice.bus.send.disconnect();
      } catch {
        // 忽略
      }
    },
    Math.ceil((fadeSeconds + 0.3) * 1000),
  );
}

function tick(voice: Voice): void {
  if (voice.stopped || !ctx) return;
  if (ctx.state !== "running") return;
  const now = ctx.currentTime;
  // 后台标签页定时器被节流后，跳过已经错过的时间，避免一次性补发大量音符
  if (voice.nextTime < now - 0.25) voice.nextTime = now + 0.06;
  const horizon = now + 0.2;
  let guard = 0;
  while (voice.nextTime < horizon && guard < 64) {
    scheduleStep(voice, voice.step, Math.max(voice.nextTime, now + 0.005));
    voice.step = (voice.step + 1) % voice.loopSteps;
    voice.nextTime += voice.stepDur;
    guard++;
  }
}

function startScene(scene: MusicScene): void {
  if (!ctx || ctx.state !== "running") return;
  if (activeVoice && !activeVoice.stopped && activeVoice.scene === scene) return;
  if (activeVoice) {
    disposeVoice(activeVoice, 0.7);
    activeVoice = null;
  }
  const voice = createVoice(scene);
  if (!voice) return;
  activeVoice = voice;
  tick(voice);
  voice.timer = window.setInterval(() => tick(voice), 40);
  emitState();
}

/** 场景切换（App 依据 run.phase / combat.encounterKind 调用）；未解锁时只记录 */
export function setMusicScene(scene: MusicScene): void {
  if (desiredScene === scene) {
    // 若已解锁但音乐尚未开始（例如上下文被系统挂起后恢复），补一次启动
    if (ctx && ctx.state === "running" && (!activeVoice || activeVoice.scene !== scene)) startScene(scene);
    return;
  }
  desiredScene = scene;
  if (ctx && ctx.state === "running") startScene(scene);
  emitState();
}

function unlockMusic(): void {
  const c = ensureContext();
  if (!c) return;
  const begin = () => {
    if (c.state !== "running") return;
    const firstTime = !unlocked;
    if (firstTime) unlocked = true;
    if (desiredScene && (!activeVoice || activeVoice.scene !== desiredScene || activeVoice.stopped)) {
      // startScene 内部会 emitState
      startScene(desiredScene);
    }
    if (firstTime) {
      applyVolume(true);
      emitState();
    }
  };
  if (c.state === "running") {
    begin();
  } else {
    try {
      void c.resume().then(begin).catch(() => {
        // 手势不足或设备拒绝：等待下一次手势
      });
    } catch {
      // 忽略
    }
  }
}

function onFirstGesture(): void {
  unlockMusic();
}

/**
 * 初始化：监听首次用户手势（pointerdown / keydown / touchend）解锁自动播放；
 * 并轮询设置缓存，使设置弹窗里调整"音乐音量 / 总音量 / 恢复默认"后 BGM 立即跟随
 * （settings.ts 归本地化代理维护，这里不改它，也不依赖新的自定义事件）。
 */
export function initMusic(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    window.addEventListener("keydown", onFirstGesture);
    window.addEventListener("touchend", onFirstGesture, { passive: true });
    window.addEventListener("ashen-settings-changed", () => applyVolume());
    window.addEventListener("storage", () => applyVolume());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && ctx && ctx.state === "suspended" && desiredScene) {
        // 切回前台时无需手势即可恢复的情况
        void ctx.resume().then(() => {
          if (desiredScene) startScene(desiredScene);
          emitState();
        }).catch(() => {});
      }
    });
  } catch {
    // 环境不支持事件：忽略
  }
  pollTimer = window.setInterval(() => {
    applyVolume();
    if (ctx && ctx.state === "running" && desiredScene && (!activeVoice || activeVoice.stopped)) {
      startScene(desiredScene);
    }
  }, 300);
  void pollTimer;
}

/* -------------------------------------------------------------------------- */
/* 合成器：音符 / 打击乐                                                       */
/* -------------------------------------------------------------------------- */

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function degreeToMidi(def: SceneDef, degree: number): number {
  const octave = Math.floor(degree / 7);
  const idx = ((degree % 7) + 7) % 7;
  return def.root + def.scale[idx] + 12 * octave;
}

interface ToneOpts {
  freq: number;
  t: number;
  dur: number;
  gain: number;
  wave: OscillatorType;
  attack?: number;
  release?: number;
  cutoff?: number;
  q?: number;
  detune?: number;
  harmonic?: { ratio: number; gain: number; wave?: OscillatorType };
}

function playTone(bus: Bus, o: ToneOpts): void {
  if (!ctx) return;
  const c = ctx;
  const t = o.t;
  const attack = o.attack ?? 0.006;
  const release = o.release ?? 0.2;
  const end = t + Math.max(o.dur, attack + 0.01) + release;
  try {
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t + attack);
    env.gain.setValueAtTime(Math.max(0.0002, o.gain), t + Math.max(o.dur, attack + 0.01));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    let head: AudioNode = env;
    if (o.cutoff) {
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(o.cutoff, t);
      filter.Q.setValueAtTime(o.q ?? 0.7, t);
      filter.connect(env);
      head = filter;
    }
    env.connect(bus.dry);
    env.connect(bus.send);

    const oscillators: OscillatorNode[] = [];
    const addOsc = (freq: number, wave: OscillatorType, gainMul: number, detune: number) => {
      const osc = c.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t);
      if (detune) osc.detune.setValueAtTime(detune, t);
      const g = c.createGain();
      g.gain.value = gainMul;
      osc.connect(g);
      g.connect(head);
      osc.start(t);
      osc.stop(end + 0.05);
      oscillators.push(osc);
    };
    addOsc(o.freq, o.wave, 1, o.detune ?? 0);
    if (o.harmonic) addOsc(o.freq * o.harmonic.ratio, o.harmonic.wave ?? "sine", o.harmonic.gain, 0);
    const last = oscillators[oscillators.length - 1];
    if (last) {
      last.onended = () => {
        try {
          oscillators.forEach((osc) => osc.disconnect());
          env.disconnect();
        } catch {
          // 忽略
        }
      };
    }
  } catch {
    // 忽略单个音符错误
  }
}

function playNoise(
  bus: Bus,
  t: number,
  dur: number,
  gain: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  toSend: boolean,
): void {
  if (!ctx || !noiseBuffer) return;
  const c = ctx;
  try {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(bus.dry);
    if (toSend) env.connect(bus.send);
    src.start(t);
    src.stop(t + dur + 0.03);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // 忽略
      }
    };
  } catch {
    // 忽略
  }
}

function playKick(bus: Bus, t: number, gain: number): void {
  if (!ctx) return;
  const c = ctx;
  try {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(43, t + 0.13);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
    osc.connect(env);
    env.connect(bus.dry);
    osc.start(t);
    osc.stop(t + 0.3);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // 忽略
      }
    };
  } catch {
    // 忽略
  }
}

function playTom(bus: Bus, t: number, gain: number): void {
  if (!ctx) return;
  const c = ctx;
  try {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.18);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(env);
    env.connect(bus.dry);
    env.connect(bus.send);
    osc.start(t);
    osc.stop(t + 0.27);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // 忽略
      }
    };
  } catch {
    // 忽略
  }
}

function playSnare(bus: Bus, t: number, gain: number): void {
  playNoise(bus, t, 0.16, gain, "bandpass", 1900, 0.9, true);
  if (!ctx) return;
  try {
    const c = ctx;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(205, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain * 0.5, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(env);
    env.connect(bus.dry);
    osc.start(t);
    osc.stop(t + 0.13);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // 忽略
      }
    };
  } catch {
    // 忽略
  }
}

function playHat(bus: Bus, t: number, gain: number): void {
  playNoise(bus, t, 0.045, gain, "highpass", 7200, 0.7, false);
}

function playBoom(bus: Bus, t: number, gain: number): void {
  if (!ctx) return;
  const c = ctx;
  try {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(82, t);
    osc.frequency.exponentialRampToValueAtTime(27, t + 0.5);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    osc.connect(env);
    env.connect(bus.dry);
    env.connect(bus.send);
    osc.start(t);
    osc.stop(t + 0.9);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // 忽略
      }
    };
  } catch {
    // 忽略
  }
}

function playPad(voice: Voice, degrees: number[], t: number, dur: number, gain: number, cutoff: number, kind: PadKind): void {
  if (!ctx) return;
  const c = ctx;
  const attack = kind === "brass" ? 0.32 : 0.55;
  const release = 0.85;
  try {
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    env.gain.setValueAtTime(Math.max(0.0002, gain), t + Math.max(dur, attack + 0.05));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t);
    filter.Q.setValueAtTime(0.6, t);
    filter.connect(env);
    env.connect(voice.bus.dry);
    env.connect(voice.bus.send);
    const end = t + dur + release + 0.05;
    degrees.forEach((degree, index) => {
      const freq = midiToFreq(degreeToMidi(voice.def, degree));
      for (const direction of [-1, 1]) {
        const osc = c.createOscillator();
        osc.type = kind === "soft" ? "triangle" : "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(direction * (kind === "soft" ? 4 : 7), t);
        const g = c.createGain();
        g.gain.value = (index === 0 ? 1 : 0.72) * (direction === 1 ? 0.62 : 0.5);
        osc.connect(g);
        g.connect(filter);
        osc.start(t);
        osc.stop(end);
        if (index === 0 && direction === 1) {
          osc.onended = () => {
            try {
              env.disconnect();
              filter.disconnect();
            } catch {
              // 忽略
            }
          };
        }
      }
    });
  } catch {
    // 忽略
  }
}

function playLead(voice: Voice, t: number, degree: number, durSteps: number): void {
  const def = voice.def;
  const freq = midiToFreq(degreeToMidi(def, degree));
  const dur = voice.stepDur * durSteps;
  const gain = def.melodyGain * voice.gainScale;
  switch (def.melodyVoice) {
    case "bell":
      playTone(voice.bus, {
        freq,
        t,
        dur,
        gain,
        wave: "sine",
        attack: 0.008,
        release: def.melodyRelease,
        harmonic: { ratio: 2.005, gain: 0.28, wave: "sine" },
      });
      playTone(voice.bus, { freq, t, dur, gain: gain * 0.32, wave: "triangle", attack: 0.006, release: def.melodyRelease * 0.7 });
      break;
    case "harp":
      playTone(voice.bus, {
        freq,
        t,
        dur,
        gain,
        wave: "triangle",
        attack: 0.004,
        release: def.melodyRelease,
        cutoff: 3000,
        harmonic: { ratio: 2, gain: 0.2, wave: "sine" },
      });
      break;
    case "lead":
      playTone(voice.bus, {
        freq,
        t,
        dur,
        gain,
        wave: "sawtooth",
        attack: 0.008,
        release: def.melodyRelease,
        cutoff: 2500,
        detune: 5,
      });
      playTone(voice.bus, { freq: freq / 2, t, dur, gain: gain * 0.35, wave: "triangle", attack: 0.01, release: def.melodyRelease });
      break;
    case "brass":
      playTone(voice.bus, {
        freq,
        t,
        dur,
        gain,
        wave: "sawtooth",
        attack: 0.035,
        release: def.melodyRelease,
        cutoff: 1500,
        detune: 6,
        harmonic: { ratio: 0.5, gain: 0.4, wave: "sawtooth" },
      });
      playTone(voice.bus, { freq: freq * 2, t: t + 0.01, dur, gain: gain * 0.22, wave: "triangle", attack: 0.05, release: def.melodyRelease });
      break;
    case "fanfare":
      playTone(voice.bus, {
        freq,
        t,
        dur,
        gain,
        wave: "sawtooth",
        attack: 0.012,
        release: def.melodyRelease,
        cutoff: 3000,
        harmonic: { ratio: 1, gain: 0.45, wave: "square" },
      });
      playTone(voice.bus, { freq: freq * 2, t, dur, gain: gain * 0.2, wave: "sine", attack: 0.01, release: def.melodyRelease });
      break;
  }
}

function playArp(voice: Voice, t: number, degree: number): void {
  const arp = voice.def.arp;
  if (!arp) return;
  const gain = arp.gain * voice.gainScale;
  const freq = midiToFreq(degreeToMidi(voice.def, degree));
  if (arp.voice === "spark") {
    playTone(voice.bus, { freq, t, dur: voice.stepDur * 0.9, gain, wave: "square", attack: 0.002, release: 0.1, cutoff: 1900 });
  } else {
    playTone(voice.bus, {
      freq,
      t,
      dur: voice.stepDur * 1.5,
      gain,
      wave: "triangle",
      attack: 0.003,
      release: 0.32,
      cutoff: 3200,
      harmonic: { ratio: 2, gain: 0.16, wave: "sine" },
    });
  }
}

function playBass(voice: Voice, t: number, degree: number): void {
  const bass = voice.def.bass;
  if (!bass) return;
  const gain = bass.gain * voice.gainScale;
  const freq = midiToFreq(degreeToMidi(voice.def, degree));
  if (bass.voice === "saw") {
    playTone(voice.bus, { freq, t, dur: voice.stepDur * 1.4, gain, wave: "sawtooth", attack: 0.006, release: 0.07, cutoff: 380 });
    playTone(voice.bus, { freq: freq / 2, t, dur: voice.stepDur * 1.4, gain: gain * 0.5, wave: "sine", attack: 0.008, release: 0.08 });
  } else {
    playTone(voice.bus, {
      freq,
      t,
      dur: voice.stepDur * 2,
      gain,
      wave: "triangle",
      attack: 0.006,
      release: 0.22,
      cutoff: 520,
      harmonic: { ratio: 2, gain: 0.22, wave: "sine" },
    });
  }
}

/* -------------------------------------------------------------------------- */
/* 步进音序器                                                                  */
/* -------------------------------------------------------------------------- */

function isHit(layer: DrumLayer | undefined, stepInBar: number): boolean {
  if (!layer) return false;
  const ch = layer.pattern[stepInBar] ?? ".";
  return ch === "x" || ch === "X";
}

function scheduleStep(voice: Voice, step: number, t: number): void {
  const def = voice.def;
  const bar = Math.floor(step / 16) % def.bars;
  const s = step % 16;
  const chord = def.chords[bar % def.chords.length] ?? 0;
  const barDur = voice.stepDur * 16;

  // 1. 铺底和声（每小节开头整块和弦）
  if (s === 0 && def.pad) {
    playPad(
      voice,
      [chord + def.pad.shift, chord + def.pad.shift + 2, chord + def.pad.shift + 4, chord + def.pad.shift + 7],
      t,
      barDur * 0.97,
      def.pad.gain * voice.gainScale,
      def.pad.cutoff,
      def.pad.kind,
    );
    if (def.padHigh) {
      playPad(voice, [chord + 7, chord + 9], t, barDur * 0.95, def.padHigh.gain * voice.gainScale, def.padHigh.cutoff, "soft");
    }
  }

  // 2. 旋律
  const melodyBar = def.melody[bar % def.melody.length] ?? "";
  const mch = melodyBar[s] ?? ".";
  if (mch >= "0" && mch <= "9") playLead(voice, t, Number(mch), def.melodyDurSteps);

  // 3. 分解和弦
  if (def.arp) {
    const ch = def.arp.mask[s] ?? ".";
    if (ch === "x" || ch === "X") {
      const cycle = def.arp.cycle;
      const offset = cycle[voice.arpIndex % cycle.length] ?? 0;
      voice.arpIndex++;
      const accent = ch === "X" ? 1.35 : 1;
      const degree = chord + def.arp.shift + offset;
      const prev = def.arp.gain;
      // 重音：临时放大该音符
      if (accent !== 1) {
        (def.arp as { gain: number }).gain = prev * accent;
        playArp(voice, t, degree);
        (def.arp as { gain: number }).gain = prev;
      } else {
        playArp(voice, t, degree);
      }
    }
  }

  // 4. 低音
  if (def.bass) {
    const ch = def.bass.mask[s] ?? ".";
    if (ch === "x" || ch === "X") {
      const cycle = def.bass.cycle;
      const offset = cycle[voice.bassIndex % cycle.length] ?? 0;
      voice.bassIndex++;
      playBass(voice, t, chord + def.bass.shift + offset);
    }
  }

  // 5. 打击乐
  if (isHit(def.kick, s) && def.kick) playKick(voice.bus, t, def.kick.gain * voice.gainScale);
  if (isHit(def.tom, s) && def.tom) playTom(voice.bus, t, def.tom.gain * voice.gainScale);
  if (isHit(def.snare, s) && def.snare) playSnare(voice.bus, t, def.snare.gain * voice.gainScale);
  if (isHit(def.hat, s) && def.hat) playHat(voice.bus, t, def.hat.gain * voice.gainScale);
  if (isHit(def.boom, s) && def.boom) playBoom(voice.bus, t, def.boom.gain * voice.gainScale);
}

/** 仅供内部校验/调试：所有节奏格必须恰好 16 个字符 */
export function _debugPatternLengths(): { scene: MusicScene; field: string; length: number }[] {
  const bad: { scene: MusicScene; field: string; length: number }[] = [];
  (Object.keys(SCENES) as MusicScene[]).forEach((scene) => {
    const def = SCENES[scene];
    def.melody.forEach((p, i) => {
      if (p.length !== 16) bad.push({ scene, field: `melody[${i}]`, length: p.length });
    });
    if (def.chords.length !== def.bars) bad.push({ scene, field: "chords", length: def.chords.length });
    if (def.arp && def.arp.mask.length !== 16) bad.push({ scene, field: "arp.mask", length: def.arp.mask.length });
    if (def.bass && def.bass.mask.length !== 16) bad.push({ scene, field: "bass.mask", length: def.bass.mask.length });
    (["kick", "tom", "snare", "hat", "boom"] as const).forEach((drum) => {
      const layer = def[drum];
      if (layer && layer.pattern.length !== 16) bad.push({ scene, field: `${drum}.pattern`, length: layer.pattern.length });
    });
  });
  return bad;
}
