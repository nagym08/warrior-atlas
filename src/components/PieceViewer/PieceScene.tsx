import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import {
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type MutableRefObject,
} from 'react';
import * as THREE from 'three';
import {
  DEFAULT_CAMERA_AZIMUTH,
  DEFAULT_CAMERA_POLAR,
  INTRO_TURN_DURATION_SECONDS,
  INTRO_TURN_RADIANS,
  KEYBOARD_TRANSITION_SECONDS,
  MAX_POLAR_ANGLE,
  MIN_POLAR_ANGLE,
  RESET_TRANSITION_SECONDS,
  computeCameraLimits,
  computeOrbitStep,
  easeOutCubic,
  shortestAngleDelta,
  updatePerspectiveClipPlanes,
  type PieceBounds,
  type ViewerCameraCommand,
} from './cameraRig';
import { ModelErrorBoundary } from './ModelErrorBoundary';

export interface PieceSceneProps {
  modelUrl: string;
  loadKey: string;
  restoreNonce: number;
  reducedMotion: boolean;
  commandQueueRef: MutableRefObject<ViewerCameraCommand[]>;
  onModelReady: (loadKey: string) => void;
  onModelError: (loadKey: string, error: Error) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

interface StudioContactShadowProps {
  shadowY: number;
  shadowScale: number;
  shadowFar: number;
}

interface WebGLContextMonitorProps {
  onContextLost: () => void;
  onContextRestored: () => void;
}

interface LoadedPieceModelProps {
  modelUrl: string;
  onBoundsMeasured: (bounds: PieceBounds) => void;
}

interface ActiveCameraAnimation {
  active: boolean;
  elapsed: number;
  duration: number;
  startRadius: number;
  startPhi: number;
  startTheta: number;
  endRadius: number;
  endPhi: number;
  endTheta: number;
}

interface StudioCameraRigProps {
  bounds: PieceBounds | null;
  reducedMotion: boolean;
  commandQueueRef: MutableRefObject<ViewerCameraCommand[]>;
}

export function clearCachedPieceModel(modelUrl: string): void {
  useGLTF.clear(modelUrl);
}

function WebGLContextMonitor({
  onContextLost,
  onContextRestored,
}: WebGLContextMonitorProps) {
  const gl = useThree((state) => state.gl);

  useLayoutEffect(() => {
    let active = true;
    const canvasElement = gl.domElement;

    const handleLost = (event: Event) => {
      if (!active) return;
      event.preventDefault();
      onContextLost();
    };

    const handleRestored = () => {
      if (!active) return;
      onContextRestored();
    };

    canvasElement.addEventListener('webglcontextlost', handleLost);
    canvasElement.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      active = false;
      canvasElement.removeEventListener('webglcontextlost', handleLost);
      canvasElement.removeEventListener('webglcontextrestored', handleRestored);
    };
  }, [gl, onContextLost, onContextRestored]);

  return null;
}

function LoadedPieceModel({
  modelUrl,
  onBoundsMeasured,
}: LoadedPieceModelProps) {
  const gltf = useGLTF(modelUrl);

  const { clonedScene, bounds } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    const sphere = new THREE.Sphere();
    box.getCenter(center);
    box.getSize(size);
    box.getBoundingSphere(sphere);

    const measuredBounds: PieceBounds = {
      center: [center.x, center.y, center.z],
      radius: Math.max(sphere.radius, 0.05),
      horizontalRadius: Math.max(
        Math.hypot(size.x * 0.5, size.z * 0.5),
        0.05,
      ),
      height: Math.max(size.y, 0.1),
    };

    return {
      clonedScene: cloned,
      bounds: measuredBounds,
    };
  }, [gltf.scene]);

  useEffect(() => {
    onBoundsMeasured(bounds);
  }, [bounds, onBoundsMeasured]);

  return (
    <group
      position={[-bounds.center[0], -bounds.center[1], -bounds.center[2]]}
    >
      <primitive object={clonedScene} />
    </group>
  );
}

