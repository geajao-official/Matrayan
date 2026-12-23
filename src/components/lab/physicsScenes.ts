import * as THREE from 'three';
import { BuiltLabScene, makeFloorGrid, makeGaugeTexture } from './LabSceneBuilders';

function makeLabelSprite(text: string, color = '#0f172a', bg = 'rgba(255,255,255,0.92)'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(4, 8, 248, 48);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 8, 248, 48);
  ctx.fillStyle = color;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.4, 1);
  return sprite;
}

/** Vernier Calipers: measuring a rectangular matchbox/block */
export function buildVernierScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(9, 6));

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.32 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65, metalness: 0.08 });

  // Main graduated scale canvas
  const scaleCanvas = document.createElement('canvas');
  scaleCanvas.width = 512;
  scaleCanvas.height = 96;
  const sctx = scaleCanvas.getContext('2d')!;
  sctx.fillStyle = '#e2e8f0';
  sctx.fillRect(0, 0, 512, 96);
  sctx.strokeStyle = '#0f172a';
  sctx.fillStyle = '#0f172a';
  sctx.font = 'bold 18px monospace';
  for (let i = 0; i <= 50; i++) {
    const x = 16 + i * 9.6;
    const h = i % 10 === 0 ? 34 : i % 5 === 0 ? 24 : 14;
    sctx.lineWidth = i % 5 === 0 ? 2 : 1;
    sctx.beginPath();
    sctx.moveTo(x, 96);
    sctx.lineTo(x, 96 - h);
    sctx.stroke();
    if (i % 10 === 0) sctx.fillText(String(i / 10), x - 5, 42);
  }
  const scaleTex = new THREE.CanvasTexture(scaleCanvas);
  scaleTex.colorSpace = THREE.SRGBColorSpace;

  const caliperRoot = new THREE.Group();
  caliperRoot.position.set(0, 1.35, 0);
  group.add(caliperRoot);

  // Main Beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 0.14), steelMat);
  beam.castShadow = true;
  caliperRoot.add(beam);

  const scaleFace = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 0.36),
    new THREE.MeshBasicMaterial({ map: scaleTex })
  );
  scaleFace.position.z = 0.075;
  caliperRoot.add(scaleFace);

  // Fixed jaw
  const fixedJaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.45, 0.14), darkSteel);
  fixedJaw.position.set(-2.35, -0.52, 0);
  fixedJaw.castShadow = true;
  caliperRoot.add(fixedJaw);
  const fixedInner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.12), darkSteel);
  fixedInner.position.set(-2.38, 0.42, 0);
  caliperRoot.add(fixedInner);

  // Sliding Vernier jaw
  const slider = new THREE.Group();
  const sliderCollar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.22), darkSteel);
  sliderCollar.castShadow = true;
  slider.add(sliderCollar);
  const slidingJaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.45, 0.14), darkSteel);
  slidingJaw.position.set(-0.42, -0.52, 0);
  slider.add(slidingJaw);
  const slidingInner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.12), darkSteel);
  slidingInner.position.set(-0.45, 0.42, 0);
  slider.add(slidingInner);
  const thumbScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 16), steelMat);
  thumbScrew.position.set(0.25, 0.36, 0);
  slider.add(thumbScrew);
  caliperRoot.add(slider);

  // Rectangular matchbox / specimen between jaws
  const block = new THREE.Mesh(new THREE.BoxGeometry(1, 0.62, 0.45), boxMat);
  block.castShadow = true;
  block.receiveShadow = true;
  caliperRoot.add(block);

  const label = makeLabelSprite('cm scale');
  label.position.set(0, 2.35, 0);
  group.add(label);

  return {
    group,
    cameraPos: [0, 2.1, 6.2],
    cameraTarget: [0, 1.15, 0],
    update: (_elapsed, _dt, state) => {
      const lengthCm = THREE.MathUtils.clamp(state.labParamA ?? 3.6, 1.0, 6.0);
      const widthCm = THREE.MathUtils.clamp(state.labParamB ?? 2.4, 1.0, 4.0);
      const heightCm = THREE.MathUtils.clamp(state.labParamC ?? 1.4, 0.6, 2.5);
      const mode = state.labMode || 'length';
      const activeDim = mode === 'width' ? widthCm : mode === 'height' ? heightCm : lengthCm;

      const jawSpan = activeDim * 0.52;
      const fixedInnerEdge = -2.19;
      slider.position.x = fixedInnerEdge + jawSpan + 0.58;

      block.scale.set(jawSpan, 0.62, 0.45);
      block.position.set(fixedInnerEdge + jawSpan / 2, -0.78, 0);
      boxMat.color.setHex(mode === 'width' ? 0x0284c7 : mode === 'height' ? 0x16a34a : 0xd97706);
    },
    dispose: () => {
      scaleTex.dispose();
    },
  };
}

