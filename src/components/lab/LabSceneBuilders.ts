import * as THREE from 'three';
import { BOHR_ELEMENTS, MOLECULES, MoleculeSpec } from './labExperiments';

export interface LabControlState {
  isPlaying: boolean;
  // Pendulum
  pendulumLength: number; // 0.5 - 2.5 m
  gravity: number; // m/s^2
  releaseAngleDeg: number; // 5 - 45 deg
  // Ohm's law circuit
  voltage: number; // 1 - 12 V
  resistance: number; // 2 - 20 ohm
  switchClosed: boolean;
  // Prism
  incidenceDeg: number; // 25 - 65
  refractiveIndex: number; // 1.35 - 1.75
  // Bohr
  elementIndex: number;
  atomSpeed: number;
  // Molecules
  moleculeId: MoleculeSpec['id'];
  autoRotate: boolean;
  // Titration
  titrationVolume: number; // 0 - 50 mL
  tapOpen: boolean;
  // Biology
  heartBpm?: number; // 45 - 150 BPM
  showCutaway?: boolean;
  // Shared extensible slots for additional practical labs
  labParamA?: number;
  labParamB?: number;
  labParamC?: number;
  labMode?: string;
  labActionActive?: boolean;
}

export interface BuiltLabScene {
  group: THREE.Group;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  update: (elapsed: number, dt: number, state: LabControlState) => void;
  dispose?: () => void;
}

export function makeGaugeTexture(label: string, unit: string, accent: string): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  draw: (value: number, maxValue: number) => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 180;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const draw = (value: number, maxValue: number) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 180);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 172);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, 128, 32);

    // Arc scale
    ctx.beginPath();
    ctx.arc(128, 132, 74, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.stroke();

    const ratio = Math.max(0, Math.min(1, value / maxValue));
    const angle = Math.PI * (1.15 + ratio * 0.7);
    ctx.beginPath();
    ctx.moveTo(128, 132);
    ctx.lineTo(128 + Math.cos(angle) * 66, 132 + Math.sin(angle) * 66);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(128, 132, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`${value.toFixed(2)} ${unit}`, 128, 166);
    texture.needsUpdate = true;
  };

  draw(0, 1);
  return { canvas, texture, draw };
}

export function makeFloorGrid(width = 10, depth = 10): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.16, depth),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78, metalness: 0.04 })
  );
  base.position.y = -0.08;
  base.receiveShadow = true;
  g.add(base);

  const grid = new THREE.GridHelper(width, 20, 0x94a3b8, 0xcbd5e1);
  grid.position.y = 0.004;
  g.add(grid);
  return g;
}

/** 1. PHYSICS: Simple Pendulum (T = 2π√(L/g)) */
export function buildPendulumScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 7));

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.28 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.22 });
  const stringMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.1 });

  // Stand Base
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 1.5), baseMat);
  standBase.position.set(0, 0.09, -0.55);
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  group.add(standBase);

  // Vertical Steel Rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 24), steelMat);
  rod.position.set(-0.95, 2.0, -0.55);
  rod.castShadow = true;
  group.add(rod);

  // Horizontal Cross-Arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.12), steelMat);
  arm.position.set(-0.4, 3.8, -0.25);
  arm.castShadow = true;
  group.add(arm);

  // Clamp Collar
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), brassMat);
  clamp.position.set(-0.95, 3.8, -0.55);
  clamp.castShadow = true;
  group.add(clamp);

  // Protractor Arc at Pivot
  const arcGeo = new THREE.RingGeometry(0.55, 0.66, 32, 1, Math.PI * 1.15, Math.PI * 0.7);
  const arc = new THREE.Mesh(
    arcGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      side: THREE.DoubleSide,
    })
  );
  arc.position.set(0, 3.74, -0.02);
  group.add(arc);

  // Pivot Group
  const pivot = new THREE.Group();
  pivot.position.set(0, 3.74, 0);
  group.add(pivot);

  const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 20), brassMat);
  pivotPin.rotation.x = Math.PI / 2;
  pivot.add(pivotPin);

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 10), stringMat);
  cord.castShadow = true;
  pivot.add(cord);

  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 32), brassMat);
  bob.castShadow = true;
  bob.receiveShadow = true;
  pivot.add(bob);

  // Ground equilibrium marker
  const marker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.02, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
  );
  marker.position.set(0, 0.01, 0);
  group.add(marker);

  let phase = 0;

  return {
    group,
    cameraPos: [0, 2.7, 6.4],
    cameraTarget: [0, 1.9, 0],
    update: (_elapsed, dt, state) => {
      const visualLen = 0.9 + (state.pendulumLength - 0.5) * 1.1; // 0.9..3.1
      cord.scale.set(1, visualLen, 1);
      cord.position.set(0, -visualLen / 2, 0);
      bob.position.set(0, -visualLen, 0);

      const omega = Math.sqrt(state.gravity / Math.max(0.2, state.pendulumLength));
      if (state.isPlaying) {
        phase += dt * omega;
      }
      const maxRad = THREE.MathUtils.degToRad(state.releaseAngleDeg);
      pivot.rotation.z = maxRad * Math.cos(phase);
    },
  };
}

