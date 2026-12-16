/**
 * 오디오 관리자.
 * - BGM/앰비언트: 음원 파일(HTMLAudioElement) → 없으면 합성 오르골(설정에서 끌 수 있음)
 * - 효과음: 음원 파일 → 없으면 Web Audio 합성음
 * - 볼륨·음소거·페이드, 브라우저 자동재생 제한 대응(첫 사용자 입력 때 재개), 파일 누락 시 조용히 진행
 */
import type { AudioData, AudioTrackSpec } from '../types/scenario';
import { AUDIO_EXTENSIONS, assetUrl, findAssetFile } from './assetIndex';
import { MusicBox, playSynthSfx } from './synth';

export interface AudioSettings {
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  /** 음원 파일이 없을 때 합성 임시 BGM을 쓸지 */
  synthMusic: boolean;
}

const SETTINGS_KEY = 'someones-story:audio-settings';
const DEFAULT_SETTINGS: AudioSettings = { bgmVolume: 0.6, sfxVolume: 0.8, muted: false, synthMusic: true };
const SYNTH_BGM_LEVEL = 0.32;

type Listener = (s: AudioSettings) => void;

export class AudioManager {
  private tracks = new Map<string, AudioTrackSpec>();
  private files = new Map<string, string | null>();
  private settings: AudioSettings;
  private listeners = new Set<Listener>();
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicBox: MusicBox | null = null;
  private unlocked = false;

  private bgm: { id: string; el?: HTMLAudioElement; synth?: boolean } | null = null;
  private wantedBgm: string | null = null;
  private ambient: { id: string; el: HTMLAudioElement } | null = null;
  private sfxEls = new Map<string, HTMLAudioElement>();
  private fades = new WeakMap<HTMLAudioElement, number>();

  constructor(manifest: AudioData) {
    for (const t of manifest.tracks) this.tracks.set(t.id, t);
    this.settings = loadSettings();
  }

  /* ---------- 설정 ---------- */

  getSettings(): AudioSettings {
    return this.settings;
  }

