// معالج بناء الخطة التشغيلية — عدد المراحل وترتيبها وعناوينها من STAGES في schema.js فقط
import { S, col, byId, setting, esc, nl2br, ic, toast, modal, confirmDlg, askText, badge, chip, empty, sortBy, save, remove, editEntity, canEdit, can, isP, entTitle, fieldText, refLabel, fmtDate, fmtShort, fmtNum, nowISO, audit, debounce, planStatus, rerender, fieldHTML, readForm, wireForm, waitSaves } from './core.js?v=18';
import { ENT, STAGES, STAGE_COUNT, stageNo, stageByNo, DEFAULT_DOMAINS, SWOT_T, STATUS, PLAN_STATUS, RATING, KPI_STATUS, SCHOOL, PLAN_COLS } from './schema.js?v=18';
import { stageState, stageLock, buildProgress, derivedPlanStatus, reviewIssues, kpiEval, overallProgress } from './calc.js?v=18';
import { renderCalendar } from './calendar.js?v=18';
import { openAssistant } from './assistant.js?v=18';

const flushers = new Set(); // حفظ مؤجل (مثل نموذج تعريف المدرسة) يُنفَّذ قبل مغادرة المرحلة
const canBuild = () => (can('editPlan') && !['review', 'approved'].includes(planStatus())) || isP();

export function buildView(main, r) {
  const n = Math.min(STAGE_COUNT, Math.max(0, parseInt(r.sub || '0', 10) || 0));
  const bp = buildProgress(); const ps = derivedPlanStatus();
  flushers.clear();
  main.innerHTML = `
  <section class="hero slim"><div><h1>${ic('build')} معالج بناء الخطة التشغيلية</h1><p>${STAGE_COUNT} مرحلة مترابطة: مخرجات كل مرحلة تغذي المرحلة التي تليها، والحفظ تلقائي، ويمكنك الرجوع إلى أي مرحلة سابقة دون فقدان البيانات.</p></div>
  <div class="hero-status">${badge(ps, PLAN_STATUS)}<div class="ring" style="--p:${bp.pct}"><b>${bp.pct}%</b><small>${bp.done} من ${bp.total}</small></div></div></section>
  <div class="wizard">
    <div class="stepper-wrap">
      <ol class="stepper" id="stepper">${STAGES.map((s) => stepItem(s, n)).join('')}</ol>
      ${n ? `<div class="stage-cur"><span class="num">${n}</span><b>${esc(stageByNo(n).t)}</b><small>المرحلة ${n} من ${STAGE_COUNT}</small></div>` : ''}
      <div class="step-legend"><span><i class="lgd on"></i>الحالية</span><span><i class="lgd done">${ic('check')}</i>مكتملة</span><span><i class="lgd partial">!</i>تحتاج استكمال</span><span><i class="lgd empty"></i>لم تبدأ</span><span><i class="lgd lock">${ic('lock')}</i>مقفلة</span></div>
    </div>
    <div class="stage" id="stage"></div>
  </div>`;
  const cur = main.querySelector('.stepper li.on'); if (cur) requestAnimationFrame(() => { const sp = main.querySelector('#stepper'); if (sp.scrollWidth > sp.clientWidth) sp.scrollLeft = cur.offsetLeft - sp.clientWidth / 2 + cur.offsetWidth / 2; });
  const box = main.querySelector('#stage');
  if (!n) { wireNav(main.querySelector('#stepper')); return intro(box); }
  const s = stageByNo(n); const st = stageState(n); const lock = stageLock(n);
  box.innerHTML = `<header class="stage-h"><span class="tile c${(n % 15) + 1}">${ic(s.ic)}</span><div><small>المرحلة ${n} من ${STAGE_COUNT}</small><h2>${s.t}</h2><p>${s.d}</p></div>
    ${!lock && aiStages.includes(s.k) && can('useAI') ? `<button class="btn ai" data-ai="${n}">${ic('bot')} المساعد الذكي</button>` : ''}</header>
    ${lock ? '' : stageStatusNote(st)}
    <div class="stage-b"></div>
    <footer class="stage-nav">${n > 1 ? `<a class="btn" href="#/build/${n - 1}" data-nav>${ic('right')} السابق</a>` : '<a class="btn" href="#/build" data-nav>' + ic('right') + ' المقدمة</a>'}
      <span class="nav-mid">${n} / ${STAGE_COUNT}</span>
      ${n < STAGE_COUNT ? `<a class="btn primary" href="#/build/${n + 1}" data-nav data-next>حفظ ومتابعة ${ic('left')}</a>` : '<span></span>'}</footer>`;
  wireNav(box); wireNav(main.querySelector('#stepper'));
  const b = box.querySelector('.stage-b');
  if (lock) { b.innerHTML = `<div class="gate">${ic('lock')}<h2>هذه المرحلة تعتمد على مخرجات مرحلة سابقة</h2><p class="muted">لا يمكن بدء «${esc(s.t)}» قبل إدخال بيانات ${lock.map((m) => `المرحلة ${m} «${esc(stageByNo(m).t)}»`).join(' و')}، لأن عناصرها تُبنى عليها وتُربط بها.</p><div class="btns" style="justify-content:center">${lock.map((m) => `<a class="btn primary" href="#/build/${m}">${ic('right')} الانتقال إلى المرحلة ${m}</a>`).join('')}</div></div>`; return; }
  const ai = box.querySelector('[data-ai]'); if (ai) ai.onclick = () => openAssistant(n);
  if (planStatus() === 'review' && !isP()) b.insertAdjacentHTML('beforebegin', `<div class="note warn">${ic('lock')} الخطة الآن قيد مراجعة المدير؛ التعديل متوقف حتى تُعاد أو تُعتمد.</div>`);
  if (planStatus() === 'approved' && s.k !== 'review') b.insertAdjacentHTML('beforebegin', `<div class="note ok">${ic('shield')} الخطة معتمدة. عناصرها مثبتة في النسخة المعتمدة، وأي تعديل عليها يتم من المدير ويُسجل في سجل التدقيق. ${isP() ? `لفتح دورة تعديل رسمية استخدم «فتح تعديل الخطة» في المرحلة ${stageNo('review')}.` : ''}</div>`);
  STAGE_FN[s.k](b);
  const fd = FEEDS[s.k] && canBuild() ? feedPanel(s.k) : ''; if (fd) { b.insertAdjacentHTML('afterbegin', fd); wireFeed(b); }
}
const aiStages = ['diag', 'swot', 'gaps', 'prio', 'sgoals', 'ogoals', 'init', 'acts', 'kpis', 'review'];

function stepItem(s, n) {
  const st = stageState(s.n); const lock = stageLock(s.n);
  const cls = [s.n === n ? 'on' : '', lock ? 'locked' : 'st-' + st.st].join(' ');
  const mark = lock ? ic('lock') : st.st === 'done' ? ic('check') : st.st === 'partial' ? '!' : '';
  const tip = `المرحلة ${s.n}: ${s.t} — ${lock ? 'مقفلة حتى إدخال بيانات المرحلة السابقة' : st.st === 'done' ? 'مكتملة' : st.st === 'partial' ? 'تحتاج استكمال: ' + st.reasons.join('؛ ') : 'لم تبدأ'}`;
  return `<li class="${cls}"><a href="#/build/${s.n}" data-nav title="${esc(tip)}" aria-label="${esc(tip)}"><span class="num">${s.n}${mark ? `<i class="mk">${mark}</i>` : ''}</span><span class="t">${s.t}</span><span class="pc">${st.pct}%</span></a></li>`;
}
function stageStatusNote(st) {
  if (st.st === 'done') return `<div class="stage-st ok">${ic('check')} <b>المرحلة مكتملة</b> — استوفت متطلباتها الأساسية.</div>`;
  return `<div class="stage-st s-${st.st}">${ic(st.st === 'partial' ? 'alert' : 'info')}<div><b>${st.st === 'partial' ? 'لماذا لم تكتمل هذه المرحلة؟' : 'لم تبدأ هذه المرحلة بعد'}</b><ul>${st.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><span class="stage-pc">${st.pct}%</span></div>`;
}
// الانتقال بين المراحل: يُحفظ أي تعديل معلق أولاً، ولا يتم الانتقال عند فشل الحفظ
function wireNav(root) {
  root.querySelectorAll('[data-nav]').forEach((a) => (a.onclick = async (e) => {
    if (!flushers.size && !document.querySelector('#saveInd.busy,#saveInd.off')) return;
    e.preventDefault(); const href = a.getAttribute('href');
    flushers.forEach((f) => f()); a.classList.add('busy');
    const r = await waitSaves(); a.classList.remove('busy');
    if (!r.ok) return toast('تعذر حفظ آخر التعديلات؛ تحقق من الاتصال أو الصلاحية ثم أعد المحاولة', 'err');
    if (r.queued) toast('حُفظت التعديلات على الجهاز وسترفع تلقائياً عند عودة الاتصال', 'info');
    location.hash = href;
  }));
}

