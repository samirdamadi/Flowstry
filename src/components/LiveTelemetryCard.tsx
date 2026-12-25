import { CheckCircle2, Microscope } from 'lucide-react';
import { FLOWERS_BY_ID } from '../chemistry/flowers';
import { MOLECULES_BY_ID } from '../chemistry/molecules';
import type { SynthesisPlan, SynthesisStep } from '../types/chemistry';
import { toPersianDigits } from '../utils/prng';

interface LiveTelemetryCardProps {
  plan: SynthesisPlan;
  activeStep: SynthesisStep | null;
  progress: number;
  hasStarted: boolean;
  drawerOpen: boolean;
  onInspectMolecule: (moleculeId: string) => void;
  onOpenMoleculeLedger: () => void;
}

/**
 * Minimal, serene molecular status badge in top-left (desktop) or compact top pill (mobile).
 * Keeps the 3D canvas uncluttered while offering 1-click access to the full 3D Molecule Inspector.
 */
export function LiveTelemetryCard({
  plan,
  activeStep,
  progress,
  hasStarted,
  drawerOpen,
  onInspectMolecule,
  onOpenMoleculeLedger,
}: LiveTelemetryCardProps) {
  if (!hasStarted) return null;

  const isComplete = progress >= 0.998;

  if (isComplete) {
    return (
      <div
        className={`pointer-events-none fixed inset-x-3 top-[4.15rem] z-20 flex justify-center md:inset-x-auto md:left-4 md:top-[4.5rem] md:justify-start ${
          drawerOpen ? 'hidden md:flex' : 'flex'
        }`}
      >
        <button
          type="button"
          onClick={onOpenMoleculeLedger}
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-emerald-500/35 bg-[#070d1d]/84 px-3.5 py-1.5 text-xs shadow-xl backdrop-blur-xl transition hover:border-emerald-400/60"
          title="مشاهده فهرست کامل مولکول‌های این دسته‌گل"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="font-semibold text-emerald-200">سنتز کامل شد</span>
          <span className="text-slate-600">•</span>
          <span className="text-[11px] text-slate-300">
            {toPersianDigits(plan.uniqueMoleculeIds.length)} مولکول حقیقی
          </span>
        </button>
      </div>
    );
  }

  const mol = activeStep ? MOLECULES_BY_ID[activeStep.moleculeId] : null;
  if (!activeStep || !mol) return null;

  const targetName =
    activeStep.flowerId === 'foundation'
      ? 'ساقه‌ها و برگ‌ها'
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
    <div
      className={`pointer-events-none fixed inset-x-3 top-[4.15rem] z-20 flex justify-center md:inset-x-auto md:left-4 md:top-[4.5rem] md:justify-start ${
        drawerOpen ? 'hidden md:flex' : 'flex'
      }`}
    >
      <div className="pointer-events-auto w-full max-w-[300px] rounded-2xl border border-sky-500/30 bg-[#070d1d]/84 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl md:w-[272px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_8px_currentColor]"
              style={{ backgroundColor: mol.botanicalColor, color: mol.botanicalColor }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold text-white">{mol.nameFa}</span>
                <span
                  dir="ltr"
                  className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-200"
                >
                  {mol.formula}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10.5px] text-slate-400">
                گام {toPersianDigits(activeStep.index + 1)} از {toPersianDigits(plan.steps.length)}{' '}
                · <span className="text-slate-200">{targetName}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onInspectMolecule(mol.id)}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/90 px-2 py-1 text-[10.5px] font-medium text-sky-200 transition hover:border-sky-400/60 hover:text-white"
            title="بررسی سه‌بعدی ساختار و اطلاعات شیمیایی مولکول"
          >
            <Microscope className="h-3.5 w-3.5" />
            <span>جزئیات</span>
          </button>
        </div>

        <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800/90">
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
  );
}
