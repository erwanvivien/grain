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

      float random(vec2 uv) {
        return fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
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

        // Grain computed in screen UV space — frozen per seed
        float fine   = random(vUv * uSize          + uSeed);
        float mid    = random(vUv * (uSize * 0.3)  + uSeed * 0.7);
        float coarse = random(vUv * (uSize * 0.08) + uSeed * 0.3);

        fine   = fine   * 2.0 - 1.0;
        mid    = mid    * 2.0 - 1.0;
        coarse = coarse * 2.0 - 1.0;

        float grainMono = fine * 0.5 + mid * 0.35 + coarse * 0.15;

        float mask = 1.0 - smoothstep(0.5, 1.0, lum);
        mask = mix(mask, 1.0 - abs(lum - 0.5) * 2.0, uMidtone);
        mask = mix(1.0, mask, uShadowBias);

        vec3 chroma = vec3(
          random(vUv * 300.0 + uSeed + 1.0),
          random(vUv * 300.0 + uSeed + 2.0),
          random(vUv * 300.0 + uSeed + 3.0)
        ) * 2.0 - 1.0;

        vec3 grain = vec3(grainMono) * mask + chroma * uChroma;
        vec3 finalColor = color + grain * uIntensity;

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