function StudioCameraRig({
  bounds,
  reducedMotion,
  commandQueueRef,
}: StudioCameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const { camera, size } = useThree();
  const hasFramedRef = useRef(false);
  const userHasInteractedRef = useRef(false);

  const scratchOffsetRef = useRef(new THREE.Vector3());
  const scratchSphericalRef = useRef(new THREE.Spherical());
  const scratchStartSphericalRef = useRef(new THREE.Spherical());
  const scratchNextPosRef = useRef(new THREE.Vector3());
  const animRef = useRef<ActiveCameraAnimation>({
    active: false,
    elapsed: 0,
    duration: 0,
    startRadius: 1,
    startPhi: DEFAULT_CAMERA_POLAR,
    startTheta: DEFAULT_CAMERA_AZIMUTH,
    endRadius: 1,
    endPhi: DEFAULT_CAMERA_POLAR,
    endTheta: DEFAULT_CAMERA_AZIMUTH,
  });

  const aspect = size.width / Math.max(size.height, 1);
  const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 35;

  const limits = useMemo(() => {
    const radius = bounds?.radius ?? 0.2;
    const horizontalRadius = bounds?.horizontalRadius ?? radius;
    return computeCameraLimits(radius, fov, aspect, horizontalRadius);
  }, [aspect, bounds?.horizontalRadius, bounds?.radius, fov]);

  useEffect(() => {
    if (!bounds) {
      return;
    }
    updatePerspectiveClipPlanes(
      camera,
      limits.minDistance,
      limits.maxDistance,
      bounds.radius,
    );
  }, [bounds, camera, limits.maxDistance, limits.minDistance]);

  const applySphericalImmediate = useCallback(
    (radius: number, phi: number, theta: number) => {
      const spherical = scratchSphericalRef.current;
      spherical.set(radius, phi, theta);
      spherical.makeSafe();
      camera.position.setFromSpherical(spherical);
      camera.lookAt(0, 0, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.update();
      }
    },
    [camera],
  );

  useEffect(() => {
    if (!bounds) {
      return;
    }

    if (!hasFramedRef.current) {
      hasFramedRef.current = true;
      userHasInteractedRef.current = false;

      if (reducedMotion) {
        animRef.current.active = false;
        applySphericalImmediate(
          limits.framedDistance,
          DEFAULT_CAMERA_POLAR,
          DEFAULT_CAMERA_AZIMUTH,
        );
      } else {
        const startTheta = DEFAULT_CAMERA_AZIMUTH - INTRO_TURN_RADIANS;
        applySphericalImmediate(
          limits.framedDistance,
          DEFAULT_CAMERA_POLAR,
          startTheta,
        );
        animRef.current = {
          active: true,
          elapsed: 0,
          duration: INTRO_TURN_DURATION_SECONDS,
          startRadius: limits.framedDistance,
          startPhi: DEFAULT_CAMERA_POLAR,
          startTheta,
          endRadius: limits.framedDistance,
          endPhi: DEFAULT_CAMERA_POLAR,
          endTheta: DEFAULT_CAMERA_AZIMUTH,
        };
      }
      return;
    }

    if (!userHasInteractedRef.current) {
      if (animRef.current.active) {
        animRef.current.startRadius = limits.framedDistance;
        animRef.current.endRadius = limits.framedDistance;
      } else {
        const spherical = scratchSphericalRef.current;
        spherical.setFromVector3(camera.position);
        applySphericalImmediate(
          limits.framedDistance,
          spherical.phi,
          spherical.theta,
        );
      }
    }
  }, [
    applySphericalImmediate,
    bounds,
    camera,
    limits.framedDistance,
    reducedMotion,
  ]);

  const handleControlStart = useCallback(() => {
    userHasInteractedRef.current = true;
    animRef.current.active = false;
  }, []);

  useFrame((_, delta) => {
    const queue = commandQueueRef.current;
    if (queue.length > 0) {
      const spherical = scratchSphericalRef.current;
      const offset = scratchOffsetRef.current;
      const nextPos = scratchNextPosRef.current;
      const anim = animRef.current;

      if (anim.active) {
        spherical.set(anim.endRadius, anim.endPhi, anim.endTheta);
        offset.setFromSpherical(spherical);
      } else {
        offset.copy(camera.position);
        spherical.setFromVector3(offset);
      }

      let isReset = false;
      while (queue.length > 0) {
        const command = queue.shift();
        if (!command) continue;

        if (command.kind === 'reset') {
          isReset = true;
          userHasInteractedRef.current = false;
          spherical.set(
            limits.framedDistance,
            DEFAULT_CAMERA_POLAR,
            DEFAULT_CAMERA_AZIMUTH,
          );
          offset.setFromSpherical(spherical);
        } else if (command.kind === 'orbit') {
          userHasInteractedRef.current = true;
          computeOrbitStep(
            offset,
            command.deltaAzimuth,
            command.deltaPolar,
            1,
            limits.minDistance,
            limits.maxDistance,
            spherical,
            nextPos,
          );
          offset.copy(nextPos);
        } else if (command.kind === 'zoom') {
          userHasInteractedRef.current = true;
          computeOrbitStep(
            offset,
            0,
            0,
            command.factor,
            limits.minDistance,
            limits.maxDistance,
            spherical,
            nextPos,
          );
          offset.copy(nextPos);
        }
      }

      if (reducedMotion) {
        anim.active = false;
        applySphericalImmediate(spherical.radius, spherical.phi, spherical.theta);
      } else {
        const startSph = scratchStartSphericalRef.current;
        startSph.setFromVector3(camera.position);
        anim.active = true;
        anim.elapsed = 0;
        anim.duration = isReset
          ? RESET_TRANSITION_SECONDS
          : KEYBOARD_TRANSITION_SECONDS;
        anim.startRadius = startSph.radius;
        anim.startPhi = startSph.phi;
        anim.startTheta = startSph.theta;
        anim.endRadius = spherical.radius;
        anim.endPhi = spherical.phi;
        anim.endTheta =
          startSph.theta + shortestAngleDelta(startSph.theta, spherical.theta);
      }
    }

    const anim = animRef.current;
    if (anim.active) {
      anim.elapsed += Math.min(delta, 0.1);
      const progress =
        anim.duration > 0 ? Math.min(anim.elapsed / anim.duration, 1) : 1;
      const eased = easeOutCubic(progress);

      const radius = THREE.MathUtils.lerp(
        anim.startRadius,
        anim.endRadius,
        eased,
      );
      const phi = THREE.MathUtils.lerp(anim.startPhi, anim.endPhi, eased);
      const theta = THREE.MathUtils.lerp(
        anim.startTheta,
        anim.endTheta,
        eased,
      );

      applySphericalImmediate(radius, phi, theta);

      if (progress >= 1) {
        anim.active = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.07}
      rotateSpeed={0.85}
      zoomSpeed={0.9}
      minPolarAngle={MIN_POLAR_ANGLE}
      maxPolarAngle={MAX_POLAR_ANGLE}
      minDistance={limits.minDistance}
      maxDistance={limits.maxDistance}
      onStart={handleControlStart}
    />
  );
}

const StudioLighting = memo(function StudioLighting() {
  return (
    <>
      <hemisphereLight args={['#F6EFE4', '#4A4138', 0.65]} />
      <directionalLight
        color="#FFF1DC"
        intensity={2.8}
        position={[-1.8, 2.4, 2.2]}
      />
      <directionalLight
        color="#CFE0FF"
        intensity={1.5}
        position={[2.0, 1.3, -2.2]}
      />
      <directionalLight
        color="#F0E6D6"
        intensity={0.75}
        position={[1.4, 0.5, 2.0]}
      />
      <directionalLight
        color="#E8DEC8"
        intensity={0.55}
        position={[0.15, -2.2, 0.8]}
      />

      <Environment resolution={256} frames={1} environmentIntensity={1.05}>
        <color attach="background" args={['#6D655C']} />
        <Lightformer
          form="rect"
          color="#FFF5E6"
          intensity={3.0}
          position={[-2.6, 3.2, 3.0]}
          scale={[5.5, 3.5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          color="#F2E9DC"
          intensity={1.9}
          position={[3.2, 1.2, 2.8]}
          scale={[5.0, 4.0, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          color="#FAF2E6"
          intensity={1.7}
          position={[0.2, 4.6, 0.8]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5.5, 5.5, 1]}
        />
        <Lightformer
          form="rect"
          color="#CFE0FF"
          intensity={2.4}
          position={[3.2, 1.5, -3.0]}
          scale={[3.2, 4.5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          color="#D9CEBE"
          intensity={1.3}
          position={[-3.4, 0.4, -1.8]}
          scale={[4.0, 3.8, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          color="#7A6E60"
          intensity={0.85}
          position={[0, -3.4, 0.5]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[4.8, 4.8, 1]}
        />
      </Environment>
    </>
  );
});

const StudioContactShadow = memo(function StudioContactShadow({
  shadowY,
  shadowScale,
  shadowFar,
}: StudioContactShadowProps) {
  return (
    <ContactShadows
      position={[0, shadowY, 0]}
      opacity={0.55}
      scale={shadowScale}
      blur={2.4}
      far={shadowFar}
      color="#14110E"
      frames={1}
      resolution={256}
    />
  );
});

export const PieceScene = memo(function PieceScene({
  modelUrl,
  loadKey,
  restoreNonce,
  reducedMotion,
  commandQueueRef,
  onModelReady,
  onModelError,
  onContextLost,
  onContextRestored,
}: PieceSceneProps) {
  const [measured, setMeasured] = useState<{
    key: string;
    bounds: PieceBounds;
  } | null>(null);

  const bounds = measured?.key === loadKey ? measured.bounds : null;

  const handleBoundsMeasured = useCallback(
    (nextBounds: PieceBounds) => {
      setMeasured({ key: loadKey, bounds: nextBounds });
      onModelReady(loadKey);
    },
    [loadKey, onModelReady],
  );

  const handleBoundaryError = useCallback(
    (error: Error) => {
      useGLTF.clear(modelUrl);
      onModelError(loadKey, error);
    },
    [loadKey, modelUrl, onModelError],
  );

  const shadowY = bounds ? -(bounds.height * 0.5 + bounds.radius * 0.14) : -0.2;
  const shadowScale = bounds ? bounds.radius * 5.2 : 1.1;
  const shadowFar = bounds ? bounds.height * 2.2 : 0.8;

  return (
    <>
      <StudioLighting key={`lighting:${restoreNonce}`} />

      <ModelErrorBoundary
        key={`model:${loadKey}`}
        onError={handleBoundaryError}
      >
        <Suspense fallback={null}>
          <LoadedPieceModel
            key={loadKey}
            modelUrl={modelUrl}
            onBoundsMeasured={handleBoundsMeasured}
          />
        </Suspense>
      </ModelErrorBoundary>

      {bounds && (
        <StudioContactShadow
          key={`shadow:${loadKey}:${restoreNonce}`}
          shadowY={shadowY}
          shadowScale={shadowScale}
          shadowFar={shadowFar}
        />
      )}

      <WebGLContextMonitor
        onContextLost={onContextLost}
        onContextRestored={onContextRestored}
      />

      <StudioCameraRig
        key={`camera:${loadKey}`}
        bounds={bounds}
        reducedMotion={reducedMotion}
        commandQueueRef={commandQueueRef}
      />
    </>
  );
});
