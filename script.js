// ===== PARTICLES =====
const particlesContainer = document.getElementById('particles');
const PARTICLE_COUNT = 40;

function createParticle() {
  const p = document.createElement('div');
  p.classList.add('particle');

  const size = Math.random() * 3 + 1;
  const left = Math.random() * 100;
  const duration = Math.random() * 20 + 15;
  const delay = Math.random() * 15;
  const opacity = Math.random() * 0.4 + 0.1;

  p.style.cssText = `
    width: ${size}px;
    height: ${size}px;
    left: ${left}%;
    animation-duration: ${duration}s;
    animation-delay: -${delay}s;
    opacity: ${opacity};
  `;

  particlesContainer.appendChild(p);
}

for (let i = 0; i < PARTICLE_COUNT; i++) createParticle();

// ===== NAVBAR SCROLL =====
const navbar = document.getElementById('navbar');

window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

// ===== MENU LATERAL (MOBILE) =====
const hamburger = document.getElementById('hamburger');
const navLinks = document.querySelector('.nav-links');

const navBackdrop = document.createElement('div');
navBackdrop.className = 'nav-backdrop';
document.body.appendChild(navBackdrop);

const isMenuOpen = () => navLinks.classList.contains('open');

function setMenu(open) {
  navLinks.classList.toggle('open', open);
  navBackdrop.classList.toggle('open', open);
  navbar.classList.toggle('menu-open', open);
  hamburger.classList.toggle('active', open);
  document.documentElement.classList.toggle('menu-open', open);
  hamburger.setAttribute('aria-expanded', String(open));
  hamburger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
}

hamburger.addEventListener('click', () => setMenu(!isMenuOpen()));
navBackdrop.addEventListener('click', () => setMenu(false));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isMenuOpen()) {
    setMenu(false);
    hamburger.focus();
  }
});

// Fecha antes da rolagem suave (registrada depois), que precisa da página destravada
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', () => setMenu(false));
});

// Se a tela alargar até o menu de desktop, a gaveta não pode ficar aberta por trás
matchMedia('(min-width: 901px)').addEventListener('change', (e) => {
  if (e.matches && isMenuOpen()) setMenu(false);
});

// ===== SMOOTH SCROLL =====
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', (e) => {
    e.preventDefault();
    const target = document.querySelector(anchor.getAttribute('href'));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// ===== COUNTER ANIMATION =====
// ===== INTERSECTION OBSERVER =====
const observerOptions = { threshold: 0.15, rootMargin: '0px 0px -50px 0px' };

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, observerOptions);

document.querySelectorAll('.about-card, .rule-item, .tier, .reveal').forEach(el => {
  revealObserver.observe(el);
});

// ===== GLITCH TEXT EFFECT =====
const heroTitle = document.querySelector('.hero-title .line-1');
if (heroTitle) {
  setInterval(() => {
    if (Math.random() < 0.15 && !document.documentElement.classList.contains('loading')) {
      heroTitle.style.animation = 'none';
      heroTitle.offsetHeight; // reflow
      heroTitle.style.animation = 'glitch 0.3s ease';
    }
  }, 3000);
}

// ===== PARALLAX HERO =====
window.addEventListener('scroll', () => {
  const scrolled = window.scrollY;
  const bgText = document.querySelector('.hero-bg-text');
  const symbolContainer = document.querySelector('.symbol-container');

  if (bgText) bgText.style.transform = `translate(-50%, calc(-50% + ${scrolled * 0.3}px))`;
  if (symbolContainer) symbolContainer.style.transform = `translateY(${scrolled * 0.15}px)`;
});

