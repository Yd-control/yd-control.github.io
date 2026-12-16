// المؤثرات: نغمات النقر، الاهتزاز الخفيف، تموّج الضغط، العدّ المتحرك للأرقام، الميل ثلاثي الأبعاد
const LS = 'kp_sound';
let ctx = null, master = null;
export const soundOn = () => { try { return localStorage.getItem(LS) !== '0'; } catch { return true; } };
export const setSound = (v) => { try { localStorage.setItem(LS, v ? '1' : '0'); } catch {} };

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// نغمة واحدة ناعمة بغلاف سريع
function tone(f, t0, dur, { type = 'sine', vol = 0.12, to = null } = {}) {
  const c = ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
const SOUNDS = {
  tap: (t) => { tone(1350, t, 0.045, { type: 'triangle', vol: 0.09, to: 900 }); },
  nav: (t) => { tone(520, t, 0.09, { vol: 0.08, to: 780 }); tone(1040, t + 0.02, 0.07, { vol: 0.03 }); },
  on: (t) => { tone(880, t, 0.06, { type: 'triangle', vol: 0.08 }); tone(1320, t + 0.05, 0.08, { type: 'triangle', vol: 0.08 }); },
  off: (t) => { tone(1100, t, 0.06, { type: 'triangle', vol: 0.07 }); tone(740, t + 0.05, 0.08, { type: 'triangle', vol: 0.07 }); },
  open: (t) => { tone(420, t, 0.12, { vol: 0.07, to: 840 }); },
  close: (t) => { tone(760, t, 0.1, { vol: 0.05, to: 400 }); },
  ok: (t) => { [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, t + i * 0.075, 0.22, { vol: 0.07 })); },
  info: (t) => { tone(880, t, 0.14, { vol: 0.06 }); tone(1174.7, t + 0.09, 0.18, { vol: 0.05 }); },
  err: (t) => { tone(330, t, 0.16, { type: 'triangle', vol: 0.12 }); tone(247, t + 0.13, 0.22, { type: 'triangle', vol: 0.12 }); },
};
export function sound(name) {
  if (!soundOn()) return; const c = ac(); if (!c || !SOUNDS[name]) return;
  try { SOUNDS[name](c.currentTime + 0.005); } catch {}
}
const buzz = (ms = 8) => { try { if (soundOn()) navigator.vibrate?.(ms); } catch {} };

// موسيقى الخلفية: تبدأ عند أول لمسة للشاشة (شرط المتصفحات)، وتتكرر، وتتوقف عند إخفاء التطبيق
const LSM = 'kp_music', LSV = 'kp_music_vol';
let mus = null, fadeT = null;
export const musicOn = () => { try { return localStorage.getItem(LSM) !== '0'; } catch { return true; } };
export const musicVol = () => { try { const v = parseFloat(localStorage.getItem(LSV)); return isNaN(v) ? 0.35 : v; } catch { return 0.35; } };
export const musicPlaying = () => !!(mus && !mus.paused);
function musEl() { if (!mus) { mus = new Audio('media/music.m4a'); mus.loop = true; mus.preload = 'auto'; mus.volume = 0; mus.setAttribute('playsinline', ''); } return mus; }
function fadeTo(target, ms = 900, then) {
  clearInterval(fadeT); const a = musEl(); const start = a.volume, t0 = performance.now();
  fadeT = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, start + (target - start) * k)); if (k >= 1) { clearInterval(fadeT); then && then(); } }, 40);
}
export function startMusic() { if (!musicOn() || document.visibilityState === 'hidden') return; const a = musEl(); if (!a.paused) return; a.play().then(() => fadeTo(musicVol())).catch(() => {}); }
export function stopMusic() { if (mus && !mus.paused) fadeTo(0, 500, () => mus.pause()); }
export function setMusic(on) { try { localStorage.setItem(LSM, on ? '1' : '0'); } catch {} on ? startMusic() : stopMusic(); }
export function setMusicVol(v) { try { localStorage.setItem(LSV, String(v)); } catch {} if (mus && !mus.paused) { clearInterval(fadeT); mus.volume = v; } }

