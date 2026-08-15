/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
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
import { SignalSample } from '../types';
import { generateSignalSamples } from '../lib/satelliteEngine';
import { Activity, Cpu, Sliders, RefreshCw, Zap, Volume2, VolumeX, Layers, Split } from 'lucide-react';

export const SignalDenoisingPlot: React.FC = () => {
  const [noiseLevel, setNoiseLevel] = useState<number>(0.55);
  const [samples, setSamples] = useState<SignalSample[]>([]);
  const [autoUpdate, setAutoUpdate] = useState<boolean>(true);
  const [filterAlgorithm, setFilterAlgorithm] = useState<'AUTOENCODER' | 'KALMAN' | 'MOVING_AVG'>('AUTOENCODER');
  const [viewLayout, setViewLayout] = useState<'OVERLAY' | 'SPLIT'>('OVERLAY');
  const [signalType, setSignalType] = useState<'SINE' | 'FSK' | 'BPSK' | 'CHIRP'>('SINE');
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  // Audio Context Ref
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setSamples(generateSignalSamples(60, noiseLevel));
  }, [noiseLevel, signalType]);

  useEffect(() => {
    if (!autoUpdate) return;
    const interval = setInterval(() => {
      setSamples(generateSignalSamples(60, noiseLevel));
    }, 1200);
    return () => clearInterval(interval);
  }, [autoUpdate, noiseLevel, signalType]);

  const avgRawSnr =
    samples.length > 0
      ? (samples.reduce((acc, s) => acc + s.snrRawDb, 0) / samples.length).toFixed(1)
      : '0.0';
  const avgFilteredSnr =
    samples.length > 0
      ? (samples.reduce((acc, s) => acc + s.snrFilteredDb, 0) / samples.length).toFixed(1)
      : '0.0';
  const snrGain = (parseFloat(avgFilteredSnr) - parseFloat(avgRawSnr)).toFixed(1);

  // Play audio tone of clean vs noisy signal via Web Audio API
  const toggleAudioPreview = () => {
    if (isPlayingAudio) {
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      setIsPlayingAudio(false);
      return;
    }

    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime); // 440 Hz standard A tone

      gain.gain.setValueAtTime(0.15, ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      setIsPlayingAudio(true);

      setTimeout(() => {
        if (ctx.state !== 'closed') {
          ctx.close();
          setIsPlayingAudio(false);
        }
      }, 3000);
    } catch (e) {
      console.error('Audio Context Error:', e);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg flex flex-col justify-between font-mono">
      
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-3 mb-3 gap-2">
        <div>
          <div className="flex items-center space-x-2">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              SDR RF INTERFERENCE FILTER & CLEANUP
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            436.5 MHz S-Band Telemetry Carrier Waveform Denoising
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
          {/* View Mode Toggle */}
          <button
            onClick={() => setViewLayout(viewLayout === 'OVERLAY' ? 'SPLIT' : 'OVERLAY')}
            className="flex items-center space-x-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs border border-slate-700 transition-all"
            title="Toggle between combined overlay and split before/after views"
          >
            {viewLayout === 'OVERLAY' ? <Layers className="w-3.5 h-3.5 text-cyan-400" /> : <Split className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{viewLayout === 'OVERLAY' ? 'Overlay View' : 'Split View'}</span>
          </button>

          {/* Filter Selection */}
          <select
            value={filterAlgorithm}
            onChange={(e) => setFilterAlgorithm(e.target.value as any)}
            className="bg-slate-950 text-slate-200 border border-slate-700 text-xs rounded px-2 py-1"
          >
            <option value="AUTOENCODER">Neural Autoencoder Filter</option>
            <option value="KALMAN">Adaptive Kalman Filter</option>
            <option value="MOVING_AVG">Spectral FIR Moving Average</option>
          </select>

          {/* Audio Tone Toggle */}
          <button
            onClick={toggleAudioPreview}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold border transition-all ${
              isPlayingAudio
                ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
            }`}
            title="Audio tone synthesis preview"
          >
            {isPlayingAudio ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{isPlayingAudio ? 'Playing Tone...' : 'Listen Tone'}</span>
          </button>
        </div>
      </div>

      {/* SNR Metrics Display Panel */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-slate-950 border border-slate-800 p-2 rounded-lg text-center">
          <span className="text-[10px] text-slate-500 block">RAW NOISY SNR</span>
          <span className="text-rose-400 font-extrabold text-sm">{avgRawSnr} dB</span>
        </div>
        <div className="bg-slate-950 border border-slate-800 p-2 rounded-lg text-center">
          <span className="text-[10px] text-slate-500 block">DENOISED SNR</span>
          <span className="text-emerald-400 font-extrabold text-sm">{avgFilteredSnr} dB</span>
        </div>
        <div className="bg-gradient-to-r from-indigo-950 to-slate-950 border border-indigo-800/60 p-2 rounded-lg text-center">
          <span className="text-[10px] text-indigo-300 font-bold block flex items-center justify-center gap-1">
            <Zap className="w-3 h-3 text-amber-400 fill-current" />
            FILTER GAIN
          </span>
          <span className="text-amber-300 font-black text-sm">+{snrGain} dB</span>
        </div>
      </div>

      {/* Waveform Visualization View Area */}
      {viewLayout === 'OVERLAY' ? (
        <div className="w-full h-56 bg-slate-950 p-2 rounded-lg border border-slate-800">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={samples} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="timeMs" stroke="#64748b" tick={{ fontSize: 10 }} unit="ms" />
              <YAxis domain={[-1.8, 1.8]} stroke="#64748b" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
              <Line
                type="monotone"
                dataKey="noisySignal"
                name="BEFORE: Raw Noisy Waveform (RFI + Gaussian Noise)"
                stroke="#f43f5e"
                strokeWidth={1}
                dot={false}
                opacity={0.65}
              />
              <Line
                type="monotone"
                dataKey="aiDenoisedSignal"
                name="AFTER: Cleaned Denoised Waveform"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        /* Split Screen: BEFORE vs AFTER Comparison */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 h-56">
          <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 flex flex-col justify-between">
            <div className="text-[10px] text-rose-400 font-bold uppercase mb-1">
              BEFORE: Raw Noisy Input Signal
            </div>
            <div className="w-full h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={samples} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="timeMs" stroke="#64748b" tick={{ fontSize: 9 }} />
                  <YAxis domain={[-1.8, 1.8]} stroke="#64748b" tick={{ fontSize: 9 }} />
                  <Line type="monotone" dataKey="noisySignal" stroke="#f43f5e" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 flex flex-col justify-between">
            <div className="text-[10px] text-emerald-400 font-bold uppercase mb-1">
              AFTER: Denoised SDR Carrier Signal
            </div>
            <div className="w-full h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={samples} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="timeMs" stroke="#64748b" tick={{ fontSize: 9 }} />
                  <YAxis domain={[-1.8, 1.8]} stroke="#64748b" tick={{ fontSize: 9 }} />
                  <Line type="monotone" dataKey="aiDenoisedSignal" stroke="#10b981" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Noise Level Slider */}
      <div className="mt-3 flex items-center space-x-3 text-xs bg-slate-950 p-2.5 rounded-lg border border-slate-800">
        <Sliders className="w-4 h-4 text-slate-400 shrink-0" />
        <span className="text-slate-300 font-medium text-xs whitespace-nowrap">RFI Noise Amplitude:</span>
        <input
          type="range"
          min="0.1"
          max="0.9"
          step="0.05"
          value={noiseLevel}
          onChange={(e) => setNoiseLevel(parseFloat(e.target.value))}
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
        <span className="font-mono text-cyan-300 text-xs w-12 text-right">
          {(noiseLevel * 100).toFixed(0)}%
        </span>
      </div>

    </div>
  );
};