/** 2. PHYSICS: Ohm's Law DC Circuit (V = IR) */
export function buildCircuitScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 7));

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.18, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.08 })
  );
  board.position.y = 0.09;
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);

  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.85, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.35 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.1 });

  // Battery Pack (bottom left)
  const battery = new THREE.Group();
  battery.position.set(-1.75, 0.18, 0.95);
  const battBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.72), darkMat);
  battBody.position.y = 0.325;
  battBody.castShadow = true;
  battery.add(battBody);
  const posPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 16), redMat);
  posPost.position.set(0.32, 0.72, 0);
  battery.add(posPost);
  const negPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 16), copperMat);
  negPost.position.set(-0.32, 0.72, 0);
  battery.add(negPost);
  group.add(battery);

  // Knife Switch (bottom right)
  const switchBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.45), darkMat);
  switchBase.position.set(1.4, 0.24, 1.1);
  group.add(switchBase);
  const switchPivot = new THREE.Group();
  switchPivot.position.set(1.05, 0.34, 1.1);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.06), copperMat);
  blade.position.x = 0.35;
  switchPivot.add(blade);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.22, 12), redMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 0.8;
  switchPivot.add(handle);
  group.add(switchPivot);

  // Resistor (top left) with ceramic body and bands
  const resistor = new THREE.Group();
  resistor.position.set(-0.9, 0.42, -1.05);
  const resBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 1.1, 24),
    new THREE.MeshStandardMaterial({ color: 0xe7d3b0, roughness: 0.75 })
  );
  resBody.rotation.z = Math.PI / 2;
  resBody.castShadow = true;
  resistor.add(resBody);
  [0xb91c1c, 0x16a34a, 0xd97706].forEach((clr, idx) => {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.205, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: clr, roughness: 0.4 })
    );
    band.rotation.z = Math.PI / 2;
    band.position.x = -0.25 + idx * 0.25;
    resistor.add(band);
  });
  group.add(resistor);

  // Light Bulb (top right)
  const bulbHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.24, 24), darkMat);
  bulbHolder.position.set(1.55, 0.3, -1.05);
  group.add(bulbHolder);

  const filamentMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffb703,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const filament = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 10, 20, Math.PI), filamentMat);
  filament.position.set(1.55, 0.7, -1.05);
  group.add(filament);

  const bulbGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 28, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0,
      transmission: 0.85,
      thickness: 0.2,
      ior: 1.48,
      transparent: true,
      opacity: 0.55,
    })
  );
  bulbGlass.position.set(1.55, 0.76, -1.05);
  group.add(bulbGlass);

  const bulbLight = new THREE.PointLight(0xffb703, 0, 5);
  bulbLight.position.set(1.55, 1.0, -1.05);
  group.add(bulbLight);

  // Live Analog Ammeter & Voltmeter
  const ammeter = makeGaugeTexture('AMMETER', 'A', '#2563eb');
  const ammeterBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.82, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
  );
  ammeterBox.position.set(0.35, 0.6, -1.05);
  group.add(ammeterBox);
  const ammeterFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.68),
    new THREE.MeshBasicMaterial({ map: ammeter.texture })
  );
  ammeterFace.position.set(0.35, 0.62, -0.795);
  group.add(ammeterFace);

  const voltmeter = makeGaugeTexture('VOLTMETER', 'V', '#dc2626');
  const voltBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.82, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
  );
  voltBox.position.set(-0.2, 0.6, 0.95);
  group.add(voltBox);
  const voltFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.68),
    new THREE.MeshBasicMaterial({ map: voltmeter.texture })
  );
  voltFace.position.set(-0.2, 0.62, 1.205);
  group.add(voltFace);

  // Closed rectangular wire loop path for wires & animated electron drift
  const wirePoints = [
    new THREE.Vector3(-2.1, 0.42, 0.95),
    new THREE.Vector3(-2.1, 0.42, -1.05),
    new THREE.Vector3(1.55, 0.42, -1.05),
    new THREE.Vector3(2.15, 0.42, -1.05),
    new THREE.Vector3(2.15, 0.42, 1.1),
    new THREE.Vector3(-1.43, 0.42, 1.1),
  ];
  const wireCurve = new THREE.CatmullRomCurve3(wirePoints, true, 'catmullrom', 0.08);
  const wireMesh = new THREE.Mesh(
    new THREE.TubeGeometry(wireCurve, 90, 0.045, 12, true),
    copperMat
  );
  wireMesh.castShadow = true;
  group.add(wireMesh);

  // Electron drift spheres
  const electrons: THREE.Mesh[] = [];
  const eGeo = new THREE.SphereGeometry(0.065, 12, 12);
  const eMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  for (let i = 0; i < 16; i++) {
    const e = new THREE.Mesh(eGeo, eMat);
    group.add(e);
    electrons.push(e);
  }

  let drift = 0;
  let lastDrawV = -1;
  let lastDrawI = -1;

  return {
    group,
    cameraPos: [0.3, 4.1, 5.4],
    cameraTarget: [0, 0.45, 0],
    update: (_elapsed, dt, state) => {
      const current = state.switchClosed ? state.voltage / Math.max(0.5, state.resistance) : 0;
      switchPivot.rotation.z = THREE.MathUtils.lerp(
        switchPivot.rotation.z,
        state.switchClosed ? 0 : 0.65,
        Math.min(1, dt * 8)
      );

      const brightness = Math.min(1, current / 2.2);
      filamentMat.emissiveIntensity = brightness * 3.8;
      bulbLight.intensity = brightness * 4.5;

      if (state.switchClosed && state.isPlaying && dt > 0) {
        drift = (((drift + dt * (0.04 + current * 0.09)) % 1) + 1) % 1;
      }

      electrons.forEach((e, idx) => {
        const raw = drift + idx / electrons.length;
        const t = THREE.MathUtils.clamp(((raw % 1) + 1) % 1, 0, 0.9999);
        wireCurve.getPointAt(t, e.position);
        e.visible = state.switchClosed;
      });

      if (Math.abs(lastDrawV - state.voltage) > 0.01 || Math.abs(lastDrawI - current) > 0.01) {
        ammeter.draw(current, 6);
        voltmeter.draw(state.switchClosed ? state.voltage : 0, 12);
        lastDrawV = state.voltage;
        lastDrawI = current;
      }
    },
    dispose: () => {
      ammeter.texture.dispose();
      voltmeter.texture.dispose();
    },
  };
}

