import * as THREE from 'three';

const PARTICLE_COUNT = 240;
const rand = (min, max) => min + Math.random() * (max - min);

export class VisualEffects {
  constructor(scene, pixelRatio = 1) {
    this.scene = scene;
    this.particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: 0, y: -1000, z: 0, vx: 0, vy: 0, vz: 0, life: 0, duration: 1,
      size: 0.2, r: 0.7, g: 0.55, b: 0.36, alpha: 0
    }));
    this.cursor = 0;
    this.trailTimer = 0;
    this.positions = new Float32Array(PARTICLE_COUNT * 3);
    this.colors = new Float32Array(PARTICLE_COUNT * 3);
    this.sizes = new Float32Array(PARTICLE_COUNT);
    this.alphas = new Float32Array(PARTICLE_COUNT);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('aOpacity', new THREE.BufferAttribute(this.alphas, 1).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPixelRatio: { value: Math.min(pixelRatio, 1.8) } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aOpacity;
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          vColor = aColor;
          vOpacity = aOpacity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = max(1.0, aSize * uPixelRatio * (350.0 / max(1.0, -mvPosition.z)));
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          float radius = length(gl_PointCoord - vec2(0.5));
          float softEdge = 1.0 - smoothstep(0.18, 0.5, radius);
          gl_FragColor = vec4(vColor, vOpacity * softEdge);
        }
      `
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    this.pulses = Array.from({ length: 5 }, () => {
      const material = new THREE.MeshBasicMaterial({
        color: 0xf4d38b, transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 28), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, life: 0, duration: 0.62, strength: 1 };
    });
    this.pulseCursor = 0;
  }

  emit(x, y, z, count, options = {}) {
    const heading = options.heading || 0;
    const spread = options.spread ?? 1;
    const speed = options.speed || 0;
    const behindX = -Math.sin(heading);
    const behindZ = Math.cos(heading);
    for (let n = 0; n < count; n++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % PARTICLE_COUNT;
      const jitter = options.spark ? 0.08 : 0.24;
      const back = options.trail ? 0.65 + speed * 0.025 : rand(-0.35, 0.55);
      p.x = x + rand(-spread, spread) * 0.36;
      p.y = y + rand(0.02, spread * 0.5);
      p.z = z + rand(-spread, spread) * 0.36;
      p.vx = behindX * back + rand(-jitter, jitter);
      p.vz = behindZ * back + rand(-jitter, jitter);
      p.vy = options.spark ? rand(1.8, 4.8) : rand(0.55, 2.1);
      p.life = 0;
      p.duration = options.spark ? rand(0.42, 0.82) : rand(0.62, 1.25);
      p.size = options.spark ? rand(0.07, 0.14) : rand(0.18, 0.43);
      const color = options.spark
        ? [1, rand(0.63, 0.88), rand(0.22, 0.48)]
        : options.crash
          ? [rand(0.48, 0.66), rand(0.31, 0.42), rand(0.2, 0.3)]
          : [rand(0.62, 0.82), rand(0.5, 0.67), rand(0.32, 0.46)];
      [p.r, p.g, p.b] = color;
      p.alpha = options.spark ? 0.95 : 0.68;
    }
  }

  trail(dt, x, y, z, heading, speed) {
    if (speed < 7) {
      this.trailTimer = 0;
      return;
    }
    this.trailTimer += dt;
    while (this.trailTimer >= 0.075) {
      this.trailTimer -= 0.075;
      this.emit(x, y, z, speed > 25 ? 3 : 2, { trail: true, heading, speed, spread: 0.55 });
    }
  }

  landing(x, y, z, heading, perfect) {
    this.emit(x, y, z, perfect ? 42 : 28, { heading, spread: perfect ? 1.5 : 1.15 });
    if (perfect) this.emit(x, y + 0.05, z, 16, { heading, spread: 1.1, spark: true });
    const pulse = this.pulses[this.pulseCursor];
    this.pulseCursor = (this.pulseCursor + 1) % this.pulses.length;
    pulse.life = 0;
    pulse.duration = perfect ? 0.78 : 0.62;
    pulse.strength = perfect ? 1.2 : 0.78;
    pulse.mesh.material.color.setHex(perfect ? 0xf4d38b : 0xc49a67);
    pulse.mesh.material.opacity = 0.56;
    pulse.mesh.position.set(x, y + 0.035, z);
    pulse.mesh.scale.setScalar(0.55);
    pulse.mesh.visible = true;
  }

  impact(x, y, z, heading) {
    this.emit(x, y, z, 58, { heading, spread: 1.9, crash: true });
    this.emit(x, y + 0.12, z, 10, { heading, spread: 0.9, spark: true });
  }

  update(dt) {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (p.life >= p.duration) {
        this.alphas[i] = 0;
        continue;
      }
      p.life += dt;
      const fade = Math.max(0, 1 - p.life / p.duration);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 1.8 * dt;
      const drag = Math.max(0, 1 - dt * 1.45);
      p.vx *= drag;
      p.vz *= drag;
      const index = i * 3;
      this.positions[index] = p.x;
      this.positions[index + 1] = p.y;
      this.positions[index + 2] = p.z;
      this.colors[index] = p.r;
      this.colors[index + 1] = p.g;
      this.colors[index + 2] = p.b;
      this.sizes[i] = p.size * (0.75 + (1 - fade) * 0.7);
      this.alphas[i] = p.alpha * fade;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aOpacity.needsUpdate = true;
    for (const pulse of this.pulses) {
      if (!pulse.mesh.visible) continue;
      pulse.life += dt;
      const t = Math.min(1, pulse.life / pulse.duration);
      pulse.mesh.scale.setScalar(0.55 + t * 4.4);
      pulse.mesh.material.opacity = (1 - t) * 0.56 * pulse.strength;
      if (t >= 1) pulse.mesh.visible = false;
    }
  }
}
