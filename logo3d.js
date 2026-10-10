// ===== LOGO 3D (ENTRADA E HERO) =====
// A silhueta da logo vira um sólido com espessura (Three.js). A arte vai como
// textura nas duas faces; a de trás é espelhada para o "HEXER" não aparecer
// invertido quando ela vira.
//
// Entrada: na primeira página da visita, a logo 3D assume a tela de
// carregamento, gira cada vez mais rápido e explode, revelando o site.
// Hero: na página inicial ela fica girando devagar no lugar da <img>.
//
// As <img> continuam no HTML como reserva: sem WebGL, se o CDN falhar ou se o
// 3D demorar demais, a tela de carregamento só esmaece e a logo fica parada.
// A entrada toca igual para todo mundo, por escolha do dono do site. Só os giros
// rápidos do hero (ao aparecer e ao clicar) ficam de fora para quem pede menos
// movimento.

const SILHOUETTE = 'img/logo-3d.svg'; // contorno da logo (mesmo enquadramento do logo.png)
const TEXTURE = 'img/logo-3d.webp';   // arte da logo sobre preto, 1024x1024
const SIZE = 1024;                    // viewBox da silhueta = tamanho da textura
const DEPTH = 40;                     // espessura, em unidades do SVG
const BEVEL = 4;
const UNIT = 100 / SIZE;              // o enquadramento inteiro mede 100 unidades de cena
const FOV = 30;
const FACE_GLOW = 0.6;                // quanto a face brilha sozinha

const SPEED = 0.5;                    // rad/s girando sozinha no hero
const ENTRY_BOOST = 9;                // giro rápido ao aparecer, que vai freando
const CLICK_BOOST = 7;
const BOOST_DECAY = 6;

const root = document.documentElement;
const hero = document.querySelector('.symbol-container');
const loader = document.getElementById('loader');
const intro = window.hexerIntro; // só existe com a tela de carregamento no ar (script.js)
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Entrada: acelera de startSpeed a peakSpeed (rad/s) em ramp segundos, segura a
// velocidade máxima por hold segundos e explode. life = duração dos estilhaços.
const INTRO = { ramp: 1.8, hold: 0.5, startSpeed: 3, peakSpeed: 50, grow: 0.22, life: 0.95 };
const GHOSTS = 4; // cópias translúcidas que formam o rastro do giro

if (intro && loader && root.classList.contains('loading')) {
  start(true);
} else if (hero) {
  // Sem entrada, o 3D pode esperar o load para não disputar banda com a página
  if (document.readyState === 'complete') start(false);
  else addEventListener('load', () => start(false), { once: true });
}

async function start(withIntro) {
  const logo = await createLogo();
  if (!logo) return;

  const played = withIntro && intro.takeOver();
  if (played) {
    try {
      await playIntro(logo);
    } finally {
      intro.finish();
    }
  }

  if (hero && !logo.lost) mountHero(logo, !played);
  else logo.dispose();
}

