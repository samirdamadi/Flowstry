import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';
import { Atom, ExternalLink, RotateCw, ShieldCheck, X } from 'lucide-react';
import { ELEMENTS } from '../chemistry/elements';
import { MOLECULES_BY_ID } from '../chemistry/molecules';
import type { ElementSymbol } from '../types/chemistry';
import { toPersianDigits } from '../utils/prng';

interface MoleculeInspectorModalProps {
  moleculeId: string | null;
  onClose: () => void;
}

/**
 * Interactive 3D Molecular Structure Inspector Modal.
 * Renders the complete all-atom 3D ball-and-stick geometry (with parallel twin double bonds,
 * Phong sphere lighting, depth sorting, and smooth pointer drag-to-rotate) on a dedicated HiDPI canvas
 * so zero extra WebGL contexts are consumed.
 */
export function MoleculeInspectorModal({
  moleculeId,
  onClose,
}: MoleculeInspectorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backdropPointerDownRef = useRef(false);
  const rotRef = useRef<{
    yaw: number;
    pitch: number;
    dragging: boolean;
    activePointerId: number | null;
    lastX: number;
    lastY: number;
  }>({ yaw: 0.55, pitch: 0.35, dragging: false, activePointerId: null, lastX: 0, lastY: 0 });

  const molecule = moleculeId ? MOLECULES_BY_ID[moleculeId] : null;

  const endCanvasDrag = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (rotRef.current.activePointerId !== e.pointerId) return;
    rotRef.current.dragging = false;
    rotRef.current.activePointerId = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture was already released
      }
    }
  };

  useEffect(() => {
    rotRef.current.dragging = false;
    rotRef.current.activePointerId = null;
    rotRef.current.yaw = 0.55;
    rotRef.current.pitch = 0.35;
    backdropPointerDownRef.current = false;
    if (!molecule) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 360;
      const h = canvas.clientHeight || 280;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle laboratory radial studio backdrop
      const bg = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, Math.max(w, h) * 0.6);
      bg.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
      bg.addColorStop(1, 'rgba(5, 8, 17, 0.0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (!rotRef.current.dragging) {
        rotRef.current.yaw += 0.008;
      }

      const { yaw, pitch } = rotRef.current;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const scale = (Math.min(w, h) * 0.39) / Math.max(2.0, molecule.radius);
      const camZ = Math.max(22, molecule.radius * 3.8);

      const projected = molecule.atoms.map((a) => {
        // Rotate Y then X
        const x1 = a.pos[0] * cy - a.pos[2] * sy;
        const z1 = a.pos[0] * sy + a.pos[2] * cy;
        const y2 = a.pos[1] * cp - z1 * sp;
        const z2 = a.pos[1] * sp + z1 * cp;
        const persp = camZ / (camZ - z2);
        return {
          element: a.element,
          charge: a.charge,
          sx: w / 2 + x1 * scale * persp,
          sy: h / 2 - y2 * scale * persp,
          z: z2,
          r: ELEMENTS[a.element].displayRadius * scale * persp * 0.72,
        };
      });

      // Build depth-sorted draw queue of bonds + atoms
      type DrawItem =
        | { kind: 'bond'; z: number; from: number; to: number; order: number }
        | { kind: 'atom'; z: number; idx: number };

      const items: DrawItem[] = [];
      molecule.bonds.forEach((b) => {
        const z = (projected[b.from].z + projected[b.to].z) * 0.5;
        items.push({ kind: 'bond', z, from: b.from, to: b.to, order: b.order });
      });
      projected.forEach((p, idx) => {
        items.push({ kind: 'atom', z: p.z, idx });
      });
      items.sort((a, b) => a.z - b.z);

      for (const it of items) {
        if (it.kind === 'bond') {
          const p1 = projected[it.from];
          const p2 = projected[it.to];
          const dx = p2.sx - p1.sx;
          const dy = p2.sy - p1.sy;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = -dy / dist;
          const ny = dx / dist;

          ctx.lineCap = 'round';
          if (it.order >= 2) {
            const off = Math.max(2.2, Math.min(4.2, scale * 0.1));
            ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
            ctx.lineWidth = Math.max(1.8, scale * 0.085);
            ctx.beginPath();
            ctx.moveTo(p1.sx + nx * off, p1.sy + ny * off);
            ctx.lineTo(p2.sx + nx * off, p2.sy + ny * off);
            ctx.moveTo(p1.sx - nx * off, p1.sy - ny * off);
            ctx.lineTo(p2.sx - nx * off, p2.sy - ny * off);
            ctx.stroke();
          } else {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)';
            ctx.lineWidth = Math.max(2.2, scale * 0.11);
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();
          }
        } else {
          const p = projected[it.idx];
          const cpk = ELEMENTS[p.element].cpkColor;
          const minR = p.element === 'H' ? 2.2 : p.element === 'Mg' ? 6.2 : 3.4;
          const r = Math.max(minR, p.r);
          const grad = ctx.createRadialGradient(
            p.sx - r * 0.32,
            p.sy - r * 0.34,
            r * 0.08,
            p.sx,
            p.sy,
            r,
          );
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.28, cpk);
          grad.addColorStop(1, '#090d16');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
          ctx.fill();

          if (p.element !== 'H' && (r >= 7 || p.element === 'Mg' || p.charge)) {
            const chargeTag =
              p.charge === 1
                ? '⁺'
                : p.charge === -1
                  ? '⁻'
                  : p.charge === 2
                    ? '²⁺'
                    : p.charge === -2
                      ? '²⁻'
                      : p.charge && p.charge > 2
                        ? `${p.charge}⁺`
                        : p.charge && p.charge < -2
                          ? `${Math.abs(p.charge)}⁻`
                          : '';
            const label = `${p.element}${chargeTag}`;
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            ctx.font = `600 ${Math.round(Math.max(7.5, Math.min(11, r * 0.68)))}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, p.sx, p.sy + 0.5);
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      if (rotRef.current.activePointerId !== e.pointerId) return;
      rotRef.current.dragging = false;
      rotRef.current.activePointerId = null;
    };
    const onWindowBlur = () => {
      rotRef.current.dragging = false;
      rotRef.current.activePointerId = null;
    };
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    window.addEventListener('blur', onWindowBlur);

    rafId = requestAnimationFrame(render);
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      window.removeEventListener('blur', onWindowBlur);
      rotRef.current.dragging = false;
      rotRef.current.activePointerId = null;
      cancelAnimationFrame(rafId);
    };
  }, [molecule]);

  useEffect(() => {
    if (!molecule) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [molecule, onClose]);

  if (!molecule) return null;

  const elementEntries = (Object.entries(molecule.formulaCounts) as Array<[ElementSymbol, number]>).filter(
    ([, n]) => n > 0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-md sm:p-4"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropPointerDownRef.current) {
          onClose();
        }
        backdropPointerDownRef.current = false;
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={molecule.nameFa}
        className="flex max-h-[90vh] supports-[max-height:90dvh]:max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-sky-400/35 bg-[#080f21] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className="h-3.5 w-3.5 rounded-full shadow-[0_0_12px_currentColor]"
              style={{ backgroundColor: molecule.botanicalColor, color: molecule.botanicalColor }}
            />
            <div>
              <h2 className="text-base font-bold text-white">{molecule.nameFa}</h2>
              <div dir="ltr" className="text-left font-mono text-xs text-sky-300">
                {molecule.nameEn} · {molecule.formula}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700/70 bg-slate-900 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: 3D Interactive Canvas + Scientific Specification (scrolls cleanly on short/mobile viewports) */}
        <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
          {/* Interactive 3D Molecule Canvas */}
          <div className="relative flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#050914]">
            <canvas
              ref={canvasRef}
              className="h-[190px] [@media(max-height:450px)]:h-[155px] w-full cursor-grab touch-none active:cursor-grabbing sm:h-[225px] md:h-[260px]"
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                if (
                  rotRef.current.activePointerId !== null &&
                  rotRef.current.activePointerId !== e.pointerId
                ) {
                  return;
                }
                rotRef.current.dragging = true;
                rotRef.current.activePointerId = e.pointerId;
                rotRef.current.lastX = e.clientX;
                rotRef.current.lastY = e.clientY;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore if synthetic pointer event has no active capture target
                }
              }}
              onPointerMove={(e) => {
                if (!rotRef.current.dragging || rotRef.current.activePointerId !== e.pointerId) {
                  return;
                }
                const dx = e.clientX - rotRef.current.lastX;
                const dy = e.clientY - rotRef.current.lastY;
                rotRef.current.lastX = e.clientX;
                rotRef.current.lastY = e.clientY;
                rotRef.current.yaw += dx * 0.012;
                rotRef.current.pitch = Math.max(
                  -1.45,
                  Math.min(1.45, rotRef.current.pitch + dy * 0.012),
                );
              }}
              onPointerUp={endCanvasDrag}
              onPointerCancel={endCanvasDrag}
              onLostPointerCapture={endCanvasDrag}
            />

            <div className="flex items-center justify-between border-t border-slate-800/80 px-3 py-1.5 text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <RotateCw className="h-3 w-3 text-sky-400" />
                برای چرخش سه‌بعدی بکشید
              </span>
              <span className="text-slate-300">
                {toPersianDigits(molecule.atoms.length)} اتم ·{' '}
                {toPersianDigits(molecule.bonds.length)} پیوند
              </span>
            </div>
          </div>

          {/* Academic Phytochemical Datasheet */}
          <div className="flex flex-col justify-between space-y-3 text-xs">
            <div className="space-y-2.5">
              <div>
                <div className="text-[10px] text-slate-400">نام سیستماتیک آیوپاک (IUPAC)</div>
                <div
                  dir="ltr"
                  className="mt-0.5 break-words rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-left font-mono text-[11px] text-slate-200"
                >
                  {molecule.iupac}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2">
                  <div className="text-[10px] text-slate-400">فرمول شیمیایی</div>
                  <div dir="ltr" className="mt-0.5 text-right font-mono text-sm font-bold text-sky-300">
                    {molecule.formula}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2">
                  <div className="text-[10px] text-slate-400">جرم مولی دقیق</div>
                  <div dir="ltr" className="mt-0.5 text-right font-mono text-sm font-bold text-emerald-300">
                    {molecule.molarMass.toFixed(2)} g/mol
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                  <Atom className="h-3.5 w-3.5" />
                  <span>{molecule.categoryFa}</span>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-300">
                  {molecule.descriptionFa}
                </p>
              </div>

              {/* Verified Chemical Registry & 3D Provenance */}
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-2">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="flex items-center gap-1 font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>ساختار سه‌بعدی مرجع</span>
                  </span>
                  <span dir="ltr" className="font-mono text-[9.5px] text-emerald-200/90">
                    {molecule.source3d}
                  </span>
                </div>
                <div dir="ltr" className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                  <a
                    href={`https://pubchem.ncbi.nlm.nih.gov/compound/${molecule.pubchemCid}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded bg-slate-950/70 px-2 py-1 text-sky-300 transition hover:bg-slate-900 hover:text-sky-200"
                    title="مشاهده پرونده مولکول در پایگاه PubChem (NIH)"
                  >
                    <span>CID {molecule.pubchemCid}</span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
                  </a>
                  <div className="flex items-center justify-between rounded bg-slate-950/70 px-2 py-1 text-slate-200">
                    <span className="text-slate-400">CAS</span>
                    <span>{molecule.casNumber}</span>
                  </div>
                </div>
                <div
                  dir="ltr"
                  className="mt-1 truncate rounded bg-slate-950/70 px-2 py-1 text-left font-mono text-[9.5px] text-slate-300"
                  title={`InChIKey: ${molecule.inchiKey}`}
                >
                  <span className="text-slate-500">InChIKey: </span>
                  {molecule.inchiKey}
                </div>
                <div
                  dir="ltr"
                  className="mt-1 truncate rounded bg-slate-950/70 px-2 py-1 text-left font-mono text-[9.5px] text-slate-300 select-text"
                  title={`Isomeric SMILES: ${molecule.smiles}`}
                >
                  <span className="text-slate-500">SMILES: </span>
                  {molecule.smiles}
                </div>
              </div>
            </div>

            {/* CPK Elemental Inventory */}
            <div>
              <div className="mb-1.5 text-[10px] text-slate-400">ترکیب عنصری (کد رنگ CPK)</div>
              <div className="flex flex-wrap gap-1.5">
                {elementEntries.map(([el, count]) => (
                  <span
                    key={el}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900 px-2 py-1 text-[11px]"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: ELEMENTS[el].cpkColor }}
                    />
                    <span className="text-slate-300">{ELEMENTS[el].nameFa}</span>
                    <span dir="ltr" className="font-mono font-bold text-white">
                      {el}: {toPersianDigits(count)}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
