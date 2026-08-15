/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  RocketPhysicsConfig,
  RocketState,
  LandingReport,
  GuidanceMode,
} from '../types';

/**
 * PID Controller for 1D/2D Suicide Burn Vertical & Horizontal Flight Stabilization
 */
export class PIDController {
  private kp: number;
  private ki: number;
  private kd: number;
  private integral: number;
  private lastError: number;

  constructor(kp: number = 3.8, ki: number = 0.08, kd: number = 2.1) {
    this.kp = kp;
    this.ki = ki;
    this.kd = kd;
    this.integral = 0;
    this.lastError = 0;
  }

  /**
   * Resets internal integral and derivative state variables
   */
  public reset(): void {
    this.integral = 0;
    this.lastError = 0;
  }

  /**
   * Calculates optimal throttle output (0 to 100%) based on current altitude and vertical velocity
   * to ensure a soft touchdown (target landing speed ~ -1.5 m/s near altitude 0).
   */
  public calculateThrottle(
    altitude: number,
    velocity: number, // vy (m/s)
    totalMass: number,
    maxThrustN: number,
    gravityMps2: number = 9.81,
    dt: number = 0.05
  ): number {
    const maxDecel = (maxThrustN / totalMass) - gravityMps2;
    if (maxDecel <= 0) return 100;

    // Suicide burn altitude threshold = vy^2 / (2 * maxDecel) * margin
    const safeDecel = Math.max(1.0, maxDecel * 0.88);
    const suicideBurnAlt = (velocity * velocity) / (2 * safeDecel) * 1.12;

    // Target vertical velocity profile: square root deceleration curve approaching -1.5 m/s at touchdown
    const targetVy = -Math.sqrt(Math.max(0, 2 * safeDecel * altitude)) - 1.5;
    const error = targetVy - velocity;

    this.integral = Math.max(-80, Math.min(80, this.integral + error * dt));
    const derivative = dt > 0 ? (error - this.lastError) / dt : 0;
    this.lastError = error;

    const pTerm = this.kp * error;
    const iTerm = this.ki * this.integral;
    const dTerm = this.kd * derivative;

    const hoverThrottle = (totalMass * gravityMps2 / maxThrustN) * 100;
    let computedThrottle = hoverThrottle + pTerm + iTerm + dTerm;

    // Coast before reaching suicide burn threshold altitude unless descending too rapidly
    if (altitude > suicideBurnAlt && velocity > -25) {
      computedThrottle = 0;
    }

    return Math.max(0, Math.min(100, Math.round(computedThrottle)));
  }

  /**
   * Calculates engine gimbal angle (-12° to +12°) to align rocket towards landing pad center
   */
  public calculateGimbal(
    xOffset: number,
    vx: number,
    pitchDeg: number,
    dt: number = 0.05
  ): { gimbal: number; rcsLeft: boolean; rcsRight: boolean } {
    const targetPitch = Math.max(-25, Math.min(25, xOffset * 0.12 + vx * 0.45));
    const pitchError = targetPitch - pitchDeg;
    const gimbal = Math.max(-12, Math.min(12, -pitchError * 0.75));

    return {
      gimbal,
      rcsLeft: pitchError > 1.8,
      rcsRight: pitchError < -1.8,
    };
  }
}

/**
 * 2D Kinematic Rocket Engine simulation class
 */
export class RocketPhysicsEngine {
  private config: RocketPhysicsConfig;
  private state: RocketState;
  private pidController: PIDController;

  constructor(config: RocketPhysicsConfig) {
    this.config = config;
    this.pidController = new PIDController();
    this.state = this.createInitialState();
  }

  public reset(newConfig?: RocketPhysicsConfig): RocketState {
    if (newConfig) this.config = newConfig;
    this.pidController.reset();
    this.state = this.createInitialState();
    return this.state;
  }

  public getState(): RocketState {
    return { ...this.state };
  }

  public getConfig(): RocketPhysicsConfig {
    return { ...this.config };
  }

