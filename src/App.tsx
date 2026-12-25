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
import { TimelineBar } from './components/TimelineBar';
import { WorkshopPanel } from './components/WorkshopPanel';
import { BouquetScene } from './scene/BouquetScene';
import type {
  CameraPreset,
  ColorMode,
  FlowerId,
  RenderMode,
} from './types/chemistry';
import { toPersianDigits } from './utils/prng';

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
  // Tracks which combination masks have already been synthesized in this session (StrictMode-safe cache badge)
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
    // On narrow mobile screens, automatically tuck the drawer away so the live 3D synthesis shines unobstructed
    if (window.innerWidth < 768) {
      setDrawerOpen(false);
    }
  }, []);

  const handleStartSynthesis = useCallback(() => {
    launchSynthesis(selectedMask);
  }, [launchSynthesis, selectedMask]);

  const handleReplay = useCallback(() => {
    launchSynthesis(activeMask);
  }, [launchSynthesis, activeMask]);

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
    if (window.innerWidth < 768) {
      setDrawerOpen(false);
    }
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
        if (window.innerWidth < 768) {
          setDrawerOpen(false);
        }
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

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback gracefully to unobstructed theater view if Fullscreen API is blocked
      setCleanTheater((v) => !v);
    }
  }, []);

  // Keyboard shortcuts (Space = Play/Pause, F = Fullscreen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (inspectedMoleculeId) return;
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
  }, [handleToggleFullscreen, handleTogglePlay, inspectedMoleculeId]);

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
            showHeroLabel={hasStarted && !cleanTheater}
            isComplete={isComplete}
            onProgressTick={handleProgressTick}
          />
        </SceneErrorBoundary>
      </main>

      {/* Top Academic Header Bar */}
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
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onToggleCleanTheater={() => setCleanTheater((v) => !v)}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
      />

      {/* Pre-Start Subtle Floating Center Callout over Ready Lab Vessel */}
      {!hasStarted && !cleanTheater && (
        <div
          className={`pointer-events-none fixed inset-x-0 top-[4.6rem] z-10 justify-center px-4 ${
            drawerOpen ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-sky-400/35 bg-[#070d1d]/82 px-4 py-2 shadow-2xl backdrop-blur-xl">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <span className="text-xs font-medium text-slate-200">
              ترکیب{' '}
              <strong className="text-sky-300">#{toPersianDigits(selectedMask)}</strong> از
              ۶۳ آماده سنتز مولکولی است
            </span>
            <button
              type="button"
              onClick={handleStartSynthesis}
              className="rounded-full bg-sky-500 px-3 py-1 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              شروع سنتز
            </button>
          </div>
        </div>
      )}

      {/* Right Workshop Drawer (Species Selection + Molecular Ledger) */}
      {!cleanTheater && (
        <WorkshopPanel
          open={drawerOpen}
          selectedMask={selectedMask}
          activeMask={activeMask}
          hasStarted={hasStarted}
          plan={plan}
          progress={progress}
          highlightMoleculeId={highlightMoleculeId}
          highlightFlowerId={highlightFlowerId}
          onToggleFlower={handleToggleFlower}
          onSelectPreset={handleSelectPreset}
          onStartSynthesis={handleStartSynthesis}
          onHighlightMolecule={setHighlightMoleculeId}
          onHighlightFlower={setHighlightFlowerId}
          onInspectMolecule={setInspectedMoleculeId}
          onClose={() => setDrawerOpen(false)}
        />
      )}

      {/* Top-Left Live Molecular Telemetry / Synthesis Certificate Card (plus compact mobile banner) */}
      {!cleanTheater && (
        <LiveTelemetryCard
          plan={plan}
          activeStep={activeStep}
          progress={progress}
          hasStarted={hasStarted}
          fromCache={isCacheReplay}
          drawerOpen={drawerOpen}
          onInspectMolecule={setInspectedMoleculeId}
        />
      )}

      {/* Bottom Interactive Playback & Speed Sequencer Bar */}
      <TimelineBar
        plan={plan}
        progress={progress}
        isPlaying={isPlaying}
        hasStarted={hasStarted}
        selectionChanged={selectionChanged}
        speed={speed}
        activeStep={activeStep}
        cleanTheater={cleanTheater}
        onTogglePlay={handleTogglePlay}
        onReplay={handleReplay}
        onSkipToFinal={handleSkipToFinal}
        onChangeSpeed={handleChangeSpeed}
        onScrub={handleScrub}
      />

      {/* Interactive 3D Molecular Structure Inspector Modal */}
      <MoleculeInspectorModal
        moleculeId={inspectedMoleculeId}
        onClose={() => setInspectedMoleculeId(null)}
      />
    </div>
  );
}
