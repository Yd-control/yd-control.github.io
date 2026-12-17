// الإقلاع، الدخول، الهيكل، الموجّه، لوحة القيادة
import { createBackend, getConfig, isMock, PIN_RE, USER_RE } from './db.js?v=23';
import { trackBackend } from './core.js?v=23';
import { S, col, byId, setting, esc, ic, toast, modal, on, subscribeAll, can, isP, roleName, fmtDate, fmtShort, fmtNum, badge, chip, empty, todayStr, audit, nowISO, confirmDlg, sortBy } from './core.js?v=23';
import { SCHOOL, PLAN_STATUS, STATUS, OFFICIAL_DATES, STAGES, STAGE_COUNT, stageNo, stageByNo } from './schema.js?v=23';
import { planCompletion, derivedPlanStatus, overallProgress, alerts, isOverdue, kpiEval, buildProgress, stageState } from './calc.js?v=23';
import { firstOpen } from './build.js?v=23';
import { VIEWS } from './views.js?v=23';
import { MARK } from './mark.js?v=23';
import { LOOK_BG, LOOK_BTN, LOOK_DK } from './look.js?v=23';
import { initFx, soundOn, setSound, sound, musicOn, setMusic, musicVol, setMusicVol, musicPlaying } from './fx.js?v=23';
import { myEvalCard, animateCounters, canSeeEval } from './eval.js?v=23';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');

