import type { LandscapeScene } from '../types';

type PlantKind = 'grass' | 'wildflower' | 'fern' | 'reed';

interface Plant {
  xFrac: number;
  kind: PlantKind;
  growth: number; // 0 -> 1
  delay: number;
  growthRate: number;
  maxHeightFrac: number;
  bloomColor: string;
  petalCount: number;
  phase: number;
  lean: number;
}

interface TreeBranch {
  angleOffset: number;
  lengthRatio: number;
  children: TreeBranch[];
  hasBlossom: boolean;
}

interface GrowingTree {
  xFrac: number;
  growth: number; // 0 -> 1
  delay: number;
  growthRate: number;
  maxHeightFrac: number;
  blossomColor: string;
  leafHue: string;
  phase: number;
  rootBranch: TreeBranch;
}

interface Drifter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  isPetal: boolean;
  color: string;
}

interface Butterfly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
  threshold: number;
}

interface Cloud {
  x: number;
  yFrac: number;
  scale: number;
  speed: number;
}

const FLOWER_COLORS = ['#f472b6', '#fbbf24', '#c084fc', '#fb7185', '#38bdf8', '#fde047'];
const BLOSSOM_COLORS = ['#fbcfe8', '#f9a8d4', '#fef08a', '#fecdd3'];

function createBranchTree(depth: number): TreeBranch {
  const children: TreeBranch[] = [];
  if (depth > 0) {
    const count = depth === 4 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const spread = count === 3 ? (i - 1) * 0.42 : (i === 0 ? -0.38 : 0.38);
      children.push({
        angleOffset: spread + (Math.random() - 0.5) * 0.18,
        lengthRatio: 0.64 + Math.random() * 0.14,
        children: createBranchTree(depth - 1).children,
        hasBlossom: Math.random() < 0.65
      });
    }
  }
  return {
    angleOffset: (Math.random() - 0.5) * 0.08,
    lengthRatio: 1,
    children,
    hasBlossom: false
  };
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * c);
  const g = Math.round(a[1] + (b[1] - a[1]) * c);
  const bl = Math.round(a[2] + (b[2] - a[2]) * c);
  return `rgb(${r}, ${g}, ${bl})`;
}

export class SpringScene implements LandscapeScene {
  public readonly id = 'spring' as const;
  public readonly name = 'Spring';
  public readonly icon = '🌱';
  public readonly tagline = 'Seeds sprouting into lush meadows, wildflowers, and blossoming trees';

  private width = 1280;
  private height = 720;
  private time = 0;

  private plants: Plant[] = [];
  private trees: GrowingTree[] = [];
  private drifters: Drifter[] = [];
  private butterflies: Butterfly[] = [];
  private clouds: Cloud[] = [];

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
    this.plants = [];

    // 96 multi-wave plants so the meadow gradually fills with lush, swaying greenery and wildflowers
    const totalPlants = 96;
    for (let i = 0; i < totalPlants; i++) {
      const r = Math.random();
      const kind: PlantKind = r < 0.42 ? 'grass' : r < 0.72 ? 'wildflower' : r < 0.87 ? 'fern' : 'reed';
      const wave = Math.random();
      const isEarly = wave < 0.26;
      const delay = isEarly ? Math.random() * 6 : wave < 0.65 ? 16 + Math.random() * 80 : 85 + Math.random() * 150;
      const growthRate = isEarly ? 0.0058 + Math.random() * 0.0022 : 0.002 + Math.random() * 0.0024;
      const maxHeightFrac =
        kind === 'grass'
          ? 0.06 + Math.random() * 0.09
          : kind === 'wildflower'
            ? 0.1 + Math.random() * 0.14
            : kind === 'fern'
              ? 0.11 + Math.random() * 0.12
              : 0.16 + Math.random() * 0.16;

      this.plants.push({
        xFrac: (i + 0.1 + Math.random() * 0.8) / totalPlants,
        kind,
        growth: isEarly ? Math.random() * 0.05 : 0,
        delay,
        growthRate,
        maxHeightFrac,
        bloomColor: FLOWER_COLORS[Math.floor(Math.random() * FLOWER_COLORS.length)],
        petalCount: 5 + Math.floor(Math.random() * 3),
        phase: Math.random() * Math.PI * 2,
        lean: (Math.random() - 0.5) * 0.25
      });
    }

