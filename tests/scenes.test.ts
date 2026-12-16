import { describe, expect, it } from 'vitest';
import { CampfireScene } from '../src/scenes/campfire';
import { IslandScene } from '../src/scenes/island';
import { RainScene } from '../src/scenes/rain';
import { SnowScene } from '../src/scenes/snow';
import { SpringScene } from '../src/scenes/spring';
import type { LandscapeScene } from '../src/types';

function createMockCtx(): { ctx: CanvasRenderingContext2D; drawCalls: () => number } {
  let calls = 0;
  const noop = () => {
    calls++;
  };
  const mockGradient = { addColorStop: () => {} };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: noop,
    ellipse: noop,
    fillRect: noop,
    fill: noop,
    stroke: noop,
    createLinearGradient: () => mockGradient,
    createRadialGradient: () => mockGradient
  } as unknown as CanvasRenderingContext2D;

  return { ctx, drawCalls: () => calls };
}

function stepScene(scene: LandscapeScene, totalSeconds: number, dt = 0.2, speed = 1): void {
  const steps = Math.ceil(totalSeconds / dt);
  for (let i = 0; i < steps; i++) {
    scene.update(dt, speed);
  }
}

describe('Driftscape Living Landscapes', () => {
  it('renders smoothly across all 5 scenes and handles resize/reset', () => {
    const scenes: LandscapeScene[] = [
      new SnowScene(),
      new IslandScene(),
      new SpringScene(),
      new RainScene(),
      new CampfireScene()
    ];

    for (const scene of scenes) {
      const mock = createMockCtx();
      scene.init(1280, 720);
      stepScene(scene, 2);
      scene.render(mock.ctx, 1280, 720);
      expect(mock.drawCalls()).toBeGreaterThan(20);
      expect(scene.getStatusText().length).toBeGreaterThan(0);

      scene.resize(1600, 900);
      scene.render(mock.ctx, 1600, 900);
      scene.reset();
    }
  });

  it('slowly accumulates snow depth over time in SnowScene', () => {
    const snow = new SnowScene();
    snow.init(1280, 720);
    const initial = snow.getAverageDepth();
    stepScene(snow, 35, 0.25, 4);
    expect(snow.getAverageDepth()).toBeGreaterThan(initial);
  });

  it('grows meadow plants, trees, and blooms over time in SpringScene', () => {
    const spring = new SpringScene();
    spring.init(1280, 720);
    const initial = spring.getAverageGrowth();
    stepScene(spring, 45, 0.25, 4);
    expect(spring.getAverageGrowth()).toBeGreaterThan(initial);
    expect(spring.getBloomCount()).toBeGreaterThan(0);
  });

  it('washes shore treasures ashore over wave cycles in IslandScene', () => {
    const island = new IslandScene();
    island.init(1280, 720);
    stepScene(island, 20, 0.2, 2);
    expect(island.getTreasureCount()).toBeGreaterThan(0);
  });

  it('expands rain puddles over time in RainScene', () => {
    const rain = new RainScene();
    rain.init(1280, 720);
    const initial = rain.getPuddleCoverage();
    stepScene(rain, 25, 0.2, 2);
    expect(rain.getPuddleCoverage()).toBeGreaterThan(initial);
  });

  it('deepens night sky and maintains embers in CampfireScene', () => {
    const fire = new CampfireScene();
    fire.init(1280, 720);
    const initial = fire.getNightProgress();
    stepScene(fire, 20, 0.2, 2);
    expect(fire.getNightProgress()).toBeGreaterThan(initial);
    expect(fire.getEmberCount()).toBeGreaterThan(0);
  });
});
