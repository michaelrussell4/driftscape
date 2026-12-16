import type { LandscapeScene } from '../types';

type TreasureKind = 'shell' | 'starfish' | 'bottle' | 'driftwood' | 'pebble';

interface ShoreTreasure {
  xFrac: number;
  yOffsetFrac: number;
  kind: TreasureKind;
  color: string;
  rotation: number;
  scale: number;
  age: number;
  maxAge: number;
}

interface Cloud {
  x: number;
  yFrac: number;
  scale: number;
  speed: number;
}

interface Seabird {
  x: number;
  yFrac: number;
  speed: number;
  phase: number;
}

const TREASURE_SPECS: { kind: TreasureKind; color: string }[] = [
  { kind: 'shell', color: '#fbcfe8' },
  { kind: 'starfish', color: '#fb923c' },
  { kind: 'bottle', color: '#6ee7b7' },
  { kind: 'driftwood', color: '#92400e' },
  { kind: 'pebble', color: '#cbd5e1' }
];

export class IslandScene implements LandscapeScene {
  public readonly id = 'island' as const;
  public readonly name = 'Island';
  public readonly icon = '🏝';
  public readonly tagline = 'Turquoise tides washing shells and treasures onto sunlit sand';

  private width = 1280;
  private time = 0;
  private clouds: Cloud[] = [];
  private birds: Seabird[] = [];
  private treasures: ShoreTreasure[] = [];
  private prevWavePeak = false;
  private wetReach = 0;
  private crab = { active: false, x: 300, dir: 1, timer: 9 };

  public init(width: number, _height: number): void {
    this.width = Math.max(1, width);
    this.reset();
  }

  public resize(width: number, _height: number): void {
    this.width = Math.max(1, width);
  }

  public reset(): void {
    this.time = 0;
    this.prevWavePeak = false;
    this.wetReach = 0;
    this.treasures = [];
    this.crab = { active: false, x: this.width * 0.4, dir: 1, timer: 8 };

    this.clouds = [
      { x: this.width * 0.14, yFrac: 0.14, scale: 1.1, speed: 9 },
      { x: this.width * 0.54, yFrac: 0.09, scale: 0.8, speed: 6.5 },
      { x: this.width * 0.82, yFrac: 0.2, scale: 0.95, speed: 11 }
    ];

    this.birds = [
      { x: this.width * 0.25, yFrac: 0.22, speed: 24, phase: 0 },
      { x: this.width * 0.31, yFrac: 0.25, speed: 22, phase: 1.3 }
    ];

    for (let i = 0; i < 3; i++) {
      this.spawnTreasure();
    }
  }

  private spawnTreasure(): void {
    if (this.treasures.length >= 20) {
      this.treasures.shift();
    }
    const spec = TREASURE_SPECS[Math.floor(Math.random() * TREASURE_SPECS.length)];
    this.treasures.push({
      xFrac: 0.24 + Math.random() * 0.7,
      yOffsetFrac: 0.03 + Math.random() * 0.14,
      kind: spec.kind,
      color: spec.color,
      rotation: (Math.random() - 0.5) * 1.4,
      scale: 0.85 + Math.random() * 0.45,
      age: 0,
      maxAge: 55 + Math.random() * 65
    });
  }

