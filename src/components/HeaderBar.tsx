import { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Camera,
  Eye,
  EyeOff,
  FlaskConical,
  Maximize2,
  Minimize2,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { CameraPreset, ColorMode, RenderMode } from '../types/chemistry';
import { toPersianDigits } from '../utils/prng';

interface HeaderBarProps {
  activeMask: number;
  fingerprint: string;
  fromCache: boolean;
  colorMode: ColorMode;
  renderMode: RenderMode;
  autoRotate: boolean;
  cameraPreset: CameraPreset;
  isFullscreen: boolean;
  cleanTheater: boolean;
  drawerOpen: boolean;
  onToggleColorMode: () => void;
  onToggleRenderMode: () => void;
  onToggleAutoRotate: () => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onToggleFullscreen: () => void;
  onToggleCleanTheater: () => void;
  onToggleDrawer: () => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPreset; labelFa: string }> = [
  { id: 'three-quarter', labelFa: 'سه‌چهارم' },
  { id: 'top', labelFa: 'بالا' },
  { id: 'macro', labelFa: 'ماکرو' },
  { id: 'low-angle', labelFa: 'پایین' },
];

export function HeaderBar({
  activeMask,
  fingerprint,
  fromCache,
  colorMode,
  renderMode,
  autoRotate,
  cameraPreset,
  isFullscreen,
  cleanTheater,
  drawerOpen,
  onToggleColorMode,
  onToggleRenderMode,
  onToggleAutoRotate,
  onSelectCameraPreset,
  onToggleFullscreen,
  onToggleCleanTheater,
  onToggleDrawer,
}: HeaderBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const hasCustomDisplay =
    colorMode !== 'botanical' || renderMode !== 'hybrid' || autoRotate || cameraPreset !== 'three-quarter';

  useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen]);

  if (cleanTheater) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-between px-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-slate-700/50 bg-[#070d1d]/80 px-3.5 py-1.5 shadow-xl backdrop-blur-xl">
          <FlaskConical className="h-4 w-4 text-sky-400" />
          <span dir="ltr" className="text-xs font-bold tracking-tight text-slate-100">
            FlowerLab
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-slate-700/50 bg-[#070d1d]/80 p-1 shadow-xl backdrop-blur-xl">
          <button
            type="button"
            onClick={onToggleCleanTheater}
            className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-800/80"
            title="نمایش پنل‌های آزمایشگاه"
          >
            <Eye className="h-3.5 w-3.5 text-sky-400" />
            <span>نمایش پنل‌ها</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
            title={isFullscreen ? 'خروج از تمام‌صفحه' : 'نمای تمام‌صفحه'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    );
  }

  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-800/70 bg-[#060b18]/80 px-3 backdrop-blur-xl sm:px-5">
      {/* Right (RTL Start): Workshop Toggle + Clean English Brand Title */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleDrawer}
          className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition ${
            drawerOpen
              ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
              : 'border-slate-700/60 bg-slate-900/70 text-slate-300 hover:border-sky-500/40 hover:text-white'
          }`}
          title={drawerOpen ? 'بستن پنل کارگاه' : 'باز کردن پنل کارگاه'}
        >
          {drawerOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
          <span className="hidden sm:inline">{drawerOpen ? 'بستن پنل' : 'کارگاه گل‌ها'}</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.16)]">
            <FlaskConical className="h-4 w-4" />
          </div>
          <h1 dir="ltr" className="text-base font-bold tracking-tight text-white">
            FlowerLab
          </h1>
        </div>
      </div>

      {/* Left (RTL End): Clean 3-Control Hierarchy (Display Settings Popover, Theater, Fullscreen) */}
      <div className="flex items-center gap-1.5">
        {/* Hierarchical Display & Camera Settings Popover */}
        <div ref={popoverRef} className="relative">
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-haspopup="dialog"
            className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition ${
              settingsOpen
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                : 'border-slate-700/60 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
            title="تنظیمات نمایش سه‌بعدی، رنگ‌بندی و دوربین"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">تنظیمات نمایش</span>
            {hasCustomDisplay && (
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
            )}
          </button>

          {settingsOpen && (
            <div
              role="dialog"
              aria-label="تنظیمات نمایش سه‌بعدی"
              className="absolute left-0 top-11 z-40 w-[280px] rounded-2xl border border-slate-700/60 bg-[#080f22]/96 p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.78)] backdrop-blur-2xl"
            >
              {/* Section 1: 3D Structure Representation */}
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Sparkles className="h-3 w-3 text-sky-400" />
                  <span>حالت نمایش ساختار</span>
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (renderMode !== 'hybrid') onToggleRenderMode();
                    }}
                    className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                      renderMode === 'hybrid'
                        ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>ترکیبی بلورین</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (renderMode !== 'pure-molecular') onToggleRenderMode();
                    }}
                    className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                      renderMode === 'pure-molecular'
                        ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Atom className="h-3 w-3" />
                    <span>خالص مولکولی</span>
                  </button>
                </div>
              </div>

              {/* Section 2: Molecular Color Coding */}
              <div className="mt-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Palette className="h-3 w-3 text-emerald-400" />
                  <span>رنگ‌بندی مولکول‌ها</span>
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (colorMode !== 'botanical') onToggleColorMode();
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
                      colorMode === 'botanical'
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    گیاه‌شناختی
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (colorMode !== 'cpk') onToggleColorMode();
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
                      colorMode === 'cpk'
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    استاندارد CPK
                  </button>
                </div>
              </div>

              {/* Section 3: Camera Angle & Turntable */}
              <div className="mt-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Camera className="h-3 w-3 text-amber-400" />
                  <span>زاویه دوربین</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {CAMERA_OPTIONS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onSelectCameraPreset(cam.id)}
                      className={`rounded-lg border py-1.5 text-[11px] font-medium transition ${
                        cameraPreset === cam.id
                          ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      {cam.labelFa}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleAutoRotate}
                  className="mt-2 flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-2 text-xs text-slate-200 transition hover:border-slate-700"
                >
                  <span className="flex items-center gap-1.5">
                    <RotateCw
                      className={`h-3.5 w-3.5 text-sky-400 ${autoRotate ? 'animate-spin' : ''}`}
                      style={autoRotate ? { animationDuration: '6s' } : undefined}
                    />
                    <span>چرخش خودکار دوربین</span>
                  </span>
                  <span
                    className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                      autoRotate ? 'bg-sky-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full bg-white transition-transform ${
                        autoRotate ? '-translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Section 4: Deterministic Plan Metadata */}
              <div className="mt-3 border-t border-slate-800/90 pt-2.5 text-[10px] text-slate-400">
                <div className="flex items-center justify-between">
                  <span>الگوی قطعی #{toPersianDigits(activeMask)} از ۶۳</span>
                  <span dir="ltr" className="font-mono text-slate-300">
                    {fingerprint}
                  </span>
                </div>
                {fromCache && (
                  <div className="mt-1.5 inline-flex items-center rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] text-emerald-300">
                    بازپخش فوری از حافظه قطعی
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Clean Theater Mode (Hide All Overlays) */}
        <button
          type="button"
          onClick={onToggleCleanTheater}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/60 bg-slate-900/70 text-slate-300 transition hover:border-slate-500 hover:text-white"
          title="مخفی کردن پنل‌ها برای مشاهده خالص اثر سه‌بعدی"
        >
          <EyeOff className="h-4 w-4" />
        </button>

        {/* Fullscreen Toggle */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25"
          title={isFullscreen ? 'خروج از تمام‌صفحه (F)' : 'نمای تمام‌صفحه (F)'}
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isFullscreen ? 'خروج' : 'تمام‌صفحه'}</span>
        </button>
      </div>
    </header>
  );
}
