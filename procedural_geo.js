function seededRand(seed) {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Deterministic displaced rock/rubble geometry
export function makeFracturedDebrisGeometry(THREE, radius = 1.2, detail = 1, seed = 1, stretch = [1, 0.75, 1]) {
  const rand = seededRand(seed);
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.72 + rand() * 0.48;
    const ridge = 1 + 0.16 * Math.sin(x * 2.4 + seed) * Math.cos(z * 2.1 - seed);
    pos.setXYZ(i, x * n * ridge * stretch[0], y * n * stretch[1], z * n * ridge * stretch[2]);
  }

  geo.computeVertexNormals();
  return geo;
}

// Extruded skyscraper footprint with chamfered corners and setback tiers
export function makeSetbackTowerGeometry(THREE, width, depth, height, tiers = 2, seed = 1) {
  const rand = seededRand(seed);
  const shapes = [];
  const bevel = Math.min(width, depth) * 0.08;

  const rectShape = (w, d) => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const c = Math.min(bevel, hw * 0.25, hd * 0.25);
    const s = new THREE.Shape();
    s.moveTo(-hw + c, -hd);
    s.lineTo(hw - c, -hd);
    s.lineTo(hw, -hd + c);
    s.lineTo(hw, hd - c);
    s.lineTo(hw - c, hd);
    s.lineTo(-hw + c, hd);
    s.lineTo(-hw, hd - c);
    s.lineTo(-hw, -hd + c);
    s.closePath();
    return s;
  };

  let curY = 0;
  for (let t = 0; t < tiers; t++) {
    const shrink = 1 - t * (0.16 + rand() * 0.08);
    const tierH = (height / tiers) * (0.85 + rand() * 0.3);
    const geo = new THREE.ExtrudeGeometry(rectShape(width * shrink, depth * shrink), {
      depth: tierH,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.28,
      bevelSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, curY, 0);
    shapes.push(geo);
    curY += tierH;
  }

  return shapes;
}

// Lathed spire, fuel tank, or thruster bell profile
export function makeLathedProfileGeometry(THREE, points, segments = 16) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

// Sagging cable / damaged conduit between two local points
export function makeSaggingCableGeometry(THREE, start, end, sag = 2.4, radius = 0.09, segments = 16) {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
  return new THREE.TubeGeometry(curve, segments, radius, 6, false);
}

// Procedural armor thruster nozzle for Iron Man's back/boots
export function makeNozzleGeometry(THREE, radius = 0.2, length = 0.48) {
  return makeLathedProfileGeometry(
    THREE,
    [
      [radius * 0.55, 0],
      [radius * 0.85, length * 0.35],
      [radius * 0.68, length * 0.65],
      [radius * 1.15, length],
    ],
    14
  );
}