// Esfera de metal prateado pintada num canvas: claro em cima, uma faixa
// escura no horizonte e um ponto de luz, como um cromado
function silverMatcap(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');

  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#f4f4f4');
  sky.addColorStop(0.42, '#8f8f8f');
  sky.addColorStop(0.56, '#2e2e2e');
  sky.addColorStop(1, '#a8a8a8');
  g.fillStyle = sky;
  g.fillRect(0, 0, 128, 128);

  const shine = g.createRadialGradient(42, 34, 0, 42, 34, 52);
  shine.addColorStop(0, 'rgba(255,255,255,0.95)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = shine;
  g.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

// Monta renderizador, cena e a logo extrudada. Devolve null se algo faltar.
async function createLogo() {
  let THREE, SVGLoader, svgText, image;
  try {
    [THREE, { SVGLoader }, svgText, image] = await Promise.all([
      import('three'),
      import('three/addons/loaders/SVGLoader.js'),
      fetch(SILHOUETTE).then((r) => (r.ok ? r.text() : Promise.reject())),
      loadImage(TEXTURE),
    ]);
  } catch (e) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.needsUpdate = true;

  const svg = new SVGLoader().parse(svgText);
  const shapes = svg.paths.flatMap((path) => path.toShapes());

  // Eixo de simetria da arte, calculado junto com a silhueta
  const axis = Number(svg.xml.getAttribute('data-axis')) || SIZE / 2;

  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.75, bevelSegments: 3, curveSegments: 6,
  });

  // Grupo 0 = as duas tampas. Mapeia a arte pela posição no SVG; a tampa de
  // trás espelha em torno do eixo, para ser lida do lado certo ao virar.
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const caps = geometry.groups[0];
  for (let i = caps.start; i < caps.start + caps.count; i++) {
    const x = pos.getX(i);
    const front = pos.getZ(i) > DEPTH / 2;
    uv.setXY(i, (front ? x : 2 * axis - x) / SIZE, 1 - pos.getY(i) / SIZE);
  }
  geometry.translate(-axis, -SIZE / 2, -DEPTH / 2); // gira em torno do eixo, pelo meio da espessura

  // A face brilha sozinha (emissive) para a arte ficar fiel; a luz só dá o volume ao girar
  const face = new THREE.MeshLambertMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: FACE_GLOW,
  });

  // Borda de metal prateado. Um matcap (a esfera de metal já pintada numa
  // textura) dá o reflexo sem precisar gerar um ambiente, que custava quase
  // 1s na primeira visita.
  const matcap = silverMatcap(THREE);
  const edge = new THREE.MeshMatcapMaterial({ matcap });

  const mesh = new THREE.Mesh(geometry, [face, edge]);
  mesh.scale.set(UNIT, -UNIT, UNIT); // SVG cresce para baixo
  mesh.position.x = (axis - SIZE / 2) * UNIT;

  const scene = new THREE.Scene();
  scene.add(mesh);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(60, 80, 120);
  scene.add(key);

  const frontZ = (DEPTH / 2 + BEVEL) * UNIT;
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 6000);
  let height = 1;

  const logo = {
    THREE, canvas, renderer, scene, camera, mesh, face, edge, texture, svg, shapes,
    lost: false,
    onLost: null,
    size: () => 1, // largura da logo na tela, em px; cada modo define a sua

    // Põe a câmera na distância em que a logo, de frente, mede `px` na tela
    frame(px) {
      camera.position.z = frontZ + (100 * height) / (px * 2 * tan);
    },

    layout() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      logo.frame(logo.size());
    },

    dispose() {
      observer.disconnect();
      geometry.dispose();
      face.dispose();
      edge.dispose();
      texture.dispose();
      matcap.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };

  const observer = new ResizeObserver(logo.layout);
  observer.observe(canvas);

  canvas.addEventListener('webglcontextlost', () => {
    logo.lost = true;
    if (logo.onLost) logo.onLost();
  });

  return logo;
}

