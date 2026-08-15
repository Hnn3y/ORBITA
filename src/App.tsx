/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ActiveTab } from './types';
import { Header } from './components/Header';
import { MissionControlModule } from './components/MissionControlModule';
import { GroundStationModule } from './components/GroundStationModule';
import { RocketLandingModule } from './components/RocketLandingModule';
import { AboutPanel } from './components/AboutPanel';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('MISSION_CONTROL');

  const handleTriggerDemo = () => {
    setActiveTab('ROCKET_LANDING');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-cyan-500 selection:text-slate-950 flex flex-col">
      {/* App Navigation Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onTriggerDemo={handleTriggerDemo}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'MISSION_CONTROL' && (
          <MissionControlModule onSelectTab={setActiveTab} />
        )}
        {activeTab === 'GROUND_STATION' && <GroundStationModule />}
        {activeTab === 'ROCKET_LANDING' && <RocketLandingModule />}
        {activeTab === 'ABOUT' && <AboutPanel />}
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-900 py-4 text-center text-xs font-mono text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>ORBITA Aerospace AI Mission Control &copy; 2026</span>
          <span className="text-slate-400">Intelligent Africa Programme MVP Demo</span>
        </div>
      </footer>
    </div>
  );
}
