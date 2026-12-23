import * as THREE from 'three';
import { BuiltLabScene, LabControlState } from './LabSceneBuilders';

function makeBenchPedestal(group: THREE.Group, width = 5.4, depth = 3.8) {
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.14, depth),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75, metalness: 0.05 })
  );
  base.position.y = -0.07;
  base.receiveShadow = true;
  group.add(base);
}

/**
 * Builds an interactive 3D Plant Cell cutaway (Class 9-10 Biology):
 * cellulose cell wall, plasma membrane, central vacuole, nucleus + nucleolus,
 * chloroplasts with grana stacks, mitochondria, ER, Golgi, ribosomes.
 */
export function buildPlantCellScene(): BuiltLabScene {
  const group = new THREE.Group();
  makeBenchPedestal(group, 5.2, 4.0);

  const cell = new THREE.Group();
  cell.position.y = 1.35;
  group.add(cell);

  // Outer cellulose cell wall (hexagonal rounded cutaway tray)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.65,
    metalness: 0.05,
  });
  const innerWallMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    roughness: 0.5,
  });

  // Back/side wall shell
  const wallBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.55, 2.5), wallMat);
  wallBase.position.y = -0.35;
  wallBase.castShadow = true;
  wallBase.receiveShadow = true;
  cell.add(wallBase);

  const rimThickness = 0.18;
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.78, rimThickness), wallMat);
  wallBack.position.set(0, 0.25, -1.16);
  cell.add(wallBack);
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(rimThickness, 0.78, 2.5), wallMat);
  wallLeft.position.set(-1.66, 0.25, 0);
  cell.add(wallLeft);
  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(rimThickness, 0.78, 2.5), wallMat);
  wallRight.position.set(1.66, 0.25, 0);
  cell.add(wallRight);
  const wallFront = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.78, rimThickness), wallMat);
  wallFront.position.set(0, 0.25, 1.16);
  cell.add(wallFront);

  // Inner cytoplasm layer
  const cytoMat = new THREE.MeshStandardMaterial({
    color: 0xbbf7d0,
    roughness: 0.35,
    transparent: true,
    opacity: 0.9,
  });
  const cyto = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.38, 2.12), cytoMat);
  cyto.position.y = -0.02;
  cell.add(cyto);

  // Optional lid membrane toggled by Cutaway
  const lidMat = new THREE.MeshPhysicalMaterial({
    color: 0x4ade80,
    roughness: 0.22,
    transmission: 0.55,
    transparent: true,
    opacity: 0.55,
    thickness: 0.12,
  });
  const lid = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.1, 2.5), lidMat);
  lid.position.y = 0.68;
  cell.add(lid);

  // Huge Central Vacuole
  const vacuoleMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    transmission: 0.52,
    transparent: true,
    opacity: 0.78,
    thickness: 0.5,
  });
  const vacuole = new THREE.Mesh(new THREE.SphereGeometry(0.76, 32, 24), vacuoleMat);
  vacuole.scale.set(1.25, 0.56, 0.95);
  vacuole.position.set(-0.4, 0.24, 0.08);
  vacuole.castShadow = true;
  cell.add(vacuole);

  // Nucleus pushed to side by large vacuole
  const nucleusGroup = new THREE.Group();
  nucleusGroup.position.set(0.95, 0.28, -0.25);
  const nucEnv = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 28, 20),
    new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.42 })
  );
  nucEnv.scale.set(1, 0.85, 1);
  nucleusGroup.add(nucEnv);
  const nucleolus = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.35 })
  );
  nucleolus.position.set(0.06, 0.14, 0.18);
  nucleusGroup.add(nucleolus);
  cell.add(nucleusGroup);

  // Chloroplasts with internal grana discs
  const chloroplasts: THREE.Group[] = [];
  const cpPositions: [number, number, number][] = [
    [-1.18, 0.22, -0.68],
    [-1.22, 0.24, 0.62],
    [0.15, 0.22, -0.78],
    [1.15, 0.23, 0.62],
    [-0.25, 0.2, 0.82],
    [0.52, 0.22, 0.78],
  ];
  cpPositions.forEach((pos, i) => {
    const cp = new THREE.Group();
    cp.position.set(...pos);
    cp.rotation.y = i * 0.9;
    const shell = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.24, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 })
    );
    shell.rotation.z = Math.PI / 2;
    cp.add(shell);

    for (let g = -1; g <= 1; g++) {
      const granum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12),
        innerWallMat
      );
      granum.position.set(g * 0.1, 0.07, 0);
      cp.add(granum);
    }
    chloroplasts.push(cp);
    cell.add(cp);
  });

  // Mitochondria (orange bean-shaped)
  const mitoCoords: [number, number, number][] = [
    [0.65, 0.24, -0.76],
    [-0.85, 0.22, 0.78],
    [1.24, 0.24, 0.15],
  ];
  const mitoMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 });
  const mitos: THREE.Mesh[] = [];
  mitoCoords.forEach((pos, i) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 6, 12), mitoMat);
    m.rotation.set(0.15, i * 1.1, Math.PI / 2);
    m.position.set(...pos);
    mitos.push(m);
    cell.add(m);
  });

  // Golgi apparatus (curved stacked pink ribbons)
  const golgiMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.16 + i * 0.03, 0.022, 8, 24, Math.PI), golgiMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(0.32, 0.2 + i * 0.015, 0.42);
    cell.add(rib);
  }

  // Ribosome dots
  const riboGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const riboMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  for (let i = 0; i < 18; i++) {
    const dot = new THREE.Mesh(riboGeo, riboMat);
    const ang = (i / 18) * Math.PI * 2;
    dot.position.set(Math.cos(ang) * 1.25, 0.21, Math.sin(ang) * 0.75);
    cell.add(dot);
  }

  return {
    group,
    cameraPos: [0, 4.4, 5.2],
    cameraTarget: [0, 1.1, 0],
    update: (elapsed, dt, state: LabControlState) => {
      const cutaway = state.showCutaway !== false;
      wallFront.visible = !cutaway;
      lid.visible = !cutaway;
      if (state.isPlaying) {
        cell.rotation.y += dt * 0.14;
        vacuole.scale.set(
          1.25 + Math.sin(elapsed * 1.2) * 0.02,
          0.56 + Math.cos(elapsed * 1.2) * 0.015,
          0.95 + Math.sin(elapsed * 1.2) * 0.02
        );
        chloroplasts.forEach((cp, i) => {
          cp.position.y = 0.22 + Math.sin(elapsed * 1.6 + i) * 0.035;
        });
        mitos.forEach((m, i) => {
          m.position.y = 0.23 + Math.cos(elapsed * 1.8 + i) * 0.03;
        });
      }
    },
  };
}