/** Screw Gauge: measuring circular copper wire diameter */
export function buildScrewGaugeScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.88, roughness: 0.2 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.85, roughness: 0.24 });

  // U-Frame
  const uCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.35, 1.75, 0),
    new THREE.Vector3(-1.5, 0.72, 0),
    new THREE.Vector3(-0.35, 0.48, 0),
    new THREE.Vector3(0.65, 0.72, 0),
    new THREE.Vector3(0.65, 1.75, 0),
  ]);
  const uFrame = new THREE.Mesh(new THREE.TubeGeometry(uCurve, 44, 0.16, 16, false), frameMat);
  uFrame.castShadow = true;
  group.add(uFrame);

  // Anvil (fixed left face)
  const anvil = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.55, 20), chromeMat);
  anvil.rotation.z = Math.PI / 2;
  anvil.position.set(-1.12, 1.75, 0);
  group.add(anvil);

  // Sleeve barrel (right)
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.45, 24), chromeMat);
  sleeve.rotation.z = Math.PI / 2;
  sleeve.position.set(1.38, 1.75, 0);
  group.add(sleeve);

  // Spindle + rotating Thimble
  const spindleGroup = new THREE.Group();
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.7, 20), chromeMat);
  spindle.rotation.z = Math.PI / 2;
  spindle.position.set(0.0, 1.75, 0);
  spindleGroup.add(spindle);

  const thimble = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.15, 28), frameMat);
  thimble.rotation.z = Math.PI / 2;
  thimble.position.set(1.55, 1.75, 0);
  spindleGroup.add(thimble);

  // Knurl markers so rotation is clearly visible
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), chromeMat);
    rib.position.set(1.12, 1.75 + Math.cos(a) * 0.32, Math.sin(a) * 0.32);
    spindleGroup.add(rib);
  }
  const ratchet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 16), chromeMat);
  ratchet.rotation.z = Math.PI / 2;
  ratchet.position.set(2.3, 1.75, 0);
  spindleGroup.add(ratchet);
  group.add(spindleGroup);

  // Circular copper wire specimen held between anvil and spindle
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 24), copperMat);
  wire.rotation.x = Math.PI / 2;
  wire.position.set(-0.74, 1.75, 0);
  wire.castShadow = true;
  group.add(wire);

  return {
    group,
    cameraPos: [0.4, 2.2, 5.2],
    cameraTarget: [0.2, 1.4, 0],
    update: (_elapsed, _dt, state) => {
      const diamMm = THREE.MathUtils.clamp(state.labParamA ?? 1.8, 0.4, 4.0);
      const rVisual = 0.08 + diamMm * 0.09;
      wire.scale.set(rVisual / 0.1, 1, rVisual / 0.1);
      wire.position.x = -0.84 + rVisual;
      spindleGroup.position.x = Math.max(0, rVisual * 2 - 0.12);
      thimble.rotation.x = diamMm * Math.PI * 2;
      ratchet.rotation.x = diamMm * Math.PI * 2;
    },
  };
}