    // 4 procedural recursive blossom trees that grow tall and lush over several minutes
    const slots = [0.16, 0.39, 0.65, 0.85];
    this.trees = slots.map((slot, idx) => ({
      xFrac: slot + (Math.random() - 0.5) * 0.05,
      growth: 0,
      delay: 10 + idx * 24 + Math.random() * 16,
      growthRate: 0.0015 + Math.random() * 0.0008,
      maxHeightFrac: 0.46 + Math.random() * 0.16,
      blossomColor: BLOSSOM_COLORS[idx % BLOSSOM_COLORS.length],
      leafHue: idx % 2 === 0 ? '#22c55e' : '#16a34a',
      phase: Math.random() * Math.PI * 2,
      rootBranch: createBranchTree(4)
    }));

    this.drifters = [];
    for (let i = 0; i < 48; i++) {
      const isPetal = i % 3 === 0;
      this.drifters.push({
        x: Math.random() * this.width,
        y: this.height * (0.15 + Math.random() * 0.72),
        vx: 10 + Math.random() * 18,
        vy: isPetal ? 8 + Math.random() * 12 : (Math.random() - 0.5) * 8,
        r: isPetal ? 3.2 + Math.random() * 2.2 : 1.4 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        isPetal,
        color: BLOSSOM_COLORS[i % BLOSSOM_COLORS.length]
      });
    }

    this.butterflies = [
      { x: this.width * 0.25, y: this.height * 0.58, vx: 34, vy: 0, phase: 0, color: '#fbbf24', threshold: 0.2 },
      { x: this.width * 0.72, y: this.height * 0.52, vx: -28, vy: 0, phase: 2.1, color: '#f472b6', threshold: 0.38 },
      { x: this.width * 0.48, y: this.height * 0.44, vx: 26, vy: 0, phase: 4.0, color: '#38bdf8', threshold: 0.62 },
      { x: this.width * 0.8, y: this.height * 0.38, vx: -32, vy: 0, phase: 1.2, color: '#c084fc', threshold: 0.8 }
    ];