/** 3. PHYSICS: Prism Light Dispersion */
export function buildPrismScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(10, 6));

  // Optical bench
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.28, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.4 })
  );
  bench.position.y = 0.14;
  bench.receiveShadow = true;
  group.add(bench);

  // Light source lamp
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.9, 1.15, 0);
  const lampStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 1.0, 16),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 })
  );
  lampStand.position.y = -0.5;
  lampGroup.add(lampStand);
  const lampBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.72, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 })
  );
  lampBody.rotation.z = Math.PI / 2;
  lampGroup.add(lampBody);
  const aperture = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 20),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb })
  );
  aperture.position.x = 0.37;
  aperture.rotation.y = Math.PI / 2;
  lampGroup.add(aperture);
  group.add(lampGroup);

  // Equilateral Glass Prism
  const prismShape = new THREE.Shape();
  const r = 1.0;
  prismShape.moveTo(0, r);
  prismShape.lineTo(-r * 0.866, -r * 0.5);
  prismShape.lineTo(r * 0.866, -r * 0.5);
  prismShape.closePath();

  const prismGeo = new THREE.ExtrudeGeometry(prismShape, {
    depth: 1.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  prismGeo.translate(0, 0, -0.55);

  const prismPivot = new THREE.Group();
  prismPivot.position.set(0, 1.15, 0);
  const prismMesh = new THREE.Mesh(
    prismGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.04,
      metalness: 0,
      transmission: 0.9,
      thickness: 1.0,
      ior: 1.52,
      transparent: true,
      opacity: 0.72,
    })
  );
  prismPivot.add(prismMesh);
  group.add(prismPivot);

  // White screen on right
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 2.2, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 })
  );
  screen.position.set(3.2, 1.25, 0);
  screen.castShadow = true;
  screen.receiveShadow = true;
  group.add(screen);

  // Incoming white ray
  const incomingRay = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 2.7, 12),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.9 })
  );
  incomingRay.rotation.z = Math.PI / 2;
  incomingRay.position.set(-1.35, 1.15, 0);
  group.add(incomingRay);

  // Spectrum rays (VIBGYOR)
  const spectrumColors = [0xef4444, 0xf97316, 0xeab308, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x8b5cf6];
  const spectrumMeshes = spectrumColors.map((clr) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.045, 3.2, 10),
      new THREE.MeshBasicMaterial({ color: clr, transparent: true, opacity: 0.85 })
    );
    group.add(m);
    return m;
  });

  const spots = spectrumColors.map((clr) => {
    const s = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.16, 0.92),
      new THREE.MeshBasicMaterial({ color: clr })
    );
    group.add(s);
    return s;
  });

  return {
    group,
    cameraPos: [0.1, 2.4, 6.2],
    cameraTarget: [0.3, 1.1, 0],
    update: (_elapsed, _dt, state) => {
      prismPivot.rotation.z = THREE.MathUtils.degToRad((state.incidenceDeg - 45) * 0.45);
      const dispersion = (state.refractiveIndex - 1.2) * 1.15;

      spectrumMeshes.forEach((ray, idx) => {
        const spreadAngle = -0.08 - idx * 0.055 * dispersion - (state.incidenceDeg - 45) * 0.004;
        const startX = 0.25;
        const startY = 1.12;
        const endX = 3.13;
        const endY = startY + Math.tan(spreadAngle) * (endX - startX);
        const dx = endX - startX;
        const dy = endY - startY;
        const len = Math.hypot(dx, dy);

        ray.position.set((startX + endX) / 2, (startY + endY) / 2, 0);
        ray.scale.set(1, len / 3.2, 1);
        ray.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;

        spots[idx].position.set(3.12, THREE.MathUtils.clamp(endY, 0.25, 2.25), 0);
      });
    },
  };
}

