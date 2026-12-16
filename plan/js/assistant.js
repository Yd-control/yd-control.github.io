// المساعد الذكي: اتصال مباشر بـ Claude (عند إعداد المفتاح) أو النسخ إلى Claude — يقترح ولا يعتمد شيئاً تلقائياً
import { S, col, byId, setting, esc, nl2br, ic, toast, modal, chip, sortBy, save, editEntity, canEdit, can, entTitle, refLabel, nowISO, audit, nextCode, isP } from './core.js?v=14';
import { ENT, SWOT_T, SCHOOL, stageByNo } from './schema.js?v=14';
import { reviewIssues, kpiEval } from './calc.js?v=14';

export const DEFAULT_MODEL = 'claude-opus-5-5';
const TASKS = {
  diag: [['diag', 'تحليل بيانات التشخيص واكتشاف ما ينقصها', null]],
  swot: [['swot', 'اقتراح عناصر SWOT من بيانات التشخيص', 'swot']],
  gaps: [['gaps', 'تحديد الفجوات المحتملة من التشخيص وSWOT', 'gaps']],
  prio: [['priorities', 'اقتراح الأولويات الاستراتيجية وتقييمها', 'priorities']],
  sgoals: [['sgoals', 'اقتراح أهداف استراتيجية مرتبطة بالأولويات والفجوات', 'sgoals'], ['sgoals_fix', 'تحسين صياغة الأهداف الاستراتيجية الحالية', 'sgoals']],
  ogoals: [['ogoals', 'اقتراح أهداف تشغيلية منبثقة من الأهداف الاستراتيجية', 'ogoals'], ['ogoals_fix', 'تحسين صياغة الأهداف التشغيلية الحالية', 'ogoals']],
  init: [['initiatives', 'اقتراح مبادرات للأهداف التشغيلية', 'initiatives']],
  acts: [['activities', 'اقتراح أنشطة وإجراءات للمبادرات', 'activities']],
  kpis: [['kpis', 'اقتراح مؤشرات أداء قابلة للقياس', 'kpis']],
  review: [['review', 'مراجعة الترابط بين عناصر الخطة وكشف التكرار والتعارض', null]],
  improve: [['improve', 'اقتراح إجراءات تحسين للتعثر الحالي', 'improvements']],
  summary: [['summary', 'تلخيص نتائج الخطة والتنفيذ', null]],
};
// الحقول المسموح للمساعد باقتراحها لكل كيان
const ALLOWED = {
  swot: ['type', 'text', 'domainId', 'evidence', 'notes'],
  gaps: ['domainId', 'swotIds', 'current', 'target', 'gap', 'impact', 'priority', 'need', 'evidence'],
  priorities: ['title', 'domainId', 'gapIds', 'impact', 'importance', 'urgency', 'feasibility', 'diagLink', 'notes'],
  sgoals: ['text', 'domainId', 'priorityIds', 'gapIds', 'outcome', 'criterion'],
  ogoals: ['sgoalId', 'desc', 'result', 'indicator', 'target', 'start', 'end'],
  initiatives: ['name', 'desc', 'ogoalId', 'audience', 'outcomes', 'resources', 'start', 'end', 'requiresEvidence', 'evidenceNotes'],
  activities: ['name', 'desc', 'initiativeId', 'start', 'end', 'mechanism', 'output', 'resources', 'evidenceRequired'],
  kpis: ['name', 'definition', 'formula', 'unit', 'direction', 'target', 'frequency', 'source', 'ogoalId', 'sgoalId', 'initiativeId', 'rule80'],
  improvements: ['problem', 'cause', 'impact', 'action', 'sourceType'],
};

