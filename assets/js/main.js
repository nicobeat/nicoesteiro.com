/* =========================================================
   CONFIGURACIÓN: cuando tengas el reel en Vimeo, pega aquí los ID.
   El ID es el número de la URL: vimeo.com/123456789 → "123456789"
   ========================================================= */
const REEL_VIMEO_ID = "";  // Reel completo (se abre con el botón "Ver reel")
const HERO_VIMEO_ID = "";  // Bucle corto y sin sonido para el fondo de la portada (opcional)
/* ========================================================= */

(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Timecode del visor a 25 fps */
  const tc = document.getElementById("tc");
  if (tc) {
    const t0 = performance.now();
    const p = (n) => String(n).padStart(2, "0");
    const tick = () => {
      const f = Math.floor((performance.now() - t0) / 40);
      tc.textContent = `${p(Math.floor(f / 90000))}:${p(Math.floor(f / 1500) % 60)}:${p(Math.floor(f / 25) % 60)}:${p(f % 25)}`;
      requestAnimationFrame(tick);
    };
    reduce ? (tc.textContent = "00:00:00:00") : tick();
  }

  /* Entradas al hacer scroll (travelling, grúa, dolly) */
  const reveals = document.querySelectorAll(".reveal, .shead");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  /* Dibujos técnicos: solo se animan cuando se ven */
  const svgs = document.querySelectorAll("svg.anim");
  if (reduce) {
    svgs.forEach((s) => s.pauseAnimations && s.pauseAnimations());
  } else if ("IntersectionObserver" in window) {
    const so = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.target.pauseAnimations) return;
        e.isIntersecting ? e.target.unpauseAnimations() : e.target.pauseAnimations();
      });
    });
    svgs.forEach((s) => so.observe(s));
  }

  /* Barra de navegación y barra de contacto en móvil */
  const nav = document.querySelector(".nav");
  const dock = document.querySelector(".dock");
  const onScroll = () => {
    const y = window.scrollY;
    nav && nav.classList.toggle("is-scrolled", y > 40);
    dock && dock.classList.toggle("is-on", y > window.innerHeight * 0.6);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Ventana del reel */
  const dlg = document.getElementById("reel");
  if (dlg) {
    const slot = dlg.querySelector(".reel__slot");
    document.querySelectorAll("[data-open-reel]").forEach((b) =>
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (REEL_VIMEO_ID) {
          const f = document.createElement("iframe");
          f.src = `https://player.vimeo.com/video/${REEL_VIMEO_ID}?autoplay=1&title=0&byline=0&portrait=0&dnt=1`;
          f.allow = "autoplay; fullscreen; picture-in-picture";
          f.allowFullscreen = true;
          f.title = "Reel";
          slot.appendChild(f);
          dlg.classList.add("has-video");
        }
        typeof dlg.showModal === "function" ? dlg.showModal() : dlg.setAttribute("open", "");
      })
    );
    dlg.addEventListener("close", () => slot.querySelectorAll("iframe").forEach((f) => f.remove()));
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }

  /* Tira de película: arrastrar, botones y clips que solo se reproducen al verse */
  document.querySelectorAll(".strip").forEach((strip) => {
    const section = strip.closest("section");
    section.querySelectorAll("[data-strip]").forEach((b) =>
      b.addEventListener("click", () => strip.scrollBy({ left: strip.clientWidth * 0.75 * +b.dataset.strip, behavior: reduce ? "auto" : "smooth" }))
    );
    if (matchMedia("(pointer: fine)").matches) {
      let x0 = 0, s0 = 0, down = false, moved = false;
      strip.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = true; moved = false; x0 = e.clientX; s0 = strip.scrollLeft; });
      addEventListener("pointermove", (e) => {
        if (!down) return;
        const dx = e.clientX - x0;
        if (!moved && Math.abs(dx) > 5) { moved = true; strip.classList.add("is-drag"); }
        if (moved) strip.scrollLeft = s0 - dx;
      });
      addEventListener("pointerup", () => { down = false; strip.classList.remove("is-drag"); });
    }
    /* Avance automático: se desliza solo mientras se ve; se para al tocarlo y sigue a los 3 s */
    if (!reduce && "IntersectionObserver" in window) {
      const SPEED = 60;            // píxeles por segundo
      const RESUME = 3000;         // espera tras arrastrar, tocar o usar la rueda
      let visible = false, hover = false, holdUntil = 0, pos = strip.scrollLeft, last = 0, endWait = 0;
      const hold = (ms = RESUME) => { holdUntil = performance.now() + ms; };
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.35 }).observe(strip);
      // Solo se para si la persona mueve la galería (arrastrar, deslizar, rueda horizontal, teclado);
      // pasar el ratón o hacer scroll vertical de la página por encima no la para
      strip.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") hold(); });
      section.querySelectorAll("[data-strip]").forEach((b) => b.addEventListener("click", () => hold(5000)));
      const step = (t) => {
        const dt = last ? Math.min(t - last, 64) : 0;
        last = t;
        const max = strip.scrollWidth - strip.clientWidth;
        const running = visible && !hover && !document.hidden && t > holdUntil && !strip.matches(":focus-visible") && max > 0;
        strip.classList.toggle("is-auto", running);
        if (!running) {
          pos = strip.scrollLeft;
        } else if (strip.scrollLeft >= max - 1) {
          if (!endWait) endWait = t + 2500;          // pausa al final y vuelve al principio
          if (t > endWait) { endWait = 0; strip.scrollTo({ left: 0, behavior: "smooth" }); hold(1500); }
        } else {
          if (Math.abs(strip.scrollLeft - pos) > 2) { pos = strip.scrollLeft; hold(); requestAnimationFrame(step); return; } // lo movió la persona
          pos = Math.min(pos + (SPEED * dt) / 1000, max);
          strip.scrollLeft = pos;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    const vids = strip.querySelectorAll("video");
    if (!reduce && "IntersectionObserver" in window) {
      const vo = new IntersectionObserver((entries) => entries.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) { v.preload = "auto"; const p = v.play(); p && p.catch(() => {}); } else v.pause();
      }), { threshold: 0.5 });
      vids.forEach((v) => vo.observe(v));
    } else {
      vids.forEach((v) => (v.controls = true));
    }
  });

  /* Vídeo de fondo en portada */
  const hv = document.getElementById("heroVideo");
  if (hv && HERO_VIMEO_ID && !reduce) {
    hv.innerHTML = `<iframe src="https://player.vimeo.com/video/${HERO_VIMEO_ID}?background=1&dnt=1" allow="autoplay" title="" tabindex="-1" aria-hidden="true"></iframe>`;
    hv.closest(".hero").classList.add("has-video");
  }
})();