// ===== ENTRADA =====
// A logo 3D toma o lugar da <img> da tela de carregamento, acelera até ficar
// incandescente e se estilhaça. O canvas cobre a tela inteira, por cima da
// tela de carregamento, para os pedaços voarem sobre o site que aparece.
function playIntro(logo) {
  const { THREE, canvas, renderer, scene, camera, mesh, face, edge } = logo;
  const img = loader.querySelector('.loader-logo');

  const layer = (name) => {
    const el = document.createElement('div');
    el.className = name;
    loader.appendChild(el);
    return el;
  };
  const glow = layer('loader-glow');
  const ring = layer('loader-ring');
  const flash = layer('loader-flash');

  // Assume a <img> no ponto em que a animação dela estiver, sem pular
  const seen = getComputedStyle(img);
  canvas.className = 'intro-3d';
  canvas.style.opacity = seen.opacity;
  canvas.style.transform = seen.transform;
  document.body.appendChild(canvas);
  img.style.visibility = 'hidden';

  let zoom = 1;
  logo.size = () => img.offsetWidth * zoom;
  logo.layout();
  renderer.render(scene, camera);
  requestAnimationFrame(() => {
    canvas.style.opacity = '';
    canvas.style.transform = '';
  });

  const burst = createBurst(logo);

  // Rastro de movimento: no pico a logo gira dezenas de graus por quadro, então
  // cópias translúcidas preenchem o caminho entre um quadro e o seguinte e o
  // giro vira um borrão em vez de uma sequência de poses soltas
  const ghosts = Array.from({ length: GHOSTS }, () => {
    const materials = [face.clone(), edge.clone()];
    for (const material of materials) {
      material.transparent = true;
      material.depthWrite = false;
    }
    const ghost = new THREE.Mesh(mesh.geometry, materials);
    ghost.scale.copy(mesh.scale);
    ghost.position.copy(mesh.position);
    ghost.visible = false;
    scene.add(ghost);
    return ghost;
  });
  const clearGhosts = () => {
    for (const ghost of ghosts.splice(0)) {
      scene.remove(ghost);
      ghost.material.forEach((material) => material.dispose());
    }
  };

  return new Promise((resolve) => {
    let time = 0;
    let angle = 0;
    let exploded = -1; // segundos desde a explosão; negativo = ainda girando
    let last = performance.now();

    const end = () => {
      clearGhosts();
      burst.dispose();
      glow.remove();
      ring.remove();
      flash.remove();
      logo.onLost = null;
      resolve();
    };
    logo.onLost = end;

    const explode = () => {
      exploded = 0;
      clearGhosts();
      mesh.visible = false;
      face.emissiveIntensity = FACE_GLOW;
      edge.color.setScalar(1);
      camera.position.x = 0;
      camera.position.y = 0;
      burst.fire();
      ring.classList.add('go');
      flash.classList.add('go');
      intro.finish(); // a tela de carregamento esmaece e o site aparece
    };

    const tick = (now) => {
      if (logo.lost) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (exploded < 0) {
        time += dt;
        const ramp = Math.min(time / INTRO.ramp, 1);                // só a aceleração
        const p = Math.min(time / (INTRO.ramp + INTRO.hold), 1);    // a entrada inteira
        const speed = INTRO.startSpeed * (INTRO.peakSpeed / INTRO.startSpeed) ** ramp;
        const before = angle;
        angle += speed * dt;
        mesh.rotation.y = angle;

        // Cresce, esquenta e treme conforme acelera
        zoom = 1 + INTRO.grow * p * p;
        logo.frame(logo.size());
        const heat = p ** 3;
        face.emissiveIntensity = FACE_GLOW + 1.5 * heat;
        edge.color.setScalar(1 + 3 * heat);
        const shake = 2.5 * Math.max(0, (p - 0.5) / 0.5) ** 2;
        camera.position.x = (Math.random() - 0.5) * shake;
        camera.position.y = (Math.random() - 0.5) * shake;
        glow.style.setProperty('--glow', 0.6 + 0.7 * p);
        glow.style.setProperty('--glow-o', Math.min(time / 0.4, 1) * (0.25 + 0.75 * p));

        // O rastro aparece conforme a velocidade sobe e cobre o giro deste quadro
        const blur = Math.min(Math.max((speed - 8) / 22, 0), 1);
        ghosts.forEach((ghost, i) => {
          const back = (i + 1) / (GHOSTS + 1);
          const [ghostFace, ghostEdge] = ghost.material;
          ghost.visible = blur > 0;
          ghost.rotation.y = angle - speed * dt * back;
          ghostFace.opacity = ghostEdge.opacity = 0.55 * blur * (1 - 0.7 * back);
          ghostFace.emissiveIntensity = face.emissiveIntensity;
          ghostEdge.color.copy(edge.color);
        });

        // Explode de frente, com a página já carregada. Se a tela de
        // carregamento sair antes por conta própria (tempo máximo), explode já.
        const facing = Math.floor(angle / Math.PI) !== Math.floor(before / Math.PI);
        if ((p >= 1 && intro.pageLoaded && facing) || !root.classList.contains('loading')) explode();
      } else {
        exploded += dt;
        burst.update(exploded);
        if (exploded > INTRO.life) {
          end();
          return;
        }
      }

      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// Os pedaços da explosão: a face da logo recortada em triângulos, cada um com
// seu pedaço da arte, mais faíscas saindo do contorno. Tudo animado no shader.
function createBurst(logo) {
  const { THREE, scene, texture, svg, shapes, renderer } = logo;

  const outline = new Path2D(svg.xml.querySelector('path').getAttribute('d'));
  const probe = document.createElement('canvas').getContext('2d');
  const inside = (x, y) => probe.isPointInPath(outline, x, y, 'evenodd');

  const rand = (min, max) => min + Math.random() * (max - min);
  const toScene = (x, y) => [(x - SIZE / 2) * UNIT, (SIZE / 2 - y) * UNIT];

  // Velocidade de um pedaço: para fora do centro, mais um empurrão do giro
  const fling = (cx, cy, min, max) => {
    const r = Math.hypot(cx, cy) || 1;
    const speed = rand(min, max) * rand(0.35, 1) + r * 2;
    return [
      (cx / r) * speed + rand(-40, 40),
      (cy / r) * speed + rand(-40, 40),
      rand(-160, 160) - INTRO.peakSpeed * cx * 0.1,
    ];
  };

  // --- Estilhaços ---
  const CELLS = 14;
  const step = SIZE / CELLS;
  const position = [], uvs = [], center = [], velocity = [], spinAxis = [], spin = [];

  const addShard = (corners) => {
    const mx = (corners[0][0] + corners[1][0] + corners[2][0]) / 3;
    const my = (corners[0][1] + corners[1][1] + corners[2][1]) / 3;
    if (!inside(mx, my)) return;

    const [cx, cy] = toScene(mx, my);
    const vel = fling(cx, cy, 160, 520);
    const ax = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    const turn = rand(4, 16) * (Math.random() < 0.5 ? -1 : 1);
    for (const [x, y] of corners) {
      position.push(...toScene(x, y), 0);
      uvs.push(x / SIZE, 1 - y / SIZE);
      center.push(cx, cy, 0);
      velocity.push(...vel);
      spinAxis.push(ax.x, ax.y, ax.z);
      spin.push(turn);
    }
  };

  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const a = [i * step, j * step], b = [(i + 1) * step, j * step];
      const c = [(i + 1) * step, (j + 1) * step], d = [i * step, (j + 1) * step];
      // cada célula racha numa diagonal diferente
      if (Math.random() < 0.5) { addShard([a, b, c]); addShard([a, c, d]); }
      else { addShard([a, b, d]); addShard([b, c, d]); }
    }
  }

  const shardGeometry = new THREE.BufferGeometry();
  shardGeometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shardGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shardGeometry.setAttribute('aCenter', new THREE.Float32BufferAttribute(center, 3));
  shardGeometry.setAttribute('aVelocity', new THREE.Float32BufferAttribute(velocity, 3));
  shardGeometry.setAttribute('aAxis', new THREE.Float32BufferAttribute(spinAxis, 3));
  shardGeometry.setAttribute('aSpin', new THREE.Float32BufferAttribute(spin, 1));

  const uniforms = {
    map: { value: texture },
    uTime: { value: 0 },
    uLife: { value: INTRO.life },
    uPixelRatio: { value: renderer.getPixelRatio() },
  };

  // Deslocamento com arrasto: sai rápido e vai freando
  const travel = 'vec3 travel(vec3 v, float t) { return v * (1.0 - exp(-1.7 * t)) / 1.7; }';

  const shardMaterial = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime, uLife;
      attribute vec3 aCenter, aVelocity, aAxis;
      attribute float aSpin;
      varying vec2 vUv;
      varying float vAlpha;
      ${travel}
      vec3 turn(vec3 v, vec3 k, float a) {
        return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
      }
      void main() {
        float life = clamp(uTime / uLife, 0.0, 1.0);
        vec3 local = turn(position - aCenter, aAxis, aSpin * uTime) * (1.0 - 0.5 * life);
        vec3 p = aCenter + travel(aVelocity, uTime) + local;
        vUv = uv;
        vAlpha = 1.0 - smoothstep(0.45, 1.0, life);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float uTime, uLife;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        // sai incandescente e esfria até a cor da arte
        float heat = 1.0 - clamp(uTime / (uLife * 0.5), 0.0, 1.0);
        vec3 color = texture2D(map, vUv).rgb * (1.0 + 2.0 * heat) + vec3(0.3 * heat);
        gl_FragColor = vec4(color, vAlpha);
        #include <colorspace_fragment>
      }`,
  });

  // --- Faíscas ---
  const rim = shapes.flatMap((shape) => [shape.getPoints(4), ...shape.holes.map((hole) => hole.getPoints(4))]).flat();
  const SPARKS = 700;
  const sparkPosition = [], sparkVelocity = [], sparkSize = [];
  for (let i = 0; i < SPARKS; i++) {
    const point = rim[Math.floor(Math.random() * rim.length)];
    const [x, y] = toScene(point.x, point.y);
    sparkPosition.push(x, y, 0);
    sparkVelocity.push(...fling(x, y, 300, 900));
    sparkSize.push(rand(1.5, 5.5));
  }

  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sparkPosition, 3));
  sparkGeometry.setAttribute('aVelocity', new THREE.Float32BufferAttribute(sparkVelocity, 3));
  sparkGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sparkSize, 1));

  const sparkMaterial = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uLife, uPixelRatio;
      attribute vec3 aVelocity;
      attribute float aSize;
      varying float vAlpha;
      ${travel}
      void main() {
        float life = clamp(uTime / uLife, 0.0, 1.0);
        vAlpha = (1.0 - life) * (1.0 - life);
        gl_PointSize = aSize * uPixelRatio * (1.0 - 0.6 * life);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + travel(aVelocity, uTime), 1.0);
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vec3(1.0), smoothstep(0.5, 0.1, d) * vAlpha);
      }`,
  });

  const group = new THREE.Group();
  const shards = new THREE.Mesh(shardGeometry, shardMaterial);
  const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
  shards.frustumCulled = false; // quem move os vértices é o shader
  sparks.frustumCulled = false;
  group.add(shards, sparks);
  group.visible = false;
  scene.add(group);

  return {
    fire() { group.visible = true; },
    update(seconds) { uniforms.uTime.value = seconds; },
    dispose() {
      scene.remove(group);
      shardGeometry.dispose();
      shardMaterial.dispose();
      sparkGeometry.dispose();
      sparkMaterial.dispose();
    },
  };
}

