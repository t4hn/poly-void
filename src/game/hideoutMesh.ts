import * as THREE from 'three';
import { HIDEOUT_CONFIG } from './hideoutStructures';
import { attachFacetOutlines, createFlatMaterial } from './LowPolyHelpers';

export interface HideoutMeshBuildHooks {
  spinGroup: THREE.Group;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  strobeMeshes: THREE.MeshStandardMaterial[];
}

export interface HideoutMaterialSet {
  rockMat: THREE.MeshStandardMaterial;
  cragMat: THREE.MeshStandardMaterial;
  scrapArmorMat: THREE.MeshStandardMaterial;
  trussMat: THREE.MeshStandardMaterial;
  roseBeaconMat: THREE.MeshStandardMaterial;
  magentaBeaconMat: THREE.MeshStandardMaterial;
}

/**
 * Deterministically deforms a low-poly icosahedron into a craggy asteroid shell,
 * flattening the +Z docking face slightly so the camouflaged bay collar nests
 * cleanly into the rock mass.
 */
function buildCamouflagedAsteroidRockGeometry(
  radius: number,
  seed: number,
  flattenFrontZ: boolean
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.max(0.001, Math.hypot(vx, vy, vz));
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;

    // Deterministic multi-frequency crag noise
    const waveA = Math.sin(nx * 4.3 + seed) * Math.cos(ny * 3.7 - seed * 0.7);
    const waveB = Math.sin(nz * 5.1 + nx * 2.9 + seed * 1.3);
    let scale = 0.86 + waveA * 0.16 + waveB * 0.11;

    // Keep the forward bay corridor clear around +Z
    if (flattenFrontZ && nz > 0.45) {
      const frontBlend = Math.min(1, (nz - 0.45) / 0.55);
      scale = scale * (1 - frontBlend * 0.34);
    }

    pos.setXYZ(i, vx * scale, vy * scale, vz * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the procedural low-poly Smuggler's Hideout 3D structure:
 * - Camouflaged dark basalt asteroid body sculpted around a recessed docking bay
 * - Asymmetric flanking rock spurs so it blends into asteroid belts from afar
 * - Bolted scrap hull plating, dark steel truss ribs, fuel pods, and comms masts
 * - Rose/magenta strobe beacons (dark before discovery, lit once discovered)
 *
 * All geometries and materials are tracked via `hooks.trackGeo` / `hooks.trackMat`
 * so `Station.dispose()` releases 100% of GPU resources cleanly.
 */
export function buildSmugglerHideoutMesh(hooks: HideoutMeshBuildHooks): HideoutMaterialSet {
  const { spinGroup, trackGeo, trackMat, strobeMeshes } = hooks;
  const frontZ = HIDEOUT_CONFIG.bayFrontZ;

  const rockMat = trackMat(createFlatMaterial(0x4b4e57, { roughness: 0.94, metalness: 0.08 }));
  const cragMat = trackMat(createFlatMaterial(0x3a3d46, { roughness: 0.96, metalness: 0.06 }));
  const scrapArmorMat = trackMat(
    createFlatMaterial(0x313744, { roughness: 0.74, metalness: 0.42 })
  );
  const trussMat = trackMat(createFlatMaterial(0x525866, { roughness: 0.65, metalness: 0.55 }));
  const roseBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.2,
      roughness: 0.25,
      metalness: 0.1,
      flatShading: true,
    })
  );
  const magentaBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xe879f9,
      emissiveIntensity: 2.0,
      roughness: 0.25,
      metalness: 0.1,
      flatShading: true,
    })
  );

  // 1. Primary sculpted asteroid rock shell housing the recessed hangar
  const mainRockGeo = trackGeo(buildCamouflagedAsteroidRockGeometry(128, 1.7, true));
  const mainRock = new THREE.Mesh(mainRockGeo, rockMat);
  mainRock.position.set(0, 0, frontZ - 112);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  attachFacetOutlines(mainRock, 0x050810, 22, 0.72);
  spinGroup.add(mainRock);

  // 2. Asymmetric flanking rock spurs (asteroid camouflage silhouette)
  const spurSpecs: Array<[number, number, number, number, number]> = [
    [-82, 46, frontZ - 134, 58, 3.1],
    [88, -38, frontZ - 122, 64, 5.4],
    [-44, -84, frontZ - 148, 52, 7.9],
    [42, 78, frontZ - 166, 48, 10.2],
  ];
  for (const [sx, sy, sz, rad, seed] of spurSpecs) {
    const spurGeo = trackGeo(buildCamouflagedAsteroidRockGeometry(rad, seed, false));
    const spur = new THREE.Mesh(spurGeo, cragMat);
    spur.position.set(sx, sy, sz);
    attachFacetOutlines(spur, 0x050810, 24, 0.68);
    spinGroup.add(spur);
  }

  // 3. Bolted scrap armor plates & exposed industrial trusses embedded in the rock
  const plateGeo = trackGeo(new THREE.BoxGeometry(58, 22, 44));
  const platePositions: Array<[number, number, number, number, number]> = [
    [-68, -28, frontZ - 58, 0.28, -0.35],
    [66, 32, frontZ - 64, -0.22, 0.32],
    [0, 74, frontZ - 78, 0.36, 0],
    [0, -72, frontZ - 82, -0.32, 0],
  ];
  for (const [px, py, pz, rx, ry] of platePositions) {
    const plate = new THREE.Mesh(plateGeo, scrapArmorMat);
    plate.position.set(px, py, pz);
    plate.rotation.set(rx, ry, 0);
    attachFacetOutlines(plate, 0x050912, 16, 0.85);
    spinGroup.add(plate);
  }

  // Fuel / contraband stash cylinders clamped into the aft rock shadow
  const tankGeo = trackGeo(new THREE.CylinderGeometry(16, 16, 68, 6));
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.5;
    const tank = new THREE.Mesh(tankGeo, trussMat);
    tank.position.set(Math.cos(angle) * 76, Math.sin(angle) * 76, frontZ - 168);
    tank.rotation.x = Math.PI / 2;
    attachFacetOutlines(tank, 0x050912, 16, 0.82);
    spinGroup.add(tank);
  }

  // 4. Scrap comms masts & covert transponder antennas with rose/magenta strobe tips
  const mastGeo = trackGeo(new THREE.CylinderGeometry(2.2, 4.2, 66, 5));
  const dishGeo = trackGeo(new THREE.ConeGeometry(14, 10, 6));
  const strobeGeo = trackGeo(new THREE.OctahedronGeometry(5.5, 0));

  const mastConfigs: Array<[number, number, number, number, number]> = [
    [62, 62, frontZ - 48, 0, -0.78],
    [-66, 54, frontZ - 52, 0, 0.84],
    [58, -60, frontZ - 50, 0, -2.32],
    [-60, -58, frontZ - 54, 0, 2.36],
  ];

  mastConfigs.forEach(([mx, my, mz, rx, rz], idx) => {
    const mast = new THREE.Mesh(mastGeo, trussMat);
    mast.position.set(mx, my, mz);
    mast.rotation.set(rx, 0, rz);
    attachFacetOutlines(mast, 0x050912, 16, 0.8);
    spinGroup.add(mast);

    if (idx < 2) {
      const dish = new THREE.Mesh(dishGeo, scrapArmorMat);
      dish.position.set(mx * 1.18, my * 1.18, mz + 10);
      dish.rotation.x = Math.PI * 0.4;
      attachFacetOutlines(dish, 0x050912, 16, 0.8);
      spinGroup.add(dish);
    }

    const strobeMat = trackMat(
      (idx % 2 === 0 ? roseBeaconMat : magentaBeaconMat).clone()
    );
    strobeMeshes.push(strobeMat);
    const beacon = new THREE.Mesh(strobeGeo, strobeMat);
    beacon.position.set(mx * 1.28, my * 1.28, mz + 16);
    spinGroup.add(beacon);
  });

  return {
    rockMat,
    cragMat,
    scrapArmorMat,
    trussMat,
    roseBeaconMat,
    magentaBeaconMat,
  };
}
