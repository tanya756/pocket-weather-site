(() => {
  const rise = document.querySelector("#rise");
  if (!window.THREE) return;
  const T = THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (e) {
    return;
  }
  if (!renderer.getContext()) return;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const cv = renderer.domElement;
  cv.className = "gl3d";
  cv.setAttribute("aria-hidden", "true");
  rise.insertBefore(cv, rise.firstChild);
  rise.classList.add("gl");
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(24, 1, 0.1, 100);
  // 攝影棚環境光：頂部大柔光箱、兩側燈條、底部青藍反光，讓金屬邊框有真實的反射
  (() => {
    const e = new T.Scene();
    e.add(
      new T.Mesh(
        new T.BoxGeometry(24, 24, 24),
        new T.MeshBasicMaterial({ color: 0x55585d, side: T.BackSide }),
      ),
    );
    const panel = (w, h, col, k, pos) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide }),
      );
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
    panel(16, 6, 0xffffff, 9, [0, 10, 4]);
    panel(3, 14, 0xffffff, 5, [-10, 1, 5]);
    panel(3, 14, 0xffffff, 4.5, [10, 0, 4]);
    panel(16, 3, 0xd9d9d9, 2.4, [0, -9, 5]);
    panel(7, 7, 0xffffff, 2.4, [6, 6, -7]);
    panel(5, 9, 0xffffff, 2.2, [0, 0, 11]);
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(e, 0.03).texture;
    pm.dispose();
  })();
  const key = new T.DirectionalLight(0xffffff, 1.4);
  key.position.set(-3, 5, 6);
  scene.add(key);
  function rr(w, h, r) {
    const s = new T.Shape(),
      x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  }
  function planeGeo(w, h, r, uv) {
    const g = new T.ShapeGeometry(rr(w, h, r), 48);
    if (uv) {
      const p = g.attributes.position,
        u = g.attributes.uv;
      for (let i = 0; i < p.count; i++)
        u.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
    }
    return g;
  }
  const W = 1,
    H = 2.063,
    D = 0.085,
    BT = 0.013,
    TH = D + 2 * BT,
    FZ = TH / 2;
  const metal = new T.MeshStandardMaterial({
    color: 0x6a6d72,
    metalness: 1,
    roughness: 0.26,
    envMapIntensity: 1.7,
  });
  const metalDark = new T.MeshStandardMaterial({
    color: 0x3c3e42,
    metalness: 1,
    roughness: 0.4,
    envMapIntensity: 1,
  });
  function shadowTex() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(128, 128, 10, 128, 128, 120);
    gr.addColorStop(0, "rgba(6,20,52,.75)");
    gr.addColorStop(0.55, "rgba(6,20,52,.28)");
    gr.addColorStop(1, "rgba(6,20,52,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const sh = shadowTex();
  function phone(src) {
    const g = new T.Group();
    const bs = rr(W - 2 * BT, H - 2 * BT, 0.145);
    const bg = new T.ExtrudeGeometry(bs, {
      depth: D,
      bevelEnabled: true,
      bevelThickness: BT,
      bevelSize: BT,
      bevelSegments: 6,
      curveSegments: 56,
    });
    bg.center();
    g.add(new T.Mesh(bg, metal));
    const bez = new T.Mesh(
      planeGeo(0.95, 2.012, 0.118),
      new T.MeshStandardMaterial({
        color: 0x04060a,
        roughness: 0.25,
        metalness: 0.2,
        envMapIntensity: 0.6,
      }),
    );
    bez.position.z = FZ + 0.003;
    g.add(bez);
    const tex = new T.TextureLoader().load(src, () => render());
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    const scr = new T.Mesh(
      planeGeo(0.9, 1.9477, 0.098, true),
      new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    );
    scr.position.z = FZ + 0.006;
    g.add(scr);
    const glass = new T.Mesh(
      planeGeo(0.9, 1.9477, 0.098),
      new T.MeshStandardMaterial({
        color: 0x000000,
        metalness: 0,
        roughness: 0.04,
        transparent: true,
        opacity: 0.16,
        envMapIntensity: 1.9,
      }),
    );
    glass.position.z = FZ + 0.009;
    g.add(glass);
    const isl = new T.Mesh(
      planeGeo(0.27, 0.074, 0.037),
      new T.MeshBasicMaterial({ color: 0x000000 }),
    );
    isl.position.set(0, 0.88, FZ + 0.012);
    g.add(isl);
    const lens = new T.Mesh(
      new T.CircleGeometry(0.0165, 32),
      new T.MeshStandardMaterial({
        color: 0x101a33,
        roughness: 0.08,
        metalness: 0.6,
        envMapIntensity: 1.4,
      }),
    );
    lens.position.set(0.088, 0.88, FZ + 0.014);
    g.add(lens);
    const btn = (x, y, h, r) => {
      const m = new T.Mesh(new T.BoxGeometry(0.02, h, 0.036), metalDark);
      m.position.set(x, y, 0);
      g.add(m);
    };
    btn(-0.5, 0.63, 0.05);
    btn(-0.5, 0.47, 0.1);
    btn(-0.5, 0.31, 0.1);
    btn(0.5, 0.4, 0.16);
    const cast = new T.Mesh(
      new T.PlaneGeometry(1.7, 2.7),
      new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    cast.position.set(0.12, -0.16, -0.45);
    g.add(cast);
    return g;
  }
  const imgs = window.HERO_SCREENS
    ? [HERO_SCREENS.normal, HERO_SCREENS.weather]
    : [...rise.querySelectorAll(".ph .screen img")].map((i) => i.src);
  const L = phone(imgs[0]),
    R = phone(imgs[1]);
  L.rotation.order = R.rotation.order = "YXZ";
  L.rotation.set(-0.05, 0.52, 0.2);
  R.rotation.set(-0.05, -0.52, -0.2);
  scene.add(L, R);
  const bL = new T.Vector3(),
    bR = new T.Vector3();
  let off = 0,
    pL = 0,
    pR = 0,
    t0 = 0;
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const ease = (x) => 1 - Math.pow(1 - x, 4);
  function apply() {
    L.position.copy(bL);
    R.position.copy(bR);
    L.position.y -= (1 - ease(pL)) * off;
    R.position.y -= (1 - ease(pR)) * off;
  }
  function go() {
    if (t0) return;
    t0 = performance.now();
    if (still) {
      pL = pR = 1;
      apply();
      render();
      return;
    }
    (function f() {
      const t = (performance.now() - t0) / 1000;
      pL = Math.min(t / 2.2, 1);
      pR = Math.min(Math.max((t - 0.7) / 2.2, 0), 1);
      apply();
      render();
      if (pR < 1) requestAnimationFrame(f);
    })();
  }
  new MutationObserver(() => {
    if (rise.classList.contains("in")) go();
  }).observe(rise, { attributes: true, attributeFilter: ["class"] });
  if (rise.classList.contains("in")) go();
  function layout() {
    const w = rise.clientWidth,
      h = rise.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const lp = rise.querySelector(".ph.L"),
      rp = rise.querySelector(".ph.R"),
      ph = lp.querySelector(".phone3d").offsetHeight,
      pwid = lp.querySelector(".phone3d").offsetWidth;
    const upp = (H / ph) * 1.12; // 每個像素對應的世界單位
    cam.aspect = w / h;
    cam.fov = 24;
    const visH = h * upp,
      d = visH / 2 / Math.tan((cam.fov * Math.PI) / 360);
    cam.position.set(0, 0, d);
    cam.updateProjectionMatrix();
    const cx = (el) => (el.offsetLeft + el.offsetWidth / 2 - w / 2) * upp,
      cy = (el) => (h / 2 - (el.offsetTop + el.offsetHeight / 2)) * upp;
    bL.set(cx(lp), cy(lp), 0);
    bR.set(cx(rp), cy(rp), 0);
    off = visH * 1.05;
    apply();
    const f = Math.max(0.9, Math.min(1.12, pwid / 300));
    L.scale.setScalar(1);
    R.scale.setScalar(1);
    render();
  }
  function render() {
    renderer.render(scene, cam);
  }
  addEventListener("resize", layout);
  layout();
  // 3D 畫面中斷時改顯示 CSS 手機，恢復後再換回來
  cv.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    cv.hidden = true;
    rise.classList.remove("gl");
  });
  cv.addEventListener("webglcontextrestored", () => {
    cv.hidden = false;
    rise.classList.add("gl");
    layout();
  });
})();
