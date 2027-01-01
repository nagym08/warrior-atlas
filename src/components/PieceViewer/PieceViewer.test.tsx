import { act, render, screen } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { userEvent } from 'storybook/test';
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import {
  KEYBOARD_ORBIT_STEP_RADIANS,
  KEYBOARD_ZOOM_OUT_FACTOR,
  MAX_POLAR_ANGLE,
  MIN_POLAR_ANGLE,
  computeCameraLimits,
  computeFramedCameraDistance,
  computeOrbitStep,
  easeOutCubic,
  shortestAngleDelta,
} from './cameraRig';
import type { PieceSceneProps } from './PieceScene';
import { PieceViewer } from './PieceViewer';

const sceneControl = vi.hoisted(() => ({
  mode: 'ready' as 'ready' | 'loading' | 'error' | 'throw',
  clearCachedPieceModel: vi.fn(),
  triggerModelReady: null as (() => void) | null,
  triggerContextLost: null as (() => void) | null,
  triggerContextRestored: null as (() => void) | null,
}));

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-canvas">{children}</div>
  ),
}));

vi.mock('./PieceScene', () => ({
  clearCachedPieceModel: (url: string) =>
    sceneControl.clearCachedPieceModel(url),
  PieceScene: ({
    loadKey,
    onModelReady,
    onModelError,
    onContextLost,
    onContextRestored,
  }: PieceSceneProps) => {
    if (sceneControl.mode === 'throw') {
      throw new Error('Simulated WebGL crash');
    }

    useEffect(() => {
      sceneControl.triggerModelReady = () => onModelReady(loadKey);
      sceneControl.triggerContextLost = onContextLost;
      sceneControl.triggerContextRestored = onContextRestored;
      return () => {
        sceneControl.triggerModelReady = null;
        sceneControl.triggerContextLost = null;
        sceneControl.triggerContextRestored = null;
      };
    }, [loadKey, onContextLost, onContextRestored, onModelReady]);

    useEffect(() => {
      if (sceneControl.mode === 'loading') {
        return;
      }
      if (sceneControl.mode === 'error') {
        onModelError(loadKey, new Error('Simulated GLB fetch failure'));
      } else {
        onModelReady(loadKey);
      }
    }, [loadKey, onModelError, onModelReady]);

    return <div data-testid="mock-piece-scene" data-load-key={loadKey} />;
  },
}));

const greatHelm = KNIGHT_ENGLAND_1217.pieces[0];
const surcoat = KNIGHT_ENGLAND_1217.pieces[3];
const mailHauberk = KNIGHT_ENGLAND_1217.pieces[4];
const unmodeledHauberk = { ...mailHauberk, model: undefined };
const modeledPieces = KNIGHT_ENGLAND_1217.pieces.filter((piece) =>
  Boolean(piece.model),
);

function FocusHarness() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected =
    KNIGHT_ENGLAND_1217.pieces.find((p) => p.id === selectedId) ?? null;

  return (
    <div>
      <button type="button" onClick={() => setSelectedId('eq_great_helm')}>
        External select
      </button>
      <button type="button" onClick={() => setSelectedId(null)}>
        Clear
      </button>
      <PieceViewer
        piece={selected}
        modeledPieces={modeledPieces}
        webglSupported={true}
        onSelectPiece={setSelectedId}
      />
    </div>
  );
}

beforeEach(() => {
  sceneControl.mode = 'ready';
  sceneControl.clearCachedPieceModel.mockClear();
  sceneControl.triggerModelReady = null;
  sceneControl.triggerContextLost = null;
  sceneControl.triggerContextRestored = null;
});

