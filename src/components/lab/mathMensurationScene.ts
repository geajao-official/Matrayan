import * as THREE from 'three';
import { BuiltLabScene, makeFloorGrid } from './LabSceneBuilders';

/** Higher Math: 3D Mensuration — Rectangular Solid (cuboid) & Sphere/Football */
export function buildMensurationScene(): BuiltLabScene {
  const group = new THREE.Group();
  group.add(makeFloorGrid(10, 6));

  // Rectangular solid (cuboid) with space diagonal wire
  const boxGroup = new THREE.Group();
  boxGroup.position.set(-1.7, 1.15, 0);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.42,
    roughness: 0.25,
  });
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), boxMat);
  boxGroup.add(boxMesh);

  const edgeLines = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0x0f172a })
  );
  boxGroup.add(edgeLines);

  // Diagonal line
  const diagGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.5, -0.5, -0.5),
    new THREE.Vector3(0.5, 0.5, 0.5),
  ]);
  const diagLine = new THREE.Line(diagGeo, new THREE.LineBasicMaterial({ color: 0xdc2626 }));
  boxGroup.add(diagLine);
  group.add(boxGroup);

  // Sphere / Football
  const sphereGroup = new THREE.Group();
  sphereGroup.position.set(1.9, 1.25, 0);
  const sphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 32),
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      transparent: true,
      opacity: 0.45,
      roughness: 0.28,
    })
  );
  sphereGroup.add(sphereMesh);

  const wireSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.01, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x14532d, wireframe: true, transparent: true, opacity: 0.55 })
  );
  sphereGroup.add(wireSphere);
  group.add(sphereGroup);

  return {
    group,
    cameraPos: [0, 2.8, 7.6],
    cameraTarget: [0, 1.2, 0],
    update: (_elapsed, dt, state) => {
      const l = THREE.MathUtils.clamp(state.labParamA ?? 2.2, 0.8, 3.2);
      const w = THREE.MathUtils.clamp(state.labParamB ?? 1.4, 0.8, 2.6);
      const r = THREE.MathUtils.clamp(state.labParamC ?? 1.0, 0.5, 1.7);
      const h = 1.4;

      boxGroup.scale.set(l, h, w);
      boxGroup.position.y = h / 2 + 0.08;
      sphereGroup.scale.setScalar(r);
      sphereGroup.position.y = r + 0.08;

      if (state.isPlaying) {
        boxGroup.rotation.y += dt * 0.25;
        sphereGroup.rotation.y += dt * 0.35;
      }
    },
  };
}