// ===== CARD HOVER TILT =====
document.querySelectorAll('.about-card, .tier').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = (y - centerY) / 20;
    const rotateY = (centerX - x) / 20;

    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(5px)`;
  });

  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
  });
});

// ===== SECTION REVEAL WITH DELAYS =====
const cardObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const delay = entry.target.getAttribute('data-delay') || 0;
      setTimeout(() => {
        entry.target.style.animationDelay = '0ms';
        entry.target.classList.add('visible');
      }, parseInt(delay));
      cardObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('[data-delay]').forEach(el => cardObserver.observe(el));

// ===== PROCESS STEP ANIMATE =====
const psObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const dots = entry.target.querySelectorAll('.ps-dot');
      dots.forEach((dot, i) => {
        setTimeout(() => {
          dot.style.transition = 'all 0.4s ease';
          dot.classList.add('active');
        }, i * 300);
      });
      psObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('.process-timeline').forEach(el => psObserver.observe(el));

// ===== ADMINS: SELEÇÃO DE PERSONAGEM =====
const charSelect = document.getElementById('char-select');

if (charSelect) {
  const chars = [...charSelect.querySelectorAll('.cs-char')];
  const thumbs = [...charSelect.querySelectorAll('.cs-thumb')];
  const viewport = charSelect.querySelector('.cs-viewport');
  const info = charSelect.querySelector('.cs-info');
  const swatch = charSelect.querySelector('.cs-swatch');
  const counterNow = charSelect.querySelector('.cs-counter-now');
  const field = (key) => info.querySelector(`[data-cs="${key}"]`);
  const total = chars.length;
  let current = 0;

  charSelect.querySelector('.cs-counter-total').textContent = '/ ' + String(total).padStart(2, '0');

  function render() {
    chars.forEach((el, i) => {
      // Posição em relação ao escolhido, dando a volta: -1 esquerda, 0 centro, 1 direita
      let offset = (i - current + total) % total;
      if (offset > total / 2) offset -= total;
      el.classList.toggle('is-active', offset === 0);
      el.classList.toggle('is-prev', offset === -1);
      el.classList.toggle('is-next', offset === 1);
      el.classList.toggle('is-hidden', Math.abs(offset) > 1);
      el.setAttribute('aria-hidden', String(offset !== 0));
    });

    thumbs.forEach((t, i) => {
      t.classList.toggle('is-active', i === current);
      t.setAttribute('aria-pressed', String(i === current));
    });

    const data = chars[current].dataset;
    charSelect.style.setProperty('--accent', data.accent);
    for (const key of ['name', 'role', 'rank', 'badge', 'color']) field(key).textContent = data[key];
    swatch.style.background = data.swatch;
    counterNow.textContent = String(current + 1).padStart(2, '0');

    // A ficha entra de novo
    info.classList.remove('swap');
    void info.offsetWidth;
    info.classList.add('swap');
  }

  function select(i) {
    const next = (i + total) % total;
    if (next === current) return;
    current = next;
    render();
  }

  charSelect.querySelector('.cs-prev').addEventListener('click', () => select(current - 1));
  charSelect.querySelector('.cs-next').addEventListener('click', () => select(current + 1));
  thumbs.forEach((t, i) => t.addEventListener('click', () => select(i)));

  charSelect.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); select(current - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); select(current + 1); }
  });

  // Arrastar para o lado (dedo ou mouse). O palco acompanha o gesto e,
  // passando de um limite, troca de personagem.
  const SWIPE = 50;
  let startX = 0, startY = 0, dx = 0, pointerId = null, dragging = false, justDragged = false;

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    dragging = false;
  });

  viewport.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return;
    dx = e.clientX - startX;
    if (!dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - startY)) return;
      dragging = true;
      charSelect.classList.add('is-dragging');
      viewport.setPointerCapture(pointerId);
    }
    viewport.style.setProperty('--drag', dx * 0.6 + 'px');
  });

  const endDrag = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (!dragging) return;
    dragging = false;
    charSelect.classList.remove('is-dragging');
    viewport.style.removeProperty('--drag');
    if (e.type === 'pointerup' && Math.abs(dx) > SWIPE) select(current + (dx < 0 ? 1 : -1));
    // Não deixa o fim do arrasto virar clique num vizinho
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 0);
  };

  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  // Tocar num vizinho também o escolhe
  chars.forEach((el, i) => {
    el.addEventListener('click', () => {
      if (!justDragged && !el.classList.contains('is-active')) select(i);
    });
  });

  render();
  info.classList.remove('swap'); // na carga, a ficha já aparece pronta
}

// ===== ACTIVE NAV LINK =====
const sections = document.querySelectorAll('section[id]');

window.addEventListener('scroll', () => {
  const scrollY = window.scrollY;

  sections.forEach(section => {
    const top = section.offsetTop - 100;
    const bottom = top + section.offsetHeight;
    const id = section.getAttribute('id');
    // O botão ENTRAR (#triagem) fica de fora: ficaria com texto branco no fundo branco
    const link = document.querySelector(`.nav-links a:not(.nav-cta)[href="#${id}"]`);

    if (scrollY >= top && scrollY < bottom && link) {
      document.querySelectorAll('.nav-links a').forEach(l => l.style.color = '');
      link.style.color = 'white';
    }
  });
});

// ===== TELA DE CARREGAMENTO / HERO ENTRANCE =====
const root = document.documentElement;
const loader = document.getElementById('loader');

if (loader && root.classList.contains('loading')) {
  try { sessionStorage.setItem('hexer-intro', '1'); } catch (e) {}

  const MIN_TIME = 2600; // tempo para a logo aparecer por completo
  const MAX_TIME = 7000; // nunca segura o visitante além disso

  let pageLoaded = document.readyState === 'complete';
  let introDone = false;
  let hidden = false;
  let takenOver = false;

  const hideLoader = () => {
    if (hidden) return;
    hidden = true;
    loader.classList.add('hide');
    root.classList.remove('loading');
    loader.addEventListener('transitionend', (e) => {
      if (e.target === loader) loader.remove();
    });
  };

  const tryHide = () => {
    if (pageLoaded && introDone && !takenOver) hideLoader();
  };

  // A entrada 3D (logo3d.js) assume a tela quando fica pronta antes de ela
  // sair: aí é ela quem chama finish(), na hora da explosão. Sem ela (WebGL
  // ou CDN indisponível, ou demorou demais), a logo só esmaece como sempre.
  window.hexerIntro = {
    get pageLoaded() { return pageLoaded; },
    takeOver() {
      if (hidden) return false;
      takenOver = true;
      return true;
    },
    finish: hideLoader,
  };

  const startIntro = () => {
    loader.classList.add('show');
    setTimeout(() => {
      introDone = true;
      tryHide();
    }, MIN_TIME);
  };

  // Só começa a animação com a logo já carregada, para ela não "pipocar" no meio
  const loaderLogo = loader.querySelector('.loader-logo');
  if (loaderLogo.complete) {
    startIntro();
  } else {
    loaderLogo.addEventListener('load', startIntro, { once: true });
    loaderLogo.addEventListener('error', startIntro, { once: true });
  }

  window.addEventListener('load', () => {
    pageLoaded = true;
    tryHide();
  });
  setTimeout(hideLoader, MAX_TIME);
} else {
  if (loader) loader.remove();

  window.addEventListener('load', () => {
    document.body.style.opacity = '0';
    document.body.style.transition = 'opacity 0.5s ease';
    setTimeout(() => {
      document.body.style.opacity = '1';
    }, 100);
  });
}

// ===== BUTTON RIPPLE =====
document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('click', function(e) {
    const ripple = document.createElement('span');
    const rect = this.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ripple.style.cssText = `
      position: absolute;
      width: 0; height: 0;
      border-radius: 50%;
      background: rgba(255,255,255,0.3);
      transform: translate(-50%, -50%);
      left: ${x}px; top: ${y}px;
      animation: rippleAnim 0.6s ease forwards;
      pointer-events: none;
    `;

    this.style.position = 'relative';
    this.style.overflow = 'hidden';
    this.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  });
});

// Add ripple keyframe
const style = document.createElement('style');
style.textContent = `
  @keyframes rippleAnim {
    to { width: 300px; height: 300px; opacity: 0; }
  }
`;
document.head.appendChild(style);

// Brilho dos cards: guarda a posição do mouse dentro do card para o CSS
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const card = e.target.closest('.about-card, .triagem-block, .role-card, .rule-item, .mc-mode, .mc-rules li');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - box.left}px`);
  card.style.setProperty('--my', `${e.clientY - box.top}px`);
}, { passive: true });
