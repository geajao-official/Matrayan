import * as THREE from 'three';
import { BuiltLabScene, makeFloorGrid, makeGaugeTexture } from './LabSceneBuilders';

function makeGlassMat() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.06,
    metalness: 0,
    transmission: 0.86,
    thickness: 0.12,
    ior: 1.5,
    transparent: true,
    opacity: 0.5,
  });
}

/** 1. Diffusion Rate: KMnO4 spreading in Cold, Warm, and Hot water */
export function buildDiffusionScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 5));

  const glassMat = makeGlassMat();
  const temps = [
    { x: -2.2, color: 0xbae6fd, rate: 0.35 }, // Cold
    { x: 0, color: 0xddd6fe, rate: 0.95 },    // Warm
    { x: 2.2, color: 0xfbcfe8, rate: 2.0 },    // Hot
  ];

  const particles: { mesh: THREE.Mesh; basePos: THREE.Vector3; speed: number; angle: number; radius: number }[] = [];

  temps.forEach((t) => {
    const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.55, 28, 1, true), glassMat);
    beaker.position.set(t.x, 0.82, 0);
    group.add(beaker);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.71, 0.71, 1.25, 24),
      new THREE.MeshStandardMaterial({ color: t.color, transparent: true, opacity: 0.45, roughness: 0.18 })
    );
    water.position.set(t.x, 0.68, 0);
    group.add(water);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14),
      new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.35 })
    );
    crystal.position.set(t.x, 0.16, 0);
    group.add(crystal);

    for (let i = 0; i < 22; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.78 })
      );
      const basePos = new THREE.Vector3(t.x, 0.18, 0);
      p.position.copy(basePos);
      group.add(p);
      particles.push({
        mesh: p,
        basePos,
        speed: t.rate * (0.65 + Math.random() * 0.6),
        angle: (i / 22) * Math.PI * 2 + Math.random(),
        radius: 0.15 + Math.random() * 0.48,
      });
    }
  });

  let simTime = 0;

  return {
    group,
    cameraPos: [0, 2.3, 6.2],
    cameraTarget: [0, 0.85, 0],
    update: (_elapsed, dt, state) => {
      const tempBoost = 0.5 + (state.labParamA ?? 0.5);
      if (state.isPlaying) {
        simTime += dt * tempBoost;
        if (simTime > 9) simTime = 0;
      }
      particles.forEach((pt, idx) => {
        const progress = Math.min(1, (simTime * pt.speed) / 4.2);
        const swirl = simTime * pt.speed * 1.1 + pt.angle;
        const spreadR = pt.radius * progress;
        pt.mesh.position.set(
          pt.basePos.x + Math.cos(swirl) * spreadR,
          0.18 + progress * (0.95 * ((idx % 7) / 6 + 0.15)),
          pt.basePos.z + Math.sin(swirl) * spreadR
        );
      });
    },
  };
}

/** 2. Sublimation: separating sand and NH4Cl/camphor with inverted funnel */
export function buildSublimationScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.68, roughness: 0.35 });
  const glassMat = makeGlassMat();

  // Tripod & Burner
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 10), darkMat);
    leg.position.set(Math.cos(a) * 0.72, 0.7, Math.sin(a) * 0.72);
    group.add(leg);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.85 })
  );
  flame.position.y = 0.85;
  group.add(flame);

  // Porcelain evaporating dish
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.52, 0.38, 28),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
  );
  dish.position.y = 1.56;
  group.add(dish);

  // Sand + NH4Cl mixture
  const mixture = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.55, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 })
  );
  mixture.position.y = 1.7;
  group.add(mixture);

  // Inverted glass funnel
  const funnel = new THREE.Mesh(new THREE.ConeGeometry(0.84, 1.25, 28, 1, true), glassMat);
  funnel.position.y = 2.38;
  group.add(funnel);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.65, 18, 1, true), glassMat);
  stem.position.y = 3.2;
  group.add(stem);

  // Cotton plug at top
  const cotton = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 })
  );
  cotton.position.y = 3.55;
  group.add(cotton);

  // Rising white vapor & deposited crystals
  const vapors: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const v = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.65 })
    );
    v.position.set((Math.random() - 0.5) * 0.5, 1.8 + Math.random() * 1.1, (Math.random() - 0.5) * 0.5);
    group.add(v);
    vapors.push(v);
  }

  return {
    group,
    cameraPos: [0, 2.7, 5.6],
    cameraTarget: [0, 2.0, 0],
    update: (elapsed, dt, state) => {
      const heat = THREE.MathUtils.clamp(state.labParamA ?? 0.7, 0, 1);
      flame.scale.setScalar(0.5 + heat * 0.9 + Math.sin(elapsed * 20) * 0.06);
      flame.visible = heat > 0.05;

      vapors.forEach((v, i) => {
        v.visible = heat > 0.15;
        if (v.visible && state.isPlaying) {
          v.position.y += dt * (0.45 + heat * 0.85);
          if (v.position.y > 2.95) {
            v.position.y = 1.8;
            v.position.x = (Math.sin(elapsed + i) * 0.35);
          }
        }
      });
    },
  };
}