const pick = (d, keys) => { const o = { id: d.id }; for (const k of keys) if (d[k] !== undefined && d[k] !== '' && d[k] !== null && !(Array.isArray(d[k]) && !d[k].length)) o[k] = d[k]; return o; };
function context(task, extra) {
  const sch = setting('school');
  const ctx = { school: { name: sch.name || SCHOOL.school, zone: sch.zone, stage: sch.stage, grades: sch.grades, students: sch.students, teachers: sch.teachers, leadership: sch.leadership, resources: sch.resources, vision: sch.vision, mission: sch.mission }, academicYear: SCHOOL.year };
  const need = {
    diag: ['domains'], swot: ['domains', 'swot'], gaps: ['domains', 'swot', 'gaps'], priorities: ['domains', 'gaps', 'priorities'],
    sgoals: ['domains', 'gaps', 'priorities', 'sgoals'], sgoals_fix: ['gaps', 'priorities', 'sgoals'], ogoals: ['sgoals', 'ogoals'], ogoals_fix: ['sgoals', 'ogoals'],
    initiatives: ['sgoals', 'ogoals', 'initiatives', 'teams'], activities: ['ogoals', 'initiatives', 'activities'], kpis: ['sgoals', 'ogoals', 'initiatives', 'kpis'],
    review: ['domains', 'gaps', 'priorities', 'sgoals', 'ogoals', 'initiatives', 'activities', 'kpis'], improve: ['ogoals', 'initiatives', 'activities', 'kpis', 'improvements'], summary: ['sgoals', 'ogoals', 'initiatives', 'activities', 'kpis', 'improvements'],
  }[task] || [];
  const F = { domains: ['name', 'current', 'strengths', 'improvements', 'evidence', 'challenges', 'rating', 'notes'], swot: ['type', 'text', 'domainId', 'evidence'], gaps: ['code', 'domainId', 'current', 'target', 'gap', 'impact', 'priority', 'need', 'evidence'], priorities: ['code', 'title', 'gapIds', 'impact', 'importance', 'urgency', 'feasibility', 'diagLink', 'decision'], sgoals: ['code', 'text', 'domainId', 'gapIds', 'priorityIds', 'outcome', 'criterion'], ogoals: ['code', 'sgoalId', 'desc', 'result', 'target', 'start', 'end'], initiatives: ['code', 'name', 'desc', 'ogoalId', 'start', 'end', 'requiresEvidence', 'mandatory'], activities: ['code', 'name', 'initiativeId', 'start', 'end', 'status', 'progress', 'stallReason'], kpis: ['code', 'name', 'unit', 'direction', 'baseline', 'target', 'ogoalId'], teams: ['name', 'kind'], improvements: ['problem', 'action', 'status'] };
  for (const c of need) ctx[c] = sortBy(col(c)).map((d) => pick(d, F[c]));
  if (['improve', 'summary', 'review'].includes(task) && ctx.kpis) ctx.kpis = ctx.kpis.map((k) => { const e = kpiEval(byId('kpis', k.id)); return { ...k, actual: e.actual, status: e.status }; });
  if (task === 'review') ctx.automaticCheckFindings = reviewIssues().map((i) => `${i.sev === 'err' ? 'نقص' : 'ملاحظة'}: ${i.msg} — ${i.title}`);
  if (extra?.kpiId) ctx.focusKpi = ctx.kpis?.find((k) => k.id === extra.kpiId);
  return ctx;
}
function buildPrompt(task, label, entity, ctx, userNote) {
  const sys = `أنت مساعد تخطيط تربوي يعمل داخل تطبيق «الخطة التشغيلية» لمدرسة في دولة الإمارات العربية المتحدة، ويكتب بالعربية الفصحى الواضحة.
قواعد إلزامية:
1. اعتمد فقط على بيانات المدرسة الواردة في JSON أدناه. لا تخترع نتائج أو أرقاماً أو نسباً أو شواهد أو أسماء غير موجودة فيها. إذا كانت البيانات غير كافية فاذكر ذلك في notes واقترح ما يجب جمعه بدلاً من الافتراض.
2. ميّز بوضوح بين بيانات المدرسة الفعلية ومقترحاتك: كل مقترح هو اقتراح للمراجعة، ويذكر basedOn ما استند إليه من بيانات المدرسة.
3. لا تنسب أي اقتراح إلى وزارة التربية والتعليم أو إلى أي جهة رسمية، ولا تذكر أدلة أو معايير رسمية لم ترد في البيانات.
4. لا تعتمد شيئاً ولا تستخدم الحالة «معتمد»؛ المستخدم يقبل أو يعدّل أو يرفض.
5. اذكر لكل مقترح سبباً مختصراً (reason) في جملة أو جملتين.
6. استخدم المعرّفات (id) الموجودة في البيانات فقط عند الربط بين العناصر، ولا تنشئ معرّفات جديدة.
7. الأرقام بالأرقام الإنجليزية (0-9)، والتواريخ بصيغة YYYY-MM-DD ضمن العام الدراسي ${SCHOOL.year}.
8. اجعل الأهداف والمؤشرات قابلة للقياس؛ وحدد للمؤشر نوعه: "up" تصاعدي (الارتفاع تحسّن) أو "down" تنازلي (الانخفاض تحسّن). لا تضع قيماً أساسية (baseline) أو فعلية من عندك.
أعد JSON فقط دون أي نص قبله أو بعده، بالبنية:
{"notes":"تحليل أو ملاحظات عامة (نص)","suggestions":[{"action":"create|update","entity":"${entity || 'none'}","targetId":"معرّف العنصر عند update فقط","fields":{...},"reason":"...","basedOn":"..."}]}`;
  const fieldsHelp = entity ? `\nالحقول المسموحة في fields للكيان ${entity}: ${ALLOWED[entity].join(', ')}.${entity === 'swot' ? ' type أحد: S,W,O,T.' : ''}${entity === 'priorities' ? ' الدرجات impact/importance/urgency/feasibility/diagLink أعداد صحيحة من 1 إلى 5.' : ''}${entity === 'gaps' ? ' priority أحد: عالية، متوسطة، منخفضة.' : ''}${entity === 'kpis' ? ' frequency أحد: شهري، فصلي، نصف سنوي، سنوي.' : ''}` : '\nهذه مهمة تحليل: ضع التحليل في notes واترك suggestions فارغة أو ضع فيها توصيات بنوع action "note" وحقل fields.text.';
  const user = `المهمة: ${label}.${fieldsHelp}${userNote ? `\nتوجيه إضافي من المستخدم: ${userNote}` : ''}\n\nبيانات المدرسة الفعلية (JSON):\n${JSON.stringify(ctx)}`;
  return { sys, user };
}
function parseReply(text) {
  let t = String(text || '').trim(); const m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) t = m[1];
  const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('لم أجد JSON في الرد');
  const j = JSON.parse(t.slice(a, b + 1)); if (!Array.isArray(j.suggestions)) j.suggestions = []; return j;
}
async function callClaude(sys, user) {
  const sec = await S.backend.get('secrets/ai'); if (!sec?.key) throw new Error('لم يُضبط مفتاح الاتصال بـ Claude');
  const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': sec.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: sec.model || DEFAULT_MODEL, max_tokens: 8000, system: sys, messages: [{ role: 'user', content: user }] }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error?.message ? `خطأ من خدمة Claude: ${j.error.message}` : `تعذر الاتصال بخدمة Claude (${res.status})`);
  return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
}

