// تعريف الكيانات والحقول والحالات والأدوار
export const SCHOOL = {
  country: 'دولة الإمارات العربية المتحدة',
  ministry: 'وزارة التربية والتعليم',
  school: 'مدرسة الخليل بن أحمد الحلقة الثالثة ـ بنين',
  schoolShort: 'الخليل بن أحمد الحلقة الثالثة ـ بنين',
  zone: '8.5',
  principal: 'راشد عبدالله الخوري',
  year: '\u20662026-2027\u2069',
  yearFile: '2026-2027',
};

export const ROLES = {
  principal: 'مدير المدرسة',
  coordinator: 'منسق الخطة',
  lead: 'رئيس فريق',
  staff: 'عضو الكادر المدرسي',
  reader: 'مستخدم قارئ',
};

// الصلاحيات القابلة للتعديل من حساب المدير
export const PERMS = {
  editPlan: 'بناء الخطة وتعديل عناصرها',
  editTeam: 'تعديل مبادرات وأنشطة فريقه',
  execute: 'تحديث حالة التنفيذ للمهام المسندة',
  enterResults: 'إدخال نتائج المؤشرات المسندة',
  uploadEvidence: 'رفع الأدلة والشواهد',
  submit: 'إرسال النماذج للاعتماد',
  manageOps: 'إدارة المراسلات والتحسين والمواعيد',
  reports: 'الاطلاع على التقارير',
  export: 'تصدير التقارير وطباعتها',
  viewAudit: 'الاطلاع على سجل التدقيق',
  useAI: 'استخدام المساعد الذكي المتصل',
};
export const ROLE_PERMS = {
  principal: Object.keys(PERMS),
  coordinator: ['editPlan', 'editTeam', 'execute', 'enterResults', 'uploadEvidence', 'submit', 'manageOps', 'reports', 'export', 'viewAudit', 'useAI'],
  lead: ['editTeam', 'execute', 'enterResults', 'uploadEvidence', 'submit', 'manageOps', 'reports', 'export'],
  staff: ['execute', 'enterResults', 'uploadEvidence', 'submit', 'reports'],
  reader: ['reports'],
};

export const STATUS = {
  draft: { t: 'مسودة', c: 'gray' },
  review: { t: 'قيد المراجعة', c: 'amber' },
  returned: { t: 'معاد للاستكمال', c: 'orange' },
  rejected: { t: 'مرفوض', c: 'red' },
  approved: { t: 'معتمد', c: 'green' },
  inprogress: { t: 'قيد التنفيذ', c: 'blue' },
  done: { t: 'مكتمل', c: 'teal' },
  stalled: { t: 'متعثر', c: 'red' },
};
export const PLAN_STATUS = {
  none: { t: 'لم تبدأ', c: 'gray' },
  building: { t: 'قيد الإعداد', c: 'blue' },
  review: { t: 'جاهزة للمراجعة', c: 'amber' },
  approved: { t: 'معتمدة', c: 'green' },
  revision: { t: 'قيد التعديل بعد الاعتماد', c: 'orange' },
};
export const KPI_STATUS = {
  achieved: { t: 'محقق', c: 'green' },
  ontrack: { t: 'على المسار', c: 'blue' },
  below: { t: 'دون المستهدف', c: 'red' },
  nodata: { t: 'لم تدخل بياناته بعد', c: 'gray' },
};
export const CORR_STATUS = ['واردة', 'قيد المراجعة', 'مفتوحة', 'تحتاج إلى رد', 'تم اتخاذ إجراء بشأنها', 'مغلقة'];
export const IMP_STATUS = ['مفتوح', 'قيد التنفيذ', 'بانتظار التحقق', 'مغلق'];
export const TASK_STATUS = ['جديدة', 'قيد التنفيذ', 'مكتملة', 'متأخرة'];
export const RATING = ['متميز', 'جيد', 'مقبول', 'يحتاج إلى تحسين', 'يحتاج إلى تدخل عاجل'];
export const PRIORITY_LVL = ['عالية', 'متوسطة', 'منخفضة'];
export const FREQ = ['شهري', 'فصلي', 'نصف سنوي', 'سنوي'];
export const TERMS = ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'];
export const EVIDENCE_KIND = ['ملف PDF', 'صورة', 'مستند', 'تقرير', 'محضر اجتماع', 'نتيجة نشاط', 'شاهد مؤشر', 'أخرى'];
export const EVENT_TYPES = ['موعد رسمي', 'اجتماع', 'نقطة متابعة', 'قياس مؤشر', 'نشاط', 'أخرى'];
export const SWOT_T = {
  S: { t: 'نقاط القوة', c: 'green' }, W: { t: 'نقاط الضعف', c: 'red' },
  O: { t: 'الفرص', c: 'blue' }, T: { t: 'التهديدات', c: 'amber' },
};