/**
 * Builds an interactive 3D Animal Cell cutaway (Class 9-10 Biology):
 * flexible plasma membrane, nucleus + nucleolus + chromatin, mitochondria,
 * centriole pair, Golgi apparatus, lysosomes, rough ER.
 */
export function buildAnimalCellScene(): BuiltLabScene {
  const group = new THREE.Group();
  makeBenchPedestal(group, 5.0, 4.0);

  const cell = new THREE.Group();
  cell.position.y = 1.45;
  group.add(cell);

  // Outer translucent hemisphere membrane (bottom half solid-looking)
  const membraneMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.35,
    metalness: 0.04,
  });
  const lowerBowl = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 36, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    membraneMat
  );
  lowerBowl.castShadow = true;
  lowerBowl.receiveShadow = true;
  cell.add(lowerBowl);

  // Cutaway cytoplasm plane
  const cytoDisk = new THREE.Mesh(
    new THREE.CircleGeometry(1.52, 40),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.45 })
  );
  cytoDisk.rotation.x = -Math.PI / 2;
  cell.add(cytoDisk);

  // Upper dome (hidden in cutaway mode)
  const upperDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.2,
      transmission: 0.6,
      transparent: true,
      opacity: 0.45,
    })
  );
  cell.add(upperDome);

  // Nucleus in center
  const nucleus = new THREE.Mesh(
    new THREE.SphereGeometry(0.54, 28, 20),
    new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.38 })
  );
  nucleus.position.set(0, 0.2, 0);
  cell.add(nucleus);

  const nucleolus = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.3 })
  );
  nucleolus.position.set(0.1, 0.35, 0.22);
  cell.add(nucleolus);

  // Rough ER concentric torus wraps around nucleus
  const erMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.42 });
  for (let i = 0; i < 3; i++) {
    const er = new THREE.Mesh(
      new THREE.TorusGeometry(0.72 + i * 0.14, 0.045, 10, 28, Math.PI * 1.15),
      erMat
    );
    er.rotation.x = Math.PI / 2;
    er.rotation.z = i * 0.3;
    er.position.y = 0.09 + i * 0.02;
    cell.add(er);
  }

  // Mitochondria
  const mitoMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38 });
  const mitos: THREE.Mesh[] = [];
  const mitoPos: [number, number, number][] = [
    [-0.95, 0.16, 0.48],
    [0.98, 0.16, 0.38],
    [-0.78, 0.16, -0.78],
    [0.85, 0.16, -0.68],
    [0.12, 0.16, 1.05],
  ];
  mitoPos.forEach((p, idx) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 6, 14), mitoMat);
    m.rotation.set(0, idx * 0.75, Math.PI / 2);
    m.position.set(...p);
    mitos.push(m);
    cell.add(m);
  });

  // Centrosome / perpendicular centrioles pair
  const centMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 });
  const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12), centMat);
  c1.position.set(-0.22, 0.22, -0.95);
  c1.rotation.z = Math.PI / 2;
  cell.add(c1);
  const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12), centMat);
  c2.position.set(-0.1, 0.22, -0.82);
  c2.rotation.x = Math.PI / 2;
  cell.add(c2);

  // Lysosomes (bright green vesicles)
  const lysoMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.3 });
  const lysos: THREE.Mesh[] = [];
  [
    [0.48, 0.16, 0.92],
    [-1.12, 0.16, -0.15],
    [0.62, 0.16, -1.02],
  ].forEach((p) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), lysoMat);
    l.position.set(p[0], p[1], p[2]);
    lysos.push(l);
    cell.add(l);
  });

  // Golgi apparatus
  const golgiMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.38 });
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.18 + i * 0.035, 0.024, 8, 22, Math.PI), golgiMat);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -0.8;
    rib.position.set(-0.52, 0.14 + i * 0.015, 0.85);
    cell.add(rib);
  }

  return {
    group,
    cameraPos: [0, 4.2, 4.9],
    cameraTarget: [0, 1.25, 0],
    update: (elapsed, dt, state: LabControlState) => {
      upperDome.visible = state.showCutaway === false;
      if (state.isPlaying) {
        cell.rotation.y += dt * 0.16;
        mitos.forEach((m, i) => {
          m.position.y = 0.16 + Math.sin(elapsed * 2 + i) * 0.03;
        });
        lysos.forEach((l, i) => {
          l.position.y = 0.16 + Math.cos(elapsed * 2.2 + i) * 0.03;
        });
      }
    },
  };
}

