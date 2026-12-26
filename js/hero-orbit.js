(() => {
  const orbit = document.querySelector("#orbit"),
    rise = document.querySelector("#rise"),
    moods = document.querySelectorAll(".mood");
  const names = ["晴天", "晴時多雲", "陰天", "毛毛雨", "雷雨"],
    base = [...orbit.children];
  const sorted = names.map((n) => base.find((t) => t.textContent.trim() === n));
  orbit.replaceChildren(...sorted, ...sorted.map((t) => t.cloneNode(true)));
  const cards = [...orbit.children],
    total = cards.length,
    still = matchMedia("(prefers-reduced-motion: reduce)");
  let active = 3,
    visible = true,
    hold = 0,
    stepPx = 1,
    dragging = false,
    lastMood = -1;
  const mod = (n) => ((n % total) + total) % total;
  function layout(pos = active) {
    const w = cards[0].offsetWidth,
      step = Math.min(Math.max(innerWidth * 0.24, w * 1.08), w * 1.75);
    stepPx = step;
    cards.forEach((c, i) => {
      let o = (((i - pos) % total) + total) % total;
      if (o > total / 2) o -= total;
      const a = Math.abs(o),
        scale = o === 0 ? 1.14 : 1 - Math.min(a, 3) * 0.07,
        far = a > 2;
      const jumped = c.dataset.o !== undefined && Math.abs(o - c.dataset.o) > total / 2;
      c.style.transition = jumped || dragging ? "none" : "";
      c.style.transform = `translate(${o * step}px,${o * o * w * 0.07}px) rotate(${o * 8}deg) scale(${scale})`;
      c.style.opacity = far ? 0 : 1;
      c.style.pointerEvents = far ? "none" : "auto";
      c.style.zIndex = 10 - a;
      c.dataset.o = o;
    });
    const mood = mod(Math.round(pos)) % names.length;
    if (mood === lastMood) return;
    lastMood = mood;
    moods.forEach((m, i) => m.classList.toggle("on", i === mood));
    window.__wx && window.__wx(mood);
  }
  function scroll() {
    if (still.matches) {
      orbit.style.opacity = 1;
      rise.classList.add("in");
      orbit.style.transform = rise.style.transform = "";
      return;
    }
    const p = Math.min(Math.max(scrollY / (innerHeight * 0.55), 0), 1);
    orbit.style.opacity = 1 - p;
    orbit.style.transform = `translateY(${p * -50}px) scale(${1 - p * 0.08})`;
    if (scrollY > 12) rise.classList.add("in");
    rise.style.transform = `scale(${0.93 + p * 0.07})`;
    visible = p < 1;
  }
  cards.forEach((c, i) => {
    c.setAttribute("role", "button");
    c.tabIndex = 0;
    c.setAttribute("aria-label", "切換到" + c.textContent.trim());
    const pick = () => {
      if (i === active) return;
      active = i;
      layout();
      schedule();
    };
    c.addEventListener("click", pick);
    c.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
  });
  // 拖拉 + 慣性：按住卡片左右拖，放開時依甩動速度多滑幾張，最後吸附到整張
  orbit.style.touchAction = "pan-y";
  let startX = 0,
    startY = 0,
    slop = 6,
    startPos = 0,
    curPos = 0,
    pid = null,
    moved = false,
    raf = 0,
    samples = [];
  function stopGlide() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    dragging = false;
    active = mod(Math.round(curPos));
    layout();
  }
  function glide(from, to, ms) {
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min((t - t0) / ms, 1),
        e = 1 - Math.pow(1 - k, 3);
      curPos = from + (to - from) * e;
      layout(curPos);
      if (k < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      raf = 0;
      dragging = false;
      active = mod(Math.round(to));
      layout();
      schedule();
    };
    raf = requestAnimationFrame(tick);
  }
  orbit.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopGlide();
    pid = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    slop = e.pointerType === "mouse" ? 6 : 10;
    startPos = active;
    moved = false;
    samples = [[performance.now(), e.clientX]];
  });
  orbit.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - startX;
    if (!moved) {
      // 手指要明顯橫向移動才算拖拉；偏垂直的手勢留給頁面捲動
      if (Math.abs(dx) < slop || Math.abs(dx) < Math.abs(e.clientY - startY) * 1.2) return;
      moved = dragging = true;
      orbit.setPointerCapture(pid);
      orbit.classList.add("dragging");
    }
    const now = performance.now();
    samples.push([now, e.clientX]);
    while (samples.length > 2 && now - samples[0][0] > 100) samples.shift();
    curPos = startPos - dx / stepPx;
    layout(curPos);
  });
  function endDrag(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!moved) return;
    orbit.classList.remove("dragging");
    // 放開前 100ms 內的速度（px/ms）；停住不動再放開就不算甩動
    // pointercancel（例如瀏覽器接手捲動）沒有可靠座標，用最後一筆紀錄代替
    const now = performance.now(),
      last = samples[samples.length - 1],
      endX = e.type === "pointercancel" ? last[1] : e.clientX,
      [t0, x0] = samples[0],
      v = now - last[0] > 80 ? 0 : (endX - x0) / Math.max(now - t0, 16);
    const flick = Math.max(-4, Math.min(4, (-v * 320) / stepPx)),
      target = Math.round(curPos + flick);
    glide(curPos, target, 450 + Math.abs(target - curPos) * 220);
  }
  orbit.addEventListener("pointerup", endDrag);
  orbit.addEventListener("pointercancel", endDrag);
  // 拖拉結束時不要誤觸點擊
  orbit.addEventListener(
    "click",
    (e) => {
      if (moved) {
        e.stopPropagation();
        e.preventDefault();
        moved = false;
      }
    },
    true,
  );
  layout();
  scroll();
  addEventListener("resize", () => {
    layout();
    scroll();
  });
  addEventListener("scroll", scroll, { passive: true });
  let tm = 0;
  function schedule() {
    clearTimeout(tm);
    tm = setTimeout(() => {
      if (!still.matches && visible && !document.hidden && !dragging) {
        active = (active + 1) % total;
        layout();
      }
      schedule();
    }, 3200);
  }
  schedule();
})();

