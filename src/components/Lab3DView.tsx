import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Atom,
  Zap,
  Flame,
  HeartPulse,
  Table2,
  Box,
  Sigma,
  Monitor,
} from 'lucide-react';
import {
  LAB_EXPERIMENTS,
  LabExperimentId,
  LabSubject,
  BOHR_ELEMENTS,
  MOLECULES,
  MoleculeSpec,
} from './lab/labExperiments';
import {
  BuiltLabScene,
  LabControlState,
  buildPendulumScene,
  buildCircuitScene,
  buildPrismScene,
  buildBohrScene,
  buildMoleculeScene,
  buildTitrationScene,
} from './lab/LabSceneBuilders';
import {
  buildVernierScene,
  buildScrewGaugeScene,
  buildSpeedMotionScene,
  buildPowerStairsScene,
  buildDensityScene,
  buildThermalScene,
  buildOpticsMirrorsScene,
  buildStaticElectricityScene,
} from './lab/physicsScenes';
import {
  buildDiffusionScene,
  buildSublimationScene,
  buildGasCo2Scene,
  buildConductivityScene,
  buildCrystallizationScene,
  buildDaniellCellScene,
  buildSoapPrepScene,
} from './lab/chemistryScenes';
import {
  buildFlowerOvaryScene,
  buildOsmosisSapScene,
  buildTranspirationScene,
  buildRespirationHeatScene,
  buildExhaledGasScene,
  buildGeotropismScene,
  buildPulseBpScene,
} from './lab/biologyExtraScenes';
import { buildMensurationScene } from './lab/mathMensurationScene';
import {
  CHEMICAL_REACTIONS,
  ReactionId,
  ReactionControlState,
  buildReactionScene,
} from './lab/reactionsScene';
import {
  buildPlantCellScene,
  buildAnimalCellScene,
  buildHeartScene,
} from './lab/biologyScenes';
import { MathInteractiveLab } from './lab/MathInteractiveLab';
import { IctInteractiveLab } from './lab/IctInteractiveLab';
import { ApparatusTable } from './lab/ApparatusTable';
import { soundEffects } from '../services/audio';
import { VelocitySlider } from './ui/VelocitySlider';

const INTERACTIVE_2D_IDS = new Set<LabExperimentId>([
  'math-graphs',
  'math-conics',
  'math-construction',
  'math-coords',
  'ict-os',
  'ict-word',
  'ict-excel',
  'ict-powerpoint',
]);

function isMath2D(id: LabExperimentId): boolean {
  return id === 'math-graphs' || id === 'math-conics' || id === 'math-construction' || id === 'math-coords';
}

function isIct2D(id: LabExperimentId): boolean {
  return id === 'ict-os' || id === 'ict-word' || id === 'ict-excel' || id === 'ict-powerpoint';
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer);
  } catch {
    return false;
  }
}

