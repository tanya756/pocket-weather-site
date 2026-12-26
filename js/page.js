(() => {
  const mq = matchMedia("(max-width:900px), (max-height:500px)"),
    reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  /* ---------- 02 flow ---------- */
  const sc = document.getElementById("flscroll");
  function dragScroll(el) {
    let down = false,
      sx = 0,
      sl = 0,
      moved = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      down = true;
      sx = e.clientX;
      sl = el.scrollLeft;
      moved = 0;
      el.classList.add("drag");
    });
    addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      moved = Math.max(moved, Math.abs(dx));
      el.scrollLeft = sl - dx;
    });
    addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      el.classList.remove("drag");
    });
    el.addEventListener("dragstart", (e) => e.preventDefault());
  }
  dragScroll(sc);
  /* dialog pan/zoom */
  const dlg = document.getElementById("flowdlg"),
    vp = document.getElementById("zvp"),
    zi = document.getElementById("zimg");
  let z = 1,
    tx = 0,
    ty = 0,
    fit = 1;
  // 圖片至少留 80px 在畫面內，避免拖到完全看不見
  const keep = (t, size, view) => {
    const m = Math.min(80, size);
    return Math.min(Math.max(t, m - size), view - m);
  };
  const apply = () => {
    if (vp.clientWidth) {
      tx = keep(tx, (zi.naturalWidth || 3200) * z, vp.clientWidth);
      ty = keep(ty, (zi.naturalHeight || 1371) * z, vp.clientHeight);
    }
    zi.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + z + ")";
  };
  function fitAll() {
    const w = vp.clientWidth,
      h = vp.clientHeight,
      nw = zi.naturalWidth || 3200,
      nh = zi.naturalHeight || 1371;
    fit = Math.min(w / nw, h / nh) * 0.96;
    z = fit;
    zi.style.width = nw + "px";
    tx = (w - nw * z) / 2;
    ty = Math.max(48, (h - nh * z) / 2);
    apply();
  }
  function zoomAt(f, cx, cy) {
    const nz = Math.min(Math.max(z * f, fit * 0.6), fit * 6);
    const k = nz / z;
    tx = cx - (cx - tx) * k;
    ty = cy - (cy - ty) * k;
    z = nz;
    apply();
  }
  // 旋轉或改變視窗大小後重新置中
  let vw = 0,
    vh = 0;
  const refit = () => {
    if (!dlg.open) return;
    const w = vp.clientWidth,
      h = vp.clientHeight;
    if (w === vw && Math.abs(h - vh) < 120) return; // 忽略網址列收合造成的小變化
    vw = w;
    vh = h;
    fitAll();
  };
  addEventListener("resize", refit);
  zi.addEventListener("load", () => dlg.open && fitAll());
  document.getElementById("flowopen").onclick = () => {
    dlg.showModal();
    vw = vp.clientWidth;
    vh = vp.clientHeight;
    fitAll();
  };
  document.getElementById("flowclose").onclick = () => dlg.close();
  document.getElementById("zin").onclick = () =>
    zoomAt(1.4, vp.clientWidth / 2, vp.clientHeight / 2);
  document.getElementById("zout").onclick = () =>
    zoomAt(1 / 1.4, vp.clientWidth / 2, vp.clientHeight / 2);
  document.getElementById("zfit").onclick = fitAll;
  vp.addEventListener(
    "wheel",
    (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );
  const pts = new Map();
  let pd = 0;
  vp.addEventListener("pointerdown", (e) => {
    vp.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const a = [...pts.values()];
      pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
    }
  });
  vp.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    const o = pts.get(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) {
      tx += e.clientX - o[0];
      ty += e.clientY - o[1];
      apply();
    } else if (pts.size === 2) {
      const a = [...pts.values()],
        d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      if (pd) {
        const r = vp.getBoundingClientRect();
        zoomAt(d / pd, (a[0][0] + a[1][0]) / 2 - r.left, (a[0][1] + a[1][1]) / 2 - r.top);
      }
      pd = d;
    }
  });
  ["pointerup", "pointercancel"].forEach((t) =>
    vp.addEventListener(t, (e) => {
      pts.delete(e.pointerId);
      pd = 0;
    }),
  );
  dlg.addEventListener(
    "wheel",
    (e) => {
      if (!(e.ctrlKey || e.metaKey)) e.preventDefault();
    },
    { passive: false },
  );
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "+" || e.key === "=") document.getElementById("zin").click();
    if (e.key === "-") document.getElementById("zout").click();
    if (e.key === "0") fitAll();
  });
  /* challenge reveal */
  (() => {
    const el = document.getElementById("chIntro");
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) {
      el.classList.add("in");
      return;
    }
    document.documentElement.classList.add("js");
    if (!("IntersectionObserver" in window)) {
      el.classList.add("in");
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (e.isIntersecting) {
            el.classList.add("in");
            io.disconnect();
          }
        });
      },
      { threshold: 0.5 },
    );
    io.observe(el);
  })();
  /* rail titles reveal */
  (() => {
    const ps = [...document.querySelectorAll(".hx-p")];
    if (!ps.length) return;
    ps.forEach((p) => p.classList.add("rvp"));
    if (
      matchMedia("(prefers-reduced-motion:reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      ps.forEach((p) => p.classList.add("in"));
      return;
    }
    document.documentElement.classList.add("js");
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (e.isIntersecting) {
            (e.target._p || e.target).classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0, rootMargin: "0px -30% 0px -30%" },
    );
    ps.forEach((p) => {
      const t = p.querySelector("h2,h3") || p;
      t._p = p;
      io.observe(t);
    });
  })();

  /* wireflow mosaic */
  (() => {
    const src = [...document.querySelectorAll("#wftrack img")],
      rot = document.getElementById("wfrot");
    if (!rot || !src.length) return;
    const N = 36;
    for (let i = 0; i < N; i++) {
      const f = document.createElement("div");
      f.className = "wf-t";
      const im = src[i % src.length].cloneNode();
      im.removeAttribute("loading");
      im.alt = "";
      im.setAttribute("aria-hidden", "true");
      f.appendChild(im);
      rot.appendChild(f);
    }
    const mos = document.getElementById("wfmos"),
      dm = matchMedia("(min-width:901px) and (min-height:501px)"),
      T = Math.tan((17 * Math.PI) / 180),
      C = Math.cos((17 * Math.PI) / 180);
    function cut() {
      if (!dm.matches) {
        mos.style.clipPath = "";
        return;
      }
      const w = mos.clientWidth,
        h = mos.clientHeight,
        t0 = rot.firstElementChild;
      if (!w || !h || !t0) return;
      const tw = t0.offsetWidth,
        gap = parseFloat(getComputedStyle(rot).columnGap) || 0,
        p = tw + gap,
        W = 12 * tw + 11 * gap,
        x0 = w / 2 + Math.round(Math.min(innerWidth * 0.45, 640)) / 2;
      const xs = [];
      for (let k = 1; k < 12; k++) xs.push(x0 + (-W / 2 + k * p - gap / 2) / C);
      const near = (v) => xs.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
      const d = (h / 2) * T,
        xa = xs.filter((v) => v >= d),
        xb = xs.filter((v) => v <= w - d),
        xl = xa.length ? xa[0] : near(d),
        xr = xb.length ? xb[xb.length - 1] : near(w - d);
      mos.style.setProperty("--wfl", 0.956 * xl + 0.146 * h + "px");
      const pn = mos.closest(".hx-p") || mos.parentElement,
        y0 = mos.getBoundingClientRect().top - pn.getBoundingClientRect().top,
        Hh = innerHeight,
        g = 24,
        xtp = w + Hh * T - 60 - T * y0 - g,
        xbt = w + Hh * T - 60 - T * (y0 + h) - g;
      mos.style.clipPath =
        "polygon(" + (xl + d) + "px 0," + "100% 0,100% 100%," + (xl - d) + "px 100%)";
    }
    addEventListener("resize", cut);
    addEventListener("load", cut);
    cut();
    setTimeout(cut, 600);
  })();
  /* compare */
  const cps = [...document.querySelectorAll(".cp")];
  const front = (c) => cps.forEach((x) => x.classList.toggle("front", x === c));
  cps.forEach((c) => {
    c.addEventListener("click", () => front(c));
    c.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        front(c);
      }
    });
  });

  /* ---------- horizontal rail ---------- */
  (() => {
    const hx = document.getElementById("hx"),
      tr = document.getElementById("hxtrack"),
      bar = document.getElementById("hxbar"),
      chips = document.getElementById("hxchips"),
      fs = document.getElementById("flscroll"),
      wr = document.getElementById("wfrot"),
      pw = wr.closest(".hx-wfp"),
      pf = fs.closest(".hx-flow"),
      dsc = document.getElementById("dsscroll"),
      pd = dsc.closest(".hx-ds");
    const WL = () => Math.round(Math.min(innerWidth * 0.45, 640));
    const ps = [...tr.children],
      mq = matchMedia("(max-width:900px), (max-height:500px)");
    let cur = -1;
    ps.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = p.dataset.name;
      b.onclick = () => go(i);
      chips.appendChild(b);
    });
    const cb = [...chips.children];
    const ex = (el) => Math.max(el.scrollWidth - el.clientWidth, 0);
    function dist() {
      // 用最後一張面板的右緣，不用 scrollWidth：Safari、Firefox 會把溢出的線框圖也算進去，捲到底會露出空白
      const z = ps[ps.length - 1];
      return Math.max(z.offsetLeft + z.offsetWidth - hx.clientWidth, 0);
    }
    function segs() {
      const d = dist(),
        o1 = Math.min(ps[1].offsetLeft, d),
        o2 = Math.min(ps[2].offsetLeft, d);
      return [
        { el: fs, len: ex(fs) },
        { mv: o1 },
        { w: 1, len: WL() },
        { mv: o2 - o1 },
        { el: dsc, len: ex(dsc) },
        { mv: d - o2 },
        { hold: 1, len: Math.round(innerHeight * 0.8) },
      ];
    }
    function total() {
      return segs().reduce((a, g) => a + (g.len || g.mv || 0), 0);
    }
    function dsfit() {
      const dt = pd.querySelector(".ds-t"),
        h2 = dt && dt.querySelector("h2");
      if (!h2) return;
      pd.style.setProperty("--dsx", "0px");
      const d = dt.getBoundingClientRect(),
        k = d.width / dt.offsetWidth || 1,
        r = h2.getBoundingClientRect(),
        P = pd.getBoundingClientRect(),
        pr = (pd.closest(".hx-pin") || pd).getBoundingClientRect(),
        cy = d.top + d.height / 2,
        y = cy - (cy - r.top) / k - pr.top,
        lx = d.left - P.left + (r.left - d.left) / k;
      pd.style.setProperty("--dsx", Math.max(0, 0.3057 * (innerHeight - y) + 24 - lx) + "px");
    }
    function size() {
      if (mq.matches) {
        hx.style.height = "";
        tr.style.transform = "";
        return;
      }
      dsfit();
      [
        [pw, ".wf4-h"],
        [pf, ".fl4-hd"],
        [pd, ".ds-t"],
      ].forEach(([p, q]) => {
        const t = p.querySelector(q);
        if (t) p.style.setProperty("--tf", 0.34 * t.offsetWidth + "px");
      });
      hx.style.height = innerHeight + total() + "px";
      update();
    }
    function update() {
      let p, idx;
      if (mq.matches) {
        p = 0;
        idx = ps.findIndex((x) => x.getBoundingClientRect().bottom > innerHeight * 0.4);
      } else {
        const sg = segs(),
          tot = sg.reduce((a, g) => a + (g.len || g.mv || 0), 0);
        let s = Math.min(Math.max(-hx.getBoundingClientRect().top, 0), tot);
        p = tot > 0 ? s / tot : 0;
        let x = 0;
        for (const g of sg) {
          if (g.hold) {
            s -= g.len;
          } else if (g.w) {
            const u = Math.min(Math.max(s, 0), g.len);
            wr.style.setProperty("--wfx", g.len / 2 - u + "px");
            pw.style.setProperty("--tp", Math.min(u / 160, 1));
            s -= g.len;
          } else if (g.el) {
            const u = Math.min(Math.max(s, 0), g.len);
            g.el.scrollLeft = u;
            (g.el === dsc ? pd : pf).style.setProperty("--tp", Math.min(u / 160, 1));
            s -= g.len;
          } else {
            const u = Math.min(Math.max(s, 0), g.mv);
            x += u;
            s -= g.mv;
          }
        }
        tr.style.transform = "translate3d(" + -x + "px,0,0)";
        const mid = x + hx.clientWidth * 0.5;
        idx = ps.findIndex((q) => q.offsetLeft + q.offsetWidth > mid);
      }
      if (idx < 0) idx = ps.length - 1;
      bar.style.width = p * 100 + "%";
      if (idx !== cur) {
        cur = idx;
        cb.forEach((b, i) => b.setAttribute("aria-current", i === idx ? "true" : "false"));
      }
    }
    function go(i) {
      if (mq.matches) {
        const nav = chips.parentElement.offsetHeight;
        scrollTo({ top: ps[i].getBoundingClientRect().top + scrollY - nav, behavior: "smooth" });
        return;
      }
      const top = hx.getBoundingClientRect().top + scrollY,
        sg = segs(),
        d = dist(),
        tgt = Math.min(ps[i].offsetLeft, d);
      let acc = 0,
        x = 0;
      if (i > 0) {
        for (const g of sg) {
          if (g.el || g.w) {
            acc += g.len;
          } else {
            if (x + g.mv >= tgt) {
              acc += tgt - x;
              break;
            }
            acc += g.mv;
            x += g.mv;
          }
        }
      }
      scrollTo({ top: top + acc });
    }
    addEventListener(
      "scroll",
      () => {
        update();
      },
      { passive: true },
    );
    addEventListener("resize", size);
    mq.addEventListener("change", size);
    addEventListener("load", size);
    size();
    setTimeout(size, 800);
  })();
  /* Design System 手機版：左右按鈕 */
  (() => {
    const sc = document.getElementById("dsscroll"),
      nav = document.querySelector(".ds-nav");
    if (!sc || !nav) return;
    const prev = nav.querySelector(".ds-prev"),
      next = nav.querySelector(".ds-next"),
      cards = () => [...sc.querySelectorAll(".fdc")];
    const upd = () => nav.style.setProperty("--ay", sc.offsetTop + 120 + "px");
    const go = (d) => {
      const cs = cards(),
        n = cs.length,
        base = cs[0].offsetLeft,
        end = sc.scrollWidth - sc.clientWidth;
      let i = Math.round((sc.scrollLeft / Math.max(end, 1)) * (n - 1));
      for (let k = 0; k < n; k++) {
        if (
          Math.abs(cs[k].offsetLeft - base - sc.scrollLeft) <
          Math.abs(cs[i].offsetLeft - base - sc.scrollLeft)
        )
          i = k;
      }
      if (sc.scrollLeft >= end - 8) i = n - 1;
      i = (i + d + n) % n;
      sc.scrollTo({ left: Math.min(cs[i].offsetLeft - base, end), behavior: "smooth" });
    };
    prev.onclick = () => go(-1);
    next.onclick = () => go(1);
    addEventListener("resize", upd);
    addEventListener("load", upd);
    upd();
    setTimeout(upd, 800);
  })();
})();