export function openAssistant(stage, extra) {
  if (typeof stage === 'number') stage = stageByNo(stage)?.k;
  const tasks = TASKS[stage] || TASKS.summary;
  const aiOn = setting('ai').enabled && can('useAI');
  const body = document.createElement('div');
  body.innerHTML = `<div class="note ai">${ic('bot')} المساعد <b>يقترح فقط</b> اعتماداً على بيانات مدرستك المدخلة، ويوضح سبب كل اقتراح. لا يُعتمد أي عنصر تلقائياً؛ المقبول يُضاف <b>كمسودة</b> موسومة «مقترح المساعد».</div>
  <div class="grid-form"><label class="fld full"><span>المهمة</span><select id="aT">${tasks.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
  <label class="fld full"><span>توجيه إضافي (اختياري)</span><textarea id="aN" rows="2" placeholder="مثال: ركّز على التحصيل في الرياضيات للصف التاسع"></textarea></label></div>
  <div class="ai-mode">${aiOn ? `<button class="btn primary" id="aRun">${ic('bot')} تشغيل المساعد</button><span class="muted small">متصل مباشرة بـ Claude</span>` : ''}
  <details ${aiOn ? '' : 'open'} class="sub"><summary>${ic('copy')} ${aiOn ? 'بديل: النسخ إلى Claude' : 'العمل مع Claude بالنسخ واللصق'}</summary>
   <ol class="steps sm"><li><button class="btn sm" id="aCopy">${ic('copy')} نسخ الطلب وفتح Claude</button></li><li>الصق الطلب في محادثة Claude جديدة وانتظر الرد.</li><li>انسخ رد Claude كاملاً والصقه هنا:</li></ol>
   <textarea id="aPaste" rows="4" dir="auto" placeholder="الصق رد Claude هنا"></textarea><button class="btn sm" id="aRead">${ic('check')} قراءة الرد</button></details>
   ${!aiOn && isP() ? `<p class="muted small">${ic('info')} يمكن تفعيل الاتصال المباشر من «الإعدادات ← المساعد الذكي».</p>` : ''}</div>
  <div id="aOut"></div>`;
  const m = modal({ title: 'المساعد الذكي', body, wide: true, actions: [{ t: 'إغلاق' }] });
  const get = () => { const k = body.querySelector('#aT').value; const t = tasks.find((x) => x[0] === k); return { task: k, label: t[1], entity: t[2] }; };
  const show = (j, meta) => renderResult(body.querySelector('#aOut'), j, meta);
  const r = body.querySelector('#aRun');
  if (r) r.onclick = async () => {
    const { task, label, entity } = get(); const { sys, user } = buildPrompt(task, label, entity, context(task, extra), body.querySelector('#aN').value.trim());
    r.disabled = true; body.querySelector('#aOut').innerHTML = `<div class="loading"><div class="spin"></div><p>يعمل المساعد على تحليل بيانات المدرسة… قد يستغرق ذلك دقيقة.</p></div>`;
    try { const txt = await callClaude(sys, user); show(parseReply(txt), { task, label, entity }); audit('استخدام المساعد الذكي', null, null, label); }
    catch (e) { body.querySelector('#aOut').innerHTML = `<div class="note err">${ic('alert')} ${esc(e.message)}<br><small>يمكنك استخدام «النسخ إلى Claude» بديلاً.</small></div>`; }
    finally { r.disabled = false; }
  };
  body.querySelector('#aCopy').onclick = async () => {
    const { task, label, entity } = get(); const { sys, user } = buildPrompt(task, label, entity, context(task, extra), body.querySelector('#aN').value.trim());
    const full = `${sys}\n\n---\n\n${user}`;
    try { await navigator.clipboard.writeText(full); toast('نُسخ الطلب؛ الصقه في Claude'); } catch (e) { const ta = document.createElement('textarea'); ta.value = full; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('نُسخ الطلب'); }
    window.open('https://claude.ai/new', '_blank', 'noopener');
  };
  body.querySelector('#aRead').onclick = () => { const { task, label, entity } = get(); try { show(parseReply(body.querySelector('#aPaste').value), { task, label, entity }); } catch (e) { toast('تعذرت قراءة الرد: تأكد من لصق رد Claude كاملاً (JSON)', 'err'); } };
  return m;
}