  setSettings(patch: Partial<AudioSettings>) {
    const prev = this.settings;
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    this.applyLevels();
    if (prev.synthMusic !== this.settings.synthMusic && this.bgm?.synth && !this.settings.synthMusic) this.stopBgm(300);
    if (prev.synthMusic !== this.settings.synthMusic && this.settings.synthMusic && this.wantedBgm && !this.bgm) this.playBgm(this.wantedBgm);
    this.listeners.forEach((l) => l(this.settings));
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  hasFile(id: string): boolean {
    return !!this.fileFor(id);
  }

  /* ---------- 자동재생 제한 대응 ---------- */

  /** 사용자 입력(클릭·키) 안에서 호출하세요. */
  unlock() {
    if (this.unlocked && this.ctx?.state === 'running') return;
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    if (this.wantedBgm && !this.bgm) this.playBgm(this.wantedBgm);
    else if (this.bgm?.el && this.bgm.el.paused) void this.bgm.el.play().catch(() => undefined);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext | undefined =
      typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus.connect(this.ctx.destination);
      this.musicBus.connect(this.ctx.destination);
      this.applyLevels();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private fileFor(id: string): string | null {
    if (!this.files.has(id)) {
      const t = this.tracks.get(id);
      this.files.set(id, t ? findAssetFile(t.path, AUDIO_EXTENSIONS) : null);
    }
    return this.files.get(id) ?? null;
  }

  private trackVolume(id: string): number {
    return this.tracks.get(id)?.volume ?? 1;
  }

  private applyLevels() {
    const s = this.settings;
    if (this.sfxBus) this.sfxBus.gain.value = s.muted ? 0 : s.sfxVolume;
    if (this.musicBus) this.musicBus.gain.value = s.muted ? 0 : s.bgmVolume;
    if (this.bgm?.el && !this.fades.has(this.bgm.el)) this.bgm.el.volume = this.musicLevel(this.bgm.id);
    if (this.ambient) this.ambient.el.volume = this.musicLevel(this.ambient.id);
  }

  private musicLevel(id: string): number {
    return this.settings.muted ? 0 : clamp(this.settings.bgmVolume * this.trackVolume(id));
  }

  /* ---------- BGM ---------- */

  playBgm(id: string, fadeMs = 1500) {
    this.wantedBgm = id;
    if (this.bgm?.id === id) return;
    if (this.bgm) this.stopBgm(400);
    this.wantedBgm = id;
    const file = this.fileFor(id);
    if (file) {
      const el = new Audio(assetUrl(file));
      el.loop = this.tracks.get(id)?.loop ?? true;
      el.preload = 'auto';
      el.volume = 0;
      this.bgm = { id, el };
      el.play()
        .then(() => this.fadeElement(el, this.musicLevel(id), fadeMs))
        .catch(() => {
          /* 자동재생 차단: unlock() 때 다시 시도 */
          if (this.bgm?.el === el) this.bgm = null;
        });
      return;
    }
    if (!this.settings.synthMusic || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;
    if (!this.musicBox) this.musicBox = new MusicBox(ctx, this.musicBus);
    this.musicBox.start(fadeMs, SYNTH_BGM_LEVEL);
    this.bgm = { id, synth: true };
  }

  /** fadeMs가 작으면 ‘뚝’ 끊깁니다 (엔딩 전환용) */
  stopBgm(fadeMs = 800) {
    this.wantedBgm = null;
    const cur = this.bgm;
    this.bgm = null;
    if (!cur) return;
    if (cur.el) {
      const el = cur.el;
      this.fadeElement(el, 0, fadeMs, () => {
        el.pause();
        el.src = '';
      });
    }
    if (cur.synth) this.musicBox?.stop(fadeMs);
  }

  playAmbient(id: string) {
    if (this.ambient?.id === id) return;
    this.stopAmbient(300);
    const file = this.fileFor(id);
    if (!file) return; // 앰비언트는 합성하지 않음 — 없으면 정적
    const el = new Audio(assetUrl(file));
    el.loop = true;
    el.volume = 0;
    this.ambient = { id, el };
    el.play()
      .then(() => this.fadeElement(el, this.musicLevel(id), 2000))
      .catch(() => undefined);
  }

  stopAmbient(fadeMs = 1200) {
    const cur = this.ambient;
    this.ambient = null;
    if (cur) this.fadeElement(cur.el, 0, fadeMs, () => cur.el.pause());
  }

  /* ---------- 효과음 ---------- */

  playSfx(id: string) {
    if (this.settings.muted || this.settings.sfxVolume <= 0) return;
    const file = this.fileFor(id);
    if (file) {
      let base = this.sfxEls.get(id);
      if (!base) {
        base = new Audio(assetUrl(file));
        base.preload = 'auto';
        this.sfxEls.set(id, base);
      }
      const el = base.cloneNode(true) as HTMLAudioElement;
      el.volume = clamp(this.settings.sfxVolume * this.trackVolume(id));
      void el.play().catch(() => undefined);
      return;
    }
    if (!this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || ctx.state !== 'running') return;
    try {
      playSynthSfx(ctx, this.sfxBus, id);
    } catch {
      /* 합성 실패는 무시 */
    }
  }

  /* ---------- 내부 ---------- */

  private fadeElement(el: HTMLAudioElement, to: number, ms: number, done?: () => void) {
    const prev = this.fades.get(el);
    if (prev) cancelAnimationFrame(prev);
    const from = el.volume;
    if (ms <= 0 || typeof requestAnimationFrame === 'undefined') {
      el.volume = clamp(to);
      this.fades.delete(el);
      done?.();
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      el.volume = clamp(from + (to - from) * k);
      if (k < 1) this.fades.set(el, requestAnimationFrame(tick));
      else {
        this.fades.delete(el);
        done?.();
      }
    };
    this.fades.set(el, requestAnimationFrame(tick));
  }
}

function clamp(v: number) {
  return Math.min(1, Math.max(0, v));
}

function loadSettings(): AudioSettings {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(SETTINGS_KEY) : null;
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AudioSettings>) };
  } catch {
    /* 무시 */
  }
  return { ...DEFAULT_SETTINGS };
}

function saveSettings(s: AudioSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* 무시 */
  }
}
