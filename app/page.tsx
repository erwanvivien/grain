"use client";

import { useRef, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import {
  SlidersHorizontal,
  X,
  RefreshCw,
  Upload,
  Download,
} from "lucide-react";
import GrainPlane from "@/components/GrainPlane";
import { presets, defaultPreset, type GrainPreset } from "@/lib/presets";
import s from "./page.module.css";

const PAD = 32; // px padding inside canvas area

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

function useCanvasSize(
  imageUrl: string | null,
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  const [imageRatio, setImageRatio] = useState<number | null>(null);
  const [container, setContainer] = useState<{ w: number; h: number } | null>(
    null
  );

  useEffect(() => {
    if (!imageUrl) return;
    const img = new Image();
    img.onload = () => setImageRatio(img.naturalWidth / img.naturalHeight);
    img.src = imageUrl;
    return () => setImageRatio(null);
  }, [imageUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setContainer({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef]);

  if (!imageRatio || !container) return null;
  const maxW = container.w - PAD * 2;
  const maxH = container.h - PAD * 2;
  let w = maxW,
    h = w / imageRatio;
  if (h > maxH) {
    h = maxH;
    w = h * imageRatio;
  }
  return { width: Math.round(w), height: Math.round(h) };
}

export default function Page() {
  const [activePreset, setActivePreset] = useState<GrainPreset>(defaultPreset);
  const [customControls, setCustomControls] =
    useState<GrainPreset>(defaultPreset);
  const [isCustom, setIsCustom] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [seed, setSeed] = useState(() => Math.random() * 100);
  const [file, setFile] = useState<File>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const canvasSize = useCanvasSize(imageUrl, canvasAreaRef);

  const controls = isCustom ? customControls : activePreset;

  function handleDownload() {
    const canvas = canvasAreaRef.current?.querySelector("canvas");
    if (!canvas || file === undefined) {
      return;
    }
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `grain_${file.name}`;
    a.click();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFile(file);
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
    <main className={s.main}>
      {/* Top bar */}
      <div className={s.topBar}>
        {imageUrl && (
          <>
            <button
              className={`${s.btn} ${s.btnSubtle}`}
              onClick={() => setSeed(Math.random() * 100)}
              title="Roll grain"
            >
              <RefreshCw size={14} />
            </button>
            <button
              className={`${s.btn} ${s.btnSubtle}`}
              onClick={handleDownload}
              title="Download image"
            >
              <Download size={14} />
            </button>
          </>
        )}
        <button
          className={`${s.btn} ${settingsOpen ? s.btnActive : s.btnSubtle}`}
          onClick={() => setSettingsOpen((v) => !v)}
          title="Settings"
        >
          <SlidersHorizontal size={14} />
        </button>
        <button className={s.btn} onClick={() => fileInputRef.current?.click()}>
          <Upload size={14} />
          <span className={s.btnLabel}>Upload</span>
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleFileChange}
      />

      {/* Canvas area */}
      <div className={s.canvasArea} ref={canvasAreaRef}>
        {imageUrl && canvasSize ? (
          <Canvas
            className={s.canvas}
            style={{ width: canvasSize.width, height: canvasSize.height }}
            gl={{ antialias: false, preserveDrawingBuffer: true }}
          >
            <GrainPlane controls={controls} imageUrl={imageUrl} seed={seed} />
          </Canvas>
        ) : (
          <div className={s.empty}>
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
            <span className={s.emptyLabel}>Upload an image to get started</span>
          </div>
        )}

        {/* Settings panel — absolute inside canvas area */}
        {settingsOpen && (
          <div className={s.settingsPanel}>
            <div className={s.settingsHeader}>
              <span className={s.settingsTitle}>
                {isCustom ? "Custom" : controls.label}
              </span>
              <button
                className={s.settingsClose}
                onClick={() => setSettingsOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
            <div className={s.sliders}>
              {SLIDERS.map(({ key, label, min, max, step }) => (
                <label key={key} className={s.sliderRow}>
                  <div className={s.sliderMeta}>
                    <span className={s.sliderLabel}>{label}</span>
                    <span className={s.sliderValue}>
                      {(controls[key] as number).toFixed(
                        key === "size" ? 0 : 2
                      )}
                    </span>
                  </div>
                  <input
                    type="range"
                    className={s.sliderInput}
                    min={min}
                    max={max}
                    step={step}
                    value={controls[key] as number}
                    onChange={(e) =>
                      handleSlider(key, parseFloat(e.target.value))
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Preset strip */}
      <div className={s.presetStrip}>
        {Object.entries(presets).map(([key, preset]) => {
          const active = !isCustom && preset === activePreset;
          return (
            <button
              key={key}
              className={`${s.presetBtn} ${active ? s.presetBtnActive : ""}`}
              onClick={() => handlePresetClick(preset)}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </main>
  );
}
