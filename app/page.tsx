"use client";

import { useRef, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import GrainPlane from "@/components/GrainPlane";
import { presets, defaultPreset, type GrainPreset } from "@/lib/presets";

const PADDING = 48; // px each side

function useCanvasSize(imageUrl: string | null) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null
  );

  useEffect(() => {
    if (!imageUrl) return;

    const img = new Image();
    img.onload = () => {
      const maxW = window.innerWidth - PADDING * 2;
      const maxH = window.innerHeight - PADDING * 2;
      const ratio = img.naturalWidth / img.naturalHeight;
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }
      setSize({ width: Math.round(w), height: Math.round(h) });
    };

    img.src = imageUrl;
    return () => {
      setSize(null);
    };
  }, [imageUrl]);

  // Recompute on window resize
  useEffect(() => {
    if (!imageUrl) return;
    const onResize = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = window.innerWidth - PADDING * 2;
        const maxH = window.innerHeight - PADDING * 2;
        const ratio = img.naturalWidth / img.naturalHeight;
        let w = maxW;
        let h = w / ratio;
        if (h > maxH) {
          h = maxH;
          w = h * ratio;
        }
        setSize({ width: Math.round(w), height: Math.round(h) });
      };
      img.src = imageUrl;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [imageUrl]);

  return size;
}

export default function Page() {
  const [activePreset, setActivePreset] = useState<GrainPreset>(defaultPreset);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [seed, setSeed] = useState(() => Math.random() * 100);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasSize = useCanvasSize(imageUrl);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageUrl((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return url;
    });
  }

  return (
    <main
      style={{
        height: "100vh",
        background: "#0b0b0f",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Canvas area */}
      {imageUrl && canvasSize ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Canvas
            style={{
              width: canvasSize.width,
              height: canvasSize.height,
              display: "block",
            }}
            gl={{ antialias: false }}
          >
            <GrainPlane
              controls={activePreset}
              imageUrl={imageUrl}
              seed={seed}
            />
          </Canvas>
        </div>
      ) : (
        <div
          style={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            color: "rgba(255,255,255,0.25)",
            fontFamily: "inherit",
            userSelect: "none",
          }}
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span style={{ fontSize: 14, letterSpacing: "0.05em" }}>
            Upload an image to get started
          </span>
        </div>
      )}

      {/* Top bar */}
      <div
        style={{
          position: "absolute",
          top: 20,
          right: 20,
          display: "flex",
          gap: 8,
        }}
      >
        {imageUrl && (
          <button
            onClick={() => setSeed(Math.random() * 100)}
            style={btnStyle("subtle")}
          >
            ↻ Roll grain
          </button>
        )}
        <button
          onClick={() => fileInputRef.current?.click()}
          style={btnStyle("default")}
        >
          Upload image
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      {/* Preset strip */}
      <div
        style={{
          position: "absolute",
          bottom: 28,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        {Object.entries(presets).map(([key, preset]) => {
          const active = preset === activePreset;
          return (
            <button
              key={key}
              onClick={() => setActivePreset(preset)}
              style={{
                background: active
                  ? "rgba(255,255,255,0.18)"
                  : "rgba(255,255,255,0.05)",
                border: active
                  ? "1px solid rgba(255,255,255,0.5)"
                  : "1px solid rgba(255,255,255,0.12)",
                color: active ? "#fff" : "rgba(255,255,255,0.55)",
                fontFamily: "inherit",
                fontSize: 12,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                padding: "7px 18px",
                borderRadius: 20,
                cursor: "pointer",
                backdropFilter: "blur(8px)",
                transition: "all 0.15s",
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </main>
  );
}

function btnStyle(variant: "default" | "subtle"): React.CSSProperties {
  return {
    background: variant === "subtle" ? "transparent" : "rgba(255,255,255,0.08)",
    border:
      variant === "subtle"
        ? "1px solid rgba(255,255,255,0.1)"
        : "1px solid rgba(255,255,255,0.18)",
    color: variant === "subtle" ? "rgba(255,255,255,0.5)" : "#fff",
    fontFamily: "inherit",
    fontSize: 13,
    letterSpacing: "0.06em",
    padding: "8px 16px",
    borderRadius: 6,
    cursor: "pointer",
    backdropFilter: "blur(8px)",
  };
}
