/* Voltholm: hero typed line and the contact form. No tracking, no third-party requests. */
(function () {
  'use strict';

  // Header menu button on narrow screens. Without this script the menu stays visible.
  var header = document.getElementById('vh-header');
  var menuBtn = header && header.querySelector('.vh-menubtn');
  if (menuBtn) {
    header.classList.add('vh-js');
    menuBtn.hidden = false;
    var setMenu = function (open) {
      header.classList.toggle('vh-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.querySelector('.vh-sr').textContent = open ? 'Close menu' : 'Menu';
    };
    menuBtn.addEventListener('click', function () { setMenu(!header.classList.contains('vh-open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('vh-open')) { setMenu(false); menuBtn.focus(); }
    });
    Array.prototype.forEach.call(header.querySelectorAll('.vh-navlink'), function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
  }

  // Rotating line in the hero. Static under reduced motion.
  var typed = document.getElementById('vh-typed');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typed && !reduce) {
    var phrases = [];
    try { phrases = JSON.parse(typed.getAttribute('data-phrases') || '[]'); } catch (e) { phrases = []; }
    if (phrases.length > 1) {
      var i = 0, n = phrases[0].length, dir = -1, hold = 28;
      setInterval(function () {
        if (document.hidden) { return; }
        if (hold > 0) { hold -= 1; return; }
        n += dir;
        var p = phrases[i];
        if (n <= 0) { n = 0; dir = 1; i = (i + 1) % phrases.length; p = phrases[i]; }
        if (n >= p.length) { n = p.length; dir = -1; hold = 28; }
        typed.textContent = p.slice(0, n);
      }, 55);
    }
  }

  // Shared pause control: every .vh-anim button pauses or resumes all motion on the page.
  var root = document.querySelector('.vh-root');
  var pauseHooks = [];
  var isPaused = function () { return !!(root && root.classList.contains('vh-still')); };
  var animBtns = document.querySelectorAll('.vh-anim');
  if (!reduce && root) {
    Array.prototype.forEach.call(animBtns, function (btn) {
      btn.hidden = false;
      btn.addEventListener('click', function () {
        var paused = !isPaused();
        root.classList.toggle('vh-still', paused);
        Array.prototype.forEach.call(animBtns, function (b) {
          b.setAttribute('aria-pressed', paused ? 'true' : 'false');
          b.textContent = paused ? 'Play animation' : 'Pause animation';
        });
        pauseHooks.forEach(function (fn) { fn(paused); });
      });
    });
  }

  // Scroll reveals. Skipped under reduced motion and where IntersectionObserver is missing.
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('vh-motion');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('vh-seen'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    Array.prototype.forEach.call(document.querySelectorAll('.vh-rv'), function (el) { io.observe(el); });
  }

  // Illustrated scenes: overnight the battery charges, at the peak it covers the building. Static under reduced motion.
  Array.prototype.forEach.call(document.querySelectorAll('.vh-scene2'), function (sc) {
    if (reduce) { return; }
    var cells = sc.querySelectorAll('.vh-cell');
    var level = 2, phase = 'night', tick = 0;
    var paint = function () {
      for (var i = 0; i < cells.length; i += 1) { cells[i].classList.toggle('on', i < level); }
    };
    sc.classList.add('vh-live');
    sc.setAttribute('data-phase', phase);
    paint();
    setInterval(function () {
      if (document.hidden || isPaused()) { return; }
      tick += 1;
      if (phase === 'night') { if (level < cells.length) { level += 1; } } else if (level > 1) { level -= 1; }
      if (tick >= 6) { tick = 0; phase = phase === 'night' ? 'peak' : 'night'; sc.setAttribute('data-phase', phase); }
      paint();
    }, 1000);
  });

  // Day chart: sweeps a 24-hour cursor across the example day once it scrolls into view, three times.
  // Static (full chart) under reduced motion or when paused.
  var clip = document.getElementById('vh-chart-clip');
  var cursor = document.getElementById('vh-chart-cursor');
  if (clip && cursor && !reduce && window.requestAnimationFrame) {
    var level = [262.1, 267, 269.5, 271.3, 268.2, 255.9, 228.2, 200.5, 172.8, 151.2, 132.7, 132.7, 132.7, 132.7, 132.7,
      132.7, 132.7, 132.7, 132.7, 132.7, 132.7, 175.8, 219, 246.7, 262.1];
    var cLine = cursor.querySelector('line'), cDot = cursor.querySelector('circle'), cText = cursor.querySelector('text');
    var start = 0, SWEEP = 10000, HOLD = 3000, running = false, frame = 0;
    var stopChart = function () {
      running = false;
      if (frame) { window.cancelAnimationFrame(frame); }
      clip.setAttribute('width', '848');
      cursor.setAttribute('opacity', '0');
    };
    var draw = function (now) {
      if (!start) { start = now; }
      var t = (now - start) % (SWEEP + HOLD);
      var f = Math.min(t / SWEEP, 1);
      var x = 56 + 848 * f, h = f * 24, k = Math.min(Math.floor(h), 23);
      var hour = Math.floor(h) % 24;
      clip.setAttribute('width', (848 * f).toFixed(1));
      cLine.setAttribute('x1', x.toFixed(1)); cLine.setAttribute('x2', x.toFixed(1));
      cDot.setAttribute('cx', x.toFixed(1));
      cDot.setAttribute('cy', (level[k] + (level[k + 1] - level[k]) * (h - k)).toFixed(1));
      cText.setAttribute('x', Math.max(70, Math.min(890, x)).toFixed(1));
      cText.textContent = (hour % 12 || 12) + (hour < 12 ? ' AM' : ' PM');
      cursor.setAttribute('opacity', f < 1 ? '1' : '0');
      if (now - start >= 3 * (SWEEP + HOLD) - HOLD) { stopChart(); return; }
      if (running) { frame = window.requestAnimationFrame(draw); }
    };
    var startChart = function () {
      if (running || isPaused()) { return; }
      running = true; start = 0; frame = window.requestAnimationFrame(draw);
    };
    pauseHooks.push(function (paused) { if (paused) { stopChart(); } else { startChart(); } });
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { cio.disconnect(); startChart(); }
      }, { threshold: 0.35 });
      cio.observe(clip.ownerSVGElement);
    } else { startChart(); }
  }

  // Savings calculator: runs in the browser on the visitor's own numbers. Nothing is sent
  // unless they press "Send these numbers", which hands a summary to the estimate form.
  var calc = document.getElementById('vh-calc');
  if (calc) {
    var $ = function (id) { return document.getElementById(id); };
    var money = function (n, cents) {
      return '$' + n.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    };
    var kw = function (n) { return n.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' kW'; };
    var read = function (id) {
      var raw = String($(id).value || '').replace(/[$,\s]/g, '');
      if (raw === '') { return null; }
      var n = Number(raw);
      return isFinite(n) && n >= 0 ? n : NaN;
    };
    var summary = '';
    var run = function () {
      var peak = read('c-peak'), rate = read('c-rate'), cut = read('c-cut'), months = read('c-months');
      var vpp = read('c-vpp'), vppkw = read('c-vppkw');
      var bad = [peak, rate, cut, months, vpp, vppkw].some(function (v) { return v !== null && isNaN(v); });
      ['c-peak', 'c-rate', 'c-cut', 'c-months', 'c-vpp', 'c-vppkw'].forEach(function (id) {
        if (isNaN(read(id))) { $(id).setAttribute('aria-invalid', 'true'); } else { $(id).removeAttribute('aria-invalid'); }
      });
      var ready = !bad && peak > 0 && rate > 0 && cut > 0;
      $('vh-calc-empty').hidden = ready;
      $('vh-calc-res').hidden = !ready;
      if (!ready) {
        $('vh-calc-empty').textContent = bad
          ? 'Use numbers only, such as 420 or 18.50.'
          : 'Enter your peak demand, demand charge and peak reduction to see the estimate.';
        return;
      }
      if (months === null || months === 0) { months = 12; }
      months = Math.min(months, 12);
      var warn = '';
      if (cut > peak) { warn = 'Peak reduction is larger than your peak, so the estimate uses your full peak of ' + kw(peak) + '.'; cut = peak; }
      var after = peak - cut;
      var nowMonth = peak * rate, afterMonth = after * rate, saveMonth = cut * rate;
      var saveYear = saveMonth * months;
      var useVpp = vpp !== null && vpp > 0;
      var enrolled = useVpp ? (vppkw !== null && vppkw > 0 ? vppkw : cut) : 0;
      var vppYear = enrolled * (useVpp ? vpp : 0);
      var total = saveYear + vppYear;
      $('r-total').textContent = money(total);
      $('r-now').textContent = money(nowMonth) + ' a month';
      $('r-after').textContent = money(afterMonth) + ' a month';
      $('r-dc').textContent = money(saveYear) + ' a year';
      $('r-vpp-row').hidden = !useVpp;
      $('r-vpp').textContent = money(vppYear) + ' a year';
      $('b-new').style.width = (peak ? (after / peak) * 100 : 0).toFixed(1) + '%';
      $('t-now').textContent = kw(peak);
      $('t-new').textContent = kw(after);
      var lines = [
        kw(peak) + ' × ' + money(rate, true) + ' = ' + money(nowMonth) + ' demand charge a month today',
        kw(cut) + ' × ' + money(rate, true) + ' × ' + months + ' months = ' + money(saveYear) + ' a year'
      ];
      if (useVpp) { lines.push(kw(enrolled) + ' × ' + money(vpp, true) + ' = ' + money(vppYear) + ' VPP payments a year'); }
      if (useVpp) { lines.push(money(saveYear) + ' + ' + money(vppYear) + ' = ' + money(total) + ' a year'); }
      var ol = $('r-math');
      ol.textContent = '';
      lines.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ol.appendChild(li); });
      $('r-warn').hidden = !warn;
      $('r-warn').textContent = warn;
      var type = (calc.querySelector('input[name="type"]:checked') || {}).value || '';
      summary = 'Calculator estimate (my inputs):\nBuilding type: ' + type + '\nPeak demand: ' + kw(peak) +
        '\nDemand charge: ' + money(rate, true) + ' per kW per month\nPeak reduction: ' + kw(cut) +
        '\nMonths per year: ' + months + (useVpp ? '\nVPP payment: ' + money(vpp, true) + ' per kW per year on ' + kw(enrolled) : '') +
        '\nEstimated value: ' + money(total) + ' a year';
      calc.setAttribute('data-type', type);
    };
    calc.addEventListener('input', run);
    calc.addEventListener('change', run);
    calc.addEventListener('submit', function (e) { e.preventDefault(); });
    $('vh-calc-send').addEventListener('click', function () {
      try { sessionStorage.setItem('vh-calc', JSON.stringify({ type: calc.getAttribute('data-type') || '', text: summary })); } catch (e) { /* storage blocked: the form still opens */ }
      location.href = '/estimate/';
    });
    run();
  }

  // Ambient clips do not play under reduced motion.
  if (reduce) {
    Array.prototype.forEach.call(document.querySelectorAll('video.vh-ambient'), function (v) {
      v.removeAttribute('autoplay'); v.pause();
    });
  }

  // Utility page: one feeder, four sites, a fleet that charges overnight and discharges at the peak.
  var feeder = document.getElementById('vh-feeder');
  if (feeder) {
    var NS = 'http://www.w3.org/2000/svg';
    var el = function (tag, attrs, parent) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) { n.setAttribute(k, attrs[k]); }
      if (parent) { parent.appendChild(n); }
      return n;
    };
    var wire = document.getElementById('vh-fwire');
    var wlen = wire.getTotalLength();
    var batts = document.getElementById('vh-batts');
    var wp = document.getElementById('vh-wpulses');
    var siteX = [380, 630, 868, 1094];
    var BT = 322, BH = 56, TOPY = 152;
    var sites = siteX.map(function (x) {
      var g = el('g', {}, batts);
      el('line', { x1: x, y1: TOPY, x2: x, y2: BT, stroke: '#F4EFE6', 'stroke-width': 1, 'stroke-dasharray': '3 5', 'stroke-opacity': 0.6 }, g);
      el('rect', { x: x - 18, y: BT, width: 36, height: BH, rx: 6, fill: '#1A1714', stroke: '#F4EFE6', 'stroke-width': 2 }, g);
      el('rect', { x: x - 6, y: BT - 5, width: 12, height: 5, rx: 1.5, fill: '#F4EFE6' }, g);
      var lvl = el('rect', { x: x - 12, y: BT + 6, width: 24, height: BH - 12, rx: 2, fill: '#FF4900' }, g);
      var dots = [0, 1, 2].map(function () { return el('circle', { r: 4, fill: '#FF4900', cx: x, cy: TOPY, opacity: 0 }, g); });
      return { x: x, lvl: lvl, dots: dots };
    });
    var pulses = [0, 1, 2, 3, 4].map(function () { return el('circle', { r: 4.5, fill: '#FF4900', opacity: 0 }, wp); });
    var clock = document.getElementById('vh-fclock'), stat = document.getElementById('vh-fstat'), sub = document.getElementById('vh-fsub');
    var gfill = document.getElementById('vh-gfill'), gstate = document.getElementById('vh-gstate');
    var chips = feeder.querySelectorAll('[data-jump]');
    var play = document.getElementById('vh-fplay');
    var lerp = function (a, b, f) { return a + (b - a) * Math.max(0, Math.min(1, f)); };
    var ease = function (f) { f = Math.max(0, Math.min(1, f)); return f * f * (3 - 2 * f); };
    var hourLabel = function (h) { h = Math.floor(((h % 24) + 24) % 24); return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); };
    var CYCLE = 18000;

    // p runs 0..1 through one day. Returns everything the frame needs.
    var stateAt = function (p) {
      if (p < 0.38) {            // overnight: charge
        var f = p / 0.38;
        return { phase: 0, hour: lerp(23, 30, f), level: lerp(0.18, 1, ease(f)), load: 0.34, flow: 1,
          stat: 'OFF-PEAK', sub: 'FLEET CHARGING FROM SPARE CAPACITY', g: 'BELOW LIMIT' };
      }
      if (p < 0.56) {            // day: load climbs
        var f2 = (p - 0.38) / 0.18;
        return { phase: 1, hour: lerp(10, 16.9, f2), level: 1, load: lerp(0.34, 0.97, ease(f2)), flow: 0,
          stat: 'LOAD RISING', sub: f2 > 0.7 ? 'FEEDER NEAR ITS LIMIT' : 'BATTERIES FULL AND STANDING BY', g: f2 > 0.7 ? 'NEAR LIMIT' : 'RISING' };
      }
      if (p < 0.9) {             // peak: dispatch
        var f3 = (p - 0.56) / 0.34;
        return { phase: 2, hour: lerp(17, 21.9, f3), level: lerp(1, 0.18, ease(f3)), load: lerp(0.97, 0.74, ease(f3 * 4)), flow: -1,
          stat: 'PEAK EVENT', sub: f3 < 0.18 ? 'UTILITY DISPATCHES THE FLEET' : 'BATTERIES SERVE THEIR BUILDINGS', g: 'HELD UNDER LIMIT' };
      }
      var f4 = (p - 0.9) / 0.1; // evening wind-down
      return { phase: 3, hour: lerp(22, 23, f4), level: 0.18, load: lerp(0.74, 0.34, ease(f4)), flow: 0,
        stat: 'PEAK PASSED', sub: 'METERED RESULTS SENT TO THE UTILITY', g: 'BELOW LIMIT' };
    };

    var render = function (p, now) {
      var s = stateAt(p);
      feeder.setAttribute('data-phase', ['charge', 'rising', 'peak', 'after'][s.phase]);
      clock.textContent = hourLabel(s.hour);
      stat.textContent = s.stat; sub.textContent = s.sub; gstate.textContent = s.g;
      gfill.setAttribute('width', (360 * s.load).toFixed(1));
      gfill.setAttribute('fill', s.load > 0.85 ? '#FF4900' : (s.phase === 2 ? '#F8C9B4' : '#ADA392'));
      wire.style.stroke = s.load > 0.85 ? '#FF4900' : '';
      var inner = BH - 12;
      sites.forEach(function (st, i) {
        var h = inner * s.level;
        st.lvl.setAttribute('height', h.toFixed(1));
        st.lvl.setAttribute('y', (BT + 6 + inner - h).toFixed(1));
        st.dots.forEach(function (d, j) {
          if (!s.flow) { d.setAttribute('opacity', 0); return; }
          var t = ((now / 1400) + j / 3 + i * 0.13) % 1;
          if (s.flow < 0) { t = 1 - t; }
          d.setAttribute('cy', (TOPY + (BT - TOPY) * t).toFixed(1));
          d.setAttribute('opacity', (Math.sin(Math.PI * t) * 0.95).toFixed(2));
        });
      });
      pulses.forEach(function (d, k) {
        if (s.phase === 2 || s.phase === 3) { d.setAttribute('opacity', 0); return; }
        var t = ((now / 5200) + k / pulses.length) % 1;
        var pt = wire.getPointAtLength(wlen * t);
        d.setAttribute('cx', pt.x.toFixed(1)); d.setAttribute('cy', pt.y.toFixed(1));
        d.setAttribute('opacity', s.phase === 1 ? 1 : 0.85);
      });
      for (var c = 0; c < chips.length; c++) {
        var on = (s.phase === 0 && c === 0) || (s.phase === 1 && c === 1) || (s.phase >= 2 && c === 2);
        chips[c].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    };

    var running = !reduce, offset = 0, pausedAt = reduce ? 0.7 : 0, last = 0;
    var frame = function (now) {
      last = now;
      var p = running ? ((now - offset) % CYCLE) / CYCLE : pausedAt;
      render(p, running ? now : 600);
      if (running) { window.requestAnimationFrame(frame); }
    };
    var setPlay = function (on) {
      running = on;
      play.textContent = on ? 'Pause' : 'Play';
      play.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) { offset = performance.now() - pausedAt * CYCLE; window.requestAnimationFrame(frame); }
      else { frame(last); }
    };
    play.addEventListener('click', function () {
      if (running) { pausedAt = ((performance.now() - offset) % CYCLE) / CYCLE; }
      setPlay(!running);
    });
    for (var c2 = 0; c2 < chips.length; c2++) {
      chips[c2].addEventListener('click', function () {
        var j = parseFloat(this.getAttribute('data-jump'));
        pausedAt = j + (j === 0 ? 0.3 : j < 0.5 ? 0.12 : 0.12);
        if (running) { offset = performance.now() - pausedAt * CYCLE; } else { frame(last); }
      });
    }
    if (reduce) { play.textContent = 'Play'; play.setAttribute('aria-pressed', 'false'); }
    // Pause off-screen to save battery.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting && running) { pausedAt = ((performance.now() - offset) % CYCLE) / CYCLE; running = false; feeder._auto = true; }
          else if (e.isIntersecting && feeder._auto) { feeder._auto = false; setPlay(true); }
        });
      }).observe(feeder);
    }
    window.requestAnimationFrame(frame);
  }

  // Contact form: posts JSON to data-endpoint, or opens the visitor's email app when none is set.
  var form = document.querySelector('form.vh-lead');
  if (!form) { return; }
  var status = form.querySelector('.vh-status');
  var button = form.querySelector('button[type="submit"]');
  var mailto = form.getAttribute('data-mailto') || '';

  // Prefill from the savings calculator, if the visitor came from it.
  try {
    var carried = JSON.parse(sessionStorage.getItem('vh-calc') || 'null');
    if (carried && carried.text) {
      if (form.elements.message && !form.elements.message.value) { form.elements.message.value = carried.text; }
      if (carried.type && form.elements.interest) { form.elements.interest.value = carried.type; }
      sessionStorage.removeItem('vh-calc');
    }
  } catch (e) { /* storage blocked: nothing to prefill */ }

  // Prefill from a link such as /estimate/?interest=utility.
  if (/[?&]interest=utility\b/.test(location.search) && form.elements.interest) {
    form.elements.interest.value = 'Utility grid services';
  }

  function say(kind, text) {
    status.setAttribute('data-kind', kind);
    status.textContent = text;
  }
  function value(name) {
    var el = form.elements[name];
    return el ? String(el.value || '').trim() : '';
  }
  function check() {
    var first = null;
    ['name', 'email', 'company'].forEach(function (name) {
      var el = form.elements[name];
      var bad = !value(name) || (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value(name)));
      if (bad) { el.setAttribute('aria-invalid', 'true'); first = first || el; }
      else { el.removeAttribute('aria-invalid'); }
    });
    return first;
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var endpoint = form.getAttribute('data-endpoint') || '';
    var bad = check();
    if (bad) {
      say('error', 'Please fill in your name, work email and company.');
      bad.focus();
      return;
    }
    // Honeypot: a filled hidden field gets a quiet success and sends nothing.
    if (value('website')) { say('ok', 'Thank you. Your message is on its way.'); form.reset(); return; }
    var data = {
      name: value('name'), email: value('email'), company: value('company'), role: value('role'),
      address: value('address'), interest: value('interest'), message: value('message'), page: location.href.slice(0, 1000)
    };
    // Optional quick-estimate fields ride along in the message, so the leads service needs no change.
    var extra = [];
    if (value('utility')) { extra.push('Electric utility: ' + value('utility')); }
    if (value('bill')) { extra.push('Typical monthly electric bill: ' + value('bill')); }
    if (extra.length) { data.message = extra.join('\n') + (data.message ? '\n\n' + data.message : ''); }
    if (!endpoint) {
      var body = 'Name: ' + data.name + '\nCompany: ' + data.company + '\nRole: ' + data.role +
        '\nEmail: ' + data.email + '\nProperty address: ' + data.address + '\nNeed: ' + data.interest + '\n\n' + data.message;
      location.href = 'mailto:' + mailto + '?subject=' + encodeURIComponent('Voltholm quote request from ' + data.company) +
        '&body=' + encodeURIComponent(body);
      say('ok', 'Your email app should open with the message. If it does not, email ' + mailto + '.');
      return;
    }
    button.disabled = true;
    say('', 'Sending...');
    fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (res) {
        if (!res.ok) { throw new Error('status ' + res.status); }
        form.reset();
        say('ok', 'Thank you. Your message reached the Voltholm team.');
        // Count the lead in Google Analytics; no form values are sent.
        if (window.gtag) { gtag('event', 'generate_lead'); }
      })
      .catch(function () {
        say('error', 'We could not send your message. Please email ' + mailto + '.');
      })
      .then(function () { button.disabled = false; });
  });
})();
