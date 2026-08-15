/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  RocketPhysicsConfig,
  RocketState,
  LandingReport,
  RLTrainingEpisode,
  GuidanceMode,
} from '../types';
import { PIDController, RocketPhysicsEngine } from './RocketPhysicsEngine';

export { PIDController, RocketPhysicsEngine };

export const DEFAULT_ROCKET_CONFIG: RocketPhysicsConfig = {
  initialAltitudeMeters: 2500,
  initialVerticalVelMps: -120,
  initialHorizontalVelMps: 18,
  initialPitchDeg: 8,
  fuelMassKg: 18000,
  dryMassKg: 22000,
  maxThrustN: 840000, // 840 kN main engine
  ispSeconds: 311,
  windSpeedMps: 8.5,
  gravityMps2: 9.81,
  targetLandingPadX: 0,
};

export function createInitialRocketState(config: RocketPhysicsConfig = DEFAULT_ROCKET_CONFIG): RocketState {
  const engine = new RocketPhysicsEngine(config);
  return engine.getState();
}

/**
 * Executes 1 physics integration step (dt seconds)
 */
export function updateRocketPhysics(
  state: RocketState,
  config: RocketPhysicsConfig,
  guidanceMode: GuidanceMode,
  userThrottle?: number,
  userPitchDelta?: number,
  dt: number = 0.05
): { nextState: RocketState; report: LandingReport | null } {
  if (state.status !== 'IN_FLIGHT') {
    return { nextState: state, report: null };
  }

  const totalMass = config.dryMassKg + Math.max(0, state.fuelMassKg);

  // Determine Guidance Control actions (Throttle %, Gimbal angle, RCS)
  let targetThrottle = state.throttlePercent;
  let targetGimbal = state.gimbalDeg;
  let rcsLeft = false;
  let rcsRight = false;

  if (guidanceMode === 'MANUAL') {
    targetThrottle = userThrottle !== undefined ? userThrottle : state.throttlePercent;
    const pitchChange = userPitchDelta || 0;
    targetGimbal = Math.max(-12, Math.min(12, pitchChange * 4));
    if (pitchChange < 0) rcsLeft = true;
    if (pitchChange > 0) rcsRight = true;
  } else if (guidanceMode === 'PID') {
    const pidControl = computePIDGuidance(state, config);
    targetThrottle = pidControl.throttle;
    targetGimbal = pidControl.gimbal;
    rcsLeft = pidControl.rcsLeft;
    rcsRight = pidControl.rcsRight;
  } else if (guidanceMode === 'RL') {
    const rlControl = computeRLPolicyGuidance(state, config);
    targetThrottle = rlControl.throttle;
    targetGimbal = rlControl.gimbal;
    rcsLeft = rlControl.rcsLeft;
    rcsRight = rlControl.rcsRight;
  }

  // Check out of fuel condition
  if (state.fuelMassKg <= 0) {
    targetThrottle = 0;
  }

  // Deploy landing legs when altitude <= 80m
  const legsDeployed = state.legsDeployed || state.y <= 80;

  // Mass loss rate: dm/dt = Thrust / (Isp * g)
  const actualThrustN = config.maxThrustN * (targetThrottle / 100);
  const fuelBurnRateKgS = state.fuelMassKg > 0 ? actualThrustN / (config.ispSeconds * config.gravityMps2) : 0;
  const nextFuelMassKg = Math.max(0, state.fuelMassKg - fuelBurnRateKgS * dt);

  // Aerodynamic drag force F_drag = 0.5 * rho * v^2 * Cd * A
  const airDensity = 1.225 * Math.exp(-state.y / 8500); // barometric scale height 8500m
  const speed = Math.sqrt(state.vx * state.vx + state.vy * state.vy);
  const cdA = legsDeployed ? 4.2 : 2.5; // Drag area increases when legs deploy
  const dragForce = 0.5 * airDensity * speed * speed * cdA;

  const dragFx = speed > 0 ? -dragForce * (state.vx / speed) : 0;
  const dragFy = speed > 0 ? -dragForce * (state.vy / speed) : 0;

  // Thrust Vector Direction
  const thrustAngleRad = ((state.pitchDeg + targetGimbal) * Math.PI) / 180;
  const thrustFx = -actualThrustN * Math.sin(thrustAngleRad); // Sine components horizontal
  const thrustFy = actualThrustN * Math.cos(thrustAngleRad);  // Cosine components vertical

  // Wind turbulence force
  const windForceX = config.windSpeedMps * 45 * (1 + (Math.random() - 0.5) * 0.2);

  // Accelerations
  const ax = (thrustFx + dragFx + windForceX) / totalMass;
  const ay = (thrustFy + dragFy) / totalMass - config.gravityMps2;

  // G-Force
  const netAccMps2 = Math.sqrt(ax * ax + (ay + config.gravityMps2) * (ay + config.gravityMps2));
  const gForce = parseFloat((netAccMps2 / config.gravityMps2).toFixed(2));

  // Angular Dynamics (Pitch updates)
  const torqueGimbal = -targetGimbal * 1.8;
  const torqueRcs = (rcsRight ? 3.5 : 0) - (rcsLeft ? 3.5 : 0);
  const angularAcc = (torqueGimbal + torqueRcs) * (dt * 15);
  const nextPitchDeg = Math.max(-45, Math.min(45, state.pitchDeg + angularAcc * dt));

  // Integrate Velocities and Positions
  const nextVx = state.vx + ax * dt;
  const nextVy = state.vy + ay * dt;
  const nextX = state.x + nextVx * dt;
  const nextY = state.y + nextVy * dt;
  const nextTime = state.timeSeconds + dt;

  let nextStatus: RocketState['status'] = 'IN_FLIGHT';
  let landingReport: LandingReport | null = null;

  // Check Touchdown Ground Level (y <= 0)
  if (nextY <= 0) {
    const finalVy = Math.abs(nextVy);
    const finalVx = Math.abs(nextVx);
    const landingOffset = Math.abs(nextX - config.targetLandingPadX);
    const finalPitch = Math.abs(nextPitchDeg);

    const isSafeTouchdown = finalVy <= 5.0 && finalVx <= 3.5 && finalPitch <= 12.0 && landingOffset <= 25.0;

    if (isSafeTouchdown) {
      nextStatus = 'LANDED_SAFE';
    } else {
      nextStatus = 'CRASHED';
    }

    // Generate Landing Summary Report
    const fuelEfficiency = Math.round((nextFuelMassKg / config.fuelMassKg) * 100);
    const structIntegrity = isSafeTouchdown
      ? Math.max(60, Math.round(100 - finalVy * 5 - landingOffset * 1.2))
      : Math.max(0, Math.round(30 - finalVy * 2));

    landingReport = {
      id: `report-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      mode: guidanceMode,
      status: nextStatus,
      touchdownVy: parseFloat(finalVy.toFixed(2)),
      touchdownVx: parseFloat(finalVx.toFixed(2)),
      landingOffsetMeters: parseFloat(landingOffset.toFixed(2)),
      finalFuelKg: Math.round(nextFuelMassKg),
      maxGForce: parseFloat(Math.max(state.gForce, gForce).toFixed(2)),
      fuelEfficiencyPercent: fuelEfficiency,
      structuralIntegrityScore: structIntegrity,
      flightDurationSeconds: parseFloat(nextTime.toFixed(1)),
      summaryText: isSafeTouchdown
        ? `TOUCHDOWN SUCCESSful! Booster landed at ${finalVy.toFixed(1)} m/s vertical velocity with ${landingOffset.toFixed(1)}m pad accuracy using ${guidanceMode} guidance.`
        : `HARD IMPACT / CRASH DETECTED! Touchdown velocity exceeded structural limit (${finalVy.toFixed(1)} m/s, pitch: ${finalPitch.toFixed(1)}°).`,
    };
  } else if (nextFuelMassKg <= 0 && nextY > 50 && Math.abs(nextVy) > 60) {
    // Check fuel burnout freefall crash warning
    if (nextY <= 10) {
      nextStatus = 'OUT_OF_FUEL';
    }
  }

  const fuelConsumedKg = Math.round(config.fuelMassKg - nextFuelMassKg);
  const burnTimeRemainingSec = fuelBurnRateKgS > 0 ? parseFloat((nextFuelMassKg / fuelBurnRateKgS).toFixed(1)) : 999.9;
  const deltaVRemainingMps = Math.round(config.ispSeconds * config.gravityMps2 * Math.log(totalMass / config.dryMassKg));
  const dynamicPressureKPa = parseFloat(((0.5 * airDensity * speed * speed) / 1000).toFixed(2));
  const flightPathAngleDeg = parseFloat(((Math.atan2(nextVy, nextVx) * 180) / Math.PI).toFixed(1));
  const maxDecelCap = (config.maxThrustN / totalMass) - config.gravityMps2;
  const suicideBurnAlt = Math.round((nextVy * nextVy) / (2 * Math.max(0.1, maxDecelCap)));
  const suicideMargin = suicideBurnAlt > 0 ? parseFloat((Math.max(0, nextY) / suicideBurnAlt).toFixed(2)) : 9.9;

  const nextState: RocketState = {
    x: nextY <= 0 ? (nextStatus === 'LANDED_SAFE' ? nextX : nextX) : nextX,
    y: Math.max(0, nextY),
    vx: nextY <= 0 ? 0 : nextVx,
    vy: nextY <= 0 ? 0 : nextVy,
    pitchDeg: nextY <= 0 ? (nextStatus === 'LANDED_SAFE' ? 0 : nextPitchDeg) : nextPitchDeg,
    gimbalDeg: targetGimbal,
    fuelMassKg: nextFuelMassKg,
    throttlePercent: nextY <= 0 ? 0 : Math.round(targetThrottle),
    rcsLeftFiring: rcsLeft,
    rcsRightFiring: rcsRight,
    legsDeployed,
    status: nextStatus,
    gForce,
    timeSeconds: parseFloat(nextTime.toFixed(2)),
    fuelBurnRateKgS: parseFloat(fuelBurnRateKgS.toFixed(2)),
    fuelConsumedKg,
    burnTimeRemainingSec,
    deltaVRemainingMps,
    thrustForceKN: parseFloat((actualThrustN / 1000).toFixed(1)),
    dragForceN: Math.round(dragForce),
    dynamicPressureKPa,
    flightPathAngleDeg,
    suicideBurnAltMeters: suicideBurnAlt,
    suicideBurnMarginRatio: suicideMargin,
  };

  return { nextState, report: landingReport };
}

/**
 * Adaptive PID / Suicide Burn Guidance Controller
 */
function computePIDGuidance(
  state: RocketState,
  config: RocketPhysicsConfig
): { throttle: number; gimbal: number; rcsLeft: boolean; rcsRight: boolean } {
  const totalMass = config.dryMassKg + Math.max(0, state.fuelMassKg);
  const maxDecel = (config.maxThrustN / totalMass) - config.gravityMps2;

  // Suicide burn altitude threshold: y_suicide = vy^2 / (2 * maxDecel)
  const suicideBurnAlt = (state.vy * state.vy) / (2 * Math.max(1.0, maxDecel)) * 1.12; // 12% safety margin

  let throttle = 0;
  if (state.y <= suicideBurnAlt || state.vy > -15) {
    // Burn active! Target vertical speed proportional to square root of altitude
    const targetVy = -Math.sqrt(Math.max(0, 2 * maxDecel * 0.85 * state.y)) - 2.5;
    const vyError = targetVy - state.vy;

    const kpVy = 4.2;
    throttle = Math.min(100, Math.max(0, 45 + vyError * kpVy));
  } else {
    // Cold gas position correction / aero guidance before main engine reignition
    throttle = 0;
  }

  // Steering & Pitch Control towards landing pad (x = 0)
  const xError = state.x - config.targetLandingPadX;
  const targetPitch = Math.max(-25, Math.min(25, (xError * 0.12 + state.vx * 0.45)));
  const pitchError = targetPitch - state.pitchDeg;

  const gimbal = Math.max(-12, Math.min(12, -pitchError * 0.7));
  const rcsLeft = pitchError > 2;
  const rcsRight = pitchError < -2;

  return { throttle: Math.round(throttle), gimbal, rcsLeft, rcsRight };
}

/**
 * Deep RL Policy Network Simulation Guidance
 */
function computeRLPolicyGuidance(
  state: RocketState,
  config: RocketPhysicsConfig
): { throttle: number; gimbal: number; rcsLeft: boolean; rcsRight: boolean } {
  // Simulates deep Q-learning / PPO neural network policy action map
  const normY = state.y / 2500;
  const normVy = state.vy / 120;
  const normX = state.x / 300;
  const normVx = state.vx / 30;

  // Neural network layer 1 activation simulation
  const h1 = Math.tanh(normY * -2.5 + normVy * -3.2 + normX * 1.1);
  const h2 = Math.tanh(normVy * -4.0 + normY * 0.8 + normVx * 1.5);

  let rlThrottle = Math.max(0, Math.min(100, (h1 * 60 + h2 * 45 + 35)));
  if (state.y > 1800 && Math.abs(state.vy) < 80) rlThrottle = 0;

  const targetPitch = Math.max(-22, Math.min(22, normX * 28 + normVx * 18));
  const pitchError = targetPitch - state.pitchDeg;
  const gimbal = Math.max(-12, Math.min(12, -pitchError * 0.85));

  return {
    throttle: Math.round(rlThrottle),
    gimbal,
    rcsLeft: pitchError > 1.5,
    rcsRight: pitchError < -1.5,
  };
}

/**
 * Synthetic Reinforcement Learning Training Progress History Data (for Demo Day visuals)
 */
export const RL_TRAINING_PROGRESS_DATA: RLTrainingEpisode[] = [
  { episode: 1, successRatePercent: 0, averageReward: -840, touchdownVelocityMps: 42.5, crashRatePercent: 100, fuelEfficiencyPercent: 10 },
  { episode: 50, successRatePercent: 12, averageReward: -520, touchdownVelocityMps: 28.1, crashRatePercent: 88, fuelEfficiencyPercent: 22 },
  { episode: 150, successRatePercent: 34, averageReward: -210, touchdownVelocityMps: 18.4, crashRatePercent: 66, fuelEfficiencyPercent: 41 },
  { episode: 300, successRatePercent: 62, averageReward: 140, touchdownVelocityMps: 9.2, crashRatePercent: 38, fuelEfficiencyPercent: 58 },
  { episode: 500, successRatePercent: 84, averageReward: 480, touchdownVelocityMps: 4.8, crashRatePercent: 16, fuelEfficiencyPercent: 74 },
  { episode: 750, successRatePercent: 93, averageReward: 690, touchdownVelocityMps: 3.2, crashRatePercent: 7, fuelEfficiencyPercent: 82 },
  { episode: 1000, successRatePercent: 97.5, averageReward: 820, touchdownVelocityMps: 2.4, crashRatePercent: 2.5, fuelEfficiencyPercent: 89 },
];
