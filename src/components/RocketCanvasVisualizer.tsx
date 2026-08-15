/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { RocketState, RocketPhysicsConfig, GuidanceMode } from '../types';

interface RocketCanvasVisualizerProps {
  rocketState: RocketState;
  config: RocketPhysicsConfig;
  guidanceMode: GuidanceMode;
}

export const RocketCanvasVisualizer: React.FC<RocketCanvasVisualizerProps> = ({
  rocketState,
  config,
  guidanceMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiFiredRef = useRef<boolean>(false);
  const pathHistoryRef = useRef<Array<{ x: number; y: number }>>([]);

  // Reset or record path history
  useEffect(() => {
    if (rocketState.timeSeconds === 0) {
      pathHistoryRef.current = [{ x: rocketState.x, y: rocketState.y }];
    } else if (rocketState.status === 'IN_FLIGHT') {
      const history = pathHistoryRef.current;
      const last = history[history.length - 1];
      if (!last || Math.hypot(last.x - rocketState.x, last.y - rocketState.y) > 2) {
        history.push({ x: rocketState.x, y: rocketState.y });
        if (history.length > 500) history.shift();
      }
    }
  }, [rocketState.x, rocketState.y, rocketState.timeSeconds, rocketState.status]);

  // Trigger celebration confetti on safe touchdown
  useEffect(() => {
    if (rocketState.status === 'LANDED_SAFE' && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.7 },
        colors: ['#10b981', '#38bdf8', '#fbbf24'],
      });
    } else if (rocketState.status === 'IN_FLIGHT') {
      confettiFiredRef.current = false;
    }
  }, [rocketState.status]);

  // Main Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Clear background - Atmospheric dusk/sky gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#020617'); // Space dark top
    gradient.addColorStop(0.7, '#0f172a');
    gradient.addColorStop(1, '#1e1b4b'); // Twilight ground
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Stars in upper atmosphere
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 40; i++) {
      const sx = (i * 97) % width;
      const sy = (i * 53) % (height * 0.6);
      ctx.fillRect(sx, sy, i % 2 === 0 ? 1.5 : 2, i % 2 === 0 ? 1.5 : 2);
    }
    ctx.globalAlpha = 1.0;

    // Coordinate Mapping:
    // Ground level is at y_canvas = height - 50
    // Pad center is at x_canvas = width / 2
    const groundY = height - 50;
    const padCenterX = width / 2;

    // Scale factors: 1 pixel = scale meters
    const altScale = Math.max(0.08, (groundY - 60) / Math.max(800, config.initialAltitudeMeters * 0.95));
    const horizontalScale = 0.6; // 1 meter = 0.6 px

    // Rocket position in canvas coords
    const rocketCanvasX = padCenterX + (rocketState.x - config.targetLandingPadX) * horizontalScale;
    const rocketCanvasY = groundY - rocketState.y * altScale;

    // Draw Landing Pad Ground Platform
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, groundY, width, height - groundY);

    // Draw Landing Pad (Autonomous Drone Ship / LP-1)
    const padWidth = 140;
    const padX = padCenterX - padWidth / 2;
    ctx.fillStyle = '#334155';
    ctx.fillRect(padX, groundY - 8, padWidth, 8);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, groundY - 8, padWidth, 8);

    // Landing Pad Target Markings ("X" & Rings)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(padCenterX, groundY - 8, 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LANDING PAD 01', padCenterX, groundY + 14);

    // Draw Wind Vector Indicator Arrow
    if (config.windSpeedMps > 0) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(30, 30);
      ctx.lineTo(30 + config.windSpeedMps * 4, 30);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(30 + config.windSpeedMps * 4, 30, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '10px font-mono';
      ctx.fillText(`Wind: ${config.windSpeedMps.toFixed(1)} m/s`, 30, 45);
    }

    // Draw Altitude Scale Grid Lines
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.font = '9px monospace';
    ctx.fillStyle = '#475569';
    [250, 500, 1000, 1500, 2000, 2500].forEach((altVal) => {
      const altY = groundY - altVal * altScale;
      if (altY > 40 && altY < groundY) {
        ctx.beginPath();
        ctx.setLineDash([3, 3]);
        ctx.moveTo(0, altY);
        ctx.lineTo(width, altY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(`${altVal}m`, 8, altY - 3);
      }
    });

    // Real-Time Historical Descent Path Trail Line
    if (pathHistoryRef.current.length > 1) {
      ctx.strokeStyle = '#06b6d4'; // Cyan glowing descent path
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      pathHistoryRef.current.forEach((pt, idx) => {
        const px = padCenterX + (pt.x - config.targetLandingPadX) * horizontalScale;
        const py = groundY - pt.y * altScale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Forecast Trajectory Curve Line to Target Pad
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(rocketCanvasX, rocketCanvasY);
    ctx.lineTo(padCenterX, groundY - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Rocket Booster Body
    ctx.save();
    ctx.translate(rocketCanvasX, rocketCanvasY);
    ctx.rotate((rocketState.pitchDeg * Math.PI) / 180);

    const rocketHeight = 44;
    const rocketWidth = 10;

    // Explosion Effect on Crash
    if (rocketState.status === 'CRASHED') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('CRASH IMPACT', -40, -40);
      ctx.restore();
      return;
    }

    // Main Engine Exhaust Plume (Fire Gradient)
    if (rocketState.throttlePercent > 0 && rocketState.fuelMassKg > 0) {
      const plumeLen = (rocketState.throttlePercent / 100) * 48 + Math.random() * 8;
      const plumeWidth = 12;

      ctx.save();
      ctx.rotate((rocketState.gimbalDeg * Math.PI) / 180);

      const plumeGrad = ctx.createLinearGradient(0, rocketHeight / 2, 0, rocketHeight / 2 + plumeLen);
      plumeGrad.addColorStop(0, '#ffffff');
      plumeGrad.addColorStop(0.2, '#38bdf8');
      plumeGrad.addColorStop(0.5, '#f59e0b');
      plumeGrad.addColorStop(1, 'transparent');

      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.moveTo(-plumeWidth / 2, rocketHeight / 2);
      ctx.lineTo(0, rocketHeight / 2 + plumeLen);
      ctx.lineTo(plumeWidth / 2, rocketHeight / 2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    // RCS Thruster Puffs (Cold gas jets)
    if (rocketState.rcsLeftFiring) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-rocketWidth / 2 - 8, -rocketHeight / 3, 8, 3);
    }
    if (rocketState.rcsRightFiring) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rocketWidth / 2, -rocketHeight / 3, 8, 3);
    }

    // Rocket Cylinder Fuselage Body
    ctx.fillStyle = '#f8fafc'; // Metallic white fuselage
    ctx.fillRect(-rocketWidth / 2, -rocketHeight / 2, rocketWidth, rocketHeight);

    // Interstage & Markings
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-rocketWidth / 2, -rocketHeight / 2, rocketWidth, 8); // Black interstage
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-rocketWidth / 2, 0, rocketWidth, 3); // Blue stripe

    // Grid Fins (Top steerable fins)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-rocketWidth / 2 - 5, -rocketHeight / 2 + 10, 5, 3);
    ctx.fillRect(rocketWidth / 2, -rocketHeight / 2 + 10, 5, 3);

    // Landing Legs Deployment (Bottom angle lines)
    if (rocketState.legsDeployed || rocketState.status === 'LANDED_SAFE') {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;

      // Left leg
      ctx.beginPath();
      ctx.moveTo(-rocketWidth / 2, rocketHeight / 2 - 4);
      ctx.lineTo(-rocketWidth / 2 - 12, rocketHeight / 2 + 8);
      ctx.stroke();

      // Right leg
      ctx.beginPath();
      ctx.moveTo(rocketWidth / 2, rocketHeight / 2 - 4);
      ctx.lineTo(rocketWidth / 2 + 12, rocketHeight / 2 + 8);
      ctx.stroke();
    }

    ctx.restore();

    // Altitude & Speed Label Floating Tag
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = opacityBorder(rocketState.status);
    ctx.lineWidth = 1;
    ctx.fillRect(rocketCanvasX + 18, rocketCanvasY - 25, 95, 30);
    ctx.strokeRect(rocketCanvasX + 18, rocketCanvasY - 25, 95, 30);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`ALT: ${Math.round(rocketState.y)}m`, rocketCanvasX + 24, rocketCanvasY - 12);
    ctx.fillStyle = '#10b981';
    ctx.fillText(`Vy: ${rocketState.vy.toFixed(1)}m/s`, rocketCanvasX + 24, rocketCanvasY - 1);

  }, [rocketState, config]);

  const opacityBorder = (status: RocketState['status']) => {
    if (status === 'LANDED_SAFE') return '#10b981';
    if (status === 'CRASHED') return '#ef4444';
    return '#38bdf8';
  };

  return (
    <div className="relative w-full overflow-hidden bg-slate-950 rounded-xl border border-slate-800 shadow-2xl flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={720}
        height={480}
        className="w-full h-auto max-h-[480px] block"
      />

      {/* Overlay Status Badge */}
      <div className="absolute top-3 left-3 flex items-center space-x-2">
        <span className="px-2.5 py-1 text-xs font-mono font-bold bg-slate-900/90 text-cyan-300 border border-slate-700 rounded-md backdrop-blur-sm">
          GUIDANCE: {guidanceMode}
        </span>
        <span
          className={`px-2.5 py-1 text-xs font-mono font-bold rounded-md border backdrop-blur-sm ${
            rocketState.status === 'LANDED_SAFE'
              ? 'bg-emerald-950/90 text-emerald-400 border-emerald-700'
              : rocketState.status === 'CRASHED'
              ? 'bg-rose-950/90 text-rose-400 border-rose-700 animate-bounce'
              : 'bg-indigo-950/90 text-indigo-300 border-indigo-700'
          }`}
        >
          {rocketState.status}
        </span>
      </div>
    </div>
  );
};
