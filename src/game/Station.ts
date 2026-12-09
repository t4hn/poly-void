import * as THREE from 'three';
import { getFactionSpec } from './factions';
import {
  attachFacetOutlines,
  createDistantCueTexture,
  createFlatMaterial,
} from './LowPolyHelpers';
import { computeLandmarkCueOpacityAndScale } from './spaceDepth';
import { buildSmugglerHideoutMesh } from './hideoutMesh';
import { HIDEOUT_CONFIG } from './hideoutStructures';
import { buildCustomsOutpostMesh } from './outpostMesh';
import { OUTPOST_CONFIG } from './systemStructures';
import type { FactionName, StationArchetype, StationMeshVariant } from './types';

const _bayWorldPos = new THREE.Vector3();
const _bayNormal = new THREE.Vector3();

interface StationMaterialSet {
  hullMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  darkInteriorMat: THREE.MeshStandardMaterial;
  solarPanelMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  primaryGlowMat: THREE.MeshStandardMaterial;
  secondaryGlowMat: THREE.MeshStandardMaterial;
  windowGlowMat: THREE.MeshStandardMaterial;
}

export class Station {
  public readonly group: THREE.Group;
  public name = 'LAVE ORBITAL // TERRAN DIRECTORATE CORIOLIS TRADE HUB';
  public faction: FactionName = 'The Terran Directorate';
  public archetype: StationArchetype = 'coriolis';
  public meshVariant: StationMeshVariant = 'archetype';
  public collisionRadius = 152;

  private readonly spinGroup: THREE.Group;
  private counterSpinGroup: THREE.Group | null = null;
  private bayAnchor: THREE.Object3D;
  private readonly distantCueMat: THREE.SpriteMaterial;
  private readonly distantCueSprite: THREE.Sprite;
  private beaconStrips: THREE.MeshStandardMaterial[] = [];
  private strobeMeshes: THREE.MeshStandardMaterial[] = [];
  private ownedMaterials: THREE.Material[] = [];
  private ownedGeometries: THREE.BufferGeometry[] = [];
  private baseRotationSpeed = 0.14;
  private beaconCadence = 4.5;
  private elapsed = 0;
  private builtKey = '';
  private beaconsLit = true;

