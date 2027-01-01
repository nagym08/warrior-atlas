import { Canvas } from '@react-three/fiber';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import * as THREE from 'three';
import type { Piece } from '@/types/warrior';
import {
  KEYBOARD_ORBIT_STEP_RADIANS,
  KEYBOARD_ZOOM_IN_FACTOR,
  KEYBOARD_ZOOM_OUT_FACTOR,
  isWebGL2Supported,
  type ViewerAction,
  type ViewerCameraCommand,
} from './cameraRig';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { clearCachedPieceModel, PieceScene } from './PieceScene';
import styles from './PieceViewer.module.css';

export interface PieceViewerProps {
  piece: Piece | null;
  modeledPieces?: readonly Piece[];
  zoneLabel?: string;
  layerLabel?: string;
  resetViewNonce?: number;
  reducedMotion?: boolean;
  webglSupported?: boolean;
  onSelectPiece?: (pieceId: string) => void;
  onViewAction?: (action: ViewerAction) => void;
  className?: string;
}

type ViewerMode = 'empty' | 'coming-soon' | 'active';

interface AnnouncementState {
  id: number;
  text: string;
}

interface ActivePieceStageProps {
  pieceName: string;
  modelUrl: string;
  resetViewNonce: number;
  reducedMotion: boolean;
  webglSupported: boolean;
  viewerHadFocusRef: RefObject<boolean>;
  onViewAction?: (action: ViewerAction) => void;
}

function usePrefersReducedMotion(override?: boolean): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (override !== undefined) return override;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (override !== undefined) {
      setMatches(override);
      return;
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setMatches(query.matches);
    const handleChange = (event: MediaQueryListEvent) => {
      setMatches(event.matches);
    };
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, [override]);

  return override ?? matches;
}

