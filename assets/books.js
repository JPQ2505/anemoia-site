/* Anemoia Legal — "What we do": a row of standing volumes, one per area of practice.
   Books near the cursor rise on springs; clicking one opens its page.
   If WebGL or the 3D library is unavailable, the plain list underneath stays visible. */
(async () => {
  const section = document.querySelector('#areas');
  const wrap = document.querySelector('#books');
  const rows = [...document.querySelectorAll('#areas .prow')];
  const cap = document.querySelector('#bcap');
  if (!section || !wrap || !rows.length) return;

  let THREE, RoomEnvironment;
  try {
    THREE = await import('three');
    ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'));
  } catch (e) { return; }

  const MOON = 'M654.8 692.4A393.2 393.2 0 1 1 237.3 36.4A390.2 390.2 0 0 0 654.8 692.4ZM404.8 15A395.2 395.2 0 0 1 780.9 528.9A455.1 455.1 0 0 0 404.8 15Z';
  const CREAM = '#E2DCD0', GREEN = '#003528', MOSS = '#4A6349', SAGE = '#A9B79C';
  const THEMES = [[CREAM, GREEN], [MOSS, CREAM], [SAGE, GREEN], [CREAM, GREEN], [MOSS, CREAM], [SAGE, GREEN]];

  const areas = rows.map((r, i) => ({
    href: r.getAttribute('href'), icon: r.dataset.icon,
    n: r.querySelector('.n').textContent, title: r.querySelector('h3').textContent, short: r.querySelector('p').textContent,
    theme: THEMES[i % THEMES.length],
  }));

  try { await Promise.all([document.fonts.load('72px "The Seasons"'), document.fonts.load('22px "Century Gothic Pro"')]); } catch (e) {}

  /* ── cover artwork, drawn on a canvas ── */
  function coverCanvas(a) {
    const W = 800, H = 1200, SS = 2, c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS;
    const g = c.getContext('2d'), [bg, ink] = a.theme; g.scale(SS, SS);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = ink; g.globalAlpha = .4; g.lineWidth = 2.5; g.strokeRect(40, 40, W - 80, H - 80); g.globalAlpha = 1;
    g.fillStyle = ink; g.textBaseline = 'alphabetic';
    const spaced = (t, x, y, sp, align) => {
      const w = [...t].reduce((s, ch) => s + g.measureText(ch).width + sp, -sp);
      let cx = align === 'center' ? x - w / 2 : x;
      for (const ch of t) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + sp; }
    };
    g.font = '34px "Century Gothic Pro", sans-serif'; g.textAlign = 'left';
    g.globalAlpha = .8; spaced(a.n, 88, 132, 9); g.globalAlpha = 1;
    // moon + symbol
    g.save(); g.translate(W / 2 - 232, 230); g.scale(.58, .58);
    g.fill(new Path2D(MOON));
    g.translate(268, 254); g.scale(12, 12);
    g.strokeStyle = ink; g.lineWidth = 1.25; g.lineCap = 'round'; g.lineJoin = 'round';
    g.stroke(new Path2D(a.icon));
    g.restore();
    // title
    let lines = [a.title]; let fs = 118;
    g.font = `${fs}px "The Seasons", Georgia, serif`;
    if (g.measureText(a.title).width > W - 150 && a.title.includes(' ')) {
      const i = a.title.indexOf(' '); lines = [a.title.slice(0, i), a.title.slice(i + 1)];
    }
    while (Math.max(...lines.map(l => g.measureText(l).width)) > W - 150) { fs -= 4; g.font = `${fs}px "The Seasons", Georgia, serif`; }
    g.textAlign = 'center';
    lines.forEach((l, i) => g.fillText(l, W / 2, 900 + i * fs * 1.06 - (lines.length - 1) * fs * .53));
    g.font = '27px "Century Gothic Pro", sans-serif'; g.textAlign = 'left';
    g.globalAlpha = .8; spaced('ANEMOIA LEGAL', W / 2, H - 92, 12, 'center'); g.globalAlpha = 1;
    return c;
  }
  function pagesCanvas(vertical) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
      g.fillStyle = `rgba(90,70,40,${.05 + Math.random() * .12})`;
      vertical ? g.fillRect(i, 0, 1, 256) : g.fillRect(0, i, 256, 1);
    }
    return c;
  }

  /* ── scene ── */
  const canvas = wrap.querySelector('canvas');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .3;
  const key = new THREE.DirectionalLight('#fff3e4', 1.05); key.position.set(-4, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight('#bfd2ff', .4); rim.position.set(6, 3, -4); scene.add(rim);
  scene.add(new THREE.AmbientLight('#ffffff', .22));

  const camera = new THREE.PerspectiveCamera(20, 2, .1, 60);
  const geo = new THREE.BoxGeometry(1, 1.5, .2);
  const texH = new THREE.CanvasTexture(pagesCanvas(false)), texV = new THREE.CanvasTexture(pagesCanvas(true));
  texH.colorSpace = texV.colorSpace = THREE.SRGBColorSpace;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const N = areas.length, books = [];
  areas.forEach((a, k) => {
    const i = N - 1 - k;                    // i = 0 is the front book (right); first area sits at the back (left)
    const tex = new THREE.CanvasTexture(coverCanvas(a)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
    const spine = new THREE.Color(a.theme[0]).multiplyScalar(.62);
    const mats = [
      new THREE.MeshStandardMaterial({ map: texH, roughness: .9 }),
      new THREE.MeshPhysicalMaterial({ color: spine, roughness: .55, clearcoat: .3 }),
      new THREE.MeshStandardMaterial({ map: texV, roughness: .9 }),
      new THREE.MeshStandardMaterial({ map: texV, roughness: .9 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: .78, metalness: 0 }),
      new THREE.MeshStandardMaterial({ color: spine, roughness: .6 }),
    ];
    const mesh = new THREE.Mesh(geo, mats), group = new THREE.Group();
    group.rotation.y = .32; group.add(mesh); scene.add(group);
    mesh.position.y = -3;
    books.push({ a, k, i, mesh, group, y: -3, vy: 0, z: 0, vz: 0 });
  });

  let W = 1, H = 1;
  function layout() {
    W = wrap.clientWidth; H = wrap.clientHeight;
    renderer.setSize(W, H, false);
    const narrow = W / H < 1.15;
    const dx = narrow ? .56 : .98, dz = narrow ? .2 : .24;
    books.forEach(b => b.group.position.set((b.i - (N - 1) / 2) * -dx + (narrow ? .1 : .15), 0, ((N - 1) / 2 - b.i) * dz));
    camera.aspect = W / H; camera.fov = narrow ? 31 : 19.5;
    const zs = Math.max(1, N / 5);
    camera.position.set(narrow ? 1.5 : 2.1, 1.1, narrow ? 8.2 * zs : 7.6 * zs * Math.max(1, 2.15 / (W / H))); camera.lookAt(0, narrow ? .05 : -.15, 0);
    camera.updateProjectionMatrix();
  }
  layout();
  addEventListener('resize', layout);
  section.classList.add('has3d');
  layout();

  /* ── caption ── */
  let shown = -1, swT = 0;
  function showCap(k) {
    if (k === shown) return; shown = k;
    const a = areas[k];
    const apply = () => {
      cap.href = a.href; cap.querySelector('.n').textContent = a.n; cap.querySelector('h3').textContent = a.title; cap.querySelector('p').textContent = a.short;
      cap.classList.remove('sw');
    };
    clearTimeout(swT);
    if (cap.querySelector('h3').textContent) { cap.classList.add('sw'); swT = setTimeout(apply, 180); } else apply();
  }
  showCap(0);

  /* ── pointer ── */
  const coarse = matchMedia('(pointer:coarse)').matches;
  const ptr = { x: 0, y: 0, on: false, last: -1e9 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const meshes = books.map(b => b.mesh);
  function pick(x, y) {
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? books.find(b => b.mesh === hit.object) : null;
  }
  function local(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  canvas.addEventListener('pointermove', e => {
    [ptr.x, ptr.y] = local(e); ptr.on = true; ptr.last = performance.now();
    const b = pick(ptr.x, ptr.y); canvas.style.cursor = b ? 'pointer' : '';
    if (b) showCap(b.k);
  });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ptr.on = false; });
  addEventListener('blur', () => { ptr.on = false; });
  let downAt = null;
  canvas.addEventListener('pointerdown', e => { downAt = local(e); });
  canvas.addEventListener('click', e => {
    const [x, y] = local(e);
    if (downAt && Math.hypot(x - downAt[0], y - downAt[1]) > 8) return;
    const b = pick(x, y); if (!b) return;
    if (coarse && shown !== b.k) { ptr.x = x; ptr.y = y; ptr.on = true; ptr.last = performance.now(); showCap(b.k); return; }
    location.href = b.a.href;
  });

  /* ── loop ── */
  const K = 70, C = 12.5, v3 = new THREE.Vector3();
  let visible = false, started = 0, lastNow = 0, raf = 0;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function screenOf(b, out) {
    v3.set(0, .1, 0); b.mesh.localToWorld(v3); v3.project(camera);
    out[0] = (v3.x + 1) / 2 * W; out[1] = (1 - v3.y) / 2 * H;
  }
  const sp = [0, 0], spA = [0, 0], spB = [0, 0];
  function frame(now) {
    raf = 0; if (!visible) return;
    if (!started) started = now;
    const t = (now - started) / 1000, dt = Math.min((now - lastNow) / 1000 || .016, .05); lastNow = now;
    let px = ptr.x, py = ptr.y, on = ptr.on;
    if (!reduced && (coarse ? now - ptr.last > 6000 : (!on || now - ptr.last > 4000))) {
      // idle: a virtual cursor sweeps along the row
      const u = (Math.sin(t * .45) + 1) / 2;
      screenOf(books[0], spA); screenOf(books[N - 1], spB);
      px = spB[0] + (spA[0] - spB[0]) * u; py = spB[1] + (spA[1] - spB[1]) * u; on = true;
      const bi = Math.round((1 - u) * (N - 1)); showCap(books.find(b => b.i === bi).k);
    }
    const s = Math.max(W, H) * .075, h = dt / 4;
    for (const b of books) {
      let lift = 0;
      if (on) { screenOf(b, sp); lift = .5 * Math.exp(-((sp[0] - px) ** 2 + ((sp[1] - py) * .55) ** 2) / (s * s)); }
      const risen = reduced || t > .25 + (N - b.i) * .09;
      const ty = risen ? lift : -3, tz = risen ? lift * .35 : 0;
      for (let n = 0; n < 4; n++) {
        b.vy += ((ty - b.y) * K - b.vy * C) * h; b.y += b.vy * h;
        b.vz += ((tz - b.z) * K - b.vz * C) * h; b.z += b.vz * h;
      }
      b.mesh.position.y = b.y; b.mesh.position.z = b.z; b.mesh.rotation.x = -b.vy * .012;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !raf) { lastNow = performance.now(); raf = requestAnimationFrame(frame); }
  }, { threshold: .05 }).observe(wrap);
})();
