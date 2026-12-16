import type { LandscapeScene } from '../types';

interface Star {
  xFrac: number;
  yFrac: number;
  r: number;
  phase: number;
  speed: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vxDrift: number;
  phase: number;
  depth: number; // 0 = far, 1 = mid, 2 = near bokeh
}

interface SmokePuff {
  x: number;
  y: number;
  r: number;
  age: number;
  life: number;
}

interface PineTree {
  xFrac: number;
  heightFrac: number;
  layer: number; // 0 = back, 1 = front
  tiers: number;
}

const DRIFT_BINS = 128;

export class SnowScene implements LandscapeScene {
  public readonly id = 'snow' as const;
  public readonly name = 'Snow';
  public readonly icon = '❄';
  public readonly tagline = 'Silent winter flakes settling into deep, glowing snowdrifts';

  private width = 1280;
  private height = 720;
  private time = 0;

  private stars: Star[] = [];
  private flakes: Snowflake[] = [];
  private smoke: SmokePuff[] = [];
  private pines: PineTree[] = [];
  private snowDepth: Float32Array = new Float32Array(DRIFT_BINS);
  private roofSnow = 0;
  private smokeTimer = 0;

  public init(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.reset();
  }

  public resize(width: number, height: number): void {
    const oldH = this.height;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    if (oldH > 0) {
      const scale = this.height / oldH;
      for (let i = 0; i < this.snowDepth.length; i++) {
        this.snowDepth[i] *= scale;
      }
    }
    this.syncFlakePopulation();
  }

  public reset(): void {
    this.time = 0;
    this.roofSnow = 0;
    this.smoke = [];
    this.smokeTimer = 0;
    this.snowDepth = new Float32Array(DRIFT_BINS);

    // Subtle initial dusting
    for (let i = 0; i < DRIFT_BINS; i++) {
      const nx = i / (DRIFT_BINS - 1);
      this.snowDepth[i] = this.height * (0.025 + 0.012 * Math.sin(nx * Math.PI * 3.2));
    }

    this.stars = [];
    for (let i = 0; i < 85; i++) {
      this.stars.push({
        xFrac: Math.random(),
        yFrac: 0.03 + Math.random() * 0.44,
        r: 0.7 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 1.4
      });
    }

    this.pines = [];
    const treeCount = 18;
    for (let i = 0; i < treeCount; i++) {
      const frac = (i + 0.25 + Math.random() * 0.5) / treeCount;
      // Leave clearing around cabin at xFrac ~ 0.72
      if (Math.abs(frac - 0.72) < 0.085) continue;
      this.pines.push({
        xFrac: frac,
        heightFrac: 0.14 + Math.random() * 0.13,
        layer: Math.random() < 0.45 ? 0 : 1,
        tiers: 4 + Math.floor(Math.random() * 2)
      });
    }
    this.pines.sort((a, b) => a.layer - b.layer);

    this.flakes = [];
    this.syncFlakePopulation();
  }

  private syncFlakePopulation(): void {
    const target = Math.max(120, Math.min(340, Math.floor((this.width * this.height) / 5200)));
    while (this.flakes.length < target) {
      this.flakes.push(this.createFlake(Math.random() * this.height));
    }
    if (this.flakes.length > target) {
      this.flakes.length = target;
    }
  }

  private createFlake(startY = -8): Snowflake {
    const roll = Math.random();
    const depth = roll < 0.48 ? 0 : roll < 0.84 ? 1 : 2;
    const baseSpeed = this.height * (0.045 + depth * 0.028);
    return {
      x: Math.random() * this.width,
      y: startY,
      r: depth === 0 ? 1.1 + Math.random() * 0.9 : depth === 1 ? 2.0 + Math.random() * 1.5 : 3.6 + Math.random() * 2.6,
      vy: baseSpeed * (0.8 + Math.random() * 0.45),
      vxDrift: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      depth
    };
  }