function intro(box) {
  const ps = derivedPlanStatus(); const bp = buildProgress(); const fo = firstOpen();
  box.innerHTML = `<div class="intro">
    <h2>${ic('build')} مرحباً بك في معالج بناء الخطة</h2>
    <p>يتكون المعالج من ${STAGE_COUNT} مرحلة مترابطة. لا توجد خطة جاهزة مسبقاً؛ تُبنى الخطة اعتماداً على بيانات مدرستك الفعلية، ثم تتحول بعد الاعتماد إلى منظومة تنفيذ ومتابعة.</p>
    <div class="intro-prog"><b>${bp.done} من ${bp.total} مرحلة مكتملة</b><div class="pbar"><span style="width:${bp.pct}%"></span><b>${bp.pct}%</b></div></div>
    <ol class="flow-all">${STAGES.map((s) => { const st = stageState(s.n); return `<li class="st-${stageLock(s.n) ? 'locked' : st.st}"><a href="#/build/${s.n}"><span class="num">${s.n}</span><span>${s.t}</span></a></li>`; }).join('')}</ol>
    <ul class="ticks"><li>${ic('check')} الحفظ تلقائي عند كل تعديل، ويظهر مؤشر الحفظ أعلى الشاشة، ولا تُفقد البيانات عند إغلاق التطبيق.</li><li>${ic('check')} كل مرحلة تقترح عليك عناصر من مخرجات المرحلة السابقة: الضعف ← فجوة ← أولوية ← هدف ← هدف تشغيلي ← مبادرة ← نشاط ← مؤشر.</li><li>${ic('check')} المرحلة لا تُحسب مكتملة بمجرد فتحها؛ تكتمل عند استيفاء متطلباتها، وتظهر أسباب عدم الاكتمال داخلها.</li><li>${ic('check')} المساعد الذكي يقترح ولا يعتمد شيئاً تلقائياً؛ أنت تقبل أو تعدّل أو ترفض.</li></ul>
    <a class="btn primary lg" href="#/build/${fo}">${ps === 'none' ? `ابدأ المرحلة 1: ${STAGES[0].t}` : `تابع من المرحلة ${fo}: ${stageByNo(fo).t}`} ${ic('left')}</a></div>`;
}
export const firstOpen = () => { for (const s of STAGES) if (stageState(s.n).st !== 'done') return s.n; return STAGE_COUNT; };

/* ---------- تغذية المراحل: اقتراحات من مخرجات المرحلة السابقة ---------- */
const dismissed = () => new Set(setting('plan').feedDismissed || []);
const firstLine = (t) => String(t || '').split(/\n/)[0].slice(0, 120);
const lines = (t) => String(t || '').split(/\n+/).map((x) => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean);
const FEEDS = {
  swot: () => { const ex = new Set(col('swot').map((x) => x.type + '|' + x.domainId + '|' + x.text.trim())); const out = [];
    for (const d of sortBy(col('domains'))) for (const [k, t] of [['strengths', 'S'], ['improvements', 'W']]) for (const l of lines(d[k])) if (!ex.has(t + '|' + d.id + '|' + l)) out.push({ key: `swot:${d.id}:${t}:${l}`, text: l, src: [d.name, t === 'S' ? 'نقطة قوة' : 'نقطة ضعف'], c: 'swot', preset: { type: t, text: l, domainId: d.id, evidence: d.evidence || '', fromDiagnosis: true } });
    return { from: 'diag', items: out }; },
  gaps: () => ({ from: 'swot', items: col('swot').filter((x) => x.type === 'W' && !col('gaps').some((g) => (g.swotIds || []).includes(x.id))).map((w) => ({ key: `gap:${w.id}`, text: w.text, src: [byId('domains', w.domainId)?.name, 'نقطة ضعف'], c: 'gaps', preset: { domainId: w.domainId, swotIds: [w.id], current: w.text, evidence: w.evidence || '' } })) }),
  prio: () => ({ from: 'gaps', items: sortBy(col('gaps')).filter((g) => !col('priorities').some((p) => (p.gapIds || []).includes(g.id))).map((g) => ({ key: `prio:${g.id}`, text: g.gap || g.current, src: [g.code, byId('domains', g.domainId)?.name], c: 'priorities', preset: { title: firstLine(g.gap || g.current), gapIds: [g.id], domainId: g.domainId } })) }),
  sgoals: () => { const pr = sortBy(col('priorities')); const ap = pr.filter((p) => p.decision === 'معتمدة'); const base = ap.length ? ap : pr;
    return { from: 'prio', note: ap.length ? '' : 'لم تُعتمد أولويات بعد؛ الاقتراحات من الأولويات المقترحة.', items: base.filter((p) => !col('sgoals').some((g) => (g.priorityIds || []).includes(p.id))).map((p) => ({ key: `sg:${p.id}`, text: p.title, src: [p.code, p.decision || 'مقترحة'], c: 'sgoals', preset: { priorityIds: [p.id], gapIds: p.gapIds || [], domainId: p.domainId, text: `تحسين ${firstLine(p.title)}` } })) }; },
  ogoals: () => ({ from: 'sgoals', items: sortBy(col('sgoals')).filter((g) => !col('ogoals').some((o) => o.sgoalId === g.id)).map((g) => ({ key: `og:${g.id}`, text: g.text, src: [g.code, 'هدف استراتيجي بلا أهداف تشغيلية'], c: 'ogoals', preset: { sgoalId: g.id } })) }),
  init: () => ({ from: 'ogoals', items: sortBy(col('ogoals')).filter((o) => !col('initiatives').some((i) => i.ogoalId === o.id)).map((o) => ({ key: `in:${o.id}`, text: o.desc, src: [o.code, 'هدف تشغيلي بلا مبادرات'], c: 'initiatives', preset: { ogoalId: o.id, start: o.start, end: o.end } })) }),
  acts: () => ({ from: 'init', items: sortBy(col('initiatives')).filter((i) => !col('activities').some((a) => a.initiativeId === i.id)).map((i) => ({ key: `ac:${i.id}`, text: i.name, src: [i.code, 'مبادرة بلا أنشطة'], c: 'activities', preset: { initiativeId: i.id, start: i.start, end: i.end } })) }),
  kpis: () => ({ from: 'ogoals', items: sortBy(col('ogoals')).filter((o) => !col('kpis').some((k) => k.ogoalId === o.id)).map((o) => { const t = parseFloat(String(o.target || '').replace(/[^\d.]/g, '')); return { key: `kp:${o.id}`, text: o.desc, src: [o.code, o.target ? 'المستهدف: ' + o.target : 'هدف تشغيلي بلا مؤشر'], c: 'kpis', preset: { ogoalId: o.id, name: o.indicator || '', direction: 'up', ...(isNaN(t) ? {} : { target: t }) } }; }) }),
  time: () => ({ from: 'acts', items: [...sortBy(col('initiatives')).map((d) => ['initiatives', d]), ...sortBy(col('activities')).map((d) => ['activities', d])].filter(([, d]) => !(d.start && d.end)).map(([c, d]) => ({ key: `tm:${d.id}`, text: entTitle(c, d), src: [d.code, ENT[c].one, 'بلا تواريخ'], c, id: d.id, opts: { fields: ['start', 'end'], title: 'تحديد الفترة الزمنية' }, act: 'تحديد التواريخ' })) }),
  resp: () => ({ from: 'kpis', items: [['sgoals'], ['ogoals'], ['initiatives'], ['activities']].flatMap(([c]) => sortBy(col(c)).map((d) => [c, d])).filter(([, d]) => !d.owner).map(([c, d]) => ({ key: `rs:${d.id}`, text: entTitle(c, d), src: [d.code, ENT[c].one, 'بلا مسؤول'], c, id: d.id, opts: { fields: ['owner', 'execTeam', 'followUp', 'approver', 'resHuman', 'resMaterial', 'resTech'], title: 'المسؤوليات والموارد' }, act: 'تحديد المسؤول' })) }),
};
function feedPanel(k) {
  const f = FEEDS[k](); const dis = dismissed(); const items = f.items.filter((x) => !dis.has(x.key)); const hid = f.items.length - items.length;
  if (!items.length && !hid) return '';
  const src = stageByNo(stageNo(f.from));
  const li = (x) => `<li data-fk="${esc(x.key)}"><div><span>${esc(firstLine(x.text) || '—')}</span><small>${x.src.filter(Boolean).map((t) => esc(t)).join(' · ')}</small></div>
    <button class="btn sm primary" data-facc>${ic(x.id ? 'edit' : 'plus')} ${x.act || 'قبول وتعديل'}</button>${x.id ? '' : `<button class="btn sm ghost" data-fdis title="تجاهل هذا الاقتراح">${ic('x')} تجاهل</button>`}</li>`;
  return `<section class="panel feed"><div class="ph"><h3>${ic('link')} مدخلات من المرحلة ${src.n} «${esc(src.t)}» <span class="badge b-violet">${items.length}</span></h3>${hid ? `<button class="lnk small" data-fres>إظهار ${hid} اقتراح تم تجاهله</button>` : ''}</div>
    <p class="muted small">${f.note ? esc(f.note) + ' ' : ''}اقتراحات مبنية على ما أدخلته في المرحلة السابقة. «قبول وتعديل» يفتح النموذج معبأً بالروابط لتراجعه قبل الحفظ، ولا يُحفظ شيء دون تأكيدك.</p>
    ${items.length ? `<ul class="feed-list">${items.slice(0, 6).map(li).join('')}</ul>${items.length > 6 ? `<details class="sub"><summary>عرض بقية الاقتراحات (${items.length - 6})</summary><ul class="feed-list">${items.slice(6).map(li).join('')}</ul></details>` : ''}` : '<p class="muted small">لا توجد اقتراحات جديدة.</p>'}</section>`;
}
function wireFeed(b) {
  const k = stageByNo(Number((location.hash.match(/build\/(\d+)/) || [])[1])).k; const all = FEEDS[k]().items;
  b.querySelectorAll('.feed-list li').forEach((el) => {
    const x = all.find((i) => i.key === el.dataset.fk); if (!x) return;
    el.querySelector('[data-facc]').onclick = () => (x.id ? editEntity(x.c, x.id, {}, x.opts) : editEntity(x.c, null, x.preset));
    const d = el.querySelector('[data-fdis]'); if (d) d.onclick = async () => { await S.backend.set('settings/plan', { feedDismissed: [...dismissed(), x.key] }); };
  });
  const r = b.querySelector('[data-fres]'); if (r) r.onclick = async () => { const keys = new Set(all.map((i) => i.key)); await S.backend.set('settings/plan', { feedDismissed: [...dismissed()].filter((x) => !keys.has(x)) }); };
}