  constructor(
    position = new THREE.Vector3(0, 0, -680),
    faction: FactionName = 'The Terran Directorate',
    archetype: StationArchetype = 'coriolis',
    meshVariant: StationMeshVariant = 'archetype'
  ) {
    this.group = new THREE.Group();
    this.group.position.copy(position);

    this.spinGroup = new THREE.Group();
    this.group.add(this.spinGroup);

    this.bayAnchor = new THREE.Object3D();
    this.spinGroup.add(this.bayAnchor);

    this.distantCueMat = new THREE.SpriteMaterial({
      map: createDistantCueTexture(),
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.distantCueSprite = new THREE.Sprite(this.distantCueMat);
    this.distantCueSprite.visible = false;
    this.distantCueSprite.scale.set(280, 280, 1);
    this.group.add(this.distantCueSprite);

    this.configure(faction, archetype, this.name, meshVariant);
  }

  public configure(
    faction: FactionName,
    archetype: StationArchetype,
    stationName?: string,
    meshVariant: StationMeshVariant = this.meshVariant
  ): void {
    this.faction = faction;
    this.archetype = archetype;
    this.meshVariant = meshVariant;
    if (stationName) {
      this.name = stationName;
    }

    const key = `${faction}::${archetype}::${meshVariant}`;
    if (this.builtKey === key) {
      return;
    }
    this.builtKey = key;
    this.rebuildGeometry(faction, archetype, meshVariant);
    this.applyBeaconsLitState();
  }

  /** Toggles docking beacons, strobes, and distant landmark cue (dark before discovery). */
  public setBeaconsLit(lit: boolean): void {
    this.beaconsLit = lit;
    this.applyBeaconsLitState();
  }

  private applyBeaconsLitState(): void {
    if (!this.beaconsLit) {
      for (let i = 0; i < this.beaconStrips.length; i++) {
        this.beaconStrips[i].emissiveIntensity = 0;
      }
      for (let i = 0; i < this.strobeMeshes.length; i++) {
        this.strobeMeshes[i].emissiveIntensity = 0;
      }
      this.distantCueSprite.visible = false;
      this.distantCueMat.opacity = 0;
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private disposeCurrentMeshes(): void {
    while (this.spinGroup.children.length > 0) {
      this.spinGroup.remove(this.spinGroup.children[0]);
    }
    this.counterSpinGroup = null;
    this.beaconStrips = [];
    this.strobeMeshes = [];

    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries = [];

    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials = [];
  }

  private createMaterials(faction: FactionName): StationMaterialSet {
    const pal = getFactionSpec(faction).palette;

    const hullMat = this.trackMat(
      createFlatMaterial(pal.hullHex, { roughness: 0.72, metalness: 0.36 })
    );
    const armorMat = this.trackMat(
      createFlatMaterial(pal.armorHex, { roughness: 0.52, metalness: 0.55 })
    );
    const trimMat = this.trackMat(
      createFlatMaterial(pal.trimHex, { roughness: 0.34, metalness: 0.78 })
    );
    const darkInteriorMat = this.trackMat(
      createFlatMaterial(0x0b111e, {
        roughness: 0.9,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const solarPanelMat = this.trackMat(
      createFlatMaterial(0x163252, { roughness: 0.24, metalness: 0.8 })
    );
    const canopyMat = this.trackMat(
      createFlatMaterial(0x34d399, {
        roughness: 0.18,
        metalness: 0.15,
        emissive: 0x064e3b,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.62,
      })
    );
    const primaryGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.primaryGlowHex,
        emissive: pal.primaryGlowHex,
        emissiveIntensity: 2.2,
        roughness: 0.2,
        metalness: 0.1,
        flatShading: true,
      })
    );
    const secondaryGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.secondaryGlowHex,
        emissive: pal.secondaryGlowHex,
        emissiveIntensity: 2.0,
        roughness: 0.2,
        metalness: 0.1,
        flatShading: true,
      })
    );
    const windowGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.windowHex,
        emissive: pal.windowHex,
        emissiveIntensity: 1.4,
        roughness: 0.3,
        flatShading: true,
      })
    );

    return {
      hullMat,
      armorMat,
      trimMat,
      darkInteriorMat,
      solarPanelMat,
      canopyMat,
      primaryGlowMat,
      secondaryGlowMat,
      windowGlowMat,
    };
  }

  private rebuildGeometry(
    faction: FactionName,
    archetype: StationArchetype,
    meshVariant: StationMeshVariant = 'archetype'
  ): void {
    this.disposeCurrentMeshes();

    const spec = getFactionSpec(faction);
    this.beaconCadence = spec.palette.beaconCadence;
    this.distantCueMat.color.setHex(spec.palette.primaryGlowHex);
    const mats = this.createMaterials(faction);

    // Secondary Customs Outpost variant: compact security checkpoint + docking bay
    if (meshVariant === 'customs_outpost') {
      this.baseRotationSpeed = 0.08 * spec.palette.spinMultiplier;
      this.collisionRadius = OUTPOST_CONFIG.collisionRadiusM;
      buildCustomsOutpostMesh(mats, {
        spinGroup: this.spinGroup,
        trackGeo: (geo) => this.trackGeo(geo),
        trackMat: (mat) => this.trackMat(mat),
        strobeMeshes: this.strobeMeshes,
        setCounterSpinGroup: (grp) => {
          this.counterSpinGroup = grp;
        },
      });
      this.buildDockingBayModule(
        OUTPOST_CONFIG.bayFrontZ,
        mats,
        6,
        OUTPOST_CONFIG.bayCollarRadius
      );
      return;
    }

    // Secondary Smuggler's Hideout variant: camouflaged asteroid-rock base + rose/magenta beacons
    if (meshVariant === 'smuggler_hideout') {
      this.baseRotationSpeed = HIDEOUT_CONFIG.spinSpeedRadPerSec;
      this.collisionRadius = HIDEOUT_CONFIG.collisionRadiusM;
      this.distantCueMat.color.setHex(0xf43f5e);
      const hideoutMats = buildSmugglerHideoutMesh({
        spinGroup: this.spinGroup,
        trackGeo: (geo) => this.trackGeo(geo),
        trackMat: (mat) => this.trackMat(mat),
        strobeMeshes: this.strobeMeshes,
      });
      this.buildDockingBayModule(
        HIDEOUT_CONFIG.bayFrontZ,
        {
          ...mats,
          armorMat: hideoutMats.scrapArmorMat,
          trimMat: hideoutMats.trussMat,
          primaryGlowMat: hideoutMats.roseBeaconMat,
          secondaryGlowMat: hideoutMats.magentaBeaconMat,
        },
        6,
        HIDEOUT_CONFIG.bayCollarRadius
      );
      return;
    }

    const archetypeSpinBase =
      archetype === 'torus'
        ? 0.21
        : archetype === 'refinery'
          ? 0.06
          : archetype === 'freeport'
            ? 0.05
            : archetype === 'biosphere'
              ? 0.11
              : 0.14;
    this.baseRotationSpeed = archetypeSpinBase * spec.palette.spinMultiplier;

    this.collisionRadius =
      archetype === 'refinery'
        ? 158
        : archetype === 'torus'
          ? 156
          : archetype === 'biosphere'
            ? 154
            : 152;

    switch (archetype) {
      case 'torus':
        this.buildTorusCitadel(mats);
        break;
      case 'refinery':
        this.buildOrbitalRefinery(mats);
        break;
      case 'biosphere':
        this.buildAgrarianBiosphere(mats);
        break;
      case 'freeport':
        this.buildCorsairFreeport(mats);
        break;
      case 'coriolis':
      default:
        this.buildCoriolisHub(mats);
        break;
    }
  }

  private buildDockingBayModule(
    frontZ: number,
    mats: StationMaterialSet,
    collarSides: 6 | 8 = 6,
    collarRadius = 97
  ): void {
    const frontRingGeo = this.trackGeo(
      new THREE.CylinderGeometry(collarRadius - 1, collarRadius + 27, 34, collarSides, 1)
    );
    frontRingGeo.rotateX(Math.PI / 2);
    const frontRing = new THREE.Mesh(frontRingGeo, mats.armorMat);
    frontRing.position.z = frontZ - 14;
    frontRing.castShadow = true;
    frontRing.receiveShadow = true;
    attachFacetOutlines(frontRing, 0x060a14, 15, 0.85);
    this.spinGroup.add(frontRing);

    const faceShape = new THREE.Shape();
    for (let i = 0; i < collarSides; i++) {
      const a = (i * Math.PI * 2) / collarSides + Math.PI / collarSides;
      const hx = Math.cos(a) * collarRadius;
      const hy = Math.sin(a) * collarRadius;
      if (i === 0) faceShape.moveTo(hx, hy);
      else faceShape.lineTo(hx, hy);
    }
    faceShape.closePath();

    const bayHole = new THREE.Path();
    bayHole.moveTo(-26, -13);
    bayHole.lineTo(26, -13);
    bayHole.lineTo(26, 13);
    bayHole.lineTo(-26, 13);
    bayHole.closePath();
    faceShape.holes.push(bayHole);

    const faceGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(faceShape, {
        depth: 26,
        bevelEnabled: true,
        bevelThickness: 2.5,
        bevelSize: 2.5,
        bevelSegments: 1,
      })
    );
    const frontBulkhead = new THREE.Mesh(faceGeo, mats.armorMat);
    frontBulkhead.position.set(0, 0, frontZ - 12);
    frontBulkhead.castShadow = true;
    frontBulkhead.receiveShadow = true;
    attachFacetOutlines(frontBulkhead, 0x050912, 15, 0.9);
    this.spinGroup.add(frontBulkhead);

    // Recessed dark hangar tunnel
    const bayWalls: Array<[number, number, number, number, number, number]> = [
      [56, 2, 74, 0, 14, frontZ - 20],
      [56, 2, 74, 0, -14, frontZ - 20],
      [2, 28, 74, -27, 0, frontZ - 20],
      [2, 28, 74, 27, 0, frontZ - 20],
      [56, 28, 2, 0, 0, frontZ - 57],
    ];
    bayWalls.forEach(([w, h, d, x, y, z]) => {
      const wall = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, h, d)),
        mats.darkInteriorMat
      );
      wall.position.set(x, y, z);
      this.spinGroup.add(wall);
    });

    // Glowing Docking Bay Entrance Rim
    const topStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(52, 2.2, 3.2)),
      mats.primaryGlowMat
    );
    topStrip.position.set(0, 13.5, frontZ + 18.5);
    this.spinGroup.add(topStrip);

    const botStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(52, 2.2, 3.2)),
      mats.primaryGlowMat
    );
    botStrip.position.set(0, -13.5, frontZ + 18.5);
    this.spinGroup.add(botStrip);

    const leftStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.4, 24, 3.2)),
      mats.secondaryGlowMat
    );
    leftStrip.position.set(-26.5, 0, frontZ + 18.5);
    this.spinGroup.add(leftStrip);

    const rightStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.4, 24, 3.2)),
      mats.secondaryGlowMat
    );
    rightStrip.position.set(26.5, 0, frontZ + 18.5);
    this.spinGroup.add(rightStrip);

    // Interior Hangar Guide Strips & Backstop Beacon
    for (let i = 0; i < 3; i++) {
      const zPos = frontZ + 4 - i * 22;
      const stripMat = this.trackMat(mats.primaryGlowMat.clone());
      this.beaconStrips.push(stripMat);

      const railGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 1.4, 12));
      const lRail = new THREE.Mesh(railGeo, stripMat);
      lRail.position.set(-22, -11.5, zPos);
      this.spinGroup.add(lRail);

      const rRail = new THREE.Mesh(railGeo, stripMat);
      rRail.position.set(22, -11.5, zPos);
      this.spinGroup.add(rRail);
    }

    const backDockCore = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(18, 8, 2)),
      mats.secondaryGlowMat
    );
    backDockCore.position.set(0, 0, frontZ - 55);
    this.spinGroup.add(backDockCore);

    // Single station PointLight illuminating the docking mouth
    const bayLight = new THREE.PointLight(
      mats.primaryGlowMat.emissive.getHex(),
      420,
      240,
      1.5
    );
    bayLight.position.set(0, 0, frontZ + 28);
    this.spinGroup.add(bayLight);

    // Approach Corridor Guide Pylons extending outward along +Z
    const strutGeo = this.trackGeo(new THREE.BoxGeometry(2.5, 2.5, 8));
    const tipGeo = this.trackGeo(new THREE.OctahedronGeometry(2.3, 0));

    for (let i = 0; i < 3; i++) {
      const zDist = frontZ + 36 + i * 32;
      const pylonMat = this.trackMat(
        (i === 0 ? mats.secondaryGlowMat : mats.primaryGlowMat).clone()
      );
      this.beaconStrips.push(pylonMat);

      const framePositions: Array<[number, number]> = [
        [-31, 15],
        [31, 15],
        [-31, -15],
        [31, -15],
      ];
      framePositions.forEach(([px, py]) => {
        const strut = new THREE.Mesh(strutGeo, mats.trimMat);
        strut.position.set(px, py, zDist);
        attachFacetOutlines(strut, 0x050912, 15, 0.7);
        this.spinGroup.add(strut);

        const tip = new THREE.Mesh(tipGeo, pylonMat);
        tip.position.set(px, py, zDist + 5);
        this.spinGroup.add(tip);
      });
    }

    this.bayAnchor = new THREE.Object3D();
    this.bayAnchor.position.set(0, 0, frontZ + 14);
    this.spinGroup.add(this.bayAnchor);
  }

  private buildCoriolisHub(mats: StationMaterialSet): void {
    const frontZ = 108;

    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(124, 124, 190, 6, 1));
    coreGeo.rotateX(Math.PI / 2);
    const coreMesh = new THREE.Mesh(coreGeo, mats.hullMat);
    coreMesh.castShadow = true;
    coreMesh.receiveShadow = true;
    attachFacetOutlines(coreMesh, 0x060a14, 15, 0.85);
    this.spinGroup.add(coreMesh);

    const rearCapGeo = this.trackGeo(new THREE.CylinderGeometry(124, 86, 46, 6, 1));
    rearCapGeo.rotateX(Math.PI / 2);
    const rearCap = new THREE.Mesh(rearCapGeo, mats.armorMat);
    rearCap.position.z = -118;
    rearCap.castShadow = true;
    rearCap.receiveShadow = true;
    attachFacetOutlines(rearCap, 0x060a14, 15, 0.85);
    this.spinGroup.add(rearCap);

    const reactorRingGeo = this.trackGeo(new THREE.CylinderGeometry(42, 54, 24, 6, 1));
    reactorRingGeo.rotateX(Math.PI / 2);
    const reactorRing = new THREE.Mesh(reactorRingGeo, mats.trimMat);
    reactorRing.position.z = -148;
    attachFacetOutlines(reactorRing, 0x060a14, 15, 0.8);
    this.spinGroup.add(reactorRing);

    const reactorCore = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(28, 28, 6, 6)),
      mats.primaryGlowMat
    );
    reactorCore.rotation.x = Math.PI / 2;
    reactorCore.position.z = -158;
    this.spinGroup.add(reactorCore);

    this.buildDockingBayModule(frontZ, mats, 6, 97);

    // Equatorial armor ribs & habitat viewports
    const ribGeo = this.trackGeo(new THREE.CylinderGeometry(132, 132, 14, 6, 1));
    ribGeo.rotateX(Math.PI / 2);
    [-46, 46].forEach((zPos) => {
      const rib = new THREE.Mesh(ribGeo, mats.armorMat);
      rib.position.z = zPos;
      attachFacetOutlines(rib, 0x050912, 15, 0.85);
      this.spinGroup.add(rib);
    });

    const winGeo = this.trackGeo(new THREE.BoxGeometry(48, 4, 8));
    for (let f = 0; f < 6; f++) {
      const angle = (f * Math.PI) / 3 + Math.PI / 6;
      const r = 109;
      const winBand = new THREE.Mesh(winGeo, mats.windowGlowMat);
      winBand.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0);
      winBand.rotation.z = angle + Math.PI / 2;
      this.spinGroup.add(winBand);
    }

    // Four radial solar wings
    const trussGeo = this.trackGeo(new THREE.BoxGeometry(10, 128, 12));
    const podGeo = this.trackGeo(new THREE.BoxGeometry(20, 18, 20));
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(36, 98, 2.5));

    for (let w = 0; w < 4; w++) {
      const wingGroup = new THREE.Group();
      wingGroup.rotation.z = (w * Math.PI) / 2 + Math.PI / 4;

      const truss = new THREE.Mesh(trussGeo, mats.trimMat);
      truss.position.y = 182;
      truss.castShadow = true;
      attachFacetOutlines(truss, 0x050912, 15, 0.8);
      wingGroup.add(truss);

      const pod = new THREE.Mesh(podGeo, mats.armorMat);
      pod.position.y = 248;
      attachFacetOutlines(pod, 0x050912, 15, 0.85);
      wingGroup.add(pod);

      [-1, 1].forEach((side) => {
        const panel = new THREE.Mesh(panelGeo, mats.solarPanelMat);
        panel.position.set(side * 25, 184, 0);
        panel.rotation.y = side * 0.16;
        panel.castShadow = true;
        panel.receiveShadow = true;
        attachFacetOutlines(panel, 0x0a192f, 15, 0.85);
        wingGroup.add(panel);
      });

      this.spinGroup.add(wingGroup);
    }

    // Communication spires
    const spireBaseGeo = this.trackGeo(new THREE.CylinderGeometry(10, 18, 24, 6));
    const mastGeo = this.trackGeo(new THREE.CylinderGeometry(2.5, 5, 58, 6));
    const dishGeo = this.trackGeo(new THREE.ConeGeometry(16, 8, 6));
    const beaconGeo = this.trackGeo(new THREE.OctahedronGeometry(4.5, 0));

    [1, -1].forEach((dir) => {
      const spireBase = new THREE.Mesh(spireBaseGeo, mats.armorMat);
      spireBase.position.set(0, dir * 124, -18);
      if (dir < 0) spireBase.rotation.z = Math.PI;
      attachFacetOutlines(spireBase, 0x050912, 15, 0.85);
      this.spinGroup.add(spireBase);

      const mast = new THREE.Mesh(mastGeo, mats.trimMat);
      mast.position.set(0, dir * 158, -18);
      if (dir < 0) mast.rotation.z = Math.PI;
      attachFacetOutlines(mast, 0x050912, 15, 0.8);
      this.spinGroup.add(mast);

      const dish = new THREE.Mesh(dishGeo, mats.trimMat);
      dish.position.set(0, dir * 144, -8);
      dish.rotation.x = dir * 0.7;
      attachFacetOutlines(dish, 0x050912, 15, 0.8);
      this.spinGroup.add(dish);

      const strobeMat = this.trackMat(
        (dir > 0 ? mats.primaryGlowMat : mats.secondaryGlowMat).clone()
      );
      this.strobeMeshes.push(strobeMat);
      const beacon = new THREE.Mesh(beaconGeo, strobeMat);
      beacon.position.set(0, dir * 190, -18);
      this.spinGroup.add(beacon);
    });
  }

  private buildTorusCitadel(mats: StationMaterialSet): void {
    const frontZ = 108;

    // Sleek octagonal central spindle
    const spindleGeo = this.trackGeo(new THREE.CylinderGeometry(92, 74, 210, 8, 1));
    spindleGeo.rotateX(Math.PI / 2);
    const spindle = new THREE.Mesh(spindleGeo, mats.hullMat);
    spindle.position.z = -12;
    spindle.castShadow = true;
    spindle.receiveShadow = true;
    attachFacetOutlines(spindle, 0x060a14, 15, 0.85);
    this.spinGroup.add(spindle);

    // Tapered rear spire needle & reactor ring
    const rearConeGeo = this.trackGeo(new THREE.CylinderGeometry(74, 18, 120, 8, 1));
    rearConeGeo.rotateX(Math.PI / 2);
    const rearCone = new THREE.Mesh(rearConeGeo, mats.armorMat);
    rearCone.position.z = -175;
    attachFacetOutlines(rearCone, 0x060a14, 15, 0.85);
    this.spinGroup.add(rearCone);

    const rearGlowTip = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(16, 0)),
      mats.secondaryGlowMat
    );
    rearGlowTip.scale.set(1, 1, 2.1);
    rearGlowTip.position.z = -246;
    this.spinGroup.add(rearGlowTip);

    this.buildDockingBayModule(frontZ, mats, 8, 94);

    // Counter-rotating dual centrifuge habitat rings
    const ringGroup = new THREE.Group();
    this.counterSpinGroup = ringGroup;
    this.spinGroup.add(ringGroup);

    const outerTorusGeo = this.trackGeo(new THREE.TorusGeometry(212, 22, 6, 18));
    const outerTorus = new THREE.Mesh(outerTorusGeo, mats.armorMat);
    outerTorus.position.z = -28;
    outerTorus.castShadow = true;
    outerTorus.receiveShadow = true;
    attachFacetOutlines(outerTorus, 0x050912, 18, 0.88);
    ringGroup.add(outerTorus);

    // Glowing inner plasma conduit ring
    const conduitGeo = this.trackGeo(new THREE.TorusGeometry(190, 4.2, 6, 24));
    const conduit = new THREE.Mesh(conduitGeo, mats.primaryGlowMat);
    conduit.position.z = -28;
    ringGroup.add(conduit);

    // Secondary aft research ring
    const aftTorusGeo = this.trackGeo(new THREE.TorusGeometry(148, 13, 6, 16));
    const aftTorus = new THREE.Mesh(aftTorusGeo, mats.hullMat);
    aftTorus.position.z = -96;
    attachFacetOutlines(aftTorus, 0x050912, 18, 0.85);
    ringGroup.add(aftTorus);

    // Six radial spoke pylons linking spindle to outer centrifuge
    const spokeGeo = this.trackGeo(new THREE.BoxGeometry(10, 128, 16));
    const spokeWindowGeo = this.trackGeo(new THREE.BoxGeometry(6, 86, 18));
    for (let s = 0; s < 6; s++) {
      const ang = (s * Math.PI) / 3;
      const spokeWrap = new THREE.Group();
      spokeWrap.rotation.z = ang;
      spokeWrap.position.z = -28;

      const spoke = new THREE.Mesh(spokeGeo, mats.trimMat);
      spoke.position.y = 136;
      attachFacetOutlines(spoke, 0x050912, 15, 0.8);
      spokeWrap.add(spoke);

      const spokeGlow = new THREE.Mesh(spokeWindowGeo, mats.windowGlowMat);
      spokeGlow.position.y = 136;
      spokeWrap.add(spokeGlow);

      ringGroup.add(spokeWrap);
    }

    // Perimeter strobe nodes on outer ring cardinal points
    const nodeGeo = this.trackGeo(new THREE.OctahedronGeometry(6.5, 0));
    for (let n = 0; n < 4; n++) {
      const a = (n * Math.PI) / 2;
      const strobeMat = this.trackMat(
        (n % 2 === 0 ? mats.primaryGlowMat : mats.secondaryGlowMat).clone()
      );
      this.strobeMeshes.push(strobeMat);
      const node = new THREE.Mesh(nodeGeo, strobeMat);
      node.position.set(Math.cos(a) * 238, Math.sin(a) * 238, -28);
      ringGroup.add(node);
    }
  }

  private buildOrbitalRefinery(mats: StationMaterialSet): void {
    const frontZ = 108;

    // Rugged boxy industrial main refinery spine
    const coreGeo = this.trackGeo(new THREE.BoxGeometry(156, 148, 200));
    const core = new THREE.Mesh(coreGeo, mats.hullMat);
    core.position.z = -16;
    core.castShadow = true;
    core.receiveShadow = true;
    attachFacetOutlines(core, 0x060a14, 15, 0.88);
    this.spinGroup.add(core);

    // Armored dorsal & ventral girder plates
    const plateGeo = this.trackGeo(new THREE.BoxGeometry(174, 24, 160));
    [-76, 76].forEach((yPos) => {
      const plate = new THREE.Mesh(plateGeo, mats.armorMat);
      plate.position.set(0, yPos, -18);
      attachFacetOutlines(plate, 0x050912, 15, 0.85);
      this.spinGroup.add(plate);
    });

    this.buildDockingBayModule(frontZ, mats, 6, 98);

    // 4 massive bulk ore & slag silos mounted along lateral gantries
    const siloGeo = this.trackGeo(new THREE.CylinderGeometry(30, 30, 145, 8, 1));
    siloGeo.rotateX(Math.PI / 2);
    const siloRingGeo = this.trackGeo(new THREE.CylinderGeometry(34, 34, 14, 8, 1));
    siloRingGeo.rotateX(Math.PI / 2);

    const siloPositions: Array<[number, number]> = [
      [-116, 46],
      [-116, -46],
      [116, 46],
      [116, -46],
    ];
    siloPositions.forEach(([sx, sy]) => {
      const silo = new THREE.Mesh(siloGeo, mats.trimMat);
      silo.position.set(sx, sy, -20);
      attachFacetOutlines(silo, 0x050912, 15, 0.85);
      this.spinGroup.add(silo);

      [-42, 12].forEach((rz) => {
        const collar = new THREE.Mesh(siloRingGeo, mats.armorMat);
        collar.position.set(sx, sy, rz);
        attachFacetOutlines(collar, 0x050912, 15, 0.85);
        this.spinGroup.add(collar);
      });
    });

    // Asymmetric overhead ore-crusher drum & crane gantry
    const gantryGroup = new THREE.Group();
    this.counterSpinGroup = gantryGroup;
    this.spinGroup.add(gantryGroup);

    const crusherDrumGeo = this.trackGeo(new THREE.CylinderGeometry(38, 38, 88, 10, 1));
    const crusherDrum = new THREE.Mesh(crusherDrumGeo, mats.armorMat);
    crusherDrum.position.set(0, 134, -40);
    crusherDrum.rotation.z = Math.PI / 2;
    attachFacetOutlines(crusherDrum, 0x050912, 15, 0.9);
    gantryGroup.add(crusherDrum);

    const forgeGlow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(64, 16, 18)),
      mats.primaryGlowMat
    );
    forgeGlow.position.set(0, 106, -40);
    gantryGroup.add(forgeGlow);

    // Industrial radiator fins at the rear
    const finGeo = this.trackGeo(new THREE.BoxGeometry(8, 130, 56));
    [-54, -18, 18, 54].forEach((fx) => {
      const fin = new THREE.Mesh(finGeo, mats.trimMat);
      fin.position.set(fx, 0, -142);
      attachFacetOutlines(fin, 0x050912, 15, 0.8);
      this.spinGroup.add(fin);
    });

    // Industrial hazard strobes on corners
    const strobeGeo = this.trackGeo(new THREE.OctahedronGeometry(5.5, 0));
    const strobeCoords: Array<[number, number, number]> = [
      [-128, 72, 46],
      [128, -72, 46],
      [0, 176, -40],
    ];
    strobeCoords.forEach(([x, y, z], idx) => {
      const strobeMat = this.trackMat(
        (idx % 2 === 0 ? mats.primaryGlowMat : mats.secondaryGlowMat).clone()
      );
      this.strobeMeshes.push(strobeMat);
      const beacon = new THREE.Mesh(strobeGeo, strobeMat);
      beacon.position.set(x, y, z);
      this.spinGroup.add(beacon);
    });
  }

  private buildAgrarianBiosphere(mats: StationMaterialSet): void {
    const frontZ = 108;

    // Central cylindrical habitat spine
    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(106, 106, 184, 8, 1));
    coreGeo.rotateX(Math.PI / 2);
    const core = new THREE.Mesh(coreGeo, mats.hullMat);
    core.position.z = -10;
    core.castShadow = true;
    core.receiveShadow = true;
    attachFacetOutlines(core, 0x060a14, 15, 0.82);
    this.spinGroup.add(core);

    const aftCapGeo = this.trackGeo(new THREE.CylinderGeometry(106, 62, 52, 8, 1));
    aftCapGeo.rotateX(Math.PI / 2);
    const aftCap = new THREE.Mesh(aftCapGeo, mats.armorMat);
    aftCap.position.z = -128;
    attachFacetOutlines(aftCap, 0x060a14, 15, 0.85);
    this.spinGroup.add(aftCap);

    this.buildDockingBayModule(frontZ, mats, 8, 96);

    // 3 radial geodesic greenhouse biosphere domes mounted around an equatorial ring
    const domeRingGeo = this.trackGeo(new THREE.TorusGeometry(142, 10, 6, 18));
    const domeRing = new THREE.Mesh(domeRingGeo, mats.trimMat);
    domeRing.position.z = -18;
    attachFacetOutlines(domeRing, 0x050912, 15, 0.8);
    this.spinGroup.add(domeRing);

    const basePlinthGeo = this.trackGeo(new THREE.CylinderGeometry(66, 74, 22, 8, 1));
    const domeGlassGeo = this.trackGeo(new THREE.IcosahedronGeometry(58, 1));
    const bioCoreGeo = this.trackGeo(new THREE.CylinderGeometry(36, 44, 18, 8, 1));

    for (let d = 0; d < 3; d++) {
      const ang = (d * Math.PI * 2) / 3 + Math.PI / 6;
      const domePod = new THREE.Group();
      domePod.rotation.z = ang;
      domePod.position.z = -18;

      const plinth = new THREE.Mesh(basePlinthGeo, mats.armorMat);
      plinth.position.y = 136;
      attachFacetOutlines(plinth, 0x050912, 15, 0.85);
      domePod.add(plinth);

      const bioCore = new THREE.Mesh(bioCoreGeo, mats.primaryGlowMat);
      bioCore.position.y = 148;
      domePod.add(bioCore);

      const canopy = new THREE.Mesh(domeGlassGeo, mats.canopyMat);
      canopy.scale.set(1, 0.65, 1);
      canopy.position.y = 152;
      attachFacetOutlines(canopy, 0x065f46, 18, 0.65);
      domePod.add(canopy);

      this.spinGroup.add(domePod);
    }

    // Twin broad solar collector sails on opposite sides
    const sailBoomGeo = this.trackGeo(new THREE.BoxGeometry(14, 150, 12));
    const sailWingGeo = this.trackGeo(new THREE.BoxGeometry(68, 124, 3));
    [-1, 1].forEach((side) => {
      const sailGroup = new THREE.Group();
      sailGroup.rotation.z = side * (Math.PI / 2);
      sailGroup.position.z = -56;

      const boom = new THREE.Mesh(sailBoomGeo, mats.trimMat);
      boom.position.y = 166;
      attachFacetOutlines(boom, 0x050912, 15, 0.8);
      sailGroup.add(boom);

      const sail = new THREE.Mesh(sailWingGeo, mats.solarPanelMat);
      sail.position.y = 186;
      sail.rotation.y = 0.14;
      attachFacetOutlines(sail, 0x0a192f, 15, 0.85);
      sailGroup.add(sail);

      this.spinGroup.add(sailGroup);
    });

    // Warm golden biosphere navigation beacons
    const beaconGeo = this.trackGeo(new THREE.OctahedronGeometry(5, 0));
    [0, 1, 2].forEach((idx) => {
      const ang = (idx * Math.PI * 2) / 3 + Math.PI / 6;
      const strobeMat = this.trackMat(
        (idx === 0 ? mats.secondaryGlowMat : mats.primaryGlowMat).clone()
      );
      this.strobeMeshes.push(strobeMat);
      const beacon = new THREE.Mesh(beaconGeo, strobeMat);
      beacon.position.set(-Math.sin(ang) * 204, Math.cos(ang) * 204, -18);
      this.spinGroup.add(beacon);
    });
  }

  private buildCorsairFreeport(mats: StationMaterialSet): void {
    const frontZ = 108;

    // Rugged irregular core hull
    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(108, 96, 178, 7, 1));
    coreGeo.rotateX(Math.PI / 2);
    const core = new THREE.Mesh(coreGeo, mats.hullMat);
    core.position.z = -12;
    core.castShadow = true;
    core.receiveShadow = true;
    attachFacetOutlines(core, 0x050811, 15, 0.9);
    this.spinGroup.add(core);

    this.buildDockingBayModule(frontZ, mats, 6, 94);

    // Welded patchwork armor slabs & salvaged cargo modules at skewed angles
    const slabGeo = this.trackGeo(new THREE.BoxGeometry(74, 22, 118));
    const scrapOffsets: Array<[number, number, number, number, number]> = [
      [-104, 34, -22, 0.18, -0.14],
      [98, -42, -8, -0.22, 0.16],
      [24, 108, -36, 0.08, 0.25],
    ];
    scrapOffsets.forEach(([x, y, z, rx, rz]) => {
      const slab = new THREE.Mesh(slabGeo, mats.armorMat);
      slab.position.set(x, y, z);
      slab.rotation.set(rx, 0, rz);
      attachFacetOutlines(slab, 0x050912, 15, 0.9);
      this.spinGroup.add(slab);
    });

    // Salvaged derelict tanker pod bolted to port flank
    const podGeo = this.trackGeo(new THREE.CylinderGeometry(28, 22, 128, 6, 1));
    podGeo.rotateX(Math.PI / 2);
    const pod = new THREE.Mesh(podGeo, mats.trimMat);
    pod.position.set(-134, -38, -28);
    pod.rotation.z = 0.35;
    attachFacetOutlines(pod, 0x050912, 15, 0.85);
    this.spinGroup.add(pod);

    // Jagged asymmetric jammer/comms booms
    const boomGeo = this.trackGeo(new THREE.CylinderGeometry(3, 7, 94, 5));
    const strobeGeo = this.trackGeo(new THREE.OctahedronGeometry(5.5, 0));
    const booms: Array<[number, number, number, number]> = [
      [88, 96, -24, -0.45],
      [-74, -108, -44, 2.75],
      [118, 24, 18, -1.2],
    ];
    booms.forEach(([bx, by, bz, rz], idx) => {
      const boom = new THREE.Mesh(boomGeo, mats.trimMat);
      boom.position.set(bx, by, bz);
      boom.rotation.z = rz;
      attachFacetOutlines(boom, 0x050912, 15, 0.85);
      this.spinGroup.add(boom);

      const strobeMat = this.trackMat(
        (idx % 2 === 0 ? mats.primaryGlowMat : mats.secondaryGlowMat).clone()
      );
      this.strobeMeshes.push(strobeMat);
      const beacon = new THREE.Mesh(strobeGeo, strobeMat);
      beacon.position.set(bx * 1.24, by * 1.24, bz);
      this.spinGroup.add(beacon);
    });
  }

  public update(dt: number, cameraPos?: THREE.Vector3): void {
    this.elapsed += dt;
    this.spinGroup.rotation.z += this.baseRotationSpeed * dt;
    if (this.counterSpinGroup) {
      this.counterSpinGroup.rotation.z -= this.baseRotationSpeed * 1.45 * dt;
    }

    if (!this.beaconsLit) {
      for (let i = 0; i < this.beaconStrips.length; i++) {
        this.beaconStrips[i].emissiveIntensity = 0;
      }
      for (let i = 0; i < this.strobeMeshes.length; i++) {
        this.strobeMeshes[i].emissiveIntensity = 0;
      }
      this.distantCueSprite.visible = false;
      this.distantCueMat.opacity = 0;
      return;
    }

    // Sequential approach beacon wave so docking corridor reads clearly from afar
    for (let i = 0; i < this.beaconStrips.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(this.elapsed * this.beaconCadence - i * 0.85);
      this.beaconStrips[i].emissiveIntensity = 1.1 + wave * 1.9;
    }

    for (let i = 0; i < this.strobeMeshes.length; i++) {
      const pulse = Math.sin(this.elapsed * 3.2 + i * Math.PI) > 0.35 ? 2.8 : 0.4;
      this.strobeMeshes[i].emissiveIntensity = pulse;
    }

    if (cameraPos) {
      const dist = cameraPos.distanceTo(this.group.position);
      const cue = computeLandmarkCueOpacityAndScale({
        distanceMeters: dist,
        bodyRadiusMeters: this.collisionRadius,
        baseScaleMeters: 280,
        nearFadeStart: 1400,
        nearFadeEnd: 4800,
        maxOpacity: 0.46,
        minAngularFactor: 0.018,
      });
      this.distantCueSprite.visible = cue.opacity > 0.004;
      if (this.distantCueSprite.visible) {
        const pulse = 0.84 + 0.16 * Math.sin(this.elapsed * this.beaconCadence);
        this.distantCueMat.opacity = cue.opacity * pulse;
        this.distantCueSprite.scale.set(cue.scale, cue.scale, 1);
      }
    }
  }

  public getDockingBayWorldTransformInto(
    posOut: THREE.Vector3,
    normalOut: THREE.Vector3
  ): void {
    this.group.updateMatrixWorld(true);
    this.bayAnchor.getWorldPosition(posOut);
    normalOut.set(0, 0, 1).transformDirection(this.bayAnchor.matrixWorld).normalize();
  }

  public getDockingBayWorldTransform(): {
    position: THREE.Vector3;
    outwardNormal: THREE.Vector3;
  } {
    this.getDockingBayWorldTransformInto(_bayWorldPos, _bayNormal);
    return {
      position: _bayWorldPos.clone(),
      outwardNormal: _bayNormal.clone(),
    };
  }

  /** Releases all geometries, materials, and sprite textures owned by this station instance. */
  public dispose(): void {
    this.disposeCurrentMeshes();
    this.distantCueMat.map?.dispose();
    this.distantCueMat.dispose();
    this.group.clear();
  }
}
