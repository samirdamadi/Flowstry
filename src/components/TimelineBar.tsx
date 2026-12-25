import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { FastForward, Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { MOLECULES_BY_ID } from '../chemistry/molecules';
import type { SynthesisPlan, SynthesisStep } from '../types/chemistry';
import { toPersianDigits } from '../utils/prng';

const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4] as const;

interface TimelineBarProps {
  plan: SynthesisPlan;
  progress: number;
  isPlaying: boolean;
  hasStarted: boolean;
  selectionChanged: boolean;
  speed: number;
  activeStep: SynthesisStep | null;
  cleanTheater: boolean;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSkipToFinal: () => void;
  onChangeSpeed: (speed: number) => void;
  onScrub: (progress: number) => void;
}

export function TimelineBar({
  plan,
  progress,
  isPlaying,
  hasStarted,
  selectionChanged,
  speed,
  activeStep,
  cleanTheater,
  onTogglePlay,
  onReplay,
  onSkipToFinal,
  onChangeSpeed,
  onScrub,
}: TimelineBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoverInfo, setHoverInfo] = useState<{ pct: number; step: SynthesisStep } | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  useEffect(() => {
    const onWindowPointerEnd = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      if (e.type === 'pointercancel' || e.pointerType !== 'mouse') {
        setHoverInfo(null);
        return;
      }
      const rect = trackRef.current?.getBoundingClientRect();
      if (
        !rect ||
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        setHoverInfo(null);
      }
    };
    const onWindowBlur = () => {
      activePointerIdRef.current = null;
      setHoverInfo(null);
    };
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  const endSliderDrag = (e: ReactPointerEvent<HTMLDivElement>, forceClearHover: boolean) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture was already released
      }
    }
    if (forceClearHover || e.pointerType !== 'mouse') {
      setHoverInfo(null);
      return;
    }
    const rect = trackRef.current?.getBoundingClientRect();
    if (
      !rect ||
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      setHoverInfo(null);
    }
  };

  const computeProgressFromClientX = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return progress;
    const rect = el.getBoundingClientRect();
    // Timeline fills left-to-right for universal scientific playback clarity
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    return Math.max(0, Math.min(1, ratio));
  };

  const findStepAt = (p: number): SynthesisStep => {
    for (const s of plan.steps) {
      if (p >= s.tStart && p < s.tEnd) return s;
    }
    return plan.steps[plan.steps.length - 1];
  };

  const pct = Math.round(progress * 100);
  const elapsedSec = (progress * plan.totalDurationSeconds).toFixed(1);
  const totalSec = plan.totalDurationSeconds.toFixed(1);

  const playLabel = isPlaying
    ? 'توقف موقت'
    : progress >= 0.999
      ? selectionChanged
        ? 'سنتز جدید'
        : 'پخش مجدد'
      : hasStarted
        ? 'ادامه'
        : 'شروع سنتز';

  const playTitle = isPlaying
    ? 'توقف موقت (Space)'
    : progress >= 0.999
      ? selectionChanged
        ? 'شروع سنتز ترکیب جدید (Space)'
        : 'پخش مجدد سنتز از ابتدا (Space)'
      : hasStarted
        ? 'ادامه سنتز (Space)'
        : 'شروع سنتز دسته‌گل (Space)';

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3 transition-opacity ${
        cleanTheater ? 'opacity-80 hover:opacity-100' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-slate-700/50 bg-[#070d1d]/88 px-3.5 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        {/* Top Row: Playback Controls + Active Chapter + Speed + Skip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {/* Play / Pause */}
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(56,189,248,0.35)] transition hover:bg-sky-400 active:scale-[0.98]"
              title={playTitle}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>{playLabel}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{playLabel}</span>
                </>
              )}
            </button>

            {/* Replay from 0% (Zero recomputation from cache) */}
            <button
              type="button"
              onClick={onReplay}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/80 text-slate-300 transition hover:border-sky-400/50 hover:text-white"
              title="پخش مجدد الگوی قطعی از ابتدا"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Skip directly to completed 3D bouquet */}
            <button
              type="button"
              onClick={onSkipToFinal}
              disabled={progress >= 0.999 && !selectionChanged}
              className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              title="پرش مستقیم به نتیجه نهایی سه‌بعدی"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">نتیجه نهایی</span>
            </button>
          </div>

          {/* Center status pill */}
          <div className="hidden min-w-0 flex-1 items-center justify-center gap-2 px-2 text-xs md:flex">
            {progress >= 0.999 ? (
              <span className="truncate font-semibold text-emerald-300">
                سنتز کامل شد · آزادانه بچرخانید و بررسی کنید
              </span>
            ) : activeStep && hasStarted ? (
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: activeStep.color }}
                />
                <span className="truncate font-semibold text-slate-100">
                  {activeStep.titleFa}
                </span>
                <span dir="ltr" className="shrink-0 font-mono text-[11px] text-sky-300">
                  {MOLECULES_BY_ID[activeStep.moleculeId]?.formula}
                </span>
              </div>
            ) : (
              <span className="truncate text-slate-400">
                آماده سنتز {toPersianDigits(plan.steps.length)} مرحله مولکولی قطعی
              </span>
            )}
          </div>

          {/* Speed Control Selector (Slow down 0.25x / 0.5x — Normal 1x — Speed up 2x / 4x) */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-700/60 bg-slate-900/80 p-0.5">
            <Gauge className="mx-1 h-3.5 w-3.5 text-slate-400" />
            <div dir="ltr" className="flex items-center gap-0.5">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onChangeSpeed(sp)}
                  className={`rounded-lg px-1.5 py-1 font-mono text-[11px] font-medium transition ${
                    speed === sp
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title={`سرعت شبیه‌سازی ${sp}×`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Colored Molecular-Chapter Scrubber Track */}
        <div className="mt-2.5 flex items-center gap-2.5">
          <span dir="ltr" className="w-10 text-left font-mono text-[11px] text-slate-300">
            {toPersianDigits(pct)}٪
          </span>

          <div
            ref={trackRef}
            dir="ltr"
            role="slider"
            aria-label="خط زمان سنتز مولکولی"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            tabIndex={0}
            className="relative flex h-5 flex-1 cursor-pointer touch-none select-none items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:rounded-full"
            onKeyDown={(e) => {
              const step = e.shiftKey ? 0.1 : 0.02;
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                onScrub(Math.min(1, progress + step));
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onScrub(Math.max(0, progress - step));
              } else if (e.key === 'Home') {
                e.preventDefault();
                onScrub(0);
              } else if (e.key === 'End') {
                e.preventDefault();
                onScrub(1);
              }
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
                return;
              }
              activePointerIdRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore if synthetic pointer event has no active capture target
              }
              const p = computeProgressFromClientX(e.clientX);
              setHoverInfo({ pct: p * 100, step: findStepAt(p) });
              onScrub(p);
            }}
            onPointerMove={(e) => {
              if (activePointerIdRef.current !== null) {
                if (e.pointerId !== activePointerIdRef.current) return;
                const p = computeProgressFromClientX(e.clientX);
                setHoverInfo({ pct: p * 100, step: findStepAt(p) });
                onScrub(p);
                return;
              }
              if (e.pointerType === 'mouse') {
                const p = computeProgressFromClientX(e.clientX);
                setHoverInfo({ pct: p * 100, step: findStepAt(p) });
              }
            }}
            onPointerUp={(e) => endSliderDrag(e, false)}
            onPointerCancel={(e) => endSliderDrag(e, true)}
            onLostPointerCapture={(e) => endSliderDrag(e, e.pointerType !== 'mouse')}
            onPointerLeave={() => {
              if (activePointerIdRef.current === null) setHoverInfo(null);
            }}
          >
            {/* Hover Molecular Chapter Tooltip */}
            {hoverInfo && (
              <div
                dir="rtl"
                className="pointer-events-none absolute -top-9 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-600/70 bg-slate-950/95 px-2.5 py-1 text-[11px] text-slate-100 shadow-lg"
                style={{ left: `${Math.min(92, Math.max(8, hoverInfo.pct))}%` }}
              >
                <span className="font-semibold">{hoverInfo.step.titleFa}</span>
                <span dir="ltr" className="mr-1.5 font-mono text-[10px] text-sky-300">
                  {MOLECULES_BY_ID[hoverInfo.step.moleculeId]?.formula}
                </span>
              </div>
            )}

            {/* Background segmented chapters */}
            <div className="relative flex h-2 w-full overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-slate-700/60">
              {plan.steps.map((st) => {
                const widthPct = (st.tEnd - st.tStart) * 100;
                const fillRatio = Math.max(
                  0,
                  Math.min(1, (progress - st.tStart) / Math.max(1e-5, st.tEnd - st.tStart)),
                );
                return (
                  <div
                    key={st.index}
                    className="relative h-full border-r border-slate-950/70 last:border-r-0"
                    style={{ width: `${widthPct}%` }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${fillRatio * 100}%`,
                        backgroundColor: st.color,
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Playhead handle */}
            <div
              className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.9)]"
              style={{ left: `${progress * 100}%` }}
            />
          </div>

          <span dir="ltr" className="hidden w-20 text-right font-mono text-[10px] text-slate-400 sm:inline">
            {elapsedSec}s / {totalSec}s
          </span>
        </div>
      </div>
    </div>
  );
}