/** 4. CHEMISTRY: Bohr Atomic Model */
export function buildBohrScene(): BuiltLabScene {
  const group = new THREE.Group();
  const atomRoot = new THREE.Group();
  atomRoot.position.y = 0;
  group.add(atomRoot);

  let builtIndex = -1;
  let electronOrbits: { pivot: THREE.Group; speed: number }[] = [];

  const protonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.2 });
  const neutronMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.25 });
  const electronMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.5 });

  const rebuildAtom = (index: number) => {
    while (atomRoot.children.length > 0) {
      atomRoot.remove(atomRoot.children[0]);
    }
    electronOrbits = [];
    const el = BOHR_ELEMENTS[index] || BOHR_ELEMENTS[2];

    // Nucleus cluster
    const total = Math.min(24, el.atomicNumber + el.neutrons);
    const nGeo = new THREE.SphereGeometry(0.16, 16, 16);
    for (let i = 0; i < total; i++) {
      const m = new THREE.Mesh(nGeo, i < Math.min(12, el.atomicNumber) ? protonMat : neutronMat);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / Math.max(1, total));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dist = total === 1 ? 0 : 0.22 + (i % 2) * 0.08;
      m.position.set(
        dist * Math.sin(phi) * Math.cos(theta),
        dist * Math.sin(phi) * Math.sin(theta),
        dist * Math.cos(phi)
      );
      atomRoot.add(m);
    }

    // Electron Shells (K, L, M, N)
    const eGeo = new THREE.SphereGeometry(0.12, 18, 18);
    el.shells.forEach((count, sIdx) => {
      const radius = 1.05 + sIdx * 0.62;
      const shellTilt = new THREE.Group();
      shellTilt.rotation.set(
        0.22 * (sIdx % 2 === 0 ? 1 : -1),
        0.15 * sIdx,
        0.08 * (sIdx - 1)
      );
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.02, 12, 72), ringMat);
      ring.rotation.x = Math.PI / 2;
      shellTilt.add(ring);

      const spin = new THREE.Group();
      for (let e = 0; e < count; e++) {
        const ang = (e / count) * Math.PI * 2;
        const sphere = new THREE.Mesh(eGeo, electronMat);
        sphere.position.set(Math.cos(ang) * radius, 0, Math.sin(ang) * radius);
        spin.add(sphere);
      }
      shellTilt.add(spin);
      atomRoot.add(shellTilt);
      electronOrbits.push({ pivot: spin, speed: 1.5 / (1 + sIdx * 0.45) });
    });

    builtIndex = index;
  };

  return {
    group,
    cameraPos: [0, 2.5, 6.2],
    cameraTarget: [0, 0, 0],
    update: (_elapsed, dt, state) => {
      if (builtIndex !== state.elementIndex) {
        rebuildAtom(state.elementIndex);
      }
      if (state.isPlaying) {
        electronOrbits.forEach((o) => {
          o.pivot.rotation.y += dt * o.speed * state.atomSpeed;
        });
      }
    },
  };
}

