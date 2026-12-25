import { useState } from 'react';
import {
  Atom,
  Check,
  ChevronDown,
  Flower2,
  Microscope,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CURATED_PRESETS,
  FLOWERS,
  FLOWERS_BY_ID,
  maskToFlowerIds,
} from '../chemistry/flowers';
import { FOUNDATION_MOLECULE_IDS, MOLECULES_BY_ID } from '../chemistry/molecules';
import type { FlowerId, SynthesisPlan } from '../types/chemistry';
import { toPersianDigits } from '../utils/prng';

export type WorkshopTab = 'flowers' | 'molecules';

interface WorkshopPanelProps {
  open: boolean;
  tab: WorkshopTab;
  showTimeline: boolean;
  selectedMask: number;
  activeMask: number;
  hasStarted: boolean;
  plan: SynthesisPlan;
  progress: number;
  highlightMoleculeId: string | null;
  highlightFlowerId: FlowerId | null;
  onTabChange: (tab: WorkshopTab) => void;
  onToggleFlower: (flowerId: FlowerId) => void;
  onSelectPreset: (mask: number) => void;
  onStartSynthesis: () => void;
  onHighlightMolecule: (molId: string | null) => void;
  onHighlightFlower: (flowerId: FlowerId | null) => void;
  onInspectMolecule: (molId: string) => void;
  onClose: () => void;
}