// العناصر القابلة للضغط
const PRESS = '.btn,.icon-btn,.nav-i,a.stat,.cta,.fchip,.seg button,.score button,.tabs a,.kcard,.stepper a,.rep-list a,.lnk,.ec-b,.sitem button,.multi .opt,.fld.chk,.mgrid .dc:not(.out),.next-step .btn,details>summary,.opt';
function ripple(el, e) {
  const cs = getComputedStyle(el); if (cs.display === 'inline' || el.matches('.lnk,summary,.ec-b')) return;
  const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 1.6;
  const s = document.createElement('span'); s.className = 'rip';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  if (cs.position === 'static') el.classList.add('rip-host');
  el.appendChild(s); setTimeout(() => s.remove(), 650);
}
function onDown(e) {
  if (e.button > 0) return;
  startMusic();
  const el = e.target.closest(PRESS); if (!el || el.disabled || el.closest('[disabled]')) return;
  el.classList.add('pressing'); ripple(el, e);
  const up = () => { el.classList.remove('pressing'); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  // الصوت المناسب
  const inp = el.querySelector?.('input[type=checkbox],input[type=radio]');
  if (inp) sound(inp.checked ? 'off' : 'on');
  else if (el.matches('.nav-i,.tabs a,.stepper a,.rep-list a,.seg button')) sound('nav');
  else if (el.matches('.score button,.fchip')) sound('on');
  else sound('tap');
  buzz(el.matches('.btn.primary,.btn.danger') ? 14 : 7);
}

// عدّاد الأرقام المتحرك (مرة واحدة لكل قيمة جديدة)
const SEEN = new Map(), RISEN = new Map();
function countUp(el) {
  if (el.dataset.cu) return; el.dataset.cu = 1;
  const txt = el.textContent.trim(), m = txt.match(/^(\d+(?:\.\d+)?)(%?)$/); if (!m) return;
  const end = parseFloat(m[1]), dec = (m[1].split('.')[1] || '').length; if (!end) return;
  const box = el.closest('.stat,.ring,.kv3>div,tr,.panel'), key = location.hash + '|' + (box?.querySelector('.lbl,span,td')?.textContent || '') + '|' + el.className;
  if (SEEN.get(key) === txt) return; SEEN.set(key, txt);
  const t0 = performance.now(), dur = 700;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur), v = end * (1 - Math.pow(1 - k, 3)); el.textContent = v.toFixed(dec) + m[2]; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function enhance(root) {
  root.querySelectorAll?.('.stat .val,.ring b,.ev-val,.kv3>div>b').forEach(countUp);
  const h = location.hash || '#/home', t = RISEN.get(h);
  if (t && performance.now() - t > 1200) return; if (!t) RISEN.set(h, performance.now());
  root.querySelectorAll?.('.stats,.icards,.kcards,.ecards,.ops-grid,.reqs').forEach((g) => {
    if (g.dataset.st) return; g.dataset.st = 1;
    [...g.children].forEach((c, i) => { c.style.setProperty('--d', Math.min(i, 12) * 40 + 'ms'); c.classList.add('rise'); });
  });
}

// ميل ثلاثي الأبعاد للبطاقات (الحاسوب فقط)
const TILT = 'a.stat,.kcard,.icard,.cta,.next-step';
function onMove(e) {
  const el = e.target.closest?.(TILT); if (!el) return;
  const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  el.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
  el.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(0) + '%'); el.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(0) + '%');
  el.classList.add('tilting');
}
function onOut(e) { const el = e.target.closest?.(TILT); if (el && !el.contains(e.relatedTarget)) { el.classList.remove('tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); } }

export function initFx() {
  if (window.__kpfx) return; window.__kpfx = true;
  document.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('hashchange', () => RISEN.clear());
  document.addEventListener('keydown', () => startMusic());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && mus && !mus.paused) { clearInterval(fadeT); mus.pause(); } });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerout', onOut, { passive: true });
  }
  const mo = new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.classList.contains('toast')) sound(n.classList.contains('err') ? 'err' : n.classList.contains('info') ? 'info' : 'ok');
      else if (n.classList.contains('modal-wrap')) sound('open');
      enhance(n);
    }
    for (const m of ms) for (const n of m.removedNodes) if (n.nodeType === 1 && n.classList?.contains('modal-wrap')) sound('close');
  });
  mo.observe(document.body, { childList: true, subtree: true });
  enhance(document.body);
}
