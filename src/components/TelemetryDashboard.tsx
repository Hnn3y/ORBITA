/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RocketState, RocketPhysicsConfig, GuidanceMode } from '../types';
import { Gauge, Zap, Compass, Activity, Flame, Fuel } from 'lucide-react';

interface TelemetryDashboardProps {
  rocketState: RocketState;
  config: RocketPhysicsConfig;
  guidanceMode: GuidanceMode;
  manualThrottle: number;
  manualPitchDelta: number;
  setManualThrottle: (val: number) => void;
  setManualPitchDelta: (val: number) => void;
}

export const TelemetryDashboard: React.FC<TelemetryDashboardProps> = ({
  rocketState,
  config,
  guidanceMode,
  manualThrottle,
  manualPitchDelta,
  setManualThrottle,
  setManualPitchDelta,
}) => {
  const fuelPercent = Math.max(
    0,
    Math.min(100, Math.round((rocketState.fuelMassKg / config.fuelMassKg) * 100))
  );

  return (
    <div className="bg-slate-900/30 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col justify-between space-y-4 font-mono">
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center space-x-2">
          <Gauge className="w-5 h-5 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100 uppercase tracking-widest">
            LIVE TELEMETRY DASHBOARD
          </h3>
        </div>
        <span className="text-xs text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
          T+{rocketState.timeSeconds.toFixed(1)}s
        </span>
      </div>

      {/* Numerical Gauges Grid */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        {/* Altitude */}
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] text-slate-500 uppercase tracking-wider mb-1">
            <span>Altitude (Y)</span>
            <Compass className="w-3.5 h-3.5 text-cyan-500" />
          </div>
          <span className="text-cyan-400 font-black text-lg">
            {Math.round(rocketState.y).toLocaleString()} m
          </span>
        </div>

        {/* Vertical Velocity */}
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] text-slate-500 uppercase tracking-wider mb-1">
            <span>Vert Speed (Vy)</span>
            <Activity className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <span
            className={`font-black text-lg ${
              Math.abs(rocketState.vy) <= 5.0
                ? 'text-emerald-400'
                : Math.abs(rocketState.vy) <= 25.0
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          >
            {rocketState.vy.toFixed(1)} m/s
          </span>
        </div>

        {/* Horizontal Velocity */}
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col justify-between">
          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
            Horiz Speed (Vx)
          </div>
          <span className="text-purple-400 font-black text-lg">
            {rocketState.vx.toFixed(1)} m/s
          </span>
        </div>

        {/* Pitch Angle */}
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col justify-between">
          <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">
            Pitch Angle
          </div>
          <span className="text-slate-200 font-black text-lg">
            {rocketState.pitchDeg.toFixed(1)}°
          </span>
        </div>
      </div>

      {/* Throttle & Propellant Meters */}
      <div className="space-y-3 bg-slate-950 p-3.5 rounded-lg border border-slate-800 text-xs">
        {/* Main Throttle Gauge */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-slate-400 text-[11px] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              THROTTLE PERCENTAGE
            </span>
            <span className="text-amber-400 font-bold">{rocketState.throttlePercent}% ({rocketState.thrustForceKN || 0} kN)</span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
            <div
              className="bg-gradient-to-r from-amber-500 to-orange-500 h-2.5 transition-all duration-75"
              style={{ width: `${rocketState.throttlePercent}%` }}
            ></div>
          </div>
        </div>

        {/* Fuel Gauge & Consumption Breakdown */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-slate-400 text-[11px] flex items-center gap-1">
              <Fuel className="w-3.5 h-3.5 text-cyan-400" />
              PROPELLANT REMAINING
            </span>
            <span className="text-cyan-300 font-bold">
              {Math.round(rocketState.fuelMassKg)} kg ({fuelPercent}%)
            </span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800 mb-2">
            <div
              className={`h-2.5 transition-all duration-75 ${
                fuelPercent > 20 ? 'bg-cyan-500' : 'bg-rose-500 animate-pulse'
              }`}
              style={{ width: `${fuelPercent}%` }}
            ></div>
          </div>

          {/* Real-time Fuel Calculations */}
          <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-900 text-slate-400 font-mono">
            <div>Burn Rate: <strong className="text-cyan-300">{rocketState.fuelBurnRateKgS || 0} kg/s</strong></div>
            <div>Burn Time Rem: <strong className="text-cyan-300">{rocketState.burnTimeRemainingSec || 999} s</strong></div>
            <div>Fuel Used: <strong className="text-amber-400">{rocketState.fuelConsumedKg || 0} kg</strong></div>
            <div>Delta-V Rem: <strong className="text-emerald-400">{rocketState.deltaVRemainingMps || 0} m/s</strong></div>
          </div>
        </div>

        {/* Aerodynamic & Flight Telemetry Section */}
        <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-[11px]">
          <div className="text-[10px] text-slate-500 uppercase font-semibold">Aerodynamic & Braking Telemetry</div>
          <div className="grid grid-cols-2 gap-2 text-slate-400">
            <div>G-Force: <strong className="text-slate-200">{rocketState.gForce} G</strong></div>
            <div>Gimbal Angle: <strong className="text-slate-200">{rocketState.gimbalDeg ? rocketState.gimbalDeg.toFixed(1) : 0}°</strong></div>
            <div>Max Q Drag: <strong className="text-indigo-300">{rocketState.dragForceN || 0} N</strong> ({rocketState.dynamicPressureKPa || 0} kPa)</div>
            <div>Flight Vector: <strong className="text-purple-300">{rocketState.flightPathAngleDeg || 0}°</strong></div>
            <div>Suicide Burn Alt: <strong className="text-amber-400">{rocketState.suicideBurnAltMeters || 0} m</strong></div>
            <div>Ignition Margin: <strong className={rocketState.suicideBurnMarginRatio && rocketState.suicideBurnMarginRatio <= 1.1 ? 'text-rose-400 font-bold animate-pulse' : 'text-emerald-400'}>{rocketState.suicideBurnMarginRatio || 1.0}x</strong></div>
          </div>
        </div>
      </div>

      {/* Pilot Manual Override Controls (Visible in MANUAL Mode) */}
      {guidanceMode === 'MANUAL' && (
        <div className="bg-orange-950/30 border border-orange-500/30 p-3 rounded-lg space-y-2.5 text-xs">
          <span className="text-orange-400 font-bold flex items-center gap-1.5 uppercase text-[11px]">
            <Zap className="w-3.5 h-3.5 fill-current" />
            PILOT JOYSTICK OVERRIDE
          </span>
          <div>
            <div className="flex justify-between text-slate-300 text-[11px] mb-1">
              <span>Throttle Thrust:</span>
              <span className="font-bold text-orange-400">{manualThrottle}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={manualThrottle}
              onChange={(e) => setManualThrottle(parseInt(e.target.value))}
              className="w-full h-1.5 bg-slate-800 rounded accent-orange-500 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-300 text-[11px] mb-1">
              <span>Gimbal Pitch:</span>
              <span className="font-bold text-orange-400">{manualPitchDelta}°</span>
            </div>
            <input
              type="range"
              min="-10"
              max="10"
              step="1"
              value={manualPitchDelta}
              onChange={(e) => setManualPitchDelta(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-800 rounded accent-orange-500 cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
};
