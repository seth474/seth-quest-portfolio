(function () {
  var KEY = 'truckhouse-67-choices';
  var state = { layout: '', offroad: '', cabinets: '', color: '' };
  var stored = true;

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      stored = true;
    } catch (err) {
      stored = false;
    }
  }

  function buttonFor(group, value) {
    var buttons = group.querySelectorAll('[data-value]');
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].getAttribute('data-value') === value) return buttons[i];
    }
    return null;
  }

  function noteFor(nameText) {
    if (!nameText) return 'Nothing selected yet. Your choice stays on this browser.';
    if (!stored) return 'Selected: ' + nameText + '. This browser did not store it.';
    return 'Saved on this browser: ' + nameText + '.';
  }

  function stateFromDom() {
    var next = { layout: '', offroad: '', cabinets: '', color: '' };
    var groups = document.querySelectorAll('[data-choice]');
    for (var i = 0; i < groups.length; i++) {
      var name = groups[i].getAttribute('data-choice');
      if (!Object.prototype.hasOwnProperty.call(next, name)) continue;
      var on = groups[i].querySelector('[aria-checked="true"]');
      next[name] = on ? on.getAttribute('data-value') : '';
    }
    return next;
  }

  function render() {
    var groups = document.querySelectorAll('[data-choice]');
    for (var i = 0; i < groups.length; i++) {
      var group = groups[i];
      var name = group.getAttribute('data-choice');
      var value = state[name] || '';
      if (value && !buttonFor(group, value)) value = '';
      state[name] = value;
      var chosen = '';
      var buttons = group.querySelectorAll('[data-value]');
      for (var b = 0; b < buttons.length; b++) {
        var on = buttons[b].getAttribute('data-value') === value;
        buttons[b].setAttribute('aria-checked', on ? 'true' : 'false');
        if (on) {
          var label = buttons[b].querySelector('.choice-name');
          chosen = label ? label.textContent : '';
        }
      }
      var note = group.querySelector('[data-save-note]');
      if (note) note.textContent = noteFor(chosen);
      var spec = document.querySelector('[data-spec="' + name + '"]');
      if (!spec) continue;
      if (value) {
        var active = buttonFor(group, value);
        spec.textContent = active ? active.getAttribute('data-short') : 'Not chosen yet';
        spec.classList.toggle('is-open', !active);
      } else {
        spec.textContent = 'Not chosen yet';
        spec.classList.add('is-open');
      }
    }
  }

  function select(group, value, toggle) {
    var name = group.getAttribute('data-choice');
    if (!Object.prototype.hasOwnProperty.call(state, name)) return;
    var current = state[name] || '';
    state[name] = toggle && current === value ? '' : value;
    persist();
    render();
  }

  var groups = document.querySelectorAll('[data-choice]');
  for (var g = 0; g < groups.length; g++) {
    (function (group) {
      var buttons = group.querySelectorAll('[data-value]');
      for (var i = 0; i < buttons.length; i++) {
        (function (btn, index) {
          btn.addEventListener('click', function () {
            select(group, btn.getAttribute('data-value'), true);
          });
          btn.addEventListener('keydown', function (event) {
            var key = event.key;
            var dir = 0;
            if (key === 'ArrowRight' || key === 'ArrowDown') dir = 1;
            if (key === 'ArrowLeft' || key === 'ArrowUp') dir = -1;
            if (!dir) return;
            event.preventDefault();
            var next = buttons[(index + dir + buttons.length) % buttons.length];
            select(group, next.getAttribute('data-value'), false);
            next.focus();
          });
        })(buttons[i], i);
      }
    })(groups[g]);
  }

  var saved = read();
  if (saved) {
    state.layout = typeof saved.layout === 'string' ? saved.layout : '';
    state.offroad = typeof saved.offroad === 'string' ? saved.offroad : '';
    state.cabinets = typeof saved.cabinets === 'string' ? saved.cabinets : '';
    state.color = typeof saved.color === 'string' ? saved.color : '';
  } else {
    state = stateFromDom();
  }
  persist();
  render();

  function paintRail() {
    var timeline = document.querySelector('.timeline');
    var node = document.querySelector('.stage.is-current .node');
    if (!timeline || !node) return;
    var top = timeline.getBoundingClientRect().top;
    var mid = node.getBoundingClientRect().top - top + node.offsetHeight / 2;
    timeline.style.setProperty('--rail-y', mid + 'px');
  }

  paintRail();
  window.addEventListener('resize', paintRail);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintRail);
  if (window.ResizeObserver) {
    var timeline = document.querySelector('.timeline');
    if (timeline) new ResizeObserver(paintRail).observe(timeline);
  }

  var spots = document.querySelectorAll('.stage, .checkin');
  var links = document.querySelectorAll('.index a, .ticks a');
  if ('IntersectionObserver' in window && spots.length && links.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = '#' + entry.target.id;
        for (var i = 0; i < links.length; i++) {
          if (links[i].getAttribute('href') === id) links[i].setAttribute('aria-current', 'location');
          else links[i].removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    for (var s = 0; s < spots.length; s++) spy.observe(spots[s]);
  }
})();
