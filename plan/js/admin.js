// المستخدمون والصلاحيات، سجل التدقيق، الإعدادات والنسخ الاحتياطي والإصدارات والمحذوفات والتكامل
import { S, col, byId, setting, esc, ic, toast, modal, confirmDlg, askText, badge, chip, empty, sortBy, save, can, isP, roleName, fmtDT, fmtDate, nowISO, audit, people, deliver, safeName, ALL_COLS, entTitle } from './core.js?v=21';
import { ROLES, PERMS, ROLE_PERMS, PLAN_COLS, PLAN_STATUS, SCHOOL } from './schema.js?v=21';
import { PIN_RE, USER_RE } from './db.js?v=21';
import { DEFAULT_MODEL } from './assistant.js?v=21';

const head = (t, icon, sub, extra = '') => `<section class="hero slim"><div><h1>${ic(icon)} ${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="hero-act">${extra}</div></section>`;
const genPin = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(5)); for (const x of r) s += a[x % a.length]; return s; };

/* ================= المستخدمون ================= */
export function usersView(main) {
  if (!isP()) { main.innerHTML = empty('هذا القسم لمدير المدرسة فقط'); return; }
  const users = [...col('users')].filter((u) => !u.replaced).sort((a, b) => (a.active === false) - (b.active === false) || a.name.localeCompare(b.name, 'ar'));
  main.innerHTML = head('المستخدمون والصلاحيات', 'users', 'الدخول باسم مستخدم ورمز PIN من 5 خانات. الصلاحيات قابلة للتعديل لكل مستخدم، وكل العمليات الحساسة تُسجل في سجل التدقيق.', `<a class="btn" href="#/eval?tab=imp">${ic('upload')} استيراد المعلمين من Excel</a><button class="btn primary" id="addU">${ic('plus')} مستخدم جديد</button>`) +
    `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الاسم</th><th>اسم المستخدم</th><th>المادة</th><th>الدور</th><th>الفريق</th><th>صلاحيات معدلة</th><th>الحالة</th><th></th></tr></thead><tbody>${users.map((u) => `<tr class="${u.active === false ? 'off' : ''}"><td><b>${esc(u.name)}</b></td><td dir="ltr">${esc(u.username || '')}</td><td>${esc(u.subject || '')}</td><td>${esc(roleName(u.role))}</td><td>${esc(byId('teams', u.team)?.name || '—')}</td><td>${u.perms && Object.keys(u.perms).length ? Object.entries(u.perms).map(([k, v]) => chip((v ? '+ ' : '− ') + PERMS[k], v ? 'green' : 'red')).join('') : '<span class="muted">افتراضية</span>'}</td><td>${u.active === false ? chip('موقوف', 'red') : chip('نشط', 'green')}</td><td class="act-btns">${u.id !== S.user.uid ? `<button class="btn sm" data-ed="${u.id}">${ic('edit')} تعديل</button><button class="btn sm" data-pin="${u.id}">${ic('key')} رمز جديد</button><button class="btn sm ${u.active === false ? '' : 'danger'}" data-tog="${u.id}">${u.active === false ? 'تفعيل' : 'إيقاف'}</button>` : chip('حسابك', 'blue')}</td></tr>`).join('')}</tbody></table></div>
    <section class="panel"><h3>${ic('shield')} الصلاحيات الافتراضية لكل دور</h3><div class="tbl-wrap"><table class="tbl perm"><thead><tr><th>الصلاحية</th>${Object.values(ROLES).map((r) => `<th>${r}</th>`).join('')}</tr></thead><tbody>${Object.entries(PERMS).map(([k, l]) => `<tr><td>${l}</td>${Object.keys(ROLES).map((r) => `<td>${ROLE_PERMS[r].includes(k) ? ic('check', 'ok') : ic('minus', 'no')}</td>`).join('')}</tr>`).join('')}
    <tr><td>اعتماد الخطة والمبادرات والأنشطة</td>${Object.keys(ROLES).map((r) => `<td>${r === 'principal' ? ic('check', 'ok') : ic('minus', 'no')}</td>`).join('')}</tr><tr><td>إدارة المستخدمين والنسخ الاحتياطي والاستعادة</td>${Object.keys(ROLES).map((r) => `<td>${r === 'principal' ? ic('check', 'ok') : ic('minus', 'no')}</td>`).join('')}</tr></tbody></table></div>
    <p class="muted small">تُطبق هذه الصلاحيات في الواجهة وفي قواعد قاعدة البيانات على الخادم معاً. «المستخدم القارئ» يطلع على البيانات المصرح بها فقط (دون المراسلات وسجل التدقيق) ولا يستطيع التعديل أو الحذف.</p></section>`;
  main.querySelector('#addU').onclick = () => userForm();
  main.querySelectorAll('[data-ed]').forEach((b) => (b.onclick = () => userForm(byId('users', b.dataset.ed))));
  main.querySelectorAll('[data-pin]').forEach((b) => (b.onclick = () => resetPin(byId('users', b.dataset.pin))));
  main.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = async () => { const u = byId('users', b.dataset.tog); const act = u.active === false; if (!(await confirmDlg(`${act ? 'تفعيل' : 'إيقاف'} حساب ${u.name}؟`))) return; await save('users', { active: act }, { id: u.id, action: act ? 'تفعيل مستخدم' : 'إيقاف مستخدم' }); }));
}
function userForm(u) {
  const teams = sortBy(col('teams'));
  const body = `<form class="grid-form" id="uf">
    <label class="fld"><span>الاسم الكامل<i class="reqm">*</i></span><input id="nm" value="${esc(u?.name || '')}"></label>
    <label class="fld"><span>اسم المستخدم<i class="reqm">*</i></span><input id="un" dir="ltr" autocapitalize="none" value="${esc(u?.username || '')}" ${u ? 'disabled' : ''} placeholder="ahmed"></label>
    <label class="fld"><span>الدور</span><select id="rl">${Object.entries(ROLES).filter(([k]) => k !== 'principal' || u?.role === 'principal').map(([k, v]) => `<option value="${k}" ${u?.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld"><span>الفريق/اللجنة</span><select id="tm"><option value="">—</option>${teams.map((t) => `<option value="${t.id}" ${u?.team === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
    <label class="fld"><span>المادة</span><input id="sb" value="${esc(u?.subject || '')}"></label>
    <label class="fld"><span>الصفوف</span><input id="gr" value="${esc(u?.grades || '')}" placeholder="مثال: التاسع، العاشر"></label>
    <label class="fld"><span>المسار</span><select id="trk">${['', 'عام', 'متقدم', 'عام ومتقدم'].map((x) => `<option ${u?.track === x ? 'selected' : ''} value="${x}">${x || '—'}</option>`).join('')}</select></label>
    ${!u ? `<label class="fld"><span>رمز PIN (5 أرقام أو حروف)</span><div class="row"><input id="pn" dir="ltr" maxlength="5" value="${genPin()}" class="pin"><button type="button" class="btn sm" id="gp">توليد</button></div></label>` : ''}
    <div class="fld full"><span>تعديل الصلاحيات لهذا المستخدم (اختياري)</span><div class="perm-ov">${Object.entries(PERMS).map(([k, l]) => { const v = u?.perms?.[k]; return `<label><span>${l}</span><select data-perm="${k}"><option value="" ${v === undefined ? 'selected' : ''}>افتراضي الدور</option><option value="1" ${v === true ? 'selected' : ''}>مسموح</option><option value="0" ${v === false ? 'selected' : ''}>غير مسموح</option></select></label>`; }).join('')}</div></div></form>`;
  const m = modal({ title: u ? 'تعديل مستخدم' : 'مستخدم جديد', body, wide: true, actions: [{ t: u ? 'حفظ' : 'إنشاء الحساب', cls: 'primary', fn: async (c, w) => {
    const name = w.querySelector('#nm').value.trim(); const role = w.querySelector('#rl').value; const team = w.querySelector('#tm').value || null;
    const extra = { subject: w.querySelector('#sb').value.trim(), grades: w.querySelector('#gr').value.trim(), track: w.querySelector('#trk').value };
    const perms = {}; w.querySelectorAll('[data-perm]').forEach((s) => { if (s.value !== '') perms[s.dataset.perm] = s.value === '1'; });
    if (!name) { toast('الاسم مطلوب', 'err'); return false; }
    if (u) { await S.backend.set(`users/${u.id}`, { name, role, team, perms, ...extra, updatedAt: nowISO() }, true); if (!Object.keys(perms).length || Object.keys(u.perms || {}).some((k) => !(k in perms))) { const { id: _i, ...cur } = byId('users', u.id); await S.backend.set(`users/${u.id}`, { ...cur, name, role, team, perms, ...extra }, false); } audit('تعديل صلاحيات مستخدم', 'users', u.id, name, `${roleName(role)}`); toast('حُفظ'); return; }
    const un = w.querySelector('#un').value.trim().toLowerCase(); const pin = w.querySelector('#pn').value.trim();
    if (!USER_RE.test(un)) { toast('اسم المستخدم: حروف إنجليزية صغيرة أو أرقام أو _ (3–20)', 'err'); return false; }
    if (!PIN_RE.test(pin)) { toast('رمز PIN: 5 أرقام أو حروف إنجليزية', 'err'); return false; }
    if (await S.backend.lookupLogin(un)) { toast('اسم المستخدم مستخدم سابقاً', 'err'); return false; }
    const { uid, email } = await S.backend.createAccount(un, pin);
    const personId = 'p' + uid.slice(0, 10);
    await S.backend.batch([{ op: 'set', path: `users/${uid}`, data: { personId, name, username: un, role, team, perms, ...extra, active: true, createdAt: nowISO(), createdByName: S.me.name }, merge: false }, { op: 'set', path: `logins/${un}`, data: { email } }]);
    audit('إضافة مستخدم', 'users', uid, name, roleName(role));
    credCard(name, un, pin);
  } }, { t: 'إلغاء' }] });
  const g = m.el.querySelector('#gp'); if (g) g.onclick = () => (m.el.querySelector('#pn').value = genPin());
}
function credCard(name, un, pin) {
  const txt = `بيانات الدخول إلى تطبيق الخطة التشغيلية — ${SCHOOL.school}\nالاسم: ${name}\nاسم المستخدم: ${un}\nرمز PIN: ${pin}\nالرابط: ${location.origin + location.pathname}`;
  modal({ title: 'بيانات دخول المستخدم', body: `<div class="cred"><div><span>الاسم</span><b>${esc(name)}</b></div><div><span>اسم المستخدم</span><b dir="ltr">${esc(un)}</b></div><div><span>رمز PIN</span><b dir="ltr" class="pinshow">${esc(pin)}</b></div></div><p class="muted small">انسخ البيانات وأرسلها للمستخدم بطريقة آمنة. لا يُعرض رمز PIN مرة أخرى، ويمكن للمستخدم تغييره من «حسابي».</p>`,
    actions: [{ t: 'نسخ البيانات', icon: 'copy', cls: 'primary', close: false, fn: async () => { try { await navigator.clipboard.writeText(txt); toast('نُسخت'); } catch (e) { toast('تعذر النسخ', 'err'); } } }, { t: 'تم' }] });
}
async function resetPin(u) {
  if (!(await confirmDlg(`إصدار رمز PIN جديد لـ ${u.name}؟ سيتوقف الرمز القديم فوراً.`))) return;
  const pin = genPin(); const v = (u.loginVersion || 0) + 1;
  try {
    const { uid, email } = await S.backend.createAccount(u.username, pin, v);
    const { id, ...rest } = u;
    await S.backend.batch([{ op: 'set', path: `users/${uid}`, data: { ...rest, loginVersion: v, active: true, createdAt: nowISO() }, merge: false }, { op: 'set', path: `users/${u.id}`, data: { active: false, replaced: true, replacedBy: uid } }, { op: 'set', path: `logins/${u.username}`, data: { email } }]);
    audit('إصدار رمز PIN جديد', 'users', uid, u.name); credCard(u.name, u.username, pin);
  } catch (e) { toast(e.message, 'err'); }
}

/* ================= سجل التدقيق ================= */
export function auditView(main, r) {
  if (!can('viewAudit')) { main.innerHTML = empty('لا تملك صلاحية الاطلاع على سجل التدقيق'); return; }
  const q = r.q.q || '', a = r.q.a || '', u = r.q.u || '';
  let list = [...col('audit')].sort((x, y) => String(y.at).localeCompare(String(x.at)));
  const actions = [...new Set(list.map((x) => x.action))].sort(); const names = [...new Set(list.map((x) => x.name))].sort();
  if (a) list = list.filter((x) => x.action === a); if (u) list = list.filter((x) => x.name === u); if (q) list = list.filter((x) => `${x.title} ${x.details}`.includes(q));
  main.innerHTML = head('سجل التدقيق', 'audit', 'جميع عمليات الإضافة والتعديل والحذف والاعتماد والدخول — لا يمكن تعديله أو حذفه') +
    `<div class="filters"><input id="aq" placeholder="بحث" value="${esc(q)}"><select id="aa"><option value="">كل العمليات</option>${actions.map((x) => `<option ${x === a ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><select id="au"><option value="">كل المستخدمين</option>${names.map((x) => `<option ${x === u ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><span class="muted small">${list.length} عملية</span></div>
    ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>القسم</th><th>العنصر</th><th>التفاصيل</th></tr></thead><tbody>${list.slice(0, 400).map((x) => `<tr><td><small>${fmtDT(x.at)}</small></td><td>${esc(x.name)}<small class="muted d">${esc(roleName(x.role))}</small></td><td>${chip(x.action, /حذف|رفض/.test(x.action) ? 'red' : /اعتماد/.test(x.action) ? 'green' : /دخول|خروج/.test(x.action) ? 'gray' : 'blue')}</td><td>${esc(COLN[x.col] || x.col || '')}</td><td>${esc(x.title || '')}</td><td><small>${esc(x.details || '')}</small></td></tr>`).join('')}</tbody></table></div>${list.length > 400 ? '<p class="muted small">يُعرض أحدث 400 عملية؛ صدّر التقرير لرؤية الكل.</p>' : ''}` : empty('لا توجد عمليات مطابقة')}`;
  const nav = () => (location.hash = `#/audit?q=${encodeURIComponent(main.querySelector('#aq').value)}&a=${encodeURIComponent(main.querySelector('#aa').value)}&u=${encodeURIComponent(main.querySelector('#au').value)}`);
  ['#aq', '#aa', '#au'].forEach((s) => (main.querySelector(s).onchange = nav));
}
export const COLN = { criteria: 'معايير التقييم', tprogress: 'مستويات المعلمين', teams: 'الفرق', domains: 'التشخيص', swot: 'SWOT', gaps: 'الفجوات', priorities: 'الأولويات', sgoals: 'الأهداف الاستراتيجية', ogoals: 'الأهداف التشغيلية', initiatives: 'المبادرات', activities: 'الأنشطة', kpis: 'المؤشرات', events: 'المواعيد', tasks: 'المهام', requests: 'الاعتمادات', evidence: 'الأدلة', correspondence: 'المراسلات', improvements: 'التحسين', users: 'المستخدمون', settings: 'الإعدادات', versions: 'الإصدارات' };

/* ================= الإعدادات ================= */
export function settingsView(main) {
  const ai = setting('ai'); const plan = setting('plan');
  const versions = sortBy(col('versions'), 'n'); const trash = [...col('trash')].sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
  main.innerHTML = head('الإعدادات والنسخ الاحتياطي', 'settings', '') + `
  <section class="panel"><h3>${ic('info')} معلومات التطبيق</h3><div class="kv"><div><span>قاعدة البيانات</span><b>${S.backend.mode === 'mock' ? 'محاكي اختبار محلي (ليس للاستخدام الفعلي)' : 'Firebase Firestore — حفظ تلقائي مع نسخة محلية تعمل دون اتصال'}</b></div><div><span>تشفير الاتصال</span><b>HTTPS/TLS لجميع الاتصالات</b></div><div><span>حالة الخطة</span><b>${badge(plan.status || 'none', PLAN_STATUS)}</b></div><div><span>الإصدار المعتمد</span><b>${plan.version || '—'}</b></div></div></section>
  ${isP() ? `<section class="panel"><h3>${ic('bot')} المساعد الذكي</h3>
    <p class="muted">أعلى جودة: اتصال مباشر بنموذج Claude من داخل التطبيق. يحتاج مفتاح API من <a href="https://console.anthropic.com" target="_blank" rel="noopener">Anthropic Console</a> (خدمة مدفوعة حسب الاستخدام). يُحفظ المفتاح في قاعدة البيانات ولا يقرؤه إلا المستخدمون المصرح لهم بـ«استخدام المساعد الذكي المتصل». دون المفتاح يبقى المساعد متاحاً عبر النسخ إلى Claude.</p>
    <div class="grid-form"><label class="fld chk full"><input type="checkbox" id="aiOn" ${ai.enabled ? 'checked' : ''}><span>تفعيل الاتصال المباشر</span></label>
    <label class="fld"><span>النموذج</span><input id="aiM" dir="ltr" value="${esc(ai.model || DEFAULT_MODEL)}"></label>
    <label class="fld"><span>مفتاح API ${ai.hasKey ? chip('محفوظ', 'green') : ''}</span><input id="aiK" dir="ltr" type="password" placeholder="${ai.hasKey ? '•••••••• (اتركه فارغاً للإبقاء)' : 'sk-ant-...'}"></label></div>
    <div class="btns"><button class="btn primary" id="aiSave">${ic('save')} حفظ</button>${ai.hasKey ? `<button class="btn danger" id="aiDel">${ic('trash')} حذف المفتاح</button>` : ''}</div></section>` : ''}
  ${isP() ? `<section class="panel"><h3>${ic('download')} النسخ الاحتياطي والاستعادة</h3>
    <p class="muted">البيانات محفوظة تلقائياً في قاعدة البيانات. النسخة الاحتياطية ملف تحفظه لديك لاستعادة البيانات عند الخطأ.</p>
    <label class="fld chk"><input type="checkbox" id="bkF"><span>تضمين الملفات المرفوعة (الأدلة) — قد يكبر حجم النسخة</span></label>
    <div class="btns"><button class="btn primary" id="bk">${ic('download')} تنزيل نسخة احتياطية كاملة</button><label class="btn">${ic('upload')} استعادة من نسخة<input type="file" id="rs" accept=".json,application/json" hidden></label></div>
    ${plan.lastBackupAt ? `<p class="muted small">آخر نسخة احتياطية: ${fmtDT(plan.lastBackupAt)}</p>` : ''}</section>` : ''}
  <section class="panel"><h3>${ic('history')} إصدارات الخطة المعتمدة</h3>${versions.length ? `<ul class="list">${versions.map((v) => `<li><span><b>الإصدار ${v.n}</b> — ${esc(v.note || '')} <small class="muted">(${Object.entries(v.counts || {}).filter(([, n]) => n).map(([c, n]) => `${COLN[c] || c}: ${n}`).join('، ')})</small></span><small>${esc(v.byName)} · ${fmtDT(v.at)}</small>${isP() ? `<button class="btn sm" data-restv="${v.id}">${ic('undo')} استعادة هذا الإصدار</button>` : ''}</li>`).join('')}</ul>` : empty('تُحفظ نسخة ثابتة من الخطة عند كل اعتماد')}</section>
  ${isP() ? `<section class="panel"><h3>${ic('trash')} المحذوفات (قابلة للاستعادة)</h3>${trash.length ? `<ul class="list">${trash.slice(0, 60).map((t) => `<li><span>${chip(COLN[t.col] || t.col, 'gray')} ${esc(t.title || '')}</span><small>${esc(t.deletedBy || '')} · ${fmtDT(t.deletedAt)}</small><button class="btn sm" data-restt="${t.id}">${ic('undo')} استعادة</button></li>`).join('')}</ul>` : empty('لا توجد عناصر محذوفة')}</section>` : ''}
  <section class="panel"><h3>${ic('link')} التكامل الخارجي</h3><div class="note warn">${ic('info')} <b>غير مفعّل.</b> البنية جاهزة لإضافة تكامل مستقبلي مع البريد الوزاري وSharePoint والأنظمة المعتمدة، لكن لا يوجد ربط فعلي حالياً؛ يتطلب ذلك واجهات API وصلاحيات رسمية من الجهات المختصة واختبارها قبل التفعيل. المنصة الرسمية للخطة التشغيلية (SharePoint/Outlook) تبقى المرجع لتقديم النماذج للوزارة.</div>
   <ul class="list">${[['البريد الوزاري (Outlook)', 'إرسال إشعارات الاعتماد والمتابعة'], ['SharePoint', 'مزامنة قوائم المبادرات والمؤشرات مع المنصة الرسمية'], ['الأنظمة المعتمدة', 'استيراد نتائج المؤشرات من مصادرها']].map(([n, d]) => `<li><span><b>${n}</b> — ${d}</span>${chip('غير متصل', 'gray')}</li>`).join('')}</ul></section>
  ${localStorage.getItem('kp_fb_config') && isP() ? `<section class="panel"><h3>${ic('settings')} إعداد الاتصال على هذا الجهاز</h3><button class="btn" id="clrCfg">مسح إعداد Firebase المحلي</button></section>` : ''}`;
  if (isP()) wireSettings(main);
}
function wireSettings(main) {
  const s = main.querySelector('#aiSave'); if (s) s.onclick = async () => {
    const k = main.querySelector('#aiK').value.trim(); const model = main.querySelector('#aiM').value.trim() || DEFAULT_MODEL;
    if (k) await S.backend.set('secrets/ai', { key: k, model }, false); else if (setting('ai').hasKey) await S.backend.set('secrets/ai', { model }, true);
    await S.backend.set('settings/ai', { enabled: main.querySelector('#aiOn').checked, model, hasKey: !!(k || setting('ai').hasKey) });
    audit('تعديل إعدادات المساعد الذكي', 'settings', 'ai', model); toast('حُفظت إعدادات المساعد');
  };
  const d = main.querySelector('#aiDel'); if (d) d.onclick = async () => { if (!(await confirmDlg('حذف مفتاح API؟', { danger: true, ok: 'حذف' }))) return; await S.backend.del('secrets/ai'); await S.backend.set('settings/ai', { hasKey: false, enabled: false }); audit('حذف مفتاح المساعد', 'settings', 'ai'); };
  const b = main.querySelector('#bk'); if (b) b.onclick = () => backup(main.querySelector('#bkF').checked);
  const r = main.querySelector('#rs'); if (r) r.onchange = (e) => restore(e.target.files[0]);
  main.querySelectorAll('[data-restt]').forEach((x) => (x.onclick = async () => { const t = byId('trash', x.dataset.restt); let d; try { d = JSON.parse(t.data); } catch (er) { return toast('تعذر قراءة العنصر', 'err'); } const { id, ...rest } = d; await S.backend.batch([{ op: 'set', path: `${t.col}/${t.docId}`, data: rest, merge: false }, { op: 'del', path: `trash/${t.id}` }]); audit('استعادة محذوف', t.col, t.docId, t.title); toast('استُعيد العنصر'); }));
  main.querySelectorAll('[data-restv]').forEach((x) => (x.onclick = () => restoreVersion(byId('versions', x.dataset.restv))));
  const cc = main.querySelector('#clrCfg'); if (cc) cc.onclick = () => { localStorage.removeItem('kp_fb_config'); location.reload(); };
}
async function backup(withFiles) {
  toast('جارٍ تجهيز النسخة الاحتياطية…', 'info');
  const out = { app: 'alkhalil-operational-plan', format: 1, school: SCHOOL.school, year: SCHOOL.year, exportedAt: nowISO(), exportedBy: S.me.name, collections: {} };
  for (const c of ALL_COLS) if (c !== 'trash') out.collections[c] = col(c);
  out.collections.logins = []; // لا تُصدّر بيانات الدخول
  const vparts = {}; for (const v of col('versions')) vparts[v.id] = (await S.backend.list(`versions/${v.id}/parts`)).sort((a, b) => a.i - b.i);
  out.versionParts = vparts;
  if (withFiles) { out.files = {}; for (const e of col('evidence')) { const meta = await S.backend.get(`files/${e.fileId}`); if (!meta) continue; out.files[e.fileId] = { meta, chunks: (await S.backend.list(`files/${e.fileId}/chunks`)).sort((a, b) => a.i - b.i) }; } }
  const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
  await deliver(blob, safeName(`نسخة احتياطية - الخطة التشغيلية - ${new Date().toISOString().slice(0, 10)}.json`));
  await S.backend.set('settings/plan', { lastBackupAt: nowISO() }); audit('نسخ احتياطي', 'settings', null, withFiles ? 'مع الملفات' : 'دون الملفات');
}
async function restore(file) {
  if (!file) return; let j; try { j = JSON.parse(await file.text()); } catch (e) { return toast('الملف ليس نسخة احتياطية صالحة', 'err'); }
  if (j.app !== 'alkhalil-operational-plan') return toast('هذا الملف ليس نسخة احتياطية لهذا التطبيق', 'err');
  const counts = Object.entries(j.collections || {}).filter(([c, a]) => a.length && c !== 'users' && c !== 'audit').map(([c, a]) => `${COLN[c] || c}: ${a.length}`).join('، ');
  if (!(await confirmDlg(`استعادة النسخة المؤرخة ${fmtDT(j.exportedAt)} (${counts})؟ ستُستبدل بيانات الخطة والتنفيذ الحالية بمحتوى النسخة. لا تتأثر حسابات المستخدمين وسجل التدقيق. يُنصح بتنزيل نسخة احتياطية من الوضع الحالي أولاً.`, { ok: 'استعادة', danger: true }))) return;
  toast('جارٍ الاستعادة…', 'info');
  const ops = [];
  for (const [c, docs] of Object.entries(j.collections)) {
    if (['users', 'audit', 'logins', 'trash'].includes(c)) continue;
    if (c === 'settings') { for (const d of docs) if (['school', 'plan', 'ai'].includes(d.id)) { const { id, ...rest } = d; ops.push({ op: 'set', path: `settings/${id}`, data: rest, merge: false }); } continue; }
    const keep = new Set(docs.map((d) => d.id));
    for (const d of col(c)) if (!keep.has(d.id)) ops.push({ op: 'del', path: `${c}/${d.id}` });
    for (const d of docs) { const { id, ...rest } = d; ops.push({ op: 'set', path: `${c}/${id}`, data: rest, merge: false }); }
  }
  await S.backend.batch(ops);
  for (const [vid, parts] of Object.entries(j.versionParts || {})) for (const p of parts) { const { id, ...rest } = p; await S.backend.set(`versions/${vid}/parts/${id}`, rest, false); }
  for (const [fid, f] of Object.entries(j.files || {})) { const { id, ...meta } = f.meta; await S.backend.set(`files/${fid}`, meta, false); for (const ch of f.chunks) { const { id: cid, ...rest } = ch; await S.backend.set(`files/${fid}/chunks/${cid}`, rest, false); } }
  audit('استعادة نسخة احتياطية', 'settings', null, fmtDT(j.exportedAt)); toast('اكتملت الاستعادة');
}
async function restoreVersion(v) {
  if (!(await confirmDlg(`استعادة عناصر الخطة كما كانت في الإصدار ${v.n} (${fmtDT(v.at)})؟ ستُستبدل عناصر الخطة الحالية (التشخيص حتى المؤشرات) بنسخة الإصدار، وتبقى بيانات التنفيذ الأخرى. سيُحفظ الوضع الحالي تلقائياً في المحذوفات للاستعادة.`, { danger: true, ok: 'استعادة الإصدار' }))) return;
  const parts = (await S.backend.list(`versions/${v.id}/parts`)).sort((a, b) => a.i - b.i).map((p) => p.d).join('');
  let snap; try { snap = JSON.parse(parts); } catch (e) { return toast('تعذر قراءة الإصدار', 'err'); }
  const ops = [];
  ops.push({ op: 'set', path: `trash/${S.backend.newId('trash')}`, data: { col: '_snapshot', docId: 'before-restore', title: `نسخة قبل استعادة الإصدار ${v.n}`, data: JSON.stringify(Object.fromEntries(PLAN_COLS.map((c) => [c, col(c)]))), deletedAt: nowISO(), deletedBy: S.me.name } });
  for (const c of PLAN_COLS) { const keep = new Set((snap[c] || []).map((d) => d.id)); for (const d of col(c)) if (!keep.has(d.id)) ops.push({ op: 'del', path: `${c}/${d.id}` }); for (const d of snap[c] || []) { const { id, ...rest } = d; ops.push({ op: 'set', path: `${c}/${id}`, data: rest, merge: false }); } }
  await S.backend.batch(ops); audit('استعادة إصدار الخطة', 'versions', v.id, `الإصدار ${v.n}`); toast(`استُعيدت عناصر الخطة من الإصدار ${v.n}`);
}
