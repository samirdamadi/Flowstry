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
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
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
  onResetDisplaySettings: () => void;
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
  onResetDisplaySettings,
  onToggleFullscreen,
  onToggleCleanTheater,
  onToggleDrawer,
}: HeaderBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const backdropPointerDownRef = useRef(false);

  const hasCustomDisplay =
    colorMode !== 'botanical' ||
    renderMode !== 'hybrid' ||
    autoRotate ||
    cameraPreset !== 'three-quarter';

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  if (cleanTheater) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-between px-4">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-slate-700/60 bg-[#091022]/90 px-3.5 py-1.5 shadow-xl backdrop-blur-xl">
          <FlaskConical className="h-4 w-4 text-sky-400" />
          <span dir="ltr" className="text-xs font-bold tracking-tight text-slate-100">
            FlowerLab
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-slate-700/60 bg-[#091022]/90 p-1 shadow-xl backdrop-blur-xl">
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
    <>
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-800/80 bg-[#060b18]/85 px-3 backdrop-blur-xl sm:px-5">
        {/* Right (RTL Start): Workshop Toggle + Clean English Brand Title */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleDrawer}
            className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition ${
              drawerOpen
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                : 'border-slate-700/70 bg-slate-900/80 text-slate-300 hover:border-sky-500/40 hover:text-white'
            }`}
            title={drawerOpen ? 'بستن پنل کارگاه' : 'باز کردن پنل کارگاه'}
          >
            {drawerOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            <span className="hidden sm:inline">{drawerOpen ? 'بستن پنل' : 'کارگاه گل‌ها'}</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.16)]">
              <FlaskConical className="h-4 w-4" />
            </div>
            <h1 dir="ltr" className="text-base font-bold tracking-tight text-white">
              FlowerLab
            </h1>
          </div>
        </div>

        {/* Left (RTL End): Clean 3-Control Hierarchy (Settings Modal, Theater, Fullscreen) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition ${
              settingsOpen
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                : 'border-slate-700/70 bg-slate-900/80 text-slate-200 hover:border-slate-500 hover:text-white'
            }`}
            title="تنظیمات نمایش سه‌بعدی، رنگ‌بندی و دوربین"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">تنظیمات نمایش</span>
            {hasCustomDisplay && (
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCleanTheater}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/80 text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="مخفی کردن پنل‌ها برای مشاهده خالص اثر سه‌بعدی"
          >
            <EyeOff className="h-4 w-4" />
          </button>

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

      {/* Solid, Centered, Uncluttered Display Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onPointerDown={(e) => {
            backdropPointerDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && backdropPointerDownRef.current) {
              setSettingsOpen(false);
            }
            backdropPointerDownRef.current = false;
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تنظیمات نمایش سه‌بعدی"
            className="flex max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1224] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                <h2 className="text-sm font-bold text-white">تنظیمات نمایش سه‌بعدی</h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
                aria-label="بستن تنظیمات"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Settings Body */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 custom-scrollbar">
              {/* Section 1: 3D Structure Representation */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                  <span>حالت نمایش ساختار</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (renderMode !== 'hybrid') onToggleRenderMode();
                    }}
                    className={`rounded-xl border p-3 text-right transition ${
                      renderMode === 'hybrid'
                        ? 'border-sky-400/70 bg-sky-500/15 text-white ring-1 ring-sky-400/30'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                      <span>ترکیبی بلورین</span>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                      گلبرگ‌های بلورین همراه با شبکه مولکولی
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (renderMode !== 'pure-molecular') onToggleRenderMode();
                    }}
                    className={`rounded-xl border p-3 text-right transition ${
                      renderMode === 'pure-molecular'
                        ? 'border-sky-400/70 bg-sky-500/15 text-white ring-1 ring-sky-400/30'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Atom className="h-3.5 w-3.5 text-sky-300" />
                      <span>خالص مولکولی</span>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                      نمایش خالص اتم‌ها و پیوندهای کووالانسی
                    </p>
                  </button>
                </div>
              </div>

              {/* Section 2: Molecular Color Coding */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Palette className="h-3.5 w-3.5 text-emerald-400" />
                  <span>رنگ‌بندی مولکول‌ها</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (colorMode !== 'botanical') onToggleColorMode();
                    }}
                    className={`rounded-xl border p-3 text-right transition ${
                      colorMode === 'botanical'
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-white ring-1 ring-emerald-400/30'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">گیاه‌شناختی</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                      بر اساس رنگدانه‌های طبیعی هر گل
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (colorMode !== 'cpk') onToggleColorMode();
                    }}
                    className={`rounded-xl border p-3 text-right transition ${
                      colorMode === 'cpk'
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-white ring-1 ring-emerald-400/30'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">استاندارد CPK</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                      کد رنگ علمی عناصر شیمیایی
                    </p>
                  </button>
                </div>
              </div>

              {/* Section 3: Camera & Motion */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Camera className="h-3.5 w-3.5 text-amber-400" />
                  <span>زاویه دوربین و حرکت</span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {CAMERA_OPTIONS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onSelectCameraPreset(cam.id)}
                      className={`rounded-xl border py-2 text-xs font-medium transition ${
                        cameraPreset === cam.id
                          ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                          : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {cam.labelFa}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleAutoRotate}
                  className="mt-2.5 flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-xs text-slate-200 transition hover:border-slate-600"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <RotateCw
                      className={`h-4 w-4 text-sky-400 ${autoRotate ? 'animate-spin' : ''}`}
                      style={autoRotate ? { animationDuration: '6s' } : undefined}
                    />
                    <span>چرخش خودکار دوربین دور دسته‌گل</span>
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                      autoRotate
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {autoRotate ? 'روشن' : 'خاموش'}
                  </span>
                </button>
              </div>

              {/* Section 4: Deterministic Plan Metadata */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-[11px] text-slate-400">
                <div className="flex items-center justify-between gap-2">
                  <span>الگوی قطعی ترکیب #{toPersianDigits(activeMask)} از ۶۳</span>
                  <span dir="ltr" className="font-mono text-slate-200">
                    {fingerprint}
                  </span>
                </div>
                {fromCache && (
                  <div className="mt-1.5 inline-flex items-center rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                    بازپخش فوری از حافظه قطعی
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/60 px-5 py-3">
              <button
                type="button"
                disabled={!hasCustomDisplay}
                onClick={onResetDisplaySettings}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>بازنشانی پیش‌فرض</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