function ActivePieceStage({
  pieceName,
  modelUrl,
  resetViewNonce,
  reducedMotion,
  webglSupported,
  viewerHadFocusRef,
  onViewAction,
}: ActivePieceStageProps) {
  const descriptionId = useId();
  const commandQueueRef = useRef<ViewerCameraCommand[]>([]);
  const prevResetNonceRef = useRef(resetViewNonce);
  const keyboardTargetRef = useRef<HTMLButtonElement | null>(null);
  const cardFallbackFocusRef = useRef<HTMLDivElement | null>(null);
  const retryButtonRef = useRef<HTMLButtonElement | null>(null);

  const [retryNonce, setRetryNonce] = useState(0);
  const [restoreNonce, setRestoreNonce] = useState(0);
  const [modelStatus, setModelStatus] = useState<{
    key: string;
    state: 'ready' | 'error';
  } | null>(null);
  const [contextLostKey, setContextLostKey] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<AnnouncementState>({
    id: 0,
    text: '',
  });

  const loadKey = `${modelUrl}#${retryNonce}`;
  const loadState: 'loading' | 'ready' | 'error' =
    modelStatus?.key === loadKey ? modelStatus.state : 'loading';
  const contextLost = contextLostKey === loadKey;

  const canInteractWithScene =
    webglSupported && loadState !== 'error' && !contextLost;

  const hasMountedRef = useRef(false);
  const prevLoadStateRef = useRef(loadState);
  const prevContextLostRef = useRef(contextLost);
  const prevFocusLoadKeyRef = useRef(loadKey);
  const prevLoadKeyRef = useRef(loadKey);

  const announce = useCallback((text: string) => {
    setAnnouncement((prev) => ({ id: prev.id + 1, text }));
  }, []);

  useEffect(() => {
    if (prevLoadKeyRef.current !== loadKey) {
      prevLoadKeyRef.current = loadKey;
      commandQueueRef.current = [];
    }
  }, [loadKey]);

  useEffect(() => {
    const isInitialMount = !hasMountedRef.current;
    const loadKeyChanged = prevFocusLoadKeyRef.current !== loadKey;
    const loadStateChanged = prevLoadStateRef.current !== loadState;
    const contextLostChanged = prevContextLostRef.current !== contextLost;
    hasMountedRef.current = true;
    prevFocusLoadKeyRef.current = loadKey;
    prevLoadStateRef.current = loadState;
    prevContextLostRef.current = contextLost;

    if (!viewerHadFocusRef.current) {
      return;
    }

    if (isInitialMount || loadKeyChanged) {
      if (canInteractWithScene) {
        keyboardTargetRef.current?.focus();
      } else {
        (retryButtonRef.current ?? cardFallbackFocusRef.current)?.focus();
      }
      return;
    }

    if (
      (loadStateChanged && loadState === 'error') ||
      (contextLostChanged && contextLost)
    ) {
      (retryButtonRef.current ?? cardFallbackFocusRef.current)?.focus();
    } else if (
      (loadStateChanged || contextLostChanged) &&
      canInteractWithScene
    ) {
      keyboardTargetRef.current?.focus();
    }
  }, [canInteractWithScene, contextLost, loadKey, loadState, viewerHadFocusRef]);

  useEffect(() => {
    if (prevResetNonceRef.current === resetViewNonce) {
      return;
    }
    prevResetNonceRef.current = resetViewNonce;
    if (!canInteractWithScene) {
      return;
    }
    commandQueueRef.current.push({ kind: 'reset' });
    announce('View reset');
    onViewAction?.('reset');
  }, [announce, canInteractWithScene, onViewAction, resetViewNonce]);

  const handleModelReady = useCallback(
    (readyKey: string) => {
      setModelStatus({ key: readyKey, state: 'ready' });
      if (pieceName) {
        announce(`${pieceName} 3D model loaded`);
      }
    },
    [announce, pieceName],
  );

  const handleModelError = useCallback((failedKey: string) => {
    setModelStatus({ key: failedKey, state: 'error' });
  }, []);

  const handleCanvasBoundaryError = useCallback(() => {
    setModelStatus({ key: loadKey, state: 'error' });
  }, [loadKey]);

  const handleContextLost = useCallback(() => {
    setContextLostKey(loadKey);
  }, [loadKey]);

  const handleContextRestored = useCallback(() => {
    setContextLostKey((prev) => (prev === loadKey ? null : prev));
    setRestoreNonce((prev) => prev + 1);
  }, [loadKey]);

  const handleRetry = useCallback(() => {
    clearCachedPieceModel(modelUrl);
    setContextLostKey(null);
    setRetryNonce((prev) => prev + 1);
  }, [modelUrl]);

  const dispatchCommand = useCallback(
    (command: ViewerCameraCommand, action: ViewerAction, message: string) => {
      if (!canInteractWithScene) {
        return;
      }
      commandQueueRef.current.push(command);
      announce(message);
      onViewAction?.(action);
    },
    [announce, canInteractWithScene, onViewAction],
  );

  const handleStageKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || !canInteractWithScene) {
      return;
    }

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        dispatchCommand(
          {
            kind: 'orbit',
            deltaAzimuth: -KEYBOARD_ORBIT_STEP_RADIANS,
            deltaPolar: 0,
          },
          'orbit-left',
          'Rotated left',
        );
        break;
      case 'ArrowRight':
        event.preventDefault();
        dispatchCommand(
          {
            kind: 'orbit',
            deltaAzimuth: KEYBOARD_ORBIT_STEP_RADIANS,
            deltaPolar: 0,
          },
          'orbit-right',
          'Rotated right',
        );
        break;
      case 'ArrowUp':
        event.preventDefault();
        dispatchCommand(
          {
            kind: 'orbit',
            deltaAzimuth: 0,
            deltaPolar: -KEYBOARD_ORBIT_STEP_RADIANS,
          },
          'orbit-up',
          'Tilted up',
        );
        break;
      case 'ArrowDown':
        event.preventDefault();
        dispatchCommand(
          {
            kind: 'orbit',
            deltaAzimuth: 0,
            deltaPolar: KEYBOARD_ORBIT_STEP_RADIANS,
          },
          'orbit-down',
          'Tilted down',
        );
        break;
      case '+':
      case '=':
        event.preventDefault();
        dispatchCommand(
          { kind: 'zoom', factor: KEYBOARD_ZOOM_IN_FACTOR },
          'zoom-in',
          'Zoomed in',
        );
        break;
      case '-':
      case '_':
        event.preventDefault();
        dispatchCommand(
          { kind: 'zoom', factor: KEYBOARD_ZOOM_OUT_FACTOR },
          'zoom-out',
          'Zoomed out',
        );
        break;
      case 'r':
      case 'R':
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) {
          dispatchCommand({ kind: 'reset' }, 'reset', 'View reset');
        }
        break;
      default:
        break;
    }
  };

  const handleStagePointerUp = useCallback(() => {
    if (canInteractWithScene) {
      keyboardTargetRef.current?.focus({ preventScroll: true });
    }
  }, [canInteractWithScene]);

  return (
    <div
      className={`${styles.stage} ${canInteractWithScene ? styles.stageInteractive : ''}`}
      onPointerUp={handleStagePointerUp}
    >
      {canInteractWithScene && (
        <button
          ref={keyboardTargetRef}
          type="button"
          className={styles.keyboardTarget}
          aria-roledescription="3D viewport"
          aria-label={`3D view of ${pieceName}. Use arrow keys to rotate, plus and minus to zoom, and R to reset view.`}
          aria-describedby={descriptionId}
          onKeyDown={handleStageKeyDown}
        />
      )}

      <p id={descriptionId} className="sr-only">
        Interactive 3D studio viewer for {pieceName}. Drag to rotate 360 degrees
        including underneath, scroll to zoom, or use arrow keys, plus, minus,
        and R to reset the camera.
      </p>

      {webglSupported ? (
        <ModelErrorBoundary key={loadKey} onError={handleCanvasBoundaryError}>
          <Canvas
            className={styles.canvas}
            dpr={[1, 2]}
            shadows={false}
            camera={{ fov: 35, near: 0.02, far: 50, position: [0, 0, 1] }}
            gl={{
              alpha: true,
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
          >
            <PieceScene
              modelUrl={modelUrl}
              loadKey={loadKey}
              restoreNonce={restoreNonce}
              reducedMotion={reducedMotion}
              commandQueueRef={commandQueueRef}
              onModelReady={handleModelReady}
              onModelError={handleModelError}
              onContextLost={handleContextLost}
              onContextRestored={handleContextRestored}
            />
          </Canvas>
        </ModelErrorBoundary>
      ) : (
        <div
          className={`${styles.statusOverlay} ${styles.statusOverlayInteractive}`}
        >
          <div
            ref={cardFallbackFocusRef}
            tabIndex={-1}
            className={styles.card}
          >
            <p className={styles.eyebrow}>3D Studio</p>
            <h2 className={styles.title}>{pieceName}</h2>
            <p className={styles.body}>
              WebGL 2 is unavailable in this environment.
            </p>
          </div>
        </div>
      )}

      {webglSupported && loadState === 'loading' && !contextLost && (
        <div
          className={styles.statusOverlay}
          data-testid="piece-loading"
          data-qa-loading="true"
        >
          <div className={styles.statusChip}>Loading {pieceName}…</div>
        </div>
      )}

      {webglSupported && (loadState === 'error' || contextLost) && (
        <div
          className={`${styles.statusOverlay} ${styles.statusOverlayInteractive}`}
        >
          <div className={styles.card} role="alert">
            <p className={styles.eyebrow}>3D Studio</p>
            <h2 className={`${styles.title} ${styles.errorTitle}`}>
              {contextLost
                ? '3D display interrupted'
                : `Could not load ${pieceName}`}
            </h2>
            <p className={styles.body}>
              {contextLost
                ? 'The graphics context was interrupted. Try reloading the 3D view.'
                : 'The 3D model file could not be rendered.'}
            </p>
            <div className={styles.actions}>
              <button
                ref={retryButtonRef}
                type="button"
                className={styles.actionBtn}
                onClick={handleRetry}
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement.text && (
          <span key={announcement.id}>{announcement.text}</span>
        )}
      </div>
    </div>
  );
}

export function PieceViewer({
  piece,
  modeledPieces = [],
  zoneLabel,
  layerLabel,
  resetViewNonce = 0,
  reducedMotion,
  webglSupported,
  onSelectPiece,
  onViewAction,
  className,
}: PieceViewerProps) {
  const effectiveReducedMotion = usePrefersReducedMotion(reducedMotion);
  const effectiveWebGL = useMemo(
    () => webglSupported ?? isWebGL2Supported(),
    [webglSupported],
  );

  const modelUrl = piece?.model?.url ?? null;
  const viewerHadFocusRef = useRef(false);
  const cardFallbackFocusRef = useRef<HTMLDivElement | null>(null);
  const primaryActionRef = useRef<HTMLButtonElement | null>(null);

  const viewerMode: ViewerMode = !piece
    ? 'empty'
    : !modelUrl
      ? 'coming-soon'
      : 'active';

  const prevModeRef = useRef<ViewerMode>(viewerMode);

  useEffect(() => {
    const modeChanged = prevModeRef.current !== viewerMode;
    prevModeRef.current = viewerMode;

    if (!modeChanged || !viewerHadFocusRef.current || viewerMode === 'active') {
      return;
    }

    (primaryActionRef.current ?? cardFallbackFocusRef.current)?.focus();
  }, [viewerMode]);

  const handleViewerFocusCapture = () => {
    viewerHadFocusRef.current = true;
  };

  const handleViewerBlurCapture = (event: FocusEvent<HTMLElement>) => {
    const container = event.currentTarget;
    if (container.contains(event.relatedTarget as Node | null)) {
      return;
    }
    queueMicrotask(() => {
      if (container.isConnected && !container.contains(document.activeElement)) {
        viewerHadFocusRef.current = false;
      }
    });
  };

  if (!piece) {
    const primaryModeled = modeledPieces[0];
    return (
      <section
        className={`${styles.viewer} ${className ?? ''}`}
        aria-label="3D equipment studio"
        onFocusCapture={handleViewerFocusCapture}
        onBlurCapture={handleViewerBlurCapture}
      >
        <div
          ref={cardFallbackFocusRef}
          tabIndex={-1}
          className={styles.card}
        >
          <p className={styles.eyebrow}>3D Studio</p>
          <h2 className={styles.title}>Select a piece to inspect</h2>
          <p className={styles.body}>
            {primaryModeled
              ? modeledPieces.length === 1
                ? `Select ${primaryModeled.name} from the equipment list to inspect the 3D model.`
                : `Choose a modelled piece from the equipment list to inspect it in 3D, or start with ${primaryModeled.name}.`
              : 'Select an item from the equipment list to inspect it in 3D.'}
          </p>
          {onSelectPiece && primaryModeled && (
            <div className={styles.actions}>
              <button
                ref={primaryActionRef}
                type="button"
                className={styles.actionBtn}
                onClick={() => onSelectPiece(primaryModeled.id)}
              >
                Inspect {primaryModeled.name}
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (!modelUrl) {
    const eyebrowParts = [
      zoneLabel,
      layerLabel ? `${layerLabel} layer` : undefined,
    ].filter(Boolean);
    const eyebrowText =
      eyebrowParts.length > 0 ? eyebrowParts.join(' · ') : '3D Studio';

    const primaryModeled = modeledPieces[0];

    return (
      <section
        className={`${styles.viewer} ${className ?? ''}`}
        aria-label={`${piece.name} viewport`}
        onFocusCapture={handleViewerFocusCapture}
        onBlurCapture={handleViewerBlurCapture}
      >
        <div
          ref={cardFallbackFocusRef}
          tabIndex={-1}
          className={styles.card}
        >
          <p className={styles.eyebrow}>{eyebrowText}</p>
          <h2 className={styles.title}>{piece.name}</h2>
          <p className={styles.body}>
            3D model coming soon for {piece.name}. Choose a modelled piece from
            the equipment list to inspect it in 3D.
          </p>
          {onSelectPiece && primaryModeled && (
            <div className={styles.actions}>
              <button
                ref={primaryActionRef}
                type="button"
                className={styles.actionBtn}
                onClick={() => onSelectPiece(primaryModeled.id)}
              >
                Inspect {primaryModeled.name}
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      className={`${styles.viewer} ${className ?? ''}`}
      aria-label={`${piece.name} 3D studio`}
      onFocusCapture={handleViewerFocusCapture}
      onBlurCapture={handleViewerBlurCapture}
    >
      <ActivePieceStage
        key={modelUrl}
        pieceName={piece.name}
        modelUrl={modelUrl}
        resetViewNonce={resetViewNonce}
        reducedMotion={effectiveReducedMotion}
        webglSupported={effectiveWebGL}
        viewerHadFocusRef={viewerHadFocusRef}
        onViewAction={onViewAction}
      />
    </section>
  );
}
