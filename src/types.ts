export type SceneId = 'snow' | 'island' | 'spring' | 'rain' | 'campfire';
export type MoodId = 'natural' | 'golden' | 'moonlit' | 'nordic' | 'dusk';
export type ClockMode = 'off' | 'corner' | 'center';

export interface MoodTheme {
  id: MoodId;
  name: string;
  overlayColor: string;
  overlayComposite: GlobalCompositeOperation;
  overlayAlpha: number;
  hudBg: string;
  hudBorder: string;
  hudAccent: string;
}

export interface LandscapeScene {
  readonly id: SceneId;
  readonly name: string;
  readonly icon: string;
  readonly tagline: string;
  init(width: number, height: number): void;
  resize(width: number, height: number): void;
  reset(): void;
  update(dtSeconds: number, speedMultiplier: number): void;
  render(ctx: CanvasRenderingContext2D, width: number, height: number): void;
  getStatusText(): string;
}