/**
 * Builds an animated beating 3D Human Heart cutaway (Class 9-10 Biology)
 * showing 4 chambers, Aorta, Vena Cava, Pulmonary vessels, and live red/blue blood flow.
 */
export function buildHeartScene(): BuiltLabScene {
  const group = new THREE.Group();
  makeBenchPedestal(group, 4.8, 3.6);

  const heart = new THREE.Group();
  heart.position.y = 1.65;
  group.add(heart);

  const oxyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36 });
  const oxyDarkMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42 });
  const deoxyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.38 });
  const deoxyDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.44 });
  const septumMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.5 });

  // Lower ventricles group (contracts slightly after atria for realistic lub-dub beat)
  const ventricles = new THREE.Group();
  heart.add(ventricles);

  // Right Ventricle (viewer's left side in anatomical front view)
  const rv = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 20), deoxyDarkMat);
  rv.scale.set(0.86, 1.28, 0.72);
  rv.position.set(-0.34, -0.35, 0);
  rv.rotation.z = -0.22;
  ventricles.add(rv);

  // Left Ventricle (thicker muscular wall, tilted apex)
  const lv = new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 20), oxyDarkMat);
  lv.scale.set(0.92, 1.38, 0.76);
  lv.position.set(0.32, -0.42, 0);
  lv.rotation.z = -0.28;
  ventricles.add(lv);

  // Visible front septum ridge
  const septum = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.78), septumMat);
  septum.position.set(0, -0.35, 0.08);
  septum.rotation.z = -0.2;
  ventricles.add(septum);

  // Upper atria group
  const atria = new THREE.Group();
  heart.add(atria);

  const ra = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), deoxyMat);
  ra.position.set(-0.46, 0.42, -0.05);
  atria.add(ra);

  const la = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), oxyMat);
  la.position.set(0.42, 0.44, -0.05);
  atria.add(la);

  // Great vessels
  // Aortic Arch (red)
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 0.4, 0.05),
    new THREE.Vector3(0.05, 1.05, 0.0),
    new THREE.Vector3(0.35, 1.25, -0.18),
    new THREE.Vector3(0.55, 0.92, -0.38),
  ]);
  const aorta = new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 28, 0.16, 14, false), oxyMat);
  heart.add(aorta);

  // Superior & Inferior Vena Cava (blue)
  const svcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 1.25, -0.15),
    new THREE.Vector3(-0.56, 0.75, -0.1),
    new THREE.Vector3(-0.48, 0.45, -0.05),
  ]);
  heart.add(new THREE.Mesh(new THREE.TubeGeometry(svcCurve, 18, 0.13, 12, false), deoxyMat));

  // Pulmonary Artery (blue arch branching left)
  const pulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.25, 0.26),
    new THREE.Vector3(-0.1, 0.88, 0.22),
    new THREE.Vector3(-0.75, 0.95, 0.12),
  ]);
  heart.add(new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, 22, 0.12, 12, false), deoxyMat));

  // Blood flow particles (blue deoxygenated & red oxygenated)
  const blueFlowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 1.2, -0.14),
    new THREE.Vector3(-0.48, 0.45, 0.15),
    new THREE.Vector3(-0.36, -0.45, 0.42),
    new THREE.Vector3(-0.18, 0.4, 0.48),
    new THREE.Vector3(-0.72, 0.95, 0.16),
  ]);
  const redFlowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.88, 0.55, 0.05),
    new THREE.Vector3(0.42, 0.42, 0.28),
    new THREE.Vector3(0.32, -0.52, 0.46),
    new THREE.Vector3(0.12, 0.55, 0.24),
    new THREE.Vector3(0.32, 1.24, -0.14),
  ]);

  const cellGeo = new THREE.SphereGeometry(0.065, 10, 10);
  const blueCells: THREE.Mesh[] = [];
  const redCells: THREE.Mesh[] = [];
  const blueCellMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x1d4ed8, emissiveIntensity: 0.35 });
  const redCellMat = new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xb91c1c, emissiveIntensity: 0.35 });

  for (let i = 0; i < 8; i++) {
    const bc = new THREE.Mesh(cellGeo, blueCellMat);
    const rc = new THREE.Mesh(cellGeo, redCellMat);
    blueCells.push(bc);
    redCells.push(rc);
    heart.add(bc, rc);
  }

  // Front cutaway cover plate toggled when cutaway is off
  const outerWrap = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 24, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xfecaca,
      roughness: 0.4,
      transparent: true,
      opacity: 0.28,
    })
  );
  outerWrap.scale.set(1.05, 1.22, 0.72);
  outerWrap.position.y = -0.12;
  heart.add(outerWrap);

  let beatPhase = 0;

  return {
    group,
    cameraPos: [0, 2.2, 4.9],
    cameraTarget: [0, 1.55, 0],
    update: (_elapsed, dt, state: LabControlState) => {
      const bpm = state.heartBpm ?? 72;
      outerWrap.visible = state.showCutaway === false;

      if (state.isPlaying) {
        const bps = bpm / 60;
        beatPhase = (beatPhase + dt * bps) % 1;

        // Dual lub-dub pulse curve
        const atriumPulse = Math.exp(-Math.pow((beatPhase - 0.14) / 0.08, 2));
        const ventPulse = Math.exp(-Math.pow((beatPhase - 0.32) / 0.09, 2));

        const aScale = 1 + atriumPulse * 0.09;
        atria.scale.set(aScale, aScale, aScale);
        const vScale = 1 + ventPulse * 0.11;
        ventricles.scale.set(vScale, vScale * 1.02, vScale);

        blueCells.forEach((c, idx) => {
          const t = (beatPhase * 0.8 + idx / blueCells.length) % 1;
          c.position.copy(blueFlowCurve.getPointAt(Math.max(0, Math.min(1, t))));
        });
        redCells.forEach((c, idx) => {
          const t = (beatPhase * 0.8 + idx / redCells.length) % 1;
          c.position.copy(redFlowCurve.getPointAt(Math.max(0, Math.min(1, t))));
        });

        heart.rotation.y += dt * 0.1;
      }
    },
  };
}
