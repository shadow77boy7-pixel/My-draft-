/**
 * Three.js 3D Space Environment, Earth, Damage System, Spaceship, Asteroids & FX
 */
class SpaceScene {
  constructor(container, onLabelUpdate) {
    this.container = container;
    this.onLabelUpdate = onLabelUpdate;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x030612, 0.0045);

    this.camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / container.clientHeight,
      0.1,
      500
    );
    this.cameraBasePos = new THREE.Vector3(0, 6.2, 22.5);
    this.camera.position.copy(this.cameraBasePos);
    this.cameraLookTarget = new THREE.Vector3(0, 0.4, 0);
    this.camera.lookAt(this.cameraLookTarget);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    // State
    this.clock = new THREE.Clock();
    this.earthDamage = 0;
    this.maxDamage = 10;
    this.earthDestroyed = false;
    this.isPaused = false;
    this.shakeIntensity = 0;

    // Interactive Camera Orbit Offset
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };

    // Dynamic Entities
    this.asteroids = [];
    this.lasers = [];
    this.particles = [];
    this.shockwaves = [];
    this.shipTargetQuat = new THREE.Quaternion();

    this.setupLighting();
    this.createStarfieldAndGalaxies();
    this.createDistantPlanets();
    this.createEarth();
    this.createSpaceship();
    this.bindCameraControls();

    window.addEventListener('resize', () => this.handleResize());
  }

  setupLighting() {
    const ambient = new THREE.AmbientLight(0x334155, 0.75);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.45);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    this.sunLight.position.set(22, 14, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.scene.add(this.sunLight);

    // Rim light from deep space nebula
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-18, -6, -15);
    this.scene.add(rimLight);

    // Dynamic flash light for impacts & explosions
    this.flashLight = new THREE.PointLight(0xff6b35, 0, 35);
    this.flashLight.position.set(0, 0, 0);
    this.scene.add(this.flashLight);
  }

  createStarfieldAndGalaxies() {
    // 2500 multi-colored stars
    const starCount = 2600;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xbae6fd),
      new THREE.Color(0xfef08a),
      new THREE.Color(0xc7d2fe)
    ];

    for (let i = 0; i < starCount; i++) {
      const r = 70 + Math.random() * 170;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starField);

    // Distant Spiral Galaxy Disc
    const galCanvas = document.createElement('canvas');
    galCanvas.width = 256;
    galCanvas.height = 256;
    const gctx = galCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(128, 128, 4, 128, 128, 125);
    grad.addColorStop(0, 'rgba(255, 240, 210, 0.95)');
    grad.addColorStop(0.25, 'rgba(139, 92, 246, 0.55)');
    grad.addColorStop(0.6, 'rgba(56, 189, 248, 0.2)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 256);

    // Spiral arms hint
    gctx.strokeStyle = 'rgba(196, 181, 253, 0.32)';
    gctx.lineWidth = 6;
    for (let arm = 0; arm < 2; arm++) {
      gctx.beginPath();
      for (let t = 0; t < 3.4; t += 0.1) {
        const rad = t * 28;
        const ang = t * 1.8 + arm * Math.PI;
        const x = 128 + Math.cos(ang) * rad;
        const y = 128 + Math.sin(ang) * rad;
        if (t === 0) gctx.moveTo(x, y);
        else gctx.lineTo(x, y);
      }
      gctx.stroke();
    }

    const galTex = new THREE.CanvasTexture(galCanvas);
    const galMat = new THREE.MeshBasicMaterial({
      map: galTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.galaxyMesh = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), galMat);
    this.galaxyMesh.position.set(-48, 26, -85);
    this.galaxyMesh.rotation.set(0.6, 0.3, 0.4);
    this.scene.add(this.galaxyMesh);
  }

  createDistantPlanets() {
    // Ringed Gas Giant
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 256;
    pCanvas.height = 128;
    const pctx = pCanvas.getContext('2d');
    const bands = ['#d97706', '#f59e0b', '#b45309', '#fde68a', '#92400e', '#fbbf24'];
    for (let y = 0; y < 128; y++) {
      pctx.fillStyle = bands[Math.floor((y / 128) * bands.length * 2) % bands.length];
      pctx.fillRect(0, y, 256, 1);
    }
    const planetGeo = new THREE.SphereGeometry(5.5, 32, 32);
    const planetMat = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(pCanvas),
      roughness: 0.7
    });
    this.ringedPlanet = new THREE.Mesh(planetGeo, planetMat);
    this.ringedPlanet.position.set(36, 15, -55);
    this.scene.add(this.ringedPlanet);

    const ringGeo = new THREE.RingGeometry(7.2, 11.2, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.48
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.3;
    ring.rotation.y = 0.25;
    this.ringedPlanet.add(ring);

    // Earth's Moon
    const moonGeo = new THREE.SphereGeometry(0.9, 24, 24);
    const moonMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.92
    });
    this.moon = new THREE.Mesh(moonGeo, moonMat);
    this.moonOrbitAngle = 0.8;
    this.scene.add(this.moon);
  }

  createEarth() {
    this.earthGroup = new THREE.Group();
    this.earthGroup.position.set(0, -1.2, 0);
    this.scene.add(this.earthGroup);

    // Procedural Earth Canvas (so we can paint craters & magma cracks dynamically!)
    this.earthCanvas = document.createElement('canvas');
    this.earthCanvas.width = 512;
    this.earthCanvas.height = 256;
    this.earthCtx = this.earthCanvas.getContext('2d');

    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = 512;
    this.emissiveCanvas.height = 256;
    this.emissiveCtx = this.emissiveCanvas.getContext('2d');

    this.drawHealthyEarthTexture();

    this.earthTexture = new THREE.CanvasTexture(this.earthCanvas);
    this.earthEmissiveTex = new THREE.CanvasTexture(this.emissiveCanvas);

    const earthGeo = new THREE.SphereGeometry(3.4, 48, 48);
    this.earthMat = new THREE.MeshStandardMaterial({
      map: this.earthTexture,
      emissiveMap: this.earthEmissiveTex,
      emissive: new THREE.Color(0xff4500),
      emissiveIntensity: 1.4,
      roughness: 0.55,
      metalness: 0.1
    });

    this.earthMesh = new THREE.Mesh(earthGeo, this.earthMat);
    this.earthMesh.receiveShadow = true;
    this.earthMesh.castShadow = true;
    this.earthGroup.add(this.earthMesh);

    // Cloud Layer
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 512;
    cloudCanvas.height = 256;
    const cctx = cloudCanvas.getContext('2d');
    cctx.clearRect(0, 0, 512, 256);
    cctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 140; i++) {
      const cx = Math.random() * 512;
      const cy = 20 + Math.random() * 216;
      const rx = 12 + Math.random() * 34;
      const ry = 4 + Math.random() * 10;
      cctx.beginPath();
      cctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      cctx.fill();
    }
    this.cloudMat = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(cloudCanvas),
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this.cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(3.47, 40, 40), this.cloudMat);
    this.earthGroup.add(this.cloudMesh);

    // Atmosphere Glow
    this.atmoMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
      side: THREE.BackSide
    });
    this.atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(3.78, 36, 36), this.atmoMat);
    this.earthGroup.add(this.atmoMesh);
  }

  drawHealthyEarthTexture() {
    const ctx = this.earthCtx;
    // Deep ocean gradient
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 256);
    oceanGrad.addColorStop(0, '#0c4a6e');
    oceanGrad.addColorStop(0.5, '#0369a1');
    oceanGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Stylized continents
    const continents = [
      { x: 110, y: 85, rx: 44, ry: 32, c: '#15803d' },
      { x: 145, y: 155, rx: 24, ry: 36, c: '#166534' },
      { x: 265, y: 78, rx: 48, ry: 26, c: '#22c55e' },
      { x: 278, y: 138, rx: 30, ry: 38, c: '#ca8a04' },
      { x: 365, y: 86, rx: 62, ry: 34, c: '#15803d' },
      { x: 405, y: 170, rx: 28, ry: 20, c: '#a16207' }
    ];
    continents.forEach(ct => {
      ctx.fillStyle = ct.c;
      ctx.beginPath();
      ctx.ellipse(ct.x, ct.y, ct.rx, ct.ry, 0.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Polar Ice Caps
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 512, 16);
    ctx.fillRect(0, 240, 512, 16);

    // Clear emissive damage map
    this.emissiveCtx.fillStyle = '#000000';
    this.emissiveCtx.fillRect(0, 0, 512, 256);
  }

  applyEarthDamageVisual(damageLevel) {
    this.earthDamage = damageLevel;
    const ctx = this.earthCtx;
    const ectx = this.emissiveCtx;

    // Paint 2 new molten impact craters & cracks per wrong answer
    for (let i = 0; i < 2; i++) {
      const cx = 40 + Math.random() * 432;
      const cy = 35 + Math.random() * 186;
      const radius = 12 + Math.random() * 16;

      // Charred scorch ring
      const scorch = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius * 1.5);
      scorch.addColorStop(0, 'rgba(127, 29, 29, 0.95)');
      scorch.addColorStop(0.5, 'rgba(28, 25, 23, 0.85)');
      scorch.addColorStop(1, 'rgba(28, 25, 23, 0)');
      ctx.fillStyle = scorch;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Glowing lava core + radiating cracks on emissive map
      const lava = ectx.createRadialGradient(cx, cy, 1, cx, cy, radius);
      lava.addColorStop(0, '#fef08a');
      lava.addColorStop(0.4, '#f97316');
      lava.addColorStop(1, 'rgba(0,0,0,0)');
      ectx.fillStyle = lava;
      ectx.beginPath();
      ectx.arc(cx, cy, radius, 0, Math.PI * 2);
      ectx.fill();

      ectx.strokeStyle = '#fb923c';
      ectx.lineWidth = 2;
      for (let c = 0; c < 4; c++) {
        const ang = Math.random() * Math.PI * 2;
        ectx.beginPath();
        ectx.moveTo(cx, cy);
        ectx.lineTo(cx + Math.cos(ang) * radius * 1.6, cy + Math.sin(ang) * radius * 1.6);
        ectx.stroke();
      }
    }

    this.earthTexture.needsUpdate = true;
    this.earthEmissiveTex.needsUpdate = true;

    // Shift atmosphere from blue to amber/red as damage climbs
    const ratio = Math.min(1, damageLevel / this.maxDamage);
    const healthyCol = new THREE.Color(0x38bdf8);
    const dangerCol = new THREE.Color(0xef4444);
    this.atmoMat.color.copy(healthyCol).lerp(dangerCol, ratio);
    this.atmoMat.opacity = 0.18 + ratio * 0.22;
    this.cloudMat.opacity = Math.max(0.15, 0.55 - ratio * 0.35);
  }

  triggerEarthExplosion() {
    this.earthDestroyed = true;
    this.earthMesh.visible = false;
    this.cloudMesh.visible = false;
    this.atmoMesh.visible = false;

    const origin = this.earthGroup.position.clone();
    this.spawnExplosionParticles(origin, 140, [0xfef08a, 0xf97316, 0xef4444, 0x38bdf8], 0.22);
    this.spawnShockwave(origin, 0xff5500, 14);
    this.flashLight.position.copy(origin);
    this.flashLight.intensity = 8;
    this.shakeIntensity = 1.2;
  }

  resetEarth() {
    this.earthDestroyed = false;
    this.earthDamage = 0;
    this.earthMesh.visible = true;
    this.cloudMesh.visible = true;
    this.atmoMesh.visible = true;
    this.drawHealthyEarthTexture();
    this.earthTexture.needsUpdate = true;
    this.earthEmissiveTex.needsUpdate = true;
    this.atmoMat.color.setHex(0x38bdf8);
    this.atmoMat.opacity = 0.18;
    this.cloudMat.opacity = 0.55;
  }

  createSpaceship() {
    this.shipGroup = new THREE.Group();
    this.shipBasePos = new THREE.Vector3(0, 1.5, 9.5);
    this.shipGroup.position.copy(this.shipBasePos);

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.72,
      roughness: 0.25
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      metalness: 0.5,
      roughness: 0.3
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.1
    });

    // Sleek Fuselage
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 8), hullMat);
    fuselage.rotation.x = -Math.PI / 2;
    fuselage.castShadow = true;
    this.shipGroup.add(fuselage);

    // Cockpit Canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), canopyMat);
    canopy.scale.set(0.85, 0.65, 1.6);
    canopy.position.set(0, 0.22, 0.1);
    this.shipGroup.add(canopy);

    // Swept Wings
    const wingGeo = new THREE.BoxGeometry(2.6, 0.08, 0.75);
    const wings = new THREE.Mesh(wingGeo, accentMat);
    wings.position.set(0, -0.04, 0.35);
    wings.castShadow = true;
    this.shipGroup.add(wings);

    // Twin Engine Thrusters + Glow
    const thrusterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.thrusterFlames = [];
    [-0.55, 0.55].forEach(xOffset => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.7, 10), hullMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(xOffset, -0.04, 0.65);
      this.shipGroup.add(pod);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.65, 10), thrusterMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(xOffset, -0.04, 1.25);
      this.shipGroup.add(flame);
      this.thrusterFlames.push(flame);
    });

    this.scene.add(this.shipGroup);
  }

  spawnAsteroidWave() {
    this.clearAsteroids();

    const lanes = [
      new THREE.Vector3(-7.5, 4.2, -16),
      new THREE.Vector3(-2.6, 5.4, -18),
      new THREE.Vector3(2.6, 5.4, -18),
      new THREE.Vector3(7.5, 4.2, -16)
    ];
    const colors = [0x94a3b8, 0xa8a29e, 0x78716c, 0x64748b];

    lanes.forEach((startPos, idx) => {
      const geo = new THREE.IcosahedronGeometry(0.85, 1);
      const posAttr = geo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        const noise = 0.78 + Math.random() * 0.42;
        posAttr.setXYZ(i, vx * noise, vy * noise, vz * noise);
      }
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        color: colors[idx],
        roughness: 0.88,
        metalness: 0.12,
        flatShading: true
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const targetEarth = this.earthGroup.position.clone().add(
        new THREE.Vector3((idx - 1.5) * 0.8, 0.5, 1.5)
      );
      const dir = targetEarth.sub(startPos).normalize();

      this.asteroids.push({
        index: idx,
        mesh,
        velocity: dir.multiplyScalar(1.35), // slow steady approach
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.8,
          (Math.random() - 0.5) * 1.8,
          (Math.random() - 0.5) * 1.8
        ),
        active: true,
        crashing: false
      });
    });
  }

  clearAsteroids() {
    this.asteroids.forEach(a => this.scene.remove(a.mesh));
    this.asteroids = [];
  }

  fireLaserAtAsteroid(index, onHit) {
    const ast = this.asteroids[index];
    if (!ast || !ast.active) return;

    // Aim spaceship at asteroid
    const targetPos = ast.mesh.position.clone();
    const m = new THREE.Matrix4().lookAt(targetPos, this.shipGroup.position, new THREE.Vector3(0, 1, 0));
    this.shipTargetQuat.setFromRotationMatrix(m);
    this.shipGroup.position.z = this.shipBasePos.z + 0.35; // recoil

    // Create glowing laser bolt
    const laserGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8);
    laserGeo.rotateX(Math.PI / 2);
    const laserMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const bolt = new THREE.Mesh(laserGeo, laserMat);
    bolt.position.copy(this.shipGroup.position);
    bolt.lookAt(targetPos);
    this.scene.add(bolt);

    this.lasers.push({
      mesh: bolt,
      targetAsteroid: ast,
      speed: 55,
      onHit
    });
  }

  crashAsteroidIntoEarth(index, onImpact) {
    const ast = this.asteroids[index];
    if (!ast || !ast.active) return;
    ast.crashing = true;
    ast.onImpact = onImpact;
  }

  spawnExplosionParticles(origin, count = 48, palette = [0xfef08a, 0xf97316, 0xef4444, 0x94a3b8], speedScale = 0.12) {
    for (let i = 0; i < count; i++) {
      const size = 0.08 + Math.random() * 0.16;
      const geo = new THREE.DodecahedronGeometry(size, 0);
      const mat = new THREE.MeshBasicMaterial({
        color: palette[Math.floor(Math.random() * palette.length)],
        transparent: true,
        opacity: 1
      });
      const p = new THREE.Mesh(geo, mat);
      p.position.copy(origin);
      this.scene.add(p);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar((0.5 + Math.random() * 1.4) * speedScale * 60);

      this.particles.push({ mesh: p, vel, life: 1.0, decay: 0.9 + Math.random() * 0.6 });
    }
  }

  spawnShockwave(origin, color = 0x38bdf8, maxScale = 5) {
    const geo = new THREE.RingGeometry(0.3, 0.55, 32);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.copy(origin);
    ring.lookAt(this.camera.position);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, scale: 1, maxScale });
  }

  bindCameraControls() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', e => {
      this.isDragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    window.addEventListener('pointermove', e => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.orbitYaw = Math.max(-0.45, Math.min(0.45, this.orbitYaw - dx * 0.0035));
      this.orbitPitch = Math.max(-0.25, Math.min(0.25, this.orbitPitch + dy * 0.0035));
    });
  }

  handleResize() {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Gentle starfield & galaxy drift
    this.starField.rotation.y += dt * 0.012;
    this.galaxyMesh.rotation.z += dt * 0.02;
    this.ringedPlanet.rotation.y += dt * 0.05;

    // Moon orbit
    this.moonOrbitAngle += dt * 0.25;
    this.moon.position.set(
      Math.cos(this.moonOrbitAngle) * 7.5,
      Math.sin(this.moonOrbitAngle * 0.6) * 1.4 - 0.8,
      Math.sin(this.moonOrbitAngle) * 7.5
    );

    if (!this.isPaused) {
      // Rotate Earth & Clouds
      if (!this.earthDestroyed) {
        this.earthMesh.rotation.y += dt * 0.14;
        this.cloudMesh.rotation.y += dt * 0.19;
      }

      // Spaceship hover, recoil recovery & thruster flicker
      this.shipGroup.position.y = this.shipBasePos.y + Math.sin(elapsed * 2.4) * 0.14;
      this.shipGroup.position.z += (this.shipBasePos.z - this.shipGroup.position.z) * 0.1;
      this.shipGroup.quaternion.slerp(this.shipTargetQuat, 0.12);
      this.thrusterFlames.forEach((f, idx) => {
        f.scale.y = 0.85 + Math.sin(elapsed * 28 + idx) * 0.25;
      });

      // Asteroids
      this.asteroids.forEach(ast => {
        if (!ast.active) return;
        ast.mesh.rotation.x += ast.rotSpeed.x * dt;
        ast.mesh.rotation.y += ast.rotSpeed.y * dt;

        if (ast.crashing) {
          const toEarth = this.earthGroup.position.clone().sub(ast.mesh.position);
          const dist = toEarth.length();
          ast.mesh.position.add(toEarth.normalize().multiplyScalar(24 * dt));
          if (dist < 3.6) {
            ast.active = false;
            ast.mesh.visible = false;
            this.spawnExplosionParticles(ast.mesh.position.clone(), 55, [0xfef08a, 0xf97316, 0xef4444], 0.14);
            this.spawnShockwave(ast.mesh.position.clone(), 0xef4444, 6);
            this.flashLight.position.copy(ast.mesh.position);
            this.flashLight.intensity = 5;
            this.shakeIntensity = 0.65;
            if (ast.onImpact) ast.onImpact();
          }
        } else {
          // Gentle approach toward Earth, stopping before auto-impact so player has time to read
          const distToEarth = ast.mesh.position.distanceTo(this.earthGroup.position);
          if (distToEarth > 6.5) {
            ast.mesh.position.addScaledVector(ast.velocity, dt);
          }
        }
      });

      // Lasers
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const l = this.lasers[i];
        const target = l.targetAsteroid.mesh.position;
        const dir = target.clone().sub(l.mesh.position);
        const dist = dir.length();
        if (dist < 1.1) {
          this.scene.remove(l.mesh);
          this.lasers.splice(i, 1);
          l.targetAsteroid.active = false;
          l.targetAsteroid.mesh.visible = false;
          this.spawnExplosionParticles(target.clone(), 52);
          this.spawnShockwave(target.clone(), 0x38bdf8, 5.5);
          this.flashLight.position.copy(target);
          this.flashLight.intensity = 4;
          this.shakeIntensity = 0.25;
          if (l.onHit) l.onHit();
        } else {
          l.mesh.position.add(dir.normalize().multiplyScalar(l.speed * dt));
        }
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.mesh.position.addScaledVector(p.vel, dt);
        p.life -= p.decay * dt;
        p.mesh.material.opacity = Math.max(0, p.life);
        p.mesh.scale.setScalar(Math.max(0.01, p.life));
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          this.particles.splice(i, 1);
        }
      }

      // Shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.scale += dt * 14;
        sw.mesh.scale.setScalar(sw.scale);
        sw.mesh.material.opacity = Math.max(0, 1 - sw.scale / sw.maxScale);
        if (sw.scale >= sw.maxScale) {
          this.scene.remove(sw.mesh);
          this.shockwaves.splice(i, 1);
        }
      }

      // Flash & Camera Shake decay
      this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 12);
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.8);
    }

    // Update Camera with Orbit + Shake
    const camX = Math.sin(this.orbitYaw) * 22.5;
    const camZ = Math.cos(this.orbitYaw) * 22.5;
    const camY = this.cameraBasePos.y + this.orbitPitch * 12;
    this.camera.position.set(
      camX + (Math.random() - 0.5) * this.shakeIntensity,
      camY + (Math.random() - 0.5) * this.shakeIntensity,
      camZ
    );
    this.camera.lookAt(this.cameraLookTarget);

    // Update 2D projected labels for active asteroids
    if (this.onLabelUpdate) {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      const labelData = this.asteroids.map(ast => {
        if (!ast.active || ast.crashing) return { visible: false };
        const proj = ast.mesh.position.clone().project(this.camera);
        if (proj.z > 1) return { visible: false };
        const x = (proj.x * 0.5 + 0.5) * w;
        const y = (-proj.y * 0.5 + 0.5) * h;
        const dist = Math.round(ast.mesh.position.distanceTo(this.earthGroup.position) * 100);
        return { visible: true, x, y, dist };
      });
      this.onLabelUpdate(labelData);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.SpaceScene = SpaceScene;