/* ---------- قوائم الكيانات المشتركة ---------- */
const STRUCT_LINKS = {
  gaps: (d) => [byId('domains', d.domainId) && chip(byId('domains', d.domainId).name, 'violet'), d.priority && chip('أولوية ' + d.priority, d.priority === 'عالية' ? 'red' : d.priority === 'متوسطة' ? 'amber' : 'gray')],
  sgoals: (d) => [byId('domains', d.domainId) && chip(byId('domains', d.domainId).name, 'violet'), ...(d.gapIds || []).map((g) => byId('gaps', g) && chip('فجوة ' + (byId('gaps', g).code || ''), 'orange')), ...(d.priorityIds || []).map((p) => byId('priorities', p) && chip('أولوية ' + (byId('priorities', p).code || ''), 'blue'))],
  ogoals: (d) => [d.target && chip('المستهدف: ' + d.target, 'green'), d.start && chip(`${fmtShort(d.start)} ← ${fmtShort(d.end)}`, 'gray'), chip(`${col('kpis').filter((k) => k.ogoalId === d.id).length} مؤشر`, 'amber')],
  initiatives: (d) => [d.mandatory && chip('إلزامية', 'red'), d.requiresEvidence && chip('تتطلب أدلة', 'violet'), d.start && chip(`${fmtShort(d.start)} ← ${fmtShort(d.end)}`, 'gray'), chip(`${col('activities').filter((a) => a.initiativeId === d.id).length} نشاط`, 'teal')],
  activities: (d) => [d.start && chip(`${fmtShort(d.start)} ← ${fmtShort(d.end)}`, 'gray'), d.evidenceRequired && chip('يتطلب أدلة', 'violet')],
  kpis: (d) => [chip(d.direction === 'down' ? '↓ تنازلي' : '↑ تصاعدي', d.direction === 'down' ? 'violet' : 'blue'), chip(`الأساس: ${fmtNum(d.baseline)} · المستهدف: ${fmtNum(d.target)} ${d.unit || ''}`, 'green'), d.frequency && chip(d.frequency, 'gray'), d.rule80 === false && chip('دون قاعدة 80%', 'orange')],
};
const MAIN_TEXT = { gaps: 'gap', sgoals: 'text', ogoals: 'desc', initiatives: 'name', activities: 'name', kpis: 'name', priorities: 'title', domains: 'name', teams: 'name' };
const CHILDREN = { domains: [['gaps', 'domainId'], ['swot', 'domainId']], sgoals: [['ogoals', 'sgoalId']], ogoals: [['initiatives', 'ogoalId'], ['kpis', 'ogoalId']], initiatives: [['activities', 'initiativeId']] };