// المجالات الواردة في وثيقة المتطلبات (قابلة للإضافة والحذف والتعديل)
export const DEFAULT_DOMAINS = ['القيادة والإدارة المدرسية', 'التعليم والتعلم', 'التحصيل الدراسي', 'نواتج التعلم',
  'أداء المعلمين والتطوير المهني', 'الطلبة ورعايتهم', 'الصحة والسلامة', 'البيئة المدرسية', 'الشراكة المجتمعية',
  'التحول الرقمي', 'الأنشطة والبرامج المدرسية', 'الخدمات المدرسية'];

// المواعيد الرسمية للفصل الأول كما وردت في دليل المستخدم (الإصدار 1.0)
export const OFFICIAL_DATES = [
  { id: 'off-t1-submit', title: 'آخر موعد لتقديم أنشطة المدارس', date: '2026-12-11' },
  { id: 'off-t1-results', title: 'آخر موعد لإدخال نتائج الإدارات', date: '2026-12-25' },
  { id: 'off-t1-publish', title: 'موعد نشر النتائج للمدارس', date: '2027-01-15' },
];

// تعريف حقول الكيانات. type: text|textarea|number|date|select|ref|refs|person|persons|bool|percent
const own = { k: 'owner', l: 'المسؤول', type: 'person' };
export const ENT = {
  teams: { t: 'الفرق واللجان', one: 'فريق/لجنة', code: false, fields: [
    { k: 'name', l: 'الاسم', type: 'combo', req: true, opts: ['فريق التخطيط الاستراتيجي', 'فريق التقييم الذاتي', 'لجنة الجودة', 'فريق التحصيل الأكاديمي', 'فريق التطوير المهني', 'فريق الأنشطة والفعاليات', 'لجنة الصحة والسلامة', 'لجنة السلوك والانضباط', 'فريق التحول الرقمي', 'فريق الشراكة المجتمعية', 'فريق أصحاب الهمم', 'فريق الإرشاد والرعاية الطلابية', 'لجنة الاختبارات (الكنترول)'] },
    { k: 'kind', l: 'النوع', type: 'select', opts: ['فريق', 'لجنة', 'قسم'] },
    { k: 'leader', l: 'الرئيس', type: 'person', noTeam: true },
    { k: 'members', l: 'الأعضاء', type: 'textarea', ph: 'اسم في كل سطر' },
    { k: 'tasks', l: 'المهام', type: 'textarea' }] },
  domains: { t: 'مجالات التشخيص', one: 'مجال', fields: [
    { k: 'name', l: 'اسم المجال', type: 'combo', opts: DEFAULT_DOMAINS, req: true },
    { k: 'current', l: 'وصف الوضع الحالي', type: 'textarea' },
    { k: 'strengths', l: 'نقاط القوة', type: 'textarea' },
    { k: 'improvements', l: 'جوانب التحسين', type: 'textarea' },
    { k: 'evidence', l: 'البيانات أو الشواهد الداعمة', type: 'textarea' },
    { k: 'challenges', l: 'التحديات', type: 'textarea' },
    { k: 'rating', l: 'تقييم الحالة', type: 'select', opts: RATING },
    { k: 'notes', l: 'الملاحظات', type: 'textarea' }] },
  swot: { t: 'تحليل SWOT', one: 'عنصر', fields: [
    { k: 'type', l: 'التصنيف', type: 'select', opts: Object.keys(SWOT_T), optLabel: (v) => SWOT_T[v].t, req: true },
    { k: 'text', l: 'العنصر', type: 'textarea', req: true },
    { k: 'domainId', l: 'المجال', type: 'ref', col: 'domains', req: true },
    { k: 'evidence', l: 'الشواهد', type: 'textarea' },
    { k: 'notes', l: 'ملاحظات', type: 'textarea' }] },
  gaps: { t: 'الفجوات والاحتياجات', one: 'فجوة', code: 'GP', fields: [
    { k: 'code', l: 'الرمز', type: 'text' },
    { k: 'domainId', l: 'مجال التشخيص', type: 'ref', col: 'domains', req: true },
    { k: 'swotIds', l: 'عناصر SWOT المرتبطة', type: 'refs', col: 'swot' },
    { k: 'current', l: 'الوضع الحالي', type: 'textarea', req: true },
    { k: 'target', l: 'الوضع المستهدف', type: 'textarea', req: true },
    { k: 'gap', l: 'الفجوة', type: 'textarea', req: true },
    { k: 'impact', l: 'أثر الفجوة على المدرسة', type: 'textarea' },
    { k: 'priority', l: 'الأولوية', type: 'select', opts: PRIORITY_LVL },
    { k: 'need', l: 'الاحتياج المطلوب', type: 'textarea' },
    { k: 'evidence', l: 'البيانات الداعمة', type: 'textarea' }] },
  priorities: { t: 'الأولويات الاستراتيجية', one: 'أولوية', code: 'PR', fields: [
    { k: 'code', l: 'الرمز', type: 'text' },
    { k: 'title', l: 'الأولوية', type: 'textarea', req: true },
    { k: 'domainId', l: 'المجال', type: 'ref', col: 'domains' },
    { k: 'gapIds', l: 'الفجوات المرتبطة', type: 'refs', col: 'gaps', req: true },
    { k: 'impact', l: 'حجم الأثر (1–5)', type: 'score' },
    { k: 'importance', l: 'درجة الأهمية (1–5)', type: 'score' },
    { k: 'urgency', l: 'مدى الاستعجال (1–5)', type: 'score' },
    { k: 'feasibility', l: 'إمكانية التنفيذ (1–5)', type: 'score' },
    { k: 'diagLink', l: 'الارتباط بنتائج التشخيص (1–5)', type: 'score' },
    { k: 'decision', l: 'قرار الأولوية', type: 'select', opts: ['مقترحة', 'معتمدة', 'مؤجلة'] },
    { k: 'notes', l: 'ملاحظات', type: 'textarea' }] },
  sgoals: { t: 'الأهداف الاستراتيجية', one: 'هدف استراتيجي', code: 'SG', fields: [
    { k: 'code', l: 'الرمز التعريفي', type: 'text', req: true },
    { k: 'text', l: 'نص الهدف', type: 'textarea', req: true },
    { k: 'domainId', l: 'المجال المرتبط', type: 'ref', col: 'domains', req: true },
    { k: 'priorityIds', l: 'الأولويات المرتبطة', type: 'refs', col: 'priorities', req: true },
    { k: 'gapIds', l: 'الفجوات التي يعالجها', type: 'refs', col: 'gaps', req: true },
    { k: 'outcome', l: 'النتيجة المتوقعة', type: 'textarea', req: true },
    { k: 'criterion', l: 'معيار النجاح', type: 'textarea', req: true },
    { ...own, l: 'المسؤول عن تحقيقه', req: true },
    ...respFields()] },
  ogoals: { t: 'الأهداف التشغيلية', one: 'هدف تشغيلي', code: 'OG', fields: [
    { k: 'code', l: 'الرمز', type: 'text', req: true },
    { k: 'sgoalId', l: 'الهدف الاستراتيجي', type: 'ref', col: 'sgoals', req: true },
    { k: 'desc', l: 'وصف الهدف', type: 'textarea', req: true },
    { k: 'result', l: 'النتيجة القابلة للقياس', type: 'textarea', req: true },
    { k: 'indicator', l: 'مؤشر الأداء (وصف مختصر)', type: 'text', hint: 'تُبنى المؤشرات التفصيلية في مرحلة «مؤشرات الأداء» وتُربط بهذا الهدف' },
    { k: 'target', l: 'المستهدف', type: 'text', req: true, ph: 'مثال: 80%' },
    { k: 'start', l: 'بداية الفترة', type: 'date', req: true },
    { k: 'end', l: 'نهاية الفترة', type: 'date', req: true },
    { ...own, l: 'مسؤول التنفيذ', req: true },
    ...respFields()] },
  initiatives: { t: 'المبادرات', one: 'مبادرة', code: 'IN', fields: [
    { k: 'code', l: 'رمز المبادرة', type: 'text', req: true },
    { k: 'name', l: 'اسم المبادرة', type: 'text', req: true },
    { k: 'desc', l: 'الوصف', type: 'textarea', req: true },
    { k: 'ogoalId', l: 'الهدف التشغيلي', type: 'ref', col: 'ogoals', req: true },
    { k: 'audience', l: 'الفئة المستهدفة', type: 'combo', opts: ['جميع الطلبة', 'طلبة الصف التاسع', 'طلبة الصف العاشر', 'طلبة الصف الحادي عشر', 'طلبة الصف الثاني عشر', 'الطلبة منخفضو التحصيل', 'الطلبة المتفوقون', 'الطلبة أصحاب الهمم', 'المعلمون', 'الكادر الإداري', 'أولياء الأمور', 'المجتمع المحلي'] },
    { k: 'outcomes', l: 'النتائج المتوقعة', type: 'textarea' },
    { ...own, l: 'مسؤول المبادرة', req: true },
    { k: 'members', l: 'أعضاء فريق العمل', type: 'persons' },
    { k: 'resources', l: 'الموارد المطلوبة', type: 'textarea' },
    { k: 'start', l: 'تاريخ البداية', type: 'date', req: true },
    { k: 'end', l: 'تاريخ النهاية', type: 'date', req: true },
    { k: 'mandatory', l: 'مبادرة إلزامية', type: 'bool' },
    { k: 'requiresEvidence', l: 'تتطلب أدلة (النشاط 1 + ملف PDF واحد على الأقل قبل الاعتماد)', type: 'bool' },
    { k: 'evidenceNotes', l: 'متطلبات التوثيق والأدلة', type: 'textarea' },
    ...respFields()] },
  activities: { t: 'الأنشطة والإجراءات', one: 'نشاط', code: 'AC', fields: [
    { k: 'code', l: 'الرمز', type: 'text' },
    { k: 'name', l: 'اسم النشاط', type: 'text', req: true },
    { k: 'desc', l: 'وصف النشاط', type: 'textarea' },
    { k: 'initiativeId', l: 'المبادرة', type: 'ref', col: 'initiatives', req: true },
    { k: 'start', l: 'تاريخ البداية', type: 'date', req: true },
    { k: 'end', l: 'تاريخ النهاية', type: 'date', req: true },
    { ...own, l: 'المسؤول عن التنفيذ', req: true },
    { k: 'assignees', l: 'المكلّفون بالتنفيذ (حسابات)', type: 'persons', usersOnly: true },
    { k: 'participants', l: 'المشاركون', type: 'textarea' },
    { k: 'resources', l: 'الموارد', type: 'textarea' },
    { k: 'mechanism', l: 'آلية التنفيذ', type: 'textarea' },
    { k: 'output', l: 'ناتج النشاط', type: 'textarea' },
    { k: 'evidenceRequired', l: 'يتطلب أدلة', type: 'bool' },
    { k: 'evidenceNotes', l: 'الأدلة المطلوبة', type: 'textarea' },
    ...respFields()] },
  kpis: { t: 'مؤشرات الأداء', one: 'مؤشر', code: 'KPI', fields: [
    { k: 'code', l: 'الرمز', type: 'text', req: true },
    { k: 'name', l: 'اسم المؤشر', type: 'text', req: true },
    { k: 'definition', l: 'التعريف', type: 'textarea', req: true },
    { k: 'formula', l: 'طريقة الاحتساب', type: 'textarea', req: true },
    { k: 'unit', l: 'وحدة القياس', type: 'combo', req: true, opts: ['%', 'عدد', 'درجة', 'متوسط', 'ساعة', 'يوم', 'طالب', 'معلم', 'نشاط', 'مرة'] },
    { k: 'direction', l: 'نوع المؤشر', type: 'select', opts: ['up', 'down'], optLabel: (v) => (v === 'up' ? 'تصاعدي (الارتفاع تحسّن)' : 'تنازلي (الانخفاض تحسّن)'), req: true },
    { k: 'baseline', l: 'القيمة الأساسية (خط الأساس)', type: 'number' },
    { k: 'target', l: 'القيمة المستهدفة', type: 'number', req: true },
    { k: 'frequency', l: 'دورية القياس', type: 'select', opts: FREQ, req: true },
    { k: 'source', l: 'مصدر البيانات', type: 'combo', req: true, opts: ['نتائج الاختبارات', 'سجلات المدرسة', 'سجل الحضور والغياب', 'نظام إدارة الطلبة', 'الزيارات الصفية', 'الاستبانات', 'تقارير الفرق واللجان', 'سجل السلوك', 'سجل التطوير المهني', 'سجل الأنشطة'] },
    { k: 'entry', l: 'المسؤول عن إدخال النتائج', type: 'person', usersOnly: true, req: true },
    { k: 'sgoalId', l: 'الهدف الاستراتيجي', type: 'ref', col: 'sgoals' },
    { k: 'ogoalId', l: 'الهدف التشغيلي', type: 'ref', col: 'ogoals' },
    { k: 'initiativeId', l: 'المبادرة', type: 'ref', col: 'initiatives' },
    { k: 'activityId', l: 'النشاط', type: 'ref', col: 'activities' },
    { k: 'rule80', l: 'تطبيق قاعدة 80% (على المسار عند بلوغ 80% من المستهدف)', type: 'bool', def: true },
    { k: 'measureDates', l: 'مواعيد القياس', type: 'textarea', ph: 'تاريخ في كل سطر بصيغة 2027-01-15' }] },
  events: { t: 'المواعيد والاجتماعات', one: 'موعد', fields: [
    { k: 'title', l: 'العنوان', type: 'text', req: true },
    { k: 'type', l: 'النوع', type: 'select', opts: EVENT_TYPES },
    { k: 'term', l: 'الفصل', type: 'select', opts: TERMS },
    { k: 'date', l: 'التاريخ', type: 'date', req: true },
    { k: 'end', l: 'تاريخ الانتهاء (اختياري)', type: 'date' },
    { k: 'owner', l: 'المسؤول', type: 'person' },
    { k: 'remindDays', l: 'التنبيه قبل (أيام)', type: 'number', def: 7 },
    { k: 'notes', l: 'ملاحظات', type: 'textarea' }] },
  tasks: { t: 'المهام', one: 'مهمة', fields: [
    { k: 'title', l: 'المهمة', type: 'text', req: true },
    { k: 'desc', l: 'التفاصيل', type: 'textarea' },
    { k: 'owner', l: 'المسند إليه', type: 'person', req: true },
    { k: 'assignees', l: 'حسابات المكلّفين', type: 'persons', usersOnly: true },
    { k: 'due', l: 'موعد الإنجاز', type: 'date', req: true },
    { k: 'status', l: 'الحالة', type: 'select', opts: TASK_STATUS },
    { k: 'relatedId', l: 'مرتبطة بنشاط', type: 'ref', col: 'activities' },
    { k: 'eventId', l: 'مرتبطة بموعد', type: 'ref', col: 'events' },
    { k: 'notes', l: 'ملاحظات', type: 'textarea' }] },
  correspondence: { t: 'المراسلات والإجراءات', one: 'مراسلة', fields: [
    { k: 'subject', l: 'الموضوع', type: 'text', req: true },
    { k: 'ref', l: 'رقم المراسلة/المرجع', type: 'text' },
    { k: 'source', l: 'الجهة', type: 'select', opts: ['المكتب', 'النطاق', 'إدارة التخطيط', 'جهة مختصة أخرى', 'داخلية'] },
    { k: 'received', l: 'تاريخ الاستلام', type: 'date', req: true },
    { k: 'owner', l: 'المسؤول', type: 'person' },
    { k: 'due', l: 'الموعد المطلوب', type: 'date' },
    { k: 'status', l: 'الحالة', type: 'select', opts: CORR_STATUS, req: true },
    { k: 'action', l: 'الإجراء المتخذ', type: 'textarea' },
    { k: 'notes', l: 'ملاحظات', type: 'textarea' }] },
  improvements: { t: 'إجراءات التحسين', one: 'إجراء تحسين', code: 'IM', fields: [
    { k: 'code', l: 'الرمز', type: 'text' },
    { k: 'problem', l: 'المشكلة', type: 'textarea', req: true },
    { k: 'cause', l: 'السبب', type: 'textarea' },
    { k: 'impact', l: 'الأثر', type: 'textarea' },
    { k: 'action', l: 'الإجراء التصحيحي', type: 'textarea', req: true },
    { k: 'owner', l: 'المسؤول', type: 'person', req: true },
    { k: 'due', l: 'الموعد المستهدف', type: 'date', req: true },
    { k: 'status', l: 'الحالة', type: 'select', opts: IMP_STATUS },
    { k: 'verification', l: 'نتيجة التحقق', type: 'textarea' },
    { k: 'sourceType', l: 'المصدر', type: 'select', opts: ['مؤشر متعثر', 'نشاط متأخر', 'ملاحظة مراجعة', 'مراسلة', 'أخرى'] }] },
};
function respFields() { // حقول مصفوفة المسؤوليات (المرحلة 12)
  return [
    { k: 'execTeam', l: 'فريق التنفيذ', type: 'person', grp: 'resp' },
    { k: 'followUp', l: 'جهة المتابعة', type: 'person', grp: 'resp' },
    { k: 'approver', l: 'جهة الاعتماد', type: 'person', grp: 'resp' },
    { k: 'resHuman', l: 'الموارد البشرية', type: 'textarea', grp: 'resp' },
    { k: 'resMaterial', l: 'الموارد المادية', type: 'textarea', grp: 'resp' },
    { k: 'resTech', l: 'الموارد التقنية', type: 'textarea', grp: 'resp' },
  ];
}