/* ---------- السمة ---------- */
const theme = localStorage.getItem('kp_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.dataset.theme = theme;
// لون الشاشة ولون الأزرار: يُحفظان على هذا الجهاز ويُطبقان فوراً
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
function applyLook() { const d = document.documentElement.dataset; d.bg = lsGet('kp_bg', 'green'); d.btn = lsGet('kp_btn', 'green'); d.dk = lsGet('kp_dk', 'green'); }
applyLook();
// ألوان الوضع الليلي: اختيار أي لون يحوّل التطبيق إلى الوضع الليلي فوراً
function darkSection() {
  const sec = document.createElement('section'); sec.className = 'look-sec';
  const paint = () => {
    const cur = lsGet('kp_dk', 'green');
    sec.innerHTML = `<h4>${ic('moon')} ألوان الوضع الليلي <button type="button" class="lnk small" data-reset>استعادة الافتراضي</button></h4><p class="muted small">تُطبق في الوضع الليلي فقط، مع خط فاتح واضح على كل لون.</p>
      <div class="look-grid">${LOOK_DK.map((x) => `<button type="button" class="look-sw ${x.k === cur ? 'on' : ''}" data-lk="${x.k}"><span class="dk-chip" style="background:linear-gradient(180deg,${x.s},${x.bg})"><b style="color:${x.x}">نص واضح</b><i style="background:${x.p}"></i></span>${x.t}</button>`).join('')}</div>`;
    const pick = (v) => { try { v ? localStorage.setItem('kp_dk', v) : localStorage.removeItem('kp_dk'); } catch {} applyLook(); if (document.documentElement.dataset.theme !== 'dark') toggleTheme(); paint(); };
    sec.querySelectorAll('[data-lk]').forEach((b) => (b.onclick = () => pick(b.dataset.lk)));
    sec.querySelector('[data-reset]').onclick = () => pick(null);
  };
  paint(); return sec;
}
function lookSection(kind) {
  const isBg = kind === 'bg'; const list = isBg ? LOOK_BG : LOOK_BTN; const key = isBg ? 'kp_bg' : 'kp_btn';
  const dark = document.documentElement.dataset.theme === 'dark';
  const body = document.createElement('section'); body.className = 'look-sec';
  const paint = () => {
    const cur = lsGet(key, 'green');
    body.innerHTML = `<h4>${ic(isBg ? 'palette' : 'brush')} ${isBg ? 'لون الشاشة' : 'لون الأزرار'} <button type="button" class="lnk small" data-reset>استعادة الافتراضي</button></h4><p class="muted small">${isBg ? 'اختر لون خلفية الشاشة. يتكيّف اللون تلقائياً مع الوضعين النهاري والليلي.' : 'اختر لون الأزرار الرئيسية (الحفظ والإضافة والمتابعة) والتحديد. تبقى أزرار الحذف والمساعد الذكي بألوانها المميزة.'}</p>
      <div class="look-grid">${list.map((x) => `<button type="button" class="look-sw ${x.k === cur ? 'on' : ''}" data-lk="${x.k}"><span class="chip" style="${isBg ? `background:${dark ? x.d : x.l};border:1px solid rgba(128,128,128,.25)` : `background:linear-gradient(180deg,${dark ? x.da : x.a},${dark ? x.db : x.b});color:${dark ? x.dc : x.c}`}">${isBg ? '' : 'زر'}</span>${x.t}</button>`).join('')}</div>
      ${isBg ? '' : `<div class="look-prev"><button type="button" class="btn primary">${ic('save')} حفظ ومتابعة</button><button type="button" class="btn">${ic('edit')} تعديل</button><span class="fchip on">محدد</span></div>`}`;
    body.querySelectorAll('[data-lk]').forEach((b) => (b.onclick = () => { try { localStorage.setItem(key, b.dataset.lk); } catch {} applyLook(); paint(); }));
    body.querySelector('[data-reset]').onclick = () => { try { localStorage.removeItem(key); } catch {} applyLook(); paint(); };
  };
  paint(); return body;
}
function musicSection() {
  const sec = document.createElement('section'); sec.className = 'look-sec';
  const paint = () => {
    sec.innerHTML = `<h4>${ic('music')} موسيقى الخلفية</h4><p class="muted small">تبدأ عند لمس الشاشة وتتكرر، وتتوقف تلقائياً عند الخروج من التطبيق.</p>
      <div class="mus-row"><button type="button" class="btn ${musicOn() ? 'primary' : ''}" data-mus>${musicOn() ? 'الموسيقى مفعّلة — اضغط للإيقاف' : 'الموسيقى متوقفة — اضغط للتشغيل'}</button>
      <label class="vol">${ic('volOff')}<input type="range" min="0" max="1" step="0.05" value="${musicVol()}" data-vol>${ic('volOn')}</label></div>`;
    sec.querySelector('[data-mus]').onclick = () => { setMusic(!musicOn()); paint(); renderMusBtn(); };
    sec.querySelector('[data-vol]').oninput = (e) => setMusicVol(Number(e.target.value));
  };
  paint(); return sec;
}
function renderMusBtn() { const b = $('#musBtn'); if (b) { b.innerHTML = ic('music') + `<span class="hide-sm">${musicOn() ? 'الموسيقى' : 'بلا موسيقى'}</span>`; b.classList.toggle('off', !musicOn()); } }
// على الحاسوب: زر لكل نوع؛ على الجوال: نافذة «المظهر» تجمع لون الشاشة ولون الأزرار والنغمات
function lookPicker(kind) {
  const mobile = matchMedia('(max-width:900px)').matches; const body = document.createElement('div');
  const kinds = mobile ? ['bg', 'btn'] : kind === 'music' ? [] : [kind];
  kinds.forEach((k) => body.appendChild(lookSection(k)));
  if (mobile || kind === 'bg') body.appendChild(darkSection());
  if (mobile || kind === 'music') body.appendChild(musicSection());
  if (mobile) { const snd = document.createElement('section'); snd.className = 'look-sec'; const paintS = () => { snd.innerHTML = `<h4>${ic(soundOn() ? 'volOn' : 'volOff')} نغمات النقر</h4><button type="button" class="btn ${soundOn() ? 'primary' : ''}" data-snd>${soundOn() ? 'النغمات مفعّلة — اضغط للإيقاف' : 'النغمات متوقفة — اضغط للتشغيل'}</button>`; snd.querySelector('[data-snd]').onclick = () => { setSound(!soundOn()); if (soundOn()) sound('ok'); paintS(); }; }; paintS(); body.appendChild(snd); }
  modal({ title: mobile ? 'المظهر والصوت' : kind === 'bg' ? 'لون الشاشة والوضع الليلي' : kind === 'music' ? 'موسيقى الخلفية' : 'لون الأزرار', body, actions: [{ t: 'تم', cls: 'primary' }] });
}
function toggleTheme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('kp_theme', t); renderThemeBtn(); }
function renderThemeBtn() { const b = $('#themeBtn'); if (b) b.innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon') + `<span class="hide-sm">${document.documentElement.dataset.theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>`; }

const letterhead = () => `<div class="lh"><img class="lh-mark" src="${MARK}" alt="ALKHALIL PLAN"><div class="lh-txt"><b>${SCHOOL.country}</b><span>${SCHOOL.ministry}</span><span>${SCHOOL.school}</span><strong>الخطة التشغيلية للعام الدراسي ${SCHOOL.year}</strong></div></div>`;

/* ---------- الإقلاع ---------- */
async function boot() {
  if (!isMock() && !getConfig()) return setupScreen();
  app.innerHTML = `<div class="splash">${letterhead()}<div class="spin"></div><p>جارٍ الاتصال بقاعدة البيانات…</p></div>`;
  try { S.backend = trackBackend(await createBackend()); }
  catch (e) { console.error(e); app.innerHTML = `<div class="splash">${letterhead()}<div class="note err">${ic('alert')} تعذر تحميل خدمة قاعدة البيانات. تحقق من الاتصال بالإنترنت ثم أعد فتح التطبيق.<br><small>${esc(e.message)}</small></div><button class="btn primary" onclick="location.reload()">إعادة المحاولة</button></div>`; return; }
  S.backend.onAuth(async (u) => {
    S.unsubs.forEach((x) => x && x()); S.unsubs = []; S.c = {}; S.me = null; S.ready = false; S.user = u;
    if (!u) return loginScreen();
    app.innerHTML = `<div class="splash">${letterhead()}<div class="spin"></div><p>جارٍ تحميل بيانات الخطة…</p></div>`;
    let me = null;
    for (let i = 0; i < 8 && !me; i++) { try { me = await S.backend.get('users/' + u.uid); } catch (e) { console.warn(e); } if (!me) await new Promise((r) => setTimeout(r, 500)); }
    if (!me || me.active === false) { app.innerHTML = `<div class="splash">${letterhead()}<div class="note err">${ic('lock')} هذا الحساب غير مفعّل. تواصل مع مدير المدرسة.</div><button class="btn" id="lo">تسجيل الخروج</button></div>`; $('#lo').onclick = () => S.backend.signOut(); return; }
    S.me = { ...me, uid: u.uid };
    localStorage.setItem('kp_last_user', me.username || '');
    subscribeAll(); shell();
    audit('تسجيل دخول', null, null, null, null);
  });
}

/* ---------- شاشة الإعداد الأولى (ربط Firebase) ---------- */
function setupScreen() {
  app.innerHTML = `<div class="auth"><div class="auth-card wide">${letterhead()}
  <h2>${ic('settings')} ربط التطبيق بقاعدة البيانات</h2>
  <p>هذه خطوة لمرة واحدة. يحتاج التطبيق إلى مشروع Firebase خاص بالخطة التشغيلية لحفظ البيانات بأمان ومشاركتها بين أعضاء الفريق.</p>
  <ol class="steps">
   <li>افتح <a href="https://console.firebase.google.com" target="_blank" rel="noopener">Firebase Console</a> وأنشئ مشروعاً جديداً (مثلاً: alkhalil-plan).</li>
   <li><b>Authentication</b> ← Get started ← فعّل <b>Email/Password</b>.</li>
   <li><b>Firestore Database</b> ← Create database ← اختر المنطقة <b>me-central1 أو أقرب منطقة</b> ← Production mode.</li>
   <li>في Firestore ← تبويب <b>Rules</b>: الصق محتوى ملف <code>firestore.rules</code> المرفق ثم Publish.</li>
   <li>Project settings ← Your apps ← أيقونة الويب &lt;/&gt; ← سجّل التطبيق ← انسخ كائن <code>firebaseConfig</code> والصقه هنا.</li>
  </ol>
  <label class="fld full"><span>firebaseConfig</span><textarea id="cfg" rows="7" dir="ltr" placeholder='{ apiKey: "...", authDomain: "...", projectId: "...", ... }'></textarea></label>
  <button class="btn primary block" id="saveCfg">${ic('link')} حفظ والاتصال</button>
  <p class="muted small">يُحفظ الإعداد على هذا الجهاز فقط. لتثبيته لجميع الأجهزة يُضاف إلى ملف <code>js/config.js</code> في المستودع.</p></div></div>`;
  $('#saveCfg').onclick = () => {
    const raw = $('#cfg').value.trim(); let cfg = null;
    try { const m = raw.match(/\{[\s\S]*\}/); cfg = Function('"use strict";return (' + m[0] + ')')(); } catch (e) {}
    if (!cfg || !cfg.apiKey || !cfg.projectId) return toast('لم أتمكن من قراءة الإعداد. الصق كائن firebaseConfig كاملاً', 'err');
    localStorage.setItem('kp_fb_config', JSON.stringify(cfg)); location.reload();
  };
}

/* ---------- الدخول ---------- */
async function loginScreen() {
  let boot = null; try { boot = await S.backend.get('settings/bootstrap'); } catch (e) { console.warn(e); }
  if (!boot) return firstPrincipal();
  const last = localStorage.getItem('kp_last_user') || '';
  app.innerHTML = `<div class="auth"><div class="auth-card">${letterhead()}
    <h2>${ic('lock')} تسجيل الدخول</h2>
    <form id="lf" autocomplete="on">
      <label class="fld full"><span>اسم المستخدم</span><input id="un" dir="ltr" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" value="${esc(last)}" required></label>
      <label class="fld full"><span>رمز الدخول PIN (5 خانات)</span><input id="pin" dir="ltr" type="password" maxlength="5" autocapitalize="none" autocomplete="current-password" required class="pin"></label>
      <button class="btn primary block" type="submit">${ic('right')} دخول</button>
    </form>
    <p class="muted small">نسيت رمز PIN؟ يستطيع مدير المدرسة إصدار رمز جديد لك من «المستخدمون والصلاحيات».</p>
    ${themeToggleMini()}</div></div>`;
  wireMiniTheme();
  if (last) $('#pin').focus(); else $('#un').focus();
  $('#lf').onsubmit = async (e) => {
    e.preventDefault(); const un = $('#un').value.trim().toLowerCase(); const pin = $('#pin').value.trim();
    if (!PIN_RE.test(pin)) return toast('رمز PIN يتكون من 5 أرقام أو حروف إنجليزية', 'err');
    const b = e.submitter || $('#lf button'); b.disabled = true; b.innerHTML = '<span class="spin sm"></span> جارٍ الدخول…';
    try { await S.backend.signIn(un, pin); } catch (er) { toast(er.message, 'err'); b.disabled = false; b.innerHTML = ic('right') + ' دخول'; }
  };
}
const themeToggleMini = () => `<button class="btn ghost sm" id="miniTheme" type="button">${ic('moon')} تبديل الوضع الليلي/النهاري</button>`;
const wireMiniTheme = () => { const b = $('#miniTheme'); if (b) b.onclick = toggleTheme; };

function firstPrincipal() {
  app.innerHTML = `<div class="auth"><div class="auth-card">${letterhead()}
  <h2>${ic('shield')} إنشاء حساب مدير المدرسة</h2>
  <p>لا توجد حسابات بعد. هذا الحساب يملك الصلاحية الكاملة، ومنه تُضاف حسابات الفريق.</p>
  <form id="bf">
   <label class="fld full"><span>الاسم</span><input id="nm" value="${esc(SCHOOL.principal)}" required></label>
   <label class="fld full"><span>اسم المستخدم (حروف إنجليزية صغيرة/أرقام، 3–20)</span><input id="un" dir="ltr" autocapitalize="none" autocorrect="off" placeholder="rashid" required></label>
   <label class="fld full"><span>رمز PIN (5 أرقام أو حروف أو مزيج)</span><input id="p1" dir="ltr" type="password" maxlength="5" class="pin" required></label>
   <label class="fld full"><span>تأكيد رمز PIN</span><input id="p2" dir="ltr" type="password" maxlength="5" class="pin" required></label>
   <button class="btn primary block" type="submit">${ic('check')} إنشاء الحساب والبدء</button>
  </form>${themeToggleMini()}</div></div>`;
  wireMiniTheme();
  $('#bf').onsubmit = async (e) => {
    e.preventDefault();
    const name = $('#nm').value.trim(), un = $('#un').value.trim().toLowerCase(), p1 = $('#p1').value.trim(), p2 = $('#p2').value.trim();
    if (!USER_RE.test(un)) return toast('اسم المستخدم: حروف إنجليزية صغيرة أو أرقام أو _ (3–20)', 'err');
    if (!PIN_RE.test(p1)) return toast('رمز PIN يجب أن يكون 5 أرقام أو حروف إنجليزية', 'err');
    if (p1 !== p2) return toast('رمزا PIN غير متطابقين', 'err');
    const btn = $('#bf button'); btn.disabled = true;
    try {
      const { uid, email } = await S.backend.createOwnAccount(un, p1);
      const personId = 'p' + uid.slice(0, 10);
      await S.backend.batch([
        { op: 'set', path: `users/${uid}`, data: { personId, name, username: un, role: 'principal', active: true, createdAt: nowISO() }, merge: false },
        { op: 'set', path: 'settings/bootstrap', data: { done: true, at: nowISO() }, merge: false }]);
      const ops = [
        { op: 'set', path: `logins/${un}`, data: { email } },
        { op: 'set', path: 'settings/school', data: { name: SCHOOL.school, country: SCHOOL.country, ministry: SCHOOL.ministry, zone: SCHOOL.zone, principal: SCHOOL.principal, year: SCHOOL.year } },
        { op: 'set', path: 'settings/plan', data: { status: 'none', year: SCHOOL.year } }];
      for (const d of OFFICIAL_DATES) ops.push({ op: 'set', path: `events/${d.id}`, data: { title: d.title, date: d.date, type: 'موعد رسمي', term: 'الفصل الأول', official: true, remindDays: 14, source: 'دليل المستخدم — مدير المدرسة، الإصدار 1.0 (2026/11/03)', createdAt: nowISO(), order: 0 } });
      await S.backend.batch(ops);
    } catch (er) { console.error(er); toast(er.message || 'تعذر إنشاء الحساب', 'err'); btn.disabled = false; }
  };
}

/* ---------- الهيكل العام ---------- */
export const NAV = [
  { k: 'home', t: 'لوحة القيادة', ic: 'home', c: 'c1' },
  { k: 'build', t: 'بناء الخطة', ic: 'build', c: 'c2' },
  { k: 'goals', t: 'الأهداف', ic: 'goals', c: 'c3', exec: true },
  { k: 'initiatives', t: 'المبادرات', ic: 'init', c: 'c4', exec: true },
  { k: 'activities', t: 'الأنشطة والمهام', ic: 'act', c: 'c5', exec: true },
  { k: 'approvals', t: 'مركز الاعتماد', ic: 'approve', c: 'c6', hide: () => S.me.role === 'reader' },
  { k: 'kpis', t: 'مرصد المؤشرات', ic: 'kpi', c: 'c7', exec: true },
  { k: 'evidence', t: 'مكتبة الأدلة', ic: 'evidence', c: 'c8' },
  { k: 'calendar', t: 'الرزنامة', ic: 'cal', c: 'c9' },
  { k: 'ops', t: 'غرفة العمليات', ic: 'ops', c: 'c10', exec: true },
  { k: 'improve', t: 'التحسين المستمر', ic: 'improve', c: 'c11' },
  { k: 'path', t: 'مساري', ic: 'goals', c: 'c3', hide: () => ['principal', 'reader'].includes(S.me.role) },
  { k: 'eval', t: 'تقييم المعلمين', ic: 'trendUp', c: 'c9', hide: () => !canSeeEval() },
  { k: 'corr', t: 'المراسلات', ic: 'corr', c: 'c12', hide: () => S.me.role === 'reader' },
  { k: 'reports', t: 'التقارير', ic: 'reports', c: 'c13', hide: () => !can('reports') },
  { k: 'users', t: 'المستخدمون والصلاحيات', ic: 'users', c: 'c14', hide: () => !isP() },
  { k: 'audit', t: 'سجل التدقيق', ic: 'audit', c: 'c15', hide: () => !can('viewAudit') },
  { k: 'settings', t: 'الإعدادات والنسخ', ic: 'settings', c: 'c16' },
];
function shell() {
  app.innerHTML = `
  <header class="top">
    <button class="icon-btn only-sm" id="menuBtn" aria-label="القائمة">${ic('menu')}</button>
    <a class="brand" href="#/home">${letterhead()}</a>
    <div class="top-meta"><div class="clock" id="clock"></div><span class="yr">العام الدراسي ${SCHOOL.year}</span></div>
    <div class="top-actions">
      <span class="save-ind" id="saveInd" aria-live="polite"></span>
      <button class="btn ghost sm" id="bgBtn" title="لون الشاشة">${ic('palette')}<span class="hide-sm">لون الشاشة</span></button>
      <button class="btn ghost sm hide-sm" id="btnClr" title="لون الأزرار">${ic('brush')}<span>لون الأزرار</span></button>
      <button class="btn ghost sm hide-sm" id="musBtn" title="موسيقى الخلفية"></button>
      <button class="btn ghost sm hide-sm" id="sndBtn"></button>
      <button class="btn ghost sm" id="themeBtn"></button>
      <button class="btn ghost sm user-btn" id="userBtn">${ic('users')}<span class="hide-sm">${esc(S.me.name)}</span></button>
    </div>
  </header>
  <div class="layout">
    <nav class="side" id="side"></nav>
    <main id="main" tabindex="-1"></main>
  </div>
  <div class="scrim" id="scrim"></div>`;
  const th = () => { const t = $('.top'); if (t) document.documentElement.style.setProperty('--toph', t.offsetHeight + 'px'); }; th(); addEventListener('resize', th);
  $('#themeBtn').onclick = toggleTheme; renderThemeBtn();
  $('#musBtn').onclick = () => lookPicker('music'); renderMusBtn();
  $('#bgBtn').onclick = () => lookPicker('bg'); $('#btnClr').onclick = () => lookPicker('btn');
  const rs = () => { $('#sndBtn').innerHTML = ic(soundOn() ? 'volOn' : 'volOff') + `<span class="hide-sm">${soundOn() ? 'النغمات' : 'بلا نغمات'}</span>`; $('#sndBtn').title = soundOn() ? 'إيقاف نغمات النقر' : 'تشغيل نغمات النقر'; };
  $('#sndBtn').onclick = () => { setSound(!soundOn()); rs(); if (soundOn()) sound('ok'); }; rs();
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
  $('#scrim').onclick = () => document.body.classList.remove('nav-open');
  $('#userBtn').onclick = userMenu;
  tick(); clearInterval(S.clockT); S.clockT = setInterval(tick, 1000);
  renderNav();
  window.onhashchange = route;
  S.shellOff && S.shellOff(); S.shellOff = on(() => { renderNav(); if (S.ready) softRender(); });
  S.rerender = softRender;
}
function tick() {
  const el = $('#clock'); if (!el) return; const d = new Date();
  el.innerHTML = `<b>${new Intl.DateTimeFormat('ar-AE-u-nu-latn', { weekday: 'long' }).format(d)}</b> ${new Intl.DateTimeFormat('ar-AE-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }).format(d)} <span class="time">${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>`;
}
function renderNav() {
  const side = $('#side'); if (!side) return;
  const cur = (location.hash.slice(2).split(/[/?]/)[0]) || 'home';
  const pend = col('requests').filter((r) => r.status === 'pending').length;
  const tpend = canSeeEval() ? col('tprogress').filter((p) => p.status === 'pending').length : 0;
  const approved = ['approved', 'revision'].includes(setting('plan').status);
  side.innerHTML = `<div class="nav-user"><b>${esc(S.me.name)}</b><span>${esc(roleName(S.me.role))}</span></div>` + NAV.filter((n) => !(n.hide && n.hide())).map((n) =>
    `<a href="#/${n.k}" class="nav-i ${cur === n.k ? 'on' : ''}"><span class="tile ${n.c}">${ic(n.ic)}</span><span>${n.t}</span>${n.k === 'approvals' && pend && isP() ? `<em class="cnt">${pend}</em>` : ''}${n.k === 'eval' && tpend ? `<em class="cnt">${tpend}</em>` : ''}${n.exec && !approved ? `<i class="lockdot" title="يُفعّل بعد اعتماد الخطة">${ic('lock')}</i>` : ''}</a>`).join('') +
    `<a class="nav-i" href="javascript:void 0" id="navOut"><span class="tile c0">${ic('logout')}</span><span>تسجيل الخروج</span></a>`;
  $('#navOut').onclick = logout;
}
async function logout() { if (await confirmDlg('تسجيل الخروج من التطبيق؟', { ok: 'خروج' })) { audit('تسجيل خروج'); await S.backend.signOut(); } }
function userMenu() {
  modal({ title: 'حسابي', body: `<div class="kv"><div><span>الاسم</span><b>${esc(S.me.name)}</b></div><div><span>اسم المستخدم</span><b dir="ltr">${esc(S.me.username || '')}</b></div><div><span>الدور</span><b>${esc(roleName(S.me.role))}</b></div>${S.me.team ? `<div><span>الفريق</span><b>${esc(byId('teams', S.me.team)?.name || '')}</b></div>` : ''}<div><span>قاعدة البيانات</span><b>${S.backend.mode === 'mock' ? 'محاكي اختبار محلي' : 'Firebase (متصل ومشفّر عبر HTTPS)'}</b></div></div>`,
    actions: [{ t: 'تغيير رمز PIN', icon: 'key', cls: 'primary', fn: changePin }, { t: 'تسجيل الخروج', icon: 'logout', fn: logout }, { t: 'إغلاق' }] });
}
function changePin() {
  modal({ title: 'تغيير رمز PIN', body: `<label class="fld full"><span>الرمز الحالي</span><input id="o" type="password" maxlength="5" dir="ltr" class="pin"></label><label class="fld full"><span>الرمز الجديد (5 أرقام أو حروف)</span><input id="n1" type="password" maxlength="5" dir="ltr" class="pin"></label><label class="fld full"><span>تأكيد الرمز الجديد</span><input id="n2" type="password" maxlength="5" dir="ltr" class="pin"></label>`,
    actions: [{ t: 'حفظ', cls: 'primary', fn: async (c, w) => {
      const o = w.querySelector('#o').value.trim(), n1 = w.querySelector('#n1').value.trim(), n2 = w.querySelector('#n2').value.trim();
      if (!PIN_RE.test(n1)) { toast('الرمز الجديد يجب أن يكون 5 أرقام أو حروف إنجليزية', 'err'); return false; }
      if (n1 !== n2) { toast('الرمزان غير متطابقين', 'err'); return false; }
      try { await S.backend.changeMyPin(o, n1); toast('تم تغيير رمز PIN'); audit('تغيير رمز PIN'); } catch (e) { toast('الرمز الحالي غير صحيح', 'err'); return false; }
    } }, { t: 'إلغاء' }] });
}

/* ---------- الموجّه ---------- */
let curRoute = '';
export function parseHash() { const h = location.hash.slice(2) || 'home'; const [path, qs] = h.split('?'); const parts = path.split('/'); return { view: parts[0] || 'home', sub: parts[1], q: Object.fromEntries(new URLSearchParams(qs || '')) }; }
function route() {
  document.body.classList.remove('nav-open');
  if (!S.ready) { $('#main').innerHTML = `<div class="loading"><div class="spin"></div></div>`; return; }
  const r = parseHash(); curRoute = location.hash;
  // التشغيل الأول: المعالج أولاً
  if (r.view === 'home' && !location.hash && derivedPlanStatus() === 'none' && can('editPlan') && !sessionStorage.getItem('kp_seen_build')) { sessionStorage.setItem('kp_seen_build', '1'); location.hash = '#/build'; return; }
  const nav = NAV.find((n) => n.k === r.view);
  if (!nav || (nav.hide && nav.hide())) { location.hash = '#/home'; return; }
  renderNav();
  const main = $('#main'); main.dataset.view = r.view;
  const fn = r.view === 'home' ? dashboard : VIEWS[r.view];
  try { fn(main, r); } catch (e) { console.error(e); main.innerHTML = `<div class="note err">${ic('alert')} حدث خطأ أثناء عرض الصفحة: ${esc(e.message)}</div>`; }
  scroller().scrollTo({ top: 0 });
}
function softRender() {
  const main = $('#main'); if (!main) return;
  if (!main.dataset.view || curRoute !== location.hash) return route();
  const a = document.activeElement;
  if (a && main.contains(a) && a.matches('input,textarea,select')) { main.dataset.dirty = '1'; a.addEventListener('blur', () => { if (main.dataset.dirty) { delete main.dataset.dirty; softRender(); } }, { once: true }); return; }
  const y = scrollY_(); const r = parseHash(); const fn = r.view === 'home' ? dashboard : VIEWS[r.view];
  const open = new Set([...main.querySelectorAll('details[open]>summary')].map((x) => x.textContent.replace(/\d+/g, '').trim()));
  const scrolls = [...main.querySelectorAll('.multi,.tbl-wrap,.stepper,.rep-list,.chips-bar')].map((x) => [x.scrollTop, x.scrollLeft]);
  try { fn(main, r); } catch (e) { console.error(e); }
  main.querySelectorAll('.multi,.tbl-wrap,.stepper,.rep-list,.chips-bar').forEach((x, i) => { if (scrolls[i]) { x.scrollTop = scrolls[i][0]; x.scrollLeft = scrolls[i][1]; } });
  main.querySelectorAll('details>summary').forEach((x) => { if (open.has(x.textContent.replace(/\d+/g, '').trim())) x.parentElement.open = true; });
  scroller().scrollTo({ top: y });
}
export const go = (h) => { location.hash = h; };
export const rerender = () => softRender();
window.__route = route;

// حاوية التمرير: على الحاسوب تتمرر الصفحة داخل main (حتى يكون شريطها بجانب الصفحة)، وعلى الجوال تتمرر النافذة
const scroller = () => { const m = document.querySelector('main'); return m && getComputedStyle(m).overflowY === 'auto' ? m : window; };
const scrollY_ = () => { const s = scroller(); return s === window ? window.scrollY : s.scrollTop; };
/* ---------- لوحة القيادة ---------- */
const LIFE = [{ t: 'قيد الإعداد' }, { t: 'جاهزة للمراجعة' }, { t: 'معتمدة' }, { t: 'قيد التنفيذ' }, { t: 'مكتملة' }];
function lifeStatus(ps, acts) {
  if (ps === 'none') return { i: -1, t: 'لم تبدأ', c: 'gray', note: 'لم يبدأ بناء الخطة بعد.' };
  if (ps === 'building') return { i: 0, t: 'قيد الإعداد', c: 'blue', note: 'تُبنى الخطة في المعالج، ثم تُرسل للمراجعة عند اكتمال مراحلها.' };
  if (ps === 'review') return { i: 1, t: 'جاهزة للمراجعة', c: 'amber', note: 'أُرسلت الخطة لمدير المدرسة للمراجعة والاعتماد.' };
  if (ps === 'revision') return { i: 0, t: 'قيد التعديل بعد الاعتماد', c: 'orange', note: 'فُتحت دورة تعديل رسمية؛ تُعاد للاعتماد بعد إنهاء التعديلات.' };
  const done = acts.length && acts.every((a) => a.status === 'done'); const startedAny = acts.some((a) => ['inprogress', 'done', 'stalled'].includes(a.status) || (a.progress || 0) > 0);
  if (done) return { i: 4, t: 'مكتملة', c: 'green', note: 'نُفذت جميع أنشطة الخطة.' };
  if (startedAny) return { i: 3, t: 'قيد التنفيذ', c: 'teal', note: 'بدأ تنفيذ أنشطة الخطة؛ تابع الإنجاز من غرفة العمليات.' };
  return { i: 2, t: 'معتمدة', c: 'green', note: 'اعتُمدت الخطة؛ تبدأ مرحلة التنفيذ عند تحديث أول نشاط.' };
}
function dashboard(main) {
  const ps = derivedPlanStatus(); const comp = planCompletion(); const prog = overallProgress();
  const approved = ['approved', 'revision'].includes(ps);
  const n = (c) => col(c).length;
  const pend = col('requests').filter((r) => r.status === 'pending');
  const myActs = col('activities').filter((a) => a.status !== 'done' && (a.assignees || []).includes(S.me.personId) || (a.owner === 'u:' + S.me.personId && a.status !== 'done'));
  const myTasks = col('tasks').filter((t) => t.status !== 'مكتملة' && (t.owner === 'u:' + S.me.personId || (t.assignees || []).includes(S.me.personId)));
  const al = alerts();
  const kp = col('kpis').map(kpiEval); const kc = (s) => kp.filter((k) => k.status === s).length;
  const card = (href, icn, cls, label, val, sub = '') => `<a class="stat ${cls}" href="${href}"><span class="tile ${cls}">${ic(icn)}</span><div><span class="lbl">${label}</span><b class="val">${val}</b>${sub ? `<small>${sub}</small>` : ''}</div></a>`;
  const nd = '<span class="nd">لا توجد بيانات بعد</span>';
  const bp = buildProgress(); const fo = firstOpen();
  const acts = col('activities'); const life = lifeStatus(ps, acts);
  const goalsApproved = [...col('sgoals'), ...col('ogoals')].filter((d) => ['approved', 'inprogress', 'done'].includes(d.status)).length;
  const lateActs = acts.filter(isOverdue).length; const lateTasks = col('tasks').filter((t) => t.status !== 'مكتملة' && t.due && t.due < todayStr()).length;
  const pendAll = pend.length + col('tprogress').filter((p) => p.status === 'pending').length;
  const openImp = col('improvements').filter((x) => x.status !== 'مغلق').length;
  const nOr = (v) => (v ? v : nd);
  main.innerHTML = `
  <section class="hero">
    <div><h1>${ic('home')} لوحة القيادة</h1><p>أهلاً ${esc(S.me.name)} — ${esc(roleName(S.me.role))}</p></div>
    <div class="hero-status"><span class="lbl">حالة الخطة</span>${chip(life.t, life.c)}
      <div class="ring" style="--p:${bp.pct}"><b>${bp.pct}%</b><small>${bp.done} من ${bp.total}</small></div></div>
  </section>
  <div class="dash-top">
    <section class="panel life-card"><h2>${ic('shield')} حالة الخطة</h2>
      <ol class="life">${LIFE.map((x, i) => `<li class="${i < life.i ? 'past' : i === life.i ? 'now' : ''}"><span>${i < life.i ? ic('check') : i + 1}</span><b>${x.t}</b></li>`).join('')}</ol>
      <p class="muted small">${esc(life.note)}</p>
      ${ps === 'review' ? `<a class="btn sm primary" href="#/build/${stageNo('review')}">${ic('review')} الخطة جاهزة للمراجعة والاعتماد</a>` : ''}</section>
    <section class="panel build-card"><h2>${ic('build')} تقدم بناء الخطة</h2>
      <div class="bc-row"><div class="ring big" style="--p:${bp.pct}"><b>${bp.pct}%</b><small>إنجاز فعلي</small></div>
        <div class="bc-txt"><b class="bc-n">${bp.done} من ${bp.total} مرحلة مكتملة</b><span class="muted small">تُحسب المرحلة مكتملة عند استيفاء متطلباتها فقط، وليس بمجرد فتحها.</span>
        <div class="mini-steps">${STAGES.map((s) => { const st = stageState(s.n); return `<a href="#/build/${s.n}" class="ms st-${st.st}" title="${esc(`${s.n}. ${s.t}`)}">${s.n}</a>`; }).join('')}</div></div></div>
      ${ps === 'approved' ? '' : `<a class="btn primary" href="#/build/${ps === 'none' ? 1 : fo}">${ic('left')} ${ps === 'none' ? 'ابدأ بناء الخطة' : `متابعة البناء: المرحلة ${fo} «${esc(stageByNo(fo).t)}»`}</a>`}</section>
  </div>
  ${ps === 'none' ? `<a class="cta" href="#/build">${ic('build')}<div><b>ابدأ بناء الخطة التشغيلية من الصفر</b><span>معالج من ${STAGE_COUNT} مرحلة: من تعريف المدرسة وتشخيص الواقع حتى المراجعة والاعتماد، مع حفظ تلقائي</span></div>${ic('left')}</a>` : ''}
  <h3 class="dash-h">${ic('goals')} الأهداف</h3>
  <div class="stats dash">
    ${card(`#/build/${stageNo('sgoals')}`, 'goals', 'c3', 'الأهداف الاستراتيجية', nOr(n('sgoals')))}
    ${card(`#/build/${stageNo('ogoals')}`, 'ogoals', 'c2', 'الأهداف التشغيلية', nOr(n('ogoals')))}
    ${card(approved ? '#/goals' : `#/build/${stageNo('review')}`, 'approve', 'c11', 'الأهداف المعتمدة', n('sgoals') + n('ogoals') ? String(goalsApproved) : nd, n('sgoals') + n('ogoals') ? `من ${n('sgoals') + n('ogoals')} هدفاً` : '')}
  </div>
  <h3 class="dash-h">${ic('init')} ${approved ? 'التنفيذ' : 'عناصر الخطة'}</h3>
  <div class="stats dash four">
    ${card(approved ? '#/initiatives' : `#/build/${stageNo('init')}`, 'init', 'c4', 'المبادرات', nOr(n('initiatives')))}
    ${card(approved ? '#/activities' : `#/build/${stageNo('acts')}`, 'act', 'c5', 'الأنشطة', nOr(n('activities')), approved && n('activities') ? `مكتمل ${acts.filter((a) => a.status === 'done').length} · قيد التنفيذ ${acts.filter((a) => a.status === 'inprogress').length}` : '')}
    ${card(approved ? '#/kpis' : `#/build/${stageNo('kpis')}`, 'kpi', 'c7', 'مؤشرات الأداء', nOr(n('kpis')), n('kpis') && approved ? `محقق ${kc('achieved')} · على المسار ${kc('ontrack')} · دون ${kc('below')}` : '')}
    ${card(approved ? '#/ops' : `#/build/${stageNo('review')}`, 'trendUp', 'c10', 'نسبة الإنجاز الفعلية', approved && prog !== null ? fmtNum(prog, 0) + '%' : nd, approved ? (prog === null ? 'لم يبدأ تنفيذ أي نشاط بعد' : '') : 'تظهر بعد اعتماد الخطة وبدء التنفيذ')}
  </div>
  ${approved ? `<h3 class="dash-h">${ic('bell')} المتابعة</h3>
  <div class="stats dash four">
    ${card('#/activities', 'clock', lateActs + lateTasks ? 'c14' : 'c0', 'المهام والأنشطة المتأخرة', String(lateActs + lateTasks), `أنشطة ${lateActs} · مهام ${lateTasks}`)}
    ${card('#/approvals', 'approve', pendAll ? 'c6' : 'c0', 'الاعتمادات المعلقة', String(pendAll))}
    ${card('#/kpis', 'trendDown', kc('below') ? 'c3' : 'c0', 'المؤشرات المتعثرة', n('kpis') ? String(kc('below')) : nd, n('kpis') ? 'دون المستهدف' : '')}
    ${card('#/improve', 'improve', openImp ? 'c8' : 'c0', 'الإجراءات المفتوحة', String(openImp), 'إجراءات تحسين لم تُغلق')}
  </div>` : ''}
  <div class="cols3">
    <section class="panel"><h2>${ic('act')} المهام المطلوب إنجازها</h2>
      ${myActs.length + myTasks.length ? `<ul class="list">${[...myActs.map((a) => `<li><a href="#/activities?id=${a.id}">${isOverdue(a) ? chip('متأخر', 'red') : badge(a.status)} ${esc(a.name)}</a><small>حتى ${fmtShort(a.end)}</small></li>`), ...myTasks.map((t) => `<li><a href="#/activities?tab=tasks">${chip(t.status || 'جديدة', 'gray')} ${esc(t.title)}</a><small>حتى ${fmtShort(t.due)}</small></li>`)].slice(0, 8).join('')}</ul>` : empty('لا توجد مهام مسندة إليك حالياً')}
    </section>
    <section class="panel"><h2>${ic('approve')} الاعتمادات المنتظرة</h2>
      ${pend.length ? `<ul class="list">${pend.slice(0, 8).map((r) => `<li><a href="#/approvals?id=${r.id}">${chip(r.typeLabel || '', 'amber')} ${esc(r.title)}</a><small>${esc(r.submittedByName || '')} · ${fmtDate(r.submittedAt)}</small></li>`).join('')}</ul>` : empty('لا توجد طلبات بانتظار الاعتماد')}
    </section>
    <section class="panel"><h2>${ic('bell')} التنبيهات والمواعيد القادمة</h2>
      ${al.length ? `<ul class="list alerts">${al.slice(0, 10).map((a) => `<li class="al-${a.lvl}"><a href="${a.link}">${esc(a.t)}</a><small>${esc(a.sub)} · ${fmtDate(a.when)}</small></li>`).join('')}</ul>` : empty('لا توجد تنبيهات حالياً')}
      <a class="btn sm ghost" href="#/calendar">${ic('cal')} الرزنامة التشغيلية</a>
    </section>
  </div>
  ${myEvalCard()}
  ${approved && n('kpis') ? `<section class="panel"><h2>${ic('kpi')} حالة المؤشرات</h2>${kpiBar(kc)}</section>` : ''}`;
  animateCounters(main);
}
function kpiBar(kc) {
  const parts = [['achieved', 'محقق', 'green'], ['ontrack', 'على المسار', 'blue'], ['below', 'دون المستهدف', 'red'], ['nodata', 'لم تدخل بياناته بعد', 'gray']];
  const tot = parts.reduce((s, p) => s + kc(p[0]), 0) || 1;
  return `<div class="stackbar">${parts.map((p) => kc(p[0]) ? `<span class="b-${p[2]}" style="width:${(kc(p[0]) / tot) * 100}%" title="${p[1]}">${kc(p[0])}</span>` : '').join('')}</div><div class="legend">${parts.map((p) => `<span><i class="dot b-${p[2]}"></i>${p[1]}: ${kc(p[0])}</span>`).join('')}</div>`;
}

// إعادة العرض عند اكتمال التحميل
on(() => { if (S.ready && $('#main') && !$('#main').dataset.view) route(); });
// التحديث التلقائي: إذا رُفعت نسخة أحدث، يُعاد تحميل التطبيق بها مرة واحدة متجاوزاً ذاكرة التخزين المؤقت
export const APP_VERSION = '23';
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const { v } = await r.json(); if (!v || v === APP_VERSION) return;
    const key = 'kp_upd_' + v; if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1');
    const u = new URL(location.href); u.searchParams.set('v', v); location.replace(u.toString());
  } catch {}
}
checkUpdate(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
initFx();
boot();