/** 3. Gas Identification: CaCO3 + HCl → CO2 turns lime water milky */
export function buildGasCo2Scene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 5));

  const glassMat = makeGlassMat();

  // Conical flask (left)
  const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.76, 1.35, 28), glassMat);
  flask.position.set(-1.35, 0.72, 0);
  group.add(flask);

  const acid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.72, 0.48, 24),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 })
  );
  acid.position.set(-1.35, 0.32, 0);
  group.add(acid);

  // Delivery tube curving into lime water test tube
  const tubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.35, 1.45, 0),
    new THREE.Vector3(-1.35, 2.25, 0),
    new THREE.Vector3(1.15, 2.25, 0),
    new THREE.Vector3(1.15, 0.52, 0),
  ]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 40, 0.05, 12, false), glassMat);
  group.add(tube);

  // Test tube with lime water (right)
  const testTube = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.7, 24, 1, true), glassMat);
  testTube.position.set(1.15, 1.0, 0);
  group.add(testTube);

  const limeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.45, roughness: 0.25 });
  const limeWater = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.95, 24), limeMat);
  limeWater.position.set(1.15, 0.65, 0);
  group.add(limeWater);

  // Gas bubbles
  const bubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    b.position.set(i < 6 ? -1.35 + (i - 2.5) * 0.12 : 1.15 + (i - 8.5) * 0.06, 0.35 + (i % 6) * 0.12, 0);
    group.add(b);
    bubbles.push(b);
  }

  return {
    group,
    cameraPos: [0, 2.1, 5.8],
    cameraTarget: [0, 1.15, 0],
    update: (_elapsed, dt, state) => {
      const milkiness = THREE.MathUtils.clamp(state.labParamA ?? 0.6, 0, 1);
      limeMat.opacity = 0.28 + milkiness * 0.68;
      limeMat.color.setRGB(0.95, 0.96, 0.98 - milkiness * 0.05);

      bubbles.forEach((b, i) => {
        b.visible = milkiness > 0.05;
        if (b.visible && state.isPlaying) {
          b.position.y += dt * (0.55 + milkiness * 1.1);
          const maxY = i < 6 ? 0.68 : 1.1;
          const minY = i < 6 ? 0.18 : 0.35;
          if (b.position.y > maxY) b.position.y = minY;
        }
      });
    },
  };
}