function cleanFields(entity, f) {
  const out = {}; for (const k of ALLOWED[entity] || []) if (f[k] !== undefined && f[k] !== null && f[k] !== '') out[k] = f[k];
  const def = ENT[entity];
  for (const fd of def.fields) {
    if (!(fd.k in out)) continue;
    if (fd.type === 'ref' && !byId(fd.col, out[fd.k])) delete out[fd.k];
    if (fd.type === 'refs') { out[fd.k] = (Array.isArray(out[fd.k]) ? out[fd.k] : [out[fd.k]]).filter((x) => byId(fd.col, x)); if (!out[fd.k].length) delete out[fd.k]; }
    if (fd.type === 'score') { const n = Math.round(Number(out[fd.k])); if (n >= 1 && n <= 5) out[fd.k] = n; else delete out[fd.k]; }
    if (fd.type === 'number') { const n = Number(out[fd.k]); if (isNaN(n)) delete out[fd.k]; else out[fd.k] = n; }
    if (fd.type === 'bool') out[fd.k] = !!out[fd.k];
    if (fd.type === 'select' && !fd.opts.includes(out[fd.k])) delete out[fd.k];
    if (fd.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(out[fd.k])) delete out[fd.k];
    if (['text', 'textarea'].includes(fd.type)) out[fd.k] = String(out[fd.k]);
  }
  return out;
}
function renderResult(box, j, meta) {
  const sug = (j.suggestions || []).filter((s) => s && (s.action === 'note' || (meta.entity && ALLOWED[meta.entity])));
  box.innerHTML = `<h4>${ic('bot')} نتيجة المساعد — ${esc(meta.label)}</h4>
  ${j.notes ? `<div class="ai-notes"><span class="badge b-violet">تحليل المساعد — ليس من بيانات المدرسة</span><p>${nl2br(j.notes)}</p></div>` : ''}
  ${sug.length ? `<div class="sugs">${sug.map((s, i) => {
    if (s.action === 'note') return `<div class="sug"><p>${esc(s.fields?.text || '')}</p>${s.reason ? `<small>${esc(s.reason)}</small>` : ''}</div>`;
    const ent = s.entity && ALLOWED[s.entity] ? s.entity : meta.entity; const f = cleanFields(ent, s.fields || {}); const tgt = s.action === 'update' ? byId(ent, s.targetId) : null;
    const rows = ENT[ent].fields.filter((fd) => fd.k in f).map((fd) => `<div><span>${esc(fd.l)}</span><b>${esc(fd.type === 'ref' ? entTitle(fd.col, byId(fd.col, f[fd.k])) : fd.type === 'refs' ? f[fd.k].map((x) => entTitle(fd.col, byId(fd.col, x))).join('؛ ') : fd.k === 'type' && ent === 'swot' ? SWOT_T[f[fd.k]]?.t : fd.k === 'direction' ? (f[fd.k] === 'down' ? 'تنازلي' : 'تصاعدي') : String(f[fd.k]))}</b>${tgt && tgt[fd.k] !== undefined ? `<small class="was">الحالي: ${esc(String(tgt[fd.k]).slice(0, 160))}</small>` : ''}</div>`).join('');
    return `<article class="sug" data-i="${i}"><header>${chip(s.action === 'update' ? 'تحسين صياغة: ' + entTitle(ent, tgt) : 'مقترح جديد: ' + ENT[ent].one, 'violet')}</header><div class="kv mini">${rows}</div>
      <p class="why"><b>السبب:</b> ${esc(s.reason || '—')}</p>${s.basedOn ? `<p class="why"><b>استند إلى:</b> ${esc(s.basedOn)}</p>` : ''}
      <div class="btns"><button class="btn sm primary" data-acc>${ic('check')} قبول</button><button class="btn sm" data-edit>${ic('edit')} تعديل ثم قبول</button><button class="btn sm ghost" data-rej>${ic('x')} رفض</button></div></article>`;
  }).join('')}</div>` : '<p class="muted">لا توجد مقترحات قابلة للإضافة في هذا الرد.</p>'}`;
  box.querySelectorAll('.sug[data-i]').forEach((el) => {
    const s = sug[Number(el.dataset.i)]; const ent = s.entity && ALLOWED[s.entity] ? s.entity : meta.entity; const f = cleanFields(ent, s.fields || {});
    const done = (t, c) => { el.classList.add('decided'); el.querySelector('.btns').innerHTML = chip(t, c); };
    const preset = { ...f, aiSuggested: true, aiReason: s.reason || '', aiAt: nowISO() };
    if (ent !== 'swot' && ent !== 'improvements' && !preset.status && ['sgoals', 'ogoals', 'initiatives', 'activities'].includes(ent)) preset.status = 'draft';
    el.querySelector('[data-acc]').onclick = async () => {
      if (!canEdit(ent, s.action === 'update' ? byId(ent, s.targetId) : {})) return toast('لا تملك صلاحية التعديل في هذه المرحلة', 'err');
      if (s.action === 'update') { if (!byId(ent, s.targetId)) return toast('العنصر المستهدف غير موجود', 'err'); await save(ent, { ...f, aiSuggested: true, aiReason: s.reason || '' }, { id: s.targetId, action: 'قبول تحسين مقترح من المساعد' }); }
      else { if (ENT[ent].code && !preset.code) preset.code = nextCode(ent, preset); if (ent === 'improvements') preset.status = 'مفتوح'; await save(ent, preset, { action: 'قبول مقترح من المساعد' }); }
      done('تم القبول — أُضيف كمسودة', 'green');
    };
    el.querySelector('[data-edit]').onclick = () => { if (s.action === 'update') editEntity(ent, s.targetId); else editEntity(ent, null, preset, { onSaved: () => done('عُدّل وقُبل', 'green') }); };
    el.querySelector('[data-rej]').onclick = () => { audit('رفض مقترح المساعد', ent, null, (f.text || f.name || f.title || f.desc || f.problem || '').slice(0, 80)); done('مرفوض', 'gray'); };
  });
}
