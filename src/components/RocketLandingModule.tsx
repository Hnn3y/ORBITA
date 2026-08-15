/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  RocketPhysicsConfig,
  RocketState,
  LandingReport,
  GuidanceMode,
} from '../types';
import { DEFAULT_ROCKET_CONFIG } from '../lib/rocketEngine';
import { RocketPhysicsEngine } from '../lib/RocketPhysicsEngine';
import { RocketCanvasVisualizer } from './RocketCanvasVisualizer';
import { TelemetryDashboard } from './TelemetryDashboard';
import { RLTrainingChart } from './RLTrainingChart';
import {
  Rocket,
  Play,
  Pause,
  SkipForward,
  FastForward,
  Gauge,
  RotateCcw,
  Sliders,
  Brain,
  Zap,
  Wind,
  ShieldCheck,
  AlertOctagon,
  Sparkles,
  Bot,
} from 'lucide-react';

export const RocketLandingModule: React.FC = () => {
  const [config, setConfig] = useState<RocketPhysicsConfig>(DEFAULT_ROCKET_CONFIG);
  const physicsEngineRef = useRef<RocketPhysicsEngine>(new RocketPhysicsEngine(DEFAULT_ROCKET_CONFIG));
  const [rocketState, setRocketState] = useState<RocketState>(physicsEngineRef.current.getState());
  const [guidanceMode, setGuidanceMode] = useState<GuidanceMode>('PID');
  const [simSpeed, setSimSpeed] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [latestReport, setLatestReport] = useState<LandingReport | null>(null);

  // Manual Throttle & Pitch Controls
  const [manualThrottle, setManualThrottle] = useState<number>(0);
  const [manualPitchDelta, setManualPitchDelta] = useState<number>(0);

  // Gemini Flight Debrief State
  const [aiDebrief, setAiDebrief] = useState<string | null>(null);
  const [isLoadingDebrief, setIsLoadingDebrief] = useState<boolean>(false);

  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Reset Simulation with RocketPhysicsEngine
  const handleReset = (newConfig?: RocketPhysicsConfig) => {
    setIsPlaying(false);
    const cfg = newConfig || config;
    const resetState = physicsEngineRef.current.reset(cfg);
    setRocketState(resetState);
    setLatestReport(null);
    setAiDebrief(null);
  };

  // Step single frame (0.05s) when paused
  const handleStepFrame = () => {
    if (rocketState.status !== 'IN_FLIGHT') return;
    const { nextState, report } = physicsEngineRef.current.step(
      0.05,
      guidanceMode,
      manualThrottle,
      manualPitchDelta
    );
    setRocketState(nextState);
    if (report) setLatestReport(report);
  };

  // Main Simulation Step loop using requestAnimationFrame and simSpeed multiplier
  useEffect(() => {
    if (!isPlaying) return;

    const animate = (time: number) => {
      if (lastTimeRef.current !== null) {
        setRocketState(() => {
          const dt = 0.05 * simSpeed;
          const { nextState, report } = physicsEngineRef.current.step(
            dt,
            guidanceMode,
            manualThrottle,
            manualPitchDelta
          );

          if (nextState.status !== 'IN_FLIGHT') {
            setIsPlaying(false);
          }

          if (report) {
            setLatestReport(report);
          }
          return nextState;
        });
      }
      lastTimeRef.current = time;
      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, simSpeed, config, guidanceMode, manualThrottle, manualPitchDelta]);

  // Request Gemini Telemetry Debrief
  const handleFetchAiDebrief = async () => {
    if (!latestReport) return;
    setIsLoadingDebrief(true);
    try {
      const res = await fetch('/api/ai-debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module: 'rocket',
          telemetry: {
            mode: guidanceMode,
            status: latestReport.status,
            touchdownVy: latestReport.touchdownVy,
            touchdownVx: latestReport.touchdownVx,
            padOffsetMeters: latestReport.landingOffsetMeters,
            maxGForce: latestReport.maxGForce,
            fuelRemainingKg: latestReport.finalFuelKg,
            structuralIntegrity: latestReport.structuralIntegrityScore,
          },
        }),
      });
      const data = await res.json();
      setAiDebrief(data.debrief || 'Analysis complete.');
    } catch (err) {
      setAiDebrief('AI Debrief unavailable in offline mode.');
    } finally {
      setIsLoadingDebrief(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Module Title Banner & Controls Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Rocket className="w-6 h-6 text-emerald-400" />
            <h2 className="text-xl font-bold text-white tracking-tight">
              Rocket Landing Guidance AI
            </h2>
            <span className="px-2.5 py-0.5 text-xs font-mono font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800 rounded-full">
              MODULE 2
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            2D Rocket booster descent physics simulator with Suicide Burn PID controller & Deep RL policy guidance.
          </p>
        </div>

        {/* Primary Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Guidance Mode Selector */}
          <div className="flex items-center space-x-1.5 bg-slate-950 p-1.5 rounded-lg border border-slate-800 text-xs">
            <Brain className="w-4 h-4 text-emerald-400 ml-1" />
            <button
              onClick={() => setGuidanceMode('PID')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                guidanceMode === 'PID'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              PID Optimal
            </button>
            <button
              onClick={() => setGuidanceMode('RL')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                guidanceMode === 'RL'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              RL Policy
            </button>
            <button
              onClick={() => setGuidanceMode('MANUAL')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                guidanceMode === 'MANUAL'
                  ? 'bg-amber-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Manual
            </button>
          </div>

          {/* Start/Pause & Reset */}
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            disabled={rocketState.status !== 'IN_FLIGHT'}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-bold text-slate-950 shadow transition-all active:scale-95 disabled:opacity-40 ${
              isPlaying
                ? 'bg-amber-400 hover:bg-amber-300'
                : 'bg-emerald-400 hover:bg-emerald-300'
            }`}
          >
            <Play className={`w-4 h-4 fill-current ${isPlaying ? 'animate-pulse' : ''}`} />
            <span>{isPlaying ? 'PAUSE SIM' : 'LAUNCH DESCENT'}</span>
          </button>

          <button
            onClick={() => handleReset()}
            className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold border border-slate-700 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
            <span>RESET</span>
          </button>
        </div>
      </div>

      {/* Simulation Playback Control Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 shadow-lg flex flex-col md:flex-row items-center justify-between gap-3 text-xs font-mono">
        {/* Playback Transport Buttons */}
        <div className="flex items-center space-x-2 w-full md:w-auto justify-between md:justify-start">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            disabled={rocketState.status !== 'IN_FLIGHT'}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg font-bold shadow transition-all active:scale-95 disabled:opacity-40 ${
              isPlaying
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>PAUSE</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>RESUME</span>
              </>
            )}
          </button>

          <button
            onClick={handleStepFrame}
            disabled={isPlaying || rocketState.status !== 'IN_FLIGHT'}
            className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700 transition-all disabled:opacity-30"
            title="Advance 1 simulation frame (+0.05s step)"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>STEP (+0.05s)</span>
          </button>

          <button
            onClick={() => handleReset()}
            className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition-all"
            title="Restart simulation from initial conditions"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>RESTART</span>
          </button>
        </div>

        {/* Time-step Speed Multiplier Control Bar */}
        <div className="flex items-center space-x-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <Gauge className="w-4 h-4 text-cyan-400 ml-1 shrink-0" />
          <span className="text-slate-400 text-[11px] font-semibold pr-1">SPEED:</span>
          {[0.25, 0.5, 1.0, 2.0, 4.0].map((spd) => (
            <button
              key={spd}
              onClick={() => setSimSpeed(spd)}
              className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all ${
                simSpeed === spd
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>

        {/* Descent Timeline & Altitude Progress Bar */}
        <div className="flex items-center space-x-3 w-full md:w-auto bg-slate-950 p-2 rounded-lg border border-slate-800 text-[11px]">
          <div>
            TIME: <strong className="text-cyan-300">{rocketState.timeSeconds.toFixed(2)}s</strong>
          </div>
          <div>
            ALT: <strong className="text-emerald-400">{Math.round(rocketState.y)}m</strong>
          </div>
          <div className="flex-1 md:w-28 bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
            <div
              className="bg-gradient-to-r from-emerald-500 to-cyan-400 h-2 transition-all duration-75"
              style={{
                width: `${Math.min(100, Math.max(0, 100 - (rocketState.y / config.initialAltitudeMeters) * 100))}%`,
              }}
            ></div>
          </div>
          <span className="text-[10px] text-slate-400 uppercase font-bold">
            {rocketState.status}
          </span>
        </div>
      </div>

      {/* Main Grid: Live 2D Physics Canvas + Real-Time Telemetry Gauges */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Canvas Visualizer (Col-Span 2) */}
        <div className="lg:col-span-2">
          <RocketCanvasVisualizer
            rocketState={rocketState}
            config={config}
            guidanceMode={guidanceMode}
          />
        </div>

        {/* Telemetry Readout Gauges Component */}
        <TelemetryDashboard
          rocketState={rocketState}
          config={config}
          guidanceMode={guidanceMode}
          manualThrottle={manualThrottle}
          manualPitchDelta={manualPitchDelta}
          setManualThrottle={setManualThrottle}
          setManualPitchDelta={setManualPitchDelta}
        />
      </div>

      {/* Post-Landing Flight Report & Gemini Debrief */}
      {latestReport && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              {latestReport.status === 'LANDED_SAFE' ? (
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              ) : (
                <AlertOctagon className="w-6 h-6 text-rose-400 animate-bounce" />
              )}
              <h3 className="text-base font-bold text-white tracking-wide">
                Post-Landing Evaluation Report
              </h3>
            </div>
            <span
              className={`px-3 py-1 font-mono text-xs font-bold rounded-full ${
                latestReport.status === 'LANDED_SAFE'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                  : 'bg-rose-950 text-rose-300 border border-rose-700'
              }`}
            >
              {latestReport.status}
            </span>
          </div>

          <p className="text-sm text-slate-200 font-medium">{latestReport.summaryText}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block text-[10px]">TOUCHDOWN SPEED</span>
              <span className="text-emerald-400 font-bold">{latestReport.touchdownVy} m/s</span>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block text-[10px]">PAD ACCURACY OFFSET</span>
              <span className="text-cyan-300 font-bold">{latestReport.landingOffsetMeters} m</span>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block text-[10px]">REMAINING FUEL</span>
              <span className="text-amber-300 font-bold">{latestReport.finalFuelKg} kg</span>
            </div>
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-500 block text-[10px]">STRUCTURAL SCORE</span>
              <span className="text-purple-300 font-bold">{latestReport.structuralIntegrityScore}/100</span>
            </div>
          </div>

          {/* Gemini AI Flight Analyst Button & Response */}
          <div className="pt-2 border-t border-slate-800">
            {!aiDebrief ? (
              <button
                onClick={handleFetchAiDebrief}
                disabled={isLoadingDebrief}
                className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold rounded-lg shadow transition-all active:scale-95 disabled:opacity-50"
              >
                <Bot className="w-4 h-4" />
                <span>{isLoadingDebrief ? 'Analysing Telemetry...' : 'Ask Gemini Telemetry Officer'}</span>
              </button>
            ) : (
              <div className="bg-indigo-950/40 border border-indigo-800/60 p-3.5 rounded-lg text-xs font-sans text-indigo-200 space-y-1">
                <span className="font-bold text-indigo-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Gemini AI Telemetry Officer Evaluation:
                </span>
                <p className="leading-relaxed text-slate-200">{aiDebrief}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Grid: Environment Controls + RL Training Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Environment Perturbation Tweaks */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg space-y-3">
          <div className="flex items-center space-x-2 border-b border-slate-800 pb-2">
            <Sliders className="w-5 h-5 text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
              Environment & Initial Parameters
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            {/* Wind Gust */}
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span className="flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-slate-400" />
                  Wind Speed Gust:
                </span>
                <span className="font-mono text-cyan-300">{config.windSpeedMps.toFixed(1)} m/s</span>
              </div>
              <input
                type="range"
                min="0"
                max="35"
                step="0.5"
                value={config.windSpeedMps}
                onChange={(e) => {
                  const newCfg = { ...config, windSpeedMps: parseFloat(e.target.value) };
                  setConfig(newCfg);
                  handleReset(newCfg);
                }}
                className="w-full h-1.5 bg-slate-800 rounded accent-cyan-500 cursor-pointer"
              />
            </div>

            {/* Initial Altitude */}
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Initial Drop Altitude:</span>
                <span className="font-mono text-emerald-400">{config.initialAltitudeMeters} m</span>
              </div>
              <input
                type="range"
                min="1000"
                max="4000"
                step="250"
                value={config.initialAltitudeMeters}
                onChange={(e) => {
                  const newCfg = { ...config, initialAltitudeMeters: parseInt(e.target.value) };
                  setConfig(newCfg);
                  handleReset(newCfg);
                }}
                className="w-full h-1.5 bg-slate-800 rounded accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Initial Vertical Velocity */}
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Initial Vertical Speed (Vy):</span>
                <span className="font-mono text-amber-400">{config.initialVerticalVelMps} m/s</span>
              </div>
              <input
                type="range"
                min="-200"
                max="-20"
                step="10"
                value={config.initialVerticalVelMps}
                onChange={(e) => {
                  const newCfg = { ...config, initialVerticalVelMps: parseInt(e.target.value) };
                  setConfig(newCfg);
                  handleReset(newCfg);
                }}
                className="w-full h-1.5 bg-slate-800 rounded accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Initial Horizontal Velocity */}
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Initial Horizontal Speed (Vx):</span>
                <span className="font-mono text-purple-400">{config.initialHorizontalVelMps} m/s</span>
              </div>
              <input
                type="range"
                min="-50"
                max="50"
                step="5"
                value={config.initialHorizontalVelMps}
                onChange={(e) => {
                  const newCfg = { ...config, initialHorizontalVelMps: parseInt(e.target.value) };
                  setConfig(newCfg);
                  handleReset(newCfg);
                }}
                className="w-full h-1.5 bg-slate-800 rounded accent-purple-500 cursor-pointer"
              />
            </div>

            {/* Gravity Selection */}
            <div className="flex items-center justify-between text-slate-300 pt-1">
              <span>Gravity Field:</span>
              <div className="flex items-center space-x-2 font-mono">
                <button
                  onClick={() => {
                    const newCfg = { ...config, gravityMps2: 9.81 };
                    setConfig(newCfg);
                    handleReset(newCfg);
                  }}
                  className={`px-2 py-1 rounded text-[11px] border ${
                    config.gravityMps2 === 9.81
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Earth (9.81m/s²)
                </button>
                <button
                  onClick={() => {
                    const newCfg = { ...config, gravityMps2: 3.72 };
                    setConfig(newCfg);
                    handleReset(newCfg);
                  }}
                  className={`px-2 py-1 rounded text-[11px] border ${
                    config.gravityMps2 === 3.72
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Mars (3.72m/s²)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RL Training Progress Chart */}
        <RLTrainingChart />
      </div>

    </div>
  );
};