describe('cameraRig math utilities', () => {
  it('scales framed camera distance proportionally with bounding radius and narrow aspect ratios', () => {
    const smallLandscape = computeFramedCameraDistance(0.18, 35, 16 / 9);
    const largeLandscape = computeFramedCameraDistance(0.36, 35, 16 / 9);
    const smallPortrait = computeFramedCameraDistance(0.18, 35, 390 / 844);
    const ultraNarrow = computeFramedCameraDistance(0.18, 35, 110 / 844);

    expect(largeLandscape).toBeCloseTo(smallLandscape * 2, 4);
    expect(smallPortrait).toBeGreaterThan(smallLandscape);
    expect(ultraNarrow).toBeGreaterThan(smallPortrait * 2);

    const tallPortraitIsotropic = computeFramedCameraDistance(
      0.63,
      35,
      390 / 844,
    );
    const tallPortraitCylindrical = computeFramedCameraDistance(
      0.63,
      35,
      390 / 844,
      0.32,
    );
    expect(tallPortraitCylindrical).toBeLessThan(tallPortraitIsotropic * 0.65);
  });

  it('preserves zoom-in and zoom-out headroom on both desktop landscape and mobile portrait viewports', () => {
    const desktopLimits = computeCameraLimits(0.18, 35, 16 / 9);
    const mobileLimits = computeCameraLimits(0.18, 35, 390 / 844);

    expect(desktopLimits.framedDistance).toBeGreaterThan(
      desktopLimits.minDistance,
    );
    expect(desktopLimits.framedDistance).toBeLessThan(
      desktopLimits.maxDistance,
    );
    expect(mobileLimits.framedDistance).toBeGreaterThan(
      desktopLimits.framedDistance,
    );
    expect(mobileLimits.framedDistance).toBeLessThan(mobileLimits.maxDistance);

    const outSpherical = new THREE.Spherical();
    const outPosition = new THREE.Vector3();
    const startDesktop = new THREE.Vector3(0, 0, desktopLimits.framedDistance);
    computeOrbitStep(
      startDesktop,
      0,
      0,
      KEYBOARD_ZOOM_OUT_FACTOR,
      desktopLimits.minDistance,
      desktopLimits.maxDistance,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.radius).toBeGreaterThan(desktopLimits.framedDistance);

    const startMobile = new THREE.Vector3(0, 0, mobileLimits.framedDistance);
    computeOrbitStep(
      startMobile,
      0,
      0,
      KEYBOARD_ZOOM_OUT_FACTOR,
      mobileLimits.minDistance,
      mobileLimits.maxDistance,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.radius).toBeGreaterThan(mobileLimits.framedDistance);
  });

  it('supports full 360-degree spherical orbit including underside without polar gimbal lock', () => {
    const outSpherical = new THREE.Spherical();
    const outPosition = new THREE.Vector3();
    const startOffset = new THREE.Vector3(0, 0, 1);

    computeOrbitStep(
      startOffset,
      KEYBOARD_ORBIT_STEP_RADIANS,
      0,
      1,
      0.3,
      2.5,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.theta).toBeCloseTo(KEYBOARD_ORBIT_STEP_RADIANS, 5);

    computeOrbitStep(
      outPosition,
      0,
      Math.PI,
      1,
      0.3,
      2.5,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.phi).toBeCloseTo(MAX_POLAR_ANGLE, 5);
    expect(outPosition.y).toBeLessThan(-0.9);

    computeOrbitStep(
      outPosition,
      0,
      -Math.PI * 2,
      1,
      0.3,
      2.5,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.phi).toBeCloseTo(MIN_POLAR_ANGLE, 5);
    expect(outPosition.y).toBeGreaterThan(0.9);
  });

  it('clamps zoom within min and max distance bounds', () => {
    const outSpherical = new THREE.Spherical();
    const outPosition = new THREE.Vector3();
    const startOffset = new THREE.Vector3(0, 0, 1);

    computeOrbitStep(
      startOffset,
      0,
      0,
      0.05,
      0.4,
      2.0,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.radius).toBeCloseTo(0.4, 5);

    computeOrbitStep(
      outPosition,
      0,
      0,
      20,
      0.4,
      2.0,
      outSpherical,
      outPosition,
    );
    expect(outSpherical.radius).toBeCloseTo(2.0, 5);
  });

  it('computes shortest wrapped angle deltas and monotonic cubic ease-out', () => {
    expect(shortestAngleDelta(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.2, 5);
    expect(shortestAngleDelta(Math.PI * 2 - 0.1, 0.1)).toBeCloseTo(0.2, 5);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(1)).toBe(1);
  });
});