// ===== HERO =====
// A logo fica girando devagar no lugar da <img> do topo da página inicial
function mountHero(logo, enterSpinning) {
  const { canvas, renderer, scene, camera, mesh } = logo;

  // Troca a <img> pelo canvas: de frente os dois são iguais, então não pula
  const img = hero.querySelector('.hero-logo');
  canvas.className = 'hero-logo-3d';
  canvas.removeAttribute('style');
  hero.appendChild(canvas);
  hero.classList.add('is-3d');

  mesh.visible = true;
  mesh.rotation.y = 0;
  logo.size = () => hero.clientWidth * 0.92; // mesma área da <img>, num canvas de 120%
  logo.layout();
  renderer.render(scene, camera);
  const glow = img && img.getAnimations()[0];
  if (glow) canvas.getAnimations().forEach((a) => { a.currentTime = glow.currentTime; });

  let angle = 0;
  let boost = 0;
  let entered = false;
  let running = false;
  let last = 0;

  const frame = (now) => {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    // Parada atrás da tela de carregamento; ao sair dela, entra girando
    if (!root.classList.contains('loading')) {
      if (!entered) {
        entered = true;
        if (enterSpinning && !reduceMotion) boost = ENTRY_BOOST;
      }
      angle += (SPEED + boost) * dt;
      boost = Math.max(0, boost - BOOST_DECAY * dt);
    }
    mesh.rotation.y = angle;
    renderer.render(scene, camera);
  };

  const play = () => {
    if (running || logo.lost) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  const pause = () => { running = false; };

  // Não gasta GPU com o hero fora da tela
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? play() : pause())).observe(hero);

  if (!reduceMotion) {
    hero.classList.add('spinnable');
    hero.addEventListener('click', () => { boost = Math.max(boost, CLICK_BOOST); });
  }

  // Se o navegador derrubar o WebGL, volta para a imagem
  logo.onLost = () => {
    pause();
    hero.classList.remove('is-3d');
  };
}
