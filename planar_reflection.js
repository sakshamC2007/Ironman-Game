export function createPlanarReflection(THREE, renderer, scene, opts = {}) {
  const width = opts.width ?? 64;
  const depth = opts.depth ?? 220;
  const y = opts.y ?? -17.92;
  const res = opts.resolution ?? 256;
  const updateInterval = opts.updateInterval ?? 2; // render every N frames

  const renderTarget = new THREE.WebGLRenderTarget(res, res, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });

  const mirrorCam = new THREE.PerspectiveCamera(60, 1, 0.5, 420);

  const uniforms = {
    tReflection: { value: renderTarget.texture },
    uTint: { value: new THREE.Color(opts.tint ?? 0x7d8a94) },
    uStrength: { value: opts.strength ?? 0.34 },
    uScroll: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec4 vMirrorCoord;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vMirrorCoord = projectionMatrix * viewMatrix * worldPos;
        gl_Position = vMirrorCoord;
      }
    `,
    fragmentShader: `
      uniform sampler2D tReflection;
      uniform vec3 uTint;
      uniform float uStrength;
      uniform float uScroll;
      varying vec4 vMirrorCoord;
      varying vec2 vUv;

      float ripple(vec2 p) {
        return sin(p.x * 18.0 + uScroll * 2.0) * cos(p.y * 24.0 + uScroll * 6.0) * 0.006;
      }

      void main() {
        vec2 ndc = (vMirrorCoord.xy / max(0.0001, vMirrorCoord.w)) * 0.5 + 0.5;
        vec2 uv = vec2(ndc.x, 1.0 - ndc.y) + ripple(vUv * vec2(8.0, 28.0));
        uv = clamp(uv, 0.002, 0.998);

        // Puddle mask toward road center & edges so dry asphalt stays readable
        float laneMask = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float puddle = 0.45 + 0.55 * sin(vUv.x * 22.0) * cos(vUv.y * 36.0 + uScroll * 4.0);
        float alpha = clamp(puddle * uStrength * (0.4 + 0.6 * laneMask), 0.0, 0.55);

        vec3 refl = texture2D(tReflection, uv).rgb * uTint;
        gl_FragColor = vec4(refl, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  plane.name = "planarReflectionPlane";
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(0, y, -85);
  scene.add(plane);

  let frame = 0;

  return {
    mesh: plane,
    setTint(hex) {
      uniforms.uTint.value.setHex(hex);
    },
    update(camera, dt = 0.016, speed = 0) {
      uniforms.uScroll.value += dt * (0.4 + speed * 0.03);
      frame++;
      if (!renderer || !camera || frame % updateInterval !== 0) return;

      // Mirror camera across horizontal plane y
      const prevPos = camera.position.clone();
      const prevQuat = camera.quaternion.clone();
      const prevFog = scene.fog;
      const prevVis = plane.visible;

      plane.visible = false;
      mirrorCam.fov = camera.fov;
      mirrorCam.aspect = camera.aspect || 1;
      mirrorCam.near = camera.near;
      mirrorCam.far = camera.far;
      mirrorCam.updateProjectionMatrix();

      mirrorCam.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z);
      const target = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
      target.y = 2 * y - target.y;
      mirrorCam.lookAt(target);

      const prevRT = renderer.getRenderTarget();
      renderer.setRenderTarget(renderTarget);
      renderer.clear();
      renderer.render(scene, mirrorCam);
      renderer.setRenderTarget(prevRT);

      plane.visible = prevVis;
      camera.position.copy(prevPos);
      camera.quaternion.copy(prevQuat);
      scene.fog = prevFog;
    },
    dispose() {
      renderTarget.dispose();
      plane.geometry.dispose();
      mat.dispose();
    },
  };
}
