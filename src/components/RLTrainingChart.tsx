/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { RL_TRAINING_PROGRESS_DATA } from '../lib/rocketEngine';
import { Brain, TrendingUp, ShieldCheck } from 'lucide-react';

export const RLTrainingChart: React.FC = () => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg space-y-3">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center space-x-2">
          <Brain className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
            RL Landing Policy Training History
          </h3>
        </div>
        <span className="text-xs font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" />
          1,000 Episodes Trained
        </span>
      </div>

      <p className="text-xs text-slate-400">
        Deep Reinforcement Learning (PPO Agent) convergence history: Success rate climbed from 0% to 97.5% while crash rate plummeted.
      </p>

      <div className="w-full h-52 bg-slate-950 p-2 rounded-lg border border-slate-800">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={RL_TRAINING_PROGRESS_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="episode" stroke="#64748b" tick={{ fontSize: 10 }} label={{ value: 'Episodes', position: 'insideBottom', offset: -2, fill: '#64748b', fontSize: 10 }} />
            <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 10 }} unit="%" />
            <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }} />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
            <Line
              type="monotone"
              dataKey="successRatePercent"
              name="Landing Success Rate (%)"
              stroke="#10b981"
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="crashRatePercent"
              name="Crash Rate (%)"
              stroke="#f43f5e"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