ENT.criteria = { t: 'معايير تقييم المعلمين', one: 'معيار', code: 'CR', fields: [
  { k: 'code', l: 'الرمز', type: 'text' },
  { k: 'goal', l: 'الهدف', type: 'textarea', req: true },
  { k: 'name', l: 'المعيار', type: 'textarea', req: true },
  { k: 'appliesAll', l: 'ينطبق على جميع المعلمين', type: 'bool', def: true },
  { k: 'teachers', l: 'المعلمون المعنيون (إن لم ينطبق على الجميع)', type: 'persons', usersOnly: true },
  { k: 'weight', l: 'الوزن (%)', type: 'number', req: true, def: 10 },
  { k: 'kind', l: 'نوع المعيار', type: 'select', opts: ['رقمي', 'وصفي'], req: true, hint: 'الرقمي: يقترح التطبيق المستوى تلقائياً من القيمة المدخلة. الوصفي: يحدده المراجع بعد الاطلاع على الدليل' },
  { k: 'unit', l: 'وحدة القياس (للرقمي)', type: 'combo', opts: ['%', 'عدد', 'درجة', 'ساعة', 'درس', 'نشاط', 'طالب'] },
  { k: 'direction', l: 'اتجاه القيمة (للرقمي)', type: 'select', opts: ['up', 'down'], optLabel: (v) => (v === 'down' ? 'الأقل أفضل' : 'الأعلى أفضل'), def: 'up' },
  { k: 'l1', l: 'المطلوب للمستوى 1', type: 'textarea' }, { k: 't1', l: 'حد المستوى 1 (للرقمي)', type: 'number' },
  { k: 'l2', l: 'المطلوب للمستوى 2', type: 'textarea' }, { k: 't2', l: 'حد المستوى 2 (للرقمي)', type: 'number' },
  { k: 'l3', l: 'المطلوب للمستوى 3', type: 'textarea' }, { k: 't3', l: 'حد المستوى 3 (للرقمي)', type: 'number' },
  { k: 'l4', l: 'المطلوب للمستوى 4', type: 'textarea' }, { k: 't4', l: 'حد المستوى 4 (للرقمي)', type: 'number' },
  { k: 'l5', l: 'المطلوب للمستوى 5', type: 'textarea' }, { k: 't5', l: 'حد المستوى 5 (للرقمي)', type: 'number' },
  { k: 'evidence', l: 'الأدلة المطلوبة', type: 'textarea' },
  { k: 'due', l: 'الموعد', type: 'date' }] };
