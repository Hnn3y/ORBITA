/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Info, Globe, ShieldCheck, Cpu, Radio, Rocket, Zap, Award } from 'lucide-react';

export const AboutPanel: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Title Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-3">
        <div className="flex items-center space-x-2">
          <Award className="w-6 h-6 text-amber-400" />
          <h2 className="text-xl font-bold text-white tracking-tight">
            About ORBITA — Intelligent Africa Programme
          </h2>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          ORBITA is an autonomous aerospace control dashboard built for the Intelligent Africa Programme hackathon demo day. It addresses the high cost and complexity of space communications and reusable launch infrastructure for emerging space nations across Africa.
        </p>
      </div>

      {/* Key Architectural Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Module 1 Pitch */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-2">
          <div className="flex items-center space-x-2 text-cyan-400">
            <Radio className="w-5 h-5" />
            <h3 className="font-bold text-slate-100 text-sm">Module 1: Autonomous Ground Station</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Eliminates expensive manual dish operation by combining real-time Celestrak TLE SGP4 orbital propagation with a greedy pass scheduling optimizer and neural RF signal denoising. Allows low-cost ground stations in Lagos, Nairobi, and Cairo to automatically track Earth Observation satellites like NigeriaSat-2 and Taifa-1.
          </p>
        </div>

        {/* Module 2 Pitch */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-2">
          <div className="flex items-center space-x-2 text-emerald-400">
            <Rocket className="w-5 h-5" />
            <h3 className="font-bold text-slate-100 text-sm">Module 2: Rocket Landing Guidance</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Simulates returning reusable rocket booster guidance using a 2D physics engine. Features suicide burn PID control and Deep Reinforcement Learning (PPO) policy trained over 1,000 episodes to achieve safe touchdown speeds (&lt;5 m/s) despite high wind gusts.
          </p>
        </div>

      </div>

      {/* Technical Highlights */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-3 font-mono text-xs text-slate-300">
        <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-sans flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          Technical Stack & Libraries
        </h3>
        <ul className="space-y-1.5 list-disc list-inside text-slate-400">
          <li><strong className="text-slate-200">Orbital Mechanics:</strong> SGP4 TLE propagation engine via <code className="text-cyan-300">satellite.js</code>.</li>
          <li><strong className="text-slate-200">Physics Engine:</strong> Time-stepped 2D integration ($dt = 0.05$s) accounting for gravity, atmospheric drag, gimbal vectoring, and mass depletion.</li>
          <li><strong className="text-slate-200">Frontend:</strong> React 19, TypeScript, Tailwind CSS, Recharts for telemetry graphs, HTML5 Canvas for rocket physics rendering.</li>
          <li><strong className="text-slate-200">AI Intelligence:</strong> Neural Denoising Autoencoder simulation for RF signals & Deep RL Landing policy progress visualizer.</li>
        </ul>
      </div>

    </div>
  );
};
