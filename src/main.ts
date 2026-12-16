import './style.css';
import { AmbientAudioEngine } from './audio';
import { MOODS } from './moods';
import { CampfireScene } from './scenes/campfire';
import { IslandScene } from './scenes/island';
import { RainScene } from './scenes/rain';
import { SnowScene } from './scenes/snow';
import { SpringScene } from './scenes/spring';
import type { ClockMode, LandscapeScene, MoodId, SceneId } from './types';

interface Preferences {
  scene: SceneId;
  mood: MoodId;
  speed: number;
  clock: ClockMode;
  vignette: boolean;
  volume: number;
}

const STORAGE_KEY = 'driftscape_prefs_v1';

const DEFAULT_PREFS: Preferences = {
  scene: 'snow',
  mood: 'natural',
  speed: 1,
  clock: 'off',
  vignette: true,
  volume: 35
};

function loadPreferences(): Preferences {
  let prefs = { ...DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
  } catch {
    // Ignore storage failures
  }
  const urlScene = new URLSearchParams(window.location.search).get('scene');
  if (urlScene && ['snow', 'island', 'spring', 'rain', 'campfire'].includes(urlScene)) {
    prefs.scene = urlScene as SceneId;
  }
  return prefs;
}

function savePreferences(prefs: Preferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage failures
  }
}

class DriftscapeApp {
  private prefs: Preferences = loadPreferences();
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stage: HTMLElement;
  private audio = new AmbientAudioEngine();
  private scenes: Record<SceneId, LandscapeScene>;

  private width = window.innerWidth;
  private height = window.innerHeight;
  private paused = false;
  private hudForceHidden = false;
  private idleTimer: number | null = null;
  private toastTimer: number | null = null;
  private lastFrame = performance.now();
  private statusTimer = 0;

  constructor() {
    this.canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
    this.stage = document.getElementById('stage') as HTMLElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;

    this.scenes = {
      snow: new SnowScene(),
      island: new IslandScene(),
      spring: new SpringScene(),
      rain: new RainScene(),
      campfire: new CampfireScene()
    };

    this.resizeCanvas();
    for (const scene of Object.values(this.scenes)) {
      scene.init(this.width, this.height);
    }

    this.applyMood(this.prefs.mood);
    this.applyClockMode(this.prefs.clock);
    this.audio.setVolume(this.prefs.volume / 100);
    this.syncControlsUI();
    this.bindEvents();
    this.updateClock();
    window.setInterval(() => this.updateClock(), 1000);
    this.wakeHud();
    this.showToast(`${this.getActiveScene().icon} ${this.getActiveScene().name} — ${this.getActiveScene().tagline}`);

    requestAnimationFrame((t) => this.loop(t));
  }

  private getActiveScene(): LandscapeScene {
    return this.scenes[this.prefs.scene] || this.scenes.snow;
  }

  private resizeCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private handleResize(): void {
    this.resizeCanvas();
    for (const scene of Object.values(this.scenes)) {
      scene.resize(this.width, this.height);
    }
  }

  private applyMood(moodId: MoodId): void {
    this.prefs.mood = moodId;
    const m = MOODS[moodId] || MOODS.natural;
    const root = document.documentElement;
    root.style.setProperty('--hud-bg', m.hudBg);
    root.style.setProperty('--hud-border', m.hudBorder);
    root.style.setProperty('--hud-accent', m.hudAccent);
    savePreferences(this.prefs);
  }

  private applyClockMode(mode: ClockMode): void {
    this.prefs.clock = mode;
    const clockEl = document.getElementById('zen-clock');
    if (clockEl) clockEl.setAttribute('data-mode', mode);
    savePreferences(this.prefs);
  }

  private switchScene(sceneId: SceneId): void {
    this.prefs.scene = sceneId;
    savePreferences(this.prefs);
    this.audio.setScene(sceneId);
    this.syncControlsUI();
    const s = this.getActiveScene();
    this.showToast(`${s.icon} ${s.name} — ${s.tagline}`);
  }

