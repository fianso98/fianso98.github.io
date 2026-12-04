// Sofiane Afir — site behaviour. No dependencies.
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var esc = function (s) {
    return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* Jumping to a section flashes what you land on ------------------ */
  var flash = function (id) {
    var target = document.getElementById(id);
    if (!target || id === "top" || id === "main") return;
    var el = target.classList.contains("proj") ? target : (target.querySelector(".head") || target);
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
  };
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && a.getAttribute("href").length > 1) flash(a.getAttribute("href").slice(1));
  });

  /* Career log ------------------------------------------------------ */
  var log = document.querySelector(".log");
  if (log) {
    var list = log.querySelector(".lines");
    var lines = [].slice.call(list.querySelectorAll(".ln"));
    var countEl = log.querySelector(".count");
    var input = log.querySelector("#log-filter");
    var levels = [].slice.call(log.querySelectorAll(".lv"));
    var empty = log.querySelector(".empty");
    var streaming = false;

    // The status line is stamped with the current month.
    var d = new Date();
    var nowTs = document.getElementById("now-ts");
    if (nowTs) nowTs.textContent = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");

    // Each line links to its section: the service name becomes the link,
    // stretched over the whole row so the line is one big target.
    lines.forEach(function (ln) {
      var svc = ln.querySelector(".svc");
      var a = document.createElement("a");
      a.className = "svc ln-link";
      a.href = ln.dataset.href;
      a.textContent = svc.textContent;
      a.setAttribute("aria-label", svc.textContent + ": " + ln.querySelector(".msg").textContent);
      svc.replaceWith(a);
      ln.dataset.msg = ln.querySelector(".msg").textContent;
    });

    var state = { level: "all", q: "" };
    var matches = function (ln) {
      var lvOk = state.level === "all" || ln.dataset.level === state.level || ln.dataset.level === "status";
      if (!lvOk) return false;
      if (!state.q) return true;
      var hay = (ln.dataset.msg + " " + ln.querySelector(".svc").textContent + " " + ln.querySelector(".lvl").textContent).toLowerCase();
      return hay.indexOf(state.q) > -1;
    };
    var paint = function (ln) {
      var msg = ln.querySelector(".msg"), text = ln.dataset.msg;
      if (!state.q) { msg.textContent = text; return; }
      var i = text.toLowerCase().indexOf(state.q);
      msg.innerHTML = i < 0 ? esc(text) : esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + state.q.length)) + "</mark>" + esc(text.slice(i + state.q.length));
    };
    var apply = function () {
      if (streaming) finishStream();
      var shown = 0;
      lines.forEach(function (ln) {
        var ok = matches(ln);
        var was = !ln.classList.contains("out");
        ln.classList.toggle("out", !ok);
        if (ok) { shown++; paint(ln); if (!was) { ln.classList.remove("back"); void ln.offsetWidth; ln.classList.add("back"); } }
      });
      var all = lines.length;
      countEl.textContent = shown === all ? all + " lines" : shown + " of " + all + " lines";
      empty.hidden = shown > 0;
    };
    levels.forEach(function (b) {
      b.addEventListener("click", function () {
        state.level = b.dataset.level;
        levels.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        apply();
      });
    });
    input.addEventListener("input", function () { state.q = input.value.trim().toLowerCase(); apply(); });
    log.querySelector(".clear").addEventListener("click", function () {
      input.value = ""; state.q = ""; state.level = "all";
      levels.forEach(function (o) { o.setAttribute("aria-pressed", String(o.dataset.level === "all")); });
      apply(); input.focus();
    });

    // Opening: lines arrive one by one like `tail -f`, each message typed out.
    var finishStream = function () {
      streaming = false;
      list.style.minHeight = "";
      lines.forEach(function (ln) {
        ln.classList.remove("pending", "typing");
        ln.querySelector(".msg").textContent = ln.dataset.msg;
      });
    };
    var stream = async function () {
      streaming = true;
      list.style.minHeight = list.offsetHeight + "px";
      lines.forEach(function (ln) { ln.classList.add("pending"); });
      await wait(900);
      for (var i = 0; i < lines.length; i++) {
        if (!streaming) return;
        var ln = lines[i], msg = ln.querySelector(".msg"), text = ln.dataset.msg;
        msg.textContent = "";
        ln.classList.remove("pending");
        ln.classList.add("typing", "fresh");
        var step = Math.max(1, Math.round(text.length / 18));
        for (var c = 0; c <= text.length; c += step) {
          if (!streaming) return;
          msg.textContent = text.slice(0, c);
          await wait(16);
        }
        msg.textContent = text;
        ln.classList.remove("typing");
        await wait(i === lines.length - 2 ? 420 : 110);
      }
      streaming = false;
      list.style.minHeight = "";
    };
    if (!reduce) stream();
  }

  /* Section commands type themselves the first time they show up ---- */
  var cmds = [].slice.call(document.querySelectorAll(".cmd .typed"));
  if (!reduce && "IntersectionObserver" in window && cmds.length) {
    var type = async function (el) {
      var text = el.dataset.text;
      var p = el.parentNode;
      p.classList.add("typing");
      for (var i = 1; i <= text.length; i++) { el.textContent = text.slice(0, i); await wait(38); }
      await wait(500);
      p.classList.remove("typing");
    };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        type(en.target);
      });
    }, { rootMargin: "0px 0px -15% 0px" });
    cmds.forEach(function (el) {
      el.dataset.text = el.textContent;
      el.textContent = "";
      io.observe(el);
    });
  }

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
    navLinks.forEach(function (a, j) { if (j === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    var a = navLinks[i];
    moveInd(a);
    if (a && a.parentNode.scrollWidth > a.parentNode.clientWidth) {
      a.parentNode.scrollTo({ left: a.offsetLeft - 16, behavior: reduce ? "auto" : "smooth" });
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
    if (max > 0 && max - h.scrollTop < 4) idx = sections.length - 1;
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

  /* Skills: a grep over where each one was used --------------------- */
  var USED = [
    { svc: "clariane", when: "2024–now", href: "#work", skills: ["Node.js", "TypeScript", "NestJS", "REST APIs", "Microservices", "RBAC", "PostgreSQL", "MongoDB", "Redis", "Azure Functions", "Service Bus", "API Management", "Key Vault", "Container Apps", "Docker", "Azure DevOps CI/CD", "Datadog", "Nx monorepos", "Event-driven systems", "Distributed systems", "Third-party integrations", "React", "Redux Toolkit", "RTK Query", "Material UI", "Jest", "TDD", "Code review"] },
    { svc: "social", when: "2023", href: "#social", skills: ["Node.js", "TypeScript", "NestJS", "Socket.IO", "React", "REST APIs"] },
    { svc: "tbwa", when: "2023", href: "#tbwa", skills: ["PHP", "Laravel"] },
    { svc: "koom", when: "2022–23", href: "#koom", skills: ["PHP", "Laravel", "Stripe", "Flutter", "MySQL", "REST APIs", "Third-party integrations"] },
    { svc: "bymov", when: "2022", href: "#bymov", skills: ["Node.js", "PHP", "Laravel", "Socket.IO", "Mangopay", "FFmpeg", "MySQL", "REST APIs", "Third-party integrations"] }
  ];
  var chips = [].slice.call(document.querySelectorAll(".chip"));
  var out = document.querySelector(".grep");
  if (chips.length && out) {
    var show = function (skill) {
      var hits = USED.filter(function (u) { return u.skills.indexOf(skill) > -1; });
      var html = '<p class="q">$ grep -i <b>"' + esc(skill) + '"</b> career.log</p>';
      if (!hits.length) html += '<p class="r none" style="animation-delay:.1s">no project lines; it’s in my toolkit all the same</p>';
      hits.forEach(function (h, i) {
        html += '<p class="r" style="animation-delay:' + (0.1 + i * 0.09).toFixed(2) + 's">' + h.when + ' <a href="' + h.href + '">' + h.svc + "</a></p>";
      });
      out.innerHTML = html;
    };
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        var on = c.getAttribute("aria-pressed") !== "true";
        chips.forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
        c.setAttribute("aria-pressed", String(on));
        if (on) show(c.textContent); else out.innerHTML = "";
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