(() => {
  const sec = document.querySelector(".story");
  if (!sec) return;
  const items = sec.querySelectorAll("[data-step]:not(section)"),
    steps = sec.querySelectorAll(".story-steps li").length;
  let now = -1;
  function update() {
    const range = sec.offsetHeight - innerHeight,
      p = Math.min(Math.max(-sec.getBoundingClientRect().top / range, 0), 0.999),
      n = Math.floor(p * steps);
    if (n === now) return;
    now = n;
    sec.dataset.step = n;
    items.forEach((el) => el.classList.toggle("on", +el.dataset.step === n));
    const li = sec.querySelector('.story-steps li[data-step="' + n + '"]'),
      box = sec.querySelector(".story-text"),
      ttl = document.getElementById("story-title"),
      sub = document.getElementById("story-sub");
    if (li && ttl && sub) {
      box.classList.add("swap");
      setTimeout(() => {
        ttl.textContent = li.dataset.title;
        sub.textContent = li.dataset.sub;
        box.classList.remove("swap");
      }, 220);
    }
    sec
      .querySelectorAll(".story-steps button")
      .forEach((b, i) => b.setAttribute("aria-current", i === n ? "step" : "false"));
  }
  sec.querySelectorAll(".story-steps button").forEach(
    (b, i) =>
      (b.onclick = () =>
        scrollTo({
          top: sec.offsetTop + ((sec.offsetHeight - innerHeight) * (i + 0.5)) / steps,
          behavior: "smooth",
        })),
  );
  update();
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  // 滾輪一下就換一張：釘住期間，每次滾動直接跳到下一步（或上一步）；第一步往上、最後一步往下則照常捲動離開
  let lock = 0;
  addEventListener(
    "wheel",
    (e) => {
      if (
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        e.ctrlKey ||
        Math.abs(e.deltaY) < 4
      )
        return;
      const r = sec.getBoundingClientRect();
      if (r.top > 1 || r.bottom < innerHeight - 1) return;
      const dir = e.deltaY > 0 ? 1 : -1,
        next = now + dir;
      if (next < 0 || next >= steps) return;
      e.preventDefault();
      if (performance.now() < lock) return;
      lock = performance.now() + 900;
      scrollTo({
        top: sec.offsetTop + ((sec.offsetHeight - innerHeight) * (next + 0.5)) / steps,
        behavior: "smooth",
      });
    },
    { passive: false },
  );
})();

