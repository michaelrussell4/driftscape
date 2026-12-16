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
      // Hushed, near-silent winter stillness with sparse crystalline bells/chimes
      addNoise('pink', 260, 0.5, 0.022);

      const winterNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const playWinterBell = (freq: number, delaySec = 0, peak = 0.032) => {
        if (!this.ctx || !this.sceneGain) return;
        const start = this.ctx.currentTime + delaySec;

        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(peak, start + 0.045);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 2.8);
        osc.connect(env);
        env.connect(this.sceneGain);
        osc.start(start);
        osc.stop(start + 2.9);

        const overtone = this.ctx.createOscillator();
        const overEnv = this.ctx.createGain();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, start);
        overEnv.gain.setValueAtTime(0.0001, start);
        overEnv.gain.exponentialRampToValueAtTime(peak * 0.22, start + 0.03);
        overEnv.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
        overtone.connect(overEnv);
        overEnv.connect(this.sceneGain);
        overtone.start(start);
        overtone.stop(start + 1.5);
      };

      const chimeTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'snow') return;
        if (Math.random() > 0.42) return;
        const idx = Math.floor(Math.random() * winterNotes.length);
        playWinterBell(winterNotes[idx], 0, 0.028 + Math.random() * 0.01);
        if (Math.random() < 0.28) {
          const secondIdx = Math.min(winterNotes.length - 1, idx + 1 + Math.floor(Math.random() * 2));
          playWinterBell(winterNotes[secondIdx], 0.32 + Math.random() * 0.2, 0.018);
        }
      }, 3400);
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
      // Subtle babbling brook + quiet water bubbles + distant soft birdsong
      const brookSrc = ctx.createBufferSource();
      brookSrc.buffer = this.createNoiseBuffer('pink', 5);
      brookSrc.loop = true;

      const brookFilter = ctx.createBiquadFilter();
      brookFilter.type = 'bandpass';
      brookFilter.frequency.value = 720;
      brookFilter.Q.value = 1.1;

      const brookGain = ctx.createGain();
      brookGain.gain.value = 0.18;

      brookSrc.connect(brookFilter);
      brookFilter.connect(brookGain);
      brookGain.connect(group);
      brookSrc.start();

      const babbleLfo1 = ctx.createOscillator();
      babbleLfo1.frequency.value = 0.23;
      const babbleGain1 = ctx.createGain();
      babbleGain1.gain.value = 210;
      babbleLfo1.connect(babbleGain1);
      babbleGain1.connect(brookFilter.frequency);

      const babbleLfo2 = ctx.createOscillator();
      babbleLfo2.frequency.value = 0.41;
      const babbleGain2 = ctx.createGain();
      babbleGain2.gain.value = 0.045;
      babbleLfo2.connect(babbleGain2);
      babbleGain2.connect(brookGain.gain);

      babbleLfo1.start();
      babbleLfo2.start();
      this.activeNodes.push(brookSrc, brookFilter, brookGain, babbleLfo1, babbleGain1, babbleLfo2, babbleGain2);

      addNoise('brown', 240, 0.7, 0.12);

      const bubbleTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'spring') return;
        if (Math.random() > 0.45) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        const base = 380 + Math.random() * 280;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.55, now + 0.075);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.014, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(env);
        env.connect(this.sceneGain);
        osc.start(now);
        osc.stop(now + 0.1);
      }, 950);
      this.timers.push(bubbleTimer);

      const birdTimer = window.setInterval(() => {
        if (!this.ctx || !this.sceneGain || !this.enabled || this.currentScene !== 'spring') return;
        if (Math.random() > 0.36) return;
        const now = this.ctx.currentTime;
        const notesCount = Math.random() < 0.55 ? 2 : 3;
        const baseFreq = 1950 + Math.random() * 650;

        for (let n = 0; n < notesCount; n++) {
          const t0 = now + n * (0.14 + Math.random() * 0.06);
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const env = this.ctx.createGain();

          osc.type = 'sine';
          const fStart = baseFreq * (n % 2 === 0 ? 1 : 1.18);
          const fEnd = fStart * (Math.random() < 0.5 ? 1.16 : 0.88);
          osc.frequency.setValueAtTime(fStart, t0);
          osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + 0.11);

          filter.type = 'lowpass';
          filter.frequency.value = 2600;

          env.gain.setValueAtTime(0.0001, t0);
          env.gain.exponentialRampToValueAtTime(0.018, t0 + 0.025);
          env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);

          osc.connect(filter);
          filter.connect(env);
          env.connect(this.sceneGain);
          osc.start(t0);
          osc.stop(t0 + 0.15);
        }
      }, 4200);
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