/** Speed & Motion: marble rolling down inclined plane */
export function buildSpeedMotionScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(11, 6));

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.85, roughness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });

  // Ramp Pivot (bottom-right end rests on floor)
  const rampLen = 6.2;
  const rampPivot = new THREE.Group();
  rampPivot.position.set(2.8, 0.12, 0);
  group.add(rampPivot);

  const plank = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.16, 1.1), woodMat);
  plank.position.set(-rampLen / 2, 0, 0);
  plank.castShadow = true;
  plank.receiveShadow = true;
  rampPivot.add(plank);

  // Side rails
  [-0.5, 0.5].forEach((z) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.12, 0.08), darkMat);
    rail.position.set(-rampLen / 2, 0.12, z);
    rampPivot.add(rail);
  });

  // Marble
  const marble = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 28), steelMat);
  marble.castShadow = true;
  rampPivot.add(marble);

  // Adjustable support stand
  const support = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1, 0.9), darkMat);
  support.castShadow = true;
  group.add(support);

  // Distance finish flag
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 10), darkMat);
  flagPole.position.set(2.9, 0.6, 0.72);
  group.add(flagPole);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.24, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 })
  );
  flag.position.set(3.1, 1.08, 0.72);
  group.add(flag);

  let simT = 0;

  return {
    group,
    cameraPos: [0, 2.8, 7.6],
    cameraTarget: [0, 1.0, 0],
    update: (_elapsed, dt, state) => {
      const angleDeg = THREE.MathUtils.clamp(state.labParamA ?? 20, 8, 40);
      const rad = THREE.MathUtils.degToRad(angleDeg);
      rampPivot.rotation.z = -rad;

      const supH = Math.sin(rad) * (rampLen - 0.6) + 0.06;
      support.scale.y = Math.max(0.1, supH);
      support.position.set(2.8 - Math.cos(rad) * (rampLen - 0.6), supH / 2, 0);

      const gEff = 9.81 * Math.sin(rad);
      const totalT = Math.sqrt((2 * 5.6) / Math.max(0.4, gEff));
      if (state.isPlaying) {
        simT += dt;
        if (simT > totalT + 0.9) simT = 0;
      }
      const tClamped = Math.min(simT, totalT);
      const dist = 0.5 * gEff * tClamped * tClamped;
      const xLocal = -rampLen + 0.35 + Math.min(5.6, dist);
      marble.position.set(xLocal, 0.32, 0);
      marble.rotation.z = -dist / 0.24;
    },
  };
}

/** Power Measurement: student running up a flight of stairs */
export function buildPowerStairsScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(10, 6));

  const stepMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

  const steps = 8;
  const stepW = 0.68;
  const stepH = 0.34;
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * stepH;
    const stair = new THREE.Mesh(new THREE.BoxGeometry(stepW, h, 1.8), i % 2 === 0 ? stepMat : sideMat);
    stair.position.set(-2.4 + i * stepW, h / 2, 0);
    stair.castShadow = true;
    stair.receiveShadow = true;
    group.add(stair);
  }

  // Articulated runner figure
  const runner = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.22), shirtMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  runner.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;
  runner.add(head);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.12), legMat);
  legL.position.set(-0.08, 0.34, 0.06);
  runner.add(legL);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.12), legMat);
  legR.position.set(0.08, 0.34, -0.06);
  runner.add(legR);
  group.add(runner);

  let phase = 0;

  return {
    group,
    cameraPos: [0.2, 2.8, 7.6],
    cameraTarget: [0.1, 1.4, 0],
    update: (_elapsed, dt, state) => {
      const runTime = THREE.MathUtils.clamp(state.labParamB ?? 4.5, 1.5, 12);
      if (state.isPlaying) {
        phase = (phase + dt / runTime) % 1;
      }
      const x = -2.4 + phase * (steps - 1) * stepW;
      const stepIdx = Math.floor(phase * (steps - 0.001));
      const y = (stepIdx + 1) * stepH + Math.abs(Math.sin(phase * Math.PI * steps)) * 0.18;
      runner.position.set(x, y, 0);
      legL.rotation.z = Math.sin(phase * Math.PI * steps * 2) * 0.65;
      legR.rotation.z = -legL.rotation.z;
    },
  };
}

