/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  GroundStationLocation,
  SatelliteInfo,
  AzElPosition,
  PassPrediction,
  ScheduleConflict,
} from '../types';
import {
  GROUND_STATIONS,
  INITIAL_SATELLITES,
  calculateAzElPosition,
  generateUpcomingPasses,
  optimizePassSchedule,
  fetchLiveTleForSatellite,
} from '../lib/satelliteEngine';
import { PolarRadarPlot } from './PolarRadarPlot';
import { SignalDenoisingPlot } from './SignalDenoisingPlot';
import { GlobeTracker } from './GlobeTracker';
import {
  Radio,
  Globe,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  Cpu,
  Layers,
  Database,
  Search,
  Download,
} from 'lucide-react';

export const GroundStationModule: React.FC = () => {
  const [selectedStation, setSelectedStation] = useState<GroundStationLocation>(GROUND_STATIONS[0]);
  const [satellites, setSatellites] = useState<SatelliteInfo[]>(INITIAL_SATELLITES);
  const [selectedSatId, setSelectedSatId] = useState<string>(INITIAL_SATELLITES[0].id);

  const [currentAzEl, setCurrentAzEl] = useState<AzElPosition | null>(null);
  const [passes, setPasses] = useState<PassPrediction[]>([]);
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [isFetchingTle, setIsFetchingTle] = useState<boolean>(false);
  const [trackingViewMode, setTrackingViewMode] = useState<'3D_GLOBE' | 'POLAR_RADAR'>('3D_GLOBE');

  const handleUpdateStationLocation = (lat: number, lng: number, name: string) => {
    setSelectedStation((prev) => ({
      ...prev,
      lat,
      lng,
      name,
    }));
  };
  const [tleSource, setTleSource] = useState<string>('Celestrak Live API (Connected)');
  const [customNoradInput, setCustomNoradInput] = useState<string>('');
  const [tleStatusMessage, setTleStatusMessage] = useState<string>('');

  const selectedSat = useMemo(
    () => satellites.find((s) => s.id === selectedSatId) || satellites[0],
    [satellites, selectedSatId]
  );

  // Fetch live CelesTrak TLE for currently selected satellite
  const handleFetchLiveTle = async (noradId: number) => {
    setIsFetchingTle(true);
    setTleStatusMessage(`Requesting live TLE for NORAD #${noradId} from CelesTrak API...`);
    const liveTle = await fetchLiveTleForSatellite(noradId);
    if (liveTle) {
      setSatellites((prev) =>
        prev.map((s) =>
          s.noradId === noradId
            ? { ...s, tleLine1: liveTle.tle1, tleLine2: liveTle.tle2 }
            : s
        )
      );
      setTleSource(`CelesTrak Live API (Synced ${new Date().toLocaleTimeString()})`);
      setTleStatusMessage(`Successfully synced live TLE dataset for NORAD #${noradId}!`);
    } else {
      setTleStatusMessage(`Could not reach CelesTrak API; using cached NORAD #${noradId} TLE dataset.`);
    }
    setIsFetchingTle(false);
  };

  // Add custom satellite by NORAD ID
  const handleAddCustomNorad = async () => {
    const idNum = parseInt(customNoradInput.trim(), 10);
    if (isNaN(idNum) || idNum <= 0) return;

    setIsFetchingTle(true);
    setTleStatusMessage(`Fetching orbital parameters for NORAD catalog #${idNum}...`);
    const liveTle = await fetchLiveTleForSatellite(idNum);

    if (liveTle) {
      const satName = liveTle.satName || `NORAD-${idNum}`;
      const newSat: SatelliteInfo = {
        id: `sat-custom-${idNum}`,
        noradId: idNum,
        name: satName,
        category: 'GLOBAL_SCIENCE',
        origin: 'User Added (CelesTrak)',
        priorityWeight: 8.5,
        tleLine1: liveTle.tle1,
        tleLine2: liveTle.tle2,
        description: `Live tracked satellite NORAD catalog #${idNum} fetched directly from CelesTrak GP API.`,
        primaryMission: 'Orbit Telemetry & Radar Tracking',
      };

      setSatellites((prev) => [newSat, ...prev]);
      setSelectedSatId(newSat.id);
      setCustomNoradInput('');
      setTleStatusMessage(`Loaded and selected ${satName} (NORAD #${idNum}) from live CelesTrak feed!`);
    } else {
      setTleStatusMessage(`NORAD catalog #${idNum} not found on CelesTrak API or connection timed out.`);
    }
    setIsFetchingTle(false);
  };

  // Real-time position tracking ticker (1s update)
  useEffect(() => {
    const updatePosition = () => {
      const pos = calculateAzElPosition(selectedSat, selectedStation, new Date());
      setCurrentAzEl(pos);
    };

    updatePosition();
    const interval = setInterval(updatePosition, 1000);
    return () => clearInterval(interval);
  }, [selectedSat, selectedStation]);

  // Compute pass schedule and AI schedule conflicts
  useEffect(() => {
    const rawPasses = generateUpcomingPasses(satellites, selectedStation);
    const { optimizedPasses, conflicts: conflictList } = optimizePassSchedule(rawPasses);
    setPasses(optimizedPasses);
    setConflicts(conflictList);
  }, [satellites, selectedStation]);

  // Manual trigger to re-optimize schedule
  const handleRunOptimizer = () => {
    setIsOptimizing(true);
    setTimeout(() => {
      const rawPasses = generateUpcomingPasses(satellites, selectedStation);
      const { optimizedPasses, conflicts: conflictList } = optimizePassSchedule(rawPasses);
      setPasses(optimizedPasses);
      setConflicts(conflictList);
      setIsOptimizing(false);
    }, 600);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Station Switcher */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Radio className="w-6 h-6 text-cyan-400" />
            <h2 className="text-xl font-bold text-white tracking-tight">
              Ground Station AI Controller
            </h2>
            <span className="px-2.5 py-0.5 text-xs font-mono font-semibold bg-cyan-950 text-cyan-300 border border-cyan-800 rounded-full">
              MODULE 1
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Autonomous SDR tracking antenna, TLE orbital propagation, greedy pass scheduling optimizer & signal cleanup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Ground Station Selector */}
          <div className="flex items-center space-x-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
            <Globe className="w-4 h-4 text-cyan-400" />
            <span className="text-slate-400 font-medium hidden sm:inline">Station:</span>
            <select
              value={selectedStation.id}
              onChange={(e) => {
                const st = GROUND_STATIONS.find((s) => s.id === e.target.value);
                if (st) setSelectedStation(st);
              }}
              className="bg-slate-900 text-slate-100 border border-slate-700 rounded-md px-2 py-1 font-semibold focus:outline-none focus:border-cyan-500"
            >
              {GROUND_STATIONS.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.country})
                </option>
              ))}
            </select>
          </div>

          {/* Satellite Selection */}
          <div className="flex items-center space-x-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
            <Radio className="w-4 h-4 text-indigo-400" />
            <span className="text-slate-400 font-medium hidden sm:inline">Sat:</span>
            <select
              value={selectedSatId}
              onChange={(e) => setSelectedSatId(e.target.value)}
              className="bg-slate-900 text-slate-100 border border-slate-700 rounded-md px-2 py-1 font-semibold focus:outline-none focus:border-indigo-500"
            >
              {satellites.map((sat) => (
                <option key={sat.id} value={sat.id}>
                  {sat.name} ({sat.origin})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* View Mode Selector Tabs */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-2.5 px-4 text-xs font-mono">
        <div className="flex items-center space-x-2">
          <span className="text-slate-400 font-semibold hidden sm:inline">PRIMARY TRACKING VIEW:</span>
          <button
            onClick={() => setTrackingViewMode('3D_GLOBE')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
              trackingViewMode === '3D_GLOBE'
                ? 'bg-cyan-600 text-white shadow'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            3D Orbit Globe Tracker
          </button>
          <button
            onClick={() => setTrackingViewMode('POLAR_RADAR')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
              trackingViewMode === 'POLAR_RADAR'
                ? 'bg-indigo-600 text-white shadow'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            2D Polar Radar Plot
          </button>
        </div>

        <span className="text-[11px] text-slate-400 hidden sm:inline">
          Station: <strong className="text-amber-400">{selectedStation.name}</strong> ({selectedStation.lat.toFixed(2)}°N, {selectedStation.lng.toFixed(2)}°E)
        </span>
      </div>

      {/* Main Visualizer Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {trackingViewMode === '3D_GLOBE' ? (
          <GlobeTracker
            satellites={satellites}
            selectedSatId={selectedSatId}
            onSelectSatId={setSelectedSatId}
            groundStation={selectedStation}
            currentPosition={currentAzEl}
            onUpdateStationLocation={handleUpdateStationLocation}
          />
        ) : (
          <PolarRadarPlot
            currentPosition={currentAzEl}
            station={selectedStation}
            selectedSatName={selectedSat.name}
          />
        )}

        {/* Signal Cleanup Visualizer */}
        <SignalDenoisingPlot />
      </div>

      {/* Satellite Info Card & Live CelesTrak TLE Sync */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-slate-800 pb-3 gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Database className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
                {selectedSat.name} — Live TLE & Orbital Metadata
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{selectedSat.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono text-slate-400 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
              NORAD ID: #{selectedSat.noradId} | Priority: {selectedSat.priorityWeight}/10
            </span>

            <button
              onClick={() => handleFetchLiveTle(selectedSat.noradId)}
              disabled={isFetchingTle}
              className="flex items-center space-x-1.5 px-3 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold shadow transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingTle ? 'animate-spin' : ''}`} />
              <span>{isFetchingTle ? 'Syncing API...' : 'Fetch Live CelesTrak TLE'}</span>
            </button>
          </div>
        </div>

        {/* Live CelesTrak Custom NORAD Search Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-xs">
          <div className="flex items-center space-x-2 text-slate-400 w-full sm:w-auto">
            <Search className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="font-semibold whitespace-nowrap">Track Custom NORAD ID:</span>
          </div>

          <input
            type="number"
            placeholder="e.g. 25544 (ISS), 20580 (Hubble), 40697..."
            value={customNoradInput}
            onChange={(e) => setCustomNoradInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddCustomNorad()}
            className="flex-1 bg-slate-900 text-slate-100 border border-slate-700 rounded-md px-2.5 py-1 text-xs focus:outline-none focus:border-cyan-500 w-full"
          />

          <button
            onClick={handleAddCustomNorad}
            disabled={isFetchingTle || !customNoradInput.trim()}
            className="w-full sm:w-auto flex items-center justify-center space-x-1 px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md text-xs font-semibold transition-all disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Load Orbit</span>
          </button>
        </div>

        {/* Status Notification Message */}
        {tleStatusMessage && (
          <div className="bg-slate-950/80 border border-cyan-500/30 text-cyan-300 text-xs px-3 py-1.5 rounded font-mono flex items-center justify-between">
            <span>{tleStatusMessage}</span>
            <span className="text-[10px] text-slate-500 uppercase">{tleSource}</span>
          </div>
        )}

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 font-mono text-xs overflow-x-auto text-cyan-300">
          <p className="text-slate-500 text-[10px] uppercase mb-1 flex items-center justify-between">
            <span>Two-Line Element Set (SGP4 Input Engine)</span>
            <span className="text-slate-400">{tleSource}</span>
          </p>
          <div className="space-y-0.5">
            <div>{selectedSat.tleLine1}</div>
            <div>{selectedSat.tleLine2}</div>
          </div>
        </div>
      </div>

      {/* AI Pass Scheduling & Conflict Optimizer Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-3 gap-2">
          <div>
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-bold text-white tracking-wide">
                AI Pass Scheduler & Conflict Resolution Engine
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Greedy heuristic constraint optimization resolving overlapping ground station tracking windows.
            </p>
          </div>

          <button
            onClick={handleRunOptimizer}
            disabled={isOptimizing}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isOptimizing ? 'animate-spin' : ''}`} />
            <span>{isOptimizing ? 'Optimizing...' : 'Run AI Optimizer'}</span>
          </button>
        </div>

        {/* Conflict Resolution Logs */}
        {conflicts.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Active Conflict Resolution Logs ({conflicts.length} Overlaps Resolved)
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {conflicts.map((conf) => (
                <div
                  key={conf.id}
                  className="bg-slate-950 border border-amber-900/50 p-3 rounded-lg text-xs font-mono space-y-1.5"
                >
                  <div className="flex items-center justify-between text-amber-300">
                    <span className="font-bold">Overlapping Window @ {conf.timeWindow}</span>
                    <span className="px-1.5 py-0.5 bg-amber-950 border border-amber-800 text-[10px] rounded">
                      +{conf.efficiencyGain}% Data Yield
                    </span>
                  </div>
                  <p className="text-slate-300 font-sans">{conf.winningReason}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs text-slate-400 font-mono flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>All upcoming pass windows non-conflicting. AI schedule optimized for maximum ground station throughput.</span>
          </div>
        )}

        {/* Pass Predictions Schedule Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] border-b border-slate-800">
              <tr>
                <th className="p-2.5">Satellite</th>
                <th className="p-2.5">AOS Time (UTC)</th>
                <th className="p-2.5">Peak Elevation</th>
                <th className="p-2.5">Duration</th>
                <th className="p-2.5">Est. Data Yield</th>
                <th className="p-2.5">Priority Score</th>
                <th className="p-2.5">AI Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {passes.slice(0, 8).map((pass) => (
                <tr key={pass.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="p-2.5 font-bold text-slate-100 flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                    <span>{pass.satelliteName}</span>
                  </td>
                  <td className="p-2.5 text-slate-300">
                    {pass.aosTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>
                  <td className="p-2.5 text-emerald-400 font-semibold">{pass.maxElevationDeg}°</td>
                  <td className="p-2.5 text-slate-300">{Math.round(pass.durationSeconds / 60)} min</td>
                  <td className="p-2.5 text-cyan-300">{pass.expectedDataYieldMb} MB</td>
                  <td className="p-2.5 text-amber-300 font-semibold">{pass.priorityScore}</td>
                  <td className="p-2.5">
                    {pass.status === 'SCHEDULED' && (
                      <span className="px-2 py-0.5 text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 rounded">
                        SCHEDULED
                      </span>
                    )}
                    {pass.status === 'CONFLICT' && (
                      <span className="px-2 py-0.5 text-[10px] bg-rose-950 text-rose-300 border border-rose-800 rounded" title={pass.resolutionReason}>
                        PREEMPTED
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
