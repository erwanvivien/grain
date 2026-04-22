"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

// Suppress THREE.Clock deprecation warning — r3f uses it internally, we can't change that
THREE.setConsoleFunction((type, message, ...rest) => {
  if (
    type === "warn" &&
    typeof message === "string" &&
    message.includes("THREE.Clock")
  )
    return;
  (console as unknown as Record<string, (...a: unknown[]) => void>)[type]?.(
    message,
    ...rest
  );
});

export type GrainControls = {
  intensity: number;
  size: number;
  softness: number;
  shadowBias: number;
  midtoneBoost: number;
  chroma: number;
};

type GrainPlaneProps = {
  controls: GrainControls;
  imageUrl: string;
  seed: number;
};

function createMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexture: { value: null },
      uSeed: { value: 0 },
      uIntensity: { value: 0 },
      uSize: { value: 0 },
      uSoftness: { value: 0 },
      uShadowBias: { value: 0 },
      uMidtone: { value: 0 },
      uChroma: { value: 0 },
      uImageAspect: { value: 1.0 },
      uViewAspect: { value: 1.0 },
    },

    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,

    fragmentShader: `
      uniform sampler2D uTexture;
      uniform float uSeed;
      uniform float uIntensity;
      uniform float uSize;
      uniform float uSoftness;
      uniform float uShadowBias;
      uniform float uMidtone;
      uniform float uChroma;
      uniform float uImageAspect;
      uniform float uViewAspect;

      varying vec2 vUv;

      // mod289 keeps coordinates in a safe range before sin() — prevents float
      // precision loss that causes visible tile seams at large coordinate values
      vec2 mod289(vec2 p) { return p - floor(p * (1.0 / 289.0)) * 289.0; }

      vec2 gradHash(vec2 p) {
        p = mod289(p); // clamp before sin() to avoid precision artifacts
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return normalize(fract(sin(p) * 43758.5453) * 2.0 - 1.0);
      }

      // Classic Perlin noise — range approx [-0.7, 0.7]
      float perlin(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // quintic ease

        float n00 = dot(gradHash(i),                  f);
        float n10 = dot(gradHash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
        float n01 = dot(gradHash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
        float n11 = dot(gradHash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

        return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
      }

      // Fast scalar hash — for the high-frequency speckle layer
      float hash1(vec2 p) {
        p = mod289(p);
        float h = dot(p, vec2(127.1, 311.7));
        return fract(sin(h) * 43758.5453) * 2.0 - 1.0;
      }

      // Film grain = smooth Perlin structure + sharp speckle layer.
      // The speckle is smoothed slightly via bilinear interp between four hash
      // lattice points — just enough to round the crystals without losing bite.
      float grain(vec2 uv, float scale, float seed) {
        vec2 p = uv * scale + vec2(seed * 1.973, seed * 1.331);

        // Smooth Perlin: large-scale grain clumps (how silver halide clusters)
        float smooth_ = perlin(p) * 1.42;

        // Sharp speckle: fine crystalline structure — bilinear hash, NOT Perlin
        vec2 pi = floor(p * 2.0);
        vec2 pf = fract(p * 2.0);
        vec2 pu = pf * pf * (3.0 - 2.0 * pf); // smoothstep
        float speckle = mix(
          mix(hash1(pi),                hash1(pi + vec2(1.0, 0.0)), pu.x),
          mix(hash1(pi + vec2(0.0,1.0)), hash1(pi + vec2(1.0, 1.0)), pu.x),
          pu.y
        );

        // Blend: 60% smooth structure, 40% sharp speckle
        float g = smooth_ * 0.6 + speckle * 0.4;

        // Contrast curve: push midtones toward ±1, making crystals pop.
        // sign(g)*pow(abs(g), 0.7) sharpens without hard-clipping.
        return sign(g) * pow(abs(g), 0.65);
      }

      // 9-tap Gaussian blur in UV space
      vec3 gaussianBlur(sampler2D tex, vec2 uv, float radius) {
        vec3 col = vec3(0.0);
        float total = 0.0;
        // 3x3 kernel with Gaussian weights
        float weights[9];
        weights[0] = 0.0625; weights[1] = 0.125; weights[2] = 0.0625;
        weights[3] = 0.125;  weights[4] = 0.25;  weights[5] = 0.125;
        weights[6] = 0.0625; weights[7] = 0.125; weights[8] = 0.0625;
        int idx = 0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            float w = weights[idx++];
            col   += texture2D(tex, uv + vec2(float(x), float(y)) * radius).rgb * w;
            total += w;
          }
        }
        return col / total;
      }

      void main() {
        // Cover: fill viewport while maintaining image aspect ratio, center crop
        vec2 texUv = vUv;
        if (uViewAspect > uImageAspect) {
          float scale = uImageAspect / uViewAspect;
          texUv.y = vUv.y * scale + (1.0 - scale) * 0.5;
        } else {
          float scale = uViewAspect / uImageAspect;
          texUv.x = vUv.x * scale + (1.0 - scale) * 0.5;
        }

        // Slight resolution downgrade: quantise UV to a coarser grid before sampling
        // uSoftness=0 → full resolution, uSoftness=1 → ~200px equivalent grid
        float pixelSize = mix(0.0, 0.004, uSoftness);
        vec2 sampledUv = pixelSize > 0.0
          ? floor(texUv / pixelSize) * pixelSize
          : texUv;

        // Gaussian blur radius scales with softness (max ~2px in UV space)
        float blurRadius = mix(0.0, 0.003, uSoftness);
        vec3 color = blurRadius > 0.0
          ? gaussianBlur(uTexture, sampledUv, blurRadius)
          : texture2D(uTexture, sampledUv).rgb;
        float lum = dot(color, vec3(0.299, 0.587, 0.114));

        // Tone-aware mask: more grain in shadows / midtones, falls off in highlights
        // Roll off in highlights but never reach 0 — real film grain is visible
        // even in whites (floor at 0.25 keeps grain present across full tonal range)
        float mask = mix(0.25, 1.0, 1.0 - smoothstep(0.0, 1.0, lum));
        mask = mix(mask, 1.0 - abs(lum - 0.5) * 2.0, uMidtone);
        mask = mix(1.0, mask, uShadowBias);

        // Independent grain per channel — each at its own scale and seed offset.
        // Mirrors real film: cyan/magenta/yellow dye layers have separate grain.
        // Green is finest (most dye couplers), red coarser, blue coarsest.
        float gr = grain(vUv, uSize * 0.85, uSeed + 7.3);
        float gg = grain(vUv, uSize * 1.0,  uSeed + 31.7);
        float gb = grain(vUv, uSize * 0.65, uSeed + 53.1);

        // Base monochrome grain shared across channels (structural grain)
        float base = grain(vUv, uSize, uSeed);

        // Mix: base gives coherent structure, per-channel spread gives chroma fringing
        vec3 g = vec3(
          mix(base, gr, uChroma),
          mix(base, gg, uChroma),
          mix(base, gb, uChroma)
        ) * mask;

        vec3 finalColor = color + g * uIntensity;
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

export default function GrainPlane({
  controls,
  imageUrl,
  seed,
}: GrainPlaneProps) {
  "use no memo";

  const meshRef = useRef<THREE.Mesh>(null);
  const textureRef = useRef<THREE.Texture | null>(null);
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  if (matRef.current == null) matRef.current = createMaterial();

  const { size: viewSize } = useThree();

  useEffect(() => {
    const m = matRef.current!;
    m.uniforms.uIntensity.value = controls.intensity;
    m.uniforms.uSize.value = controls.size;
    m.uniforms.uSoftness.value = controls.softness;
    m.uniforms.uShadowBias.value = controls.shadowBias;
    m.uniforms.uMidtone.value = controls.midtoneBoost;
    m.uniforms.uChroma.value = controls.chroma;
  }, [controls]);

  useEffect(() => {
    matRef.current!.uniforms.uSeed.value = seed;
  }, [seed]);

  useEffect(() => {
    matRef.current!.uniforms.uViewAspect.value =
      viewSize.width / viewSize.height;
  }, [viewSize]);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(imageUrl, (tex) => {
      textureRef.current?.dispose();
      textureRef.current = tex;
      const m = matRef.current!;
      m.uniforms.uTexture.value = tex;
      const img = tex.image as HTMLImageElement;
      m.uniforms.uImageAspect.value = img.naturalWidth / img.naturalHeight;
      m.needsUpdate = true;
    });
  }, [imageUrl]);

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[2, 2]} />
      <primitive object={matRef.current} attach="material" />
    </mesh>
  );
}