/** 5. CHEMISTRY: 3D Molecular Structures */
export function buildMoleculeScene(): BuiltLabScene {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  let currentId = '';

  const rebuildMolecule = (id: MoleculeSpec['id']) => {
    while (root.children.length > 0) {
      root.remove(root.children[0]);
    }
    const spec = MOLECULES.find((m) => m.id === id) || MOLECULES[0];

    spec.atoms.forEach((a) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(a.radius, 32, 32),
        new THREE.MeshStandardMaterial({ color: a.color, roughness: 0.28, metalness: 0.15 })
      );
      m.position.set(...a.pos);
      m.castShadow = true;
      root.add(m);
    });

    const bondMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.45 });
    spec.bonds.forEach(([ia, ib, order]) => {
      const pA = new THREE.Vector3(...spec.atoms[ia].pos);
      const pB = new THREE.Vector3(...spec.atoms[ib].pos);
      const diff = new THREE.Vector3().subVectors(pB, pA);
      const len = diff.length();
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        diff.clone().normalize()
      );

      for (let o = 0; o < order; o++) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 16), bondMat);
        cyl.position.copy(mid);
        cyl.quaternion.copy(quat);
        if (order === 2) {
          cyl.position.z += (o === 0 ? -1 : 1) * 0.095;
        }
        root.add(cyl);
      }
    });

    currentId = id;
  };

  return {
    group,
    cameraPos: [0, 1.4, 4.4],
    cameraTarget: [0, 0.1, 0],
    update: (_elapsed, dt, state) => {
      if (currentId !== state.moleculeId) {
        rebuildMolecule(state.moleculeId);
      }
      if (state.autoRotate && state.isPlaying) {
        root.rotation.y += dt * 0.6;
      }
    },
  };
}

