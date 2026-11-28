import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { BOARD_TILES, DISTRICT_META, MARKET_PHASES } from '../game/boardData';
import { CameraPreset, MarketPhaseId, Player, PropertyState } from '../game/types';
import {
  createCenterCourtTexture,
  createParquetFloorTexture,
  createTileTexture,
  createWoodTexture,
} from './textures';
import { createDieMesh, createPlayerToken, createPropertyBuilding } from './models';

// Pre-allocated math helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

export interface TileTransform {
  x: number;
  z: number;
  rotY: number;
  isCorner: boolean;
}

export function getTileTransform(index: number): TileTransform {
  const i = ((index % 24) + 24) % 24;
  if (i === 0) return { x: 6.4, z: 6.4, rotY: 0, isCorner: true };
  if (i >= 1 && i <= 5) return { x: 4.0 - (i - 1) * 2.0, z: 6.4, rotY: 0, isCorner: false };
  if (i === 6) return { x: -6.4, z: 6.4, rotY: -Math.PI / 2, isCorner: true };
  if (i >= 7 && i <= 11)
    return { x: -6.4, z: 4.0 - (i - 7) * 2.0, rotY: -Math.PI / 2, isCorner: false };
  if (i === 12) return { x: -6.4, z: -6.4, rotY: Math.PI, isCorner: true };
  if (i >= 13 && i <= 17)
    return { x: -4.0 + (i - 13) * 2.0, z: -6.4, rotY: Math.PI, isCorner: false };
  if (i === 18) return { x: 6.4, z: -6.4, rotY: Math.PI / 2, isCorner: true };
  return { x: 6.4, z: -4.0 + (i - 19) * 2.0, rotY: Math.PI / 2, isCorner: false };
}

interface TokenVisual {
  playerId: string;
  group: THREE.Group;
  currentTile: number;
  animQueue: number[];
  hopProgress: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  onQueueDone?: () => void;
}

interface ParticleItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface CrownholdSceneCallbacks {
  onSelectTile?: (tileIndex: number | null) => void;
  onHoverTile?: (tileIndex: number | null) => void;
  onContextLost?: (lost: boolean) => void;
}

export class CrownholdScene {
  private container: HTMLElement;
  private callbacks: CrownholdSceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;

  // Scene objects
  private tileGroups: THREE.Group[] = [];
  private tileHitMeshes: THREE.Mesh[] = [];
  private ownerStrips: Map<number, THREE.Mesh> = new Map();
  private mortgageOverlays: Map<number, THREE.Mesh> = new Map();
  private buildingSlots: Map<number, { group: THREE.Group; level: number; scaleY: number }> =
    new Map();

  private tokenVisuals: Map<string, TokenVisual> = new Map();

  // Center kinetic market obelisk
  private marketRingOuter!: THREE.Mesh;
  private marketRingInner!: THREE.Mesh;
  private marketBeaconMat!: THREE.MeshStandardMaterial;

  // Dice
  private die1!: THREE.Group;
  private die2!: THREE.Group;
  private diceAnimTime = -1;
  private diceDuration = 0.85;
  private diceTarget1 = new THREE.Quaternion();
  private diceTarget2 = new THREE.Quaternion();
  private diceStart1 = new THREE.Quaternion();
  private diceStart2 = new THREE.Quaternion();
  private diceCallback?: () => void;

  // Pooled particle bursts
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleItem[] = [];
  private readonly particleCount = 48;
  private particleDummy = new THREE.Object3D();

  // Interaction & Camera choreography
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private lastHoverCheck = 0;
  private hoveredTileIndex: number | null = null;
  private selectedTileIndex: number | null = null;
  private pointerDownPos = new THREE.Vector2();