export const PLAN_COLS = ['teams', 'domains', 'swot', 'gaps', 'priorities', 'sgoals', 'ogoals', 'initiatives', 'activities', 'kpis'];
export const OPS_COLS = ['events', 'tasks', 'requests', 'evidence', 'correspondence', 'improvements', 'criteria', 'tprogress'];
export const STRUCT_COLS = ['domains', 'swot', 'gaps', 'priorities', 'sgoals', 'ogoals']; // مقفلة بعد الاعتماد إلا للمدير

// المصدر الوحيد لمراحل معالج بناء الخطة: العدد والترقيم والعناوين تُستخرج من هنا في كل مكان
// k: مفتاح ثابت للمرحلة، needs: المراحل التي يجب أن تحتوي بيانات قبل البدء بها
export const STAGES = [
  { k: 'school', t: 'تعريف المدرسة', ic: 'school', d: 'البيانات الأساسية والقيادة والفرق والموارد', needs: [] },
  { k: 'diag', t: 'تشخيص واقع المدرسة', ic: 'diag', d: 'تقييم الواقع في مجالات قابلة للتعديل', needs: [] },
  { k: 'swot', t: 'تحليل SWOT', ic: 'swot', d: 'القوة والضعف والفرص والتهديدات', needs: ['diag'] },
  { k: 'gaps', t: 'الفجوات والاحتياجات', ic: 'gap', d: 'من الوضع الحالي إلى الوضع المستهدف', needs: ['swot'] },
  { k: 'prio', t: 'الأولويات الاستراتيجية', ic: 'prio', d: 'ترتيب الأولويات حسب الأثر والأهمية', needs: ['gaps'] },
  { k: 'sgoals', t: 'الأهداف الاستراتيجية', ic: 'goals', d: 'أهداف مرتبطة بالأولويات والفجوات', needs: ['prio'] },
  { k: 'ogoals', t: 'الأهداف التشغيلية', ic: 'ogoals', d: 'منبثقة من الأهداف الاستراتيجية', needs: ['sgoals'] },
  { k: 'init', t: 'المبادرات', ic: 'init', d: 'مبادرات مرتبطة بالأهداف التشغيلية', needs: ['ogoals'] },
  { k: 'acts', t: 'الأنشطة والإجراءات', ic: 'act', d: 'تقسيم المبادرات إلى أنشطة تنفيذية', needs: ['init'] },
  { k: 'kpis', t: 'مؤشرات الأداء', ic: 'kpi', d: 'مؤشرات تصاعدية وتنازلية قابلة للقياس', needs: ['ogoals'] },
  { k: 'time', t: 'الجدول الزمني', ic: 'cal', d: 'تقويم تنفيذي شهري وفصلي وسنوي', needs: ['init'] },
  { k: 'resp', t: 'المسؤوليات والموارد', ic: 'resp', d: 'مصفوفة المسؤوليات والموارد', needs: ['sgoals'] },
  { k: 'review', t: 'المراجعة والاعتماد', ic: 'review', d: 'فحص آلي للترابط ثم الاعتماد', needs: [] },
].map((s, i) => ({ ...s, n: i + 1 }));
export const STAGE_COUNT = STAGES.length;
export const stageNo = (k) => (STAGES.find((s) => s.k === k) || {}).n || 0;
export const stageByNo = (n) => STAGES[n - 1] || null;