  public update(dtSeconds: number, speedMultiplier: number): void {
    const dt = dtSeconds * speedMultiplier;
    this.time += dt;

    const maxSnowPx = this.height * 0.46;
    const wind = Math.sin(this.time * 0.16) * 14 + Math.sin(this.time * 0.05) * 7;

    // Gentle snow accumulation over a long unhurried snowfall
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      const sway = Math.sin(this.time * 1.15 + f.phase) * (8 + f.depth * 7);
      f.x += (wind * (0.45 + f.depth * 0.25) + f.vxDrift + sway) * dt;
      f.y += f.vy * dt;

      if (f.x < -10) f.x += this.width + 20;
      if (f.x > this.width + 10) f.x -= this.width + 20;

      const bin = Math.max(0, Math.min(DRIFT_BINS - 1, Math.floor((f.x / this.width) * DRIFT_BINS)));
      const groundY = this.height - this.snowDepth[bin];

      if (f.y >= groundY) {
        if (this.snowDepth[bin] < maxSnowPx) {
          const add = this.height * (0.00018 + f.depth * 0.00011);
          this.snowDepth[bin] += add;
          if (bin > 0) this.snowDepth[bin - 1] += add * 0.45;
          if (bin < DRIFT_BINS - 1) this.snowDepth[bin + 1] += add * 0.45;
        }
        this.roofSnow = Math.min(1, this.roofSnow + 0.00009 * (1 + f.depth));
        this.flakes[i] = this.createFlake(-8 - Math.random() * 24);
      }
    }

    // Smooth drift relaxation for natural pillowy slopes
    const relax = Math.min(0.42, dt * 1.8);
    for (let i = 0; i < DRIFT_BINS - 1; i++) {
      const diff = this.snowDepth[i] - this.snowDepth[i + 1];
      if (Math.abs(diff) > 1.2) {
        const shift = diff * relax * 0.35;
        this.snowDepth[i] -= shift;
        this.snowDepth[i + 1] += shift;
      }
    }

