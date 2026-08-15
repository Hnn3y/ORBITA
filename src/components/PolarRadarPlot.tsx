/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { AzElPosition, GroundStationLocation } from '../types';
import { Radio, Compass, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface PolarRadarPlotProps {
  currentPosition: AzElPosition | null;
  station: GroundStationLocation;
  selectedSatName: string;
}

export const PolarRadarPlot: React.FC<PolarRadarPlotProps> = ({
  currentPosition,
  station,
  selectedSatName,
}) => {
  const size = 320;
  const center = size / 2;
  const maxRadius = center - 35; // Reserve margin for cardinal text labels

  // Convert (Azimuth, Elevation) to 2D Canvas SVG coordinates (x, y)
  // Elevation 90° is at center, 0° is at maxRadius ring
  const satCoords = useMemo(() => {
    if (!currentPosition) return null;

    const azRad = ((currentPosition.azimuthDeg - 90) * Math.PI) / 180; // offset -90° so 0° North is UP
    const elFactor = (90 - Math.max(0, currentPosition.elevationDeg)) / 90;
    const r = elFactor * maxRadius;

    const x = center + r * Math.cos(azRad);
    const y = center + r * Math.sin(azRad);

    return { x, y, r };
  }, [currentPosition, center, maxRadius]);

  // Orbit path arc simulation
  const orbitTrail = useMemo(() => {
    if (!currentPosition) return [];
    const points: { x: number; y: number }[] = [];
    const baseAz = currentPosition.azimuthDeg;
    const baseEl = currentPosition.elevationDeg;

    for (let delta = -25; delta <= 25; delta += 5) {
      const az = (baseAz + delta + 360) % 360;
      const el = Math.max(0, baseEl - Math.abs(delta) * 0.6);
      const azRad = ((az - 90) * Math.PI) / 180;
      const elFactor = (90 - el) / 90;
      const r = elFactor * maxRadius;
      points.push({
        x: center + r * Math.cos(azRad),
        y: center + r * Math.sin(azRad),
      });
    }
    return points;
  }, [currentPosition, center, maxRadius]);

  const pathD = useMemo(() => {
    if (orbitTrail.length < 2) return '';
    return orbitTrail.reduce(
      (acc, pt, idx) => (idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
      ''
    );
  }, [orbitTrail]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col items-center relative shadow-lg">
      
      {/* Title & Status Badge */}
      <div className="w-full flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center space-x-2">
          <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
          <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
            Antenna Pointing Radar
          </h3>
        </div>
        {currentPosition?.isVisible ? (
          <span className="flex items-center space-x-1 px-2.5 py-1 text-xs font-mono font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-700/60 rounded-md">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>BEAM LOCKED ({currentPosition.elevationDeg.toFixed(1)}°)</span>
          </span>
        ) : (
          <span className="flex items-center space-x-1 px-2.5 py-1 text-xs font-mono font-semibold bg-slate-800 text-slate-400 border border-slate-700 rounded-md">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>HORIZON STANDBY</span>
          </span>
        )}
      </div>

      {/* SVG Radar Plot */}
      <div className="relative my-2">
        <svg width={size} height={size} className="overflow-visible">
          {/* Background Grid Circles (Elevation Rings) */}
          {[0, 30, 60, 80].map((elRing) => {
            const r = ((90 - elRing) / 90) * maxRadius;
            return (
              <g key={`ring-${elRing}`}>
                <circle
                  cx={center}
                  cy={center}
                  r={r}
                  fill="none"
                  stroke={elRing === station.antennaMinElevationDeg ? '#0ea5e9' : '#334155'}
                  strokeDasharray={elRing === station.antennaMinElevationDeg ? '4 3' : '2 2'}
                  strokeWidth={elRing === station.antennaMinElevationDeg ? '1.5' : '1'}
                />
                <text
                  x={center + 4}
                  y={center - r + 12}
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {elRing}°
                </text>
              </g>
            );
          })}

          {/* Azimuth Crosshairs */}
          <line x1={center} y1={center - maxRadius} x2={center} y2={center + maxRadius} stroke="#334155" strokeWidth="1" />
          <line x1={center - maxRadius} y1={center} x2={center + maxRadius} y2={center} stroke="#334155" strokeWidth="1" />

          {/* Cardinal Directions Text */}
          <text x={center} y={center - maxRadius - 10} fill="#38bdf8" fontSize="12" fontWeight="bold" textAnchor="middle">N (0°)</text>
          <text x={center + maxRadius + 16} y={center + 4} fill="#94a3b8" fontSize="11" textAnchor="start">E (90°)</text>
          <text x={center} y={center + maxRadius + 18} fill="#94a3b8" fontSize="11" textAnchor="middle">S (180°)</text>
          <text x={center - maxRadius - 18} y={center + 4} fill="#94a3b8" fontSize="11" textAnchor="end">W (270°)</text>

          {/* Orbit Trajectory Line */}
          {pathD && <path d={pathD} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" />}

          {/* Radar Sweep Line Animation */}
          <line
            x1={center}
            y1={center}
            x2={satCoords ? satCoords.x : center}
            y2={satCoords ? satCoords.y : center - maxRadius * 0.6}
            stroke="#22d3ee"
            strokeWidth="2.5"
            opacity={currentPosition?.isVisible ? '0.9' : '0.4'}
          />

          {/* Dish Antenna Beam Lobe Cone */}
          {satCoords && currentPosition?.isVisible && (
            <polygon
              points={`${center},${center} ${satCoords.x - 12},${satCoords.y + 10} ${satCoords.x + 12},${satCoords.y - 10}`}
              fill="url(#beamGlow)"
              opacity="0.35"
            />
          )}

          <defs>
            <radialGradient id="beamGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Satellite Location Marker Dot */}
          {satCoords && (
            <g>
              <circle
                cx={satCoords.x}
                cy={satCoords.y}
                r="7"
                fill={currentPosition?.isVisible ? '#10b981' : '#38bdf8'}
                className="animate-ping opacity-75"
              />
              <circle
                cx={satCoords.x}
                cy={satCoords.y}
                r="5"
                fill={currentPosition?.isVisible ? '#10b981' : '#38bdf8'}
                stroke="#0284c7"
                strokeWidth="2"
              />
              <text
                x={satCoords.x + 10}
                y={satCoords.y - 8}
                fill="#f8fafc"
                fontSize="10"
                fontWeight="bold"
                fontFamily="monospace"
                className="drop-shadow-md"
              >
                {selectedSatName}
              </text>
            </g>
          )}

          {/* Station Center Antenna Marker */}
          <circle cx={center} cy={center} r="4" fill="#38bdf8" />
          <circle cx={center} cy={center} r="10" fill="none" stroke="#38bdf8" strokeWidth="1" opacity="0.5" />
        </svg>
      </div>

      {/* Real-time Telemetry & Radar Pointing Angle Readouts */}
      <div className="w-full space-y-2 mt-2 font-mono">
        <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 block text-[10px]">RADAR AZIMUTH</span>
            <span className="text-cyan-300 font-black text-sm">
              {currentPosition ? `${currentPosition.azimuthDeg.toFixed(1)}°` : '---'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">RADAR ELEVATION</span>
            <span className="text-emerald-400 font-black text-sm">
              {currentPosition ? `${currentPosition.elevationDeg.toFixed(1)}°` : '---'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">SLANT RANGE</span>
            <span className="text-purple-300 font-black text-sm">
              {currentPosition ? `${Math.round(currentPosition.rangeKm)} km` : '---'}
            </span>
          </div>
        </div>

        {/* Calculated Radar Servo Alignment & RF Link Budget */}
        <div className="grid grid-cols-2 gap-2 bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80 text-[11px] text-slate-400">
          <div>
            Servo Azimuth Cmd: <strong className="text-slate-200">{currentPosition?.azimuthServoDeg ?? 0}°</strong>
          </div>
          <div>
            Servo Elevation Cmd: <strong className="text-slate-200">{currentPosition?.elevationServoDeg ?? 0}°</strong>
          </div>
          <div>
            Slew Tracking Speed: <strong className="text-cyan-400">{currentPosition?.slewRateDegSec ?? 0}°/s</strong>
          </div>
          <div>
            RF Path Loss (FSPL): <strong className="text-indigo-300">-{currentPosition?.freeSpacePathLossDb ?? 0} dB</strong>
          </div>
        </div>
      </div>

    </div>
  );
};