/** Density: heavy solid object submerged in water measuring cylinder */
export function buildDensityScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    transmission: 0.85,
    thickness: 0.12,
    ior: 1.5,
    transparent: true,
    opacity: 0.52,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
    roughness: 0.18,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.2 });

  // Digital Balance Base
  const balance = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.34, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  balance.position.set(-1.35, 0.17, 0);
  balance.castShadow = true;
  group.add(balance);

  const gauge = makeGaugeTexture('MASS', 'g', '#0284c7');
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.72), new THREE.MeshBasicMaterial({ map: gauge.texture }));
  screen.position.set(-1.35, 0.42, 0.81);
  screen.rotation.x = -0.3;
  group.add(screen);

  // Graduated Cylinder (right)
  const cylBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.92, 0.16, 28),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 })
  );
  cylBase.position.set(1.05, 0.08, 0);
  group.add(cylBase);

  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.2, 32, 1, true), glassMat);
  cylinder.position.set(1.05, 1.72, 0);
  group.add(cylinder);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1, 28), waterMat);
  water.position.set(1.05, 0.6, 0);
  group.add(water);

  // Solid heavy object (moves from above cylinder into water)
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), stoneMat);
  stone.castShadow = true;
  group.add(stone);

  const thread = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  group.add(thread);

  let lastMass = -1;

  return {
    group,
    cameraPos: [0, 2.2, 5.8],
    cameraTarget: [0, 1.35, 0],
    update: (_elapsed, _dt, state) => {
      const massG = THREE.MathUtils.clamp(state.labParamA ?? 180, 50, 400);
      const volMl = THREE.MathUtils.clamp(state.labParamB ?? 45, 15, 90);
      const submerged = state.labActionActive !== false;

      const targetY = submerged ? 0.65 : 2.95;
      stone.position.x = 1.05;
      stone.position.y = THREE.MathUtils.lerp(stone.position.y || targetY, targetY, 0.12);
      const sScale = 0.7 + (volMl / 90) * 0.55;
      stone.scale.setScalar(sScale);

      thread.position.set(1.05, stone.position.y + 1.15, 0);

      const baseWaterH = 1.55;
      const dispH = submerged ? (volMl / 100) * 1.15 : 0;
      const h = baseWaterH + dispH;
      water.scale.y = h;
      water.position.y = 0.16 + h / 2;

      if (Math.abs(lastMass - massG) > 0.5) {
        gauge.draw(massG, 400);
        lastMass = massG;
      }
    },
    dispose: () => {
      gauge.texture.dispose();
    },
  };
}

