/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { SatelliteInfo, GroundStationLocation, AzElPosition } from '../types';
import { Globe, MapPin, RotateCw, Eye, Crosshair } from 'lucide-react';

interface GlobeTrackerProps {
  satellites: SatelliteInfo[];
  selectedSatId: string;
  onSelectSatId: (id: string) => void;
  groundStation: GroundStationLocation;
  currentPosition?: AzElPosition | null;
  onUpdateStationLocation?: (lat: number, lng: number, name: string) => void;
}

export const GlobeTracker: React.FC<GlobeTrackerProps> = ({
  satellites,
  selectedSatId,
  onSelectSatId,
  groundStation,
  currentPosition,
  onUpdateStationLocation,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [showOrbitRings, setShowOrbitRings] = useState<boolean>(true);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const earthMeshRef = useRef<THREE.Mesh | null>(null);
  const satGroupRef = useRef<THREE.Group | null>(null);
  const orbitGroupRef = useRef<THREE.Group | null>(null);
  const stationMeshRef = useRef<THREE.Mesh | null>(null);
  const trackingBeamRef = useRef<THREE.Line | null>(null);

  // Mouse drag controls state
  const isDraggingRef = useRef<boolean>(false);
  const previousMousePositionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const EARTH_RADIUS = 100;

  const latLngToVector3 = (lat: number, lng: number, altKm: number = 0) => {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);
    const r = EARTH_RADIUS + (altKm / 6371) * 30;

    const x = -(r * Math.sin(phi) * Math.cos(theta));
    const z = r * Math.sin(phi) * Math.sin(theta);
    const y = r * Math.cos(phi);

    return new THREE.Vector3(x, y, z);
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const container = mountRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030712);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
    camera.position.set(0, 50, 320);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    dirLight.position.set(200, 150, 200);
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0xa855f7, 0.8, 500);
    pointLight.position.set(-200, -100, -100);
    scene.add(pointLight);

    // Earth Canvas Texture
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 1024, 512);

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      for (let x = 0; x < 1024; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
      for (let y = 0; y < 512; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(1024, y);
        ctx.stroke();
      }

      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 256);
      ctx.lineTo(1024, 256);
      ctx.stroke();

      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(150, 80, 220, 140);
      ctx.fillRect(260, 250, 120, 180);
      ctx.fillRect(480, 70, 380, 180);
      ctx.fillRect(480, 220, 180, 190);
      ctx.fillRect(780, 320, 140, 110);
      ctx.fillRect(0, 480, 1024, 32);
    }

    const earthTexture = new THREE.CanvasTexture(canvas);
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64);
    const earthMat = new THREE.MeshPhongMaterial({
      map: earthTexture,
      shininess: 15,
      specular: new THREE.Color(0x0284c7),
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    scene.add(earthMesh);
    earthMeshRef.current = earthMesh;

    const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.05, 32, 32);
    const atmosMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.15,
      side: THREE.BackSide,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    scene.add(atmosMesh);

    const satGroup = new THREE.Group();
    scene.add(satGroup);
    satGroupRef.current = satGroup;

    const orbitGroup = new THREE.Group();
    scene.add(orbitGroup);
    orbitGroupRef.current = orbitGroup;

    const stationGeo = new THREE.ConeGeometry(3, 10, 8);
    const stationMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const stationMesh = new THREE.Mesh(stationGeo, stationMat);
    scene.add(stationMesh);
    stationMeshRef.current = stationMesh;

    const lineMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 3,
      gapSize: 2,
    });
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)]);
    const trackingBeam = new THREE.Line(lineGeo, lineMat);
    scene.add(trackingBeam);
    trackingBeamRef.current = trackingBeam;

    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      if (autoRotate && earthMeshRef.current && !isDraggingRef.current) {
        earthMeshRef.current.rotation.y += 0.0015;
      }

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight || 420;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (rendererRef.current && rendererRef.current.domElement) {
        rendererRef.current.domElement.remove();
      }
    };
  }, []);

  useEffect(() => {
    if (!stationMeshRef.current) return;
    const pos = latLngToVector3(groundStation.lat, groundStation.lng, 0);
    stationMeshRef.current.position.copy(pos);
    stationMeshRef.current.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      pos.clone().normalize()
    );
  }, [groundStation.lat, groundStation.lng]);

  useEffect(() => {
    if (!satGroupRef.current || !orbitGroupRef.current) return;

    while (satGroupRef.current.children.length > 0) {
      satGroupRef.current.remove(satGroupRef.current.children[0]);
    }
    while (orbitGroupRef.current.children.length > 0) {
      orbitGroupRef.current.remove(orbitGroupRef.current.children[0]);
    }

    satellites.forEach((sat) => {
      const isSelected = sat.id === selectedSatId;
      const radius = EARTH_RADIUS + 15 + (sat.noradId % 30);
      const incRad = ((sat.noradId * 17) % 80 + 10) * (Math.PI / 180);

      if (showOrbitRings) {
        const ringPoints: THREE.Vector3[] = [];
        for (let i = 0; i <= 64; i++) {
          const angle = (i / 64) * Math.PI * 2;
          const x = radius * Math.cos(angle);
          const y = radius * Math.sin(angle) * Math.sin(incRad);
          const z = radius * Math.sin(angle) * Math.cos(incRad);
          ringPoints.push(new THREE.Vector3(x, y, z));
        }

        const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPoints);
        const ringMat = new THREE.LineBasicMaterial({
          color: isSelected ? 0x06b6d4 : 0x334155,
          transparent: true,
          opacity: isSelected ? 0.9 : 0.4,
        });
        const ringMesh = new THREE.Line(ringGeo, ringMat);
        orbitGroupRef.current?.add(ringMesh);
      }

      const posVector = currentPosition && isSelected
        ? latLngToVector3(currentPosition.lat, currentPosition.lng, currentPosition.altKm)
        : latLngToVector3((sat.noradId * 37) % 180 - 90, (sat.noradId * 73) % 360 - 180, 500);

      const satGeo = new THREE.SphereGeometry(isSelected ? 3.5 : 2, 16, 16);
      const satMat = new THREE.MeshBasicMaterial({
        color: isSelected ? 0x10b981 : 0x38bdf8,
      });
      const satMesh = new THREE.Mesh(satGeo, satMat);
      satMesh.position.copy(posVector);
      satGroupRef.current?.add(satMesh);

      if (isSelected && trackingBeamRef.current && stationMeshRef.current) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          stationMeshRef.current.position.clone(),
          posVector.clone(),
        ]);
        trackingBeamRef.current.geometry.dispose();
        trackingBeamRef.current.geometry = lineGeo;
      }
    });
  }, [satellites, selectedSatId, currentPosition, showOrbitRings]);

  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !earthMeshRef.current || !satGroupRef.current || !orbitGroupRef.current) return;

    const deltaX = e.clientX - previousMousePositionRef.current.x;
    const rotSpeed = 0.005;

    earthMeshRef.current.rotation.y += deltaX * rotSpeed;
    satGroupRef.current.rotation.y += deltaX * rotSpeed;
    orbitGroupRef.current.rotation.y += deltaX * rotSpeed;

    if (stationMeshRef.current) stationMeshRef.current.rotation.y += deltaX * rotSpeed;

    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!cameraRef.current) return;
    const zoomSpeed = 0.2;
    cameraRef.current.position.z = Math.max(160, Math.min(600, cameraRef.current.position.z + e.deltaY * zoomSpeed));
  };

  const handleUseUserGeolocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (onUpdateStationLocation) {
            onUpdateStationLocation(pos.coords.latitude, pos.coords.longitude, 'My Location (GPS)');
          }
        },
        (err) => {
          alert('Could not access device geolocation: ' + err.message);
        }
      );
    } else {
      alert('Geolocation API not supported in this browser.');
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col justify-between font-mono">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-3 mb-3 gap-2">
        <div>
          <div className="flex items-center space-x-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              GLOBAL 3D SATELLITE ORBIT TRACKER
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time SGP4 orbital propagation vector & ground coverage footprint
          </p>
        </div>

        <div className="flex items-center space-x-2 self-end sm:self-auto">
          <button
            onClick={() => setAutoRotate(!autoRotate)}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold border transition-all ${
              autoRotate
                ? 'bg-cyan-950 text-cyan-300 border-cyan-700'
                : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}
          >
            <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            <span>Spin</span>
          </button>

          <button
            onClick={() => setShowOrbitRings(!showOrbitRings)}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold border transition-all ${
              showOrbitRings
                ? 'bg-indigo-950 text-indigo-300 border-indigo-700'
                : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Orbits</span>
          </button>

          <button
            onClick={handleUseUserGeolocation}
            className="flex items-center space-x-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-semibold shadow transition-all active:scale-95"
            title="Set Ground Station to your GPS location"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>GPS Location</span>
          </button>
        </div>
      </div>

      <div
        ref={mountRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        className="w-full h-80 bg-slate-950 rounded-lg border border-slate-800 cursor-grab active:cursor-grabbing relative overflow-hidden"
      >
        <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md px-2.5 py-1.5 rounded-md border border-slate-800 text-[11px] space-y-1 z-10">
          <div className="flex items-center space-x-1 text-cyan-400 font-bold">
            <Crosshair className="w-3.5 h-3.5" />
            <span>TARGET: {satellites.find((s) => s.id === selectedSatId)?.name}</span>
          </div>
          <div className="text-slate-400">
            LAT: <strong className="text-slate-200">{currentPosition?.lat.toFixed(2) ?? '0.00'}°</strong> | LNG:{' '}
            <strong className="text-slate-200">{currentPosition?.lng.toFixed(2) ?? '0.00'}°</strong>
          </div>
          <div className="text-slate-400">
            ALT: <strong className="text-emerald-400">{currentPosition?.altKm ? Math.round(currentPosition.altKm) : 500} km</strong>
          </div>
        </div>

        <div className="absolute bottom-3 right-3 bg-slate-900/80 backdrop-blur-md px-2.5 py-1.5 rounded-md border border-slate-800 text-[11px] text-right z-10">
          <div className="flex items-center justify-end space-x-1 text-amber-400 font-bold">
            <MapPin className="w-3.5 h-3.5" />
            <span>STATION: {groundStation.name}</span>
          </div>
          <div className="text-slate-400 text-[10px]">
            {groundStation.lat.toFixed(2)}° N, {groundStation.lng.toFixed(2)}° E
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center space-x-2 overflow-x-auto pb-1 text-xs">
        <span className="text-slate-400 font-semibold whitespace-nowrap text-[11px]">ACTIVE SATELLITE:</span>
        {satellites.map((sat) => {
          const isSel = sat.id === selectedSatId;
          return (
            <button
              key={sat.id}
              onClick={() => onSelectSatId(sat.id)}
              className={`px-2.5 py-1 rounded border text-xs whitespace-nowrap transition-all ${
                isSel
                  ? 'bg-cyan-600 text-white border-cyan-400 font-bold shadow'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {sat.name}
            </button>
          );
        })}
      </div>
    </div>
  );
};
