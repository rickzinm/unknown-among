// ===== LOGO 3D GIRANDO (HERO) =====
// A silhueta da logo vira um sólido com espessura (Three.js) que gira no eixo Y.
// A arte vai como textura nas duas faces; a de trás é espelhada para o
// "HEXER" não aparecer invertido quando ela vira.
// A <img> da logo continua no HTML como reserva: sem WebGL ou se o CDN
// falhar, ela simplesmente fica no lugar. Quem pede menos movimento vê a
// logo girar devagar, sem os giros rápidos.

const SILHOUETTE = 'img/logo-3d.svg'; // contorno da logo (mesmo enquadramento do logo.png)
const TEXTURE = 'img/logo-3d.webp';   // arte da logo sobre preto, 1024x1024
const SIZE = 1024;                    // viewBox da silhueta = tamanho da textura
const DEPTH = 40;                     // espessura, em unidades do SVG
const BEVEL = 4;
const FIT = 0.92 / 1.2;               // de frente, cobre a <img> (92% do container) num canvas de 120%
const SPEED = 0.5;                    // rad/s girando sozinha
const ENTRY_BOOST = 9;                // giro rápido ao aparecer, que vai freando
const CLICK_BOOST = 7;
const BOOST_DECAY = 6;

const root = document.documentElement;
const container = document.querySelector('.symbol-container');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (container) {
  // Só depois do load, para o download do Three.js não segurar a tela de carregamento
  if (document.readyState === 'complete') init();
  else addEventListener('load', init, { once: true });
}

async function init() {
  let THREE, SVGLoader, RoomEnvironment;
  try {
    [THREE, { SVGLoader }, { RoomEnvironment }] = await Promise.all([
      import('three'),
      import('three/addons/loaders/SVGLoader.js'),
      import('three/addons/environments/RoomEnvironment.js'),
    ]);
  } catch (e) {
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-logo-3d';
  canvas.setAttribute('aria-hidden', 'true');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  let svg, texture;
  try {
    [svg, texture] = await Promise.all([
      new SVGLoader().loadAsync(SILHOUETTE),
      new THREE.TextureLoader().loadAsync(TEXTURE),
    ]);
  } catch (e) {
    renderer.dispose();
    return;
  }
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // Eixo de simetria da arte, calculado junto com a silhueta
  const axis = Number(svg.xml.getAttribute('data-axis')) || SIZE / 2;

  const geometry = new THREE.ExtrudeGeometry(
    svg.paths.flatMap((path) => path.toShapes()),
    { depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.75, bevelSegments: 3, curveSegments: 6 }
  );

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

  // Reflexo do ambiente só na borda metálica: na face ele acinzentaria o preto da arte
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // A face brilha sozinha (emissive) para a arte ficar fiel; a luz só dá o volume ao girar
  const face = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.6,
    roughness: 0.6,
    metalness: 0,
  });
  const edge = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.28, metalness: 1, envMap });

  const scale = 100 / SIZE; // enquadramento inteiro = 100 unidades
  const mesh = new THREE.Mesh(geometry, [face, edge]);
  mesh.scale.set(scale, -scale, scale); // SVG cresce para baixo
  mesh.position.x = (axis - SIZE / 2) * scale;

  const scene = new THREE.Scene();
  scene.add(mesh);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(60, 80, 120);
  scene.add(key);

  const fov = 30;
  const frontZ = (DEPTH / 2 + BEVEL) * scale;
  const camera = new THREE.PerspectiveCamera(fov, 1, 1, 1000);
  camera.position.z = frontZ + 100 / (FIT * 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  // Troca a <img> pelo canvas: de frente os dois são iguais, então não pula
  const img = container.querySelector('.hero-logo');
  container.appendChild(canvas);
  container.classList.add('is-3d');
  resize();
  renderer.render(scene, camera);
  const glow = img && img.getAnimations()[0];
  if (glow) canvas.getAnimations().forEach((a) => { a.currentTime = glow.currentTime; });

  new ResizeObserver(resize).observe(canvas);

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
        if (!reduceMotion) boost = ENTRY_BOOST;
      }
      angle += (SPEED + boost) * dt;
      boost = Math.max(0, boost - BOOST_DECAY * dt);
    }
    mesh.rotation.y = angle;
    renderer.render(scene, camera);
  };

  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  const stop = () => { running = false; };

  // Não gasta GPU com o hero fora da tela
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(container);

  if (!reduceMotion) {
    container.classList.add('spinnable');
    container.addEventListener('click', () => { boost = Math.max(boost, CLICK_BOOST); });
  }

  // Se o navegador derrubar o WebGL, volta para a imagem
  canvas.addEventListener('webglcontextlost', () => {
    stop();
    container.classList.remove('is-3d');
  });
}