export const Lab3DView: React.FC = () => {
  const [subject, setSubject] = useState<LabSubject>('physics');
  const [activeId, setActiveId] = useState<LabExperimentId>('pendulum');
  const [labView, setLabView] = useState<'3d' | 'apparatus'>('3d');
  const [dockOpen, setDockOpen] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const [controls, setControls] = useState<LabControlState>({
    isPlaying: true,
    pendulumLength: 1.4,
    gravity: 9.81,
    releaseAngleDeg: 28,
    voltage: 6,
    resistance: 6,
    switchClosed: true,
    incidenceDeg: 45,
    refractiveIndex: 1.52,
    elementIndex: 2,
    atomSpeed: 1,
    moleculeId: 'h2o',
    autoRotate: true,
    titrationVolume: 18,
    tapOpen: false,
    heartBpm: 72,
    showCutaway: true,
    labParamA: 0.6,
    labParamB: 1.4,
    labParamC: 1.0,
    labMode: 'default',
    labActionActive: true,
  });

  const [reactionState, setReactionState] = useState<ReactionControlState>({
    reactionId: 'acid-metal',
    active: false,
    progress: 0,
    intensity: 1,
  });

  const controlsStateRef = useRef<LabControlState>(controls);
  controlsStateRef.current = controls;
  const reactionStateRef = useRef<ReactionControlState>(reactionState);
  reactionStateRef.current = reactionState;

  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const activeSceneRef = useRef<BuiltLabScene | null>(null);

  const is2DInteractive = INTERACTIVE_2D_IDS.has(activeId);

  // Set sensible default parameters whenever the active practical changes
  const selectExperiment = (id: LabExperimentId) => {
    soundEffects.playClick(640);
    setActiveId(id);
    setControls((prev) => {
      if (id === 'vernier') return { ...prev, labParamA: 3.6, labParamB: 2.4, labParamC: 1.4, labMode: 'length' };
      if (id === 'screw-gauge') return { ...prev, labParamA: 1.8 };
      if (id === 'speed-motion') return { ...prev, labParamA: 20 };
      if (id === 'power-stairs') return { ...prev, labParamA: 55, labParamB: 4.5 };
      if (id === 'density') return { ...prev, labParamA: 180, labParamB: 45, labActionActive: true };
      if (id === 'thermal') return { ...prev, labParamA: 0.4 };
      if (id === 'optics-mirrors') return { ...prev, labParamA: 2.8, labParamB: 1.4, labMode: 'lens' };
      if (id === 'static-electricity') return { ...prev, labParamA: 0.7, labMode: 'ebonite' };
      if (id === 'conductivity') return { ...prev, labMode: 'nacl' };
      if (id === 'daniell-cell') return { ...prev, labActionActive: true };
      if (id === 'pulse-bp') return { ...prev, labMode: 'rest' };
      if (id === 'math-mensuration') return { ...prev, labParamA: 2.2, labParamB: 1.4, labParamC: 1.0 };
      return { ...prev, labParamA: 0.55, labActionActive: true };
    });
  };

  // Advance active chemical reaction progress smoothly
  useEffect(() => {
    if (activeId !== 'reactions' || !reactionState.active) return;
    const id = window.setInterval(() => {
      setReactionState((prev) => {
        if (!prev.active) return prev;
        const step = 0.012 * prev.intensity;
        const next = Math.min(1, +(prev.progress + step).toFixed(3));
        if (next >= 1) {
          soundEffects.playWinnerChime();
          return { ...prev, progress: 1, active: false };
        }
        return { ...prev, progress: next };
      });
    }, 80);
    return () => window.clearInterval(id);
  }, [activeId, reactionState.active]);

  // Advance titration volume gently while stopcock is open
  useEffect(() => {
    if (activeId !== 'titration' || !controls.tapOpen) return;
    const id = window.setInterval(() => {
      setControls((prev) => {
        if (!prev.tapOpen) return prev;
        const next = Math.min(50, +(prev.titrationVolume + 0.35).toFixed(2));
        return { ...prev, titrationVolume: next, tapOpen: next < 50 };
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [activeId, controls.tapOpen]);

  // Mount Three.js renderer only for 3D practical scenes
  useEffect(() => {
    if (is2DInteractive) return;
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const softwareGl = detectSoftwareGl(renderer.getContext());
    renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 800, mount.clientHeight || 500);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.Fog(0xf1f5f9, 14, 30);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.45);
    key.position.set(6, 9, 7);
    key.castShadow = !softwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0004;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xbae6fd, 0.65);
    rim.position.set(-5, 4, -5);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(
      42,
      (mount.clientWidth || 800) / Math.max(1, mount.clientHeight || 500),
      0.1,
      80
    );
    cameraRef.current = camera;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.07;
    orbit.minDistance = 2.2;
    orbit.maxDistance = 16;
    orbit.maxPolarAngle = Math.PI * 0.49;
    orbitRef.current = orbit;

    const builders: Record<Exclude<LabExperimentId, 'math-graphs' | 'math-conics' | 'math-construction' | 'math-coords' | 'ict-os' | 'ict-word' | 'ict-excel' | 'ict-powerpoint'>, () => BuiltLabScene> = {
      pendulum: buildPendulumScene,
      circuit: buildCircuitScene,
      prism: buildPrismScene,
      vernier: buildVernierScene,
      'screw-gauge': buildScrewGaugeScene,
      'speed-motion': buildSpeedMotionScene,
      'power-stairs': buildPowerStairsScene,
      density: buildDensityScene,
      thermal: buildThermalScene,
      'optics-mirrors': buildOpticsMirrorsScene,
      'static-electricity': buildStaticElectricityScene,
      bohr: buildBohrScene,
      molecules: buildMoleculeScene,
      titration: buildTitrationScene,
      diffusion: buildDiffusionScene,
      sublimation: buildSublimationScene,
      'gas-co2': buildGasCo2Scene,
      conductivity: buildConductivityScene,
      crystallization: buildCrystallizationScene,
      'daniell-cell': buildDaniellCellScene,
      'soap-prep': buildSoapPrepScene,
      'plant-cell': buildPlantCellScene,
      'animal-cell': buildAnimalCellScene,
      heart: buildHeartScene,
      'flower-ovary': buildFlowerOvaryScene,
      'osmosis-sap': buildOsmosisSapScene,
      transpiration: buildTranspirationScene,
      'respiration-heat': buildRespirationHeatScene,
      'exhaled-gas': buildExhaledGasScene,
      geotropism: buildGeotropismScene,
      'pulse-bp': buildPulseBpScene,
      'math-mensuration': buildMensurationScene,
      reactions: () => {
        const rs = buildReactionScene(reactionStateRef.current.reactionId);
        return {
          group: rs.group,
          cameraPos: rs.cameraPos,
          cameraTarget: rs.cameraTarget,
          update: (elapsed, dt) => rs.update(elapsed, dt, reactionStateRef.current),
        };
      },
    };

    const builder = builders[activeId as keyof typeof builders] || buildPendulumScene;
    const built: BuiltLabScene = builder();
    activeSceneRef.current = built;
    scene.add(built.group);
    camera.position.set(...built.cameraPos);
    orbit.target.set(...built.cameraTarget);
    orbit.update();

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth || 800;
      const h = Math.max(1, mount.clientHeight || 500);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let disposed = false;

    const loop = (now: number) => {
      if (disposed) return;
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      built.update(elapsed, dt, controlsStateRef.current);
      orbit.update();
      renderer.render(scene, camera);

      if (softwareGl) {
        window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(loop);
        }, 40);
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      orbit.dispose();
      built.dispose?.();
      built.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      activeSceneRef.current = null;
      cameraRef.current = null;
      orbitRef.current = null;
    };
  }, [activeId, is2DInteractive]);

  const activeMeta = LAB_EXPERIMENTS.find((e) => e.id === activeId);
  const activeReaction =
    CHEMICAL_REACTIONS.find((r) => r.id === reactionState.reactionId) || CHEMICAL_REACTIONS[0];
  const visibleExperiments = LAB_EXPERIMENTS.filter((e) => e.subject === subject);

  const handleResetCamera = () => {
    soundEffects.playClick(600);
    const built = activeSceneRef.current;
    const cam = cameraRef.current;
    const orb = orbitRef.current;
    if (built && cam && orb) {
      cam.position.set(...built.cameraPos);
      orb.target.set(...built.cameraTarget);
      orb.update();
    }
  };

  const switchSubject = (next: LabSubject) => {
    soundEffects.playTabGlide();
    setSubject(next);
    if (next === 'reactions') {
      setActiveId('reactions');
      return;
    }
    const first = LAB_EXPERIMENTS.find((e) => e.subject === next);
    if (first) selectExperiment(first.id);
  };

  const selectReaction = (id: ReactionId) => {
    soundEffects.playClick(660);
    setReactionState((prev) => ({ ...prev, reactionId: id, active: false, progress: 0 }));
  };

  const renderReadout = () => {
    if (activeId === 'reactions') {
      const tempC = 25 + activeReaction.tempDeltaC * reactionState.progress;
      return `${activeReaction.type} · ${tempC.toFixed(0)}°C · ${Math.round(reactionState.progress * 100)}%`;
    }
    if (activeId === 'pendulum') {
      const T = 2 * Math.PI * Math.sqrt(controls.pendulumLength / controls.gravity);
      return `T = ${T.toFixed(2)} s · f = ${(1 / T).toFixed(2)} Hz`;
    }
    if (activeId === 'circuit') {
      const I = controls.switchClosed ? controls.voltage / controls.resistance : 0;
      return `I = ${I.toFixed(2)} A · P = ${(controls.voltage * I).toFixed(1)} W`;
    }
    if (activeId === 'prism') {
      return `n = ${controls.refractiveIndex.toFixed(2)} · δ ≈ ${((controls.refractiveIndex - 1) * 60).toFixed(1)}°`;
    }
    if (activeId === 'vernier') {
      const l = controls.labParamA ?? 3.6;
      const w = controls.labParamB ?? 2.4;
      const h = controls.labParamC ?? 1.4;
      return `V = ${(l * w * h).toFixed(1)} cm³ · A = ${(2 * (l * w + w * h + l * h)).toFixed(1)} cm²`;
    }
    if (activeId === 'screw-gauge') {
      const d = controls.labParamA ?? 1.8;
      return `d = ${d.toFixed(2)} mm · A = ${((Math.PI * d * d) / 4).toFixed(2)} mm²`;
    }
    if (activeId === 'speed-motion') {
      const ang = controls.labParamA ?? 20;
      const a = 9.81 * Math.sin(THREE.MathUtils.degToRad(ang));
      return `θ = ${ang.toFixed(0)}° · a = ${a.toFixed(2)} m/s²`;
    }
    if (activeId === 'power-stairs') {
      const m = controls.labParamA ?? 55;
      const t = controls.labParamB ?? 4.5;
      const h = 2.72;
      const W = m * 9.81 * h;
      return `W = ${W.toFixed(0)} J · P = ${(W / Math.max(0.5, t)).toFixed(0)} W`;
    }
    if (activeId === 'density') {
      const m = controls.labParamA ?? 180;
      const v = controls.labParamB ?? 45;
      return `ρ = ${(m / Math.max(1, v)).toFixed(2)} g/cm³`;
    }
    if (activeId === 'thermal') {
      const heat = controls.labParamA ?? 0.4;
      const tempC = heat < 0.28 ? 0 : heat < 0.72 ? ((heat - 0.28) / 0.44) * 100 : 100;
      return `T = ${tempC.toFixed(0)}°C · ${heat < 0.28 ? 'Melting Ice' : heat >= 0.72 ? 'Boiling' : 'Heating'}`;
    }
    if (activeId === 'optics-mirrors') {
      const u = controls.labParamA ?? 2.8;
      const f = controls.labParamB ?? 1.4;
      const denom = 1 / f - 1 / u;
      if (Math.abs(denom) < 0.04) return 'Image at ∞';
      const v = 1 / denom;
      return `v = ${v.toFixed(2)} · ${v > 0 ? 'Real' : 'Virtual'}`;
    }
    if (activeId === 'static-electricity') {
      return `${controls.labMode === 'glass' ? '+ Positive' : '− Negative'} · Leaf ${Math.round((controls.labParamA ?? 0.7) * 100)}%`;
    }
    if (activeId === 'daniell-cell') {
      return controls.labActionActive !== false ? 'EMF = 1.10 V · Salt Bridge ON' : '0.00 V · Circuit Open';
    }
    if (activeId === 'conductivity') {
      return controls.labMode === 'sugar' ? 'Non-electrolyte · Bulb OFF' : 'Ionic NaCl · Bulb ON';
    }
    if (activeId === 'pulse-bp') {
      return controls.labMode === 'exercise' ? '148/92 mmHg · 128 BPM' : '118/78 mmHg · 72 BPM';
    }
    if (activeId === 'math-mensuration') {
      const l = controls.labParamA ?? 2.2;
      const w = controls.labParamB ?? 1.4;
      const r = controls.labParamC ?? 1.0;
      const d = Math.hypot(l, 1.4, w);
      return `d = ${d.toFixed(2)} · V_s = ${((4 / 3) * Math.PI * r ** 3).toFixed(2)}`;
    }
    if (activeId === 'bohr') {
      const el = BOHR_ELEMENTS[controls.elementIndex];
      return `${el.symbol} (Z=${el.atomicNumber}) · Shells: ${el.shells.join(', ')}`;
    }
    if (activeId === 'molecules') {
      const mol = MOLECULES.find((m) => m.id === controls.moleculeId) || MOLECULES[0];
      return `${mol.formula} · ${mol.geometry} (${mol.bondAngle})`;
    }
    if (activeId === 'heart') {
      const bpm = controls.heartBpm ?? 72;
      return `${bpm} BPM · CO ≈ ${((bpm * 70) / 1000).toFixed(1)} L/min`;
    }
    if (activeId === 'titration') {
      return `Added: ${controls.titrationVolume.toFixed(1)} mL`;
    }
    return activeMeta?.chapterHint || '';
  };

  return (
    <div className="relative w-full h-full bg-[#f1f5f9] overflow-hidden select-none">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className={`absolute inset-0 w-full h-full ${is2DInteractive ? 'hidden' : ''}`} />

      {/* Interactive 2D Math / ICT Labs */}
      {labView === '3d' && isMath2D(activeId) && (
        <div className="absolute inset-0 z-10">
          <MathInteractiveLab activeId={activeId} />
        </div>
      )}
      {labView === '3d' && isIct2D(activeId) && (
        <div className="absolute inset-0 z-10">
          <IctInteractiveLab activeId={activeId} />
        </div>
      )}

      {!is2DInteractive && webglUnavailable && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-neutral-100 p-6">
          <div className="max-w-sm bg-white border border-neutral-200 rounded-xl p-6 text-center space-y-2">
            <h2 className="text-sm font-semibold text-neutral-900">3D View Unavailable</h2>
            <p className="text-xs text-neutral-600">
              WebGL hardware or software rendering is disabled in this browser window.
            </p>
          </div>
        </div>
      )}

      {/* Top Left Subject Tabs & Compact Experiment List */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[600px]">
        <div className="inline-flex flex-wrap items-center gap-1 bg-white border border-neutral-200 rounded-lg p-1 shadow-sm w-fit">
          {[
            { id: 'physics' as LabSubject, label: 'Physics', Icon: Zap },
            { id: 'chemistry' as LabSubject, label: 'Chemistry', Icon: Atom },
            { id: 'biology' as LabSubject, label: 'Biology', Icon: HeartPulse },
            { id: 'math' as LabSubject, label: 'Higher Math', Icon: Sigma },
            { id: 'ict' as LabSubject, label: 'ICT', Icon: Monitor },
            { id: 'reactions' as LabSubject, label: 'Reactions', Icon: Flame },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => switchSubject(id)}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                subject === id ? 'bg-neutral-900 text-white' : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {subject === 'reactions' ? (
          <div className="bg-white border border-neutral-200 rounded-lg p-1.5 shadow-sm flex flex-col gap-1 max-w-[270px] max-h-[260px] overflow-y-auto">
            {CHEMICAL_REACTIONS.map((rxn) => {
              const selected = reactionState.reactionId === rxn.id;
              return (
                <button
                  key={rxn.id}
                  type="button"
                  onClick={() => selectReaction(rxn.id)}
                  className={`text-left px-2.5 py-1.5 rounded-md transition cursor-pointer ${
                    selected ? 'bg-neutral-900 text-white' : 'text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  <p className="text-xs font-semibold leading-tight">{rxn.name}</p>
                  <p className={`text-[10px] font-mono mt-0.5 truncate ${selected ? 'text-neutral-300' : 'text-neutral-500'}`}>
                    {rxn.equation}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1 max-h-[82px] overflow-y-auto pr-1">
            {visibleExperiments.map((exp) => (
              <button
                key={exp.id}
                type="button"
                onClick={() => selectExperiment(exp.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium border shadow-sm transition cursor-pointer ${
                  activeId === exp.id
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                }`}
              >
                {exp.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top Right View Switcher + Live Readout */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <div className="inline-flex bg-white border border-neutral-200 rounded-lg p-0.5 shadow-sm">
          <button
            type="button"
            onClick={() => {
              soundEffects.playTabGlide();
              setLabView('3d');
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              labView === '3d' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{is2DInteractive ? 'Lab' : '3D'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playTabGlide();
              setLabView('apparatus');
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              labView === 'apparatus' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Apparatus</span>
          </button>
        </div>

        {labView === '3d' && (
          <>
            <div className="hidden sm:block bg-white border border-neutral-200 rounded-lg px-3 py-1.5 shadow-sm text-right max-w-[260px]">
              <p className="text-[11px] font-semibold text-neutral-900 font-mono truncate">
                {activeId === 'reactions' ? activeReaction.equation : activeMeta?.formula}
              </p>
              <p className="text-[11px] text-neutral-600 font-mono tabular-nums truncate">{renderReadout()}</p>
            </div>
            {!is2DInteractive && (
              <button
                type="button"
                onClick={handleResetCamera}
                className="p-2 rounded-lg bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-700 shadow-sm cursor-pointer"
                title="Reset camera angle"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Apparatus Table Overlay */}
      {labView === 'apparatus' && (
        <div className="absolute inset-0 z-15">
          <ApparatusTable activeExperimentId={activeId} />
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (hidden in Apparatus and 2D Interactive Labs) */}
      {labView === '3d' && !is2DInteractive && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[94vw] w-fit">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-md overflow-hidden">
            <div className="px-3 py-1.5 flex items-center justify-between gap-3 border-b border-neutral-100">
              <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900">
                <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-500" />
                <span>{activeId === 'reactions' ? activeReaction.name : activeMeta?.title}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {activeId !== 'reactions' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playToggle(!controls.isPlaying);
                      setControls((c) => ({ ...c, isPlaying: !c.isPlaying }));
                    }}
                    className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                  >
                    {controls.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDockOpen((d) => !d)}
                  className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                >
                  {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {dockOpen && (
              <div className="px-4 py-2.5 flex flex-wrap items-center justify-center gap-4 text-xs">
                {activeId === 'reactions' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setReactionState((prev) => ({
                          ...prev,
                          progress: prev.progress >= 1 ? 0 : prev.progress,
                          active: !prev.active,
                        }))
                      }
                      className="px-3 py-1 rounded-md bg-neutral-900 text-white font-medium cursor-pointer"
                    >
                      {reactionState.active ? 'Pause' : activeReaction.actionLabel}
                    </button>
                    <VelocitySlider
                      value={Math.round(reactionState.progress * 100)}
                      min={0}
                      max={100}
                      step={1}
                      onChange={(v) => setReactionState((prev) => ({ ...prev, progress: v / 100 }))}
                      formatValue={(v) => `${v}%`}
                      label="Progress"
                      widthClass="w-24"
                    />
                    <button
                      type="button"
                      onClick={() => setReactionState((prev) => ({ ...prev, active: false, progress: 0 }))}
                      className="px-2.5 py-1 rounded border border-neutral-200 hover:bg-neutral-100 cursor-pointer"
                    >
                      Reset
                    </button>
                  </>
                )}

                {activeId === 'pendulum' && (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-600">Length</span>
                      <VelocitySlider value={controls.pendulumLength} min={0.5} max={2.5} step={0.1} onChange={(v) => setControls((c) => ({ ...c, pendulumLength: v }))} formatValue={(v) => `${v.toFixed(1)}m`} label="Length" widthClass="w-24" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-600">Angle</span>
                      <VelocitySlider value={controls.releaseAngleDeg} min={5} max={45} step={1} onChange={(v) => setControls((c) => ({ ...c, releaseAngleDeg: v }))} formatValue={(v) => `${v}°`} label="Angle" widthClass="w-20" />
                    </div>
                  </>
                )}

                {activeId === 'circuit' && (
                  <>
                    <button type="button" onClick={() => setControls((c) => ({ ...c, switchClosed: !c.switchClosed }))} className="px-3 py-1 rounded-md bg-neutral-900 text-white cursor-pointer">
                      Switch: {controls.switchClosed ? 'Closed' : 'Open'}
                    </button>
                    <VelocitySlider value={controls.voltage} min={1} max={12} step={0.5} onChange={(v) => setControls((c) => ({ ...c, voltage: v }))} formatValue={(v) => `${v}V`} label="V" widthClass="w-20" />
                    <VelocitySlider value={controls.resistance} min={2} max={20} step={1} onChange={(v) => setControls((c) => ({ ...c, resistance: v }))} formatValue={(v) => `${v}Ω`} label="R" widthClass="w-20" />
                  </>
                )}

                {activeId === 'prism' && (
                  <>
                    <VelocitySlider value={controls.incidenceDeg} min={25} max={65} step={1} onChange={(v) => setControls((c) => ({ ...c, incidenceDeg: v }))} formatValue={(v) => `${v}°`} label="Angle" widthClass="w-20" />
                    <VelocitySlider value={controls.refractiveIndex} min={1.35} max={1.75} step={0.01} onChange={(v) => setControls((c) => ({ ...c, refractiveIndex: v }))} formatValue={(v) => v.toFixed(2)} label="n" widthClass="w-20" />
                  </>
                )}

                {activeId === 'vernier' && (
                  <>
                    {(['length', 'width', 'height'] as const).map((m) => (
                      <button key={m} type="button" onClick={() => setControls((c) => ({ ...c, labMode: m }))} className={`px-2.5 py-1 rounded capitalize cursor-pointer ${controls.labMode === m ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>
                        {m}
                      </button>
                    ))}
                    <VelocitySlider
                      value={controls.labMode === 'width' ? controls.labParamB ?? 2.4 : controls.labMode === 'height' ? controls.labParamC ?? 1.4 : controls.labParamA ?? 3.6}
                      min={1}
                      max={controls.labMode === 'height' ? 2.5 : controls.labMode === 'width' ? 4 : 6}
                      step={0.1}
                      onChange={(v) =>
                        setControls((c) =>
                          c.labMode === 'width' ? { ...c, labParamB: v } : c.labMode === 'height' ? { ...c, labParamC: v } : { ...c, labParamA: v }
                        )
                      }
                      formatValue={(v) => `${v.toFixed(1)}cm`}
                      label="Dimension"
                      widthClass="w-24"
                    />
                  </>
                )}

                {activeId === 'screw-gauge' && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-600">Wire Diameter</span>
                    <VelocitySlider value={controls.labParamA ?? 1.8} min={0.4} max={4.0} step={0.1} onChange={(v) => setControls((c) => ({ ...c, labParamA: v }))} formatValue={(v) => `${v.toFixed(1)}mm`} label="Diameter" widthClass="w-28" />
                  </div>
                )}

                {activeId === 'speed-motion' && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-600">Ramp Slope</span>
                    <VelocitySlider value={controls.labParamA ?? 20} min={8} max={40} step={1} onChange={(v) => setControls((c) => ({ ...c, labParamA: v }))} formatValue={(v) => `${v}°`} label="Slope" widthClass="w-28" />
                  </div>
                )}

                {activeId === 'power-stairs' && (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-600">Mass</span>
                      <VelocitySlider value={controls.labParamA ?? 55} min={35} max={90} step={1} onChange={(v) => setControls((c) => ({ ...c, labParamA: v }))} formatValue={(v) => `${v}kg`} label="Mass" widthClass="w-20" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-600">Time</span>
                      <VelocitySlider value={controls.labParamB ?? 4.5} min={1.5} max={12} step={0.5} onChange={(v) => setControls((c) => ({ ...c, labParamB: v }))} formatValue={(v) => `${v}s`} label="Time" widthClass="w-20" />
                    </div>
                  </>
                )}

                {activeId === 'density' && (
                  <>
                    <button type="button" onClick={() => setControls((c) => ({ ...c, labActionActive: !c.labActionActive }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                      {controls.labActionActive !== false ? 'Lift Object' : 'Submerge'}
                    </button>
                    <VelocitySlider value={controls.labParamA ?? 180} min={50} max={400} step={5} onChange={(v) => setControls((c) => ({ ...c, labParamA: v }))} formatValue={(v) => `${v}g`} label="Mass" widthClass="w-20" />
                    <VelocitySlider value={controls.labParamB ?? 45} min={15} max={90} step={1} onChange={(v) => setControls((c) => ({ ...c, labParamB: v }))} formatValue={(v) => `${v}mL`} label="Volume" widthClass="w-20" />
                  </>
                )}

                {(activeId === 'thermal' || activeId === 'sublimation' || activeId === 'gas-co2' || activeId === 'crystallization' || activeId === 'soap-prep' || activeId === 'osmosis-sap' || activeId === 'transpiration' || activeId === 'respiration-heat' || activeId === 'exhaled-gas' || activeId === 'geotropism') && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-600">
                      {activeId === 'thermal' ? 'Heat' : activeId === 'transpiration' ? 'Sunlight' : activeId === 'geotropism' ? 'Growth' : 'Progress'}
                    </span>
                    <VelocitySlider
                      value={Math.round((controls.labParamA ?? 0.5) * 100)}
                      min={0}
                      max={100}
                      step={2}
                      onChange={(v) => setControls((c) => ({ ...c, labParamA: v / 100 }))}
                      formatValue={(v) => `${v}%`}
                      label="Level"
                      widthClass="w-32"
                    />
                  </div>
                )}

                {activeId === 'diffusion' && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-600">Temperature Speed</span>
                    <VelocitySlider value={Math.round((controls.labParamA ?? 0.5) * 100)} min={10} max={100} step={5} onChange={(v) => setControls((c) => ({ ...c, labParamA: v / 100 }))} formatValue={(v) => `${v}%`} label="Temp" widthClass="w-28" />
                  </div>
                )}

                {activeId === 'optics-mirrors' && (
                  <>
                    <button type="button" onClick={() => setControls((c) => ({ ...c, labMode: c.labMode === 'mirror' ? 'lens' : 'mirror' }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                      {controls.labMode === 'mirror' ? 'Concave Mirror' : 'Convex Lens'}
                    </button>
                    <VelocitySlider value={controls.labParamA ?? 2.8} min={0.9} max={4.2} step={0.1} onChange={(v) => setControls((c) => ({ ...c, labParamA: v }))} formatValue={(v) => `u=${v.toFixed(1)}`} label="u" widthClass="w-24" />
                    <VelocitySlider value={controls.labParamB ?? 1.4} min={0.9} max={2.2} step={0.1} onChange={(v) => setControls((c) => ({ ...c, labParamB: v }))} formatValue={(v) => `f=${v.toFixed(1)}`} label="f" widthClass="w-20" />
                  </>
                )}

                {activeId === 'static-electricity' && (
                  <>
                    <button type="button" onClick={() => setControls((c) => ({ ...c, labMode: c.labMode === 'glass' ? 'ebonite' : 'glass' }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                      Rod: {controls.labMode === 'glass' ? 'Glass (+)' : 'Ebonite (−)'}
                    </button>
                    <VelocitySlider value={Math.round((controls.labParamA ?? 0.7) * 100)} min={0} max={100} step={2} onChange={(v) => setControls((c) => ({ ...c, labParamA: v / 100 }))} formatValue={(v) => `${v}%`} label="Charge" widthClass="w-28" />
                  </>
                )}

                {activeId === 'conductivity' && (
                  <div className="flex items-center gap-1.5">
                    {(['nacl', 'sugar'] as const).map((m) => (
                      <button key={m} type="button" onClick={() => setControls((c) => ({ ...c, labMode: m }))} className={`px-3 py-1 rounded cursor-pointer ${controls.labMode === m ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>
                        {m === 'nacl' ? 'NaCl Solution (Ionic)' : 'Sugar Solution'}
                      </button>
                    ))}
                  </div>
                )}

                {activeId === 'daniell-cell' && (
                  <button type="button" onClick={() => setControls((c) => ({ ...c, labActionActive: c.labActionActive === false }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                    Salt Bridge: {controls.labActionActive !== false ? 'Inserted (1.10V)' : 'Removed (0V)'}
                  </button>
                )}

                {activeId === 'pulse-bp' && (
                  <div className="flex items-center gap-1.5">
                    {(['rest', 'exercise'] as const).map((m) => (
                      <button key={m} type="button" onClick={() => setControls((c) => ({ ...c, labMode: m }))} className={`px-3 py-1 rounded capitalize cursor-pointer ${controls.labMode === m ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>
                        {m === 'rest' ? 'At Rest (72 BPM)' : 'After Exercise (128 BPM)'}
                      </button>
                    ))}
                  </div>
                )}

                {activeId === 'flower-ovary' && (
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-600">Microscope Zoom</span>
                    <VelocitySlider value={Math.round((controls.labParamA ?? 0.5) * 100)} min={0} max={100} step={5} onChange={(v) => setControls((c) => ({ ...c, labParamA: v / 100 }))} formatValue={(v) => `${v}%`} label="Zoom" widthClass="w-28" />
                  </div>
                )}

                {activeId === 'math-mensuration' && (
                  <>
                    <VelocitySlider value={controls.labParamA ?? 2.2} min={0.8} max={3.2} step={0.1} onChange={(v) => setControls((c) => ({ ...c, labParamA: v }))} formatValue={(v) => `l=${v.toFixed(1)}`} label="l" widthClass="w-20" />
                    <VelocitySlider value={controls.labParamB ?? 1.4} min={0.8} max={2.6} step={0.1} onChange={(v) => setControls((c) => ({ ...c, labParamB: v }))} formatValue={(v) => `w=${v.toFixed(1)}`} label="w" widthClass="w-20" />
                    <VelocitySlider value={controls.labParamC ?? 1.0} min={0.5} max={1.7} step={0.1} onChange={(v) => setControls((c) => ({ ...c, labParamC: v }))} formatValue={(v) => `r=${v.toFixed(1)}`} label="r" widthClass="w-20" />
                  </>
                )}

                {activeId === 'bohr' && (
                  <div className="flex flex-wrap gap-1">
                    {BOHR_ELEMENTS.map((el, idx) => (
                      <button key={el.symbol} type="button" onClick={() => setControls((c) => ({ ...c, elementIndex: idx }))} className={`px-2 py-1 rounded text-xs cursor-pointer ${controls.elementIndex === idx ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>
                        {el.symbol}
                      </button>
                    ))}
                  </div>
                )}

                {activeId === 'molecules' && (
                  <div className="flex flex-wrap gap-1">
                    {MOLECULES.map((mol) => (
                      <button key={mol.id} type="button" onClick={() => setControls((c) => ({ ...c, moleculeId: mol.id as MoleculeSpec['id'] }))} className={`px-2 py-1 rounded text-xs cursor-pointer ${controls.moleculeId === mol.id ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>
                        {mol.formula}
                      </button>
                    ))}
                  </div>
                )}

                {activeId === 'titration' && (
                  <>
                    <button type="button" onClick={() => setControls((c) => ({ ...c, tapOpen: !c.tapOpen }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                      Stopcock: {controls.tapOpen ? 'Open' : 'Closed'}
                    </button>
                    <VelocitySlider value={controls.titrationVolume} min={0} max={50} step={0.5} onChange={(v) => setControls((c) => ({ ...c, titrationVolume: v }))} formatValue={(v) => `${v.toFixed(1)}mL`} label="Volume" widthClass="w-28" />
                  </>
                )}

                {(activeId === 'plant-cell' || activeId === 'animal-cell') && (
                  <button type="button" onClick={() => setControls((c) => ({ ...c, showCutaway: c.showCutaway === false }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                    View: {controls.showCutaway !== false ? 'Cutaway' : 'Full Membrane'}
                  </button>
                )}

                {activeId === 'heart' && (
                  <>
                    <VelocitySlider value={controls.heartBpm ?? 72} min={45} max={150} step={1} onChange={(v) => setControls((c) => ({ ...c, heartBpm: v }))} formatValue={(v) => `${v} BPM`} label="BPM" widthClass="w-28" />
                    <button type="button" onClick={() => setControls((c) => ({ ...c, showCutaway: c.showCutaway === false }))} className="px-3 py-1 rounded bg-neutral-900 text-white cursor-pointer">
                      {controls.showCutaway !== false ? 'Cutaway ON' : 'Outer Wall ON'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
