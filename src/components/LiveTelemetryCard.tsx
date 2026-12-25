import { Atom, CheckCircle2, Microscope, Sparkles } from 'lucide-react';
import { FLOWERS_BY_ID } from '../chemistry/flowers';
import { MOLECULES_BY_ID } from '../chemistry/molecules';
import type { SynthesisPlan, SynthesisStep } from '../types/chemistry';
import { toPersianDigits } from '../utils/prng';

interface LiveTelemetryCardProps {
  plan: SynthesisPlan;
  activeStep: SynthesisStep | null;
  progress: number;
  hasStarted: boolean;
  fromCache: boolean;
  drawerOpen: boolean;
  onInspectMolecule: (moleculeId: string) => void;
}

export function LiveTelemetryCard({
  plan,
  activeStep,
  progress,
  hasStarted,
  fromCache,
  drawerOpen,
  onInspectMolecule,
}: LiveTelemetryCardProps) {
  const isComplete = progress >= 0.998;

  // Count docked units & atoms deterministically at current progress
  let dockedUnits = 0;
  let dockedAtoms = 0;
  let dockedBonds = 0;
  for (let i = 0; i < plan.units.length; i++) {
    const u = plan.units[i];
    if (progress >= u.tDock) {
      dockedUnits++;
      const m = MOLECULES_BY_ID[u.moleculeId];
      dockedAtoms += m.microAtoms.length;
      dockedBonds += m.microBonds.length;
    }
  }

  if (!hasStarted) {
    return (
      <aside className="pointer-events-auto fixed left-3 top-[4.4rem] z-20 hidden w-[290px] rounded-2xl border border-slate-700/50 bg-[#070d1d]/82 p-3.5 shadow-2xl backdrop-blur-xl md:block">
        <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
          <Sparkles className="h-4 w-4" />
          <span>وضعیت راکتور سنتز سه‌بعدی</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          گونه‌های گیاهی دلخواه را از پنل کارگاه انتخاب کرده و دکمه{' '}
          <strong className="text-sky-200">«شروع سنتز دسته‌گل»</strong> را بزنید تا
          مولکول‌های حقیقی هر گل به‌صورت زنده در فضای سه‌بعدی جای‌گیری کنند.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800 pt-2.5 text-[11px]">
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5">
            <div className="text-slate-400">الگوهای آماده</div>
            <div className="mt-0.5 font-bold text-slate-100">۶۳ ترکیب قطعی</div>
          </div>
          <div className="rounded-lg bg-slate-900/75 px-2.5 py-1.5">
            <div className="text-slate-400">بانک مولکولی</div>
            <div className="mt-0.5 font-bold text-slate-100">۲۶ ترکیب حقیقی</div>
          </div>
        </div>
      </aside>
    );
  }

  if (isComplete) {
    return (
      <>
        {/* Compact Mobile Completion Pill */}
        {!drawerOpen && (
          <div className="pointer-events-none fixed inset-x-3 top-[4rem] z-20 flex justify-center md:hidden">
            <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-emerald-500/40 bg-[#070d1d]/88 px-3.5 py-1.5 text-[11px] shadow-xl backdrop-blur-xl">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="font-bold text-emerald-200">سنتز کامل شد</span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-200">
                {toPersianDigits(plan.uniqueMoleculeIds.length)} مولکول ·{' '}
                {toPersianDigits(plan.totalMicroAtoms)} اتم
              </span>
            </div>
          </div>
        )}

        <aside className="pointer-events-auto fixed left-3 top-[4.4rem] z-20 hidden w-[300px] rounded-2xl border border-emerald-500/35 bg-[#070d1d]/86 p-3.5 shadow-2xl backdrop-blur-xl md:block">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>گزارش نهایی سنتز مولکولی</span>
            </div>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
              ۱۰۰٪
            </span>
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
            ساختار سه‌بعدی دسته‌گل با موفقیت کامل سنتز شد. می‌توانید مدل را آزادانه بچرخانید،
            بزرگ‌نمایی کنید یا هر مولکول را در فهرست بررسی نمایید.
          </p>

          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2">
              <div className="font-mono text-sm font-bold text-sky-300">
                {toPersianDigits(plan.uniqueMoleculeIds.length)}
              </div>
              <div className="text-[10px] text-slate-400">گونه مولکول</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2">
              <div className="font-mono text-sm font-bold text-emerald-300">
                {toPersianDigits(plan.totalMicroAtoms)}
              </div>
              <div className="text-[10px] text-slate-400">اتم سه‌بعدی</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2">
              <div className="font-mono text-sm font-bold text-amber-300">
                {toPersianDigits(plan.totalMicroBonds)}
              </div>
              <div className="text-[10px] text-slate-400">پیوند کووالانسی</div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2 text-[10px] text-slate-400">
            <span>امضای قطعی:</span>
            <span dir="ltr" className="font-mono text-slate-200">
              {plan.fingerprint}
            </span>
          </div>
          <div className="mt-1 text-[10px] text-emerald-400/90">
            {fromCache
              ? '✓ بازیابی‌شده از کش قطعی بدون محاسبه مجدد'
              : '✓ محاسبه‌شده و ذخیره‌شده در حافظه برای بازپخش فوری'}
          </div>
        </aside>
      </>
    );
  }

  const mol = activeStep ? MOLECULES_BY_ID[activeStep.moleculeId] : null;
  if (!activeStep || !mol) return null;

  const targetName =
    activeStep.flowerId === 'foundation'
      ? 'ساقه‌ها و بافت کلروفیل'
      : FLOWERS_BY_ID[activeStep.flowerId].nameFa;

  const stepProgress = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        ((progress - activeStep.tStart) / Math.max(1e-5, activeStep.tEnd - activeStep.tStart)) *
          100,
      ),
    ),
  );

  return (
    <>
      {/* Compact Mobile Live Molecule Telemetry HUD (always visible during live synthesis on phones) */}
      {!drawerOpen && (
        <div className="pointer-events-none fixed inset-x-3 top-[4rem] z-20 flex justify-center md:hidden">
          <div className="pointer-events-auto w-full max-w-sm rounded-xl border border-sky-500/35 bg-[#070d1d]/88 px-3 py-2 shadow-xl backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_8px_currentColor]"
                  style={{ backgroundColor: mol.botanicalColor, color: mol.botanicalColor }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-white">{mol.nameFa}</span>
                    <span dir="ltr" className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-200">
                      {mol.formula}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-slate-300">
                    گام {toPersianDigits(activeStep.index + 1)}/{toPersianDigits(plan.steps.length)} · مقصد:{' '}
                    <span className="text-sky-200">{targetName}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onInspectMolecule(mol.id)}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/90 px-2 py-1 text-[10px] font-medium text-sky-200"
                title="بررسی کامل ساختار مولکول"
              >
                <Microscope className="h-3 w-3" />
                <span>جزئیات</span>
              </button>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${stepProgress}%`,
                  backgroundColor: mol.botanicalColor,
                }}
              />
            </div>
          </div>
        </div>
      )}

      <aside className="pointer-events-auto fixed left-3 top-[4.4rem] z-20 hidden w-[308px] rounded-2xl border border-sky-500/30 bg-[#070d1d]/86 p-3.5 shadow-2xl backdrop-blur-xl md:block">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
          <Atom className="h-3.5 w-3.5 animate-spin" style={{ animationDuration: '5s' }} />
          <span>
            تله‌متری مولکولی زنده · گام {toPersianDigits(activeStep.index + 1)} از{' '}
            {toPersianDigits(plan.steps.length)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onInspectMolecule(mol.id)}
          className="flex items-center gap-1 rounded-md border border-slate-700/70 bg-slate-900/80 px-2 py-0.5 text-[10px] text-slate-200 transition hover:border-sky-400/60 hover:text-sky-200"
          title="بررسی کامل ساختار مولکول"
        >
          <Microscope className="h-3 w-3" />
          <span>جزئیات</span>
        </button>
      </div>

      {/* Molecule Primary Identity */}
      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full shadow-[0_0_10px_currentColor]"
              style={{ backgroundColor: mol.botanicalColor, color: mol.botanicalColor }}
            />
            <h3 className="truncate text-sm font-bold text-white">{mol.nameFa}</h3>
          </div>
          <div dir="ltr" className="mt-0.5 text-left font-mono text-[11px] text-slate-300">
            {mol.nameEn}
          </div>
        </div>
        <div
          dir="ltr"
          className="shrink-0 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2 py-1 font-mono text-xs font-bold text-sky-200"
        >
          {mol.formula}
        </div>
      </div>

      {/* Scientific Spec Grid */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
        <div className="rounded-lg bg-slate-900/70 px-2 py-1.5">
          <div className="text-[10px] text-slate-400">جرم مولی</div>
          <div dir="ltr" className="text-right font-mono font-semibold text-slate-100">
            {mol.molarMass.toFixed(2)} g/mol
          </div>
        </div>
        <div className="rounded-lg bg-slate-900/70 px-2 py-1.5">
          <div className="text-[10px] text-slate-400">مقصد گیاهی</div>
          <div className="truncate font-semibold text-slate-100">{targetName}</div>
        </div>
      </div>

      <div className="mt-2 rounded-lg border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-300">
        <span className="font-semibold text-sky-300">{mol.categoryFa}: </span>
        {mol.roleFa}
      </div>

      {/* Step Docking Progress */}
      <div className="mt-2.5">
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>پیشرفت استقرار این مولکول</span>
          <span>{toPersianDigits(stepProgress)}٪</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full transition-all duration-100"
            style={{
              width: `${stepProgress}%`,
              backgroundColor: mol.botanicalColor,
            }}
          />
        </div>
      </div>

      {/* Live Total Atom / Bond Counters */}
      <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2 text-[10px] text-slate-400">
        <span>
          واحدهای مستقر:{' '}
          <strong className="text-slate-200">
            {toPersianDigits(dockedUnits)}/{toPersianDigits(plan.units.length)}
          </strong>
        </span>
        <span>
          اتم:{' '}
          <strong className="text-emerald-300">{toPersianDigits(dockedAtoms)}</strong>
        </span>
        <span>
          پیوند:{' '}
          <strong className="text-amber-300">{toPersianDigits(dockedBonds)}</strong>
        </span>
      </div>
    </aside>
    </>
  );
}