/** 6. CHEMISTRY: Acid-Base Titration Lab Bench */
export function buildTitrationScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.3 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.86,
    thickness: 0.12,
    ior: 1.5,
    transparent: true,
    opacity: 0.55,
  });

  // Base Plate
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.16, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 })
  );
  plate.position.y = 0.08;
  plate.receiveShadow = true;
  group.add(plate);

  // Vertical Stand Rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 20), standMat);
  rod.position.set(-0.75, 2.1, -0.3);
  rod.castShadow = true;
  group.add(rod);

  // Clamp Arm
  const clampArm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.1), standMat);
  clampArm.position.set(-0.35, 3.0, -0.15);
  group.add(clampArm);

  // Burette Glass Tube
  const burette = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.2, 24), glassMat);
  burette.position.set(0, 2.9, 0);
  group.add(burette);

  // Burette Titrant Liquid
  const buretteLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.2,
    transparent: true,
    opacity: 0.82,
  });
  const buretteLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.0, 20), buretteLiquidMat);
  buretteLiquid.position.set(0, 2.9, 0);
  group.add(buretteLiquid);

  // Burette Tip + Stopcock
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.015, 0.35, 16), glassMat);
  tip.position.set(0, 1.63, 0);
  group.add(tip);

  const stopcock = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.07, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
  );
  stopcock.position.set(0, 1.82, 0);
  group.add(stopcock);

  // Conical Erlenmeyer Flask
  const flaskBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.72, 1.05, 32), glassMat);
  flaskBody.position.set(0, 0.68, 0);
  group.add(flaskBody);
  const flaskNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.35, 24), glassMat);
  flaskNeck.position.set(0, 1.32, 0);
  group.add(flaskNeck);

  // Flask Liquid (color shifts cleanly around 25 mL equivalence point!)
  const flaskLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.18,
    transparent: true,
    opacity: 0.85,
  });
  const flaskLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.66, 0.56, 32), flaskLiquidMat);
  flaskLiquid.position.set(0, 0.45, 0);
  group.add(flaskLiquid);

  // Animated falling droplets
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.15 })
  );
  drop.position.set(0, 1.4, 0);
  drop.visible = false;
  group.add(drop);

  let dropY = 1.45;
  const colorless = new THREE.Color(0xf1f5f9);
  const palePink = new THREE.Color(0xf9a8d4);
  const magenta = new THREE.Color(0xdb2777);

  return {
    group,
    cameraPos: [0.3, 2.3, 5.2],
    cameraTarget: [0, 1.7, 0],
    update: (_elapsed, dt, state) => {
      // Burette liquid drains as volume added rises (0..50 mL)
      const remainRatio = Math.max(0.05, 1 - state.titrationVolume / 50);
      buretteLiquid.scale.y = remainRatio;
      buretteLiquid.position.y = 1.9 + remainRatio * 1.0;

      // Flask liquid rises slightly
      const addRatio = state.titrationVolume / 50;
      flaskLiquid.scale.y = 0.8 + addRatio * 0.45;
      flaskLiquid.position.y = 0.18 + (0.56 * flaskLiquid.scale.y) / 2;

      // Phenolphthalein color curve around equivalence point (25 mL)
      if (state.titrationVolume < 23.5) {
        flaskLiquidMat.color.copy(colorless);
      } else if (state.titrationVolume < 26.5) {
        const t = (state.titrationVolume - 23.5) / 3.0;
        flaskLiquidMat.color.copy(colorless).lerp(palePink, t);
      } else {
        const t = Math.min(1, (state.titrationVolume - 26.5) / 8.0);
        flaskLiquidMat.color.copy(palePink).lerp(magenta, t);
      }

      // Stopcock rotation
      stopcock.rotation.x = state.tapOpen ? Math.PI / 2 : 0;

      // Droplet animation
      if (state.tapOpen && state.titrationVolume < 50) {
        drop.visible = true;
        dropY -= dt * 3.4;
        if (dropY < 0.72) dropY = 1.48;
        drop.position.y = dropY;
      } else {
        drop.visible = false;
      }
    },
  };
}