/** 4. Electrical Conductivity of Ionic Solutions */
export function buildConductivityScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const glassMat = makeGlassMat();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // Beaker with solution
  const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.55, 28, 1, true), glassMat);
  beaker.position.set(0, 0.82, 0);
  group.add(beaker);

  const solMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.18 });
  const solution = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.15, 24), solMat);
  solution.position.set(0, 0.62, 0);
  group.add(solution);

  // Two graphite electrodes
  [-0.42, 0.42].forEach((x) => {
    const elec = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.85, 16), darkMat);
    elec.position.set(x, 1.32, 0);
    group.add(elec);
  });

  // Battery & Bulb overhead
  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.55), darkMat);
  battery.position.set(-1.3, 2.75, 0);
  group.add(battery);

  const filamentMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), filamentMat);
  bulb.position.set(1.25, 2.75, 0);
  group.add(bulb);

  const bulbLight = new THREE.PointLight(0xfbbf24, 0, 6);
  bulbLight.position.set(1.25, 2.75, 0);
  group.add(bulbLight);

  // Mobile ions
  const ions: { mesh: THREE.Mesh; dir: number; baseY: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const isCat = i % 2 === 0;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 10),
      new THREE.MeshBasicMaterial({ color: isCat ? 0xef4444 : 0x22c55e })
    );
    const baseY = 0.28 + (i % 6) * 0.14;
    m.position.set((Math.random() - 0.5) * 1.1, baseY, (Math.random() - 0.5) * 0.6);
    group.add(m);
    ions.push({ mesh: m, dir: isCat ? 1 : -1, baseY });
  }

  return {
    group,
    cameraPos: [0, 2.4, 5.8],
    cameraTarget: [0, 1.5, 0],
    update: (elapsed, dt, state) => {
      const isIonic = state.labMode !== 'sugar';
      filamentMat.emissiveIntensity = isIonic ? 3.2 : 0;
      bulbLight.intensity = isIonic ? 3.5 : 0;
      solMat.color.setHex(isIonic ? 0x7dd3fc : 0xe2e8f0);

      ions.forEach((ion, idx) => {
        if (state.isPlaying) {
          if (isIonic) {
            ion.mesh.position.x += dt * ion.dir * 0.55;
            if (Math.abs(ion.mesh.position.x) > 0.68) ion.mesh.position.x = -ion.dir * 0.6;
          } else {
            ion.mesh.position.y = ion.baseY + Math.sin(elapsed * 2 + idx) * 0.04;
          }
        }
      });
    },
  };
}

/** 5. Crystallization: Blue Vitriol CuSO4·5H2O dehydration & rehydration */
export function buildCrystallizationScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const glassMat = makeGlassMat();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });

  // Dish on tripod
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.58, 0.42, 28), glassMat);
  dish.position.y = 1.48;
  group.add(dish);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.58, 16),
    new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.85 })
  );
  flame.position.y = 0.72;
  group.add(flame);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.32, 10), darkMat);
    leg.position.set(Math.cos(a) * 0.78, 0.66, Math.sin(a) * 0.78);
    group.add(leg);
  }

  // Crystal cluster transitions blue (hydrated) ↔ white (anhydrous)
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.25, metalness: 0.12 });
  const crystals: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + (i % 3) * 0.05), crystalMat);
    const a = (i / 14) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.38 : 0.18;
    c.position.set(Math.cos(a) * r, 1.56, Math.sin(a) * r);
    c.rotation.set(i * 0.3, i * 0.5, i * 0.2);
    group.add(c);
    crystals.push(c);
  }

  const blueColor = new THREE.Color(0x0284c7);
  const whiteColor = new THREE.Color(0xf1f5f9);

  return {
    group,
    cameraPos: [0, 2.5, 5.2],
    cameraTarget: [0, 1.45, 0],
    update: (elapsed, _dt, state) => {
      const dehydration = THREE.MathUtils.clamp(state.labParamA ?? 0, 0, 1);
      crystalMat.color.copy(blueColor).lerp(whiteColor, dehydration);
      flame.visible = dehydration > 0.05;
      flame.scale.setScalar(0.55 + dehydration * 0.7 + Math.sin(elapsed * 16) * 0.05);
      crystals.forEach((c, idx) => {
        c.scale.setScalar(0.85 + (1 - dehydration * 0.22) * (idx % 2 === 0 ? 1 : 0.85));
      });
    },
  };
}

