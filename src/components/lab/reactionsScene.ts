import * as THREE from 'three';

export type ReactionId =
  | 'acid-metal'
  | 'neutralization'
  | 'precipitation'
  | 'combustion'
  | 'carbonate-acid';

export interface ReactionMeta {
  id: ReactionId;
  name: string;
  type: string;
  equation: string;
  observation: string;
  tempDeltaC: number;
  actionLabel: string;
}

export const CHEMICAL_REACTIONS: ReactionMeta[] = [
  {
    id: 'acid-metal',
    name: 'Acid + Metal',
    type: 'Single Displacement',
    equation: 'Zn + 2HCl → ZnCl₂ + H₂↑',
    observation: 'Rapid H₂ gas bubbles rise as zinc dissolves; exothermic vapor warms the beaker.',
    tempDeltaC: 14,
    actionLabel: 'Drop Zinc',
  },
  {
    id: 'neutralization',
    name: 'Acid–Base Neutralization',
    type: 'Exothermic Neutralization',
    equation: 'NaOH + HCl → NaCl + H₂O',
    observation: 'Universal indicator swirls smoothly from purple (base) through green (pH 7) to red (acid).',
    tempDeltaC: 9,
    actionLabel: 'Pour Acid',
  },
  {
    id: 'precipitation',
    name: 'AgCl Precipitation',
    type: 'Double Displacement',
    equation: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃',
    observation: 'Milky white silver chloride cloud billows downward and settles into a dense layer.',
    tempDeltaC: 2,
    actionLabel: 'Mix Solutions',
  },
  {
    id: 'combustion',
    name: 'Magnesium Combustion',
    type: 'Synthesis / Combustion',
    equation: '2Mg + O₂ → 2MgO',
    observation: 'Dazzling white-hot flare bursts with sparks and smoke, leaving powdery MgO ash.',
    tempDeltaC: 480,
    actionLabel: 'Ignite Ribbon',
  },
  {
    id: 'carbonate-acid',
    name: 'Carbonate + Acid',
    type: 'Gas Evolution',
    equation: 'NaHCO₃ + CH₃COOH → CH₃COONa + H₂O + CO₂↑',
    observation: 'Vigorous CO₂ effervescence erupts into expanding foam while the beaker cools.',
    tempDeltaC: -4,
    actionLabel: 'Add Vinegar',
  },
];

export interface ReactionControlState {
  reactionId: ReactionId;
  active: boolean;
  progress: number; // 0..1
  intensity: number; // 0.3..1.5
}

export interface BuiltReactionScene {
  group: THREE.Group;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  update: (elapsed: number, dt: number, state: ReactionControlState) => void;
}

function makeBench(): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 0.22, 5.8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.05 })
  );
  top.position.y = -0.11;
  top.receiveShadow = true;
  g.add(top);

  const grid = new THREE.GridHelper(8.6, 20, 0x94a3b8, 0xcbd5e1);
  grid.position.y = 0.004;
  g.add(grid);
  return g;
}

function makeGlassMat() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.04,
    metalness: 0,
    transmission: 0.86,
    thickness: 0.14,
    ior: 1.5,
    transparent: true,
    opacity: 0.48,
  });
}

function makeBeaker(radius: number, height: number, glassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.96, height, 36, 1, true),
    glassMat
  );
  wall.position.y = height / 2;
  g.add(wall);

  const bottom = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.055, 36),
    glassMat
  );
  bottom.position.y = 0.028;
  g.add(bottom);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.032, 12, 36), glassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height;
  g.add(rim);

  // Subtle etched graduation ticks for realism
  const tickMat = new THREE.MeshBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.45,
  });
  for (let i = 1; i <= 4; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.01), tickMat);
    tick.position.set(0, height * (0.2 + i * 0.16), radius * 0.985);
    g.add(tick);
  }

  return g;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  offset: number;
  scaleBase: number;
}

