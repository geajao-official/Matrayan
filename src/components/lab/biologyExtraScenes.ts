import * as THREE from 'three';
import { BuiltLabScene, makeFloorGrid, makeGaugeTexture } from './LabSceneBuilders';

function makeGlassMat() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    transmission: 0.85,
    thickness: 0.12,
    transparent: true,
    opacity: 0.45,
  });
}

/** 1. Flower Ovary Transverse Section (Hibiscus/Datura: 5 carpels, axile placentation) */
export function buildFlowerOvaryScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(7, 5));

  const root = new THREE.Group();
  root.position.set(0, 1.35, 0);
  group.add(root);

  // Outer ovary wall
  const outerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 0.55, 36),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 })
  );
  outerWall.rotation.x = Math.PI / 2;
  root.add(outerWall);

  // Central placenta column
  const placenta = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.62, 20),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.45 })
  );
  placenta.rotation.x = Math.PI / 2;
  root.add(placenta);

  // 5 Carpels (locules + septa + paired ovules)
  const sepMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.5 });
  const locMat = new THREE.MeshStandardMaterial({ color: 0xdcfce7, roughness: 0.6 });
  const ovuleMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.3 });

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const septum = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.6), sepMat);
    septum.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
    septum.rotation.z = a;
    root.add(septum);

    const midA = a + Math.PI / 5;
    const loc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.58, 20), locMat);
    loc.rotation.x = Math.PI / 2;
    loc.position.set(Math.cos(midA) * 0.88, Math.sin(midA) * 0.88, 0);
    root.add(loc);

    [-0.14, 0.14].forEach((offset) => {
      const ovA = midA + offset;
      const ov = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), ovuleMat);
      ov.position.set(Math.cos(ovA) * 0.66, Math.sin(ovA) * 0.66, 0.32);
      root.add(ov);
    });
  }

  return {
    group,
    cameraPos: [0, 1.8, 4.9],
    cameraTarget: [0, 1.35, 0],
    update: (_elapsed, dt, state) => {
      if (state.isPlaying && state.labActionActive !== false) {
        root.rotation.z += dt * 0.28;
      }
      const zoomScale = 0.85 + THREE.MathUtils.clamp(state.labParamA ?? 0.5, 0, 1) * 0.45;
      root.scale.setScalar(zoomScale);
    },
  };
}

/** 2. Osmosis (potato cup) & Ascent of Sap (Peperomia stem with safranin) */
export function buildOsmosisSapScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 5));

  const glassMat = makeGlassMat();

  // Left: Potato Osmoscope Beaker
  const bL = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.45, 28, 1, true), glassMat);
  bL.position.set(-1.45, 0.78, 0);
  group.add(bL);
  const waterL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.88, 0.82, 24),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 })
  );
  waterL.position.set(-1.45, 0.46, 0);
  group.add(waterL);

  const potato = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.52, 0.95, 24),
    new THREE.MeshStandardMaterial({ color: 0xd9a760, roughness: 0.85 })
  );
  potato.position.set(-1.45, 0.56, 0);
  group.add(potato);

  const sugarSol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.4, 20),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, transparent: true, opacity: 0.85 })
  );
  sugarSol.position.set(-1.45, 0.92, 0);
  group.add(sugarSol);

  // Right: Peperomia stem in safranin dye beaker
  const bR = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.35, 28, 1, true), glassMat);
  bR.position.set(1.45, 0.72, 0);
  group.add(bR);
  const dye = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.78, 24),
    new THREE.MeshStandardMaterial({ color: 0xec4899, transparent: true, opacity: 0.65 })
  );
  dye.position.set(1.45, 0.44, 0);
  group.add(dye);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 2.35, 16),
    new THREE.MeshStandardMaterial({ color: 0x86efac, transparent: true, opacity: 0.62 })
  );
  stem.position.set(1.45, 1.5, 0);
  group.add(stem);

  const xylemDye = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 1, 12),
    new THREE.MeshBasicMaterial({ color: 0xdb2777 })
  );
  xylemDye.position.set(1.45, 0.8, 0);
  group.add(xylemDye);

  [-0.36, 0.36].forEach((dx, i) => {
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 })
    );
    leaf.scale.set(1.4, 0.18, 0.9);
    leaf.position.set(1.45 + dx, 2.52 + i * 0.15, 0);
    leaf.rotation.z = dx > 0 ? -0.3 : 0.3;
    group.add(leaf);
  });

  return {
    group,
    cameraPos: [0, 2.2, 6.0],
    cameraTarget: [0, 1.25, 0],
    update: (_elapsed, _dt, state) => {
      const p = THREE.MathUtils.clamp(state.labParamA ?? 0.55, 0, 1);
      sugarSol.scale.y = 0.55 + p * 1.15;
      sugarSol.position.y = 0.78 + p * 0.28;

      const dyeH = 0.4 + p * 2.1;
      xylemDye.scale.y = dyeH;
      xylemDye.position.y = 0.42 + dyeH / 2;
    },
  };
}