export function entityCards(c, items, { preset = {}, sub, actions } = {}) {
  if (!items.length) return empty('لا توجد عناصر بعد');
  return `<div class="ecards">${items.map((d, i) => {
    const owner = d.owner ? `<span class="own">${ic('users')} ${esc(refLabel(d.owner))}</span>` : '';
    return `<article class="ecard ${d.aiSuggested ? 'is-ai' : ''}" data-c="${c}" data-id="${d.id}">
      <div class="ec-h">${d.code ? `<code>${esc(d.code)}</code>` : ''}${d.status ? badge(d.status) : ''}${d.aiSuggested ? chip('مقترح المساعد — مقبول', 'violet') : ''}<span class="sp"></span>
        ${canEdit(c, d) ? `<button class="icon-btn sm" data-mv="-1" title="تحريك لأعلى" ${i === 0 ? 'disabled' : ''}>${ic('up')}</button><button class="icon-btn sm" data-mv="1" title="تحريك لأسفل" ${i === items.length - 1 ? 'disabled' : ''}>${ic('down')}</button><button class="icon-btn sm danger" data-del title="حذف">${ic('trash')}</button>` : ''}</div>
      <button class="ec-b" data-open><b>${esc(d[MAIN_TEXT[c]] || '(بلا عنوان)')}</b>${sub ? sub(d) : ''}</button>
      <div class="ec-f">${(STRUCT_LINKS[c] ? STRUCT_LINKS[c](d) : []).filter(Boolean).join('')}${owner}${actions ? actions(d) : ''}</div></article>`;
  }).join('')}</div>`;
}
export function wireCards(root, onAfter) {
  root.querySelectorAll('.ecard').forEach((el) => {
    const c = el.dataset.c, id = el.dataset.id;
    el.querySelector('[data-open]').onclick = () => editEntity(c, id);
    const del = el.querySelector('[data-del]'); if (del) del.onclick = () => delEntity(c, id);
    el.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => move(c, id, Number(b.dataset.mv), el.parentElement)));
  });
}
export async function delEntity(c, id) {
  const d = byId(c, id);
  const kids = (CHILDREN[c] || []).map(([kc, kk]) => [kc, col(kc).filter((x) => x[kk] === id).length]).filter((x) => x[1]);
  if (kids.length) return toast(`لا يمكن الحذف: مرتبط به ${kids.map(([kc, n]) => `${n} من ${ENT[kc].t}`).join(' و')}. احذفها أو انقلها أولاً`, 'err');
  if (!(await confirmDlg(`حذف «${entTitle(c, d)}»؟ يمكن استعادته لاحقاً من سلة المحذوفات (للمدير).`, { ok: 'حذف', danger: true }))) return;
  await remove(c, id); toast('تم الحذف');
}
async function move(c, id, dir, container) {
  const ids = [...container.querySelectorAll('.ecard')].map((e) => e.dataset.id);
  const i = ids.indexOf(id); const j = i + dir; if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await S.backend.batch(ids.map((x, k) => ({ op: 'set', path: `${c}/${x}`, data: { order: k + 1 } })));
}
const addBtn = (c, preset = {}, label) => canEdit(c, preset) || (can('editPlan') && !['review', 'approved'].includes(planStatus())) || (['initiatives', 'activities'].includes(c) && planStatus() === 'approved' && (can('editPlan') || can('editTeam'))) ? `<button class="btn primary sm" data-add="${c}" data-preset='${esc(JSON.stringify(preset))}'>${ic('plus')} ${label || 'إضافة ' + ENT[c].one}</button>` : '';
function wireAdds(root) { root.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => editEntity(b.dataset.add, null, JSON.parse(b.dataset.preset || '{}')))); }

/* ---------- المرحلة 1 ---------- */
const GRADES = ['الصف الأول', 'الصف الثاني', 'الصف الثالث', 'الصف الرابع', 'الصف الخامس', 'الصف السادس', 'الصف السابع', 'الصف الثامن', 'الصف التاسع', 'الصف العاشر', 'الصف الحادي عشر', 'الصف الثاني عشر'];
const RESOURCES = ['مختبرات علوم', 'مختبر حاسوب', 'مركز مصادر التعلم', 'قاعات متعددة الاستخدام', 'ملاعب وصالة رياضية', 'مسرح', 'عيادة مدرسية', 'سبورات تفاعلية', 'أجهزة حاسوب محمولة للطلبة', 'شبكة إنترنت لاسلكية', 'منصة تعلم إلكترونية', 'مقصف', 'حافلات مدرسية', 'غرفة أصحاب الهمم'];
const SCHOOL_FIELDS = [
  { k: 'name', l: 'اسم المدرسة', type: 'combo', opts: [SCHOOL.school], req: true, wide: true }, { k: 'country', l: 'الدولة', type: 'combo', opts: [SCHOOL.country] }, { k: 'ministry', l: 'الوزارة', type: 'combo', opts: [SCHOOL.ministry] },
  { k: 'zone', l: 'النطاق', type: 'combo', opts: [SCHOOL.zone], req: true }, { k: 'principal', l: 'مدير المدرسة', type: 'combo', opts: [SCHOOL.principal], req: true },
  { k: 'stage', l: 'المرحلة التعليمية', type: 'combo', opts: ['رياض الأطفال', 'الحلقة الأولى', 'الحلقة الثانية', 'الحلقة الثالثة', 'الحلقتان الثانية والثالثة'], req: true },
  { k: 'gender', l: 'نوع المدرسة', type: 'combo', opts: ['بنين', 'بنات', 'مشتركة'] },
  { k: 'grades', l: 'الصفوف الدراسية', type: 'fixed', value: 'الصف التاسع، الصف العاشر، الصف الحادي عشر، الصف الثاني عشر' },
  { k: 'tracks', l: 'المسارات', type: 'fixed', value: 'المسار العام، المسار المتقدم' }, { k: 'students', l: 'عدد الطلبة', type: 'number' }, { k: 'sections', l: 'عدد الشعب', type: 'number' },
  { k: 'teachers', l: 'عدد المعلمين', type: 'number' }, { k: 'staff', l: 'عدد الإداريين والفنيين', type: 'number' },
  { k: 'leadership', l: 'القيادة المدرسية (المنصب — الاسم، سطر لكل منصب)', type: 'textarea', req: true, ph: 'مدير المدرسة — راشد عبدالله الخوري\nنائب المدير — …' },
  { k: 'vision', l: 'رؤية المدرسة', type: 'textarea' }, { k: 'mission', l: 'رسالة المدرسة', type: 'textarea' }, { k: 'values', l: 'القيم', type: 'textarea' },
  { k: 'resources', l: 'الموارد المتاحة في المدرسة', type: 'chips', opts: RESOURCES, hint: 'جميع الموارد محددة مبدئياً؛ ألغِ تحديد أي مورد غير متوفر في مدرستك.' },
  { k: 'resourcesNotes', l: 'موارد جديدة أو إضافية', type: 'textarea', ph: 'اكتب أي مورد غير موجود في القائمة أعلاه، مورداً في كل سطر' },
  { k: 'notes', l: 'ملاحظات', type: 'textarea' }];
function stage1(b) {
  const sch = setting('school'); const ed = can('editPlan') && !['review', 'approved'].includes(planStatus()) || isP();
  b.innerHTML = `<section class="panel"><h3>${ic('school')} البيانات الأساسية والقيادة والموارد</h3><form class="grid-form" id="schf">${SCHOOL_FIELDS.map((f) => fieldHTML(f, { id: 1, resources: RESOURCES.join('، '), ...sch }, 'settings')).join('')}</form><div class="savestate" id="schs"></div></section>
  <section class="panel"><div class="ph"><h3>${ic('users')} الفرق واللجان</h3>${addBtn('teams')}</div><p class="muted">تظهر الفرق في قوائم «المسؤول» في جميع المراحل، ويمكن ربط حسابات المستخدمين بها.</p>${entityCards('teams', sortBy(col('teams')), { sub: (d) => `<small>${esc(d.kind || '')}${d.leader ? ' · الرئيس: ' + esc(refLabel(d.leader)) : ''}</small>` })}</section>`;
  const f = b.querySelector('#schf'); const st = b.querySelector('#schs');
  const fixed = Object.fromEntries(SCHOOL_FIELDS.filter((x) => x.type === 'fixed').map((x) => [x.k, x.value]));
  if (!sch.stage) fixed.stage = 'الحلقة الثالثة'; if (!sch.gender) fixed.gender = 'بنين'; if (sch.resources === undefined) fixed.resources = RESOURCES.join('، ');
  if (ed && Object.entries(fixed).some(([k, v]) => sch[k] !== v)) S.backend.set('settings/school', fixed).catch(() => {});
  if (!ed) f.querySelectorAll('input,textarea,select').forEach((x) => (x.disabled = true));
  else { const auto = debounce(async () => { st.textContent = 'جارٍ الحفظ…'; try { await S.backend.set('settings/school', { ...readForm(f, SCHOOL_FIELDS), updatedAt: nowISO(), updatedByName: S.me.name }); audit('تعديل', 'settings', 'school', 'بيانات المدرسة'); st.innerHTML = ic('check') + ' حُفظ تلقائياً'; } catch (e) { st.innerHTML = `<span class="warn">${ic('alert')} تعذر الحفظ: ${esc(e.message)}</span>`; } }, 900);
    wireForm(f, auto); flushers.add(() => auto.flush()); }
  wireCards(b); wireAdds(b);
}