  private createInitialState(): RocketState {
    const totalMass = this.config.dryMassKg + this.config.fuelMassKg;
    const initialDeltaV = this.config.ispSeconds * this.config.gravityMps2 * Math.log(totalMass / this.config.dryMassKg);
    const speed = Math.sqrt(this.config.initialHorizontalVelMps * this.config.initialHorizontalVelMps + this.config.initialVerticalVelMps * this.config.initialVerticalVelMps);
    const airDensity = 1.225 * Math.exp(-this.config.initialAltitudeMeters / 8500);
    const qKPa = (0.5 * airDensity * speed * speed) / 1000;
    const maxDecel = (this.config.maxThrustN / totalMass) - this.config.gravityMps2;
    const suicideBurnAlt = (this.config.initialVerticalVelMps * this.config.initialVerticalVelMps) / (2 * Math.max(0.1, maxDecel));

    return {
      x: this.config.targetLandingPadX + 180, // Start 180m horizontal offset
      y: this.config.initialAltitudeMeters,
      vx: this.config.initialHorizontalVelMps,
      vy: this.config.initialVerticalVelMps,
      pitchDeg: this.config.initialPitchDeg,
      gimbalDeg: 0,
      fuelMassKg: this.config.fuelMassKg,
      throttlePercent: 0,
      rcsLeftFiring: false,
      rcsRightFiring: false,
      legsDeployed: false,
      status: 'IN_FLIGHT',
      gForce: 1.0,
      timeSeconds: 0,
      fuelBurnRateKgS: 0,
      fuelConsumedKg: 0,
      burnTimeRemainingSec: 999.9,
      deltaVRemainingMps: Math.round(initialDeltaV),
      thrustForceKN: 0,
      dragForceN: 0,
      dynamicPressureKPa: parseFloat(qKPa.toFixed(2)),
      flightPathAngleDeg: parseFloat(((Math.atan2(this.config.initialVerticalVelMps, this.config.initialHorizontalVelMps) * 180) / Math.PI).toFixed(1)),
      suicideBurnAltMeters: Math.round(suicideBurnAlt),
      suicideBurnMarginRatio: suicideBurnAlt > 0 ? parseFloat((this.config.initialAltitudeMeters / suicideBurnAlt).toFixed(2)) : 9.9,
    };
  }

  /**
   * Advances 2D Kinematic Model simulation by dt seconds
   */
  public step(
    dt: number = 0.05,
    guidanceMode: GuidanceMode = 'PID',
    userThrottle?: number,
    userPitchDelta?: number
  ): { nextState: RocketState; report: LandingReport | null } {
    if (this.state.status !== 'IN_FLIGHT') {
      return { nextState: this.state, report: null };
    }

    const totalMass = this.config.dryMassKg + Math.max(0, this.state.fuelMassKg);

    let throttle = this.state.throttlePercent;
    let gimbal = this.state.gimbalDeg;
    let rcsLeft = false;
    let rcsRight = false;

    if (guidanceMode === 'MANUAL') {
      throttle = userThrottle !== undefined ? userThrottle : this.state.throttlePercent;
      const pitchChange = userPitchDelta || 0;
      gimbal = Math.max(-12, Math.min(12, pitchChange * 4));
      if (pitchChange < 0) rcsLeft = true;
      if (pitchChange > 0) rcsRight = true;
    } else if (guidanceMode === 'PID') {
      throttle = this.pidController.calculateThrottle(
        this.state.y,
        this.state.vy,
        totalMass,
        this.config.maxThrustN,
        this.config.gravityMps2,
        dt
      );
      const gimbalControl = this.pidController.calculateGimbal(
        this.state.x - this.config.targetLandingPadX,
        this.state.vx,
        this.state.pitchDeg,
        dt
      );
      gimbal = gimbalControl.gimbal;
      rcsLeft = gimbalControl.rcsLeft;
      rcsRight = gimbalControl.rcsRight;
    } else if (guidanceMode === 'RL') {
      // RL Policy guidance calculation
      const normY = this.state.y / 2500;
      const normVy = this.state.vy / 120;
      const normX = this.state.x / 300;
      const normVx = this.state.vx / 30;

      const h1 = Math.tanh(normY * -2.5 + normVy * -3.2 + normX * 1.1);
      const h2 = Math.tanh(normVy * -4.0 + normY * 0.8 + normVx * 1.5);

      throttle = Math.max(0, Math.min(100, Math.round(h1 * 60 + h2 * 45 + 35)));
      if (this.state.y > 1800 && Math.abs(this.state.vy) < 80) throttle = 0;

      const targetPitch = Math.max(-22, Math.min(22, normX * 28 + normVx * 18));
      const pitchError = targetPitch - this.state.pitchDeg;
      gimbal = Math.max(-12, Math.min(12, -pitchError * 0.85));
      rcsLeft = pitchError > 1.5;
      rcsRight = pitchError < -1.5;
    }

    if (this.state.fuelMassKg <= 0) {
      throttle = 0;
    }

    const legsDeployed = this.state.legsDeployed || this.state.y <= 80;

    // Forces calculation
    const actualThrustN = this.config.maxThrustN * (throttle / 100);
    const fuelBurnRateKgS = this.state.fuelMassKg > 0 ? actualThrustN / (this.config.ispSeconds * this.config.gravityMps2) : 0;
    const nextFuelMassKg = Math.max(0, this.state.fuelMassKg - fuelBurnRateKgS * dt);

    // Aerodynamic drag force
    const airDensity = 1.225 * Math.exp(-this.state.y / 8500);
    const speed = Math.sqrt(this.state.vx * this.state.vx + this.state.vy * this.state.vy);
    const cdA = legsDeployed ? 4.2 : 2.5;
    const dragForce = 0.5 * airDensity * speed * speed * cdA;

    const dragFx = speed > 0 ? -dragForce * (this.state.vx / speed) : 0;
    const dragFy = speed > 0 ? -dragForce * (this.state.vy / speed) : 0;

    // Thrust vector components
    const thrustAngleRad = ((this.state.pitchDeg + gimbal) * Math.PI) / 180;
    const thrustFx = -actualThrustN * Math.sin(thrustAngleRad);
    const thrustFy = actualThrustN * Math.cos(thrustAngleRad);

    const windForceX = this.config.windSpeedMps * 45 * (1 + (Math.random() - 0.5) * 0.15);

    // Accelerations (F = ma => a = F/m)
    const ax = (thrustFx + dragFx + windForceX) / totalMass;
    const ay = (thrustFy + dragFy) / totalMass - this.config.gravityMps2;

    const netAccMps2 = Math.sqrt(ax * ax + (ay + this.config.gravityMps2) * (ay + this.config.gravityMps2));
    const gForce = parseFloat((netAccMps2 / this.config.gravityMps2).toFixed(2));

    // Angular pitch dynamics
    const torqueGimbal = -gimbal * 1.8;
    const torqueRcs = (rcsRight ? 3.5 : 0) - (rcsLeft ? 3.5 : 0);
    const angularAcc = (torqueGimbal + torqueRcs) * (dt * 15);
    const nextPitchDeg = Math.max(-45, Math.min(45, this.state.pitchDeg + angularAcc * dt));

    // 2D Kinematic Position and Velocity updates
    const nextVx = this.state.vx + ax * dt;
    const nextVy = this.state.vy + ay * dt;
    const nextX = this.state.x + nextVx * dt;
    const nextY = this.state.y + nextVy * dt;
    const nextTime = this.state.timeSeconds + dt;

    let nextStatus: RocketState['status'] = 'IN_FLIGHT';
    let landingReport: LandingReport | null = null;

    if (nextY <= 0) {
      const finalVy = Math.abs(nextVy);
      const finalVx = Math.abs(nextVx);
      const landingOffset = Math.abs(nextX - this.config.targetLandingPadX);
      const finalPitch = Math.abs(nextPitchDeg);

      const isSafeTouchdown = finalVy <= 5.0 && finalVx <= 3.5 && finalPitch <= 12.0 && landingOffset <= 25.0;

      if (isSafeTouchdown) {
        nextStatus = 'LANDED_SAFE';
      } else {
        nextStatus = 'CRASHED';
      }

      const fuelEfficiency = Math.round((nextFuelMassKg / this.config.fuelMassKg) * 100);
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
        maxGForce: parseFloat(Math.max(this.state.gForce, gForce).toFixed(2)),
        fuelEfficiencyPercent: fuelEfficiency,
        structuralIntegrityScore: structIntegrity,
        flightDurationSeconds: parseFloat(nextTime.toFixed(1)),
        summaryText: isSafeTouchdown
          ? `TOUCHDOWN SUCCESSFUL! Booster landed at ${finalVy.toFixed(1)} m/s vertical speed with ${landingOffset.toFixed(1)}m pad accuracy using ${guidanceMode} guidance.`
          : `CRASH IMPACT DETECTED! Touchdown velocity exceeded structural tolerance (${finalVy.toFixed(1)} m/s, pitch: ${finalPitch.toFixed(1)}°).`,
      };
    } else if (nextFuelMassKg <= 0 && nextY <= 10) {
      nextStatus = 'OUT_OF_FUEL';
    }

