/* Voltholm: hero typed line and the contact form. No tracking, no third-party requests. */
(function () {
  'use strict';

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

  // Hero chart: sweeps a 24-hour cursor across the example day. Static (full chart) under reduced motion.
  var clip = document.getElementById('vh-chart-clip');
  var cursor = document.getElementById('vh-chart-cursor');
  if (clip && cursor && !reduce && window.requestAnimationFrame) {
    var level = [262.1, 267, 269.5, 271.3, 268.2, 255.9, 228.2, 200.5, 172.8, 151.2, 132.7, 132.7, 132.7, 132.7, 132.7,
      132.7, 132.7, 132.7, 132.7, 132.7, 132.7, 175.8, 219, 246.7, 262.1];
    var cLine = cursor.querySelector('line'), cDot = cursor.querySelector('circle'), cText = cursor.querySelector('text');
    var start = 0, SWEEP = 10000, HOLD = 3000;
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
      window.requestAnimationFrame(draw);
    };
    window.requestAnimationFrame(draw);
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
      })
      .catch(function () {
        say('error', 'We could not send your message. Please email ' + mailto + '.');
      })
      .then(function () { button.disabled = false; });
  });
})();
