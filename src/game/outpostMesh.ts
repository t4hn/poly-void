import * as THREE from 'three';
import { attachFacetOutlines } from './LowPolyHelpers';
import { OUTPOST_CONFIG } from './systemStructures';

export interface OutpostMaterialSet {
  hullMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  solarPanelMat: THREE.MeshStandardMaterial;
  primaryGlowMat: THREE.MeshStandardMaterial;
  secondaryGlowMat: THREE.MeshStandardMaterial;
  windowGlowMat: THREE.MeshStandardMaterial;
}

export interface OutpostMeshBuildHooks {
  spinGroup: THREE.Group;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  strobeMeshes: THREE.MeshStandardMaterial[];
  setCounterSpinGroup: (group: THREE.Group) => void;
}

/**
 * Builds the procedural low-poly Customs Outpost 3D structure:
 * - Compact hexagonal armored command hub (smaller than main orbital stations)
 * - Counter-rotating octagonal customs inspection ring with 4 structural struts
 * - Dorsal comms/sensor mast & ventral scanner spire with twin array dishes
 * - Faction-tinted patrol strobe beacons and inspection bay trim
 *
 * All geometries and cloned materials are registered through `hooks.trackGeo` /
 * `hooks.trackMat` so `Station.dispose()` releases 100% of GPU resources.
 */
export function buildCustomsOutpostMesh(
  mats: OutpostMaterialSet,
  hooks: OutpostMeshBuildHooks
): void {
  const { spinGroup, trackGeo, trackMat, strobeMeshes, setCounterSpinGroup } = hooks;
  const frontZ = OUTPOST_CONFIG.bayFrontZ;

  // 1. Compact hexagonal command core
  const coreGeo = trackGeo(new THREE.CylinderGeometry(86, 94, 152, 6));
  coreGeo.rotateX(Math.PI / 2);
  const core = new THREE.Mesh(coreGeo, mats.hullMat);
  core.position.z = frontZ - 78;
  attachFacetOutlines(core, 0x050912, 16, 0.85);
  spinGroup.add(core);

  // Armored aft security bulkhead cap
  const aftCapGeo = trackGeo(new THREE.CylinderGeometry(64, 88, 36, 6));
  aftCapGeo.rotateX(Math.PI / 2);
  const aftCap = new THREE.Mesh(aftCapGeo, mats.armorMat);
  aftCap.position.z = frontZ - 170;
  attachFacetOutlines(aftCap, 0x050912, 16, 0.85);
  spinGroup.add(aftCap);

  // Mid-hull armored security collar
  const collarGeo = trackGeo(new THREE.CylinderGeometry(98, 98, 28, 6));
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, mats.armorMat);
  collar.position.z = frontZ - 58;
  attachFacetOutlines(collar, 0x050912, 16, 0.85);
  spinGroup.add(collar);

  // Observation window bands on core flanks
  const windowBandGeo = trackGeo(new THREE.BoxGeometry(10, 38, 12));
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + Math.PI / 6;
    const band = new THREE.Mesh(windowBandGeo, mats.windowGlowMat);
    band.position.set(Math.cos(angle) * 90, Math.sin(angle) * 90, frontZ - 98);
    band.rotation.z = angle;
    spinGroup.add(band);
  }

  // 2. Counter-rotating octagonal customs scanner ring
  const ringGroup = new THREE.Group();
  ringGroup.position.z = frontZ - 88;
  spinGroup.add(ringGroup);
  setCounterSpinGroup(ringGroup);

  const ringGeo = trackGeo(new THREE.TorusGeometry(148, 13, 6, 8));
  const ring = new THREE.Mesh(ringGeo, mats.armorMat);
  attachFacetOutlines(ring, 0x050912, 18, 0.85);
  ringGroup.add(ring);

  const ringTrimGeo = trackGeo(new THREE.TorusGeometry(136, 4.5, 5, 8));
  const ringTrim = new THREE.Mesh(ringTrimGeo, mats.primaryGlowMat);
  ringTrim.position.z = 10;
  ringGroup.add(ringTrim);

  // 4 radial struts tying the inspection ring to the core
  const strutGeo = trackGeo(new THREE.BoxGeometry(14, 118, 16));
  const sensorPodGeo = trackGeo(new THREE.OctahedronGeometry(14, 0));
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(strutGeo, mats.trimMat);
    strut.position.set(Math.cos(angle) * 108, Math.sin(angle) * 108, 0);
    strut.rotation.z = angle - Math.PI / 2;
    attachFacetOutlines(strut, 0x050912, 16, 0.85);
    ringGroup.add(strut);

    const pod = new THREE.Mesh(sensorPodGeo, mats.armorMat);
    pod.position.set(Math.cos(angle) * 164, Math.sin(angle) * 164, 0);
    attachFacetOutlines(pod, 0x050912, 16, 0.85);
    ringGroup.add(pod);
  }

  // 3. Dorsal & ventral comms/sensor spires (distinctive checkpoint silhouette)
  const mastGeo = trackGeo(new THREE.CylinderGeometry(4, 11, 124, 6));
  const dishGeo = trackGeo(new THREE.ConeGeometry(22, 12, 6));
  const panelGeo = trackGeo(new THREE.BoxGeometry(46, 3, 22));
  const strobeGeo = trackGeo(new THREE.OctahedronGeometry(6.5, 0));

  for (const dir of [1, -1]) {
    const mast = new THREE.Mesh(mastGeo, mats.trimMat);
    mast.position.set(0, dir * 138, frontZ - 110);
    attachFacetOutlines(mast, 0x050912, 16, 0.85);
    spinGroup.add(mast);

    const dish = new THREE.Mesh(dishGeo, mats.hullMat);
    dish.position.set(0, dir * 172, frontZ - 92);
    dish.rotation.x = Math.PI / 2;
    attachFacetOutlines(dish, 0x050912, 16, 0.85);
    spinGroup.add(dish);

    // Solar / transceiver fins mounted on mast
    const fin = new THREE.Mesh(panelGeo, mats.solarPanelMat);
    fin.position.set(0, dir * 124, frontZ - 110);
    attachFacetOutlines(fin, 0x050912, 16, 0.85);
    spinGroup.add(fin);

    // Alternating patrol-authority strobe beacons on spire tips
    const strobeMat = trackMat(
      (dir > 0 ? mats.primaryGlowMat : mats.secondaryGlowMat).clone()
    );
    strobeMeshes.push(strobeMat);
    const strobe = new THREE.Mesh(strobeGeo, strobeMat);
    strobe.position.set(0, dir * 204, frontZ - 110);
    spinGroup.add(strobe);
  }

  // Flanking forward customs strobe pylons around the docking collar
  const pylonGeo = trackGeo(new THREE.BoxGeometry(10, 10, 42));
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(pylonGeo, mats.trimMat);
    pylon.position.set(side * 82, 0, frontZ - 18);
    attachFacetOutlines(pylon, 0x050912, 16, 0.85);
    spinGroup.add(pylon);

    const strobeMat = trackMat(
      (side > 0 ? mats.secondaryGlowMat : mats.primaryGlowMat).clone()
    );
    strobeMeshes.push(strobeMat);
    const beacon = new THREE.Mesh(strobeGeo, strobeMat);
    beacon.position.set(side * 82, 0, frontZ + 8);
    spinGroup.add(beacon);
  }
}