export function buildReactionScene(initialId: ReactionId): BuiltReactionScene {
  const group = new THREE.Group();
  group.add(makeBench());

  const glassMat = makeGlassMat();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.86,
    roughness: 0.25,
  });

  // Ceramic heat pad with metallic edge ring
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.58, 0.08, 36),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62 })
  );
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  group.add(pad);

  const padRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.018, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 })
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = 0.08;
  group.add(padRing);

  // ---- Beaker Setup (Acid+Metal, Neutralization, Precipitation, Carbonate+Acid) ----
  const beakerGroup = new THREE.Group();
  beakerGroup.position.y = 0.08;
  group.add(beakerGroup);

  const beaker = makeBeaker(0.88, 1.95, glassMat);
  beakerGroup.add(beaker);

  const liquidBaseH = 1.05;
  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.14,
    metalness: 0.06,
    transparent: true,
    opacity: 0.78,
  });
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.8, liquidBaseH, 36), liquidMat);
  liquid.position.y = 0.06 + liquidBaseH / 2;
  beakerGroup.add(liquid);

  // Internal translucent swirl core for vivid indicator & mixing transitions
  const swirlCoreMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const swirlCore = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 32), swirlCoreMat);
  swirlCore.rotation.x = Math.PI / 2;
  swirlCore.position.y = 0.6;
  beakerGroup.add(swirlCore);

  // Surface ripple rings (expand smoothly when pouring / bubbling)
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.165, 32), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.12;
    beakerGroup.add(ring);
    ripples.push(ring);
  }

  // Soft reaction glow light inside beaker
  const reactionLight = new THREE.PointLight(0xffffff, 0, 6);
  reactionLight.position.set(0, 0.9, 0.3);
  beakerGroup.add(reactionLight);

  // Zinc granules (for acid-metal)
  const zincGranules: THREE.Mesh[] = [];
  const zMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.28,
  });
  for (let i = 0; i < 7; i++) {
    const z = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115, 0), zMat);
    const a = (i / 7) * Math.PI * 2;
    const rad = i === 0 ? 0.06 : 0.32;
    z.position.set(Math.cos(a) * rad, 0.15 + (i % 2) * 0.05, Math.sin(a) * rad);
    z.rotation.set(i * 0.7, i * 1.1, 0);
    beakerGroup.add(z);
    zincGranules.push(z);
  }

  // Side reagent pouring beaker
  const sidePourGroup = new THREE.Group();
  sidePourGroup.position.set(1.78, 1.75, 0);
  const sideBeaker = makeBeaker(0.45, 0.96, glassMat);
  sidePourGroup.add(sideBeaker);
  const sideLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.18,
    transparent: true,
    opacity: 0.85,
  });
  const sideLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.4, 0.56, 24),
    sideLiquidMat
  );
  sideLiquid.position.y = 0.31;
  sidePourGroup.add(sideLiquid);
  group.add(sidePourGroup);

  // Smooth curved pouring droplets arc (much more organic than a straight rod!)
  const pourDrops: THREE.Mesh[] = [];
  const dropGeo = new THREE.SphereGeometry(0.048, 10, 10);
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 18; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.visible = false;
    group.add(d);
    pourDrops.push(d);
  }

  // 64 Effervescence Bubbles (spiral upward motion + variable sizes)
  const bubbles: Particle[] = [];
  const bubbleGeo = new THREE.SphereGeometry(0.052, 12, 12);
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(bubbleGeo, bubbleMat);
    m.visible = false;
    beakerGroup.add(m);
    bubbles.push({
      mesh: m,
      vx: Math.random() * Math.PI * 2,
      vy: 0.55 + Math.random() * 1.15,
      vz: 0.1 + Math.random() * 0.56,
      life: Math.random(),
      offset: Math.random() * Math.PI * 2,
      scaleBase: 0.35 + Math.random() * 0.85,
    });
  }

  // Rising Exothermic Vapor / Steam Plumes
  const steamParticles: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; xOff: number; zOff: number; speed: number }[] = [];
  const steamGeo = new THREE.SphereGeometry(0.18, 12, 12);
  for (let i = 0; i < 22; i++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(steamGeo, sMat);
    m.visible = false;
    beakerGroup.add(m);
    steamParticles.push({
      mesh: m,
      mat: sMat,
      life: i / 22,
      xOff: (Math.random() - 0.5) * 0.65,
      zOff: (Math.random() - 0.5) * 0.65,
      speed: 0.28 + Math.random() * 0.26,
    });
  }

  // Dense AgCl Precipitate snow clouds (72 particles)
  const pptParticles: Particle[] = [];
  const pptGeo = new THREE.DodecahedronGeometry(0.052, 0);
  const pptMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.88,
    emissive: 0xffffff,
    emissiveIntensity: 0.08,
  });
  for (let i = 0; i < 72; i++) {
    const m = new THREE.Mesh(pptGeo, pptMat);
    m.visible = false;
    beakerGroup.add(m);
    pptParticles.push({
      mesh: m,
      vx: Math.cos(i * 1.9) * (0.08 + (i % 8) * 0.082),
      vy: 0.14 + Math.random() * 0.28,
      vz: Math.sin(i * 2.3) * (0.08 + (i % 6) * 0.095),
      life: Math.random(),
      offset: Math.random() * Math.PI * 2,
      scaleBase: 0.55 + Math.random() * 0.9,
    });
  }

  // Uneven curdy AgCl precipitate bed on bottom
  const pptBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.77, 0.79, 0.34, 32),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.94 })
  );
  pptBed.position.y = 0.07;
  pptBed.scale.y = 0.01;
  pptBed.visible = false;
  beakerGroup.add(pptBed);

  // Expanding CO2 Foam Volcano Cap
  const foamCap = new THREE.Group();
  const foamPuffs: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number; r: number }[] = [];
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    emissive: 0xffffff,
    emissiveIntensity: 0.08,
  });
  for (let i = 0; i < 28; i++) {
    const isTop = i < 8;
    const isSpill = i >= 20;
    const r = isTop ? 0.22 + (i % 3) * 0.05 : isSpill ? 0.14 + (i % 3) * 0.04 : 0.19 + (i % 4) * 0.04;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), foamMat);
    const a = (i / (isTop ? 8 : isSpill ? 8 : 12)) * Math.PI * 2;
    const rad = isTop ? 0.22 : isSpill ? 0.86 : 0.56;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const by = isTop ? 0.2 + (i % 3) * 0.08 : isSpill ? -0.18 - (i % 3) * 0.14 : (i % 4) * 0.06;
    puff.position.set(bx, by, bz);
    foamCap.add(puff);
    foamPuffs.push({ mesh: puff, baseX: bx, baseY: by, baseZ: bz, phase: i * 0.9, r });
  }
  foamCap.position.y = 1.12;
  foamCap.visible = false;
  beakerGroup.add(foamCap);

  // ---- Combustion Setup (Bunsen Burner + Tongs + Mg Ribbon + Corona + Smoke) ----
  const combustionGroup = new THREE.Group();
  group.add(combustionGroup);

  const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.16, 28), steelMat);
  burnerBase.position.y = 0.16;
  combustionGroup.add(burnerBase);

  const burnerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 24), steelMat);
  burnerCollar.position.y = 0.3;
  combustionGroup.add(burnerCollar);

  const burnerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 1.18, 24), steelMat);
  burnerTube.position.y = 0.82;
  combustionGroup.add(burnerTube);

  // Dual-layer Bunsen flame (inner roaring cone + outer blue mantle)
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.145, 0.54, 20),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  flameOuter.position.y = 1.66;
  combustionGroup.add(flameOuter);

  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.28, 18),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  flameInner.position.y = 1.54;
  combustionGroup.add(flameInner);

  const tongs = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.048, 0.08), steelMat);
  tongs.position.set(1.08, 1.72, 0);
  combustionGroup.add(tongs);

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.18,
  });
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.065, 0.024), ribbonMat);
  ribbon.position.set(0.06, 1.7, 0);
  combustionGroup.add(ribbon);

  // Multi-layer incandescent dazzling magnesium flare + corona halo
  const flareCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const flareCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), flareCoreMat);
  flareCore.position.set(0, 1.7, 0);
  combustionGroup.add(flareCore);

  const flareHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const flareHalo = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 20), flareHaloMat);
  flareHalo.position.set(0, 1.7, 0);
  combustionGroup.add(flareHalo);

  // Crisp starburst ray spikes rotating around flare
  const raysGroup = new THREE.Group();
  raysGroup.position.set(0, 1.7, 0);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.035, 0.02), rayMat);
    ray.rotation.z = (i / 6) * Math.PI;
    raysGroup.add(ray);
  }
  combustionGroup.add(raysGroup);

  const flareLight = new THREE.PointLight(0xfffbeb, 0, 12);
  flareLight.position.set(0, 1.75, 0.25);
  combustionGroup.add(flareLight);

  // Porcelain dish below burner for falling MgO ash
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.46, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 })
  );
  dish.position.set(0.55, 0.16, 0);
  combustionGroup.add(dish);

  const ashPile = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.19, 20),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.96 })
  );
  ashPile.position.set(0.55, 0.24, 0);
  ashPile.scale.setScalar(0.01);
  combustionGroup.add(ashPile);

  // 52 Ballistic incandescent sparks + falling ash motes
  const sparks: Particle[] = [];
  const sparkGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < 52; i++) {
    const s = new THREE.Mesh(sparkGeo, sparkMat);
    s.visible = false;
    combustionGroup.add(s);
    const theta = Math.random() * Math.PI * 2;
    const mag = 0.7 + Math.random() * 1.9;
    sparks.push({
      mesh: s,
      vx: Math.cos(theta) * mag,
      vy: 0.35 + Math.random() * 2.1,
      vz: Math.sin(theta) * mag,
      life: Math.random(),
      offset: Math.random(),
      scaleBase: 0.55 + Math.random() * 0.9,
    });
  }

  // Rising white MgO smoke plume
  const smokeParticles: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; xOff: number; zOff: number }[] = [];
  for (let i = 0; i < 18; i++) {
    const smMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(steamGeo, smMat);
    m.visible = false;
    combustionGroup.add(m);
    smokeParticles.push({
      mesh: m,
      mat: smMat,
      life: i / 18,
      xOff: (Math.random() - 0.5) * 0.25,
      zOff: (Math.random() - 0.5) * 0.25,
    });
  }

  // Reusable colors
  const cClearBlue = new THREE.Color(0xbae6fd);
  const cBasePurple = new THREE.Color(0x9333ea);
  const cMidBlue = new THREE.Color(0x3b82f6);
  const cNeutralGreen = new THREE.Color(0x22c55e);
  const cAmber = new THREE.Color(0xf59e0b);
  const cAcidRed = new THREE.Color(0xef4444);
  const cCloudyWhite = new THREE.Color(0xf1f5f9);
  const cVinegar = new THREE.Color(0xfef3c7);

  combustionGroup.visible = initialId === 'combustion';
  beakerGroup.visible = initialId !== 'combustion';

  return {
    group,
    cameraPos: [0.35, 2.55, 5.5],
    cameraTarget: [0.1, 1.08, 0],
    update: (elapsed, dt, state) => {
      const id = state.reactionId;
      const isCombustion = id === 'combustion';
      beakerGroup.visible = !isCombustion;
      combustionGroup.visible = isCombustion;
      sidePourGroup.visible =
        id === 'neutralization' || id === 'precipitation' || id === 'carbonate-acid';

      const p = THREE.MathUtils.clamp(state.progress, 0, 1);
      const speed = state.intensity;

      zincGranules.forEach((z) => (z.visible = id === 'acid-metal'));
      pptBed.visible = id === 'precipitation' && p > 0.05;
      foamCap.visible = id === 'carbonate-acid' && p > 0.03;

      const isPouring = sidePourGroup.visible && state.active && p > 0.01 && p < 0.72;

      // Dynamic liquid height rises as reagent pours in
      const fillBoost =
        id === 'neutralization' || id === 'precipitation'
          ? Math.min(1, p / 0.75) * 0.24
          : id === 'carbonate-acid'
          ? Math.sin(p * Math.PI) * 0.3
          : 0;
      const currLiquidScaleY = 1 + fillBoost / liquidBaseH;
      const surfaceY = 0.06 + liquidBaseH * currLiquidScaleY;
      liquid.scale.y = currLiquidScaleY;
      liquid.position.y = 0.06 + (liquidBaseH * currLiquidScaleY) / 2;

      // Smooth side beaker tilt & return
      if (sidePourGroup.visible) {
        const tilt = isPouring ? 0.72 : 0;
        sidePourGroup.rotation.z = THREE.MathUtils.lerp(
          sidePourGroup.rotation.z,
          tilt,
          Math.min(1, dt * 4.5)
        );
        sidePourGroup.position.x = THREE.MathUtils.lerp(
          sidePourGroup.position.x,
          isPouring ? 1.12 : 1.78,
          Math.min(1, dt * 4.5)
        );
        sidePourGroup.position.y = THREE.MathUtils.lerp(
          sidePourGroup.position.y,
          isPouring ? 1.92 : 1.75,
          Math.min(1, dt * 4.5)
        );
        sideLiquid.scale.y = Math.max(0.18, 1 - Math.min(1, p / 0.75) * 0.72);
        sideLiquid.position.y = 0.04 + 0.28 * sideLiquid.scale.y;
        sideLiquidMat.color.copy(
          id === 'neutralization'
            ? cAcidRed
            : id === 'carbonate-acid'
            ? cVinegar
            : cClearBlue
        );
      }

      // Parabolic falling droplet pour arc
      pourDrops.forEach((d, idx) => {
        d.visible = isPouring;
        if (!isPouring) return;
        const t = ((elapsed * (1.85 * speed) + idx / pourDrops.length) % 1);
        const startX = 0.78;
        const startY = 2.02;
        const endX = 0.12;
        const endY = surfaceY + 0.05;
        const x = THREE.MathUtils.lerp(startX, endX, t);
        const y = THREE.MathUtils.lerp(startY, endY, t * t);
        d.position.set(x, y, Math.sin(elapsed * 8 + idx) * 0.025);
        d.scale.set(0.85, 1.0 + t * 0.85, 0.85);
        dropMat.color.copy(
          id === 'neutralization'
            ? cAcidRed
            : id === 'carbonate-acid'
            ? cVinegar
            : cClearBlue
        );
      });

      // Surface concentric ripple rings
      const rippleActive = isPouring || ((id === 'acid-metal' || id === 'carbonate-acid') && state.active && p < 0.96);
      ripples.forEach((ring, idx) => {
        const mat = ring.material as THREE.MeshBasicMaterial;
        if (!rippleActive) {
          mat.opacity = 0;
          return;
        }
        const t = (elapsed * (0.9 * speed) + idx / ripples.length) % 1;
        ring.position.y = surfaceY + 0.015;
        ring.scale.setScalar(0.5 + t * 3.8);
        mat.opacity = (1 - t) * 0.42;
      });

      // Reaction-specific fluid optics & solids
      swirlCoreMat.opacity = 0;
      reactionLight.intensity = 0;

      if (id === 'acid-metal') {
        liquidMat.color.copy(cClearBlue);
        liquidMat.opacity = 0.74;
        zincGranules.forEach((z, idx) => {
          const shrink = Math.max(0.18, 1 - p * 0.82);
          z.scale.setScalar(shrink);
          if (state.active && p < 0.96) {
            // Granules jiggle & bob as hydrogen gas lifts them
            z.position.y = 0.14 + Math.abs(Math.sin(elapsed * 6.5 * speed + idx * 1.3)) * 0.16;
            z.rotation.y += dt * (1.2 + idx * 0.25) * speed;
            z.rotation.x += dt * 0.8 * speed;
          }
        });
        if (state.active) {
          reactionLight.color.setHex(0xe0f2fe);
          reactionLight.intensity = 0.8 * Math.sin(p * Math.PI);
        }
      } else if (id === 'neutralization') {
        // Purple -> Blue -> Green (pH 7) -> Amber -> Red
        if (p < 0.25) {
          liquidMat.color.copy(cBasePurple).lerp(cMidBlue, p / 0.25);
        } else if (p < 0.5) {
          liquidMat.color.copy(cMidBlue).lerp(cNeutralGreen, (p - 0.25) / 0.25);
        } else if (p < 0.75) {
          liquidMat.color.copy(cNeutralGreen).lerp(cAmber, (p - 0.5) / 0.25);
        } else {
          liquidMat.color.copy(cAmber).lerp(cAcidRed, (p - 0.75) / 0.25);
        }
        liquidMat.opacity = 0.86;
        // Internal swirling color vortex ring while reacting
        if (state.active && p > 0.02 && p < 0.95) {
          swirlCore.rotation.z = elapsed * 2.8 * speed;
          swirlCore.position.y = 0.45 + Math.sin(elapsed * 2.2) * 0.22;
          swirlCoreMat.color.copy(p < 0.5 ? cNeutralGreen : cAcidRed);
          swirlCoreMat.opacity = Math.sin(p * Math.PI) * 0.45;
          reactionLight.color.copy(liquidMat.color);
          reactionLight.intensity = 1.6 * Math.sin(p * Math.PI);
        }
      } else if (id === 'precipitation') {
        liquidMat.color.copy(cClearBlue).lerp(cCloudyWhite, Math.min(1, p * 1.35));
        liquidMat.opacity = 0.68 + p * 0.26;
        pptBed.scale.y = Math.max(0.02, p * 1.15);
        pptBed.position.y = 0.06 + 0.16 * pptBed.scale.y;
        if (state.active && p < 0.85) {
          swirlCore.rotation.z = -elapsed * 1.6 * speed;
          swirlCore.position.y = surfaceY - 0.28;
          swirlCoreMat.color.setHex(0xffffff);
          swirlCoreMat.opacity = Math.sin(p * Math.PI) * 0.38;
        }
      } else if (id === 'carbonate-acid') {
        liquidMat.color.copy(cVinegar);
        liquidMat.opacity = 0.84;
        const swell = Math.sin(Math.min(1, p) * Math.PI);
        foamCap.position.y = surfaceY - 0.02 + swell * 0.85;
        foamCap.scale.setScalar(0.82 + swell * 0.42);
        foamPuffs.forEach((fp) => {
          const pulse = 1 + Math.sin(elapsed * 6.5 * speed + fp.phase) * 0.16 * swell;
          fp.mesh.scale.setScalar(pulse);
          fp.mesh.position.y =
            fp.baseY + Math.sin(elapsed * 3.8 * speed + fp.phase) * 0.05 * swell;
        });
      }

      // Effervescence Bubbles
      const showBubbles =
        (id === 'acid-metal' || id === 'carbonate-acid') && state.active && p < 0.98;
      bubbles.forEach((b) => {
        b.mesh.visible = showBubbles;
        if (!showBubbles) return;
        b.life = (b.life + dt * b.vy * speed * (id === 'carbonate-acid' ? 1.35 : 1)) % 1;
        const maxH = surfaceY + (id === 'carbonate-acid' ? 0.55 : -0.14);
        const spiralAngle = b.vx + elapsed * 2.8 + b.life * 4.5;
        const rad = b.vz * (0.4 + b.life * 0.65);
        b.mesh.position.set(
          Math.cos(spiralAngle) * rad,
          0.14 + b.life * maxH,
          Math.sin(spiralAngle) * rad
        );
        const s = b.scaleBase * (0.4 + b.life * (id === 'carbonate-acid' ? 1.15 : 0.8));
        b.mesh.scale.setScalar(s);
      });

      // Rising Steam / Vapor plumes for exothermic reactions
      const showSteam =
        (id === 'acid-metal' || id === 'neutralization' || id === 'carbonate-acid') &&
        state.active &&
        p > 0.08 &&
        p < 0.96;
      steamParticles.forEach((st) => {
        st.mesh.visible = showSteam;
        if (!showSteam) return;
        st.life = (st.life + dt * st.speed * speed) % 1;
        st.mesh.position.set(
          st.xOff + Math.sin(elapsed * 1.4 + st.life * 6) * 0.2,
          surfaceY + 0.1 + st.life * 1.85,
          st.zOff + Math.cos(elapsed * 1.2 + st.life * 5) * 0.16
        );
        st.mesh.scale.setScalar(0.55 + st.life * 1.9);
        st.mat.opacity =
          Math.sin(st.life * Math.PI) *
          (id === 'acid-metal' ? 0.26 : id === 'carbonate-acid' ? 0.18 : 0.14) *
          Math.sin(p * Math.PI);
      });

      // Silky snow-like precipitate drift
      const showPpt = id === 'precipitation' && p > 0.03;
      pptParticles.forEach((pt, idx) => {
        pt.mesh.visible = showPpt;
        if (!showPpt) return;
        pt.life = (pt.life + dt * pt.vy * (state.active ? speed : 0.12)) % 1;
        const y = surfaceY - 0.05 - pt.life * (surfaceY - 0.15);
        const wobble = Math.sin(elapsed * 2.1 + pt.offset) * 0.08;
        pt.mesh.position.set(
          pt.vx + wobble,
          Math.max(0.09, y),
          pt.vz + Math.cos(elapsed * 1.7 + idx) * 0.06
        );
        pt.mesh.rotation.y += dt * 1.4;
        pt.mesh.scale.setScalar(pt.scaleBase * (0.7 + (1 - pt.life) * 0.4));
      });

      // Combustion animation (dual flame, dazzling starburst flare, sparks & smoke)
      if (isCombustion) {
        const flick1 = 0.9 + Math.sin(elapsed * 32) * 0.14;
        const flick2 = 0.88 + Math.cos(elapsed * 26) * 0.16;
        flameOuter.scale.set(flick1, flick2, flick1);
        flameInner.scale.set(flick2, flick1, flick2);

        const burning = state.active && p > 0.02 && p < 0.92;
        const burnAmt = burning ? Math.sin(Math.min(1, p / 0.92) * Math.PI) : 0;

        flareCoreMat.opacity = burnAmt * 0.96;
        flareCore.scale.setScalar(0.55 + burnAmt * (1.45 + Math.sin(elapsed * 42) * 0.18));

        flareHaloMat.opacity = burnAmt * 0.42;
        flareHalo.scale.setScalar(0.8 + burnAmt * (1.85 + Math.cos(elapsed * 28) * 0.25));

        rayMat.opacity = burnAmt * 0.72;
        raysGroup.rotation.z = elapsed * 2.4;
        raysGroup.scale.setScalar(0.65 + burnAmt * 1.3);

        flareLight.intensity = burnAmt * 9.5 * speed;

        ribbon.scale.x = Math.max(0.16, 1 - p * 0.84);
        ribbonMat.emissive.setHex(burning ? 0xffffff : 0x000000);
        ribbonMat.emissiveIntensity = burnAmt * 3.8;

        ashPile.scale.setScalar(Math.max(0.02, p * 1.15));

        sparks.forEach((sp) => {
          sp.mesh.visible = burning;
          if (!burning) return;
          sp.life = (sp.life + dt * (1.4 + speed * 0.9)) % 1;
          sp.mesh.position.set(
            sp.vx * sp.life * 0.92,
            1.7 + sp.vy * sp.life * 0.72 - sp.life * sp.life * 1.35,
            sp.vz * sp.life * 0.92
          );
          sp.mesh.scale.setScalar(sp.scaleBase * Math.max(0.12, 1 - sp.life));
        });

        smokeParticles.forEach((sm) => {
          sm.mesh.visible = burning || (state.active && p >= 0.9);
          if (!sm.mesh.visible) return;
          sm.life = (sm.life + dt * 0.35 * speed) % 1;
          sm.mesh.position.set(
            sm.xOff + Math.sin(elapsed * 1.3 + sm.life * 5) * 0.22,
            1.8 + sm.life * 2.0,
            sm.zOff + Math.cos(elapsed * 1.1 + sm.life * 4) * 0.2
          );
          sm.mesh.scale.setScalar(0.5 + sm.life * 2.2);
          sm.mat.opacity = Math.sin(sm.life * Math.PI) * (burning ? 0.34 : 0.16);
        });
      }
    },
  };
}
