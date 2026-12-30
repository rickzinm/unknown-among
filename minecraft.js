// ===== PÁGINA DO SERVIDOR DE MINECRAFT =====
// 1. Barra de itens do "Como entrar"
// 2. Ilha 3D do topo (cenário em voxel.js)

// ===== COMO ENTRAR: BARRA DE ITENS =====
const join = document.getElementById('mc-join');

if (join) {
  const slots = [...join.querySelectorAll('.mc-slot')];
  const steps = [...join.querySelectorAll('.mc-step')];
  const next = join.querySelector('.mc-next');
  let current = 0;

  function select(i, focus) {
    current = (i + slots.length) % slots.length;
    slots.forEach((slot, k) => {
      slot.setAttribute('aria-selected', String(k === current));
      slot.tabIndex = k === current ? 0 : -1;
    });
    steps.forEach((step, k) => { step.hidden = k !== current; });
    next.textContent = current === slots.length - 1 ? 'VOLTAR AO COMEÇO' : 'PRÓXIMO PASSO ›';
    if (focus) slots[current].focus();
  }

  slots.forEach((slot, i) => slot.addEventListener('click', () => select(i)));
  next.addEventListener('click', () => select(current + 1));

  join.querySelector('.mc-hotbar').addEventListener('keydown', (e) => {
    const n = Number(e.key);
    if (e.key === 'ArrowRight') select(current + 1, true);
    else if (e.key === 'ArrowLeft') select(current - 1, true);
    else if (e.key === 'Home') select(0, true);
    else if (e.key === 'End') select(slots.length - 1, true);
    else if (n >= 1 && n <= slots.length) select(n - 1, true); // como no jogo
    else return;
    e.preventDefault();
  });

  join.classList.add('is-ready');
  select(0);
}

// ===== ILHA 3D =====
// A imagem no HTML é a reserva: fica no lugar enquanto o 3D carrega e volta se
// o WebGL ou o CDN falhar. A ilha toca inteira para todo mundo, por escolha do
// dono do site.
const stage = document.getElementById('mc-stage');

if (stage) introDone().then(() => mountIsland(stage)).catch(() => {});

// Espera a entrada da logo acabar, para as duas cenas não disputarem a placa de vídeo
function introDone() {
  const root = document.documentElement;
  if (!root.classList.contains('loading')) return Promise.resolve();
  return new Promise((resolve) => {
    const watch = new MutationObserver(() => {
      if (root.classList.contains('loading')) return;
      watch.disconnect();
      resolve();
    });
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
  });
}

