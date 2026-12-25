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
  if (cleanTheater) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-between px-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-slate-700/50 bg-[#070d1d]/80 px-3.5 py-1.5 shadow-xl backdrop-blur-xl">
          <FlaskConical className="h-4 w-4 text-sky-400" />
          <span className="text-xs font-semibold text-slate-200">فیتوکم‌لب</span>
          <span dir="ltr" className="font-mono text-[11px] text-sky-300">
            #{toPersianDigits(activeMask)}/۶۳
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
    <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-700/40 bg-[#060b18]/85 px-3 backdrop-blur-xl sm:px-4">
      {/* Right (RTL Start): Lab Identity & Deterministic Signature */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleDrawer}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/60 bg-slate-900/70 text-slate-300 transition hover:border-sky-500/50 hover:text-sky-300"
          title={drawerOpen ? 'بستن پنل کارگاه' : 'باز کردن پنل کارگاه'}
        >
          {drawerOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
        </button>

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.18)]">
          <FlaskConical className="h-4 w-4" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-bold tracking-tight text-slate-100">
              فیتوکم‌لب
            </h1>
            <span className="hidden rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 md:inline-block">
              آزمایشگاه سنتز مولکولی گیاه‌شناسی ایران
            </span>
          </div>
          <div className="hidden items-center gap-2 text-[10px] text-slate-400 sm:flex">
            <span>الگوی قطعی ترکیب {toPersianDigits(activeMask)} از ۶۳</span>
            <span className="text-slate-600">•</span>
            <span dir="ltr" className="font-mono text-slate-300">
              {fingerprint}
            </span>
            {fromCache && (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
                بازپخش از حافظه
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Left (RTL End): Visualization Modes, Camera Presets & Fullscreen */}
      <div className="flex items-center gap-1.5">
        {/* Render Mode: Hybrid Crystal vs Pure Molecular Lattice */}
        <button
          type="button"
          onClick={onToggleRenderMode}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            renderMode === 'pure-molecular'
              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
              : 'border-slate-700/60 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
          }`}
          title="تغییر میان نمای ترکیبی بلورین-مولکولی و نمای خالص اتم و پیوند"
        >
          {renderMode === 'pure-molecular' ? (
            <Atom className="h-3.5 w-3.5 text-sky-300" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          )}
          <span className="hidden xl:inline">
            {renderMode === 'pure-molecular' ? 'خالص مولکولی' : 'ترکیبی بلورین'}
          </span>
        </button>

        {/* Color Mode: Botanical Pigment vs Standard CPK Elements */}
        <button
          type="button"
          onClick={onToggleColorMode}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            colorMode === 'cpk'
              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-700/60 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
          }`}
          title="تغییر میان رنگ‌بندی رنگدانه‌های گیاهی و رنگ‌بندی استاندارد عناصر CPK"
        >
          <Palette className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">
            {colorMode === 'cpk' ? 'عناصر CPK' : 'رنگ گیاه‌شناختی'}
          </span>
        </button>

        {/* Camera Presets */}
        <div className="hidden items-center rounded-lg border border-slate-700/60 bg-slate-900/70 p-0.5 lg:flex">
          <Camera className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
          {CAMERA_OPTIONS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onSelectCameraPreset(cam.id)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                cameraPreset === cam.id
                  ? 'bg-sky-500/25 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cam.labelFa}
            </button>
          ))}
        </div>

        {/* Auto-Rotate Turntable */}
        <button
          type="button"
          onClick={onToggleAutoRotate}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
            autoRotate
              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
              : 'border-slate-700/60 bg-slate-900/70 text-slate-400 hover:text-white'
          }`}
          title="چرخش خودکار دوربین دور دسته‌گل"
        >
          <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={autoRotate ? { animationDuration: '6s' } : undefined} />
        </button>

        {/* Clean Theater Toggle */}
        <button
          type="button"
          onClick={onToggleCleanTheater}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/60 bg-slate-900/70 text-slate-300 transition hover:border-slate-500 hover:text-white"
          title="مخفی کردن پنل‌ها برای مشاهده خالص اثر سه‌بعدی"
        >
          <EyeOff className="h-3.5 w-3.5" />
        </button>

        {/* Fullscreen Button */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25"
          title={isFullscreen ? 'خروج از تمام‌صفحه' : 'نمای تمام‌صفحه'}
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isFullscreen ? 'خروج' : 'تمام‌صفحه'}</span>
        </button>
      </div>
    </header>
  );
}
