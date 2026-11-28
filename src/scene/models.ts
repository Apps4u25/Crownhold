import * as THREE from 'three';
import { TokenStyle } from '../game/types';

/**
 * Composite 3–12 part procedural player tokens grounded at bottom-center (y = 0).
 */
export function createPlayerToken(style: TokenStyle, colorHex: number): THREE.Group {
  const group = new THREE.Group();

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 0.5,
    clearcoatRoughness: 0.15,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf4e7c3,
    metalness: 0.9,
    roughness: 0.18,
  });

  const darkBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e26,
    metalness: 0.25,
    roughness: 0.65,
  });

  // Shared bottom-center pedestal (part 1 & 2)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 24), darkBaseMat);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.08, 24), trimMat);
  collar.position.y = 0.16;
  collar.castShadow = true;
  group.add(collar);

  if (style === 'crown') {
    // Lathe body + 4 crown spires + top jewel (7 parts total)
    const lathePts = [
      new THREE.Vector2(0.0, 0.2),
      new THREE.Vector2(0.31, 0.2),
      new THREE.Vector2(0.24, 0.45),
      new THREE.Vector2(0.35, 0.75),
      new THREE.Vector2(0.28, 0.78),
      new THREE.Vector2(0.0, 0.52),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 24), primaryMat);
    body.castShadow = true;
    group.add(body);

    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), trimMat);
      spire.position.set(Math.cos(angle) * 0.27, 0.84, Math.sin(angle) * 0.27);
      spire.castShadow = true;
      group.add(spire);
    }

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), primaryMat);
    orb.position.y = 0.82;
    orb.castShadow = true;
    group.add(orb);
  } else if (style === 'locomotive') {
    // Boiler + cab + smokestack + cowcatcher + dome (7 parts)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.64), darkBaseMat);
    chassis.position.y = 0.26;
    chassis.castShadow = true;
    group.add(chassis);

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 18), primaryMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.44, 0.08);
    boiler.castShadow = true;
    group.add(boiler);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.26), primaryMat);
    cab.position.set(0, 0.48, -0.18);
    cab.castShadow = true;
    group.add(cab);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), trimMat);
    roof.position.set(0, 0.68, -0.18);
    roof.castShadow = true;
    group.add(roof);

    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.055, 0.22, 12), trimMat);
    stack.position.set(0, 0.64, 0.21);
    stack.castShadow = true;
    group.add(stack);
  } else if (style === 'galleon') {
    // Hull + deck + mast + 2 sails (7 parts)
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.24, 10), primaryMat);
    hull.scale.set(0.75, 1, 1.35);
    hull.position.y = 0.32;
    hull.castShadow = true;
    group.add(hull);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.62), trimMat);
    deck.position.y = 0.45;
    deck.castShadow = true;
    group.add(deck);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.65, 8), darkBaseMat);
    mast.position.set(0, 0.78, 0.02);
    mast.castShadow = true;
    group.add(mast);

    const sailMain = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.04), trimMat);
    sailMain.position.set(0, 0.76, 0.06);
    sailMain.castShadow = true;
    group.add(sailMain);

    const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), primaryMat);
    pennant.rotation.z = -Math.PI / 2;
    pennant.position.set(0.08, 1.08, 0.02);
    group.add(pennant);
  } else {
    // Architectural Art Deco Obelisk (6 parts)
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.46), primaryMat);
    tier1.position.y = 0.32;
    tier1.castShadow = true;
    group.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.34), primaryMat);
    tier2.position.y = 0.6;
    tier2.castShadow = true;
    group.add(tier2);

    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.05, 0.39), trimMat);
    ring.position.y = 0.46;
    group.add(ring);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 4), trimMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 0.98;
    spire.castShadow = true;
    group.add(spire);
  }

  return group;
}

/**
 * Composite procedural building models (level 1-3: Estate townhouses; level 4: Grand Tower).
 * Grounded at bottom-center (y = 0).
 */
export function createPropertyBuilding(
  level: number,
  districtHex: number
): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf0eadf,
    roughness: 0.72,
    metalness: 0.05,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: districtHex,
    roughness: 0.38,
    metalness: 0.22,
  });

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.1,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a84f,
    roughness: 0.22,
    metalness: 0.88,
  });

  if (level >= 4) {
    // Grand Art Deco Landmark Tower (7 parts)
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.56), stoneMat);
    base.position.y = 0.19;
    base.castShadow = true;
    group.add(base);

    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), roofMat);
    mid.position.y = 0.62;
    mid.castShadow = true;
    group.add(mid);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), brassMat);
    crown.position.y = 1.0;
    crown.castShadow = true;
    group.add(crown);

    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), windowMat);
    lantern.position.y = 0.82;
    group.add(lantern);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 8), brassMat);
    spire.position.y = 1.31;
    spire.castShadow = true;
    group.add(spire);

    return group;
  }

  // 1 to 3 townhouses side by side
  const count = Math.min(3, Math.max(1, level));
  const spacing = 0.36;
  const startX = -((count - 1) * spacing) / 2;

  for (let i = 0; i < count; i++) {
    const x = startX + i * spacing;
    const h = 0.26 + (i % 2) * 0.04;
    const house = new THREE.Group();
    house.position.set(x, 0, 0);

    const walls = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.32), stoneMat);
    walls.position.y = h / 2;
    walls.castShadow = true;
    house.add(walls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.18, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + 0.09;
    roof.castShadow = true;
    house.add(roof);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.34), windowMat);
    win.position.y = h * 0.55;
    house.add(win);

    group.add(house);
  }

  return group;
}

/**
 * Beveled die with recessed pip dots (composite 22+ part group, centered at 0,0,0).
 */
export function createDieMesh(): THREE.Group {
  const die = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(0.72, 0.72, 0.72);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f2e8,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.15,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  die.add(body);

  // Brass corner trim frame
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xd4a84f,
    roughness: 0.25,
    metalness: 0.85,
  });
  const pipGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.02, 12);
  const pipMat = new THREE.MeshStandardMaterial({
    color: 0x1b1917,
    roughness: 0.5,
    metalness: 0.2,
  });

  const addPip = (x: number, y: number, z: number, rx: number, rz: number) => {
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.position.set(x, y, z);
    pip.rotation.set(rx, 0, rz);
    die.add(pip);
  };

  const d = 0.365;
  const o = 0.16;
  // +Y = 1
  addPip(0, d, 0, 0, 0);
  // -Y = 6
  [-o, 0, o].forEach((pz) => {
    addPip(-o, -d, pz, Math.PI, 0);
    addPip(o, -d, pz, Math.PI, 0);
  });
  // +Z = 2
  addPip(-o, o, d, Math.PI / 2, 0);
  addPip(o, -o, d, Math.PI / 2, 0);
  // -Z = 5
  addPip(0, 0, -d, -Math.PI / 2, 0);
  [-o, o].forEach((px) =>
    [-o, o].forEach((py) => addPip(px, py, -d, -Math.PI / 2, 0))
  );
  // +X = 3
  addPip(d, 0, 0, 0, -Math.PI / 2);
  addPip(d, o, -o, 0, -Math.PI / 2);
  addPip(d, -o, o, 0, -Math.PI / 2);
  // -X = 4
  [-o, o].forEach((py) =>
    [-o, o].forEach((pz) => addPip(-d, py, pz, 0, Math.PI / 2))
  );

  // Subtle brass equatorial band
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.735, 0.04, 0.735), edgeMat);
  die.add(band);

  return die;
}