describe('PieceViewer component', () => {
  it('renders the empty prompt when no piece is selected and lets users select a modelled piece', async () => {
    const onSelectPiece = vi.fn();
    render(
      <PieceViewer
        piece={null}
        modeledPieces={modeledPieces}
        onSelectPiece={onSelectPiece}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Select a piece to inspect' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);

    await userEvent.click(
      screen.getByRole('button', { name: 'Inspect Great helm' }),
    );
    expect(onSelectPiece).toHaveBeenCalledWith('eq_great_helm');
  });

  it('renders a coming-soon notice for unmodeled pieces', () => {
    render(
      <PieceViewer
        piece={unmodeledHauberk}
        modeledPieces={modeledPieces}
        zoneLabel="Torso"
        layerLabel="Middle"
      />,
    );

    expect(screen.getByText('Torso · Middle layer')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Mail hauberk' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/3D model coming soon for Mail hauberk/i),
    ).toBeInTheDocument();
  });

  it('supports keyboard orbit, zoom, reset, and external resetViewNonce without trapping Tab focus when WebGL is active', async () => {
    const onViewAction = vi.fn();
    const { rerender } = render(
      <div>
        <PieceViewer
          piece={greatHelm}
          resetViewNonce={0}
          webglSupported={true}
          onViewAction={onViewAction}
        />
        <button type="button">Next control</button>
      </div>,
    );

    const stage = screen.getByRole('button', {
      name: /3D view of Great helm/i,
    });
    await userEvent.click(screen.getByTestId('mock-canvas'));
    expect(stage).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}{ArrowUp}+-r');
    expect(onViewAction.mock.calls.map(([action]) => action)).toEqual([
      'orbit-left',
      'orbit-up',
      'zoom-in',
      'zoom-out',
      'reset',
    ]);

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Next control' })).toHaveFocus();

    rerender(
      <div>
        <PieceViewer
          piece={greatHelm}
          resetViewNonce={1}
          webglSupported={true}
          onViewAction={onViewAction}
        />
        <button type="button">Next control</button>
      </div>,
    );

    expect(onViewAction).toHaveBeenLastCalledWith('reset');
    expect(screen.getByRole('status')).toHaveTextContent('View reset');
  });

  it('does not expose fake 3D keyboard actions or reset announcements when WebGL 2 is unavailable', () => {
    const onViewAction = vi.fn();
    const { rerender } = render(
      <PieceViewer
        piece={greatHelm}
        resetViewNonce={0}
        webglSupported={false}
        onViewAction={onViewAction}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /3D view of Great helm/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/WebGL 2 is unavailable in this environment/i),
    ).toBeInTheDocument();

    rerender(
      <PieceViewer
        piece={greatHelm}
        resetViewNonce={1}
        webglSupported={false}
        onViewAction={onViewAction}
      />,
    );

    expect(onViewAction).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('shows an error alert with Try again recovery that clears cached GLTF state and remounts the scene', async () => {
    sceneControl.mode = 'error';
    render(<PieceViewer piece={greatHelm} webglSupported={true} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load Great helm',
    );
    expect(
      screen.queryByRole('button', { name: /3D view of Great helm/i }),
    ).not.toBeInTheDocument();

    sceneControl.mode = 'ready';
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(sceneControl.clearCachedPieceModel).toHaveBeenCalledWith(
      '/models/great_helm.glb',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /3D view of Great helm/i }),
    ).toBeInTheDocument();
  });

  it('catches render errors thrown by the canvas subtree via ModelErrorBoundary', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    sceneControl.mode = 'throw';

    try {
      render(<PieceViewer piece={greatHelm} webglSupported={true} />);
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not load Great helm',
      );
      expect(
        screen.getByRole('button', { name: 'Try again' }),
      ).toBeInTheDocument();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it('preserves focus inside PieceViewer across CTA activation and deselection without stealing focus from outside', async () => {
    render(<FocusHarness />);

    const cta = screen.getByRole('button', { name: 'Inspect Great helm' });
    cta.focus();
    await userEvent.keyboard('{Enter}');

    const stage = screen.getByRole('button', {
      name: /3D view of Great helm/i,
    });
    expect(stage).toHaveFocus();

    const externalSelect = screen.getByRole('button', {
      name: 'External select',
    });
    const clearBtn = screen.getByRole('button', { name: 'Clear' });
    await userEvent.click(clearBtn);
    await userEvent.click(externalSelect);
    expect(externalSelect).toHaveFocus();
  });

  it('recovers cleanly from context loss and resets stage state across modeled -> unmodeled -> modeled round-trips', async () => {
    const { rerender } = render(
      <PieceViewer
        piece={greatHelm}
        modeledPieces={modeledPieces}
        webglSupported={true}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const triggerLost = sceneControl.triggerContextLost;
    expect(triggerLost).not.toBeNull();
    await act(async () => {
      triggerLost?.();
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      '3D display interrupted',
    );
    expect(
      screen.queryByRole('button', { name: /3D view of Great helm/i }),
    ).not.toBeInTheDocument();

    const triggerRestored = sceneControl.triggerContextRestored;
    await act(async () => {
      triggerRestored?.();
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /3D view of Great helm/i }),
    ).toBeInTheDocument();

    await act(async () => {
      sceneControl.triggerContextLost?.();
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      '3D display interrupted',
    );

    rerender(
      <PieceViewer
        piece={unmodeledHauberk}
        modeledPieces={modeledPieces}
        zoneLabel="Torso"
        layerLabel="Middle"
        webglSupported={true}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByText(/3D model coming soon for Mail hauberk/i),
    ).toBeInTheDocument();

    rerender(
      <PieceViewer
        piece={greatHelm}
        modeledPieces={modeledPieces}
        webglSupported={true}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /3D view of Great helm/i }),
    ).toBeInTheDocument();
  });

  it('shows the loading chip until the model reports ready and handles empty modeledPieces lists', async () => {
    render(<PieceViewer piece={null} modeledPieces={[]} />);
    expect(
      screen.getByText(
        'Select an item from the equipment list to inspect it in 3D.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    sceneControl.mode = 'loading';
    render(<PieceViewer piece={greatHelm} webglSupported={true} />);
    expect(screen.getByTestId('piece-loading')).toHaveTextContent(
      'Loading Great helm…',
    );

    await act(async () => {
      sceneControl.triggerModelReady?.();
    });
    expect(screen.queryByTestId('piece-loading')).not.toBeInTheDocument();
  });

  it('moves keyboard focus to Try again on initial-mount and repeated synchronous retry errors, then back to the 3D viewport on recovery', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    sceneControl.mode = 'throw';

    try {
      render(<FocusHarness />);

      const cta = screen.getByRole('button', { name: 'Inspect Great helm' });
      cta.focus();
      await userEvent.keyboard('{Enter}');

      const retryAfterInitial = screen.getByRole('button', {
        name: 'Try again',
      });
      expect(retryAfterInitial).toHaveFocus();

      await userEvent.keyboard('{Enter}');
      const retryAfterSecond = screen.getByRole('button', {
        name: 'Try again',
      });
      expect(retryAfterSecond).toHaveFocus();

      sceneControl.mode = 'ready';
      await userEvent.keyboard('{Enter}');
      expect(
        screen.getByRole('button', { name: /3D view of Great helm/i }),
      ).toHaveFocus();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it('registers valid <5 MB GLB models for all 10 c. 1217 knight pieces and switches cleanly between modeled pieces', () => {
    expect(KNIGHT_ENGLAND_1217.pieces).toHaveLength(10);
    for (const knightPiece of KNIGHT_ENGLAND_1217.pieces) {
      expect(knightPiece.model?.url).toMatch(/^\/models\/[a-z_]+\.glb$/);
      expect(knightPiece.model?.sizeBytes).toBeGreaterThan(100_000);
      expect(knightPiece.model?.sizeBytes).toBeLessThan(5 * 1024 * 1024);
    }

    const { rerender } = render(
      <PieceViewer piece={greatHelm} webglSupported={true} />,
    );
    expect(
      screen.getByRole('button', { name: /3D view of Great helm/i }),
    ).toBeInTheDocument();

    rerender(<PieceViewer piece={surcoat} webglSupported={true} />);
    expect(
      screen.getByRole('button', { name: /3D view of Surcoat/i }),
    ).toBeInTheDocument();

    rerender(<PieceViewer piece={mailHauberk} webglSupported={true} />);
    expect(
      screen.getByRole('button', { name: /3D view of Mail hauberk/i }),
    ).toBeInTheDocument();
  });
});