(() => {
  const hero = document.querySelector("#top"),
    sky = hero.querySelector(".sky-bg"),
    cv = sky.querySelector(".rain"),
    g = cv.getContext("2d"),
    bc = sky.querySelector(".bolt-cv"),
    bg = bc.getContext("2d"),
    flash = sky.querySelector(".flash"),
    clouds = sky.querySelector(".clouds"),
    still = matchMedia("(prefers-reduced-motion: reduce)");
  let w = 0,
    k = 0,
    target = 0,
    W = 0,
    H = 0,
    timer = 0,
    first = true;
  const levels = [0, 0, 0, 0.5, 1];
  const far = Array.from({ length: 240 }, () => ({
    x: Math.random(),
    y: Math.random(),
    v: 0.6 + Math.random() * 0.8,
    l: 0.5 + Math.random() * 0.9,
  }));
  const near = Array.from({ length: 80 }, () => ({
    x: Math.random(),
    y: Math.random(),
    v: 0.8 + Math.random() * 0.6,
    l: 0.7 + Math.random() * 0.7,
  }));

  const gc = sky.querySelector(".glass"),
    gg = gc.getContext("2d");
  let gk = 0,
    Y1 = 800,
    scene = null,
    beads = [],
    trail = [],
    sliding = 0,
    sc = 1;
  const rnd = (p, q) => p + Math.random() * (q - p);
  function buildScene() {
    const c = document.createElement("canvas");
    c.width = Math.max(W, 2);
    c.height = Math.max(Math.round(Y1), 2);
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, "#74818d");
    g.addColorStop(0.32, "#515d68");
    g.addColorStop(0.7, "#34404a");
    g.addColorStop(1, "#242d35");
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 60; i++) {
      const px = rnd(-0.05, 1.05) * c.width,
        py = c.height * rnd(0.28, 0.95),
        r = rnd(60, 180) * sc,
        rg = x.createRadialGradient(px, py, 0, px, py, r);
      rg.addColorStop(0, "rgba(12,20,26,.7)");
      rg.addColorStop(1, "rgba(12,20,26,0)");
      x.fillStyle = rg;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = 0; i < 44; i++) {
      const px = rnd(0, 1) * c.width,
        py = c.height * rnd(0.04, 0.96),
        r = rnd(10, 40) * sc,
        t = Math.random(),
        col = t < 0.3 ? "255,226,180" : t < 0.65 ? "190,225,240" : "235,242,250",
        rg = x.createRadialGradient(px, py, 0, px, py, r);
      rg.addColorStop(0, `rgba(${col},.7)`);
      rg.addColorStop(0.7, `rgba(${col},.25)`);
      rg.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = rg;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    scene = c;
  }
  function makeBead(r, px, py, asp) {
    asp = asp || rnd(0.92, 1.16);
    const rx = r,
      ry = r * asp,
      pad = Math.ceil(r * 0.7 + 5),
      w = Math.ceil(rx * 2 + pad * 2),
      h = Math.ceil(ry * 2 + pad * 2),
      c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d"),
      mx = w / 2,
      my = h / 2;
    x.save();
    x.translate(mx, my);
    x.scale(1, asp);
    // 外圈：水珠邊緣把光折亮一圈、下方落影
    const halo = x.createRadialGradient(0, 0, r * 0.95, 0, 0, r * 1.45);
    halo.addColorStop(0, "rgba(255,255,255,.16)");
    halo.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = halo;
    x.beginPath();
    x.arc(0, 0, r * 1.45, 0, 7);
    x.fill();
    const sh = x.createRadialGradient(r * 0.1, r * 0.35, r * 0.6, r * 0.1, r * 0.35, r * 1.35);
    sh.addColorStop(0, "rgba(0,0,0,.38)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = sh;
    x.beginPath();
    x.arc(r * 0.1, r * 0.35, r * 1.35, 0, 7);
    x.fill();
    x.save();
    x.beginPath();
    x.arc(0, 0, r, 0, 7);
    x.clip();
    const R = r * 4.6;
    if (scene && r > 2.2 && 2 * R < scene.width && 2 * R < scene.height) {
      const sx = Math.min(Math.max(px - R, 0), scene.width - 2 * R),
        sy = Math.min(Math.max(py - R, 0), scene.height - 2 * R);
      x.save();
      x.scale(1, -1);
      x.drawImage(scene, sx, sy, 2 * R, 2 * R, -r, -r, 2 * r, 2 * r);
      x.restore();
      x.fillStyle = "rgba(255,255,255,.07)";
      x.fillRect(-r, -r, 2 * r, 2 * r);
    } else {
      x.fillStyle = "rgba(150,170,190,.35)";
      x.fillRect(-r, -r, 2 * r, 2 * r);
    }
    const dk = x.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r * 1.05);
    dk.addColorStop(0, "rgba(0,0,0,.05)");
    dk.addColorStop(1, "rgba(0,0,0,.5)");
    x.fillStyle = dk;
    x.fillRect(-r, -r, 2 * r, 2 * r);
    const lo = x.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.5, -r * 0.3, -r * 0.34, r * 1.38);
    lo.addColorStop(0, "rgba(255,255,255,0)");
    lo.addColorStop(0.7, "rgba(255,255,255,0)");
    lo.addColorStop(1, "rgba(255,255,255,.9)");
    x.fillStyle = lo;
    x.fillRect(-r, -r, 2 * r, 2 * r);
    x.restore();
    x.lineWidth = Math.max(0.7, r * 0.09);
    x.strokeStyle = "rgba(0,0,0,.55)";
    x.beginPath();
    x.arc(0, 0, r - x.lineWidth / 2, Math.PI * 0.95, Math.PI * 1.75);
    x.stroke();
    if (r > 2.2) {
      x.beginPath();
      x.ellipse(-r * 0.36, -r * 0.45, r * 0.26, r * 0.14, -0.65, 0, 7);
      x.fillStyle = "rgba(255,255,255,1)";
      x.fill();
      x.beginPath();
      x.arc(r * 0.46, r * 0.5, Math.max(0.7, r * 0.09), 0, 7);
      x.fillStyle = "rgba(255,255,255,.85)";
      x.fill();
    } else {
      x.beginPath();
      x.arc(-r * 0.25, -r * 0.3, Math.max(0.5, r * 0.32), 0, 7);
      x.fillStyle = "rgba(255,255,255,.95)";
      x.fill();
    }
    x.restore();
    return c;
  }
  function newBead(r, nx, ny) {
    return {
      x: nx,
      y: ny,
      r,
      big: r >= 6 * sc,
      sprite: makeBead(r, nx * W, ny * Y1),
      a: 0,
      vy: 0,
      y0: 0,
      stall: 0,
      drip: 0,
    };
  }
  function buildGlass() {
    sc = Math.min(Math.max(W / 1440, 0.7), 1.15);
    buildScene();
    beads = [];
    trail = [];
    sliding = 0;
    const dens = Math.min(Math.max((W * Y1) / (1440 * 900), 0.22), 1.2);
    for (const [cnt, lo, hi] of [
      [420, 1.3, 2.8],
      [210, 3.2, 5.5],
      [80, 6.5, 10.5],
      [22, 12, 19],
    ])
      for (let i = 0, n = Math.round(cnt * dens); i < n; i++)
        beads.push(newBead(rnd(lo, hi) * sc, Math.random(), Math.random()));
    for (let i = beads.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [beads[i], beads[j]] = [beads[j], beads[i]];
    }
  }
  function glassFrame() {
    gg.clearRect(0, 0, W, H);
    if (gk < 0.01 || !scene) return;
    gg.globalAlpha = 0.85 * gk;
    gg.drawImage(scene, 0, 0);
    gg.globalAlpha = 1;
    {
      const fd = gg.createLinearGradient(0, Y1 * 0.66, 0, Y1);
      fd.addColorStop(0, "rgba(0,0,0,0)");
      fd.addColorStop(1, "rgba(0,0,0,1)");
      gg.globalCompositeOperation = "destination-out";
      gg.fillStyle = fd;
      gg.fillRect(0, Y1 * 0.66, W, H);
      gg.globalCompositeOperation = "source-over";
    }
    const n = Math.floor(beads.length * gk),
      maxSlide = Math.max(3, Math.round(7 * Math.min(W / 1440 + 0.3, 1)));
    for (let i = 0; i < beads.length; i++) {
      const d = beads[i];
      d.a += ((i < n ? 1 : 0) - d.a) * 0.12;
      if (d.a < 0.02) continue;
      const x = d.x * W,
        r = d.r;
      if (!d.vy && d.big && sliding < maxSlide && i < n && Math.random() < 0.003) {
        d.vy = 0.4;
        d.y0 = d.y;
        d.drip = 0;
        sliding++;
      }
      let stretch = 1;
      if (d.vy) {
        if (d.stall > 0) {
          d.stall--;
        } else {
          if (Math.random() < 0.012) d.stall = Math.round(rnd(8, 40));
          d.vy = Math.min(d.vy * 1.03 + 0.015, rnd(1.3, 2.3));
          d.y += d.vy / Y1;
          d.drip += d.vy;
          if (d.drip > 16 * sc) {
            d.drip = 0;
            if (trail.length > 160) trail.shift();
            const tr = rnd(1.1, 2.3) * sc;
            trail.push({
              x: d.x + (rnd(-0.5, 0.5) * r) / W,
              y: d.y - (r * 1.1) / Y1,
              sprite: makeBead(tr, d.x * W, d.y * Y1, 1),
              a: 1,
            });
          }
        }
        stretch = d.stall > 0 ? 1.08 : 1.28;
        if (d.y > 1.04) {
          sliding--;
          Object.assign(d, newBead(rnd(1.5, 6) * sc, Math.random(), Math.random() * 0.8), { a: 0 });
          continue;
        }
        const y = d.y * Y1,
          y0 = d.y0 * Y1;
        if (y > y0) {
          gg.lineCap = "round";
          gg.strokeStyle = `rgba(255,255,255,${0.05 * d.a * gk})`;
          gg.lineWidth = r * 0.7;
          gg.beginPath();
          gg.moveTo(x, y0);
          gg.lineTo(x, y);
          gg.stroke();
          gg.strokeStyle = `rgba(255,255,255,${0.22 * d.a * gk})`;
          gg.lineWidth = Math.max(0.6, r * 0.1);
          gg.beginPath();
          gg.moveTo(x - r * 0.5, y0);
          gg.lineTo(x - r * 0.5, y);
          gg.moveTo(x + r * 0.5, y0);
          gg.lineTo(x + r * 0.5, y);
          gg.stroke();
        }
      }
      const sp = d.sprite;
      gg.globalAlpha = d.a;
      gg.drawImage(
        sp,
        x - sp.width / 2,
        d.y * Y1 - (sp.height * stretch) / 2,
        sp.width,
        sp.height * stretch,
      );
      gg.globalAlpha = 1;
    }
    for (const t of trail) {
      gg.globalAlpha = t.a * gk;
      gg.drawImage(t.sprite, t.x * W - t.sprite.width / 2, t.y * Y1 - t.sprite.height / 2);
      gg.globalAlpha = 1;
    }
  }
  function size() {
    const r = hero.getBoundingClientRect();
    // 手機網址列收合也會觸發 resize：尺寸沒變就不重建，避免雨滴整片重新跳出來
    if (W === Math.round(r.width) && H === Math.round(r.height)) return;
    W = cv.width = bc.width = gc.width = Math.round(r.width);
    H = cv.height = bc.height = gc.height = Math.round(r.height);
    Y1 = Math.min(H, innerHeight * 1.05);
    buildGlass();
  }
  function bolt(x0, y0, x1, y1, d, lv, out) {
    if (d < 5) {
      out.push([x0, y0, x1, y1, lv]);
      return;
    }
    const mx = (x0 + x1) / 2 + (Math.random() - 0.5) * d,
      my = (y0 + y1) / 2 + (Math.random() - 0.5) * d * 0.25;
    bolt(x0, y0, mx, my, d / 2, lv, out);
    bolt(mx, my, x1, y1, d / 2, lv, out);
    if (d > 18 && lv < 2 && Math.random() < 0.32) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      bolt(
        mx,
        my,
        mx + dir * (40 + Math.random() * 120),
        my + (y1 - y0) * (0.18 + Math.random() * 0.25),
        d / 2.3,
        lv + 1,
        out,
      );
    }
  }
  function strike() {
    const fx = 0.18 + Math.random() * 0.64,
      x = fx * W,
      len = Math.min(innerHeight * 0.66, 640),
      segs = [];
    bolt(x, 0, x + (Math.random() - 0.5) * 160, len, 150, 0, segs);
    bg.clearRect(0, 0, W, H);
    bg.lineCap = "round";
    bg.lineJoin = "round";
    for (const pass of [0, 1]) {
      for (const [a, b, c, d, lv] of segs) {
        bg.beginPath();
        bg.moveTo(a, b);
        bg.lineTo(c, d);
        if (pass === 0) {
          bg.strokeStyle = "rgba(170,200,255,.5)";
          bg.lineWidth = lv ? 6 : 11;
          bg.shadowColor = "#9cc0ff";
          bg.shadowBlur = 28;
        } else {
          bg.strokeStyle = "#fff";
          bg.lineWidth = lv ? 1.3 : 2.8;
          bg.shadowColor = "#cfe2ff";
          bg.shadowBlur = 8;
        }
        bg.stroke();
      }
    }
    bg.shadowBlur = 0;
    bc.animate(
      [
        { opacity: 0 },
        { opacity: 1 },
        { opacity: 0.15 },
        { opacity: 0.9 },
        { opacity: 0.3 },
        { opacity: 0.7 },
        { opacity: 0 },
      ],
      { duration: 620, easing: "linear" },
    ).onfinish = () => bg.clearRect(0, 0, W, H);
    sheet(fx);
  }
  function sheet(fx) {
    sky.style.setProperty("--fx", fx * 100 + "%");
    flash.animate(
      [
        { opacity: 0 },
        { opacity: 0.85 },
        { opacity: 0.12 },
        { opacity: 0.7 },
        { opacity: 0.2 },
        { opacity: 0.4 },
        { opacity: 0 },
      ],
      { duration: 760, easing: "linear" },
    );
    clouds.animate(
      [
        { filter: "brightness(.62) saturate(.7) contrast(1.1)" },
        { filter: "brightness(1.7) saturate(.6)" },
        { filter: "brightness(.7) saturate(.7)" },
        { filter: "brightness(1.4) saturate(.6)" },
        { filter: "brightness(.62) saturate(.7) contrast(1.1)" },
      ],
      { duration: 760, easing: "linear" },
    );
  }
  function lightning() {
    clearTimeout(timer);
    if (w !== 4 || still.matches) return;
    timer = setTimeout(
      () => {
        if (w === 4 && scrollY < innerHeight && !document.hidden) {
          Math.random() < 0.65 ? strike() : sheet(0.15 + Math.random() * 0.7);
        }
        lightning();
      },
      first ? 1300 : 2400 + Math.random() * 3600,
    );
    first = false;
  }
  window.__wx = (i) => {
    if (i !== 4) {
      bg.clearRect(0, 0, W, H);
      bc.getAnimations().forEach((a) => a.cancel());
      flash.getAnimations().forEach((a) => a.cancel());
    }
    w = i;
    sky.dataset.w = i;
    hero.dataset.w = i;
    target = levels[i];
    first = true;
    lightning();
  };
  window.__wx(3);
  function streaks(list, n, len, sp, wind, width, style) {
    g.lineWidth = width;
    g.strokeStyle = style;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const d = list[i];
      d.y += sp * d.v;
      if (d.y > 1.05) {
        d.y = -0.08;
        d.x = Math.random();
      }
      const x = d.x * W,
        y = d.y * H,
        l = len * d.l;
      g.moveTo(x, y);
      g.lineTo(x - wind * l, y + l);
    }
    g.stroke();
  }
  function frame(t) {
    requestAnimationFrame(frame);
    gk += ((w === 3 ? 1 : 0) - gk) * (w === 3 ? 0.12 : 0.15);
    k += (target - k) * (target < k ? 0.1 : target < 1 ? 0.1 : 0.03);
    if (still.matches || document.hidden || scrollY > innerHeight * 1.1) return;
    glassFrame();
    g.clearRect(0, 0, W, H);
    if (k < 0.02) return;
    const sc = Math.max(W / 1440, 0.65),
      wind = 0.2,
      sp = (0.0035 + k * 0.0075) * (900 / Math.max(H, 600)) * 1.5;
    g.lineCap = "round";
    streaks(
      far,
      Math.floor(far.length * Math.min(k * 1.1, 1)),
      (7 + k * 9) * sc,
      sp * 0.75,
      wind,
      0.9,
      `rgba(244,248,253,${0.38 + k * 0.2})`,
    );
    const nn = Math.floor(near.length * Math.max(0, (k - 0.4) / 0.6));
    if (nn) streaks(near, nn, (26 + k * 18) * sc, sp * 1.5, wind, 1.4, "rgba(250,252,255,.4)");
  }
  size();
  addEventListener("resize", size);
  frame();
})();

(() => {
  const b = document.querySelector(".to-top"),
    f = () => b.classList.toggle("at-top", scrollY <= 40);
  f();
  addEventListener("scroll", f, { passive: true });
})();
