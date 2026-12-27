import { PERSON, STATIONS, ALSO_BUILT, CERTIFICATIONS } from './content.js';
import { STATION_LAYOUT, segmentAt, activeStation, fraudState, gateAt } from './scroll-timeline.js';

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const panels = all('main section');
const titles = [
  'The release',
  'The network',
  'The sorter',
  'The city',
  'The gate',
  'The orrery',
  'The press',
  'The finish',
];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const two = (n) => String(n).padStart(2, '0');
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const external = (link, text) => `<a href="${link}" target="_blank" rel="noopener">${text}</a>`;
const jumpTo = (i, p) => {
  const [start, end] = STATION_LAYOUT[i].dwell;
  return start + (end - start) * p;
};
const stops = [0, 0.8, 0.97, 0.5, 0.5, 0.68, 0.96, 1].map((p, i) => jumpTo(i, p));
const options = { threshold: 0.21, traffic: 0, weather: 0, px: 0, py: 0 };
let index = -1,
  motionOff = reduced.matches,
  audio,
  sound = false,
  dirty = true;
let maxScroll,
  target,
  progress,
  scrollLead,
  world,
  animation = 0,
  lastFrame = 0,
  clock = 0;
let resized = false,
  usingStills = false,
  frameReady = false;
const clamp = (x) => Math.max(0, Math.min(1, x));

STATIONS.forEach(({ id, title, live, demos, code }, i) => {
  $('#map').insertAdjacentHTML(
    'beforeend',
    `<a href="#${id}" aria-label="${two(i)} ${title}"><span>${title}</span></a>`,
  );
  if (!code) return;
  $('#projects .list').insertAdjacentHTML(
    'beforeend',
    `<a href="#${id}"><b>${two(i)}</b>${title}${icon('out')}</a>`,
  );
  const links = panels[i].querySelector('.links');
  if (live) links.innerHTML = external(live, `Live demo ${icon('out')}`);
  if (demos)
    links.innerHTML = demos.map((url, k) => external(url, `Demo ${k + 1} ${icon('out')}`)).join('');
  links.innerHTML += external(code, `${icon('github')} Code`);
});
$('#certs').innerHTML = CERTIFICATIONS.map((c) => `<li>${c}</li>`).join('');
$('#more').innerHTML = ALSO_BUILT.map((p) =>
  external(p.code, `${p.title} ↗ <small>${p.note}</small>`),
).join('');
$('#profiles').innerHTML = ['GitHub', 'LinkedIn', 'LeetCode']
  .map((t) => external(PERSON[t.toLowerCase()], `${t} ↗`))
  .join('');
$('#bars').innerHTML = STATIONS[1].bars
  .map(([name, n]) => `<div style="--value:${100 * n}%">${name}<b>${n}</b></div>`)
  .join('');
