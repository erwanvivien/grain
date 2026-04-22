"use client";

import { useRef, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { SlidersHorizontal, X, RefreshCw, Upload } from "lucide-react";
import GrainPlane from "@/components/GrainPlane";
import { presets, defaultPreset, type GrainPreset } from "@/lib/presets";

const PADDING = 48;

const SLIDERS: {
  key: keyof GrainPreset;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "intensity", label: "Intensity", min: 0, max: 0.4, step: 0.001 },
  { key: "size", label: "Size", min: 30, max: 400, step: 1 },
  { key: "softness", label: "Softness", min: 0, max: 1, step: 0.01 },
  { key: "chroma", label: "Chroma", min: 0, max: 0.5, step: 0.01 },
  { key: "shadowBias", label: "Shadow bias", min: 0, max: 1, step: 0.01 },
  { key: "midtoneBoost", label: "Midtone boost", min: 0, max: 1, step: 0.01 },
];

function useCanvasSize(imageUrl: string | null) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null
  );

  useEffect(() => {
    if (!imageUrl) return;
    const compute = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = window.innerWidth - PADDING * 2;
        const maxH = window.innerHeight - PADDING * 2;
        const ratio = img.naturalWidth / img.naturalHeight;
        let w = maxW,
          h = w / ratio;
        if (h > maxH) {
          h = maxH;
          w = h * ratio;
        }
        setSize({ width: Math.round(w), height: Math.round(h) });
      };
      img.src = imageUrl;
    };
    compute();
    window.addEventListener("resize", compute);
    return () => {
      setSize(null);
      window.removeEventListener("resize", compute);
    };
  }, [imageUrl]);

  return size;
}

export default function Page() {
  const [activePreset, setActivePreset] = useState<GrainPreset>(defaultPreset);
  const [customControls, setCustomControls] =
    useState<GrainPreset>(defaultPreset);
  const [isCustom, setIsCustom] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [seed, setSeed] = useState(() => Math.random() * 100);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasSize = useCanvasSize(imageUrl);

  const controls = isCustom ? customControls : activePreset;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageUrl((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return url;
    });
  }

  function handlePresetClick(preset: GrainPreset) {
    setActivePreset(preset);
    setCustomControls(preset);
    setIsCustom(false);
  }

  function handleSlider(key: keyof GrainPreset, value: number) {
    setCustomControls((prev) => ({ ...prev, [key]: value }));
    setIsCustom(true);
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
      {/* Canvas */}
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
            <GrainPlane controls={controls} imageUrl={imageUrl} seed={seed} />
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

      {/* Top-right actions */}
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
            title="Roll grain"
          >
            <RefreshCw size={14} />
          </button>
        )}
        <button
          onClick={() => setSettingsOpen((v) => !v)}
          style={btnStyle(settingsOpen ? "active" : "subtle")}
          title="Settings"
        >
          <SlidersHorizontal size={14} />
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          style={btnStyle("default")}
        >
          <Upload size={14} style={{ marginRight: 6 }} />
          Upload
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      {/* Settings panel */}
      {settingsOpen && (
        <div
          style={{
            position: "absolute",
            top: 64,
            right: 20,
            width: 260,
            background: "rgba(14,14,18,0.92)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 10,
            backdropFilter: "blur(16px)",
            padding: "16px 20px 20px",
            fontFamily: "inherit",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
            }}
          >
            <span
              style={{
                fontSize: 11,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.4)",
              }}
            >
              {isCustom ? "Custom" : controls.label}
            </span>
            <button
              onClick={() => setSettingsOpen(false)}
              style={{
                background: "none",
                border: "none",
                color: "rgba(255,255,255,0.3)",
                cursor: "pointer",
                padding: 0,
                display: "flex",
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {SLIDERS.map(({ key, label, min, max, step }) => (
              <label
                key={key}
                style={{ display: "flex", flexDirection: "column", gap: 5 }}
              >
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      color: "rgba(255,255,255,0.5)",
                      letterSpacing: "0.04em",
                    }}
                  >
                    {label}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: "rgba(255,255,255,0.3)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {(controls[key] as number).toFixed(key === "size" ? 0 : 2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={controls[key] as number}
                  onChange={(e) =>
                    handleSlider(key, parseFloat(e.target.value))
                  }
                  style={{
                    width: "100%",
                    accentColor: "rgba(255,255,255,0.7)",
                    cursor: "pointer",
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      )}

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
          const active = !isCustom && preset === activePreset;
          return (
            <button
              key={key}
              onClick={() => handlePresetClick(preset)}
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

function btnStyle(
  variant: "default" | "subtle" | "active"
): React.CSSProperties {
  return {
    background:
      variant === "default"
        ? "rgba(255,255,255,0.08)"
        : variant === "active"
        ? "rgba(255,255,255,0.15)"
        : "transparent",
    border:
      variant === "default"
        ? "1px solid rgba(255,255,255,0.18)"
        : variant === "active"
        ? "1px solid rgba(255,255,255,0.35)"
        : "1px solid rgba(255,255,255,0.1)",
    color: variant === "subtle" ? "rgba(255,255,255,0.5)" : "#fff",
    fontFamily: "inherit",
    fontSize: 13,
    letterSpacing: "0.06em",
    padding: "8px 12px",
    borderRadius: 6,
    cursor: "pointer",
    backdropFilter: "blur(8px)",
    display: "flex",
    alignItems: "center",
  };
}
