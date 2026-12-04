// Sofiane Afir — site behaviour. No dependencies.
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* Career trace --------------------------------------------------- */
  var list = document.querySelector(".spans");
  if (list) {
    var trace = list.closest(".trace");
    var track = trace.querySelector(".track");
    var nowLine = track.querySelector(".now");
    var playhead = track.querySelector(".playhead");
    var cursor = track.querySelector(".cursor");
    var axis = trace.querySelector(".axis");
    var spans = [].slice.call(list.querySelectorAll(".span"));

    var toMonths = function (v) {
      if (v === "now") { var d = new Date(); return d.getFullYear() * 12 + d.getMonth(); }
      var p = v.split("-");
      return parseInt(p[0], 10) * 12 + parseInt(p[1], 10) - 1;
    };
    var from = toMonths(list.dataset.from);
    var nowM = toMonths("now");
    var to = Math.max(toMonths(list.dataset.to), nowM + 3);
    var total = to - from;
    var pct = function (m) { return ((m - from) / total) * 100; };
    var label = function (m) { return MONTHS[((m % 12) + 12) % 12] + " " + Math.floor(m / 12); };

    var data = spans.map(function (el) {
      var s = toMonths(el.dataset.start), e = toMonths(el.dataset.end);
      var left = pct(s), width = Math.max(pct(e) - left, 1.2);
      el.style.setProperty("--left", left.toFixed(2) + "%");
      el.style.setProperty("--width", width.toFixed(2) + "%");
      var dur = el.querySelector(".dur");
      if (left + width > 80) dur.classList.add("inside");
      return { el: el, bar: el.querySelector(".bar"), s: s, e: e, left: left, width: width };
    });

    var nowX = pct(nowM + 1);
    nowLine.style.setProperty("--x", nowX + "%");

    // Year ticks, skipping any that would sit under the "now" label.
    for (var y = Math.floor(from / 12); y <= Math.floor(to / 12); y += 2) {
      var x = pct(y * 12);
      if (x > 100 || Math.abs(x - nowX) < 7) continue;
      var t = document.createElement("span");
      t.textContent = y;
      t.style.left = x.toFixed(2) + "%";
      axis.appendChild(t);
    }

    var place = function () {
      track.style.top = list.offsetTop + "px";
      track.style.height = list.offsetHeight + "px";
      track.style.bottom = "auto";
    };
    place();
    window.addEventListener("resize", place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);

    var finish = function () {
      data.forEach(function (d) { d.bar.style.clipPath = ""; d.el.classList.add("drawn"); });
      playhead.classList.remove("run");
      nowLine.classList.add("on");
    };

    // Opening sweep: a playhead runs from 2016 to today, drawing each span as it passes.
    if (reduce.matches || !window.requestAnimationFrame) {
      finish();
    } else {
      var DELAY = 650, DURATION = 1900, start = null;
      var ease = function (p) { return 1 - Math.pow(1 - p, 3); };
      var frame = function (ts) {
        if (start === null) start = ts;
        var p = Math.min(1, Math.max(0, (ts - start - DELAY) / DURATION));
        if (p > 0) {
          var x = ease(p) * nowX;
          playhead.classList.add("run");
          playhead.style.setProperty("--x", x + "%");
          playhead.firstElementChild.textContent = Math.floor((from + (x / 100) * total) / 12);
          data.forEach(function (d) {
            var f = Math.min(1, Math.max(0, (x - d.left) / d.width));
            if (f >= 1) { d.bar.style.clipPath = ""; d.el.classList.add("drawn"); }
            else d.bar.style.clipPath = "inset(0 " + (100 - f * 100).toFixed(2) + "% 0 0)";
          });
        }
        if (p < 1) requestAnimationFrame(frame); else finish();
      };
      requestAnimationFrame(frame);
    }

    // Hover scrubbing: a time cursor that lights up what was running that month.
    var scrub = function (clientX) {
      var r = track.getBoundingClientRect();
      var f = (clientX - r.left) / r.width;
      if (f < 0 || f > 1) { unscrub(); return; }
      var m = Math.floor(from + f * total);
      cursor.style.setProperty("--x", (f * 100) + "%");
      cursor.firstElementChild.textContent = m > nowM ? "next" : label(m);
      cursor.classList.add("on");
      list.classList.add("scrubbing");
      data.forEach(function (d) { d.el.classList.toggle("lit", m >= d.s && m < Math.max(d.e, d.s + 1)); });
    };
    var unscrub = function () {
      cursor.classList.remove("on");
      list.classList.remove("scrubbing");
      data.forEach(function (d) { d.el.classList.remove("lit"); });
    };
    trace.addEventListener("pointermove", function (e) { if (fine.matches) scrub(e.clientX); });
    trace.addEventListener("pointerleave", unscrub);
  }

  /* Jumps from the trace (and anywhere else) flash their target ---- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href").length < 2) return;
    var target = document.getElementById(a.getAttribute("href").slice(1));
    if (!target || target.id === "top" || target.id === "main") return;
    var el = target.classList.contains("proj") ? target : (target.querySelector(".head") || target);
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
  });

  /* Local time in Algiers ------------------------------------------ */
  var clock = document.getElementById("clock");
  if (clock && window.Intl) {
    var fmt;
    try { fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" }); } catch (e) {}
    if (fmt) {
      var tick = function () { clock.textContent = fmt.format(new Date()); };
      tick();
      clock.parentNode.hidden = false;
      setInterval(tick, 20000);
    }
  }

  /* Header: reading progress and the current section --------------- */
  var bar = document.querySelector(".progress span");
  var navLinks = [].slice.call(document.querySelectorAll(".top nav a"));
  var ind = document.querySelector(".nav-ind");
  var sections = navLinks.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  var current = null;

  var moveInd = function (a) {
    if (!ind) return;
    if (!a) { ind.style.opacity = 0; return; }
    ind.style.opacity = 1;
    ind.style.width = a.offsetWidth + "px";
    ind.style.transform = "translateX(" + a.offsetLeft + "px)";
  };
  var setCurrent = function (i) {
    if (i === current) return;
    current = i;
    navLinks.forEach(function (a, j) {
      if (j === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    var a = navLinks[i];
    moveInd(a);
    if (a && a.parentNode.scrollWidth > a.parentNode.clientWidth) {
      a.parentNode.scrollTo({ left: a.offsetLeft - 16, behavior: reduce.matches ? "auto" : "smooth" });
    }
  };
  var ticking = false;
  var onScroll = function () {
    ticking = false;
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    if (bar) bar.style.setProperty("--read", max > 0 ? Math.min(1, h.scrollTop / max) : 0);
    var line = window.innerHeight * 0.35, idx = null;
    sections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= line) idx = i; });
    if (max - h.scrollTop < 4) idx = sections.length - 1;
    setCurrent(idx);
  };
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", function () { moveInd(navLinks[current]); });
  onScroll();

  /* Theme switch ---------------------------------------------------- */
  var themeBtn = document.querySelector(".theme");
  if (themeBtn) {
    var dark = window.matchMedia("(prefers-color-scheme: dark)");
    var isDark = function () { return root.dataset.theme ? root.dataset.theme === "dark" : dark.matches; };
    var sync = function () { themeBtn.setAttribute("aria-label", isDark() ? "Switch to light theme" : "Switch to dark theme"); };
    sync();
    themeBtn.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
      sync();
    });
  }

  /* Skills explorer: where each skill was used --------------------- */
  var USED = {
    clariane: { name: "Clariane", href: "#work", skills: ["Node.js", "TypeScript", "NestJS", "REST APIs", "Microservices", "RBAC", "PostgreSQL", "MongoDB", "Redis", "Azure Functions", "Service Bus", "API Management", "Key Vault", "Container Apps", "Docker", "Azure DevOps CI/CD", "Datadog", "Nx monorepos", "Event-driven systems", "Distributed systems", "Third-party integrations", "React", "Redux Toolkit", "RTK Query", "Material UI", "Jest", "TDD", "Code review"] },
    bymov: { name: "BYMOV", href: "#bymov", skills: ["Node.js", "PHP", "Laravel", "Socket.IO", "Mangopay", "FFmpeg", "MySQL", "REST APIs", "Third-party integrations"] },
    koom: { name: "KOOM", href: "#koom", skills: ["PHP", "Laravel", "Stripe", "Flutter", "MySQL", "REST APIs", "Third-party integrations"] },
    social: { name: "the social platform", href: "#social", skills: ["Node.js", "TypeScript", "NestJS", "Socket.IO", "React", "REST APIs"] },
    tbwa: { name: "the TBWA news platform", href: "#tbwa", skills: ["PHP", "Laravel"] }
  };
  var chips = [].slice.call(document.querySelectorAll(".chip"));
  var out = document.querySelector(".skill-where");
  if (chips.length && out) {
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var join = function (items) {
      if (items.length < 2) return items.join("");
      return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
    };
    var describe = function (skill) {
      var hits = Object.keys(USED).filter(function (k) { return USED[k].skills.indexOf(skill) > -1; });
      var b = "<b>" + esc(skill) + "</b>";
      if (!hits.length) return b + " is part of my toolkit, but not in the projects listed here.";
      return b + ": used at " + join(hits.map(function (k) { return '<a href="' + USED[k].href + '">' + USED[k].name + "</a>"; })) + ".";
    };
    var show = function (html) {
      out.innerHTML = html;
      out.classList.remove("swap");
      void out.offsetWidth;
      out.classList.add("swap");
    };
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        var on = c.getAttribute("aria-pressed") !== "true";
        chips.forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
        c.setAttribute("aria-pressed", String(on));
        if (on) show(describe(c.textContent)); else out.innerHTML = "";
      });
    });
  }

  /* Copy email ------------------------------------------------------ */
  var copyBtn = document.querySelector(".copy");
  if (copyBtn && navigator.clipboard) {
    var status = document.querySelector(".copied");
    var lbl = copyBtn.querySelector(".copy-label");
    var timer;
    copyBtn.hidden = false;
    copyBtn.addEventListener("click", function () {
      navigator.clipboard.writeText(copyBtn.dataset.copy).then(function () {
        clearTimeout(timer);
        copyBtn.classList.add("done");
        lbl.textContent = "Copied";
        status.textContent = "";
        timer = setTimeout(function () { copyBtn.classList.remove("done"); lbl.textContent = "Copy email"; }, 2200);
      }, function () {
        status.textContent = "Couldn't copy. Select the address and copy it manually.";
      });
    });
  }
})();
