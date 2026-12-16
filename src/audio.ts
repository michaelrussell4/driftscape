import type { SceneId } from './types';

export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sceneGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private timers: number[] = [];
  private enabled = false;
  private volume = 0.35;
  private currentScene: SceneId = 'snow';

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.15);
    }
  }

  public async setEnabled(enable: boolean, scene: SceneId): Promise<boolean> {
    this.currentScene = scene;
    this.enabled = enable;

    if (!enable) {
      this.stopSceneGraph();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      }
      return false;
    }

    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      this.enabled = false;
      return false;
    }

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.masterGain!.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.4);
    this.buildSceneGraph(scene);
    return true;
  }

  public setScene(scene: SceneId): void {
    this.currentScene = scene;
    if (this.enabled && this.ctx) {
      this.buildSceneGraph(scene);
    }
  }

  private stopSceneGraph(): void {
    for (const id of this.timers) {
      window.clearInterval(id);
    }
    this.timers = [];
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes = [];
    if (this.sceneGain) {
      try {
        this.sceneGain.disconnect();
      } catch {
        // Ignore
      }
      this.sceneGain = null;
    }
  }

  private createNoiseBuffer(kind: 'pink' | 'brown', seconds = 4): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private buildSceneGraph(scene: SceneId): void {
    if (!this.ctx || !this.masterGain) return;
    this.stopSceneGraph();

    const ctx = this.ctx;
    const group = ctx.createGain();
    group.gain.value = 0.001;
    group.gain.setTargetAtTime(1, ctx.currentTime, 0.5);
    group.connect(this.masterGain);
    this.sceneGain = group;

    const addNoise = (kind: 'pink' | 'brown', freq: number, q: number, level: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(kind, 5);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      filter.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.value = level;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(group);
      src.start();

      this.activeNodes.push(src, filter, gain);
      return { filter, gain };
    };

    if (scene === 'snow') {
      // Soft winter air whisper + gentle crystalline bells & subtle jingles
      const { filter, gain } = addNoise('pink', 380, 0.6, 0.08);
      const airLfo = ctx.createOscillator();
      airLfo.frequency.value = 0.08;
      const airFilterGain = ctx.createGain();
      airFilterGain.gain.value = 85;
      airLfo.connect(airFilterGain);
      airFilterGain.connect(filter.frequency);

      const airAmpGain = ctx.createGain();
      airAmpGain.gain.value = 0.025;
      airLfo.connect(airAmpGain);
      airAmpGain.connect(gain.gain);
      airLfo.start();
      this.activeNodes.push(airLfo, airFilterGain, airAmpGain);

      const winterNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const playWinterBell = (freq: number, delaySec = 0, peak = 0.048) => {
        if (!this.ctx || !this.sceneGain) return;
        const start = this.ctx.currentTime + delaySec;

        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(peak, start + 0.035);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 2.9);
        osc.connect(env);
        env.connect(this.sceneGain);
        osc.start(start);
        osc.stop(start + 3.0);

        const overtone = this.ctx.createOscillator();
        const overEnv = this.ctx.createGain();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2.0, start);
        overEnv.gain.setValueAtTime(0.0001, start);
        overEnv.gain.exponentialRampToValueAtTime(peak * 0.28, start + 0.02);
        overEnv.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
        overtone.connect(overEnv);
        overEnv.connect(this.sceneGain);
        overtone.start(start);
        overtone.stop(start + 1.6);
      };

      playWinterBell(winterNotes[4], 0.35, 0.042);

      const chimeTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'snow') return;
        if (Math.random() > 0.56) return;
        const idx = Math.floor(Math.random() * winterNotes.length);
        playWinterBell(winterNotes[idx], 0, 0.042 + Math.random() * 0.014);
        if (Math.random() < 0.45) {
          const step = Math.random() < 0.5 ? 1 : -1;
          const idx2 = Math.max(0, Math.min(winterNotes.length - 1, idx + step));
          playWinterBell(winterNotes[idx2], 0.26 + Math.random() * 0.14, 0.03);
          if (Math.random() < 0.45) {
            const idx3 = Math.max(0, Math.min(winterNotes.length - 1, idx2 + step));
            playWinterBell(winterNotes[idx3], 0.56 + Math.random() * 0.16, 0.022);
          }
        }
      }, 2400);
      this.timers.push(chimeTimer);
    } else if (scene === 'island') {
      const { filter, gain } = addNoise('pink', 520, 0.5, 0.36);
      const waveLfo = ctx.createOscillator();
      waveLfo.frequency.value = 0.13;
      const waveFilterGain = ctx.createGain();
      waveFilterGain.gain.value = 280;
      waveLfo.connect(waveFilterGain);
      waveFilterGain.connect(filter.frequency);

      const waveAmpGain = ctx.createGain();
      waveAmpGain.gain.value = 0.22;
      waveLfo.connect(waveAmpGain);
      waveAmpGain.connect(gain.gain);

      waveLfo.start();
      this.activeNodes.push(waveLfo, waveFilterGain, waveAmpGain);
    } else if (scene === 'spring') {
      // Gentle babbling brook (steady light pebble trickle + sparkling micro-bubbles) + soft spring birdsong
      const trickleSrc = ctx.createBufferSource();
      trickleSrc.buffer = this.createNoiseBuffer('pink', 4);
      trickleSrc.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 780;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;

      const trickleGain = ctx.createGain();
      trickleGain.gain.value = 0.075;

      trickleSrc.connect(hp);
      hp.connect(lp);
      lp.connect(trickleGain);
      trickleGain.connect(group);
      trickleSrc.start();
      this.activeNodes.push(trickleSrc, hp, lp, trickleGain);

      const brookTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'spring') return;
        const count = Math.random() < 0.65 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          if (Math.random() > 0.72) continue;
          const t0 = this.ctx.currentTime + k * (0.08 + Math.random() * 0.11);
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          const base = 520 + Math.random() * 880;
          const dur = 0.045 + Math.random() * 0.055;
          osc.frequency.setValueAtTime(base, t0);
          osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.35), t0 + dur);
          env.gain.setValueAtTime(0.0001, t0);
          env.gain.exponentialRampToValueAtTime(0.011 + Math.random() * 0.011, t0 + 0.012);
          env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.015);
          osc.connect(env);
          env.connect(this.sceneGain);
          osc.start(t0);
          osc.stop(t0 + dur + 0.025);
        }
      }, 310);
      this.timers.push(brookTimer);

      const playBirdPhrase = (delaySec = 0) => {
        if (!this.ctx || !this.sceneGain) return;
        const now = this.ctx.currentTime + delaySec;
        const pattern = Math.floor(Math.random() * 3);
        const baseFreq = 2200 + Math.random() * 950;
        const notesCount = pattern === 0 ? 2 : pattern === 1 ? 3 : 4;

        for (let n = 0; n < notesCount; n++) {
          const t0 = now + n * (0.11 + Math.random() * 0.06);
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const env = this.ctx.createGain();

          osc.type = 'sine';
          const mult = n === 0 ? 1.0 : n === 1 ? 1.22 : n === 2 ? 0.94 : 1.15;
          const fStart = baseFreq * mult;
          const fMid = fStart * (pattern === 2 ? 1.18 : 1.1);
          const fEnd = fStart * (n === notesCount - 1 ? 0.86 : 1.05);
          osc.frequency.setValueAtTime(fStart, t0);
          osc.frequency.exponentialRampToValueAtTime(fMid, t0 + 0.045);
          osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + 0.115);

          filter.type = 'lowpass';
          filter.frequency.value = 3400;

          env.gain.setValueAtTime(0.0001, t0);
          env.gain.exponentialRampToValueAtTime(0.032 + Math.random() * 0.012, t0 + 0.022);
          env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.125);

          osc.connect(filter);
          filter.connect(env);
          env.connect(this.sceneGain);
          osc.start(t0);
          osc.stop(t0 + 0.14);
        }
      };

      playBirdPhrase(0.45);

      const birdTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'spring') return;
        if (Math.random() > 0.56) return;
        playBirdPhrase(0);
      }, 2400);
      this.timers.push(birdTimer);
    } else if (scene === 'rain') {
      addNoise('pink', 1650, 0.4, 0.42);
      addNoise('brown', 260, 0.7, 0.35);
    } else if (scene === 'campfire') {
      addNoise('brown', 210, 0.8, 0.45);
      const crackleTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'campfire') return;
        if (Math.random() > 0.55) return;
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.045), this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.25));
        }
        src.buffer = buf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1800 + Math.random() * 2600;
        hp.Q.value = 2.2;
        const g = this.ctx.createGain();
        g.gain.value = 0.06 + Math.random() * 0.08;
        src.connect(hp);
        hp.connect(g);
        g.connect(this.sceneGain);
        src.start(now);
      }, 280);
      this.timers.push(crackleTimer);
    }
  }
}
