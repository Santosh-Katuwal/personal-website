/* Santosh Katuwal - site interactions. No external libraries. */
(function () {
  "use strict";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Header shadow and back-to-top button */
  var header = document.querySelector(".site-header");
  var toTop = document.querySelector(".to-top");
  function onScroll() {
    var y = window.scrollY;
    if (header) header.classList.toggle("is-scrolled", y > 8);
    if (toTop) toTop.classList.toggle("is-visible", y > 600);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Mobile menu */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* Reveal on scroll */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* Animation players: near/far toggle, play/pause, pause when off screen */
  document.querySelectorAll(".player").forEach(function (player) {
    var tabs = player.querySelectorAll(".tab");
    var videos = player.querySelectorAll("video");
    var captions = player.querySelectorAll(".anim-caption");
    var btn = player.querySelector(".play-toggle");
    var paused = reduceMotion;   // respect reduced motion: start paused on the poster
    var visible = false;

    function active() { return player.querySelector("video.is-active"); }
    function sync() {
      videos.forEach(function (v) {
        if (v.classList.contains("is-active") && !paused && visible) {
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else { v.pause(); }
      });
      if (btn) {
        btn.classList.toggle("is-paused", paused);
        btn.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
      }
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var id = tab.getAttribute("data-video");
        tabs.forEach(function (t) { t.setAttribute("aria-selected", t === tab ? "true" : "false"); });
        videos.forEach(function (v) {
          var on = v.getAttribute("data-video") === id;
          v.classList.toggle("is-active", on);
          if (on) { try { v.currentTime = 0; } catch (e) {} }
        });
        captions.forEach(function (c) { c.classList.toggle("is-active", c.getAttribute("data-video") === id); });
        sync();
      });
    });
    if (btn) btn.addEventListener("click", function () { paused = !paused; sync(); });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting; sync();
      }, { threshold: 0.25 }).observe(player);
    } else { visible = true; sync(); }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { var v = active(); if (v) v.pause(); } else { sync(); }
    });
  });

  /* Hero background: soil layers and expanding wavefronts from a deep source */
  var canvas = document.querySelector(".hero-canvas");
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var running = false, last = 0, rings = [], spawnEvery = 1700, sinceSpawn = 1700;
    var layers = [0.80, 0.86, 0.91, 0.95];   // layer boundaries as a fraction of height

    function size() {
      var r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      var sx = w * 0.18, sy = h * 1.35, maxR = Math.hypot(w, h) * 1.25;
      ctx.lineWidth = 1;
      layers.forEach(function (f, i) {
        ctx.strokeStyle = "rgba(20, 48, 79," + (0.05 + i * 0.015) + ")";
        ctx.beginPath(); ctx.moveTo(0, h * f); ctx.lineTo(w, h * f); ctx.stroke();
      });
      sinceSpawn += dt;
      if (sinceSpawn >= spawnEvery) { rings.push(0); sinceSpawn = 0; }
      for (var i = rings.length - 1; i >= 0; i--) {
        rings[i] += dt * 0.09;
        var r = rings[i], a = Math.max(0, 0.22 * (1 - r / maxR));
        if (r > maxR) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = "rgba(217, 121, 43," + a.toFixed(3) + ")";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(sx, sy, r, Math.PI, 2 * Math.PI); ctx.stroke();
      }
    }
    function frame(t) {
      if (!running) return;
      var dt = last ? Math.min(t - last, 50) : 16; last = t;
      draw(dt);
      requestAnimationFrame(frame);
    }
    function start() { if (!running && !reduceMotion) { running = true; last = 0; requestAnimationFrame(frame); } }
    function stop() { running = false; }

    size();
    window.addEventListener("resize", size);
    if (reduceMotion) {
      rings = [300, 520, 740]; draw(0);
    } else {
      for (var k = 0; k < 6; k++) rings.push(k * 160);
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (e) { e[0].isIntersecting ? start() : stop(); }).observe(canvas);
      } else { start(); }
      document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    }
  }

  /* Publications: filter by type and search */
  var chips = document.querySelectorAll(".chip");
  var search = document.getElementById("pub-search");
  if (chips.length) {
    var filter = "all";
    var items = document.querySelectorAll(".pubs li");
    var groups = document.querySelectorAll(".pub-group");
    var empty = document.querySelector(".pub-empty");
    function apply() {
      var q = (search && search.value || "").trim().toLowerCase();
      var shown = 0;
      items.forEach(function (li) {
        var ok = (filter === "all" || li.getAttribute("data-kind") === filter) &&
                 (!q || li.getAttribute("data-search").indexOf(q) !== -1);
        li.classList.toggle("is-hidden", !ok);
        if (ok) shown++;
      });
      groups.forEach(function (g) { g.hidden = !g.querySelector(".pubs li:not(.is-hidden)"); });
      if (empty) empty.hidden = shown > 0;
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        chips.forEach(function (o) { o.classList.toggle("is-on", o === c); });
        filter = c.getAttribute("data-filter");
        apply();
      });
    });
    if (search) search.addEventListener("input", apply);
  }
})();
