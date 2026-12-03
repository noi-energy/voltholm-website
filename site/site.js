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