/* ---------- المرحلة 2 ---------- */
const RC = { 'متميز': 'green', 'جيد': 'teal', 'مقبول': 'amber', 'يحتاج إلى تحسين': 'orange', 'يحتاج إلى تدخل عاجل': 'red' };
function stage2(b) {
  const ds = sortBy(col('domains'));
  b.innerHTML = `<div class="note">${ic('info')} المجالات أدناه قابلة للإضافة والحذف والتعديل وليست قائمة رسمية مغلقة. اكتب لكل مجال الوضع الحالي والشواهد من بيانات مدرستك الفعلية.</div>
   <div class="toolbar">${addBtn('domains', {}, 'إضافة مجال')}${!ds.length && can('editPlan') ? `<button class="btn" id="seed">${ic('plus')} إضافة المجالات الـ12 المقترحة في وثيقة المتطلبات</button>` : ''}</div>
   ${entityCards('domains', ds, { sub: (d) => `<div class="dom-meta">${d.rating ? chip(d.rating, RC[d.rating]) : chip('لم يُقيَّم', 'gray')}${['current', 'strengths', 'improvements', 'evidence', 'challenges'].map((k) => `<span class="${d[k] ? 'ok' : 'no'}">${ic(d[k] ? 'check' : 'minus')}${ENT.domains.fields.find((f) => f.k === k).l.replace('البيانات أو ', '')}</span>`).join('')}</div>${d.current ? `<p class="clip">${esc(d.current)}</p>` : ''}` })}`;
  const sd = b.querySelector('#seed'); if (sd) sd.onclick = async () => { await S.backend.batch(DEFAULT_DOMAINS.map((name, i) => ({ op: 'set', path: `domains/${S.backend.newId('domains')}`, data: { name, order: i + 1, createdAt: nowISO(), createdByName: S.me.name } }))); audit('إضافة', 'domains', null, 'المجالات المقترحة (12)'); toast('أُضيفت المجالات؛ عدّل أو احذف ما لا يناسب مدرستك'); };
  wireCards(b); wireAdds(b);
}

/* ---------- المرحلة 3 ---------- */
function stage3(b) {
  const sw = sortBy(col('swot'));
  b.innerHTML = `<div class="toolbar">${can('editPlan') && col('domains').some((d) => d.strengths || d.improvements) ? `<button class="btn" id="imp">${ic('download')} استيراد نقاط القوة وجوانب التحسين من التشخيص</button>` : ''}</div>
  <div class="swot">${Object.entries(SWOT_T).map(([k, v]) => `<section class="sq sq-${k}"><header><b>${v.t}</b><span class="badge b-${v.c}">${sw.filter((x) => x.type === k).length}</span>${addBtn('swot', { type: k }, 'إضافة')}</header>
    ${sw.filter((x) => x.type === k).map((x) => `<div class="sitem ${x.aiSuggested ? 'is-ai' : ''}" data-id="${x.id}"><button data-open>${esc(x.text)}</button><div>${byId('domains', x.domainId) ? chip(byId('domains', x.domainId).name, 'violet') : chip('بلا مجال', 'red')}${x.evidence ? chip('شواهد', 'green') : ''}${canEdit('swot', x) ? `<button class="icon-btn sm danger" data-del>${ic('trash')}</button>` : ''}</div></div>`).join('') || '<p class="muted small">لا توجد عناصر بعد</p>'}</section>`).join('')}</div>`;
  b.querySelectorAll('.sitem').forEach((el) => { el.querySelector('[data-open]').onclick = () => editEntity('swot', el.dataset.id); const d = el.querySelector('[data-del]'); if (d) d.onclick = () => delEntity('swot', el.dataset.id); });
  wireAdds(b);
  const im = b.querySelector('#imp'); if (im) im.onclick = async () => {
    const ex = new Set(col('swot').map((x) => x.type + '|' + x.domainId + '|' + x.text.trim()));
    const ops = [];
    for (const d of col('domains')) for (const [k, t] of [['strengths', 'S'], ['improvements', 'W']]) for (const line of String(d[k] || '').split(/\n+/).map((x) => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean)) if (!ex.has(t + '|' + d.id + '|' + line)) ops.push({ op: 'set', path: `swot/${S.backend.newId('swot')}`, data: { type: t, text: line, domainId: d.id, evidence: d.evidence || '', createdAt: nowISO(), createdByName: S.me.name, fromDiagnosis: true } });
    if (!ops.length) return toast('لا توجد عناصر جديدة للاستيراد', 'info');
    await S.backend.batch(ops); audit('إضافة', 'swot', null, `استيراد ${ops.length} عنصراً من التشخيص`); toast(`استُورد ${ops.length} عنصراً. أضف الفرص والتهديدات يدوياً`);
  };
}

/* ---------- المرحلة 4 ---------- */
function stage4(b) {
  const gs = sortBy(col('gaps'));
  b.innerHTML = `<div class="toolbar">${addBtn('gaps')}</div>
  ${entityCards('gaps', gs, { sub: (d) => `<div class="gapline"><span><small>الحالي</small>${esc(d.current || '—')}</span>${ic('left')}<span><small>المستهدف</small>${esc(d.target || '—')}</span></div>` })}`;
  wireCards(b); wireAdds(b);
}

/* ---------- المرحلة 5 ---------- */
export const prioScore = (p) => ['impact', 'importance', 'urgency', 'feasibility', 'diagLink'].reduce((s, k) => s + (Number(p[k]) || 0), 0);
function stage5(b) {
  const ps = sortBy(col('priorities'));
  b.innerHTML = `<div class="note">${ic('info')} قيّم كل أولوية من 1 إلى 5 في المعايير الخمسة (الأثر، الأهمية، الاستعجال، إمكانية التنفيذ، الارتباط بالتشخيص). الدرجة الكلية من 25، ويمكنك الترتيب حسبها أو يدوياً ثم اعتماد الأولويات.</div>
  <div class="toolbar">${addBtn('priorities')}${ps.length > 1 && canEdit('priorities', {}) ? `<button class="btn" id="sortS">${ic('prio')} ترتيب حسب الدرجة</button>` : ''}${ps.some((p) => p.decision !== 'معتمدة') && canEdit('priorities', {}) ? `<button class="btn" id="apAll">${ic('check')} اعتماد جميع الأولويات المكتملة</button>` : ''}</div>
  ${entityCards('priorities', ps, { sub: (d) => `<div class="scorebar"><b>${prioScore(d)}<small>/25</small></b><span style="--w:${prioScore(d) * 4}%"></span></div><div class="dom-meta">${[['impact', 'الأثر'], ['importance', 'الأهمية'], ['urgency', 'الاستعجال'], ['feasibility', 'التنفيذ'], ['diagLink', 'التشخيص']].map(([k, l]) => `<span>${l}: <b>${d[k] || '—'}</b></span>`).join('')}</div>`,
    actions: (d) => `${chip(d.decision || 'مقترحة', d.decision === 'معتمدة' ? 'green' : d.decision === 'مؤجلة' ? 'gray' : 'amber')}${(d.gapIds || []).map((g) => byId('gaps', g) ? chip(byId('gaps', g).code || 'فجوة', 'orange') : '').join('')}` })}`;
  wireCards(b); wireAdds(b);
  const so = b.querySelector('#sortS'); if (so) so.onclick = async () => { const sorted = [...ps].sort((a, c) => prioScore(c) - prioScore(a)); await S.backend.batch(sorted.map((p, i) => ({ op: 'set', path: `priorities/${p.id}`, data: { order: i + 1 } }))); audit('تعديل', 'priorities', null, 'إعادة ترتيب الأولويات حسب الدرجة'); };
  const ap = b.querySelector('#apAll'); if (ap) ap.onclick = async () => { const ok = ps.filter((p) => (p.gapIds || []).length && prioScore(p) > 0 && p.decision !== 'مؤجلة'); await S.backend.batch(ok.map((p) => ({ op: 'set', path: `priorities/${p.id}`, data: { decision: 'معتمدة' } }))); audit('اعتماد', 'priorities', null, `اعتماد ${ok.length} أولوية`); toast(`اعتُمدت ${ok.length} أولوية`); };
}