/** Thermal Properties: melting point of ice (0°C) & boiling point of water (100°C) */
export function buildThermalScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    transmission: 0.85,
    thickness: 0.1,
    transparent: true,
    opacity: 0.5,
  });

  // Bunsen burner
  const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.18, 24), darkMat);
  burnerBase.position.y = 0.09;
  group.add(burnerBase);
  const burnerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 16), darkMat);
  burnerTube.position.y = 0.55;
  group.add(burnerTube);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.85 })
  );
  flame.position.y = 1.18;
  group.add(flame);

  // Tripod stand
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.55, 10), darkMat);
    leg.position.set(Math.cos(a) * 0.78, 0.72, Math.sin(a) * 0.78);
    group.add(leg);
  }
  const gauze = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.05, 24), darkMat);
  gauze.position.y = 1.48;
  group.add(gauze);

  // Beaker
  const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.55, 32, 1, true), glassMat);
  beaker.position.y = 2.28;
  group.add(beaker);

  const liquidMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65, roughness: 0.15 });
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.71, 0.95, 28), liquidMat);
  liquid.position.y = 2.02;
  group.add(liquid);

  // Ice cubes
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.12, transparent: true, opacity: 0.86 });
  const iceCubes: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), iceMat);
    cube.position.set(Math.cos(i * 1.3) * 0.32, 2.38, Math.sin(i * 1.3) * 0.32);
    cube.rotation.set(i * 0.4, i * 0.6, 0.2);
    group.add(cube);
    iceCubes.push(cube);
  }

  // Bubbles (boiling)
  const bubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.05 + (i % 3) * 0.02, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })
    );
    b.position.set((Math.random() - 0.5) * 0.9, 1.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.9);
    group.add(b);
    bubbles.push(b);
  }

  // Thermometer
  const thermGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.4, 16), glassMat);
  thermGlass.position.set(0.36, 3.05, 0);
  group.add(thermGlass);
  const mercury = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 1, 12),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  mercury.position.set(0.36, 2.1, 0);
  group.add(mercury);

  return {
    group,
    cameraPos: [0, 2.6, 5.8],
    cameraTarget: [0, 1.9, 0],
    update: (elapsed, dt, state) => {
      const heat = THREE.MathUtils.clamp(state.labParamA ?? 0.35, 0, 1);
      // Map heat 0..1 to temperature curve with plateaus at 0°C and 100°C
      let tempC = 0;
      if (heat < 0.28) tempC = 0;
      else if (heat < 0.72) tempC = ((heat - 0.28) / 0.44) * 100;
      else tempC = 100;

      flame.scale.set(0.8 + heat * 0.5, 0.5 + heat * 1.1 + Math.sin(elapsed * 18) * 0.08, 0.8 + heat * 0.5);
      flame.visible = heat > 0.04;

      // Ice shrinks during 0..0.32
      const iceScale = THREE.MathUtils.clamp(1 - heat / 0.32, 0, 1);
      iceCubes.forEach((c) => {
        c.visible = iceScale > 0.05;
        c.scale.setScalar(iceScale);
      });

      // Mercury column height
      const mercH = 0.25 + ((tempC + 10) / 120) * 1.85;
      mercury.scale.y = mercH;
      mercury.position.y = 1.95 + mercH / 2;

      // Bubbles rise rapidly near boiling
      const isBoiling = tempC >= 92;
      bubbles.forEach((b, i) => {
        b.visible = isBoiling || (tempC > 60 && i < 5);
        if (b.visible) {
          b.position.y += dt * (isBoiling ? 1.8 : 0.6);
          if (b.position.y > 2.55) b.position.y = 1.6;
        }
      });
    },
  };
}

