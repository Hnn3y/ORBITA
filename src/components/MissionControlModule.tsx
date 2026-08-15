/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Radio, Rocket, Activity, Zap, ShieldCheck, ArrowRight, Compass, Cpu, Database } from 'lucide-react';
import { ActiveTab, GroundStationLocation, SatelliteInfo, AzElPosition } from '../types';
import { GROUND_STATIONS, INITIAL_SATELLITES, calculateAzElPosition } from '../lib/satelliteEngine';
import { DEFAULT_ROCKET_CONFIG, createInitialRocketState, updateRocketPhysics } from '../lib/rocketEngine';
import { PolarRadarPlot } from './PolarRadarPlot';

interface MissionControlModuleProps {
  onSelectTab: (tab: ActiveTab) => void;
}

export const MissionControlModule: React.FC<MissionControlModuleProps> = ({ onSelectTab }) => {
  const [station] = useState<GroundStationLocation>(GROUND_STATIONS[0]);
  const [sat] = useState<SatelliteInfo>(INITIAL_SATELLITES[0]);
  const [azEl, setAzEl] = useState<AzElPosition | null>(null);

  const [rocket, setRocket] = useState(() => createInitialRocketState(DEFAULT_ROCKET_CONFIG));

  // Ticker for Ground Station Radar & Mini Rocket step
  useEffect(() => {
    const interval = setInterval(() => {
      // Ground Station az/el tick
      setAzEl(calculateAzElPosition(sat, station, new Date()));

      // Rocket mini physics tick
      setRocket((prev) => {
        if (prev.status !== 'IN_FLIGHT') {
          return createInitialRocketState(DEFAULT_ROCKET_CONFIG);
        }
        const { nextState } = updateRocketPhysics(prev, DEFAULT_ROCKET_CONFIG, 'PID', undefined, undefined, 0.05);
        return nextState;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [sat, station]);

  return (
    <div className="space-y-6">
      
      {/* Hero Mission Control Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex items-center space-x-2">
            <span className="px-3 py-1 text-xs font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-700/60 rounded-full flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400 fill-current animate-pulse" />
              INTELLIGENT AFRICA PROGRAMME — DEMO DAY MVP
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            ORBITA: Next-Gen Autonomous Aerospace Control System
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed">
            Real-time dual simulation engine powering autonomous satellite ground stations and reusable rocket landing guidance. Designed for scalable, low-cost space infrastructure.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onSelectTab('GROUND_STATION')}
              className="flex items-center space-x-2 px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-cyan-950/50 transition-all active:scale-95"
            >
              <Radio className="w-4 h-4" />
              <span>Launch Ground Station AI</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>

            <button
              onClick={() => onSelectTab('ROCKET_LANDING')}
              className="flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-950/50 transition-all active:scale-95"
            >
              <Rocket className="w-4 h-4" />
              <span>Launch Rocket Guidance AI</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          </div>
        </div>
      </div>

      {/* Dual Module Real-Time Preview Cards (Side-by-Side Split View) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Ground Station AI Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col justify-between space-y-4 hover:border-cyan-800/60 transition-colors">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
              <div className="flex items-center space-x-2">
                <Radio className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">Module 1: Ground Station AI</h3>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 bg-cyan-950 text-cyan-300 border border-cyan-800 rounded">
                LIVE ORBITAL SGP4
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Autonomous antenna pointing over {station.name}, TLE tracking for African earth observation satellites, & greedy schedule optimization.
            </p>

            {/* Radar Mini Plot */}
            <PolarRadarPlot currentPosition={azEl} station={station} selectedSatName={sat.name} />
          </div>

          <button
            onClick={() => onSelectTab('GROUND_STATION')}
            className="w-full py-2.5 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-semibold text-xs rounded-lg border border-slate-700 flex items-center justify-center space-x-2 transition-colors"
          >
            <span>Open Ground Station AI Dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Rocket Landing AI Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col justify-between space-y-4 hover:border-emerald-800/60 transition-colors">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
              <div className="flex items-center space-x-2">
                <Rocket className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Module 2: Rocket Landing AI</h3>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 bg-emerald-950 text-emerald-300 border border-emerald-800 rounded">
                2D PHYSICS + PID/RL
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Real-time booster descent simulation with suicide burn controller, gimbal vectoring, and landing pad precision targeting.
            </p>

            {/* Live Telemetry Summary Snapshot */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">DESCENT STATUS:</span>
                <span className="text-emerald-400 font-bold">{rocket.status}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">ALTITUDE:</span>
                <span className="text-cyan-300 font-bold">{Math.round(rocket.y)} m</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">VERTICAL VELOCITY (Vy):</span>
                <span className="text-amber-300 font-bold">{rocket.vy.toFixed(1)} m/s</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">MAIN THROTTLE:</span>
                <span className="text-purple-300 font-bold">{rocket.throttlePercent}%</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => onSelectTab('ROCKET_LANDING')}
            className="w-full py-2.5 bg-slate-950 hover:bg-slate-800 text-emerald-300 font-semibold text-xs rounded-lg border border-slate-700 flex items-center justify-center space-x-2 transition-colors"
          >
            <span>Open Rocket Guidance AI Simulator</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>

    </div>
  );
};
