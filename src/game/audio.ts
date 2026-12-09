import { createStore } from "zustand/vanilla";
let ctx: AudioContext | undefined, music: GainNode | undefined;
export type Settings = {
  muted: boolean;
  master: number;
  music: number;
  sfx: number;
  quality: string;
  shake: boolean;
};
export const defaults: Settings = {
  muted: false,
  master: 55,
  music: 35,
  sfx: 65,
  quality: "Auto",
  shake: false,
};
const preferences = createStore<Settings>(() => defaults);
let restored = false;
function restore(): Settings {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("boo-settings") || "{}"),
    };
  } catch {
    return defaults;
  }
}
export function audioSettings() {
  if (!restored) {
    preferences.setState(restore());
    restored = true;
  }
  return preferences.getState();
}
export function saveSettings(values: Partial<Settings>) {
  const next = { ...audioSettings(), ...values };
  preferences.setState(next);
  localStorage.setItem("boo-settings", JSON.stringify(next));
  mix();
  return next;
}
export function wake() {
  ctx ??= new AudioContext();
  void ctx.resume();
  if (!music) {
    music = ctx.createGain();
    music.connect(ctx.destination);
    [110, 164.81, 207.65].forEach((f, i) => {
      const osc = ctx!.createOscillator();
      osc.frequency.value = f;
      osc.detune.value = i * 2;
      osc.connect(music!);
      osc.start();
    });
  }
  mix();
}
export function mix() {
  const s = audioSettings();
  if (ctx && music)
    music.gain.setTargetAtTime(
      s.muted ? 0 : (s.music * s.master) / 1800000,
      ctx.currentTime,
      0.12,
    );
}
export function sound(f = 420, duration = 0.12) {
  if (!ctx) return;
  const s = audioSettings();
  if (s.muted) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.setValueAtTime(f, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    f * 0.72,
    ctx.currentTime + duration,
  );
  g.gain.setValueAtTime(
    Math.max(0.0002, (s.master * s.sfx) / 110000),
    ctx.currentTime,
  );
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  o.connect(g);
  g.connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + duration);
}