/* ---------- المراحل 6–10 ---------- */
function stage6(b) {
  b.innerHTML = `<div class="note">${ic('info')} صِغ الهدف الاستراتيجي بحيث يكون واضحاً وقابلاً للقياس، واربطه بأولوية معتمدة وبالفجوات التي يعالجها، وحدّد معيار النجاح والمسؤول.</div>
  <div class="toolbar">${addBtn('sgoals')}</div>${entityCards('sgoals', sortBy(col('sgoals')), { sub: (d) => d.criterion ? `<small>معيار النجاح: ${esc(d.criterion)}</small>` : '' })}`;
  wireCards(b); wireAdds(b);
}
function grouped(b, c, parentCol, key, intro) {
  const parents = sortBy(col(parentCol));
  const orphans = col(c).filter((x) => !byId(parentCol, x[key]));
  b.innerHTML = (intro ? `<div class="note">${ic('info')} ${intro}</div>` : '') + (parents.length ? parents.map((p) => `<section class="group"><header><code>${esc(p.code || '')}</code><b>${esc(p[MAIN_TEXT[parentCol]] || '')}</b>${addBtn(c, { [key]: p.id }, 'إضافة ' + ENT[c].one)}</header>${entityCards(c, sortBy(col(c).filter((x) => x[key] === p.id)))}</section>`).join('') : empty(`أضف ${ENT[parentCol].t} أولاً`, `<a class="btn sm" href="#/build/${stageNo({ sgoals: 'sgoals', ogoals: 'ogoals', initiatives: 'init' }[parentCol])}">انتقل إلى المرحلة ${stageNo({ sgoals: 'sgoals', ogoals: 'ogoals', initiatives: 'init' }[parentCol])}</a>`))
    + (orphans.length ? `<section class="group orphan"><header>${ic('alert')}<b>عناصر غير مرتبطة (يتيمة)</b></header>${entityCards(c, orphans)}</section>` : '');
  wireCards(b); wireAdds(b);
}
const stage7 = (b) => grouped(b, 'ogoals', 'sgoals', 'sgoalId', 'لكل هدف استراتيجي أهداف تشغيلية منبثقة منه، لكل منها نتيجة قابلة للقياس ومستهدف وفترة زمنية ومسؤول تنفيذ.');
const stage8 = (b) => grouped(b, 'initiatives', 'ogoals', 'ogoalId', 'حدّد لكل مبادرة ما إذا كانت إلزامية وتتطلب أدلة؛ المبادرات التي تتطلب أدلة لا تُعتمد إلا بعد كتابة النشاط الأول وإرفاق ملف PDF واحد على الأقل.');
const stage9 = (b) => grouped(b, 'activities', 'initiatives', 'initiativeId', 'قسّم كل مبادرة إلى أنشطة وإجراءات تنفيذية بتواريخ ومسؤولين. أضف «المكلّفين بالتنفيذ» من الحسابات ليتمكنوا من تحديث التنفيذ ورفع الأدلة.');
function stage10(b) {
  grouped(b, 'kpis', 'ogoals', 'ogoalId', 'المؤشر التصاعدي يتحسن بالارتفاع (مثل نسبة النجاح)، والتنازلي يتحسن بالانخفاض (مثل نسبة الغياب)؛ يُحتسب كل منهما بطريقة صحيحة. يمكن ربط المؤشر أيضاً بهدف استراتيجي أو مبادرة أو نشاط.');
  const other = col('kpis').filter((k) => !k.ogoalId && (k.sgoalId || k.initiativeId || k.activityId));
  if (other.length) { b.insertAdjacentHTML('beforeend', `<section class="group"><header><b>مؤشرات مرتبطة بعناصر أخرى</b></header>${entityCards('kpis', other)}</section>`); wireCards(b.lastElementChild); }
  b.insertAdjacentHTML('afterbegin', `<details class="sub tester"><summary>${ic('kpi')} تجربة احتساب مؤشر (لا تُحفظ)</summary><div class="grid-form">
    <label class="fld"><span>النوع</span><select id="tD"><option value="up">تصاعدي</option><option value="down">تنازلي</option></select></label>
    <label class="fld"><span>المستهدف</span><input id="tT" type="number" step="any" value=""></label><label class="fld"><span>القيمة الفعلية</span><input id="tA" type="number" step="any" value=""></label>
    <label class="fld chk"><input type="checkbox" id="tR" checked><span>تطبيق قاعدة 80%</span></label></div><div id="tOut" class="note"></div></details>`);
  const run = () => { const T = b.querySelector('#tT').value, A = b.querySelector('#tA').value; const out = b.querySelector('#tOut'); if (T === '' || A === '') { out.textContent = 'أدخل المستهدف والقيمة الفعلية'; return; } const e = kpiEval({ direction: b.querySelector('#tD').value, target: Number(T), rule80: b.querySelector('#tR').checked, readings: [{ value: Number(A), date: '1' }] }); out.innerHTML = `${badge(e.status, KPI_STATUS)} ${esc(e.basis)}`; };
  b.querySelectorAll('#tD,#tT,#tA,#tR').forEach((x) => (x.oninput = x.onchange = run)); run();
}

/* ---------- المرحلة 11 ---------- */
function stage11(b) {
  b.innerHTML = `<div class="toolbar">${addBtn('events', { type: 'نقطة متابعة' }, 'إضافة موعد أو نقطة متابعة')}</div><div id="calbox"></div>`;
  wireAdds(b); renderCalendar(b.querySelector('#calbox'));
}

/* ---------- المرحلة 12 ---------- */
function stage12(b) {
  const rows = [['sgoals', 'هدف استراتيجي'], ['ogoals', 'هدف تشغيلي'], ['initiatives', 'مبادرة'], ['activities', 'نشاط']].flatMap(([c, l]) => sortBy(col(c)).map((d) => ({ c, l, d })));
  if (!rows.length) { b.innerHTML = empty('أضف الأهداف والمبادرات والأنشطة أولاً'); return; }
  const cell = (v) => (v ? esc(v) : '<span class="miss">—</span>');
  b.innerHTML = `<div class="note">${ic('info')} اضغط أي صف لتحديد المسؤول الرئيسي وفريق التنفيذ وجهتي المتابعة والاعتماد والموارد البشرية والمادية والتقنية.</div>
  <div class="tbl-wrap"><table class="tbl matrix"><thead><tr><th>العنصر</th><th>المسؤول الرئيسي</th><th>فريق التنفيذ</th><th>جهة المتابعة</th><th>جهة الاعتماد</th><th>الموارد البشرية</th><th>المادية</th><th>التقنية</th></tr></thead><tbody>
  ${rows.map(({ c, l, d }) => `<tr data-c="${c}" data-id="${d.id}" class="lv-${c}"><td><small>${l}</small> <code>${esc(d.code || '')}</code> ${esc(String(d[MAIN_TEXT[c]] || '').slice(0, 70))}</td><td>${cell(refLabel(d.owner))}</td><td>${cell(refLabel(d.execTeam))}</td><td>${cell(refLabel(d.followUp))}</td><td>${cell(refLabel(d.approver))}</td><td>${cell(d.resHuman)}</td><td>${cell(d.resMaterial)}</td><td>${cell(d.resTech)}</td></tr>`).join('')}</tbody></table></div>`;
  b.querySelectorAll('tbody tr').forEach((tr) => (tr.onclick = () => editEntity(tr.dataset.c, tr.dataset.id, {}, { fields: ['owner', 'execTeam', 'followUp', 'approver', 'resHuman', 'resMaterial', 'resTech'], title: 'المسؤوليات والموارد' })));
}