for (const dialog of all('dialog')) {
  dialog.insertAdjacentHTML(
    'afterbegin',
    `<button aria-label="Close" class="close">${icon('close')}</button>`,
  );
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
  };
}
for (const button of all('[data-open]')) {
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    $('dialog[open]')?.close();
    $('#' + button.dataset.open).showModal();
  };
}
let noticeTimer;
function notify(text) {
  $('#notice').textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 3800);
}
for (const button of all('[data-copy]')) {
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(PERSON.email);
      button.querySelector('span').textContent = 'Copied!';
      setTimeout(() => (button.querySelector('span').textContent = 'Copy email'), 2000);
      notify('Email copied to clipboard');
    } catch {
      notify(PERSON.email);
      const range = document.createRange();
      range.selectNodeContents($('#notice'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
  };
}

// Native scrolling remains the sole source of station time, including for keyboard navigation.
function scrollToTime(t, instant = false) {
  scrollTo({
    top: maxScroll * t,
    behavior: instant || (reduced.matches && motionOff) ? 'auto' : 'smooth',
  });
}
function go(hash, instant = false) {
  const i = STATIONS.findIndex((s) => `#${s.id}` === hash);
  if (i < 0) return;
  $('dialog[open]')?.close();
  scrollToTime(stops[i], instant);
}
for (const a of all('a[href^="#"]')) {
  a.onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (a.hash !== location.hash) history.pushState(null, '', a.hash);
    go(a.hash);
  };
}
window.addEventListener('popstate', () => go(location.hash || '#release'));
$('#explore').onclick = () => go('#aml');
for (const [id, i] of [
  ['sort', 2],
  ['print', 6],
]) {
  $(`#${id}`).onclick = () => {
    scrollToTime(jumpTo(i, 0), true);
    scrollLead = progress = jumpTo(i, 0);
    requestAnimationFrame(() => scrollToTime(jumpTo(i, 1)));
  };
}
const steps = all('.steps button');
steps.forEach(
  (button, i) => (button.onclick = () => scrollToTime(jumpTo(5, [0.28, 0.66, 0.99][i]))),
);
function threshold() {
  options.threshold = Number($('#threshold').value);
  const { recall, precision } = gateAt(options.threshold);
  $('output').value = options.threshold.toFixed(2);
  $('.measurements').textContent =
    `Validation: ${(100 * recall).toFixed(1)}% recall · ${(100 * precision).toFixed(1)}% precision`;
  dirty = true;
}
$('#threshold').oninput = threshold;
threshold();
for (const name of ['traffic', 'weather']) {
  $(`#${name}`).onchange = (e) => {
    options[name] = e.target.selectedIndex;
    dirty = true;
  };
}
function tone(i) {
  if (!sound || !audio) return;
  const t = audio.currentTime;
  [1, 2.01, 3.9].forEach((mult, k) => {
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.frequency.value = [659, 587, 494, 440, 392, 330, 294, 523][i] * mult;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.065 / (k + 1), t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 / (k + 1));
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 1);
  });
}
$('#sound').onclick = async () => {
  if (!window.AudioContext) return notify('Audio is unavailable in this browser.');
  if (!audio) audio = new AudioContext();
  await audio.resume();
  sound = !sound;
  $('#sound').setAttribute('aria-pressed', String(sound));
  $('#sound span:last-child').textContent = sound ? 'on' : 'off';
  tone(index);
};
function motion(off) {
  motionOff = off;
  document.body.classList.toggle('paused', off);
  document.body.classList.toggle('still', off && reduced.matches);
  $('#pause').ariaLabel = $('#pause').title = off ? 'Play motion' : 'Pause motion';
  $('#pause').innerHTML =
    `<svg viewBox="0 0 24 24">${off ? '<path d="M6 4v16l13-8Z" fill="currentColor"/>' : '<path d="M8 5v14M16 5v14"/>'}</svg>`;
  dirty = true;
}
$('#pause').onclick = () => motion(!motionOff);
reduced.onchange = (e) => motion(e.matches);
motion(motionOff);
const map = all('#map a');
const nav = all('.primary>*');
const countEls = all('#counts b');
const intro = $('#intro'),
  apparatus = $('.apparatus'),
  marble = $('#marble'),
  tower = $('#tower');
