export type GrainPreset = {
  label: string;
  intensity: number;
  size: number;
  softness: number;
  shadowBias: number;
  midtoneBoost: number;
  chroma: number;
};

export const presets: Record<string, GrainPreset> = {
  warm: {
    label: "Warm",
    intensity: 0.18,
    size: 80,
    softness: 0.55,
    shadowBias: 0.75,
    midtoneBoost: 0.6,
    chroma: 0.28,
  },
  cold: {
    label: "Cold",
    intensity: 0.12,
    size: 60,
    softness: 0.4,
    shadowBias: 0.55,
    midtoneBoost: 0.35,
    chroma: 0.08,
  },
  photographic: {
    label: "Photographic",
    intensity: 0.1,
    size: 120,
    softness: 0.45,
    shadowBias: 0.6,
    midtoneBoost: 0.5,
    chroma: 0.12,
  },
  cinematic: {
    label: "Cinematic",
    intensity: 0.22,
    size: 50,
    softness: 0.6,
    shadowBias: 0.85,
    midtoneBoost: 0.7,
    chroma: 0.2,
  },
  dream: {
    label: "Dream",
    intensity: 0.2,
    size: 40,
    softness: 0.7,
    shadowBias: 0.9,
    midtoneBoost: 0.5,
    chroma: 0.25,
  },
  dust: {
    label: "Dust",
    intensity: 0.3,
    size: 30,
    softness: 0.3,
    shadowBias: 1.0,
    midtoneBoost: 0.4,
    chroma: 0.06,
  },
};

export const defaultPreset = presets.photographic;
