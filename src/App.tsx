import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Sparkles } from 'lucide-react';
import {
  getActiveStepAtProgress,
  getOrBuildSynthesisPlan,
} from './bouquet/synthesisEngine';
import { FLOWERS_BY_ID } from './chemistry/flowers';
import { HeaderBar } from './components/HeaderBar';
import { LiveTelemetryCard } from './components/LiveTelemetryCard';
import { MoleculeInspectorModal } from './components/MoleculeInspectorModal';
import { PasswordGate, readSessionUnlocked } from './components/PasswordGate';
import { TimelineBar } from './components/TimelineBar';
import { WorkshopPanel, type WorkshopTab } from './components/WorkshopPanel';
import { BouquetScene } from './scene/BouquetScene';
import type {
  CameraPreset,
  ColorMode,
  FlowerId,
  RenderMode,
} from './types/chemistry';

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Lab Scene Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#050811] p-6 text-center">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-slate-900/90 p-6">
            <h2 className="text-base font-bold text-rose-300">
              خطا در راه‌اندازی موتور گرافیکی سه‌بعدی (WebGL)
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              مرورگر یا کارت گرافیک شما نتوانست محیط رندر سه‌بعدی WebGL را مقداردهی کند.
              لطفاً شتاب‌دهی سخت‌افزاری مرورگر را بررسی کرده و صفحه را بارگذاری مجدد نمایید.
            </p>
            <div dir="ltr" className="mt-3 rounded bg-slate-950 p-2 font-mono text-[10px] text-rose-200">
              {this.state.message}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Default initial triad: Shiraz Narcissus + Kashan Damask Rose + Persian Saffron Crocus (mask #11) */
const DEFAULT_MASK = 1 | 2 | 8;

export default function App() {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => readSessionUnlocked());

  const [selectedMask, setSelectedMask] = useState<number>(DEFAULT_MASK);
  const [synthesizedMask, setSynthesizedMask] = useState<number>(DEFAULT_MASK);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [speed, setSpeed] = useState<number>(1);
  const [isCacheReplay, setIsCacheReplay] = useState<boolean>(false);

  const [colorMode, setColorMode] = useState<ColorMode>('botanical');
  const [renderMode, setRenderMode] = useState<RenderMode>('hybrid');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('three-quarter');
  const [cameraPresetNonce, setCameraPresetNonce] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [workshopTab, setWorkshopTab] = useState<WorkshopTab>('flowers');
  const [cleanTheater, setCleanTheater] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [highlightMoleculeId, setHighlightMoleculeId] = useState<string | null>(null);
  const [highlightFlowerId, setHighlightFlowerId] = useState<FlowerId | null>(null);
  const [inspectedMoleculeId, setInspectedMoleculeId] = useState<string | null>(null);

  // Zero-re-render refs read inside R3F useFrame loops & rapid event handlers
  const progressRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const speedRef = useRef<number>(1);
  const hasStartedRef = useRef<boolean>(false);
  const synthesizedMaskRef = useRef<number>(DEFAULT_MASK);
  const synthesizedMasksRef = useRef<Set<number>>(new Set());

  // Keep previewed activeMask synced with selectedMask before the first synthesis starts
  const activeMask = hasStarted ? synthesizedMask : selectedMask;

  // Compute-once memoized deterministic synthesis plan for activeMask
  const plan = useMemo(() => getOrBuildSynthesisPlan(activeMask).plan, [activeMask]);

  const activeStep = useMemo(() => {
    if (!hasStarted) return null;
    return getActiveStepAtProgress(plan, progress);
  }, [plan, progress, hasStarted]);

  const isComplete = hasStarted && progress >= 0.996;
  const selectionChanged = selectedMask !== activeMask;

  // Sync native browser Fullscreen API status
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Clear pre-start ledger highlights whenever the previewed combination actually changes
  useEffect(() => {
    if (!hasStarted) {
      setHighlightMoleculeId(null);
      setHighlightFlowerId(null);
    }
  }, [activeMask, hasStarted]);

  const handleToggleFlower = useCallback((flowerId: FlowerId) => {
    const bit = FLOWERS_BY_ID[flowerId].bit;
    setSelectedMask((prev) => {
      const next = prev ^ bit;
      // Guarantee at least 1 species always stays selected (mask in [1..63])
      return next === 0 ? prev : next;
    });
  }, []);

  const handleSelectPreset = useCallback((mask: number) => {
    if (mask > 0 && mask <= 63) {
      setSelectedMask(mask);
    }
  }, []);

  const launchSynthesis = useCallback((targetMask: number) => {
    const wasSynthesizedBefore = synthesizedMasksRef.current.has(targetMask);
    synthesizedMasksRef.current.add(targetMask);
    hasStartedRef.current = true;
    synthesizedMaskRef.current = targetMask;
    setIsCacheReplay(wasSynthesizedBefore);
    setHighlightMoleculeId(null);
    setHighlightFlowerId(null);
    setSynthesizedMask(targetMask);
    progressRef.current = 0;
    isPlayingRef.current = true;
    setProgress(0);
    setHasStarted(true);
    setIsPlaying(true);
    // Automatically tuck the drawer away so the live 3D molecular bouquet fills the viewport cleanly
    setDrawerOpen(false);
  }, []);

  const handleStartSynthesis = useCallback(() => {
    launchSynthesis(selectedMask);
  }, [launchSynthesis, selectedMask]);

  const handleReplay = useCallback(() => {
    launchSynthesis(activeMask);
  }, [launchSynthesis, activeMask]);

  const handleCreateAnother = useCallback(() => {
    setHighlightMoleculeId(null);
    setHighlightFlowerId(null);
    setWorkshopTab('flowers');
    setCleanTheater(false);
    setDrawerOpen(true);
  }, []);

  const handleOpenMolecules = useCallback(() => {
    setWorkshopTab('molecules');
    setCleanTheater(false);
    setDrawerOpen(true);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (hasStartedRef.current && isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (!hasStartedRef.current || progressRef.current >= 0.999) {
      launchSynthesis(selectedMask);
      return;
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
  }, [launchSynthesis, selectedMask]);

  const handleSkipToFinal = useCallback(() => {
    const currentActive = hasStartedRef.current ? synthesizedMaskRef.current : selectedMask;
    const targetMask =
      !hasStartedRef.current || selectedMask !== currentActive ? selectedMask : currentActive;
    if (!hasStartedRef.current || targetMask !== synthesizedMaskRef.current) {
      const wasSynthesizedBefore = synthesizedMasksRef.current.has(targetMask);
      synthesizedMasksRef.current.add(targetMask);
      hasStartedRef.current = true;
      synthesizedMaskRef.current = targetMask;
      setIsCacheReplay(wasSynthesizedBefore);
      setHighlightMoleculeId(null);
      setHighlightFlowerId(null);
      setSynthesizedMask(targetMask);
    }
    setHasStarted(true);
    progressRef.current = 1;
    isPlayingRef.current = false;
    setProgress(1);
    setIsPlaying(false);
    setDrawerOpen(false);
  }, [selectedMask]);

  const handleScrub = useCallback(
    (p: number) => {
      const clamped = Math.max(0, Math.min(1, p));
      if (!hasStartedRef.current) {
        const wasSynthesizedBefore = synthesizedMasksRef.current.has(selectedMask);
        synthesizedMasksRef.current.add(selectedMask);
        hasStartedRef.current = true;
        synthesizedMaskRef.current = selectedMask;
        setIsCacheReplay(wasSynthesizedBefore);
        setSynthesizedMask(selectedMask);
        setHasStarted(true);
        setDrawerOpen(false);
      }
      progressRef.current = clamped;
      setProgress(clamped);
      if (clamped >= 1) {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    },
    [selectedMask],
  );

  const handleChangeSpeed = useCallback((nextSpeed: number) => {
    speedRef.current = nextSpeed;
    setSpeed(nextSpeed);
  }, []);

  const handleProgressTick = useCallback((nextProgress: number, finished: boolean) => {
    setProgress(nextProgress);
    if (finished) {
      setIsPlaying(false);
    }
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetNonce((n) => n + 1);
  }, []);

  const handleResetDisplaySettings = useCallback(() => {
    setColorMode('botanical');
    setRenderMode('hybrid');
    setAutoRotate(false);
    setCameraPreset('three-quarter');
    setCameraPresetNonce((n) => n + 1);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setCleanTheater((v) => !v);
    }
  }, []);

  // Keyboard shortcuts (Space = Play/Pause, F = Fullscreen) — active only after unlock
  useEffect(() => {
    if (!isUnlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (inspectedMoleculeId || document.querySelector('[aria-modal="true"]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleFullscreen, handleTogglePlay, inspectedMoleculeId, isUnlocked]);

  return (
    <div className="relative h-screen supports-[height:100dvh]:h-dvh w-screen overflow-hidden bg-[#050811] text-slate-100 select-none">
      {/* Full-bleed Interactive 3D Molecular Laboratory Viewport */}
      <main className="h-full w-full">
        <SceneErrorBoundary>
          <BouquetScene
            plan={plan}
            progressRef={progressRef}
            isPlayingRef={isPlayingRef}
            speedRef={speedRef}
            activeStep={activeStep}
            colorMode={colorMode}
            renderMode={renderMode}
            cameraPreset={cameraPreset}
            cameraPresetNonce={cameraPresetNonce}
            autoRotate={autoRotate}
            highlightMoleculeId={highlightMoleculeId}
            highlightFlowerId={highlightFlowerId}
            showHeroLabel={isUnlocked && hasStarted && !cleanTheater}
            isComplete={isComplete}
            onProgressTick={handleProgressTick}
          />
        </SceneErrorBoundary>
      </main>

      {/* Lab Entry Password Gate */}
      {!isUnlocked ? (
        <PasswordGate onUnlock={() => setIsUnlocked(true)} />
      ) : (
        <>
          {/* Streamlined Top Bar ("FlowerLab" + Settings Popover + Theater + Fullscreen) */}
          <HeaderBar
            activeMask={activeMask}
            fingerprint={plan.fingerprint}
            fromCache={hasStarted && isCacheReplay}
            colorMode={colorMode}
            renderMode={renderMode}
            autoRotate={autoRotate}
            cameraPreset={cameraPreset}
            isFullscreen={isFullscreen}
            cleanTheater={cleanTheater}
            drawerOpen={drawerOpen}
            onToggleColorMode={() =>
              setColorMode((m) => (m === 'botanical' ? 'cpk' : 'botanical'))
            }
            onToggleRenderMode={() =>
              setRenderMode((m) => (m === 'hybrid' ? 'pure-molecular' : 'hybrid'))
            }
            onToggleAutoRotate={() => setAutoRotate((v) => !v)}
            onSelectCameraPreset={handleSelectCameraPreset}
            onResetDisplaySettings={handleResetDisplaySettings}
            onToggleFullscreen={() => void handleToggleFullscreen()}
            onToggleCleanTheater={() => setCleanTheater((v) => !v)}
            onToggleDrawer={() => setDrawerOpen((v) => !v)}
          />

          {/* Welcoming Greeting over Open 3D Stage upon Entry (before first synthesis starts) */}
          {!hasStarted && !cleanTheater && (
            <div
              className={`pointer-events-none fixed inset-x-0 top-[5.25rem] z-10 justify-center px-4 transition-all ${
                drawerOpen ? 'hidden md:flex md:pr-[352px]' : 'flex'
              }`}
            >
              <div className="pointer-events-auto max-w-md rounded-2xl border border-sky-400/30 bg-[#091022]/85 px-5 py-3.5 text-center shadow-[0_16px_44px_rgba(0,0,0,0.6)] backdrop-blur-xl">
                <div className="inline-flex items-center gap-1.5 text-sky-300">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-base font-bold text-white sm:text-lg">
                    دسته گلت رو با سلیقه خودت بساز!
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  گل‌های دلخواهت را از کارگاه انتخاب کن تا از مولکول‌های حقیقی در فضای سه‌بعدی ساخته شوند.
                </p>
                {!drawerOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkshopTab('flowers');
                      setDrawerOpen(true);
                    }}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>انتخاب گل‌ها</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Right Workshop Drawer (Clean Flower Selection + Academic Molecular Ledger) */}
          {!cleanTheater && (
            <WorkshopPanel
              open={drawerOpen}
              tab={workshopTab}
              showTimeline={hasStarted}
              selectedMask={selectedMask}
              activeMask={activeMask}
              hasStarted={hasStarted}
              plan={plan}
              progress={progress}
              highlightMoleculeId={highlightMoleculeId}
              highlightFlowerId={highlightFlowerId}
              onTabChange={setWorkshopTab}
              onToggleFlower={handleToggleFlower}
              onSelectPreset={handleSelectPreset}
              onStartSynthesis={handleStartSynthesis}
              onHighlightMolecule={setHighlightMoleculeId}
              onHighlightFlower={setHighlightFlowerId}
              onInspectMolecule={setInspectedMoleculeId}
              onClose={() => setDrawerOpen(false)}
            />
          )}

          {/* Minimal Active Molecule Card / Completion Badge */}
          {!cleanTheater && (
            <LiveTelemetryCard
              plan={plan}
              activeStep={activeStep}
              progress={progress}
              hasStarted={hasStarted}
              drawerOpen={drawerOpen}
              onInspectMolecule={setInspectedMoleculeId}
              onOpenMoleculeLedger={handleOpenMolecules}
            />
          )}

          {/* Bottom Playback Dock & Completion "Create Another Bouquet" Action */}
          <TimelineBar
            plan={plan}
            progress={progress}
            isPlaying={isPlaying}
            hasStarted={hasStarted}
            selectionChanged={selectionChanged}
            speed={speed}
            cleanTheater={cleanTheater}
            onTogglePlay={handleTogglePlay}
            onReplay={handleReplay}
            onSkipToFinal={handleSkipToFinal}
            onChangeSpeed={handleChangeSpeed}
            onScrub={handleScrub}
            onCreateAnother={handleCreateAnother}
            onOpenMolecules={handleOpenMolecules}
          />

          {/* Interactive 3D Molecular Structure Inspector Modal */}
          <MoleculeInspectorModal
            moleculeId={inspectedMoleculeId}
            onClose={() => setInspectedMoleculeId(null)}
          />
        </>
      )}
    </div>
  );
}