// روابط التبعية بين عناصر الخطة: [المجموعة التابعة، حقل الربط، المجموعة الأم، ربط متعدد؟]
export const DEPS = [
  ['swot', 'domainId', 'domains'], ['gaps', 'domainId', 'domains'], ['gaps', 'swotIds', 'swot', true],
  ['priorities', 'gapIds', 'gaps', true], ['sgoals', 'gapIds', 'gaps', true], ['sgoals', 'priorityIds', 'priorities', true],
  ['ogoals', 'sgoalId', 'sgoals'], ['kpis', 'sgoalId', 'sgoals'], ['initiatives', 'ogoalId', 'ogoals'], ['kpis', 'ogoalId', 'ogoals'],
  ['activities', 'initiativeId', 'initiatives'], ['kpis', 'initiativeId', 'initiatives'], ['kpis', 'activityId', 'activities'],
];
// الحقول الجوهرية التي يُعد تعديلها تغييراً قد يؤثر في العناصر التابعة
export const CHANGE_KEYS = {
  domains: ['name', 'current', 'rating', 'strengths', 'improvements'], swot: ['text', 'type', 'domainId'], gaps: ['gap', 'current', 'target', 'domainId'],
  priorities: ['title', 'gapIds', 'decision'], sgoals: ['text', 'criterion', 'outcome', 'gapIds', 'priorityIds'], ogoals: ['desc', 'result', 'target', 'start', 'end', 'sgoalId'],
  initiatives: ['name', 'desc', 'start', 'end', 'ogoalId'], activities: ['name', 'start', 'end', 'initiativeId'],
};
// المرحلة التي يُدار فيها كل نوع من العناصر
export const COL_STAGE = { teams: 'school', domains: 'diag', swot: 'swot', gaps: 'gaps', priorities: 'prio', sgoals: 'sgoals', ogoals: 'ogoals', initiatives: 'init', activities: 'acts', kpis: 'kpis', events: 'time' };
