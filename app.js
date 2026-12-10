/* Игра «Насколько вы креативны?» — логика. Тексты лежат в data/game.js */
(function () {
  "use strict";
  var G = window.GAME;
  var app = document.getElementById("app");
  var fx = document.getElementById("fx");
  var COLORS = ["#FFE34F", "#4CC2F0", "#FF74B8", "#A8DD3C", "#FFA53D", "#B58AE0"];

  /* ---------- помощники ---------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function screen() { app.innerHTML = ""; var s = el("div", "screen"); app.appendChild(s); window.scrollTo(0, 0); return s; }
  function button(text, cls, onclick) { var b = el("button", "btn" + (cls ? " " + cls : ""), esc(text)); b.type = "button"; b.onclick = onclick; return b; }
  function openSite() { window.open(G.site.url, "_blank", "noopener"); }
  function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
  function getRecord(key) { try { return +localStorage.getItem("kreativ:" + key) || 0; } catch (e) { return 0; } }
  function setRecord(key, v) { try { localStorage.setItem("kreativ:" + key, v); } catch (e) {} }
  function toast(t) { var d = el("div", "toast", esc(t)); document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2200); }

  function share() {
    var url = location.href.split("#")[0];
    if (navigator.share) { navigator.share({ title: G.title, text: G.share.text, url: url }).catch(function () {}); return; }
    var txt = G.share.text + " " + url;
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Ссылка скопирована"); }, function () { prompt("Скопируйте ссылку:", url); });
    else prompt("Скопируйте ссылку:", url);
  }

  function combo(text) {
    var c = el("div", "combo", esc(text)); fx.appendChild(c);
    setTimeout(function () { c.remove(); }, 1400);
  }
  function confetti(n) {
    for (var i = 0; i < n; i++) {
      var c = el("div", "confetti");
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = COLORS[i % COLORS.length];
      c.style.animationDuration = 1.8 + Math.random() * 1.8 + "s";
      c.style.animationDelay = Math.random() * .6 + "s";
      c.style.width = c.style.height = 10 + Math.random() * 10 + "px";
      fx.appendChild(c);
      (function (x) { setTimeout(function () { x.remove(); }, 4500); })(c);
    }
  }

  /* Порядок вариантов: перемешивается один раз и запоминается по ID вопроса */
  var orders = {};
  function orderFor(q) {
    if (!orders[q.id]) orders[q.id] = shuffle(q.options.map(function (_, i) { return i; }));
    return orders[q.id];
  }

  /*
    Один вопрос. Две попытки.
    Обработчик onDone(result) получает: { solved: верно с 1-й или 2-й попытки, first: верно с 1-й, missed: была ли ошибка }
    hooks.pause / hooks.resume — для таймера разминки.
  */
  function ask(box, q, hooks, onDone) {
    hooks = hooks || {};
    var multi = q.correct.length > 1;
    var attempt = 1, missed = false, chosen = [];
    var qd = el("div", "question", esc(q.q)); box.appendChild(qd);
    if (multi) box.appendChild(el("div", "multi-note", "Выберите " + (q.correct.length === 2 ? "два варианта" : q.correct.length + " варианта") + " и нажмите «Проверить»"));
    var list = el("div", "opts"); box.appendChild(list);
    var long = q.options.some(function (o) { return o.length > 60; });
    var btns = [];
    orderFor(q).forEach(function (idx) {
      var b = el("button", "opt" + (long ? " long" : ""), '<span class="dot"></span><span>' + esc(q.options[idx]) + "</span>");
      b.type = "button"; b.dataset.idx = idx;
      b.onclick = function () { pick(idx, b); };
      list.appendChild(b); btns.push(b);
    });
    var check = null;
    if (multi) {
      check = button("Проверить", "", function () { verify(chosen.slice()); });
      check.classList.add("next"); check.disabled = true; box.appendChild(check);
    }
    var fb = null;

    function pick(idx, b) {
      if (b.disabled) return;
      if (!multi) { verify([idx]); return; }
      var at = chosen.indexOf(idx);
      if (at >= 0) { chosen.splice(at, 1); b.classList.remove("sel"); }
      else { chosen.push(idx); b.classList.add("sel"); }
      check.disabled = chosen.length === 0;
    }
    function isRight(sel) {
      return sel.length === q.correct.length && q.correct.every(function (c) { return sel.indexOf(c) >= 0; });
    }
    function say(cls, title, text) {
      if (fb) fb.remove();
      fb = el("div", "feedback " + cls, "<b>" + esc(title) + "</b>" + esc(text));
      ((check && check.isConnected) ? check : list).insertAdjacentElement("afterend", fb);
    }
    function lock() { btns.forEach(function (b) { b.disabled = true; }); if (check) check.remove(); }

    function verify(sel) {
      if (isRight(sel)) {
        btns.forEach(function (b) { if (sel.indexOf(+b.dataset.idx) >= 0) { b.classList.remove("sel"); b.classList.add("ok"); } });
        lock(); hooks.pause && hooks.pause();
        say("good", attempt === 1 ? "Верно!" : "Верно со второй попытки", q.explain);
        finish({ solved: true, first: attempt === 1, missed: missed });
        return;
      }
      missed = true; buzz(60);
      btns.forEach(function (b) {
        if (sel.indexOf(+b.dataset.idx) >= 0) {
          b.classList.remove("sel"); b.classList.add("bad");
          if (!multi) b.disabled = true;
          (function (x) { setTimeout(function () { x.classList.remove("bad"); if (!multi) x.classList.add("gone"); }, 950); })(b);
        }
      });
      hooks.onMiss && hooks.onMiss();
      if (attempt === 1) {
        attempt = 2; chosen = []; if (check) check.disabled = true;
        say("hint", "Подсказка", q.hint);
        return;
      }
      lock(); hooks.pause && hooks.pause();
      btns.forEach(function (b) { if (q.correct.indexOf(+b.dataset.idx) >= 0) b.classList.add("show"); });
      say("miss", "Правильный ответ отмечен", q.explain);
      finish({ solved: false, first: false, missed: true });
    }
    function finish(r) { setTimeout(function () { onDone(r, fb); }, 60); }
  }

  /* ---------- главный экран ---------- */
  function menu() {
    stopTimer();
    var s = screen();
    var top = el("div", "top");
    top.appendChild(el("div", "kicker", esc(G.kicker)));
    var logo = el("img", "logo"); logo.src = "img/logo-small.png"; logo.alt = "Школа практической фасилитации";
    top.appendChild(logo); s.appendChild(top);

    var hero = el("div", "hero");
    hero.innerHTML = '<h1>Насколько вы <span class="mark">креативны?</span></h1><p class="lead">' + esc(G.subtitle) + "</p>";
    s.appendChild(hero);

    var board = el("div", "board");
    var notes = ["QStorming", "SCAMPER", "ТРИЗ", "Брейнрайтинг", "Премортем", "Kill the Idea"];
    var pos = [[0, 4, -5], [34, 0, 3], [67, 8, -2], [2, 84, 4], [35, 80, -3], [68, 88, 2]];
    notes.forEach(function (n, i) {
      var d = el("div", "note", esc(n));
      d.style.left = pos[i][0] + "%"; d.style.top = pos[i][1] + "px";
      d.style.background = COLORS[i]; d.style.transform = "rotate(" + pos[i][2] + "deg)";
      d.style.animationDelay = (i * .4) + "s";
      board.appendChild(d);
    });
    s.appendChild(board);

    var btns = el("div", "btns");
    btns.appendChild(button(G.warmup.name, "", warmup));
    btns.appendChild(button("Короткие кейсы", "ghost", casesMenu));
    btns.appendChild(button(G.site.button, "ghost", openSite));
    s.appendChild(btns);
    var note = el("p", "site-note", esc(G.warmup.about));
    s.appendChild(note);
  }

  /* ---------- таймер разминки ---------- */
  var timer = null;
  function stopTimer() { if (timer) { clearInterval(timer.id); timer = null; } }

  /* ---------- разминка ---------- */
  function warmup() {
    orders = {};
    var deck = shuffle(G.cards).slice(0, G.warmup.count);
    var st = { i: 0, answered: 0, score: 0, right: 0, streak: 0, bonus: 0, left: G.warmup.seconds, running: false, over: false };
    stopTimer();
    timer = { id: setInterval(tick, 250), last: Date.now() };
    var timeEl, barEl, scoreEl;

    function tick() {
      var now = Date.now(), dt = (now - timer.last) / 1000; timer.last = now;
      if (!st.running || st.over) return;
      st.left = Math.max(0, st.left - dt);
      paintTime();
      if (st.left <= 0) { st.over = true; stopTimer(); setTimeout(function () { result("warmup"); }, 400); }
    }
    function paintTime() {
      if (!timeEl) return;
      var sec = Math.ceil(st.left);
      timeEl.textContent = sec;
      timeEl.classList.toggle("low", sec <= 15);
      barEl.firstChild.style.width = (st.left / G.warmup.seconds * 100) + "%";
      barEl.classList.toggle("low", sec <= 15);
    }
    function bump() { scoreEl.textContent = st.score; scoreEl.classList.remove("pop"); void scoreEl.offsetWidth; scoreEl.classList.add("pop"); }

    function card() {
      if (st.over) return;
      if (st.i >= deck.length) { st.over = true; stopTimer(); result("warmup"); return; }
      var c = deck[st.i];
      var s = screen();
      var top = el("div", "top");
      var back = el("button", "back", "← В меню"); back.onclick = menu; top.appendChild(back);
      top.appendChild(el("div", "kicker", "Карточка " + (st.i + 1) + " из " + deck.length));
      s.appendChild(top);
      var hud = el("div", "hud");
      scoreEl = el("div", "score", st.score); hud.appendChild(scoreEl);
      timeEl = el("div", "time"); hud.appendChild(timeEl);
      s.appendChild(hud);
      barEl = el("div", "bar", "<i></i>"); s.appendChild(barEl);
      paintTime();
      var stk = el("div", "sticker", '<div class="tag">Ситуация</div><div class="sit">' + esc(c.situation) + "</div>");
      s.appendChild(stk);
      st.running = true; timer.last = Date.now();
      ask(s, c, {
        pause: function () { st.running = false; },
        onMiss: function () { st.streak = 0; }
      }, function (r, fb) {
        if (st.over) return;
        st.answered++;
        if (r.solved) { st.score++; st.right++; }
        if (r.first) {
          st.streak++;
          if (st.streak === 3) { st.score++; st.bonus++; st.streak = 0; combo("Серия ×3 · +1 бонус"); confetti(18); }
        }
        bump();
        var next = button(st.i + 1 < deck.length ? "Дальше" : "Итог", "next", function () { st.i++; card(); });
        s.appendChild(next);
      });
    }
    st.max = G.warmup.count + Math.floor(G.warmup.count / 3);
    current = st;
    card();
  }

  /* ---------- список кейсов ---------- */
  function casesMenu() {
    stopTimer();
    var s = screen();
    var top = el("div", "top");
    var back = el("button", "back", "← В меню"); back.onclick = menu; top.appendChild(back);
    top.appendChild(el("div", "kicker", "Короткие кейсы"));
    s.appendChild(top);
    s.appendChild(el("div", "h2", "Выберите кейс"));
    s.appendChild(el("p", "sub", esc(G.cases_about)));
    var list = el("div", "cases");
    G.cases.forEach(function (c) {
      var rec = getRecord("case:" + c.id);
      var b = el("button", "case", "<h3>" + esc(c.title) + "</h3><span>" + c.screens.length + " экрана" + (rec ? " · ваш лучший результат " + rec + " из " + c.screens.length : "") + "</span>");
      b.type = "button"; b.style.setProperty("--c", c.color);
      b.onclick = function () { playCase(c); };
      list.appendChild(b);
    });
    s.appendChild(list);
    var btns = el("div", "btns");
    btns.appendChild(button(G.site.button, "ghost", openSite));
    s.appendChild(btns);
  }

  /* ---------- кейс ---------- */
  var current = null;
  function playCase(c) {
    stopTimer();
    orders = {};
    var st = { c: c, n: 0, score: 0, max: c.screens.length };
    current = st;
    var scoreEl;

    function screenN() {
      var sc = c.screens[st.n];
      var s = screen();
      var top = el("div", "top");
      var back = el("button", "back", "← К кейсам"); back.onclick = casesMenu; top.appendChild(back);
      top.appendChild(el("div", "kicker", "Экран " + (st.n + 1) + " из " + c.screens.length));
      s.appendChild(top);
      var hud = el("div", "hud");
      scoreEl = el("div", "score", st.score); hud.appendChild(scoreEl);
      hud.appendChild(el("div", "kicker", esc(c.title)));
      s.appendChild(hud);
      var steps = el("div", "steps");
      c.screens.forEach(function (_, i) { steps.appendChild(el("span", i < st.n ? "done" : i === st.n ? "now" : "")); });
      s.appendChild(steps);
      s.appendChild(el("div", "sticker", '<div class="tag">Ситуация</div><div class="sit">' + esc(sc.situation) + "</div>"));
      var allOk = true, qi = 0;
      var area = el("div"); s.appendChild(area);

      function nextQ() {
        var q = sc.questions[qi];
        var box = el("div"); area.appendChild(box);
        if (qi > 0) box.scrollIntoView({ behavior: "smooth", block: "start" });
        ask(box, q, {}, function (r) {
          if (!r.solved) allOk = false;
          qi++;
          if (qi < sc.questions.length) {
            var b = button("Следующий вопрос", "next", function () { b.remove(); nextQ(); });
            box.appendChild(b);
            return;
          }
          if (allOk) {
            st.score++; scoreEl.textContent = st.score; scoreEl.classList.add("pop");
            if (sc.questions.length > 1) combo("Экран пройден · +1");
          }
          if (sc.reveal) {
            var rv = el("div", "sticker reveal", '<div class="tag">Открылись новые данные</div><div class="sit">' + esc(sc.reveal) + "</div>");
            rv.style.marginTop = "20px"; box.appendChild(rv);
          }
          var last = st.n + 1 >= c.screens.length;
          box.appendChild(button(last ? "Итог" : "Дальше", "next", function () {
            if (last) result("case"); else { st.n++; screenN(); }
          }));
        });
      }
      nextQ();
    }
    screenN();
  }

  /* ---------- итог ---------- */
  function rankFor(pct) {
    var r = G.ranks[0];
    G.ranks.forEach(function (x) { if (pct >= x.from) r = x; });
    return r;
  }

  function result(mode) {
    stopTimer();
    var st = current;
    var key = mode === "warmup" ? "warmup" : "case:" + st.c.id;
    var pct = st.max ? Math.round(st.score / st.max * 100) : 0;
    var rank = rankFor(pct);
    var prev = getRecord(key);
    var isRecord = st.score > prev;
    if (isRecord) setRecord(key, st.score);

    var s = screen();
    var top = el("div", "top");
    top.appendChild(el("div", "kicker", mode === "warmup" ? "Разминка" : esc(st.c.title)));
    var logo = el("img", "logo"); logo.src = "img/logo-small.png"; logo.alt = ""; top.appendChild(logo);
    s.appendChild(top);

    var detail = mode === "warmup"
      ? (st.answered ? "Верно " + st.right + " из " + st.answered + "." : "Ни одной карточки не решено.") + (st.bonus ? " Бонусов за серии: " + st.bonus + "." : " Серия из трёх верных с первой попытки даёт бонус.") + (st.left <= 0 ? " Время вышло." : "")
      : "Экранов пройдено без ошибок до конца: " + st.score + " из " + st.max + ".";
    var res = el("div", "result",
      '<div class="kicker">Ваш результат</div>' +
      '<div class="big">' + st.score + " <small>из " + st.max + "</small></div>" +
      '<span class="rank">' + esc(rank.name) + "</span>" +
      "<p>" + esc(rank.text) + "</p><p>" + esc(detail) + "</p>");
    s.appendChild(res);

    var btns = el("div", "btns");
    btns.style.marginTop = "0";
    btns.appendChild(button("Сыграть ещё", "", function () { mode === "warmup" ? warmup() : playCase(st.c); }));
    btns.appendChild(button(mode === "warmup" ? "В меню" : "К кейсам", "ghost", mode === "warmup" ? menu : casesMenu));
    btns.appendChild(button(G.site.button, "ghost", openSite));
    btns.appendChild(button(G.share.button, "ghost", share));
    s.appendChild(btns);

    var rec = el("div", "record");
    rec.innerHTML = isRecord
      ? "<b>Новый рекорд!</b><span>" + (prev ? "Прошлый лучший результат — " + prev + "." : "Это ваш первый результат здесь.") + "</span>"
      : "<b>Ваш рекорд — " + prev + "</b><span>" + (prev - st.score ? "До него " + (prev - st.score) + " " + plural(prev - st.score) + "." : "Вы его повторили.") + "</span>";
    s.appendChild(rec);

    var cta = el("div", "cta", "<p>" + esc(G.site.note) + "</p>");
    var a = el("a", null, "facilitation.kz →"); a.href = G.site.url; a.target = "_blank"; a.rel = "noopener"; a.style.color = "var(--link)"; a.style.fontWeight = "700";
    cta.appendChild(a);
    s.appendChild(cta);

    confetti(pct >= 70 ? 60 : 24);
  }
  function plural(n) { var m = n % 10, h = n % 100; if (m === 1 && h !== 11) return "очко"; if (m >= 2 && m <= 4 && (h < 12 || h > 14)) return "очка"; return "очков"; }

  menu();
})();