function activate(i) {
  index = i;
  panels.forEach((panel, k) => {
    panel.inert = k !== i;
    panel.classList.toggle('active', k === i);
    if (k === i) {
      panel.scrollTop = 0;
      map[k].setAttribute('aria-current', 'step');
    } else map[k].removeAttribute('aria-current');
  });
  nav.forEach((el, k) => {
    if (k === (i === 0 ? 0 : i === 7 ? 3 : 1)) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
  document.body.classList.toggle('inside', i > 0);
  $('#station-label b').textContent = two(i);
  $('#station-label span').textContent = titles[i];
  tone(i);
}
function updateDetails(i, p) {
  if (i === 2) {
    const state = fraudState(p);
    countEls.forEach((el, k) => {
      const value = String(state[['caught', 'falseAlarm', 'missed'][k]]);
      if (el.textContent !== value) el.textContent = value;
    });
  }
  if (i === 5)
    steps.forEach((b, k) =>
      b.setAttribute('aria-pressed', String(k === (p < 0.45 ? 0 : p < 0.78 ? 1 : 2))),
    );
}

// Coordinates match the two enamel rails on the opening plate.
const track = [
  [503, 495],
  [480, 513],
  [406, 532],
  [310, 555],
  [239, 596],
  [218, 659],
  [246, 716],
  [326, 775],
  [448, 831],
  [580, 880],
  [703, 937],
  [777, 1016],
  [791, 1114],
  [752, 1200],
];
function opening(t, x, y) {
  const f = clamp(t / 0.094) * (track.length - 1),
    k = Math.min(Math.floor(f), track.length - 2);
  // Catmull-Rom keeps the rolling direction continuous through each rail point.
  const a = track[Math.max(k - 1, 0)],
    b = track[k],
    c = track[k + 1],
    d = track[Math.min(k + 2, track.length - 1)];
  const q = f - k;
  const [u, v] = b.map((n, j) => {
    const start = (c[j] - a[j]) * 0.5,
      end = (d[j] - n) * 0.5,
      delta = c[j] - n;
    return n + q * (start + q * (3 * delta - 2 * start - end + q * (start + end - 2 * delta)));
  });
  marble.style.transform = `translate(calc(-50% + ${(u - 503) / 1.1}%),calc(-50% + ${(v - 495) / 1.1}%)) scale(${1 + f * 0.021})`;
  marble.firstElementChild.style.transform = `rotate(${(-4 * (u - 503)) / 10}deg)`;
  apparatus.style.transform = `translate(${x * 7}px,calc(${y * 5}px - ${(v - 495) / 19}%)) scale(${1 + f * 0.019})`;
}
for (let i = 0; i < 78; i++) {
  const dust = document.createElement('i');
  dust.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 108}%;opacity:${0.16 + Math.random() * 0.45};animation-delay:-${Math.random() * 28}s`;
  $('#dust').append(dust);
}
function resize() {
  resized = false;
  maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  target = clamp(scrollY / maxScroll);
  world?.resize();
  dirty = true;
}
// Rendered stills use the same project views as the interactive tower.
function useStills() {
  if (usingStills) return;
  usingStills = true;
  let current = '';
  const fallback = $('#fallback');
  tower.classList.remove('ready');
  world = {
    resize() {},
    draw(t) {
      const state = segmentAt(t),
        p = state.p ?? (index === state.i ? 1 : 0);
      const image = [
        '01-network',
        '01-network',
        p < 0.75 ? '02-sorting' : '02-sorted',
        options.traffic ? '03-traffic' : '03-city',
        '04-gate',
        p < 0.45 ? '05-sketch' : p < 0.78 ? '05-explode' : '05-assemble',
        p < 0.57 ? '06-feed' : '06-press',
        p < 0.67 ? '07-basin' : '07-tower',
      ][index];
      if (image !== current) {
        current = image;
        const next = new Image();
        next.alt = '';
        next.onload = async () => {
          // Let the previous frame stay on screen while this one decodes.
          if (next.decode) await next.decode().catch(() => {});
          if (current !== image) return;
          fallback.replaceChildren(next);
          frameReady = true;
          dirty = true;
        };
        next.src = `assets/stills/${image}.webp`;
      }
      const weather = String(index === 3 ? options.weather : 0);
      if (fallback.dataset.weather !== weather) fallback.dataset.weather = weather;
    },
  };
  dirty = true;
}
addEventListener('resize', () => {
  resized = true;
});
addEventListener('scroll', () => (target = clamp(scrollY / maxScroll)), { passive: true });
let x = 0,
  y = 0;
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  x = (e.clientX / innerWidth) * 2 - 1;
  y = (e.clientY / innerHeight) * 2 - 1;
});
function loop(now) {
  animation = requestAnimationFrame(loop);
  if (resized) resize();
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 60;
  lastFrame = now;
  const settled = Math.abs(options.px - x) + Math.abs(options.py - y) < 0.001;
  if (
    !dirty &&
    target === progress &&
    (motionOff || (usingStills && intro.hidden) || (progress <= 0.055 && settled))
  )
    return;
  const moving = target !== progress;
  if (motionOff || Math.abs(target - progress) < 0.000005) {
    scrollLead = progress = target;
  } else {
    // Two damped stages soften the start and stop of each wheel or touch impulse.
    const step = 18 * dt,
      decay = Math.exp(-step);
    progress = target + (progress - target + step * (scrollLead - target)) * decay;
    scrollLead = target + (scrollLead - target) * decay;
  }
  if (!motionOff) clock += dt;
  const follow = 1 - Math.exp(-5 * dt);
  options.px = motionOff ? 0 : options.px + follow * (x - options.px);
  options.py = motionOff ? 0 : options.py + follow * (y - options.py);
  const part = segmentAt(progress);
  const i = activeStation(part, index);
  const p = part.p ?? (i === part.i ? 1 : 0);
  const snap = motionOff && reduced.matches,
    still = snap && i !== 5;
  if (i !== index) activate(i);
  if (moving || dirty) updateDetails(i, still ? 1 : p);
  if (progress > 0.055 && world) {
    const t = snap ? (i === 0 ? 0 : i === 5 ? jumpTo(i, p) : jumpTo(i, 1)) : progress;
    try {
      world.draw(t, clock, dt, options, i);
      if (!usingStills && !frameReady) {
        tower.classList.add('ready');
        frameReady = true;
      }
    } catch (error) {
      console.warn('Switching to the illustrated run.', error);
      useStills();
      world.draw(t);
    }
  }
  const fade = clamp((0.12 - progress) / 0.04);
  const opacity = !frameReady ? 1 : snap ? Number(i === 0) : fade * fade * (3 - 2 * fade);
  if (intro.hidden !== (opacity === 0)) intro.hidden = opacity === 0;
  if (opacity > 0) {
    opening(snap ? 0 : progress, options.px, options.py);
    intro.style.opacity = opacity;
  }
  dirty = false;
}
resize();
if (location.hash) go(location.hash, true);
scrollLead = progress = target = clamp(scrollY / maxScroll);
animation = requestAnimationFrame(loop);
document.onvisibilitychange = () => {
  cancelAnimationFrame(animation);
  if (!document.hidden) {
    dirty = true;
    lastFrame = 0;
    animation = requestAnimationFrame(loop);
  }
};
tower.addEventListener('webglcontextlost', useStills);
import('./scene/scene.js')
  .then(({ createWorld }) => {
    world = createWorld(tower, () => $('#network').showModal());
    dirty = true;
  })
  .catch((error) => {
    console.warn('Using the lightweight marble run.', error);
    useStills();
  });