/** 3. Transpiration: potted plant under bell jar with condensing droplets */
export function buildTranspirationScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const glassMat = makeGlassMat();

  // Clay pot
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.38, 0.72, 24),
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.8 })
  );
  pot.position.y = 0.38;
  group.add(pot);

  // Plant stem & leaves
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.35, 12),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 })
  );
  stem.position.y = 1.25;
  group.add(stem);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), leafMat);
    leaf.scale.set(1.3, 0.16, 0.8);
    leaf.position.set(Math.cos(a) * 0.48, 1.48 + (i % 2) * 0.32, Math.sin(a) * 0.48);
    leaf.rotation.y = -a;
    group.add(leaf);
  }

  // Bell jar covering plant
  const jarBody = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 2.3, 32, 1, true), glassMat);
  jarBody.position.y = 1.15;
  group.add(jarBody);
  const jarDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    glassMat
  );
  jarDome.position.y = 2.3;
  group.add(jarDome);

  // Condensing water droplets on inner wall
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + (i % 3) * 0.25;
    const d = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    d.position.set(Math.cos(a) * 1.12, 0.9 + (i % 5) * 0.38, Math.sin(a) * 1.12);
    group.add(d);
    drops.push(d);
  }

  return {
    group,
    cameraPos: [0, 2.4, 5.8],
    cameraTarget: [0, 1.5, 0],
    update: (_elapsed, _dt, state) => {
      const sunlight = THREE.MathUtils.clamp(state.labParamA ?? 0.65, 0, 1);
      drops.forEach((d, idx) => {
        const show = idx / drops.length < sunlight;
        d.visible = show;
        d.scale.setScalar(0.65 + sunlight * 0.65);
      });
    },
  };
}

/** 4. Respiration & Heat: germinating gram seeds vs boiled control in thermos flasks */
export function buildRespirationHeatScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 5));

  const makeThermos = (x: number, seedColor: number, gaugeLabel: string) => {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.85, 28),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.35 })
    );
    body.position.set(x, 0.95, 0);
    group.add(body);

    const seeds = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.72, 20),
      new THREE.MeshStandardMaterial({ color: seedColor, roughness: 0.8 })
    );
    seeds.position.set(x, 0.78, 0.25);
    group.add(seeds);

    const merc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1, 12),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 })
    );
    merc.position.set(x, 2.1, 0);
    group.add(merc);

    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 1.75, 14),
      makeGlassMat()
    );
    tube.position.set(x, 2.65, 0);
    group.add(tube);

    const gauge = makeGaugeTexture(gaugeLabel, '°C', seedColor === 0x65a30d ? '#16a34a' : '#64748b');
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72), new THREE.MeshBasicMaterial({ map: gauge.texture }));
    face.position.set(x, 1.0, 0.78);
    group.add(face);

    return { merc, gauge };
  };

  const live = makeThermos(-1.55, 0x65a30d, 'LIVE');
  const boiled = makeThermos(1.55, 0x9ca3af, 'BOILED');
  let lastP = -1;

  return {
    group,
    cameraPos: [0, 2.3, 5.8],
    cameraTarget: [0, 1.5, 0],
    update: (_elapsed, _dt, state) => {
      const hours = THREE.MathUtils.clamp(state.labParamA ?? 0.5, 0, 1);
      const tLive = 25 + hours * 12;
      const tBoiled = 25;

      const hLive = 0.5 + (tLive - 20) * 0.055;
      live.merc.scale.y = hLive;
      live.merc.position.y = 1.85 + hLive / 2;

      const hBoiled = 0.5 + (tBoiled - 20) * 0.055;
      boiled.merc.scale.y = hBoiled;
      boiled.merc.position.y = 1.85 + hBoiled / 2;

      if (Math.abs(lastP - hours) > 0.01) {
        live.gauge.draw(tLive, 45);
        boiled.gauge.draw(tBoiled, 45);
        lastP = hours;
      }
    },
    dispose: () => {
      live.gauge.texture.dispose();
      boiled.gauge.texture.dispose();
    },
  };
}