    const fuelConsumedKg = Math.round(this.config.fuelMassKg - nextFuelMassKg);
    const burnTimeRemainingSec = fuelBurnRateKgS > 0 ? parseFloat((nextFuelMassKg / fuelBurnRateKgS).toFixed(1)) : 999.9;
    const currentTotalMass = this.config.dryMassKg + nextFuelMassKg;
    const deltaVRemainingMps = Math.round(this.config.ispSeconds * this.config.gravityMps2 * Math.log(currentTotalMass / this.config.dryMassKg));
    const dynamicPressureKPa = parseFloat(((0.5 * airDensity * speed * speed) / 1000).toFixed(2));
    const flightPathAngleDeg = parseFloat(((Math.atan2(nextVy, nextVx) * 180) / Math.PI).toFixed(1));
    const maxDecelCap = (this.config.maxThrustN / currentTotalMass) - this.config.gravityMps2;
    const suicideBurnAlt = Math.round((nextVy * nextVy) / (2 * Math.max(0.1, maxDecelCap)));
    const suicideMargin = suicideBurnAlt > 0 ? parseFloat((Math.max(0, nextY) / suicideBurnAlt).toFixed(2)) : 9.9;

    this.state = {
      x: nextY <= 0 ? nextX : nextX,
      y: Math.max(0, nextY),
      vx: nextY <= 0 ? 0 : nextVx,
      vy: nextY <= 0 ? 0 : nextVy,
      pitchDeg: nextY <= 0 ? (nextStatus === 'LANDED_SAFE' ? 0 : nextPitchDeg) : nextPitchDeg,
      gimbalDeg: gimbal,
      fuelMassKg: nextFuelMassKg,
      throttlePercent: nextY <= 0 ? 0 : Math.round(throttle),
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

    return { nextState: this.state, report: landingReport };
  }
}