export function WorkshopPanel({
  open,
  tab,
  showTimeline,
  selectedMask,
  activeMask,
  hasStarted,
  plan,
  progress,
  highlightMoleculeId,
  highlightFlowerId,
  onTabChange,
  onToggleFlower,
  onSelectPreset,
  onStartSynthesis,
  onHighlightMolecule,
  onHighlightFlower,
  onInspectMolecule,
  onClose,
}: WorkshopPanelProps) {
  const [presetsOpen, setPresetsOpen] = useState(false);

  if (!open) return null;

  const selectedIds = maskToFlowerIds(selectedMask);
  const selectionChanged = selectedMask !== activeMask;
  const totalSelectedMolecules = 2 + selectedIds.length * 4;

  // Build grouped ledger for active plan
  const ledgerGroups: Array<{
    key: string;
    titleFa: string;
    subtitleEn: string;
    flowerId: FlowerId | null;
    color: string;
    molIds: string[];
  }> = [
    {
      key: 'foundation',
      titleFa: 'پایه ساختاری و کلروفیل',
      subtitleEn: 'Cellulose & Chlorophyll a',
      flowerId: null,
      color: '#10b981',
      molIds: [...FOUNDATION_MOLECULE_IDS],
    },
    ...plan.blueprint.selectedFlowers.map((fId) => {
      const f = FLOWERS_BY_ID[fId];
      return {
        key: fId,
        titleFa: f.nameFa,
        subtitleEn: f.scientificName,
        flowerId: fId,
        color: f.primaryColor,
        molIds: f.moleculeIds,
      };
    }),
  ];

  const stepByMol = new Map(plan.steps.map((s) => [s.moleculeId, s]));
  const bottomClearanceClass = showTimeline
    ? 'bottom-[9.2rem] sm:bottom-[6.2rem]'
    : 'bottom-3 sm:bottom-4';

  return (
    <aside
      className={`fixed inset-x-3 top-[4.25rem] z-20 flex flex-col overflow-hidden rounded-2xl border border-slate-700/50 bg-[#070d1d]/90 shadow-[0_16px_50px_rgba(0,0,0,0.68)] backdrop-blur-xl sm:inset-x-auto sm:right-4 sm:top-[4.5rem] sm:w-[318px] sm:max-w-[calc(100vw-2rem)] ${bottomClearanceClass}`}
    >
      {/* Mobile-only Friendly Greeting Banner before first start */}
      {!hasStarted && (
        <div className="border-b border-sky-500/20 bg-sky-500/[0.07] px-3.5 py-2.5 text-center md:hidden">
          <div className="text-sm font-bold text-white">دسته گلت رو با سلیقه خودت بساز!</div>
          <div className="mt-0.5 text-[11px] text-slate-300">
            گل‌های دلخواهت را انتخاب کن و سنتز مولکولی را شروع کن
          </div>
        </div>
      )}

      {/* Clean 2-Tab Navigation */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-2.5 py-2">
        <div className="flex flex-1 gap-1 rounded-xl bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => onTabChange('flowers')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'flowers'
                ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flower2 className="h-3.5 w-3.5" />
            <span>انتخاب گل‌ها</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('molecules')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'molecules'
                ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Atom className="h-3.5 w-3.5" />
            <span>مولکول‌ها</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mr-1.5 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="بستن پنل"
          title="بستن پنل"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tab 1: Clean, Airy Flower Selector */}
      {tab === 'flowers' ? (
        <>
          <div className="flex-1 overflow-y-auto px-3 py-2.5 custom-scrollbar">
            {/* 6 Iranian Botanical Species — Clean Minimalist Cards */}
            <div className="space-y-1.5">
              {FLOWERS.map((flower) => {
                const checked = (selectedMask & flower.bit) !== 0;
                const isLastSelected = checked && selectedIds.length === 1;
                return (
                  <button
                    key={flower.id}
                    type="button"
                    onClick={() => onToggleFlower(flower.id)}
                    className={`group flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-right transition ${
                      checked
                        ? 'border-sky-400/50 bg-slate-900/90 shadow-[0_0_18px_rgba(56,189,248,0.08)]'
                        : 'border-slate-800/80 bg-slate-950/45 opacity-75 hover:border-slate-700 hover:opacity-100'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 shadow-inner"
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${flower.secondaryColor}, ${flower.primaryColor})`,
                        }}
                      >
                        <span
                          className="h-2 w-2 rounded-full border border-white/50 shadow"
                          style={{ backgroundColor: flower.accentColor }}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-100">
                          {flower.nameFa}
                        </div>
                        <div
                          dir="ltr"
                          className="truncate text-left font-mono text-[10px] italic text-slate-400"
                        >
                          {flower.scientificName}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        checked
                          ? 'border-sky-400 bg-sky-500 text-slate-950'
                          : 'border-slate-600 bg-slate-900'
                      }`}
                      title={isLastSelected ? 'حداقل یک گونه باید انتخاب شود' : undefined}
                    >
                      {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Secondary Hierarchy: Collapsible Curated Presets */}
            <div className="mt-3 rounded-xl border border-slate-800/80 bg-slate-950/45">
              <button
                type="button"
                onClick={() => setPresetsOpen((v) => !v)}
                aria-expanded={presetsOpen}
                className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-medium text-slate-300 transition hover:text-white"
              >
                <span>ترکیب‌های پیشنهادی آماده</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    presetsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {presetsOpen && (
                <div className="flex flex-wrap gap-1.5 border-t border-slate-800/70 px-2.5 py-2">
                  {CURATED_PRESETS.map((preset) => {
                    const isActive = selectedMask === preset.mask;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectPreset(preset.mask)}
                        className={`rounded-lg border px-2 py-1 text-[10.5px] font-medium transition ${
                          isActive
                            ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                            : 'border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        {preset.labelFa}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Bottom Primary Action */}
          <div className="border-t border-slate-800/80 bg-slate-950/75 p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                <strong className="text-sky-300">{toPersianDigits(selectedIds.length)}</strong> گونه
                انتخاب‌شده
              </span>
              <span>
                <strong className="text-emerald-300">
                  {toPersianDigits(totalSelectedMolecules)}
                </strong>{' '}
                مولکول حقیقی
              </span>
            </div>

            <button
              type="button"
              onClick={onStartSynthesis}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-sky-500 via-cyan-400 to-emerald-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_6px_26px_rgba(56,189,248,0.35)] transition hover:brightness-110 active:scale-[0.99]"
            >
              {!hasStarted ? (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>شروع سنتز دسته‌گل</span>
                </>
              ) : selectionChanged ? (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>سنتز دسته‌گل جدید</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4" />
                  <span>پخش مجدد سنتز</span>
                </>
              )}
            </button>
          </div>
        </>
      ) : (
        /* Tab 2: Academic Molecular Ledger, 3D Isolation & PubChem Inspector */
        <div className="flex flex-1 flex-col overflow-hidden">
          {(highlightMoleculeId || highlightFlowerId) && (
            <div className="flex items-center justify-between border-b border-sky-500/25 bg-sky-500/10 px-3 py-1.5 text-[11px] text-sky-200">
              <span>جداسازی سه‌بعدی فعال است</span>
              <button
                type="button"
                onClick={() => {
                  onHighlightMolecule(null);
                  onHighlightFlower(null);
                }}
                className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-sky-500/35"
              >
                نمایش همه
              </button>
            </div>
          )}

          <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5 custom-scrollbar">
            {ledgerGroups.map((grp) => {
              const flowerHighlighted =
                grp.flowerId !== null && highlightFlowerId === grp.flowerId;
              return (
                <div
                  key={grp.key}
                  className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-2"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      disabled={grp.flowerId === null}
                      onClick={() => {
                        if (!grp.flowerId) return;
                        onHighlightMolecule(null);
                        onHighlightFlower(flowerHighlighted ? null : grp.flowerId);
                      }}
                      className="flex min-w-0 items-center gap-1.5 text-right disabled:cursor-default"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: grp.color }}
                      />
                      <span
                        className={`truncate text-xs font-bold ${
                          flowerHighlighted ? 'text-sky-300' : 'text-slate-100'
                        }`}
                      >
                        {grp.titleFa}
                      </span>
                    </button>
                    <span dir="ltr" className="truncate font-mono text-[9.5px] italic text-slate-400">
                      {grp.subtitleEn}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {grp.molIds.map((mId) => {
                      const mol = MOLECULES_BY_ID[mId];
                      const step = stepByMol.get(mId);
                      const isDocked = step ? progress >= step.tEnd - 0.001 : false;
                      const isActive =
                        hasStarted && step ? progress >= step.tStart && progress < step.tEnd : false;
                      const isHighlighted = highlightMoleculeId === mId;

                      return (
                        <div
                          key={mId}
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                            isHighlighted
                              ? 'border-sky-400/65 bg-sky-500/15'
                              : isActive
                                ? 'border-amber-400/45 bg-amber-500/10'
                                : 'border-slate-800/60 bg-slate-950/60 hover:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onHighlightFlower(null);
                              onHighlightMolecule(isHighlighted ? null : mId);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-right"
                            title="کلیک برای برجسته‌سازی موقعیت این مولکول در دسته‌گل سه‌بعدی"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: mol.botanicalColor }}
                            />
                            <div className="min-w-0">
                              <div className="truncate text-[11px] font-semibold text-slate-100">
                                {mol.nameFa}
                              </div>
                              <div dir="ltr" className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                                <span className="text-sky-300">{mol.formula}</span>
                                <span>·</span>
                                <span>{mol.molarMass.toFixed(1)} g/mol</span>
                              </div>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            {isDocked && (
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="مستقر شده" />
                            )}
                            <button
                              type="button"
                              onClick={() => onInspectMolecule(mId)}
                              className="flex items-center gap-1 rounded-md border border-slate-700/70 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300 transition hover:border-sky-400/60 hover:text-sky-200"
                              title="باز کردن نمایشگر سه‌بعدی مولکول"
                            >
                              <Microscope className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