    this.clouds = [
      { x: this.width * 0.15, yFrac: 0.14, scale: 1.1, speed: 7 },
      { x: this.width * 0.52, yFrac: 0.1, scale: 0.85, speed: 5 },
      { x: this.width * 0.82, yFrac: 0.2, scale: 1.0, speed: 6.2 }
    ];
  }

  public update(dtSeconds: number, speedMultiplier: number): void {
    const dt = dtSeconds * speedMultiplier;
    this.time += dt;

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > this.width + 180) c.x = -180;
    }

    for (const p of this.plants) {
      if (this.time >= p.delay && p.growth < 1) {
        p.growth = Math.min(1, p.growth + p.growthRate * dt);
      }
    }

    for (const t of this.trees) {
      if (this.time >= t.delay && t.growth < 1) {
        t.growth = Math.min(1, t.growth + t.growthRate * dt);
      }
    }

    for (const d of this.drifters) {
      d.x += (d.vx + Math.sin(this.time * 0.9 + d.phase) * 10) * dt;
      d.y += (d.vy + Math.cos(this.time * 1.1 + d.phase) * 7) * dt;
      if (d.x > this.width + 12) d.x = -12;
      if (d.y > this.height * 0.92) d.y = this.height * 0.18;
      if (d.y < this.height * 0.12) d.y = this.height * 0.85;
    }

    for (const b of this.butterflies) {
      b.x += b.vx * dt;
      b.y += Math.sin(this.time * 2.4 + b.phase) * 26 * dt;
      if (b.x < 30 || b.x > this.width - 30) b.vx = -b.vx;
      if (b.y < this.height * 0.22) b.y = this.height * 0.22;
      if (b.y > this.height * 0.78) b.y = this.height * 0.78;
    }
  }

  public getAverageGrowth(): number {
    const total = this.plants.length + this.trees.length * 5;
    if (total === 0) return 0;
    let sum = 0;
    for (const p of this.plants) sum += p.growth;
    for (const t of this.trees) sum += t.growth * 5;
    return sum / total;
  }

  public getBloomCount(): number {
    let count = 0;
    for (const p of this.plants) {
      if (p.kind === 'wildflower' && p.growth >= 0.85) count++;
    }
    for (const t of this.trees) {
      if (t.growth >= 0.75) count += 4;
    }
    return count;
  }

  public getStatusText(): string {
    const avg = this.getAverageGrowth();
    const pct = Math.round(avg * 100);
    const blooms = this.getBloomCount();
    const phase =
      avg < 0.15
        ? 'First Seeds'
        : avg < 0.38
          ? 'Early Sprouts'
          : avg < 0.65
            ? 'Lush Meadow'
            : avg < 0.88
              ? 'Rising Canopy'
              : 'Full Spring';
    return `${phase} ${pct}% · ${blooms} blooms`;
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const maturity = this.getAverageGrowth();

    // 1. Soft sunlit sky gradient that warms gently as spring deepens
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.85);
    sky.addColorStop(0, lerpColor([30, 58, 95], [56, 132, 198], maturity));
    sky.addColorStop(0.55, lerpColor([86, 130, 168], [134, 197, 232], maturity));
    sky.addColorStop(1, lerpColor([194, 214, 212], [220, 245, 224], maturity));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Warm glowing sun + gentle rays
    const sunX = w * 0.82;
    const sunY = h * 0.16;
    const sunR = Math.max(22, Math.min(w, h) * 0.042);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 6.5);
    sunGlow.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
    sunGlow.addColorStop(0.3, 'rgba(253, 224, 71, 0.24)');
    sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft drifting clouds
    for (const c of this.clouds) {
      this.drawCloud(ctx, c.x, c.yFrac * h, c.scale * Math.min(w, h) * 0.0011);
    }

    // 4. Rolling parallax hills that turn from quiet early-spring sage to deep verdant green
    this.drawHill(
      ctx,
      w,
      h,
      0.72 - maturity * 0.03,
      0.06,
      0.6,
      lerpColor([64, 92, 82], [34, 118, 68], maturity),
      lerpColor([48, 72, 65], [22, 92, 52], maturity)
    );
    this.drawHill(
      ctx,
      w,
      h,
      0.8 - maturity * 0.03,
      0.055,
      2.3,
      lerpColor([72, 102, 74], [38, 145, 72], maturity),
      lerpColor([52, 78, 56], [24, 108, 54], maturity)
    );

    // 5. Procedural growing blossom trees
    const groundY = h * 0.89;
    for (const t of this.trees) {
      if (t.growth <= 0.01) continue;
      this.drawGrowingTree(ctx, t, w, h, groundY);
    }

    // 6. Foreground fertile meadow floor
    const floorGrad = ctx.createLinearGradient(0, groundY - 16, 0, h);
    floorGrad.addColorStop(0, lerpColor([92, 78, 58], [34, 134, 62], maturity));
    floorGrad.addColorStop(1, lerpColor([62, 48, 34], [18, 84, 42], maturity));
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, groundY);
    for (let x = 0; x <= w; x += w / 24) {
      ctx.lineTo(x, groundY + Math.sin(x * 0.006) * 8);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 7. Swaying foreground meadow plants
    for (const p of this.plants) {
      if (p.growth <= 0.01) continue;
      this.drawPlant(ctx, p, w, h, groundY);
    }

    // 8. Sunlit pollen motes and drifting blossom petals
    for (const d of this.drifters) {
      if (d.isPetal && maturity < 0.52) continue;
      const alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(this.time * 2 + d.phase));
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(this.time * 1.4 + d.phase);
      if (d.isPetal) {
        ctx.fillStyle = d.color;
        ctx.globalAlpha = alpha * 0.88;
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r * 1.3, d.r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(254, 249, 195, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. Animated fluttering butterflies
    for (const b of this.butterflies) {
      if (maturity < b.threshold) continue;
      this.drawButterfly(ctx, b);
    }
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 28 * s, 0, Math.PI * 2);
    ctx.arc(x + 26 * s, y - 10 * s, 34 * s, 0, Math.PI * 2);
    ctx.arc(x + 58 * s, y - 4 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 28 * s, y + 8 * s, 28 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawHill(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    yFrac: number,
    ampFrac: number,
    seed: number,
    topColor: string,
    bottomColor: string
  ): void {
    const grad = ctx.createLinearGradient(0, h * (yFrac - ampFrac), 0, h);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 36; i++) {
      const nx = i / 36;
      const wave = Math.sin(nx * 4.8 + seed) * 0.6 + Math.cos(nx * 9.2 + seed * 1.4) * 0.35;
      ctx.lineTo(nx * w, h * yFrac + wave * h * ampFrac);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawGrowingTree(
    ctx: CanvasRenderingContext2D,
    tree: GrowingTree,
    w: number,
    h: number,
    groundY: number
  ): void {
    const tx = tree.xFrac * w;
    const baseY = groundY + Math.sin(tx * 0.006) * 8 + 4;
    const trunkLen = h * tree.maxHeightFrac * 0.36 * Math.min(1, tree.growth * 1.35);
    const trunkWidth = Math.max(2, Math.min(w, h) * 0.018 * tree.growth);
    const breeze = Math.sin(this.time * 0.9 + tree.phase) * 0.035;

    const drawBranch = (
      x: number,
      y: number,
      len: number,
      angle: number,
      width: number,
      branch: TreeBranch,
      depth: number,
      growthBudget: number
    ) => {
      if (growthBudget <= 0.02 || len < 2) return;
      const segFactor = Math.min(1, growthBudget);
      const actualLen = len * segFactor;
      const swayAngle = angle + breeze * (5 - depth) * 0.35;
      const endX = x + Math.sin(swayAngle) * actualLen;
      const endY = y - Math.cos(swayAngle) * actualLen;

      ctx.strokeStyle = depth >= 3 ? '#5c3d28' : '#6b472f';
      ctx.lineWidth = Math.max(1.2, width * segFactor);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        (x + endX) * 0.5 + Math.cos(swayAngle) * actualLen * 0.08,
        (y + endY) * 0.5,
        endX,
        endY
      );
      ctx.stroke();

      // Leafy canopy clusters on upper branches once tree grows past sapling
      if (depth <= 2 && tree.growth > 0.28) {
        const leafScale = Math.min(1, (tree.growth - 0.25) / 0.65);
        const clusterR = (12 + (2 - depth) * 8) * leafScale * (Math.min(w, h) / 720);
        ctx.fillStyle = depth === 0 ? '#4ade80' : tree.leafHue;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(endX, endY, clusterR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Spring blossoms appear in late growth stage
        if (branch.hasBlossom && tree.growth > 0.68) {
          const bAlpha = Math.min(0.95, (tree.growth - 0.68) / 0.25);
          ctx.fillStyle = tree.blossomColor;
          ctx.globalAlpha = bAlpha;
          ctx.beginPath();
          ctx.arc(endX + clusterR * 0.3, endY - clusterR * 0.2, clusterR * 0.38, 0, Math.PI * 2);
          ctx.arc(endX - clusterR * 0.35, endY + clusterR * 0.15, clusterR * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      if (growthBudget > 0.32 && branch.children.length > 0) {
        const childBudget = (growthBudget - 0.24) * 1.15;
        for (const child of branch.children) {
          drawBranch(
            endX,
            endY,
            len * child.lengthRatio,
            swayAngle + child.angleOffset,
            width * 0.68,
            child,
            depth - 1,
            childBudget
          );
        }
      }
    };

    drawBranch(tx, baseY, trunkLen, tree.rootBranch.angleOffset, trunkWidth, tree.rootBranch, 4, tree.growth * 1.45);
  }

  private drawPlant(
    ctx: CanvasRenderingContext2D,
    p: Plant,
    w: number,
    h: number,
    groundY: number
  ): void {
    const x = p.xFrac * w;
    const baseY = groundY + Math.sin(x * 0.006) * 8 + 4;
    const maxH = p.maxHeightFrac * h;
    const curH = maxH * p.growth;
    const sway = Math.sin(this.time * 1.4 + p.phase + x * 0.008) * (curH * 0.16);
    const tipX = x + sway + p.lean * curH * 0.5;
    const tipY = baseY - curH;

    if (p.growth < 0.08) {
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(x, baseY - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.strokeStyle = p.kind === 'grass' ? '#4ade80' : '#22c55e';
    ctx.lineWidth = p.kind === 'reed' ? 2.6 : 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.35, baseY - curH * 0.55, tipX, tipY);
    ctx.stroke();

    if (p.kind === 'fern' && p.growth > 0.3) {
      const pairs = Math.floor(4 + p.growth * 5);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.4;
      for (let i = 1; i <= pairs; i++) {
        const t = i / (pairs + 1);
        const fx = x + sway * t * 0.8 + p.lean * curH * 0.4 * t;
        const fy = baseY - curH * t;
        const frondLen = (1 - t * 0.55) * curH * 0.26;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx - frondLen, fy - frondLen * 0.35);
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + frondLen, fy - frondLen * 0.35);
        ctx.stroke();
      }
    } else if (p.kind === 'reed' && p.growth > 0.65) {
      ctx.fillStyle = '#854d0e';
      ctx.beginPath();
      ctx.ellipse(tipX, tipY + 6, 3.2, 11 * p.growth, 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'wildflower') {
      // Side leaves
      if (p.growth > 0.38) {
        const midX = x + sway * 0.35;
        const midY = baseY - curH * 0.48;
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(midX - 6, midY, 7, 3, -0.5, 0, Math.PI * 2);
        ctx.ellipse(midX + 6, midY, 7, 3, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Bud or blooming flower
      if (p.growth >= 0.85) {
        const bloomR = 4.2 + (p.growth - 0.85) * 18;
        ctx.fillStyle = p.bloomColor;
        for (let k = 0; k < p.petalCount; k++) {
          const ang = (k / p.petalCount) * Math.PI * 2 + this.time * 0.15;
          ctx.beginPath();
          ctx.ellipse(
            tipX + Math.cos(ang) * bloomR * 0.72,
            tipY + Math.sin(ang) * bloomR * 0.72,
            bloomR * 0.58,
            bloomR * 0.36,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(tipX, tipY, bloomR * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.growth > 0.5) {
        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawButterfly(ctx: CanvasRenderingContext2D, b: Butterfly): void {
    const flap = Math.abs(Math.sin(this.time * 9 + b.phase));
    const wingW = 7 * (0.25 + flap * 0.75);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(-wingW * 0.7, -2, wingW, 5, -0.35, 0, Math.PI * 2);
    ctx.ellipse(wingW * 0.7, -2, wingW, 5, 0.35, 0, Math.PI * 2);
    ctx.ellipse(-wingW * 0.5, 3, wingW * 0.7, 3.5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(wingW * 0.5, 3, wingW * 0.7, 3.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
