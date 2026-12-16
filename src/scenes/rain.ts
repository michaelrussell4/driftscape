import type { LandscapeScene } from '../types';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  vy: number;
  vx: number;
  alpha: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxR: number;
}

interface Building {
  xFrac: number;
  wFrac: number;
  hFrac: number;
  shade: string;
  windows: { rx: number; ry: number; lit: boolean; color: string }[];
}

const PUDDLE_BINS = 96;

export class RainScene implements LandscapeScene {
  public readonly id = 'rain' as const;
  public readonly name = 'Rain';
  public readonly icon = '🌧';
  public readonly tagline = 'Midnight rainfall mirroring city glow in expanding puddles';

  private width = 1280;
  private height = 720;
  private time = 0;

  private drops: RainDrop[] = [];
  private ripples: Ripple[] = [];
  private buildings: Building[] = [];
  private puddleLevel: Float32Array = new Float32Array(PUDDLE_BINS);

  public init(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.reset();
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.syncDropCount();
  }

  public reset(): void {
    this.time = 0;
    this.ripples = [];
    this.puddleLevel = new Float32Array(PUDDLE_BINS);
    for (let i = 0; i < PUDDLE_BINS; i++) {
      this.puddleLevel[i] = Math.max(0, Math.sin(i * 0.25) * 0.08);
    }

    this.buildings = [];
    let cursor = 0.01;
    const shades = ['#0c1426', '#101a30', '#14203a'];
    while (cursor < 0.96) {
      const wFrac = 0.055 + Math.random() * 0.065;
      const hFrac = 0.22 + Math.random() * 0.34;
      const cols = Math.max(3, Math.floor(wFrac * 65));
      const rows = Math.max(4, Math.floor(hFrac * 36));
      const windows: { rx: number; ry: number; lit: boolean; color: string }[] = [];

      for (let ry = 1; ry < rows - 1; ry += 2) {
        for (let rx = 1; rx < cols - 1; rx += 2) {
          windows.push({
            rx: (rx + 0.5) / cols,
            ry: (ry + 0.5) / rows,
            lit: Math.random() < 0.34,
            color: Math.random() < 0.82 ? '#fde68a' : '#7dd3fc'
          });
        }
      }

      this.buildings.push({
        xFrac: cursor,
        wFrac,
        hFrac,
        shade: shades[Math.floor(Math.random() * shades.length)],
        windows
      });
      cursor += wFrac + 0.008 + Math.random() * 0.016;
    }

    this.drops = [];
    this.syncDropCount();
  }

  private syncDropCount(): void {
    const target = Math.max(140, Math.min(360, Math.floor((this.width * this.height) / 4600)));
    while (this.drops.length < target) {
      this.drops.push(this.createDrop(Math.random() * this.height));
    }
    if (this.drops.length > target) {
      this.drops.length = target;
    }
  }

  private createDrop(startY = -20): RainDrop {
    const near = Math.random() > 0.45;
    return {
      x: Math.random() * this.width,
      y: startY,
      len: near ? 16 + Math.random() * 14 : 9 + Math.random() * 8,
      vy: near ? this.height * (0.95 + Math.random() * 0.35) : this.height * (0.62 + Math.random() * 0.22),
      vx: -this.width * (near ? 0.11 : 0.07),
      alpha: near ? 0.42 : 0.2
    };
  }

