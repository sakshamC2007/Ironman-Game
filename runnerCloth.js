export function createRunnerCoatCloth(THREE, runnerGroup, colorHex, opts = {}) {
  const cols = opts.cols ?? 3;
  const rows = opts.rows ?? 5;
  const width = opts.width ?? 0.56;
  const height = opts.height ?? 0.72;
  const iterations = opts.iterations ?? 2;

  const restX = width / (cols - 1);
  const restY = height / (rows - 1);
  const anchorY = opts.anchorY ?? 1.82;
  const anchorZ = opts.anchorZ ?? 0.22;

  const pts = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * restX;
      const y = anchorY - r * restY;
      const z = anchorZ + r * 0.04;
      pts.push({ x, y, z, px: x, py: y, pz: z, pinned: r === 0 });
    }
  }

  const links = [];
  const idx = (r, c) => r * cols + c;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) links.push([idx(r, c), idx(r, c + 1), restX]);
      if (r + 1 < rows) links.push([idx(r, c), idx(r + 1, c), restY]);
    }
  }

  const geo = new THREE.PlaneGeometry(width, height, cols - 1, rows - 1);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, anchorY - height * 0.5, anchorZ);
  runnerGroup.add(mesh);

  const pinnedRow = [];
  for (let c = 0; c < cols; c++) {
    pinnedRow.push({ x: (c - (cols - 1) / 2) * restX, y: anchorY, z: anchorZ });
  }

  let phase = Math.random() * Math.PI * 2;

  function sync() {
    const pos = geo.attributes.position;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      pos.setXYZ(i, p.x - mesh.position.x, p.y - mesh.position.y, p.z - mesh.position.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return {
    mesh,
    update(dt, { speed = 34, runSpeed = 6, time = 0 } = {}) {
      const h = Math.min(dt, 0.033);
      const drag = 0.92;
      const windZ = (Math.abs(runSpeed) * 0.45 + speed * 0.14);

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.pinned) continue;
        const r = Math.floor(i / cols);
        const c = i % cols;

        const vx = (p.x - p.px) * drag;
        const vy = (p.y - p.py) * drag;
        const vz = (p.z - p.pz) * drag;

        p.px = p.x;
        p.py = p.y;
        p.pz = p.z;

        const flap = Math.sin(time * 14 + phase + r * 0.9 + c * 0.6) * (1.8 + r * 0.45);
        const sway = Math.cos(time * 9 + phase + r * 0.5) * 1.1;

        p.x += vx + sway * h * h * 28;
        p.y += vy - 7.5 * h * h * 28;
        p.z += vz + (windZ + flap) * h * h * 28;
      }

      for (let k = 0; k < iterations; k++) {
        for (let c = 0; c < cols; c++) {
          pts[c].x = pinnedRow[c].x;
          pts[c].y = pinnedRow[c].y;
          pts[c].z = pinnedRow[c].z;
        }
        for (let i = 0; i < links.length; i++) {
          const [aIdx, bIdx, rest] = links[i];
          const a = pts[aIdx];
          const b = pts[bIdx];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dy, dz) || 1e-5;
          const diff = (dist - rest) / dist;

          if (a.pinned && b.pinned) continue;
          if (a.pinned) {
            b.x -= dx * diff;
            b.y -= dy * diff;
            b.z -= dz * diff;
          } else if (b.pinned) {
            a.x += dx * diff;
            a.y += dy * diff;
            a.z += dz * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            a.z += dz * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
            b.z -= dz * diff * 0.5;
          }
        }
      }

      sync();
    },
  };
}