/* ---------- مرحلة المراجعة والاعتماد ---------- */
function stageReview(b) {
  const ps = planStatus(); const plan = setting('plan'); const exArr = plan.exceptions || []; const ex = Object.fromEntries((Array.isArray(exArr) ? exArr : []).map((e) => [e.key, e]));
  const issues = reviewIssues(); const open = issues.filter((i) => !ex[i.key]); const errs = open.filter((i) => i.sev === 'err'); const warns = open.filter((i) => i.sev === 'warn');
  const excepted = issues.filter((i) => ex[i.key]);
  const versions = sortBy(col('versions'), 'n');
  const row = (i) => `<li class="iss ${i.sev}"><span>${ic(i.sev === 'err' ? 'alert' : 'info')}</span><div><b>${esc(i.msg)}</b>${i.title ? `<small>${esc(i.title)}</small>` : ''}${ex[i.key] ? `<small class="exc">استثناء موثق: ${esc(ex[i.key].reason)} — ${esc(ex[i.key].by)}</small>` : ''}</div><span class="sp"></span>
    ${i.id ? `<button class="btn sm" data-fix="${i.col}|${i.id}">${ic('edit')} معالجة</button>` : i.stage ? `<a class="btn sm" href="#/build/${i.stage}">${ic('left')} المرحلة ${i.stage}</a>` : ''}
    ${(isP() || can('editPlan')) && ps !== 'approved' ? (ex[i.key] ? `<button class="btn sm ghost" data-unex="${esc(i.key)}">إلغاء الاستثناء</button>` : `<button class="btn sm ghost" data-ex="${esc(i.key)}">توثيق استثناء</button>`) : ''}</li>`;
  b.innerHTML = `<div class="stats mini">
    <div class="stat c6"><div><span class="lbl">نواقص يجب معالجتها</span><b class="val">${errs.length}</b></div></div>
    <div class="stat c11"><div><span class="lbl">ملاحظات للمراجعة</span><b class="val">${warns.length}</b></div></div>
    <div class="stat c3"><div><span class="lbl">استثناءات موثقة</span><b class="val">${excepted.length}</b></div></div>
    <div class="stat c2"><div><span class="lbl">حالة الخطة</span><b class="val sm">${badge(derivedPlanStatus(), PLAN_STATUS)}</b></div></div></div>
  <section class="panel approve-box">${approveBox(ps, errs, plan)}</section>
  ${planSummary()}
  <section class="panel"><h3>${ic('review')} تقرير الفحص الآلي للترابط والاكتمال</h3>
   ${!issues.length ? `<div class="note ok">${ic('check')} لم يُكتشف أي نقص: جميع العناصر مترابطة ومكتملة.</div>` : ''}
   ${errs.length ? `<h4 class="err-h">نواقص (${errs.length})</h4><ul class="issues">${errs.map(row).join('')}</ul>` : ''}
   ${warns.length ? `<h4 class="warn-h">ملاحظات (${warns.length})</h4><ul class="issues">${warns.map(row).join('')}</ul>` : ''}
   ${excepted.length ? `<details class="sub"><summary>الاستثناءات الموثقة (${excepted.length})</summary><ul class="issues">${excepted.map(row).join('')}</ul></details>` : ''}</section>
  <section class="panel"><h3>${ic('history')} سجل اعتماد الخطة وإصداراتها</h3>${versions.length ? `<ul class="list">${versions.map((v) => `<li><span><b>الإصدار ${v.n}</b> — ${esc(v.note || '')}</span><small>${esc(v.byName)} · ${fmtDate(v.at)}</small></li>`).join('')}</ul>` : empty('لا توجد إصدارات معتمدة بعد')}
   ${(plan.history || []).length ? `<details class="sub"><summary>سجل قرارات الخطة</summary><ul class="list">${[...plan.history].reverse().map((h) => `<li><span>${esc(h.action)}${h.note ? ' — ' + esc(h.note) : ''}</span><small>${esc(h.by)} · ${fmtDate(h.at)}</small></li>`).join('')}</ul></details>` : ''}</section>`;
  b.querySelectorAll('[data-fix]').forEach((x) => (x.onclick = () => { const [c, id] = x.dataset.fix.split('|'); editEntity(c, id); }));
  b.querySelectorAll('[data-ed]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const [c, id] = x.dataset.ed.split('|'); editEntity(c, id); }));
  b.querySelectorAll('[data-ex]').forEach((x) => (x.onclick = async () => { const r = await askText('توثيق سبب الاستثناء', 'سبب استثناء هذه الملاحظة من شروط الاعتماد'); if (!r) return; await S.backend.set('settings/plan', { exceptions: [...Object.values(ex), { key: x.dataset.ex, reason: r, by: S.me.name, at: nowISO() }] }); audit('توثيق استثناء', 'settings', 'plan', r); }));
  b.querySelectorAll('[data-unex]').forEach((x) => (x.onclick = async () => { await S.backend.set('settings/plan', { exceptions: Object.values(ex).filter((e) => e.key !== x.dataset.unex) }); audit('إلغاء استثناء', 'settings', 'plan', x.dataset.unex); }));
  wireApprove(b, errs);
}
// ملخص مترابط للخطة: من التشخيص حتى الجدول الزمني، مع حالة كل مرحلة والانتقال إليها
function planSummary() {
  const sch = setting('school');
  const rows = [['diag', 'نتائج التشخيص', `${col('domains').length} مجال · ${col('domains').filter((d) => d.rating).length} مُقيَّم`],
    ['swot', 'تحليل SWOT', Object.entries(SWOT_T).map(([k, v]) => `${v.t}: ${col('swot').filter((x) => x.type === k).length}`).join(' · ')],
    ['gaps', 'الفجوات', `${col('gaps').length} فجوة`], ['prio', 'الأولويات', `${col('priorities').length} أولوية · ${col('priorities').filter((p) => p.decision === 'معتمدة').length} معتمدة`],
    ['sgoals', 'الأهداف الاستراتيجية', `${col('sgoals').length} هدف`], ['ogoals', 'الأهداف التشغيلية', `${col('ogoals').length} هدف`], ['init', 'المبادرات', `${col('initiatives').length} مبادرة`],
    ['acts', 'الأنشطة', `${col('activities').length} نشاط`], ['kpis', 'مؤشرات الأداء', `${col('kpis').length} مؤشر`],
    ['resp', 'المسؤوليات', `${[...col('sgoals'), ...col('ogoals'), ...col('initiatives'), ...col('activities')].filter((d) => d.owner).length} عنصر محدد المسؤول`],
    ['time', 'الجدول الزمني', `${[...col('initiatives'), ...col('activities')].filter((d) => d.start && d.end).length} عنصر محدد التواريخ`]].sort((a, b) => stageNo(a[0]) - stageNo(b[0]));
  const own = (d) => (d.owner ? `<small class="own">${ic('users')} ${esc(refLabel(d.owner))}</small>` : '<small class="miss">بلا مسؤول</small>');
  const dates = (d) => (d.start ? `<small>${fmtShort(d.start)} ← ${fmtShort(d.end)}</small>` : '<small class="miss">بلا تواريخ</small>');
  const kp = (f, id) => col('kpis').filter((k) => k[f] === id).map((k) => `<span class="badge b-amber">${ic('kpi')} ${esc(k.code || '')} ${esc(k.name)}${k.target !== undefined && k.target !== '' ? ` · ${fmtNum(k.target)} ${esc(k.unit || '')}` : ''}</span>`).join('');
  const node = (c, d, inner) => `<li><a href="#" class="tn" data-ed="${c}|${d.id}"><code>${esc(d.code || '')}</code> ${esc(entTitle(c, d))}</a> ${own(d)} ${['initiatives', 'activities', 'ogoals'].includes(c) ? dates(d) : ''} ${kp({ sgoals: 'sgoalId', ogoals: 'ogoalId', initiatives: 'initiativeId', activities: 'activityId' }[c], d.id)}${inner || ''}</li>`;
  const tree = sortBy(col('sgoals')).map((g) => node('sgoals', g, `<ul>${sortBy(col('ogoals').filter((o) => o.sgoalId === g.id)).map((o) => node('ogoals', o, `<ul>${sortBy(col('initiatives').filter((i) => i.ogoalId === o.id)).map((i) => node('initiatives', i, `<ul>${sortBy(col('activities').filter((a) => a.initiativeId === i.id)).map((a) => node('activities', a)).join('')}</ul>`)).join('')}</ul>`)).join('')}</ul>`)).join('');
  return `<section class="panel"><h3>${ic('reports')} ملخص الخطة المترابط</h3>
    <div class="tbl-wrap"><table class="tbl sumtbl"><thead><tr><th>المرحلة</th><th>المحتوى</th><th>الحالة</th><th></th></tr></thead><tbody>
    ${rows.map(([k, t, v]) => { const n = stageNo(k), st = stageState(n); return `<tr><td><b>${n}. ${t}</b></td><td>${v}</td><td>${st.st === 'done' ? chip('مكتملة', 'green') : st.st === 'partial' ? chip('تحتاج استكمال', 'amber') : chip('لم تبدأ', 'gray')}</td><td><a class="btn sm" href="#/build/${n}">${ic('left')} فتح</a></td></tr>`; }).join('')}</tbody></table></div>
    <details class="sub" ${col('sgoals').length && col('sgoals').length <= 6 ? 'open' : ''}><summary>${ic('ogoals')} شجرة الترابط: هدف استراتيجي ← تشغيلي ← مبادرة ← نشاط ← مؤشر</summary>${tree ? `<ul class="ptree">${tree}</ul>` : empty('لا توجد أهداف بعد')}</details></section>`;
}
function approveBox(ps, errs, plan) {
  if (ps === 'approved') return `<div class="note ok">${ic('shield')} <b>الخطة معتمدة</b> — اعتمدها ${esc(plan.approvedBy || '')} بتاريخ ${fmtDate(plan.approvedAt)} (الإصدار ${plan.version || 1}). أصبحت أقسام التنفيذ والمتابعة مفعلة.</div>${isP() ? `<button class="btn" id="revise">${ic('edit')} فتح تعديل الخطة (دورة تعديل جديدة)</button>` : ''}`;
  const canRev = can('editPlan') || isP();
  let h = `<h3>${ic('approve')} المراجعة والاعتماد</h3>`;
  if (ps === 'review') h += `<div class="note warn">${ic('clock')} الخطة جاهزة للمراجعة منذ ${fmtDate(plan.submittedAt)} — أرسلها ${esc(plan.submittedBy || '')}.</div>`;
  if (ps === 'revision') h += `<div class="note warn">${ic('edit')} الخطة في دورة تعديل بعد اعتماد الإصدار ${plan.version || 1}. أعد اعتمادها بعد إنهاء التعديلات.</div>`;
  h += `<div class="btns">`;
  if (canRev && ps !== 'review') h += `<button class="btn" id="toReview" ${errs.length ? 'disabled' : ''}>${ic('send')} إرسال الخطة للمراجعة</button>`;
  if (isP()) h += `<button class="btn primary" id="approvePlan" ${errs.length ? 'disabled' : ''}>${ic('shield')} اعتماد الخطة وتثبيت نسختها</button>`;
  if (isP() && ps === 'review') h += `<button class="btn" id="backBuild">${ic('undo')} إعادتها للإعداد مع ملاحظات</button>`;
  h += `</div>`;
  if (errs.length) h += `<p class="muted small">${ic('lock')} لا يمكن الاعتماد قبل معالجة النواقص أو توثيق سبب استثنائها.</p>`;
  return h;
}
function wireApprove(b, errs) {
  const pl = (data, action, note) => S.backend.set('settings/plan', { ...data, history: [...(setting('plan').history || []), { action, note: note || '', by: S.me.name, at: nowISO() }] });
  const t = b.querySelector('#toReview'); if (t) t.onclick = async () => { if (!(await confirmDlg('إرسال الخطة إلى مدير المدرسة للمراجعة؟ سيتوقف تعديلها حتى تُعاد أو تُعتمد.'))) return; await pl({ status: 'review', submittedAt: nowISO(), submittedBy: S.me.name }, 'إرسال للمراجعة'); audit('إرسال للمراجعة', 'settings', 'plan', 'الخطة التشغيلية'); toast('أُرسلت الخطة للمراجعة'); };
  const bb = b.querySelector('#backBuild'); if (bb) bb.onclick = async () => { const n = await askText('إعادة الخطة للإعداد', 'الملاحظات المطلوب معالجتها'); if (!n) return; await pl({ status: 'building' }, 'إعادة للإعداد', n); audit('إعادة للإعداد', 'settings', 'plan', n); };
  const rv = b.querySelector('#revise'); if (rv) rv.onclick = async () => { const n = await askText('فتح تعديل الخطة', 'سبب التعديل'); if (!n) return; await pl({ status: 'revision' }, 'فتح دورة تعديل', n); audit('فتح تعديل الخطة', 'settings', 'plan', n); };
  const ap = b.querySelector('#approvePlan'); if (ap) ap.onclick = async () => {
    if (errs.length) return;
    const note = await askText('اعتماد الخطة التشغيلية', 'ملاحظة الاعتماد (اختيارية)', { req: false, ok: 'اعتماد' }); if (note === null) return;
    await approvePlan(note); toast('اعتُمدت الخطة وثُبّتت نسختها المعتمدة');
  };
}
export async function approvePlan(note) {
  const plan = setting('plan'); const n = (col('versions').reduce((m, v) => Math.max(m, v.n || 0), 0)) + 1;
  const snap = {}; for (const c of PLAN_COLS) snap[c] = col(c); snap.school = setting('school');
  const json = JSON.stringify(snap); const vid = S.backend.newId('versions'); const parts = json.match(/[\s\S]{1,700000}/g) || [''];
  await S.backend.set(`versions/${vid}`, { n, at: nowISO(), byName: S.me.name, note: note || (n === 1 ? 'الاعتماد الأول للخطة' : 'إعادة اعتماد بعد التعديل'), parts: parts.length, counts: Object.fromEntries(PLAN_COLS.map((c) => [c, col(c).length])) });
  for (let i = 0; i < parts.length; i++) await S.backend.set(`versions/${vid}/parts/${i}`, { i, d: parts[i] });
  const ops = [];
  for (const c of ['sgoals', 'ogoals', 'initiatives', 'activities']) for (const d of col(c)) if (!d.status || d.status === 'draft' || d.status === 'review' || d.status === 'returned') ops.push({ op: 'set', path: `${c}/${d.id}`, data: { status: 'approved', approvedAt: nowISO(), approvedBy: S.me.name } });
  await S.backend.batch(ops);
  await S.backend.set('settings/plan', { status: 'approved', approvedAt: nowISO(), approvedBy: S.me.name, version: n, history: [...(plan.history || []), { action: `اعتماد الخطة (الإصدار ${n})`, note: note || '', by: S.me.name, at: nowISO() }] });
  audit('اعتماد', 'settings', 'plan', `اعتماد الخطة التشغيلية — الإصدار ${n}`);
}

const STAGE_FN = { school: stage1, diag: stage2, swot: stage3, gaps: stage4, prio: stage5, sgoals: stage6, ogoals: stage7, init: stage8, acts: stage9, kpis: stage10, time: stage11, resp: stage12, review: stageReview };