/** Optics: Concave mirror & Convex lens image formation */
export function buildOpticsMirrorsScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(11, 6));

  // Optical Bench
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.24, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
  );
  bench.position.y = 0.12;
  group.add(bench);

  // Axis line
  const axis = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.02, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
  );
  axis.position.y = 1.45;
  group.add(axis);

  // Optic element at x=0 (Convex lens or Concave mirror)
  const opticGroup = new THREE.Group();
  opticGroup.position.set(0, 1.45, 0);
  const lensMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 32, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      roughness: 0.06,
      transmission: 0.85,
      thickness: 0.4,
      transparent: true,
      opacity: 0.55,
    })
  );
  lensMesh.scale.set(0.18, 1.0, 0.65);
  opticGroup.add(lensMesh);

  const mirrorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 0.12, 32, 1, false, -Math.PI / 2, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.08, side: THREE.DoubleSide })
  );
  mirrorMesh.rotation.z = Math.PI / 2;
  opticGroup.add(mirrorMesh);
  group.add(opticGroup);

  // Focal markers
  const fMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const fLeft = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), fMat);
  const fRight = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), fMat);
  group.add(fLeft, fRight);

  // Object arrow (upright blue)
  const objGroup = new THREE.Group();
  const objMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
  const objShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 12), objMat);
  objShaft.position.y = 0.45;
  const objHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 14), objMat);
  objHead.position.y = 1.0;
  objGroup.add(objShaft, objHead);
  objGroup.position.y = 1.45;
  group.add(objGroup);

  // Image arrow (real = emerald inverted, virtual = violet upright)
  const imgGroup = new THREE.Group();
  const imgMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35, transparent: true, opacity: 0.85 });
  const imgShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.9, 12), imgMat);
  imgShaft.position.y = 0.45;
  const imgHead = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 14), imgMat);
  imgHead.position.y = 1.0;
  imgGroup.add(imgShaft, imgHead);
  imgGroup.position.y = 1.45;
  group.add(imgGroup);

  return {
    group,
    cameraPos: [0, 2.5, 7.8],
    cameraTarget: [0, 1.4, 0],
    update: (_elapsed, _dt, state) => {
      const u = THREE.MathUtils.clamp(state.labParamA ?? 2.8, 0.8, 4.2);
      const f = THREE.MathUtils.clamp(state.labParamB ?? 1.4, 0.9, 2.2);
      const mode = state.labMode || 'lens'; // 'lens' | 'mirror'

      lensMesh.visible = mode === 'lens';
      mirrorMesh.visible = mode === 'mirror';

      fLeft.position.set(-f, 1.45, 0);
      fRight.position.set(f, 1.45, 0);
      fRight.visible = mode === 'lens';

      objGroup.position.x = -u;

      const denom = 1 / f - 1 / u;
      if (Math.abs(denom) < 0.04) {
        imgGroup.visible = false;
        return;
      }
      imgGroup.visible = true;
      const v = 1 / denom;
      const mag = -v / u;
      const clampedMag = THREE.MathUtils.clamp(mag, -2.1, 2.1);

      const isReal = v > 0;
      imgGroup.position.x = mode === 'lens' ? THREE.MathUtils.clamp(v, -4.3, 4.3) : THREE.MathUtils.clamp(-v, -4.3, 4.3);
      imgGroup.scale.set(1, Math.abs(clampedMag), 1);
      imgGroup.rotation.z = clampedMag < 0 ? Math.PI : 0;
      imgMat.color.setHex(isReal ? 0x16a34a : 0x7c3aed);
      imgMat.opacity = isReal ? 0.92 : 0.55;
    },
  };
}

/** Static Electricity: Gold-leaf electroscope with charged rod */
export function buildStaticElectricityScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(8, 6));

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.06,
    transmission: 0.88,
    thickness: 0.14,
    transparent: true,
    opacity: 0.45,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.22 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });

  // Electroscope flask + brass cap
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.2, 0.2, 28),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  base.position.y = 0.1;
  group.add(base);

  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.9, 32), glassMat);
  jar.position.y = 1.15;
  group.add(jar);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 16), brassMat);
  stem.position.y = 1.85;
  group.add(stem);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 28), brassMat);
  cap.position.y = 2.65;
  group.add(cap);

  // Two hinged gold leaves
  const leafL = new THREE.Group();
  leafL.position.set(0, 1.45, 0);
  const meshL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.65, 0.22), brassMat);
  meshL.position.y = -0.32;
  leafL.add(meshL);
  group.add(leafL);

  const leafR = new THREE.Group();
  leafR.position.set(0, 1.45, 0);
  const meshR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.65, 0.22), brassMat);
  meshR.position.y = -0.32;
  leafR.add(meshR);
  group.add(leafR);

  // Charged ebonite/glass rod hovering above cap
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 16), rodMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 3.6, 0);
  group.add(rod);

  return {
    group,
    cameraPos: [0, 2.5, 5.8],
    cameraTarget: [0, 1.75, 0],
    update: (elapsed, _dt, state) => {
      const charge = THREE.MathUtils.clamp(state.labParamA ?? 0.65, 0, 1);
      const isPositive = state.labMode === 'glass';
      rodMat.color.setHex(isPositive ? 0x0284c7 : 0x1e293b);
      rod.position.y = 3.85 - charge * 0.95;

      const spread = charge * 0.72 + Math.sin(elapsed * 2.5) * 0.02 * charge;
      leafL.rotation.z = -spread;
      leafR.rotation.z = spread;
    },
  };
}