  private showToast(msg: string): void {
    const el = document.getElementById('scene-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.classList.remove('visible');
    }, 2800);
  }

  private wakeHud(): void {
    if (this.hudForceHidden) return;
    this.stage.classList.remove('hud-hidden');
    if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
    const popover = document.getElementById('settings-popover');
    const settingsOpen = popover ? !popover.hasAttribute('hidden') : false;
    if (settingsOpen) return;

    this.idleTimer = window.setTimeout(() => {
      this.stage.classList.add('hud-hidden');
    }, 3500);
  }

  private toggleHudHide(): void {
    this.hudForceHidden = !this.hudForceHidden;
    if (this.hudForceHidden) {
      const popover = document.getElementById('settings-popover');
      if (popover) popover.setAttribute('hidden', '');
      document.getElementById('settings-btn')?.classList.remove('active');
      this.stage.classList.add('hud-hidden');
    } else {
      this.wakeHud();
    }
  }

  private updateClock(): void {
    if (this.prefs.clock === 'off') return;
    const now = new Date();
    const timeEl = document.getElementById('zen-clock-time');
    const dateEl = document.getElementById('zen-clock-date');
    if (timeEl) {
      timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    }
  }

  private async toggleSound(): Promise<void> {
    const next = !this.audio.isEnabled();
    await this.audio.setEnabled(next, this.prefs.scene);
    const btn = document.getElementById('sound-btn');
    if (btn) {
      btn.textContent = this.audio.isEnabled() ? '🔊' : '🔇';
      btn.classList.toggle('active', this.audio.isEnabled());
    }
  }

  private togglePause(): void {
    this.paused = !this.paused;
    const btn = document.getElementById('pause-btn');
    if (btn) {
      btn.textContent = this.paused ? '▶' : '⏸';
      btn.classList.toggle('active', this.paused);
    }
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  private syncControlsUI(): void {
    document.querySelectorAll<HTMLButtonElement>('.scene-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scene === this.prefs.scene);
    });

    document.querySelectorAll<HTMLButtonElement>('#speed-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.speed) === this.prefs.speed);
    });

    document.querySelectorAll<HTMLButtonElement>('#mood-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mood === this.prefs.mood);
    });

    document.querySelectorAll<HTMLButtonElement>('#clock-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.clock === this.prefs.clock);
    });

    const vigToggle = document.getElementById('vignette-toggle') as HTMLInputElement | null;
    if (vigToggle) vigToggle.checked = this.prefs.vignette;

    const volSlider = document.getElementById('volume-slider') as HTMLInputElement | null;
    if (volSlider) volSlider.value = String(this.prefs.volume);

    const statusEl = document.getElementById('scene-status');
    if (statusEl) statusEl.textContent = this.getActiveScene().getStatusText();

    const switchLink = document.getElementById('switch-site-link') as HTMLAnchorElement | null;
    if (switchLink) {
      switchLink.href = `https://michaelrussell4.github.io/ascii-drift/?scene=${this.prefs.scene}`;
    }
  }

  private bindEvents(): void {
    const resizeObs = new ResizeObserver(() => this.handleResize());
    resizeObs.observe(this.stage);
    window.addEventListener('resize', () => this.handleResize());

    const wake = () => this.wakeHud();
    window.addEventListener('mousemove', wake, { passive: true });
    window.addEventListener('touchstart', wake, { passive: true });

    document.querySelectorAll<HTMLButtonElement>('.scene-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sceneId = btn.dataset.scene as SceneId | undefined;
        if (sceneId) this.switchScene(sceneId);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('#speed-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.prefs.speed = Number(btn.dataset.speed || 1);
        savePreferences(this.prefs);
        this.syncControlsUI();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('#mood-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.mood as MoodId | undefined;
        if (m) {
          this.applyMood(m);
          this.syncControlsUI();
        }
      });
    });

    document.querySelectorAll<HTMLButtonElement>('#clock-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.dataset.clock as ClockMode | undefined;
        if (c) {
          this.applyClockMode(c);
          this.updateClock();
          this.syncControlsUI();
        }
      });
    });

    document.getElementById('vignette-toggle')?.addEventListener('change', (e) => {
      this.prefs.vignette = (e.target as HTMLInputElement).checked;
      savePreferences(this.prefs);
    });

    document.getElementById('volume-slider')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.prefs.volume = val;
      this.audio.setVolume(val / 100);
      savePreferences(this.prefs);
    });

    document.getElementById('sound-btn')?.addEventListener('click', () => {
      void this.toggleSound();
    });
    document.getElementById('pause-btn')?.addEventListener('click', () => this.togglePause());
    document.getElementById('reset-btn')?.addEventListener('click', () => {
      this.getActiveScene().reset();
      this.syncControlsUI();
      this.showToast(`↺ Reset ${this.getActiveScene().name}`);
    });

    const settingsBtn = document.getElementById('settings-btn');
    const popover = document.getElementById('settings-popover');
    settingsBtn?.addEventListener('click', () => {
      if (!popover) return;
      const isHidden = popover.hasAttribute('hidden');
      if (isHidden) {
        popover.removeAttribute('hidden');
        settingsBtn.classList.add('active');
        if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
      } else {
        popover.setAttribute('hidden', '');
        settingsBtn.classList.remove('active');
        this.wakeHud();
      }
    });

    document.getElementById('fullscreen-btn')?.addEventListener('click', () => this.toggleFullscreen());

    this.canvas.addEventListener('click', () => {
      if (popover && !popover.hasAttribute('hidden')) {
        popover.setAttribute('hidden', '');
        settingsBtn?.classList.remove('active');
      }
      if (this.hudForceHidden) {
        this.toggleHudHide();
      } else {
        this.wakeHud();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      this.wakeHud();

      const sceneKeys: Record<string, SceneId> = {
        Digit1: 'snow',
        Digit2: 'island',
        Digit3: 'spring',
        Digit4: 'rain',
        Digit5: 'campfire'
      };
      if (sceneKeys[e.code]) {
        this.switchScene(sceneKeys[e.code]);
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePause();
      } else if (e.code === 'KeyR') {
        this.getActiveScene().reset();
        this.syncControlsUI();
      } else if (e.code === 'KeyM') {
        void this.toggleSound();
      } else if (e.code === 'KeyF') {
        this.toggleFullscreen();
      } else if (e.code === 'KeyH') {
        this.toggleHudHide();
      }
    });
  }

  private renderPostEffects(): void {
    const mood = MOODS[this.prefs.mood] || MOODS.natural;
    if (mood.overlayAlpha > 0) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = mood.overlayComposite;
      this.ctx.globalAlpha = mood.overlayAlpha;
      this.ctx.fillStyle = mood.overlayColor;
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.restore();
    }

    if (this.prefs.vignette) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const r = Math.hypot(cx, cy);
      const vig = this.ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
      this.ctx.fillStyle = vig;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private loop(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    const scene = this.getActiveScene();
    if (!this.paused) {
      scene.update(dt, this.prefs.speed);
    }

    scene.render(this.ctx, this.width, this.height);
    this.renderPostEffects();

    this.statusTimer += dt;
    if (this.statusTimer >= 0.4) {
      this.statusTimer = 0;
      const statusEl = document.getElementById('scene-status');
      if (statusEl) statusEl.textContent = scene.getStatusText();
    }

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DriftscapeApp();
});