/** 5. Exhaled Gas: blowing breath through straw into lime water */
export function buildExhaledGasScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 5));

  const glassMat = makeGlassMat();

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.1, 28, 1, true), glassMat);
  tube.position.set(0, 1.15, 0);
  group.add(tube);

  const limeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.35, roughness: 0.2 });
  const lime = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 1.25, 24), limeMat);
  lime.position.set(0, 0.72, 0);
  group.add(lime);

  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.6, 14),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
  );
  straw.position.set(0, 1.75, 0);
  group.add(straw);

  const bubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    b.position.set((Math.random() - 0.5) * 0.45, 0.25 + (i % 6) * 0.16, (Math.random() - 0.5) * 0.45);
    group.add(b);
    bubbles.push(b);
  }

  return {
    group,
    cameraPos: [0, 2.0, 4.9],
    cameraTarget: [0, 1.25, 0],
    update: (_elapsed, dt, state) => {
      const exhaled = THREE.MathUtils.clamp(state.labParamA ?? 0.45, 0, 1);
      limeMat.opacity = 0.22 + exhaled * 0.74;
      bubbles.forEach((b) => {
        b.visible = exhaled > 0.05;
        if (b.visible && state.isPlaying) {
          b.position.y += dt * (0.7 + exhaled * 1.1);
          if (b.position.y > 1.32) b.position.y = 0.22;
        }
      });
    },
  };
}

/** 6. Geotropism: roots curve downward (+geo) and shoots curve upward (-geo) */
export function buildGeotropismScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 5));

  const jar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.1, 32, 1, true), makeGlassMat());
  jar.position.y = 1.1;
  group.add(jar);

  const cotton = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.32, 0.6, 24),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 })
  );
  cotton.position.y = 1.1;
  group.add(cotton);

  const seedGroup = new THREE.Group();
  seedGroup.position.set(0, 1.1, 0);
  const seed = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.7 })
  );
  seed.scale.set(1.2, 0.9, 0.9);
  seedGroup.add(seed);

  const rootMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.09, 1.0, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
  );
  const shootMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.05, 1.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 })
  );
  seedGroup.add(rootMesh, shootMesh);
  group.add(seedGroup);

  return {
    group,
    cameraPos: [0, 2.0, 5.2],
    cameraTarget: [0, 1.2, 0],
    update: (_elapsed, _dt, state) => {
      const days = THREE.MathUtils.clamp(state.labParamA ?? 0.65, 0, 1);
      // Root always bends down (-Y), shoot always bends up (+Y)
      const rLen = 0.25 + days * 0.85;
      rootMesh.scale.y = rLen;
      rootMesh.position.set(0.25 * (1 - days), -rLen / 2 - 0.15, 0);
      rootMesh.rotation.z = THREE.MathUtils.lerp(0.85, 0.05, days);

      const sLen = 0.25 + days * 0.9;
      shootMesh.scale.y = sLen;
      shootMesh.position.set(-0.22 * (1 - days), sLen / 2 + 0.15, 0);
      shootMesh.rotation.z = THREE.MathUtils.lerp(0.75, -0.05, days);
    },
  };
}

/** 7. Pulse & Blood Pressure: Sphygmomanometer comparing Rest vs Exercise */
export function buildPulseBpScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 5));

  // Arm model with cuff
  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.36, 4.2, 24),
    new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.65 })
  );
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0, 1.1, 0);
  group.add(arm);

  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.25, 28),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 })
  );
  cuff.rotation.z = Math.PI / 2;
  cuff.position.set(-0.4, 1.1, 0);
  group.add(cuff);

  const bpGauge = makeGaugeTexture('SYSTOLIC', 'mmHg', '#dc2626');
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.98, 0.45), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  box.position.set(0, 2.35, -0.35);
  group.add(box);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.82), new THREE.MeshBasicMaterial({ map: bpGauge.texture }));
  face.position.set(0, 2.35, -0.11);
  group.add(face);

  let lastSys = -1;

  return {
    group,
    cameraPos: [0, 2.3, 5.4],
    cameraTarget: [0, 1.5, 0],
    update: (elapsed, _dt, state) => {
      const exercise = state.labMode === 'exercise';
      const bpm = exercise ? 128 : 72;
      const sys = exercise ? 148 : 118;

      const pulseScale = 1 + Math.max(0, Math.sin(elapsed * (bpm / 60) * Math.PI * 2)) * 0.06;
      cuff.scale.set(pulseScale, 1, pulseScale);

      if (lastSys !== sys) {
        bpGauge.draw(sys, 180);
        lastSys = sys;
      }
    },
    dispose: () => {
      bpGauge.texture.dispose();
    },
  };
}