/** 6. Daniell Cell (Zn/ZnSO4 || KCl || Cu/CuSO4, 1.10 V) */
export function buildDaniellCellScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 5));

  const glassMat = makeGlassMat();
  const znMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });
  const cuMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.88, roughness: 0.22 });

  // Left Beaker (ZnSO4 - clear)
  const bL = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.45, 28, 1, true), glassMat);
  bL.position.set(-1.5, 0.78, 0);
  group.add(bL);
  const liqL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.08, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.5 })
  );
  liqL.position.set(-1.5, 0.58, 0);
  group.add(liqL);
  const znPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.65, 0.08), znMat);
  znPlate.position.set(-1.85, 1.25, 0);
  group.add(znPlate);

  // Right Beaker (CuSO4 - vivid blue)
  const bR = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.45, 28, 1, true), glassMat);
  bR.position.set(1.5, 0.78, 0);
  group.add(bR);
  const liqR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.72 })
  );
  liqR.position.set(1.5, 0.58, 0);
  group.add(liqR);
  const cuPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.65, 0.08), cuMat);
  cuPlate.position.set(1.85, 1.25, 0);
  group.add(cuPlate);

  // U-shaped Salt Bridge
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.15, 0.65, 0),
    new THREE.Vector3(-1.15, 1.85, 0),
    new THREE.Vector3(1.15, 1.85, 0),
    new THREE.Vector3(1.15, 0.65, 0),
  ]);
  const saltBridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 36, 0.14, 14, false), glassMat);
  group.add(saltBridge);

  // Overhead wire & live Voltmeter
  const voltmeter = makeGaugeTexture('EMF', 'V', '#16a34a');
  const vBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.42), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  vBox.position.set(0, 2.7, 0);
  group.add(vBox);
  const vFace = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.68), new THREE.MeshBasicMaterial({ map: voltmeter.texture }));
  vFace.position.set(0, 2.7, 0.22);
  group.add(vFace);

  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.85, 2.05, 0),
    new THREE.Vector3(-1.85, 2.7, 0),
    new THREE.Vector3(1.85, 2.7, 0),
    new THREE.Vector3(1.85, 2.05, 0),
  ]);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 36, 0.035, 10, false), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
  group.add(wire);

  // Moving electrons along wire (Zn -> Cu)
  const electrons: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    group.add(e);
    electrons.push(e);
  }

  let drift = 0;
  let lastDraw = -1;

  return {
    group,
    cameraPos: [0, 2.3, 6.2],
    cameraTarget: [0, 1.4, 0],
    update: (_elapsed, dt, state) => {
      const bridgeInserted = state.labActionActive !== false;
      saltBridge.visible = bridgeInserted;
      const emf = bridgeInserted ? 1.1 : 0;

      if (Math.abs(lastDraw - emf) > 0.01) {
        voltmeter.draw(emf, 2.0);
        lastDraw = emf;
      }

      if (bridgeInserted && state.isPlaying && dt > 0) {
        drift = (drift + dt * 0.22) % 1;
      }
      electrons.forEach((e, i) => {
        e.visible = bridgeInserted;
        const t = THREE.MathUtils.clamp(((drift + i / electrons.length) % 1 + 1) % 1, 0, 0.999);
        wireCurve.getPointAt(t, e.position);
      });
    },
    dispose: () => {
      voltmeter.texture.dispose();
    },
  };
}

/** 7. Soap Preparation: Oil + NaOH → Soap curds + Glycerol */
export function buildSoapPrepScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const glassMat = makeGlassMat();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });

  // Tripod + burner
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 10), darkMat);
    leg.position.set(Math.cos(a) * 0.78, 0.68, Math.sin(a) * 0.78);
    group.add(leg);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.85 })
  );
  flame.position.y = 0.78;
  group.add(flame);

  // Beaker
  const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 1.65, 28, 1, true), glassMat);
  beaker.position.y = 2.15;
  group.add(beaker);

  const mixMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, transparent: true, opacity: 0.8 });
  const mix = new THREE.Mesh(new THREE.CylinderGeometry(0.81, 0.81, 0.92, 24), mixMat);
  mix.position.y = 1.82;
  group.add(mix);

  // Stirring glass rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 12), glassMat);
  rod.rotation.z = 0.18;
  rod.position.set(0.12, 2.45, 0);
  group.add(rod);

  // Solidified soap layer rising on top
  const soapLayer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 0.34, 24),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.82 })
  );
  soapLayer.position.y = 2.28;
  group.add(soapLayer);

  const oilClr = new THREE.Color(0xfacc15);
  const soapClr = new THREE.Color(0xfef9c3);

  return {
    group,
    cameraPos: [0, 2.6, 5.6],
    cameraTarget: [0, 1.85, 0],
    update: (elapsed, _dt, state) => {
      const progress = THREE.MathUtils.clamp(state.labParamA ?? 0.45, 0, 1);
      mixMat.color.copy(oilClr).lerp(soapClr, progress);
      soapLayer.scale.y = Math.max(0.05, progress * 1.15);
      soapLayer.visible = progress > 0.18;
      if (state.isPlaying) {
        rod.position.x = Math.cos(elapsed * 3.5) * 0.26;
        rod.position.z = Math.sin(elapsed * 3.5) * 0.26;
      }
      flame.scale.setScalar(0.6 + progress * 0.6 + Math.sin(elapsed * 18) * 0.06);
      flame.visible = progress > 0.04 && progress < 0.96;
    },
  };
}