  private titleOrbitMode = true;
  private cameraPreset: CameraPreset = 'overview';
  private activePlayerId: string | null = null;
  private scriptedCamActive = false;

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement, callbacks: CrownholdSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f16);
    this.scene.fog = new THREE.FogExp2(0x0b0f16, 0.022);

    // Studio environment reflection on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 140);
    this.camera.position.set(14, 15.5, 16);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 30;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = 0.22;
    this.controls.target.set(0, 0.3, 0);

    this.controls.addEventListener('start', () => {
      this.scriptedCamActive = false;
    });

    this.raycaster.layers.set(1);

    this.setupLighting();
    this.buildEnvironmentAndBoard();
    this.setupDice();
    this.setupParticles();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  private setupLighting() {
    // Cool sky / warm salon ground fill
    const hemi = new THREE.HemisphereLight(0xcbe2ff, 0x261a12, 0.75);
    this.scene.add(hemi);

    // Warm studio key light
    const key = new THREE.DirectionalLight(0xfff1d6, 1.85);
    key.position.set(12, 20, 11);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 48;
    const d = 12;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    // Cool rim backlight for metallic bevel separation
    const rim = new THREE.DirectionalLight(0x7aa2f7, 0.75);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);

    // Studio overhead softbox on GPU
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff5e0, 1.4, 12, 12);
      softbox.position.set(0, 16, 0);
      softbox.lookAt(0, 0, 0);
      this.scene.add(softbox);
    }
  }

  private buildEnvironmentAndBoard() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Extended grand salon parquet floor (fades smoothly into fog)
    const floorTex = createParquetFloorTexture(maxAniso);
    this.disposables.push(floorTex);
    const floorGeo = new THREE.PlaneGeometry(120, 120);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.65;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.disposables.push(floorGeo, floorMat);

    // Architectural walnut & mahogany board plinth
    const woodTex = createWoodTexture(maxAniso);
    this.disposables.push(woodTex);
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a84f,
      roughness: 0.24,
      metalness: 0.88,
    });
    this.disposables.push(woodMat, brassMat);

    const lowerBaseGeo = new THREE.BoxGeometry(17.4, 0.55, 17.4);
    const lowerBase = new THREE.Mesh(lowerBaseGeo, woodMat);
    lowerBase.position.y = -0.375;
    lowerBase.receiveShadow = true;
    lowerBase.castShadow = true;
    this.scene.add(lowerBase);
    this.disposables.push(lowerBaseGeo);

    // Brass perimeter molding
    const brassTrimGeo = new THREE.BoxGeometry(16.2, 0.14, 16.2);
    const brassTrim = new THREE.Mesh(brassTrimGeo, brassMat);
    brassTrim.position.y = -0.04;
    this.scene.add(brassTrim);
    this.disposables.push(brassTrimGeo);

    // Center Courtyard Baize Surface (offset slightly below tiles to avoid Z-fighting)
    const courtTex = createCenterCourtTexture(maxAniso);
    this.disposables.push(courtTex);
    const courtGeo = new THREE.BoxGeometry(9.92, 0.18, 9.92);
    const courtMat = new THREE.MeshStandardMaterial({
      map: courtTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    const court = new THREE.Mesh(courtGeo, courtMat);
    court.position.y = -0.05;
    court.receiveShadow = true;
    this.scene.add(court);
    this.disposables.push(courtGeo, courtMat);

    // Kinetic Market Astrolabe / Obelisk at exact center (0, 0.04, 0)
    const obeliskGroup = new THREE.Group();
    obeliskGroup.position.set(0, 0.04, 0);

    const pedGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.18, 24);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x161c24,
      roughness: 0.35,
      metalness: 0.5,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = 0.09;
    ped.castShadow = true;
    obeliskGroup.add(ped);

    const ringOuterGeo = new THREE.TorusGeometry(0.74, 0.035, 12, 36);
    this.marketRingOuter = new THREE.Mesh(ringOuterGeo, brassMat);
    this.marketRingOuter.position.y = 0.92;
    this.marketRingOuter.castShadow = true;
    obeliskGroup.add(this.marketRingOuter);

    const ringInnerGeo = new THREE.TorusGeometry(0.52, 0.028, 12, 32);
    this.marketRingInner = new THREE.Mesh(ringInnerGeo, brassMat);
    this.marketRingInner.position.y = 0.92;
    obeliskGroup.add(this.marketRingInner);

    const beaconGeo = new THREE.OctahedronGeometry(0.28, 0);
    this.marketBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xd4a84f,
      emissive: 0xd4a84f,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.75,
    });
    const beacon = new THREE.Mesh(beaconGeo, this.marketBeaconMat);
    beacon.position.y = 0.92;
    beacon.castShadow = true;
    obeliskGroup.add(beacon);

    this.scene.add(obeliskGroup);
    this.disposables.push(pedGeo, pedMat, ringOuterGeo, ringInnerGeo, beaconGeo, this.marketBeaconMat);

    // Build 24 Tiles
    const tileSideMat = new THREE.MeshStandardMaterial({
      color: 0xc8bfa9,
      roughness: 0.6,
      metalness: 0.08,
    });
    this.disposables.push(tileSideMat);

    for (const tile of BOARD_TILES) {
      const tf = getTileTransform(tile.index);
      const tileW = tf.isCorner ? 2.74 : 1.94;
      const tileD = 2.74;
      const tileH = 0.16;

      const tileGroup = new THREE.Group();
      tileGroup.position.set(tf.x, 0, tf.z);
      tileGroup.rotation.y = tf.rotY;

      const topTex = createTileTexture(tile, maxAniso);
      this.disposables.push(topTex);
      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.58,
        metalness: 0.04,
      });
      this.disposables.push(topMat);

      const boxGeo = new THREE.BoxGeometry(tileW, tileH, tileD);
      const materials = [
        tileSideMat,
        tileSideMat,
        topMat,
        tileSideMat,
        tileSideMat,
        tileSideMat,
      ];
      const slab = new THREE.Mesh(boxGeo, materials);
      slab.position.y = tileH / 2;
      slab.receiveShadow = true;
      slab.castShadow = true;
      slab.layers.enable(1);
      slab.userData.tileIndex = tile.index;
      tileGroup.add(slab);
      this.tileHitMeshes.push(slab);
      this.disposables.push(boxGeo);

      // Ownership indicator bar at outer edge of buyable tiles
      if (tile.kind === 'property' || tile.kind === 'transit') {
        const stripGeo = new THREE.BoxGeometry(tileW - 0.18, 0.05, 0.16);
        const stripMat = new THREE.MeshStandardMaterial({
          color: 0x2a2f3a,
          roughness: 0.3,
          metalness: 0.6,
          emissive: 0x000000,
          emissiveIntensity: 0,
        });
        const strip = new THREE.Mesh(stripGeo, stripMat);
        strip.position.set(0, tileH + 0.025, tileD / 2 - 0.14);
        strip.visible = false;
        tileGroup.add(strip);
        this.ownerStrips.set(tile.index, strip);
        this.disposables.push(stripGeo, stripMat);

        // Subtle dark veil when mortgaged
        const veilGeo = new THREE.PlaneGeometry(tileW - 0.08, tileD - 0.08);
        const veilMat = new THREE.MeshBasicMaterial({
          color: 0x090d14,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const veil = new THREE.Mesh(veilGeo, veilMat);
        veil.rotation.x = -Math.PI / 2;
        veil.position.y = tileH + 0.012;
        veil.visible = false;
        tileGroup.add(veil);
        this.mortgageOverlays.set(tile.index, veil);
        this.disposables.push(veilGeo, veilMat);
      }

      this.scene.add(tileGroup);
      this.tileGroups.push(tileGroup);
    }
  }

  private setupDice() {
    this.die1 = createDieMesh();
    this.die2 = createDieMesh();
    this.die1.position.set(-1.35, 0.4, 2.35);
    this.die2.position.set(1.35, 0.4, 2.35);
    this.die1.rotation.set(0.2, 0.4, 0);
    this.die2.rotation.set(-0.15, -0.35, 0);
    this.scene.add(this.die1, this.die2);
  }

  private setupParticles() {
    const geo = new THREE.OctahedronGeometry(0.08, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
      roughness: 0.3,
      metalness: 0.6,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.particleCount);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.6,
      });
      this.particleDummy.scale.set(0, 0, 0);
      this.particleDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.particleDummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
    this.disposables.push(geo, mat);
  }

  private spawnBurst(x: number, y: number, z: number, count = 12) {
    let spawned = 0;
    for (let i = 0; i < this.particleCount && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.set(x, y + 0.2, z);
        const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.4 + Math.random() * 1.8;
        p.vel.set(Math.cos(angle) * speed, 1.8 + Math.random() * 1.6, Math.sin(angle) * speed);
        p.life = 0;
        p.maxLife = 0.45 + Math.random() * 0.25;
        spawned++;
      }
    }
  }

  private getSlotOffset(slotIndex: number, totalOnTile: number): { dx: number; dz: number } {
    if (totalOnTile <= 1) return { dx: 0, dz: 0.15 };
    const offsets = [
      { dx: -0.42, dz: -0.22 },
      { dx: 0.42, dz: -0.22 },
      { dx: -0.42, dz: 0.48 },
      { dx: 0.42, dz: 0.48 },
    ];
    return offsets[slotIndex % offsets.length];
  }

  private getTileWorldPoint(tileIndex: number, slotIndex = 0, totalOnTile = 1): THREE.Vector3 {
    const tf = getTileTransform(tileIndex);
    const { dx, dz } = this.getSlotOffset(slotIndex, totalOnTile);
    const cos = Math.cos(tf.rotY);
    const sin = Math.sin(tf.rotY);
    const rx = dx * cos + dz * sin;
    const rz = -dx * sin + dz * cos;
    return new THREE.Vector3(tf.x + rx, 0.16, tf.z + rz);
  }

  public syncPlayers(players: Player[]) {
    const activeIds = new Set(players.filter((p) => !p.bankrupt).map((p) => p.id));

    // Remove bankrupt tokens
    for (const [id, vis] of this.tokenVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.group);
        this.tokenVisuals.delete(id);
      }
    }

    // Create missing tokens and reposition idle tokens so multiple tokens on same tile don't overlap
    players.forEach((player, idx) => {
      if (player.bankrupt) return;
      let vis = this.tokenVisuals.get(player.id);
      if (!vis) {
        const group = createPlayerToken(player.tokenStyle, player.accentHex);
        const startPos = this.getTileWorldPoint(player.position, idx, players.length);
        group.position.copy(startPos);
        this.scene.add(group);
        vis = {
          playerId: player.id,
          group,
          currentTile: player.position,
          animQueue: [],
          hopProgress: 1,
          fromPos: startPos.clone(),
          toPos: startPos.clone(),
        };
        this.tokenVisuals.set(player.id, vis);
      } else if (vis.animQueue.length === 0 && vis.hopProgress >= 1) {
        const peers = players.filter((p) => !p.bankrupt && p.position === player.position);
        const slotIdx = peers.findIndex((p) => p.id === player.id);
        const target = this.getTileWorldPoint(player.position, Math.max(0, slotIdx), peers.length);
        vis.toPos.copy(target);
        vis.currentTile = player.position;
      }
    });
  }

  public animateTokenSteps(
    playerId: string,
    stepTiles: number[],
    onStep?: (stepIdx: number) => void,
    onComplete?: () => void
  ) {
    const vis = this.tokenVisuals.get(playerId);
    if (!vis || stepTiles.length === 0) {
      onComplete?.();
      return;
    }
    vis.animQueue = [...stepTiles];
    vis.hopProgress = 1;
    let stepCounter = 0;
    vis.onQueueDone = () => {
      this.spawnBurst(vis.group.position.x, 0.16, vis.group.position.z, 10);
      onComplete?.();
    };
    const triggerNext = () => {
      if (vis.animQueue.length === 0) return;
      const nextTile = vis.animQueue.shift()!;
      vis.currentTile = nextTile;
      vis.fromPos.copy(vis.group.position);
      vis.toPos.copy(this.getTileWorldPoint(nextTile, 0, 1));
      vis.hopProgress = 0;
      onStep?.(stepCounter++);
    };
    // Kick off first step
    triggerNext();
    // Store step callback in userData for tick
    vis.group.userData._onStep = onStep;
    vis.group.userData._stepCounter = stepCounter;
  }

  public syncProperties(properties: Record<number, PropertyState>, players: Player[]) {
    const playerMap = new Map(players.map((p) => [p.id, p]));

    for (const prop of Object.values(properties)) {
      const strip = this.ownerStrips.get(prop.tileIndex);
      if (strip) {
        const mat = strip.material as THREE.MeshStandardMaterial;
        if (prop.ownerId) {
          const owner = playerMap.get(prop.ownerId);
          strip.visible = true;
          if (owner) {
            mat.color.setHex(owner.accentHex);
            mat.emissive.setHex(owner.accentHex);
            mat.emissiveIntensity = prop.mortgaged ? 0.05 : 0.35;
          }
        } else {
          strip.visible = false;
        }
      }

      const veil = this.mortgageOverlays.get(prop.tileIndex);
      if (veil) {
        veil.visible = prop.mortgaged;
      }

      // Buildings
      const tileDef = BOARD_TILES[prop.tileIndex];
      const existing = this.buildingSlots.get(prop.tileIndex);
      if (prop.level > 0 && tileDef.district && prop.ownerId) {
        if (!existing || existing.level !== prop.level) {
          if (existing) {
            this.tileGroups[prop.tileIndex].remove(existing.group);
          }
          const districtHex = DISTRICT_META[tileDef.district].hex;
          const bGroup = createPropertyBuilding(prop.level, districtHex);
          bGroup.position.set(0, 0.16, -0.78);
          bGroup.scale.set(1, 0.05, 1);
          this.tileGroups[prop.tileIndex].add(bGroup);
          this.buildingSlots.set(prop.tileIndex, {
            group: bGroup,
            level: prop.level,
            scaleY: 0.05,
          });
          const tf = getTileTransform(prop.tileIndex);
          this.spawnBurst(tf.x, 0.35, tf.z, 14);
        }
      } else if (existing) {
        this.tileGroups[prop.tileIndex].remove(existing.group);
        this.buildingSlots.delete(prop.tileIndex);
      }
    }
  }

  public setMarketPhase(phaseId: MarketPhaseId) {
    const phase = MARKET_PHASES[phaseId];
    if (this.marketBeaconMat) {
      this.marketBeaconMat.color.set(phase.accentHex);
      this.marketBeaconMat.emissive.set(phase.accentHex);
    }
  }

  private getDieTargetQuat(value: number): THREE.Quaternion {
    switch (value) {
      case 1:
        _euler.set(0, 0, 0);
        break;
      case 2:
        _euler.set(-Math.PI / 2, 0, 0);
        break;
      case 3:
        _euler.set(0, 0, Math.PI / 2);
        break;
      case 4:
        _euler.set(0, 0, -Math.PI / 2);
        break;
      case 5:
        _euler.set(Math.PI / 2, 0, 0);
        break;
      default:
        _euler.set(Math.PI, 0, 0);
        break;
    }
    // Add slight yaw twist for organic tabletop look
    const q = new THREE.Quaternion().setFromEuler(_euler);
    const yaw = new THREE.Quaternion().setFromAxisAngle(
      _vec3A.set(0, 1, 0),
      (Math.random() - 0.5) * 0.65
    );
    return yaw.multiply(q);
  }

  public rollDiceVisual(d1: number, d2: number, onLand?: () => void) {
    this.diceAnimTime = 0;
    this.diceStart1.copy(this.die1.quaternion);
    this.diceStart2.copy(this.die2.quaternion);
    this.diceTarget1.copy(this.getDieTargetQuat(d1));
    this.diceTarget2.copy(this.getDieTargetQuat(d2));
    this.diceCallback = onLand;
  }

  public setTitleMode(active: boolean) {
    this.titleOrbitMode = active;
    if (!active) {
      this.scriptedCamActive = true;
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    this.scriptedCamActive = true;
  }

  public setActivePlayer(playerId: string | null) {
    this.activePlayerId = playerId;
    if (this.cameraPreset === 'follow') {
      this.scriptedCamActive = true;
    }
  }

  public setSelectedTile(tileIndex: number | null) {
    this.selectedTileIndex = tileIndex;
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private updatePointer(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerMove = (event: PointerEvent) => {
    if (this.titleOrbitMode) return;
    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    this.updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.tileHitMeshes, false);
    const hitIdx = hits.length > 0 ? (hits[0].object.userData.tileIndex as number) : null;

    if (hitIdx !== this.hoveredTileIndex) {
      this.hoveredTileIndex = hitIdx;
      this.renderer.domElement.style.cursor = hitIdx !== null ? 'pointer' : 'grab';
      this.callbacks.onHoverTile?.(hitIdx);
    }
  };

  private handlePointerDown = (event: PointerEvent) => {
    this.pointerDownPos.set(event.clientX, event.clientY);
  };

  private handlePointerUp = (event: PointerEvent) => {
    if (this.titleOrbitMode) return;
    const dist = Math.hypot(
      event.clientX - this.pointerDownPos.x,
      event.clientY - this.pointerDownPos.y
    );
    if (dist > 6) return; // Dragged camera, not a click

    this.updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.tileHitMeshes, false);
    const hitIdx = hits.length > 0 ? (hits[0].object.userData.tileIndex as number) : null;
    this.selectedTileIndex = hitIdx;
    this.callbacks.onSelectTile?.(hitIdx);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    // 1. Center Market Obelisk kinetic rings
    if (this.marketRingOuter && this.marketRingInner) {
      this.marketRingOuter.rotation.y += dt * 0.45;
      this.marketRingOuter.rotation.x = Math.sin(elapsed * 0.7) * 0.35;
      this.marketRingInner.rotation.z -= dt * 0.65;
      this.marketRingInner.rotation.y -= dt * 0.3;
    }

    // 2. Tile hover/selected smooth vertical elevation
    for (let i = 0; i < this.tileGroups.length; i++) {
      const targetY =
        i === this.selectedTileIndex ? 0.16 : i === this.hoveredTileIndex ? 0.08 : 0;
      this.tileGroups[i].position.y = THREE.MathUtils.damp(
        this.tileGroups[i].position.y,
        targetY,
        12,
        dt
      );
    }

    // 3. Building spring scale-in
    for (const slot of this.buildingSlots.values()) {
      if (slot.scaleY < 0.999) {
        slot.scaleY = THREE.MathUtils.damp(slot.scaleY, 1, 10, dt);
        slot.group.scale.set(1, slot.scaleY, 1);
      }
    }

    // 4. Token hop arcs & squash/stretch
    for (const vis of this.tokenVisuals.values()) {
      if (vis.hopProgress < 1) {
        vis.hopProgress = Math.min(1, vis.hopProgress + dt * 5.2);
        const t = vis.hopProgress;
        _vec3A.lerpVectors(vis.fromPos, vis.toPos, t);
        const arc = Math.sin(t * Math.PI) * 0.95;
        vis.group.position.set(_vec3A.x, _vec3A.y + arc, _vec3A.z);

        // Squash & stretch
        const stretch = 1 + Math.sin(t * Math.PI) * 0.18;
        const inv = 1 / Math.sqrt(stretch);
        vis.group.scale.set(inv, stretch, inv);

        if (vis.hopProgress >= 1) {
          vis.group.scale.set(1, 1, 1);
          if (vis.animQueue.length > 0) {
            const nextTile = vis.animQueue.shift()!;
            vis.currentTile = nextTile;
            vis.fromPos.copy(vis.group.position);
            vis.toPos.copy(this.getTileWorldPoint(nextTile, 0, 1));
            vis.hopProgress = 0;
            const cb = vis.group.userData._onStep as ((idx: number) => void) | undefined;
            const c = (vis.group.userData._stepCounter as number) || 0;
            cb?.(c);
            vis.group.userData._stepCounter = c + 1;
          } else {
            const done = vis.onQueueDone;
            vis.onQueueDone = undefined;
            done?.();
          }
        }
      } else {
        // Gentle damp to idle slot position
        vis.group.position.x = THREE.MathUtils.damp(vis.group.position.x, vis.toPos.x, 10, dt);
        vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, vis.toPos.y, 10, dt);
        vis.group.position.z = THREE.MathUtils.damp(vis.group.position.z, vis.toPos.z, 10, dt);
      }
    }

    // 5. Dice tumble physics-style bounce
    if (this.diceAnimTime >= 0) {
      this.diceAnimTime += dt;
      const u = Math.min(1, this.diceAnimTime / this.diceDuration);
      const bounce = Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u) * 2.2;
      this.die1.position.y = 0.4 + bounce;
      this.die2.position.y = 0.4 + bounce * 0.9;

      if (u < 0.85) {
        const spin = (1 - u) * 16 * dt;
        this.die1.rotation.x += spin * 1.1;
        this.die1.rotation.z += spin * 0.85;
        this.die2.rotation.x -= spin * 0.95;
        this.die2.rotation.y += spin * 1.25;
      } else {
        const settle = (u - 0.85) / 0.15;
        _quat.copy(this.die1.quaternion).slerp(this.diceTarget1, settle);
        this.die1.quaternion.copy(_quat);
        _quat.copy(this.die2.quaternion).slerp(this.diceTarget2, settle);
        this.die2.quaternion.copy(_quat);
      }

      if (u >= 1) {
        this.diceAnimTime = -1;
        this.die1.position.y = 0.4;
        this.die2.position.y = 0.4;
        this.die1.quaternion.copy(this.diceTarget1);
        this.die2.quaternion.copy(this.diceTarget2);
        const cb = this.diceCallback;
        this.diceCallback = undefined;
        cb?.();
      }
    }

    // 6. Pooled particles update
    let particlesDirty = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (p.active) {
        particlesDirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          this.particleDummy.scale.set(0, 0, 0);
        } else {
          p.vel.y -= 6.5 * dt;
          p.pos.addScaledVector(p.vel, dt);
          const s = 1 - p.life / p.maxLife;
          this.particleDummy.position.copy(p.pos);
          this.particleDummy.rotation.set(p.life * 4, p.life * 3, 0);
          this.particleDummy.scale.setScalar(s);
        }
        this.particleDummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.particleDummy.matrix);
      }
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 7. Smooth camera choreography
    if (this.titleOrbitMode) {
      const angle = elapsed * 0.14;
      _camGoalPos.set(Math.cos(angle) * 17.5, 11.5, Math.sin(angle) * 17.5);
      _camGoalTarget.set(0, 0.4, 0);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 4, dt);
      this.controls.target.lerp(_camGoalTarget, 1 - Math.exp(-4 * dt));
    } else if (this.scriptedCamActive) {
      if (this.cameraPreset === 'overview') {
        _camGoalPos.set(0, 17.5, 14.5);
        _camGoalTarget.set(0, 0.2, 0.4);
      } else if (this.cameraPreset === 'board_low') {
        _camGoalPos.set(12.5, 8.8, 12.5);
        _camGoalTarget.set(0, 0.4, 0);
      } else if (this.cameraPreset === 'follow' && this.activePlayerId) {
        const vis = this.tokenVisuals.get(this.activePlayerId);
        if (vis) {
          _vec3B.copy(vis.group.position);
          _camGoalTarget.set(_vec3B.x * 0.55, 0.3, _vec3B.z * 0.55);
          _camGoalPos.set(_vec3B.x * 0.9 + 5.5, 9.2, _vec3B.z * 0.9 + 7.5);
        } else {
          _camGoalPos.set(0, 17.5, 14.5);
          _camGoalTarget.set(0, 0.2, 0.4);
        }
      }

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 5.5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, 5.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, 5.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, 5.5, dt);

      if (
        this.cameraPreset !== 'follow' &&
        this.camera.position.distanceTo(_camGoalPos) < 0.08
      ) {
        this.scriptedCamActive = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