  public update(dtSeconds: number, speedMultiplier: number): void {
    const dt = dtSeconds * speedMultiplier;
    this.time += dt;

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > this.width + 180) c.x = -180;
    }

    for (const b of this.birds) {
      b.x += b.speed * dt;
      if (b.x > this.width + 80) {
        b.x = -80;
        b.yFrac = 0.14 + Math.random() * 0.16;
      }
    }

    const waveCycle = Math.sin(this.time * 0.65);
    const isPeak = waveCycle > 0.86;
    if (isPeak && !this.prevWavePeak) {
      this.spawnTreasure();
    }
    this.prevWavePeak = isPeak;

    const currentReach = Math.max(0, waveCycle);
    if (currentReach > this.wetReach) {
      this.wetReach = Math.min(1, this.wetReach + dt * 1.1);
    } else {
      this.wetReach = Math.max(0, this.wetReach - dt * 0.1);
    }

    for (let i = this.treasures.length - 1; i >= 0; i--) {
      this.treasures[i].age += dt;
      if (this.treasures[i].age >= this.treasures[i].maxAge) {
        this.treasures.splice(i, 1);
      }
    }

    this.crab.timer -= dt;
    if (!this.crab.active && this.crab.timer <= 0) {
      this.crab.active = true;
      this.crab.dir = Math.random() < 0.5 ? 1 : -1;
      this.crab.x = this.crab.dir > 0 ? this.width * 0.28 : this.width * 0.88;
      this.crab.timer = 7 + Math.random() * 5;
    } else if (this.crab.active) {
      this.crab.x += this.crab.dir * 38 * dt;
      if (this.crab.timer <= 0 || this.crab.x < this.width * 0.2 || this.crab.x > this.width * 0.94) {
        this.crab.active = false;
        this.crab.timer = 11 + Math.random() * 14;
      }
    }
  }

  public getTreasureCount(): number {
    return this.treasures.length;
  }

  public getStatusText(): string {
    return `Shore treasures: ${this.treasures.length}`;
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const horizonY = h * 0.44;
    const beachStartY = h * 0.72;

    // 1. Tropical sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.58, '#38bdf8');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // 2. Radiant tropical sun
    const sunX = w * 0.78;
    const sunY = h * 0.18;
    const sunR = Math.max(24, Math.min(w, h) * 0.044);
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 5.8);
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.9)');
    glow.addColorStop(0.35, 'rgba(253, 224, 71, 0.25)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 5.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft clouds & distant gliding seabirds
    for (const c of this.clouds) {
      const s = c.scale * Math.min(w, h) * 0.0011;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(c.x, c.yFrac * h, 26 * s, 0, Math.PI * 2);
      ctx.arc(c.x + 28 * s, c.yFrac * h - 9 * s, 32 * s, 0, Math.PI * 2);
      ctx.arc(c.x + 58 * s, c.yFrac * h - 2 * s, 24 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1.6;
    for (const b of this.birds) {
      const bx = b.x;
      const by = b.yFrac * h + Math.sin(this.time * 2 + b.phase) * 5;
      const flap = Math.sin(this.time * 5.5 + b.phase) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 10, by - flap);
      ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 10, by - flap);
      ctx.stroke();
    }

    // 4. Deep-to-turquoise ocean
    const sea = ctx.createLinearGradient(0, horizonY, 0, beachStartY + h * 0.06);
    sea.addColorStop(0, '#0369a1');
    sea.addColorStop(0.52, '#0284c7');
    sea.addColorStop(0.85, '#06b6d4');
    sea.addColorStop(1, '#22d3ee');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Sunlit sparkling ocean shimmer path
    for (let i = 0; i < 28; i++) {
      const t = i / 28;
      const sy = horizonY + 8 + t * (beachStartY - horizonY - 12);
      const spread = (14 + t * 85) * (w / 1280);
      const waveOff = Math.sin(this.time * 1.9 + i * 0.9) * spread * 0.4;
      const glintW = (18 + t * 36) * (0.6 + 0.4 * Math.sin(this.time * 2.6 + i * 1.7));
      ctx.fillStyle = `rgba(254, 249, 195, ${(0.18 + (1 - t) * 0.25).toFixed(3)})`;
      ctx.fillRect(sunX + waveOff - glintW * 0.5, sy, glintW, 2.2);
    }

    // 5. Warm sandy beach & dynamic wet sand sheen
    const sand = ctx.createLinearGradient(0, beachStartY - 14, 0, h);
    sand.addColorStop(0, '#eab308');
    sand.addColorStop(0.35, '#facc15');
    sand.addColorStop(1, '#ca8a04');
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, beachStartY);
    for (let x = 0; x <= w; x += w / 24) {
      ctx.lineTo(x, beachStartY + Math.sin(x * 0.004) * 10);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Wet sand band left behind by receding tide
    const maxSurge = h * 0.055;
    if (this.wetReach > 0.02) {
      ctx.fillStyle = `rgba(146, 64, 14, ${(this.wetReach * 0.34).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, beachStartY - 8);
      for (let x = 0; x <= w; x += w / 28) {
        const y = beachStartY + Math.sin(x * 0.004) * 10 + maxSurge * this.wetReach + Math.sin(x * 0.012 + 1) * 5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, beachStartY - 8);
      ctx.closePath();
      ctx.fill();
    }

    // 6. Rolling translucent surf & frothy foam lace
    const surge = Math.sin(this.time * 0.65) * maxSurge * 0.72;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    for (let x = w; x >= 0; x -= w / 32) {
      const localWave = Math.sin(this.time * 0.65 + x * 0.006) * 14;
      const y = beachStartY + Math.sin(x * 0.004) * 10 + surge + localWave;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Bright frothy surf crest
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let x = 0; x <= w; x += w / 32) {
      const localWave = Math.sin(this.time * 0.65 + x * 0.006) * 14;
      const y = beachStartY + Math.sin(x * 0.004) * 10 + surge + localWave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 7. Washed-up shore treasures
    for (const t of this.treasures) {
      const tx = t.xFrac * w;
      const ty = beachStartY + h * t.yOffsetFrac + 22;
      const fade = t.age > t.maxAge - 4 ? Math.max(0, (t.maxAge - t.age) / 4) : Math.min(1, t.age / 1.5);
      this.drawTreasure(ctx, tx, ty, t, fade);
    }

    // 8. Occasional shore crab
    if (this.crab.active) {
      this.drawCrab(ctx, this.crab.x, beachStartY + h * 0.14);
    }

    // 9. Left-side sunlit palm cove & swaying palm trees
    this.drawPalmCove(ctx, w, h, beachStartY);
  }

  private drawTreasure(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    t: ShoreTreasure,
    alpha: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t.rotation);
    ctx.scale(t.scale, t.scale);
    ctx.globalAlpha = alpha;

    if (t.kind === 'starfish') {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 9 : 4;
        const a = (i / 10) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (t.kind === 'shell') {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(0, 0, 7, Math.PI, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
    } else if (t.kind === 'bottle') {
      ctx.fillStyle = t.color;
      ctx.fillRect(-7, -3.5, 11, 7);
      ctx.fillRect(4, -2, 4, 4);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(8, -1.8, 2.5, 3.6);
    } else if (t.kind === 'driftwood') {
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.quadraticCurveTo(0, -3, 12, 1);
      ctx.stroke();
    } else {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCrab(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const scuttle = Math.sin(this.time * 14) * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.lineTo(-10, 4 + scuttle);
    ctx.moveTo(6, 1);
    ctx.lineTo(10, 4 - scuttle);
    ctx.stroke();
    ctx.restore();
  }

  private drawPalmCove(ctx: CanvasRenderingContext2D, w: number, h: number, beachStartY: number): void {
    const moundX = w * 0.11;
    const moundY = beachStartY + h * 0.08;

    // Sandy dune headland
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(moundX, moundY + 28, w * 0.16, h * 0.08, 0, Math.PI, 0);
    ctx.fill();

    this.drawPalmTree(ctx, moundX - w * 0.02, moundY, h * 0.34, 1, 0);
    this.drawPalmTree(ctx, moundX + w * 0.045, moundY + 8, h * 0.25, 0.78, 1.4);
  }

  private drawPalmTree(
    ctx: CanvasRenderingContext2D,
    baseX: number,
    baseY: number,
    heightPx: number,
    leanDir: number,
    phase: number
  ): void {
    const sway = Math.sin(this.time * 0.85 + phase) * 14;
    const topX = baseX + heightPx * 0.26 * leanDir + sway;
    const topY = baseY - heightPx;
    const ctrlX = baseX + heightPx * 0.24 * leanDir + sway * 0.4;
    const ctrlY = baseY - heightPx * 0.55;

    // Curved trunk
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(8, heightPx * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, topX, topY);
    ctx.stroke();

    // Lush drooping fronds
    const frondAngles = [-2.5, -1.9, -1.2, -0.5, 0.2, 0.85, 2.7];
    for (let i = 0; i < frondAngles.length; i++) {
      const ang = frondAngles[i] + Math.sin(this.time * 1.1 + i + phase) * 0.08;
      const len = heightPx * (0.34 + (i % 2) * 0.08);
      const endX = topX + Math.cos(ang) * len;
      const endY = topY + Math.sin(ang) * len + len * 0.28;
      const midX = topX + Math.cos(ang) * len * 0.55;
      const midY = topY + Math.sin(ang) * len * 0.45 - 10;

      ctx.strokeStyle = i % 2 === 0 ? '#15803d' : '#22c55e';
      ctx.lineWidth = Math.max(5, heightPx * 0.032);
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();
    }

    // Coconuts
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(topX - 5, topY + 6, 5, 0, Math.PI * 2);
    ctx.arc(topX + 5, topY + 7, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
