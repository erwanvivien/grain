"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

// Suppress THREE.Clock deprecation warning — r3f uses it internally, we can't change that
THREE.setConsoleFunction((type, message, ...rest) => {
  if (type === "warn" && typeof message === "string" && message.includes("THREE.Clock")) return;
  (console as unknown as Record<string, (...a: unknown[]) => void>)[type]?.(message, ...rest);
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
      uTexture:     { value: null },
      uSeed:        { value: 0 },
      uIntensity:   { value: 0 },
      uSize:        { value: 0 },
      uSoftness:    { value: 0 },
      uShadowBias:  { value: 0 },
      uMidtone:     { value: 0 },
      uChroma:      { value: 0 },
      uImageAspect: { value: 1.0 },
      uViewAspect:  { value: 1.0 },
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

        float n00 = dot(gradHash(i),                 f);
        float n10 = dot(gradHash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
        float n01 = dot(gradHash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
        float n11 = dot(gradHash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

        return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
      }

      // Single-pass grain: seed nudges into a different part of the noise field.
      // Multipliers are small so lattice coords stay well within float precision.
      float grain(vec2 uv, float scale, float seed) {
        vec2 p = uv * scale + vec2(seed * 1.973, seed * 1.331);
        return perlin(p) * 1.42; // rescale to roughly [-1, 1]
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

        vec3 color = texture2D(uTexture, texUv).rgb;
        float lum = dot(color, vec3(0.299, 0.587, 0.114));

        // Monochrome grain
        float grainMono = grain(vUv, uSize, uSeed);

        // Tone-aware mask: more grain in shadows / midtones, falls off in highlights
        float mask = 1.0 - smoothstep(0.5, 1.0, lum);
        mask = mix(mask, 1.0 - abs(lum - 0.5) * 2.0, uMidtone);
        mask = mix(1.0, mask, uShadowBias);

        // Chroma grain: three independent passes, each shifted far in noise space
        float cr = grain(vUv, uSize * 0.8, uSeed + 100.0);
        float cg = grain(vUv, uSize * 0.8, uSeed + 200.0);
        float cb = grain(vUv, uSize * 0.8, uSeed + 300.0);

        vec3 g = vec3(grainMono) * mask + vec3(cr, cg, cb) * uChroma;
        vec3 finalColor = color + g * uIntensity;

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

export default function GrainPlane({ controls, imageUrl, seed }: GrainPlaneProps) {
  "use no memo";

  const meshRef = useRef<THREE.Mesh>(null);
  const textureRef = useRef<THREE.Texture | null>(null);
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  if (matRef.current == null) matRef.current = createMaterial();

  const { size: viewSize } = useThree();

  useEffect(() => {
    const m = matRef.current!;
    m.uniforms.uIntensity.value  = controls.intensity;
    m.uniforms.uSize.value       = controls.size;
    m.uniforms.uSoftness.value   = controls.softness;
    m.uniforms.uShadowBias.value = controls.shadowBias;
    m.uniforms.uMidtone.value    = controls.midtoneBoost;
    m.uniforms.uChroma.value     = controls.chroma;
  }, [controls]);

  useEffect(() => {
    matRef.current!.uniforms.uSeed.value = seed;
  }, [seed]);

  useEffect(() => {
    matRef.current!.uniforms.uViewAspect.value = viewSize.width / viewSize.height;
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
