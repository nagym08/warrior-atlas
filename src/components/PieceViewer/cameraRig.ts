import * as THREE from 'three';

export const DEFAULT_CAMERA_AZIMUTH = 0.42;
export const DEFAULT_CAMERA_POLAR = 1.32;
export const INTRO_TURN_RADIANS = (15 * Math.PI) / 180;
export const INTRO_TURN_DURATION_SECONDS = 1.35;
export const KEYBOARD_ORBIT_STEP_RADIANS = Math.PI / 12;
export const KEYBOARD_ZOOM_IN_FACTOR = 0.84;
export const KEYBOARD_ZOOM_OUT_FACTOR = 1.19;
export const KEYBOARD_TRANSITION_SECONDS = 0.22;
export const RESET_TRANSITION_SECONDS = 0.65;
export const MIN_POLAR_ANGLE = 0.08;
export const MAX_POLAR_ANGLE = Math.PI - 0.08;
export const MIN_DISTANCE_RADIUS_MULTIPLIER = 1.45;
export const MAX_DISTANCE_RADIUS_MULTIPLIER = 5.2;
export const MAX_DISTANCE_FRAMED_MULTIPLIER = 1.9;
export const FRAMED_FILL_RATIO = 0.62;

export interface PieceBounds {
  center: [number, number, number];
  radius: number;
  horizontalRadius?: number;
  height: number;
}

export interface CameraLimits {
  framedDistance: number;
  minDistance: number;
  maxDistance: number;
}

export type ViewerCameraCommand =
  | { kind: 'orbit'; deltaAzimuth: number; deltaPolar: number }
  | { kind: 'zoom'; factor: number }
  | { kind: 'reset' };

export type ViewerAction =
  | 'orbit-left'
  | 'orbit-right'
  | 'orbit-up'
  | 'orbit-down'
  | 'zoom-in'
  | 'zoom-out'
  | 'reset';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function easeOutCubic(t: number): number {
  const clamped = clamp(t, 0, 1);
  return 1 - (1 - clamped) ** 3;
}

export function computeFramedCameraDistance(
  boundingRadius: number,
  fovDegrees: number,
  aspect: number,
  horizontalRadius: number = boundingRadius,
): number {
  const safeRadius = Math.max(boundingRadius, 0.05);
  const safeHorizontalRadius = Math.min(
    safeRadius,
    Math.max(horizontalRadius, 0.05),
  );
  const safeAspect = Math.max(aspect, 0.1);
  const halfVerticalFov = THREE.MathUtils.degToRad(fovDegrees) / 2;
  const halfHorizontalFov = Math.atan(Math.tan(halfVerticalFov) * safeAspect);
  const verticalDistance =
    safeRadius / FRAMED_FILL_RATIO / Math.sin(halfVerticalFov);
  const horizontalDistance =
    safeHorizontalRadius / FRAMED_FILL_RATIO / Math.sin(halfHorizontalFov);
  return Math.max(verticalDistance, horizontalDistance);
}

export function computeCameraLimits(
  boundingRadius: number,
  fovDegrees: number,
  aspect: number,
  horizontalRadius: number = boundingRadius,
): CameraLimits {
  const safeRadius = Math.max(boundingRadius, 0.05);
  const minDistance = safeRadius * MIN_DISTANCE_RADIUS_MULTIPLIER;
  const rawFramed = computeFramedCameraDistance(
    safeRadius,
    fovDegrees,
    aspect,
    horizontalRadius,
  );
  const framedDistance = Math.max(rawFramed, minDistance * 1.25);
  const maxDistance = Math.max(
    safeRadius * MAX_DISTANCE_RADIUS_MULTIPLIER,
    framedDistance * MAX_DISTANCE_FRAMED_MULTIPLIER,
  );
  return {
    framedDistance,
    minDistance,
    maxDistance,
  };
}

export function computeOrbitStep(
  currentOffset: THREE.Vector3,
  deltaAzimuth: number,
  deltaPolar: number,
  zoomFactor: number,
  minDistance: number,
  maxDistance: number,
  outSpherical: THREE.Spherical,
  outPosition: THREE.Vector3,
): THREE.Spherical {
  outSpherical.setFromVector3(currentOffset);
  outSpherical.theta += deltaAzimuth;
  outSpherical.phi = clamp(
    outSpherical.phi + deltaPolar,
    MIN_POLAR_ANGLE,
    MAX_POLAR_ANGLE,
  );
  outSpherical.radius = clamp(
    outSpherical.radius * zoomFactor,
    minDistance,
    maxDistance,
  );
  outSpherical.makeSafe();
  outPosition.setFromSpherical(outSpherical);
  return outSpherical;
}

export function shortestAngleDelta(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  let diff = (to - from) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  if (diff < -Math.PI) diff += twoPi;
  return diff;
}

export function updatePerspectiveClipPlanes(
  camera: THREE.Camera,
  minDistance: number,
  maxDistance: number,
  boundingRadius: number,
): void {
  if (!(camera instanceof THREE.PerspectiveCamera)) {
    return;
  }
  const nextNear = Math.max(minDistance * 0.05, 0.001);
  const nextFar = Math.max(maxDistance + boundingRadius * 4, 50);
  if (camera.near !== nextNear || camera.far !== nextFar) {
    camera.near = nextNear;
    camera.far = nextFar;
    camera.updateProjectionMatrix();
  }
}

export function isWebGL2Supported(): boolean {
  if (
    typeof document === 'undefined' ||
    typeof WebGL2RenderingContext === 'undefined'
  ) {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');
    if (!context) {
      return false;
    }
    const loseContext = context.getExtension('WEBGL_lose_context');
    loseContext?.loseContext();
    return true;
  } catch {
    return false;
  }
}