async function mountIsland(stage) {
  const { THREE, island, clouds, rng } = await import('./voxel.js');

  const canvas = document.createElement('canvas');
  canvas.className = 'mc-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const small = matchMedia('(max-width: 900px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
  const world = new THREE.Group(); // tudo o que flutua junto
  scene.add(world);

  const { group, lamps, flames, sparks, smoke, islets } = island();
  world.add(group);

  const sky = clouds(12, 8, 34, 11.5);
  world.add(sky);

  // Vaga-lumes
  const r = rng(31);
  const flies = Array.from({ length: 40 }, () => ({ x: (r() - 0.5) * 22, y: 1.6 + r() * 6, z: (r() - 0.5) * 22, p: r() * 6.3, s: 0.4 + r() * 0.8 }));
  const flyGeo = new THREE.BufferGeometry();
  const flyPos = new Float32Array(flies.length * 3);
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flyMat = new THREE.PointsMaterial({ color: 0xffe08a, size: 0.16, transparent: true });
  group.add(new THREE.Points(flyGeo, flyMat));

  // ===== Luz: 0 = noite, 1 = dia =====
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.position.set(-14, 24, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 80 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun);

  const tone = (night, day) => [new THREE.Color(night), new THREE.Color(day)];
  const SKY = tone(0x9db4ff, 0xe6f1ff);
  const GROUND = tone(0x2a2030, 0x8d7b66);
  const SUN = tone(0xc9d6ff, 0xfff0d2);
  const mix = (a, b, t) => a + (b - a) * t;

  function light(t) {
    hemi.color.lerpColors(...SKY, t);
    hemi.groundColor.lerpColors(...GROUND, t);
    hemi.intensity = mix(0.95, 1.9, t);
    sun.color.lerpColors(...SUN, t);
    sun.intensity = mix(1.7, 3.1, t);
    lamps.forEach((l) => { l.intensity = mix(26, 0, t); });
    flyMat.opacity = 1 - t;
  }

  let day = 0;
  let dayGoal = 0;
  light(0);

  const toggle = stage.querySelector('.mc-daynight');
  toggle.addEventListener('click', () => {
    dayGoal = dayGoal ? 0 : 1;
    stage.classList.toggle('is-day', dayGoal === 1);
    toggle.setAttribute('aria-pressed', String(dayGoal === 1));
    toggle.querySelector('span').textContent = dayGoal ? 'DIA' : 'NOITE';
    toggle.setAttribute('aria-label', dayGoal ? 'Dia. Mudar para noite' : 'Noite. Mudar para dia');
  });

  // ===== Girar com o dedo ou o mouse =====
  let turn = 0;      // giro dado pelo visitante
  let speed = 0;     // embalo depois de soltar
  let pointer = null;
  let lastX = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointer = e.pointerId;
    lastX = e.clientX;
    speed = 0;
    canvas.setPointerCapture(pointer);
    stage.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    turn += dx * 0.008;
    speed = dx * 0.008;
  });
  const release = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    stage.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // ===== Tamanho =====
  function layout() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // A ilha inteira precisa caber na largura e na altura do palco
    const dist = Math.max(72, 70 / Math.min(camera.aspect, 1.2));
    camera.position.set(0, dist * 0.29, dist);
    camera.lookAt(0.4, 0.6, 0);
    camera.updateProjectionMatrix();
  }

  // ===== Animação =====
  let clock = 0;

  function step(dt) {
    clock += dt;
    if (pointer === null) {
      turn += speed;
      speed *= Math.pow(0.03, dt);
    }
    world.rotation.y = -0.62 + Math.sin(clock * 0.24) * 0.32 + turn;
    world.position.y = Math.sin(clock * 0.8) * 0.28 - 0.6;
    sky.rotation.y = clock * 0.025;

    if (Math.abs(dayGoal - day) > 0.001) {
      day += (dayGoal - day) * Math.min(1, dt * 3.2);
      light(day);
    }

    flies.forEach((f, i) => {
      const t = clock * f.s + f.p;
      flyPos[i * 3] = f.x + Math.sin(t) * 1.2;
      flyPos[i * 3 + 1] = f.y + Math.sin(t * 1.7) * 0.5;
      flyPos[i * 3 + 2] = f.z + Math.cos(t * 0.8) * 1.2;
    });
    flyGeo.attributes.position.needsUpdate = true;

    // Fogueira tremulando e fumaça subindo da chaminé
    flames.forEach((f) => {
      const p = f.userData.phase;
      f.scale.y = 0.82 + Math.sin(clock * 9 + p) * 0.16 + Math.sin(clock * 17 + p * 2) * 0.1;
      f.rotation.z = Math.sin(clock * 5 + p) * 0.09;
    });
    sparks.forEach((s) => {
      const p = s.userData.phase;
      const k = (clock * 0.55 + p) % 1;
      s.position.set(-0.45 + Math.sin(p * 40 + k * 5) * 0.35 * (0.4 + k), 1.5 + k * 2.1, 9.75 + Math.cos(p * 27 + k * 4) * 0.35 * (0.4 + k));
      s.material.opacity = 1 - k;
    });
    smoke.forEach((s) => {
      const k = (clock * 0.22 + s.userData.phase) % 1;
      s.position.set(s.userData.x + Math.sin(k * 5 + s.userData.phase * 9) * 0.35, s.userData.y + k * 3.4, s.userData.z);
      s.scale.setScalar(0.5 + k);
      s.material.opacity = 0.5 * (1 - k);
    });
    islets.forEach((s, i) => { s.position.y = s.userData.y + Math.sin(clock * 0.9 + i * 2.4) * 0.45; });

  }

  let last = 0;
  let onScreen = true;
  let frame = 0;

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    step(dt);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  }

  // Fora da tela ou em outra aba, a ilha para de gastar bateria
  function run() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!onScreen || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  canvas.addEventListener('webglcontextlost', () => {
    onScreen = false;
    run();
    stage.classList.remove('is-3d');
  });

  stage.prepend(canvas);
  new ResizeObserver(layout).observe(stage);
  layout();
  step(0);
  renderer.render(scene, camera);
  stage.classList.add('is-3d');

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting && stage.classList.contains('is-3d');
    run();
  }).observe(stage);
  document.addEventListener('visibilitychange', run);
}
