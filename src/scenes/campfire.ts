import type { LandscapeScene } from '../types';

interface Star {
  xFrac: number;
  yFrac: number;
  r: number;
  phase: number;
  speed: number;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}

interface Firefly {
  xFrac: number;
  yFrac: number;
  phase: number;
  speed: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  cooldown: number;
}

function lerpRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * c)}, ${Math.round(a[1] + (b[1] - a[1]) * c)}, ${Math.round(a[2] + (b[2] - a[2]) * c)})`;
}

export class CampfireScene implements LandscapeScene {
  public readonly id = 'campfire' as const;
  public readonly name = 'Campfire';
  public readonly icon = '🔥';
  public readonly tagline = 'Crackling hearth flames beneath deepening constellations';

  private width = 1280;
  private height = 720;
  private time = 0;
  private nightProgress = 0.2;

  private stars: Star[] = [];
  private embers: Ember[] = [];
  private fireflies: Firefly[] = [];
  private shootingStar: ShootingStar = {
    active: false,
    x: 0,
    y: 0,
    vx: 420,
    vy: 140,
    age: 0,
    cooldown: 8
  };

  public init(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.reset();
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  public reset(): void {
    this.time = 0;
    this.nightProgress = 0.2;
    this.embers = [];

    this.stars = [];
    for (let i = 0; i < 120; i++) {
      this.stars.push({
        xFrac: Math.random(),
        yFrac: 0.03 + Math.random() * 0.58,
        r: 0.7 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 1.5
      });
    }

    this.fireflies = [];
    for (let i = 0; i < 18; i++) {
      const left = i % 2 === 0;
      this.fireflies.push({
        xFrac: left ? 0.05 + Math.random() * 0.3 : 0.65 + Math.random() * 0.3,
        yFrac: 0.54 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.3
      });
    }

    for (let i = 0; i < 14; i++) {
      this.spawnEmber(Math.random() * 1.8);
    }
  }

  private spawnEmber(initialAge = 0): void {
    const cx = this.width * 0.5;
    const baseY = this.height * 0.83;
    this.embers.push({
      x: cx + (Math.random() - 0.5) * 44,
      y: baseY - 26 - initialAge * 36,
      vx: (Math.random() - 0.5) * 28,
      vy: 42 + Math.random() * 54,
      r: 1.5 + Math.random() * 2.2,
      age: initialAge,
      life: 2.5 + Math.random() * 2.6
    });
  }

  public update(dtSeconds: number, speedMultiplier: number): void {
    const dt = dtSeconds * speedMultiplier;
    this.time += dt;
    this.nightProgress = Math.min(1, this.nightProgress + dt * 0.0024);

    if (this.embers.length < 42 && Math.random() < dt * 11) {
      this.spawnEmber(0);
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.age += dt;
      e.y -= e.vy * dt;
      e.x += (e.vx + Math.sin(this.time * 2.2 + i) * 18) * dt;
      if (e.age >= e.life || e.y < 0) {
        this.embers.splice(i, 1);
      }
    }

    if (!this.shootingStar.active) {
      this.shootingStar.cooldown -= dt;
      if (this.shootingStar.cooldown <= 0) {
        this.shootingStar.active = true;
        this.shootingStar.x = this.width * (0.12 + Math.random() * 0.42);
        this.shootingStar.y = this.height * (0.06 + Math.random() * 0.2);
        this.shootingStar.vx = this.width * 0.38;
        this.shootingStar.vy = this.height * 0.14;
        this.shootingStar.age = 0;
      }
    } else {
      this.shootingStar.age += dt;
      this.shootingStar.x += this.shootingStar.vx * dt;
      this.shootingStar.y += this.shootingStar.vy * dt;
      if (this.shootingStar.age > 0.9) {
        this.shootingStar.active = false;
        this.shootingStar.cooldown = 11 + Math.random() * 14;
      }
    }
  }

  public getNightProgress(): number {
    return this.nightProgress;
  }

  public getEmberCount(): number {
    return this.embers.length;
  }

  public getStatusText(): string {
    const phase = this.nightProgress < 0.45 ? 'Dusk' : this.nightProgress < 0.8 ? 'Evening' : 'Deep Night';
    return `${phase} · ${this.embers.length} embers`;
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const np = this.nightProgress;
    const groundY = h * 0.86;
    const cx = w * 0.5;
    const fireY = groundY - 8;

    // 1. Deepening dusk-to-midnight sky
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, lerpRgb([18, 22, 52], [3, 6, 18], np));
    sky.addColorStop(0.55, lerpRgb([46, 36, 74], [9, 15, 34], np));
    sky.addColorStop(1, lerpRgb([108, 56, 62], [17, 24, 44], np));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Twinkling stars deepening as night settles
    for (const s of this.stars) {
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * s.speed + s.phase));
      const alpha = Math.min(0.95, twinkle * (0.25 + np * 0.75));
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.xFrac * w, s.yFrac * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Smooth shooting star with tapered glowing tail
    if (this.shootingStar.active) {
      const s = this.shootingStar;
      const tailX = s.x - s.vx * 0.14;
      const tailY = s.y - s.vy * 0.14;
      const fade = Math.max(0, 1 - s.age / 0.9);
      const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
      grad.addColorStop(0, `rgba(254, 249, 195, ${fade.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }

    // 4. Warm flickering radial firelight glow across the clearing
    const flicker = 0.9 + 0.1 * Math.sin(this.time * 9.5) + 0.05 * Math.cos(this.time * 17.2);
    const glowR = Math.min(w, h) * 0.56 * flicker;
    const fireGlow = ctx.createRadialGradient(cx, fireY - 24, 10, cx, fireY - 24, glowR);
    fireGlow.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
    fireGlow.addColorStop(0.38, 'rgba(234, 88, 12, 0.14)');
    fireGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = fireGlow;
    ctx.beginPath();
    ctx.arc(cx, fireY - 24, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 5. Framing pine silhouettes on left and right
    const treePositions = [0.05, 0.12, 0.2, 0.27, 0.73, 0.8, 0.88, 0.95];
    for (let i = 0; i < treePositions.length; i++) {
      const tx = treePositions[i] * w;
      const th = h * (0.24 + (i % 3) * 0.07);
      const tw = th * 0.42;
      ctx.fillStyle = '#07131a';
      for (let t = 0; t < 4; t++) {
        const top = groundY - th + t * th * 0.2;
        const bot = top + th * 0.34;
        const hw = tw * (0.3 + t * 0.22);
        ctx.beginPath();
        ctx.moveTo(tx, top);
        ctx.lineTo(tx + hw, bot);
        ctx.lineTo(tx - hw, bot);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 6. Forest floor
    const floor = ctx.createLinearGradient(0, groundY, 0, h);
    floor.addColorStop(0, '#171214');
    floor.addColorStop(1, '#080709');
    ctx.fillStyle = floor;
    ctx.fillRect(0, groundY, w, h - groundY);

    // Warm firelight pool on forest floor
    const floorLight = ctx.createRadialGradient(cx, groundY + 12, 8, cx, groundY + 12, w * 0.28 * flicker);
    floorLight.addColorStop(0, 'rgba(251, 146, 60, 0.28)');
    floorLight.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = floorLight;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 14, w * 0.28 * flicker, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // 7. Crossed logs & stone ring
    const s = Math.min(w, h) * 0.0014;
    ctx.strokeStyle = '#5c2d16';
    ctx.lineWidth = 11 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 46 * s, fireY + 8 * s);
    ctx.lineTo(cx + 38 * s, fireY - 10 * s);
    ctx.moveTo(cx + 46 * s, fireY + 8 * s);
    ctx.lineTo(cx - 38 * s, fireY - 10 * s);
    ctx.stroke();

    // Stone ring
    ctx.fillStyle = '#334155';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 17 * s, fireY + 14 * s + Math.abs(i) * 1.2 * s, 9 * s, 5.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Smooth layered flickering Bezier flames
    const sway = Math.sin(this.time * 4.5) * 10 * s;
    this.drawFlameTongue(ctx, cx, fireY, 34 * s, 92 * s * flicker, sway, 'rgba(234, 88, 12, 0.88)');
    this.drawFlameTongue(ctx, cx - 10 * s, fireY + 2 * s, 22 * s, 68 * s * flicker, sway * 0.8, 'rgba(249, 115, 22, 0.88)');
    this.drawFlameTongue(ctx, cx + 10 * s, fireY + 2 * s, 20 * s, 64 * s * flicker, sway * 1.1, 'rgba(251, 146, 60, 0.86)');
    this.drawFlameTongue(ctx, cx, fireY + 3 * s, 18 * s, 56 * s * flicker, sway * 0.6, 'rgba(253, 224, 71, 0.94)');
    this.drawFlameTongue(ctx, cx, fireY + 5 * s, 9 * s, 28 * s * flicker, sway * 0.3, 'rgba(255, 251, 235, 0.95)');

    // 9. Rising glowing embers
    for (const e of this.embers) {
      const p = e.age / e.life;
      const alpha = Math.max(0, (1 - p) * 0.95);
      ctx.fillStyle = `rgba(253, 186, 116, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    // 10. Pulsing fireflies drifting among the pines
    for (const f of this.fireflies) {
      const pulse = Math.sin(this.time * f.speed + f.phase);
      if (pulse <= 0.15) continue;
      const fx = f.xFrac * w + Math.sin(this.time * 0.65 + f.phase) * 26;
      const fy = f.yFrac * h + Math.cos(this.time * 0.85 + f.phase) * 16;
      const alpha = (pulse - 0.15) * 1.15;
      const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 11);
      fg.addColorStop(0, `rgba(217, 249, 157, ${Math.min(1, alpha).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(190, 242, 100, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawFlameTongue(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    halfW: number,
    heightPx: number,
    sway: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, baseY);
    ctx.bezierCurveTo(
      cx - halfW * 1.05,
      baseY - heightPx * 0.45,
      cx - halfW * 0.3 + sway * 0.6,
      baseY - heightPx * 0.78,
      cx + sway,
      baseY - heightPx
    );
    ctx.bezierCurveTo(
      cx + halfW * 0.3 + sway * 0.6,
      baseY - heightPx * 0.78,
      cx + halfW * 1.05,
      baseY - heightPx * 0.45,
      cx + halfW,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  }
}