    // Chimney smoke wisps
    this.smokeTimer += dt;
    if (this.smokeTimer >= 0.48) {
      this.smokeTimer = 0;
      const cabinX = this.width * 0.72;
      const cabinScale = Math.min(this.width, this.height) * 0.00115;
      const baseGround = this.height * 0.87;
      this.smoke.push({
        x: cabinX + 34 * cabinScale,
        y: baseGround - 78 * cabinScale,
        r: 5 * cabinScale,
        age: 0,
        life: 4.5 + Math.random() * 2.2
      });
    }

    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const p = this.smoke[i];
      p.age += dt;
      p.y -= this.height * 0.032 * dt;
      p.x += (wind * 0.45 + Math.sin(p.age * 1.8 + i) * 7) * dt;
      p.r += 4.2 * dt;
      if (p.age >= p.life) {
        this.smoke.splice(i, 1);
      }
    }
  }

  public getAverageDepth(): number {
    let sum = 0;
    for (let i = 0; i < this.snowDepth.length; i++) sum += this.snowDepth[i];
    return sum / this.snowDepth.length;
  }

  public getStatusText(): string {
    const maxSnowPx = this.height * 0.46;
    const pct = Math.min(100, Math.round((this.getAverageDepth() / Math.max(1, maxSnowPx)) * 100));
    const phase =
      pct < 18 ? 'First Flurries' : pct < 45 ? 'Soft Blanket' : pct < 78 ? 'Deep Drifts' : 'Winter Stillness';
    return `${phase} · ${pct}%`;
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // 1. Deep nocturnal winter sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#040814');
    sky.addColorStop(0.45, '#0b162c');
    sky.addColorStop(0.82, '#172847');
    sky.addColorStop(1, '#1e3356');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft winter aurora veil high in the sky
    ctx.save();
    const auroraY = h * 0.22;
    const auroraGrad = ctx.createLinearGradient(w * 0.15, auroraY - h * 0.12, w * 0.85, auroraY + h * 0.14);
    auroraGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    auroraGrad.addColorStop(0.35, 'rgba(45, 212, 191, 0.065)');
    auroraGrad.addColorStop(0.65, 'rgba(129, 140, 248, 0.06)');
    auroraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(0, auroraY);
    for (let x = 0; x <= w; x += w / 18) {
      const wave = Math.sin(x * 0.004 + this.time * 0.22) * h * 0.045 + Math.cos(x * 0.009 - this.time * 0.14) * h * 0.025;
      ctx.lineTo(x, auroraY + wave);
    }
    ctx.lineTo(w, auroraY + h * 0.18);
    ctx.lineTo(0, auroraY + h * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Twinkling starfield
    for (const s of this.stars) {
      const alpha = 0.22 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * s.speed + s.phase));
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.xFrac * w, s.yFrac * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Crescent moon with soft halo
    const moonX = w * 0.17;
    const moonY = h * 0.17;
    const moonR = Math.max(18, Math.min(w, h) * 0.036);
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 4.4);
    halo.addColorStop(0, 'rgba(254, 243, 199, 0.24)');
    halo.addColorStop(0.45, 'rgba(186, 230, 253, 0.08)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#081124';
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.36, moonY - moonR * 0.14, moonR * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // 4. Layered distant mountains
    this.drawMountainRange(ctx, w, h, 0.72, 0.17, 1.2, '#0f1e38', '#1e3a5f');
    this.drawMountainRange(ctx, w, h, 0.78, 0.11, 2.7, '#152744', '#264166');

    // 5. Evergreen pine forest (with progressive snow frosting)
    const baseGround = h * 0.87;
    for (const tree of this.pines) {
      const tx = tree.xFrac * w;
      const th = tree.heightFrac * h;
      const tw = th * 0.44;
      const ty = baseGround + (tree.layer === 0 ? -h * 0.03 : h * 0.015);
      const bodyColor = tree.layer === 0 ? '#0d2230' : '#13313d';
      const trunkColor = '#2a1d17';

      ctx.fillStyle = trunkColor;
      ctx.fillRect(tx - tw * 0.07, ty - th * 0.16, tw * 0.14, th * 0.18);

      for (let t = 0; t < tree.tiers; t++) {
        const frac = t / tree.tiers;
        const tierTop = ty - th + frac * th * 0.56;
        const tierBottom = tierTop + th * 0.38;
        const halfW = tw * (0.28 + frac * 0.44);

        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.moveTo(tx, tierTop);
        ctx.quadraticCurveTo(tx + halfW * 0.55, tierBottom - th * 0.05, tx + halfW, tierBottom);
        ctx.quadraticCurveTo(tx, tierBottom - th * 0.04, tx - halfW, tierBottom);
        ctx.quadraticCurveTo(tx - halfW * 0.55, tierBottom - th * 0.05, tx, tierTop);
        ctx.closePath();
        ctx.fill();

        // Gradual snow dusting on boughs as snowfall deepens
        if (this.roofSnow > 0.12) {
          const frostAlpha = Math.min(0.88, (this.roofSnow - 0.12) * 1.1) * (tree.layer === 0 ? 0.6 : 0.92);
          ctx.fillStyle = `rgba(226, 238, 250, ${frostAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(tx, tierTop);
          ctx.lineTo(tx + halfW * 0.68, tierTop + (tierBottom - tierTop) * 0.42);
          ctx.quadraticCurveTo(tx, tierTop + (tierBottom - tierTop) * 0.25, tx - halfW * 0.68, tierTop + (tierBottom - tierTop) * 0.42);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 6. Chimney smoke puffs (behind/above cabin)
    for (const p of this.smoke) {
      const progress = p.age / p.life;
      const alpha = Math.max(0, (1 - progress) * 0.28);
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(203, 213, 225, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Cozy glowing winter cabin
    this.drawCabin(ctx, w * 0.72, baseGround + h * 0.01, Math.min(w, h) * 0.00115);

    // 8. Smooth accumulating snowdrifts
    this.drawSnowDrifts(ctx, w, h);

    // 9. Layered falling snowflakes
    for (const f of this.flakes) {
      const bin = Math.max(0, Math.min(DRIFT_BINS - 1, Math.floor((f.x / w) * DRIFT_BINS)));
      const groundY = h - this.snowDepth[bin];
      if (f.y < -12 || f.y > groundY + 4) continue;

      if (f.depth === 2) {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        g.addColorStop(0.55, 'rgba(226, 232, 240, 0.45)');
        g.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = f.depth === 0 ? 'rgba(226, 232, 240, 0.45)' : 'rgba(241, 245, 249, 0.78)';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawMountainRange(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    baseYFrac: number,
    ampFrac: number,
    seed: number,
    fillBottom: string,
    fillTop: string
  ): void {
    const grad = ctx.createLinearGradient(0, h * (baseYFrac - ampFrac), 0, h);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, fillBottom);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const nx = i / steps;
      const ridge =
        Math.sin(nx * 6.4 + seed) * 0.5 +
        Math.sin(nx * 13.7 + seed * 1.9) * 0.3 +
        Math.cos(nx * 24.0 + seed * 0.7) * 0.16;
      const y = h * baseYFrac - Math.max(0, ridge + 0.55) * h * ampFrac;
      ctx.lineTo(nx * w, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawCabin(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
    const bw = 92 * s;
    const bh = 48 * s;

    // Warm golden ambient glow cast around cabin
    const flicker = 0.88 + 0.12 * Math.sin(this.time * 4.2);
    const warmGlow = ctx.createRadialGradient(cx, cy - bh * 0.4, 4 * s, cx, cy - bh * 0.2, 130 * s);
    warmGlow.addColorStop(0, `rgba(251, 191, 36, ${(0.24 * flicker).toFixed(3)})`);
    warmGlow.addColorStop(0.5, `rgba(245, 158, 11, ${(0.08 * flicker).toFixed(3)})`);
    warmGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = warmGlow;
    ctx.beginPath();
    ctx.arc(cx, cy - bh * 0.2, 130 * s, 0, Math.PI * 2);
    ctx.fill();

    // Chimney
    ctx.fillStyle = '#3b2b26';
    ctx.fillRect(cx + 26 * s, cy - bh - 34 * s, 14 * s, 32 * s);

    // Timber walls
    ctx.fillStyle = '#3f291e';
    ctx.fillRect(cx - bw / 2, cy - bh, bw, bh);

    // Glowing multipane window
    const winW = 24 * s;
    const winH = 20 * s;
    const winX = cx - winW / 2;
    const winY = cy - bh * 0.68;
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.92 * flicker).toFixed(3)})`;
    ctx.fillRect(winX, winY, winW, winH);

    // Window panes
    ctx.strokeStyle = '#3f291e';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.moveTo(winX, winY + winH / 2);
    ctx.lineTo(winX + winW, winY + winH / 2);
    ctx.stroke();

    // Pitched roof
    ctx.fillStyle = '#241813';
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.62, cy - bh + 2 * s);
    ctx.lineTo(cx, cy - bh - 38 * s);
    ctx.lineTo(cx + bw * 0.62, cy - bh + 2 * s);
    ctx.closePath();
    ctx.fill();

    // Accumulating pillowy roof snow
    if (this.roofSnow > 0.05) {
      const thickness = (3 + this.roofSnow * 11) * s;
      ctx.fillStyle = '#eef6ff';
      ctx.beginPath();
      ctx.moveTo(cx - bw * 0.64, cy - bh + 2 * s);
      ctx.lineTo(cx, cy - bh - 38 * s - thickness * 0.7);
      ctx.lineTo(cx + bw * 0.64, cy - bh + 2 * s);
      ctx.lineTo(cx + bw * 0.56, cy - bh + 5 * s);
      ctx.lineTo(cx, cy - bh - 34 * s + thickness * 0.25);
      ctx.lineTo(cx - bw * 0.56, cy - bh + 5 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawSnowDrifts(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const grad = ctx.createLinearGradient(0, h * 0.52, 0, h);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.35, '#dce8f5');
    grad.addColorStop(1, '#9fb6cf');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h);

    const stepX = w / (DRIFT_BINS - 1);
    const firstY = h - this.snowDepth[0];
    ctx.lineTo(0, firstY);

    for (let i = 0; i < DRIFT_BINS - 1; i++) {
      const x0 = i * stepX;
      const y0 = h - this.snowDepth[i];
      const x1 = (i + 1) * stepX;
      const y1 = h - this.snowDepth[i + 1];
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      ctx.quadraticCurveTo(x0, y0, mx, my);
    }

    ctx.lineTo(w, h - this.snowDepth[DRIFT_BINS - 1]);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Soft glowing moonlight crest along top edge of snowdrift
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, firstY);
    for (let i = 0; i < DRIFT_BINS - 1; i++) {
      const x0 = i * stepX;
      const y0 = h - this.snowDepth[i];
      const x1 = (i + 1) * stepX;
      const y1 = h - this.snowDepth[i + 1];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
    }
    ctx.stroke();
  }
}
