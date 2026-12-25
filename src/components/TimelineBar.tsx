import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { Atom, FastForward, Pause, Play, Plus, RotateCcw, Sparkles } from 'lucide-react';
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
  cleanTheater: boolean;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSkipToFinal: () => void;
  onChangeSpeed: (speed: number) => void;
  onScrub: (progress: number) => void;
  onCreateAnother: () => void;
  onOpenMolecules: () => void;
}

export function TimelineBar({
  plan,
  progress,
  isPlaying,
  hasStarted,
  selectionChanged,
  speed,
  cleanTheater,
  onTogglePlay,
  onReplay,
  onSkipToFinal,
  onChangeSpeed,
  onScrub,
  onCreateAnother,
  onOpenMolecules,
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

  // Keep viewport serene before synthesis starts — Timeline appears once user starts building!
  if (!hasStarted) return null;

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
  const isComplete = progress >= 0.998;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-3.5 z-30 flex justify-center px-3 transition-opacity ${
        cleanTheater ? 'opacity-75 hover:opacity-100' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-slate-700/60 bg-[#091022]/90 px-3.5 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.68)] backdrop-blur-xl">
        {/* Completed State: Prominent Create Another Bouquet CTA + Quick Actions */}
        {isComplete ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {selectionChanged ? (
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-sky-500 via-cyan-400 to-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[0_0_22px_rgba(56,189,248,0.38)] transition hover:brightness-110 active:scale-[0.98]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>سنتز دسته‌گل انتخاب‌شده</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCreateAnother}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-sky-500 via-cyan-400 to-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-[0_0_22px_rgba(56,189,248,0.38)] transition hover:brightness-110 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                  <span>ساخت دسته‌گل جدید</span>
                </button>
              )}

              <button
                type="button"
                onClick={onReplay}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/80 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-400/50 hover:text-white"
                title="پخش مجدد همین دسته‌گل از حافظه قطعی"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>پخش مجدد</span>
              </button>

              {!cleanTheater && (
                <button
                  type="button"
                  onClick={onOpenMolecules}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/80 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-400/50 hover:text-white"
                  title="بررسی مولکول‌های سازنده این دسته‌گل"
                >
                  <Atom className="h-3.5 w-3.5 text-sky-400" />
                  <span className="hidden sm:inline">مولکول‌ها</span>
                </button>
              )}
            </div>

            <span className="hidden text-[11px] text-slate-400 sm:inline">
              برای چرخش سه‌بعدی بکشید
            </span>
          </div>
        ) : (
          /* Active Synthesis State: Clean Playback, Skip & Speed Controls */
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(56,189,248,0.32)] transition hover:bg-sky-400 active:scale-[0.98]"
                title={isPlaying ? 'توقف موقت (Space)' : 'ادامه سنتز (Space)'}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    <span>توقف</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>ادامه</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onReplay}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/80 text-slate-300 transition hover:border-sky-400/50 hover:text-white"
                title="پخش مجدد از ابتدا"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onSkipToFinal}
                className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
                title="پرش مستقیم به نتیجه نهایی سه‌بعدی"
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>نتیجه نهایی</span>
              </button>
            </div>

            {/* Compact Speed Selector */}
            <div dir="ltr" className="flex items-center gap-0.5 rounded-xl border border-slate-700/60 bg-slate-900/80 p-0.5">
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
        )}

        {/* Sleek Color-Coded Molecular Chapter Scrubber */}
        <div className="mt-2 flex items-center gap-2.5">
          <span dir="ltr" className="w-9 text-left font-mono text-[10.5px] text-slate-400">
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
            className="relative flex h-5 flex-1 cursor-pointer touch-none select-none items-center focus:outline-none focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-sky-400/70"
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

            <div className="relative flex h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-slate-700/50">
              {plan.steps.map((st) => {
                const widthPct = (st.tEnd - st.tStart) * 100;
                const fillRatio = Math.max(
                  0,
                  Math.min(1, (progress - st.tStart) / Math.max(1e-5, st.tEnd - st.tStart)),
                );
                return (
                  <div
                    key={st.index}
                    className="relative h-full border-r border-slate-950/60 last:border-r-0"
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

            <div
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.9)]"
              style={{ left: `${progress * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
