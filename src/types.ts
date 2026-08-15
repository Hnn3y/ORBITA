/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GroundStationLocation {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  altMeters: number;
  antennaMinElevationDeg: number;
}

export interface SatelliteInfo {
  id: string;
  noradId: number;
  name: string;
  category: 'AFRICAN_EO' | 'GLOBAL_SCIENCE' | 'COMMUNICATIONS' | 'WEATHER';
  origin: string;
  priorityWeight: number; // 1-10 priority scale for scheduler
  tleLine1: string;
  tleLine2: string;
  description: string;
  primaryMission: string;
}

export interface AzElPosition {
  satelliteId: string;
  satelliteName: string;
  azimuthDeg: number;
  elevationDeg: number;
  rangeKm: number;
  dopplerShiftHz: number;
  isVisible: boolean;
  timestamp: string;
  lat: number;
  lng: number;
  altKm: number;
  // Extended radar pointing angle calculations
  azimuthServoDeg?: number;
  elevationServoDeg?: number;
  slewRateDegSec?: number;
  polarizationAngleDeg?: number;
  freeSpacePathLossDb?: number;
}

export interface PassPrediction {
  id: string;
  satelliteId: string;
  satelliteName: string;
  noradId: number;
  aosTime: Date; // Acquisition of Signal
  losTime: Date; // Loss of Signal
  maxElTime: Date;
  maxElevationDeg: number;
  aosAzimuthDeg: number;
  losAzimuthDeg: number;
  durationSeconds: number;
  priorityScore: number;
  status: 'SCHEDULED' | 'CONFLICT' | 'SKIPPED' | 'ACTIVE';
  resolutionReason?: string;
  expectedDataYieldMb: number;
}

export interface ScheduleConflict {
  id: string;
  timeWindow: string;
  overlappingPasses: PassPrediction[];
  winningPassId: string;
  winningReason: string;
  efficiencyGain: number; // percentage yield boost
  resolvedAt: string;
}

export interface SignalSample {
  timeMs: number;
  rawSignal: number;
  noisySignal: number;
  aiDenoisedSignal: number;
  idealCarrier: number;
  snrRawDb: number;
  snrFilteredDb: number;
}

// Rocket Landing Simulation Types
export type GuidanceMode = 'PID' | 'RL' | 'MANUAL';

export interface RocketPhysicsConfig {
  initialAltitudeMeters: number;
  initialVerticalVelMps: number;
  initialHorizontalVelMps: number;
  initialPitchDeg: number;
  fuelMassKg: number;
  dryMassKg: number;
  maxThrustN: number;
  ispSeconds: number;
  windSpeedMps: number;
  gravityMps2: number;
  targetLandingPadX: number; // offset from center (0)
}

export interface RocketState {
  x: number;             // Horizontal offset from pad (m)
  y: number;             // Altitude (m)
  vx: number;            // Horizontal speed (m/s)
  vy: number;            // Vertical speed (m/s)
  pitchDeg: number;      // Orientation angle (0° = vertical up, positive = tilted right)
  gimbalDeg: number;     // Engine gimbal tilt (-15° to +15°)
  fuelMassKg: number;
  throttlePercent: number;// 0 to 100%
  rcsLeftFiring: boolean;
  rcsRightFiring: boolean;
  legsDeployed: boolean;
  status: 'IN_FLIGHT' | 'LANDED_SAFE' | 'CRASHED' | 'OUT_OF_FUEL';
  gForce: number;
  timeSeconds: number;
  // Extended fuel usage & telemetry calculations
  fuelBurnRateKgS: number;
  fuelConsumedKg: number;
  burnTimeRemainingSec: number;
  deltaVRemainingMps: number;
  thrustForceKN: number;
  dragForceN: number;
  dynamicPressureKPa: number;
  flightPathAngleDeg: number;
  suicideBurnAltMeters: number;
  suicideBurnMarginRatio: number;
}

export interface LandingReport {
  id: string;
  timestamp: string;
  mode: GuidanceMode;
  status: 'LANDED_SAFE' | 'CRASHED' | 'OUT_OF_FUEL';
  touchdownVy: number;
  touchdownVx: number;
  landingOffsetMeters: number;
  finalFuelKg: number;
  maxGForce: number;
  fuelEfficiencyPercent: number;
  structuralIntegrityScore: number; // 0 - 100
  flightDurationSeconds: number;
  summaryText: string;
}

export interface RLTrainingEpisode {
  episode: number;
  successRatePercent: number;
  averageReward: number;
  touchdownVelocityMps: number;
  crashRatePercent: number;
  fuelEfficiencyPercent: number;
}

export type ActiveTab = 'MISSION_CONTROL' | 'GROUND_STATION' | 'ROCKET_LANDING' | 'ABOUT';
