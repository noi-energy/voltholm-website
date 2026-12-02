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
      interest: value('interest'), message: value('message'), page: location.href.slice(0, 1000)
    };
    if (!endpoint) {
      var body = 'Name: ' + data.name + '\nCompany: ' + data.company + '\nRole: ' + data.role +
        '\nEmail: ' + data.email + '\nNeed: ' + data.interest + '\n\n' + data.message;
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