  public update(dtSeconds: number, speedMultiplier: number): void {
    const dt = dtSeconds * speedMultiplier;
    this.time += dt;

    const streetY = this.height * 0.8;

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      if (d.x < -20) d.x += this.width + 40;
      if (d.x > this.width + 20) d.x -= this.width + 40;

      if (d.y >= streetY) {
        const bin = Math.max(0, Math.min(PUDDLE_BINS - 1, Math.floor((d.x / this.width) * PUDDLE_BINS)));
        this.puddleLevel[bin] = Math.min(1, this.puddleLevel[bin] + 0.0045);
        if (bin > 0) this.puddleLevel[bin - 1] = Math.min(1, this.puddleLevel[bin - 1] + 0.0022);
        if (bin < PUDDLE_BINS - 1) this.puddleLevel[bin + 1] = Math.min(1, this.puddleLevel[bin + 1] + 0.0022);

        if (this.ripples.length < 44 && Math.random() < 0.28) {
          this.ripples.push({
            x: d.x,
            y: streetY + Math.random() * (this.height - streetY - 6),
            age: 0,
            maxAge: 0.9 + Math.random() * 0.65,
            maxR: 18 + Math.random() * 24
          });
        }
        this.drops[i] = this.createDrop(-20 - Math.random() * 40);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age >= this.ripples[i].maxAge) {
        this.ripples.splice(i, 1);
      }
    }
  }

  public getPuddleCoverage(): number {
    let sum = 0;
    for (let i = 0; i < this.puddleLevel.length; i++) sum += this.puddleLevel[i];
    return sum / this.puddleLevel.length;
  }

  public getStatusText(): string {
    const pct = Math.round(this.getPuddleCoverage() * 100);
    return `Puddles ${pct}% · ${this.ripples.length} ripples`;
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const streetY = h * 0.8;
    const coverage = this.getPuddleCoverage();

    // 1. Moody midnight rainy sky
    const sky = ctx.createLinearGradient(0, 0, 0, streetY);
    sky.addColorStop(0, '#050914');
    sky.addColorStop(0.55, '#0f172a');
    sky.addColorStop(1, '#1e293b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, streetY);

    // Soft atmospheric city haze near horizon
    const haze = ctx.createLinearGradient(0, streetY - h * 0.22, 0, streetY);
    haze.addColorStop(0, 'rgba(56, 189, 248, 0)');
    haze.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, streetY - h * 0.22, w, h * 0.22);

    // 2. Wet dark street pavement
    const street = ctx.createLinearGradient(0, streetY, 0, h);
    street.addColorStop(0, '#0f172a');
    street.addColorStop(1, '#060a14');
    ctx.fillStyle = street;
    ctx.fillRect(0, streetY, w, h - streetY);

    // 3. Skyline buildings + glowing windows + wet reflections in puddles
    for (const b of this.buildings) {
      const bx = b.xFrac * w;
      const bw = b.wFrac * w;
      const bh = b.hFrac * h;
      const topY = streetY - bh;

      ctx.fillStyle = b.shade;
      ctx.fillRect(bx, topY, bw, bh);

      for (const win of b.windows) {
        if (!win.lit) continue;
        const wx = bx + win.rx * bw;
        const wy = topY + win.ry * bh;
        const winW = Math.max(3, bw * 0.09);
        const winH = Math.max(4, bh * 0.03);

        ctx.fillStyle = win.color;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(wx - winW * 0.5, wy - winH * 0.5, winW, winH);
        ctx.globalAlpha = 1;

        // Soft vertical shimmer reflection on wet street puddles
        const bin = Math.max(0, Math.min(PUDDLE_BINS - 1, Math.floor((wx / w) * PUDDLE_BINS)));
        const puddleHere = this.puddleLevel[bin];
        if (puddleHere > 0.12) {
          const refY = streetY + (streetY - wy) * 0.35;
          if (refY < h) {
            const shimmer = Math.sin(this.time * 3.2 + wx * 0.05) * 3;
            ctx.fillStyle = win.color;
            ctx.globalAlpha = puddleHere * 0.22;
            ctx.fillRect(wx - winW * 0.7 + shimmer, refY, winW * 1.4, winH * 2.4);
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    // 4. Glossy expanding puddle sheen across street
    const binW = w / PUDDLE_BINS;
    for (let i = 0; i < PUDDLE_BINS; i++) {
      const lv = this.puddleLevel[i];
      if (lv < 0.08) continue;
      ctx.fillStyle = `rgba(56, 189, 248, ${(lv * 0.14).toFixed(3)})`;
      ctx.fillRect(i * binW, streetY, binW + 1, (h - streetY) * (0.3 + lv * 0.7));
    }

    // Horizon wet street edge line
    ctx.fillStyle = `rgba(148, 163, 184, ${(0.12 + coverage * 0.18).toFixed(3)})`;
    ctx.fillRect(0, streetY, w, 1.5);

    // 5. Expanding concentric elliptical water ripples
    for (const r of this.ripples) {
      const p = r.age / r.maxAge;
      const rad = 2 + p * r.maxR;
      const alpha = (1 - p) * 0.65;
      ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 6. Diagonal falling rain streaks
    ctx.lineCap = 'round';
    for (const d of this.drops) {
      if (d.y > streetY + 10) continue;
      ctx.strokeStyle = `rgba(147, 197, 253, ${d.alpha.toFixed(3)})`;
      ctx.lineWidth = d.alpha > 0.3 ? 1.3 : 0.9;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.vx * 0.024, d.y + d.len);
      ctx.stroke();
    }
  }
}
