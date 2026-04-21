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
  none: {
    label: "None",
    intensity: 0.0,
    size: 250,
    softness: 0.0,
    shadowBias: 0.0,
    midtoneBoost: 0.0,
    chroma: 0.0,
  },
  warm: {
    label: "Warm",
    intensity: 0.06,
    size: 180,
    softness: 0.35,
    shadowBias: 0.75,
    midtoneBoost: 0.6,
    chroma: 0.18,
  },
  cold: {
    label: "Cold",
    intensity: 0.04,
    size: 200,
    softness: 0.15,
    shadowBias: 0.55,
    midtoneBoost: 0.35,
    chroma: 0.06,
  },
  photographic: {
    label: "Photographic",
    intensity: 0.035,
    size: 250,
    softness: 0.2,
    shadowBias: 0.6,
    midtoneBoost: 0.5,
    chroma: 0.08,
  },
  cinematic: {
    label: "Cinematic",
    intensity: 0.09,
    size: 140,
    softness: 0.4,
    shadowBias: 0.85,
    midtoneBoost: 0.7,
    chroma: 0.14,
  },
  dream: {
    label: "Dream",
    intensity: 0.08,
    size: 120,
    softness: 0.55,
    shadowBias: 0.9,
    midtoneBoost: 0.5,
    chroma: 0.2,
  },
  dust: {
    label: "Dust",
    intensity: 0.14,
    size: 90,
    softness: 0.45,
    shadowBias: 1.0,
    midtoneBoost: 0.4,
    chroma: 0.05,
  },
};

export const defaultPreset = presets.photographic;
