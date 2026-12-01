/* Efectos compartidos: fondo de partículas, cursor, luz, tilt, botones magnéticos y aparición al hacer scroll */
(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $$ = s => [...document.querySelectorAll(s)];
  const HUE = getComputedStyle(document.documentElement).getPropertyValue("--fx-line").trim() || "124,92,255";

  // Partículas
  const cv = document.getElementById("bg");
  if (cv) {
    const cx = cv.getContext("2d"); let W, H, DPR, pts = [], sparks = []; const mouse = { x: -9999, y: -9999 };
    const size = () => { DPR = Math.min(devicePixelRatio || 1, 2); W = cv.width = innerWidth * DPR; H = cv.height = innerHeight * DPR;
      cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
      const n = Math.min(100, Math.floor(innerWidth * innerHeight / 14000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .45 * DPR, vy: (Math.random() - .5) * .45 * DPR, r: (Math.random() * 1.2 + .8) * DPR })); };
    size(); addEventListener("resize", size);
    const draw = () => {
      cx.clearRect(0, 0, W, H); const D = 135 * DPR, M = 170 * DPR;
      for (const p of pts) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
        const dx = p.x - mouse.x, dy = p.y - mouse.y, dm = Math.hypot(dx, dy);
        if (dm < M && dm > 0) { p.x += dx / dm * 1.4; p.y += dy / dm * 1.4;
          cx.strokeStyle = `rgba(0,225,255,${.35 * (1 - dm / M)})`; cx.lineWidth = DPR; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(mouse.x, mouse.y); cx.stroke(); }
        cx.fillStyle = "rgba(160,200,255,.65)"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); }
      for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) { const dx = pts[a].x - pts[b].x, dy = pts[a].y - pts[b].y;
        if (Math.abs(dx) > D || Math.abs(dy) > D) continue; const d = Math.hypot(dx, dy);
        if (d < D) { cx.strokeStyle = `rgba(${HUE},${.24 * (1 - d / D)})`; cx.lineWidth = DPR; cx.beginPath(); cx.moveTo(pts[a].x, pts[a].y); cx.lineTo(pts[b].x, pts[b].y); cx.stroke(); } }
      sparks = sparks.filter(s => s.life > 0);
      for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .06 * DPR; s.vx *= .98; s.life--;
        cx.fillStyle = `hsla(${s.h},100%,65%,${s.life / 60})`; cx.beginPath(); cx.arc(s.x, s.y, 2 * DPR, 0, 7); cx.fill(); }
      requestAnimationFrame(draw);
    };
    if (!RM) draw();
    addEventListener("pointerdown", e => { if (RM) return; for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, v = (Math.random() * 4 + 1.5) * DPR;
      sparks.push({ x: e.clientX * DPR, y: e.clientY * DPR, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 40 + Math.random() * 25, h: Math.random() < .5 ? 165 : 190 }); } });
    addEventListener("pointermove", e => { mouse.x = e.clientX * DPR; mouse.y = e.clientY * DPR; });
    addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  }

  // Cursor y luz
  const spot = document.getElementById("spot"), cur = document.getElementById("cur");
  let cxp = -100, cyp = -100, tx = -100, ty = -100;
  addEventListener("pointermove", e => { tx = e.clientX; ty = e.clientY;
    if (spot) { spot.style.left = e.clientX + "px"; spot.style.top = e.clientY + "px"; }
    if (cur) cur.classList.toggle("big", !!(e.target.closest && e.target.closest("a,button,input,select,textarea"))); });
  if (cur) (function follow() { cxp += (tx - cxp) * .18; cyp += (ty - cyp) * .18; cur.style.left = cxp + "px"; cur.style.top = cyp + "px"; requestAnimationFrame(follow); })();

  // Tarjetas con brillo e inclinación
  window.fxBindCards = () => $$(".glow").forEach(c => { if (c._b) return; c._b = 1;
    c.addEventListener("pointermove", e => { const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
      if (RM || !c.classList.contains("tilt")) return;
      const rx = ((e.clientY - r.top) / r.height - .5) * -8, ry = ((e.clientX - r.left) / r.width - .5) * 8;
      c.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`; });
    c.addEventListener("pointerleave", () => { c.style.transform = ""; }); });
  fxBindCards();

  // Botones magnéticos
  $$(".mag").forEach(b => {
    b.addEventListener("pointermove", e => { if (RM) return; const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px,${(e.clientY - r.top - r.height / 2) * .32}px)`; });
    b.addEventListener("pointerleave", () => b.style.transform = ""); });

  // Texto que se decodifica
  const GLYPHS = "!<>-_\\/[]{}=+*^?#01ABCDEFXYZ";
  window.fxScramble = el => { if (RM) return; const final = el.dataset.text || el.textContent; el.dataset.text = final;
    if (el._run) cancelAnimationFrame(el._run); let f = 0; const total = final.length * 2 + 12;
    (function step() { el.textContent = [...final].map((ch, i) => ch === " " ? " " : (f / 2 > i + 4 ? ch : GLYPHS[Math.random() * GLYPHS.length | 0])).join("");
      if (f++ < total) el._run = requestAnimationFrame(step); else el.textContent = final; })(); };

  // Aparición al hacer scroll
  $$(".reveal").forEach(sec => sec.querySelectorAll(".st").forEach((el, i) => el.style.transitionDelay = Math.min(i * 70, 900) + "ms"));
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target);
    e.target.classList.add("in"); e.target.querySelectorAll("h2.scr,h3.scr").forEach(fxScramble); }), { threshold: .12 });
  $$(".reveal").forEach(el => io.observe(el));

  // Barra de progreso
  const prog = document.getElementById("progress");
  if (prog) addEventListener("scroll", () => { prog.style.width = (scrollY / (document.documentElement.scrollHeight - innerHeight) * 100) + "%"; }, { passive: true });
})();