// Clips de las tarjetas de créditos: solo se reproducen cuando se ven
(() => {
  const vids = document.querySelectorAll(".card video");
  if (!vids.length) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const vo = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { v.preload = "auto"; const p = v.play(); p && p.catch(() => {}); } else v.pause();
  }), { threshold: 0.4 });
  vids.forEach((v) => vo.observe(v));
})();

// Si Netlify añade su etiqueta "Powered by Netlify", se deja sitio bajo la barra de contacto
(() => {
  const mark = () => document.getElementById("nl-badge-frame") && document.documentElement.classList.add("has-nlbadge");
  if (mark()) return;
  const mo = new MutationObserver(() => { if (mark()) mo.disconnect(); });
  mo.observe(document.body, { childList: true });
  setTimeout(() => mo.disconnect(), 15000);
})();

/* Recordar el idioma elegido con el selector (la raíz lo usa para no redirigir) */
document.querySelectorAll('a[hreflang]').forEach(function (a) {
  a.addEventListener('click', function () {
    try { localStorage.setItem('lang', a.getAttribute('hreflang')); } catch (e) {}
  });
});

// Mini-reel de portada: se carga después de pintar la página, con la foto debajo mientras tanto
(() => {
  const v = document.querySelector(".hero__reel");
  if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const hero = v.closest(".hero");
  const start = () => {
    v.src = (v.dataset.srcWide && matchMedia("(min-width: 1000px)").matches) ? v.dataset.srcWide : v.dataset.src;
    v.addEventListener("playing", () => hero.classList.add("has-reel"), { once: true });
    const p = v.play(); p && p.catch(() => {});
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { const q = v.play(); q && q.catch(() => {}); } else v.pause();
      })).observe(v);
    }
  };
  const later = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 300));
  document.readyState === "complete" ? later() : addEventListener("load", later, { once: true });
})();
