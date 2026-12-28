import type { ActionKind } from '../../engine/types';

export type Lang = 'en' | 'ar';
let lang: Lang = 'en';
export const language = () => lang;
export function setLanguage(l: Lang): void {
  lang = l;
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  try { localStorage.setItem('range-lang', l); } catch { /* Private windows may refuse. */ }
}
export function firstLanguage(): Lang {
  try { const l = localStorage.getItem('range-lang'); if (l === 'en' || l === 'ar') return l; } catch { /* as above */ }
  return navigator.language.startsWith('ar') ? 'ar' : 'en';
}

const T = {
  title: ['AE Range: a cyber defence lab', 'AE Range: مختبر الدفاع السيبراني'],
  exercises: ['Exercises', 'التمارين'], build: ['Build a lab', 'ابنِ مختبرًا'], class: ['Class', 'الفصل'], source: ['Source code', 'الكود'],
  home: ['A company is about to be attacked. Defend it.', 'شركة على وشك أن تُهاجَم. دافع عنها.'],
  homeSmall: ['Everything here is simulated. No real system is touched.', 'كل شيء هنا محاكاة، ولا يُمسّ أي نظام حقيقي.'],
  level1: ['Beginner', 'مبتدئ'], level2: ['Intermediate', 'متوسط'], level3: ['Advanced', 'متقدم'],
  best: ['Best score {n}', 'أفضل نتيجة {n}'], start: ['Start the exercise', 'ابدأ التمرين'], change: ['Change this lab', 'عدّل هذا المختبر'],
  devices: ['Devices', 'الأجهزة'], people: ['People', 'المستخدمون'], alerts: ['Alerts', 'التنبيهات'], tasks: ['Your tasks', 'مهامك'], network: ['Network', 'الشبكة'],
  aboutTime: ['About {n} minutes', 'حوالي {n} دقائق'],

  noAlerts: ['No alerts yet. Look at the network and find its weak spots while it is quiet.', 'لا توجد تنبيهات بعد. ادرس الشبكة واعرف نقاط ضعفها ما دام الوضع هادئًا.'],
  look: ['Investigate', 'حقّق فيه'], looking: ['Being investigated', 'جارٍ التحقيق'], isAttack: ['It is an attack', 'هجوم'], isHarmless: ['It is harmless', 'نشاط سليم'],
  judged: ['Your verdict: {v}', 'حكمك: {v}'], verdictReal: ['attack', 'هجوم'], verdictFalse: ['harmless', 'نشاط سليم'],
  openAlerts: ['{n} waiting', '{n} بانتظارك'],
  team: ['Response team', 'فريق الاستجابة'], teamFree: ['All three are free', 'الثلاثة متاحون'], waitingJobs: ['{n} orders are waiting', '{n} أوامر في الانتظار'],
  clock: ['Clock', 'الوقت'], pause: ['Pause', 'إيقاف مؤقت'], resume: ['Continue', 'متابعة'], speed: ['Speed', 'السرعة'],
  closeIncident: ['Close the incident', 'أغلق الحادثة'], hint: ['Give me a hint', 'أعطني تلميحًا'], noHint: ['Nothing is urgent right now. Keep an eye on the alerts.', 'لا يوجد شيء عاجل الآن. راقب التنبيهات.'],
  ownCost: ['Cost of your measures', 'كلفة إجراءاتك'],
  whole: ['Whole network', 'الشبكة كاملة'], back: ['Back', 'رجوع'], actions: ['What to do', 'الإجراءات'], more: ['More actions', 'إجراءات أخرى'],
  minutes: ['{n} min', '{n} د'], now: ['at once', 'فورًا'],
  traffic: ['Allowed traffic between zones', 'المرور المسموح بين المناطق'], address: ['Attacker address {n}', 'عنوان المهاجم {n}'], blockedAddress: ['blocked', 'محظور'],
  noAddress: ['Addresses you find while investigating appear here.', 'العناوين التي تكتشفها أثناء التحقيق تظهر هنا.'], attackers: ['Attacker addresses', 'عناوين المهاجم'],
  value: ['Worth', 'القيمة'], zone: ['Zone', 'المنطقة'], updates: ['Updates', 'التحديثات'], upToDate: ['Up to date', 'محدّث'], outdated: ['Missing a security update', 'ينقصه تحديث أمني'],
  sensor: ['Monitoring', 'المراقبة'], hasSensor: ['Reports activity', 'يرسل نشاطه'], noSensor: ['Not monitored', 'غير مراقَب'], signsIn: ['Accounts that sign in here', 'حسابات تدخل هنا'],
  usesDevice: ['Works on', 'يعمل على'], role: ['Role', 'الدور'], admin: ['Administrator, opens everything', 'مدير نظام، يفتح كل شيء'], staff: ['Staff', 'موظف'], secondStep: ['Second sign-in step', 'خطوة تحقق ثانية'], on: ['On', 'مفعّلة'], off: ['Off', 'غير مفعّلة'],
  alsoOpens: ['Also signs in to', 'يدخل أيضًا إلى'],
  stOld: ['Outdated', 'غير محدّث'], stBad: ['Compromised', 'مخترق'], stClean: ['Checked, clean', 'فُحص وسليم'], stLocked: ['Files locked', 'ملفاته مقفلة'], stIsolated: ['Isolated', 'معزول'], stBusy: ['Being worked on', 'قيد العمل'], stTampered: ['Out of control', 'خارج السيطرة'], stStolen: ['Password stolen', 'كلمة المرور مسروقة'], stDisabled: ['Account disabled', 'الحساب معطّل'], stFlood: ['Flooded with requests', 'مغرق بالطلبات'], stOwned: ['In attacker hands', 'بيد المهاجم'], stEvidence: ['Evidence saved', 'الأدلة محفوظة'],

  before: ['Before you see the result', 'قبل أن ترى النتيجة'], beforeSmall: ['Write the short version of your incident report.', 'اكتب خلاصة تقرير الحادثة.'],
  q1: ['How did the attacker get in?', 'كيف دخل المهاجم؟'], q2: ['Which device was the first?', 'ما أول جهاز اختُرق؟'], q3: ['Did data leave the company?', 'هل خرجت بيانات من الشركة؟'],
  yes: ['Yes', 'نعم'], no: ['No', 'لا'], showResult: ['Show the result', 'اعرض النتيجة'], continueRun: ['Keep defending', 'أكمل الدفاع'],
  closeWarn: ['The attacker does not stop when you close the incident. Whatever you missed goes on until the end.', 'المهاجم لا يتوقف عندما تغلق الحادثة. كل ما فاتك سيستمر حتى النهاية.'],
  timeUp: ['The time is over.', 'انتهى الوقت.'],

  prevented: ['You prevented {n}% of the damage', 'منعت {n}% من الضرر'], preventedNone: ['This time you prevented none of the damage', 'لم تمنع شيئًا من الضرر هذه المرة'],
  preventedText: ['Without you the attack costs {a}. With you it came to {b}, and your own measures cost {c}.', 'بدونك يكلّف الهجوم {a}. معك بلغ {b}، وكلّفت إجراءاتك {c}.'],
  score: ['Score', 'النتيجة'], outOf: ['{n} of {m}', '{n} من {m}'],
  pDamage: ['Damage prevented', 'الضرر الممنوع'], pSpeed: ['Response time', 'سرعة الاستجابة'], pDecisions: ['Decisions', 'القرارات'], pFinish: ['Cleanup and report', 'التنظيف والتقرير'],
  detected: ['Noticed after {n} min', 'اكتُشف بعد {n} د'], notDetected: ['The attack was never noticed', 'لم يُكتشف الهجوم'], containedAfter: ['stopped after {n} min', 'توقف بعد {n} د'], notContained: ['not stopped', 'لم يتوقف'],
  neverIn: ['The attacker never got in', 'لم يدخل المهاجم أصلًا'],
  chart: ['Damage over time', 'الضرر عبر الوقت'], cWithout: ['Without defence', 'بدون دفاع'], cWith: ['With you', 'معك'], replay: ['Replay what really happened', 'أعد مشاهدة ما حدث فعلًا'],
  decisions: ['What each decision was worth', 'قيمة كل قرار'], decisionsSmall: ['The attack is replayed without that one decision. The difference is its worth.', 'يُعاد الهجوم بدون هذا القرار وحده، والفرق هو قيمته.'],
  saved: ['saved {n}', 'وفّر {n}'], lost: ['cost {n}', 'كلّف {n}'], noEffect: ['no effect on the damage', 'بلا أثر على الضرر'], verdicts: ['Alerts judged', 'الحكم على التنبيهات'], verdictsText: ['{a} right, {b} wrong, {c} without a verdict', '{a} صحيح، {b} خطأ، {c} بدون حكم'],
  earlier: ['And 10 minutes earlier?', 'ولو كان أبكر بـ10 دقائق؟'], earlierBy: ['10 minutes earlier would have saved another {n}.', 'لو كان أبكر بـ10 دقائق لوفّر {n} إضافية.'], earlierNot: ['10 minutes earlier would not have changed the damage.', 'لو كان أبكر بـ10 دقائق لما تغيّر الضرر.'], earlierBad: ['10 minutes earlier would have been worse by {n}.', 'لو كان أبكر بـ10 دقائق لزاد الضرر {n}.'],
  noDecisions: ['You did not give any orders.', 'لم تصدر أي أمر.'], attackPath: ['What the attacker did', 'ماذا فعل المهاجم'], nothingHappened: ['The attacker got nowhere.', 'لم يحقق المهاجم شيئًا.'],
  yourReport: ['Your report', 'تقريرك'], rightAnswer: ['Right', 'صحيح'], wrongAnswer: ['It was: {a}', 'الصحيح: {a}'],
  next: ['Work on this next', 'ركّز على هذا لاحقًا'], again: ['Try again', 'أعد المحاولة'], other: ['Other exercises', 'تمارين أخرى'], print: ['Print', 'طباعة'], download: ['Save as file', 'احفظ كملف'],
  done: ['Done', 'أُنجزت'], notDone: ['Not done', 'لم تُنجز'],
  nDamage: ['Cut the attacker off before you repair anything. Isolate the infected device first, then clean it.', 'اقطع طريق المهاجم قبل أن تصلح أي شيء. اعزل الجهاز المصاب أولًا ثم نظّفه.'],
  nSpeed: ['Open the first alerts right away. Most of the damage starts more than half an hour after the way in.', 'افتح التنبيهات الأولى فورًا. معظم الضرر يبدأ بعد أكثر من نصف ساعة من الدخول.'],
  nDecisions: ['Check before you act. Orders on healthy devices cost money and time your team needs elsewhere.', 'تحقق قبل أن تتصرف. الأوامر على أجهزة سليمة تكلّف مالًا ووقتًا يحتاجه فريقك.'],
  nFinish: ['Save evidence before you rebuild, and make sure no backdoor is left when you close the incident.', 'احفظ الأدلة قبل إعادة البناء، وتأكد من عدم بقاء باب خلفي قبل إغلاق الحادثة.'],

  generate: ['Generate a network', 'ولّد شبكة'], sector: ['Organisation', 'المؤسسة'], howMany: ['Number of people', 'عدد المستخدمين'], care: ['State of security', 'حالة الأمان'], care0: ['Neglected', 'مهمَل'], care1: ['Usual', 'عادي'], care2: ['Well kept', 'معتنى به'],
  generateNew: ['Generate', 'ولّد'], tabNetwork: ['Network', 'الشبكة'], tabAttack: ['Attack', 'الهجوم'], add: ['Add', 'أضف'], addDevice: ['Add device', 'أضف جهازًا'], addUser: ['Add person', 'أضف مستخدمًا'], addZone: ['Add zone', 'أضف منطقة'], remove: ['Delete', 'احذف'], name: ['Name', 'الاسم'], kind: ['Type', 'النوع'],
  valueK: ['Worth in thousand dollars', 'القيمة بآلاف الدولارات'], patched: ['Up to date', 'محدّث'], watched: ['Monitored', 'مراقَب'], isAdmin: ['Administrator', 'مدير نظام'], isCareful: ['Careful with mail and passwords', 'حذر مع البريد وكلمات المرور'], hasMfa: ['Second sign-in step', 'خطوة تحقق ثانية'],
  mayTalk: ['Who may connect to whom', 'من يتصل بمن'], fromTo: ['From, to', 'من، إلى'], internet: ['Internet', 'الإنترنت'],
  steps: ['Steps of the attack', 'خطوات الهجوم'], toward: ['toward', 'باتجاه'], anywhere: ['the best target', 'أفضل هدف'], up: ['Move up', 'لأعلى'], down: ['Move down', 'لأسفل'], addStep: ['Add step', 'أضف خطوة'],
  pace: ['Attacker speed', 'سرعة المهاجم'], pace1: ['Slow', 'بطيء'], pace2: ['Normal', 'عادي'], pace3: ['Fast', 'سريع'], stealth: ['How quiet', 'درجة التخفي'], stealth0: ['Loud', 'ظاهر'], stealth1: ['Normal', 'عادي'], stealth2: ['Quiet', 'هادئ'], stealth3: ['Very quiet', 'خفي جدًا'], noise: ['Harmless alerts', 'تنبيهات كاذبة'], noise0: ['None', 'بلا'], noise1: ['Few', 'قليلة'], noise2: ['Some', 'متوسطة'], noise3: ['Many', 'كثيرة'], length: ['Length in simulated minutes', 'المدة بالدقائق المحاكاة'],
  scenarioName: ['Name of the exercise', 'اسم التمرين'], briefing: ['Briefing for the students', 'تمهيد للطلاب'], tasksFor: ['Tasks for the students', 'مهام الطلاب'], within: ['within minutes', 'خلال دقائق'],
  dry: ['Without defence', 'بدون دفاع'], dryOk: ['The attack succeeds and causes {n} of damage.', 'ينجح الهجوم ويسبب ضررًا قدره {n}.'], dryPart: ['The attacker gets stuck at “{s}” and causes {n} of damage. The network leaves no way further.', 'يتعثر المهاجم عند «{s}» ويسبب ضررًا قدره {n}. الشبكة لا تترك له طريقًا.'],
  play: ['Play it', 'العبه'], openFile: ['Open file', 'افتح ملفًا'], copyLink: ['Copy link', 'انسخ الرابط'], copied: ['Link copied', 'نُسخ الرابط'], tooLong: ['This lab is too large for a link. Save it as a file.', 'المختبر أكبر من أن يوضع في رابط. احفظه كملف.'], luck: ['Another random run', 'تشغيل عشوائي آخر'],
  pickThing: ['Choose a device, a person or a zone to change it.', 'اختر جهازًا أو مستخدمًا أو منطقة لتعديلها.'], opensHere: ['Signs in to', 'يدخل إلى'], myLab: ['My lab', 'مختبري'],

  classTitle: ['Run an exercise with a class', 'شغّل تمرينًا مع فصل'], classWhat: ['Everybody defends the same company at the same time. You see each student live and get their results as a table.', 'الجميع يدافع عن الشركة نفسها في الوقت نفسه. ترى كل طالب مباشرة وتحصل على نتائجهم في جدول.'],
  classNeeds: ['A class needs the small server on your computer. Download the project and run this in its folder, then open the address it prints.', 'الفصل يحتاج السيرفر الصغير على جهازك. نزّل المشروع وشغّل هذا داخل مجلده، ثم افتح العنوان الذي يظهر لك.'],
  newClass: ['Open a class', 'افتح فصلًا'], chooseExercise: ['Exercise', 'التمرين'], secondsPer: ['Real time', 'الوقت الفعلي'], paceSlow: ['Relaxed, {n} min', 'مريح، {n} د'], paceNormal: ['Normal, {n} min', 'عادي، {n} د'],
  joinTitle: ['Join a class', 'انضم إلى فصل'], code: ['Class code', 'رمز الفصل'], yourName: ['Your name', 'اسمك'], join: ['Join', 'انضم'], teacherOnly: ['Only the computer that runs the server can open a class.', 'الجهاز الذي يشغّل السيرفر هو الوحيد الذي يفتح فصلًا.'],
  tellStudents: ['Students open {u} and enter this code', 'يفتح الطلاب {u} ويدخلون هذا الرمز'], localOnly: ['Only this computer can connect. Start the server with --lan to let students in.', 'هذا الجهاز فقط يستطيع الاتصال. شغّل السيرفر مع ‎--lan ليدخل الطلاب.'],
  waitingStudents: ['Nobody has joined yet.', 'لم ينضم أحد بعد.'], startClass: ['Start for everybody', 'ابدأ للجميع'], endClass: ['End for everybody', 'أنهِ للجميع'], endClassSure: ['End it now?', 'إنهاء الآن؟'], student: ['Student', 'الطالب'], state: ['State', 'الحالة'], damageNow: ['Damage', 'الضرر'], ordersN: ['Orders', 'الأوامر'], results: ['Save results', 'احفظ النتائج'],
  sJoined: ['Ready', 'جاهز'], sBlind: ['Has not noticed it', 'لم يلاحظ الهجوم'], sQuiet: ['Quiet so far', 'هادئ حتى الآن'], sFighting: ['Responding', 'يستجيب'], sStopped: ['Attack stopped', 'أوقف الهجوم'], sDone: ['Finished', 'انتهى'],
  message: ['Message to everybody', 'رسالة للجميع'], send: ['Send', 'أرسل'], fromTeacher: ['From your teacher', 'من المدرب'], waitStart: ['You are in. The exercise starts when your teacher starts it.', 'أنت معنا. يبدأ التمرين عندما يبدأه المدرب.'], waitEnd: ['Your report is in. The result appears when your teacher ends the exercise.', 'وصل تقريرك. تظهر النتيجة عندما ينهي المدرب التمرين.'],
  classWeak: ['The class loses most points in: {p}', 'أكثر ما يخسر فيه الفصل النقاط: {p}'], average: ['Average {n}', 'المتوسط {n}'],
  comma: [',', '،'], to: ['to', 'إلى'],
  offline: ['The connection to the class is lost. Trying again.', 'انقطع الاتصال بالفصل. نحاول مرة أخرى.'], loading: ['One moment', 'لحظة'],

  eFormat: ['This is not a lab file.', 'هذا ليس ملف مختبر.'], eOther: ['This lab cannot be used. Check “{on}”.', 'لا يمكن استخدام هذا المختبر. راجع «{on}».'], 'eno-devices': ['Add at least one device.', 'أضف جهازًا واحدًا على الأقل.'], 'eno-users': ['Add at least one person.', 'أضف مستخدمًا واحدًا على الأقل.'], 'eno-entry': ['The first step has to be a way in, such as a fake mail.', 'يجب أن تكون الخطوة الأولى طريقة دخول، مثل رسالة مزيفة.'], 'etwo-entries': ['Use only one way in.', 'استخدم طريقة دخول واحدة فقط.'],
  eclass: ['There is no class with this code.', 'لا يوجد فصل بهذا الرمز.'], estarted: ['This class has already started.', 'بدأ هذا الفصل بالفعل.'], ename: ['Somebody already uses this name.', 'هذا الاسم مستخدم.'], efull: ['This class is full.', 'هذا الفصل ممتلئ.'], eserver: ['That did not work. Try again.', 'لم ينجح ذلك. حاول مرة أخرى.'],
  listView: ['Devices as a list', 'الأجهزة كقائمة'],

  // Zones, devices, sectors
  'z.public': ['Public services', 'الخدمات العامة'], 'z.office': ['Office', 'المكتب'], 'z.servers': ['Server room', 'غرفة السيرفرات'], 'z.plant': ['Production', 'خط الإنتاج'], 'z.guests': ['Guests', 'الضيوف'],
  'd.web': ['Website', 'موقع'], 'd.mail': ['Mail server', 'سيرفر البريد'], 'd.files': ['File server', 'سيرفر الملفات'], 'd.database': ['Database', 'قاعدة بيانات'], 'd.identity': ['Account server', 'سيرفر الحسابات'], 'd.backup': ['Backup', 'النسخ الاحتياطي'], 'd.computer': ['Computer', 'كمبيوتر'], 'd.camera': ['Camera', 'كاميرا'], 'd.controller': ['Machine controller', 'متحكم آلات'],
  'o.shop': ['Online shop', 'متجر إلكتروني'], 'o.school': ['School', 'مدرسة'], 'o.clinic': ['Clinic', 'عيادة'], 'o.factory': ['Factory', 'مصنع'], 'o.bank': ['Bank', 'بنك'],

  // Prepared exercises
  'x.invoice': ['The unpaid invoice', 'الفاتورة غير المدفوعة'], 'b.invoice': ['The school is writing exams this week. The questions are on the file server, and somebody outside wants them.', 'المدرسة في أسبوع اختبارات، والأسئلة على سيرفر الملفات، وهناك من يريدها في الخارج.'],
  'x.open-door': ['The open door', 'الباب المفتوح'], 'b.open-door': ['The online shop has not been updated for months. Every order with its address is one step behind it.', 'المتجر لم يُحدَّث منذ شهور، وكل الطلبات بعناوينها على بُعد خطوة خلفه.'],
  'x.locked': ['Locked out', 'ملفات مقفلة'], 'b.locked': ['A clinic without its records cannot treat anybody. The attackers know that, and they want to be paid.', 'العيادة لا تعالج أحدًا بدون سجلاتها. المهاجمون يعرفون ذلك ويريدون فدية.'],
  'x.reused': ['One password for everything', 'كلمة مرور لكل شيء'], 'b.reused': ['A list of stolen passwords from another website is going around. Somebody here used the same one at work.', 'قائمة كلمات مرور مسروقة من موقع آخر تنتشر، وأحد الموظفين استخدم الكلمة نفسها في العمل.'],
  'x.colleague': ['The colleague', 'الزميل'], 'b.colleague': ['No break-in, no malware. Somebody with a valid account is copying contracts, and the alerts look almost normal.', 'لا اقتحام ولا برمجيات خبيثة. شخص بحساب سليم ينسخ العقود، والتنبيهات تبدو شبه عادية.'],
  'x.smoke': ['Smoke screen', 'ستار دخان'], 'b.smoke': ['The online bank is drowning in requests and everybody looks at the website. That is the point.', 'موقع البنك يغرق بالطلبات والجميع ينظر إليه، وهذا هو المقصود.'],
  'x.line': ['The production line', 'خط الإنتاج'], 'b.line': ['An update from a supplier arrived this morning. It carries something that is not on the delivery note.', 'وصل تحديث من أحد الموردين هذا الصباح، ومعه شيء غير مذكور في بوليصة التسليم.'],

  // Tasks
  't.detect': ['Notice the attack within {n} minutes', 'اكتشف الهجوم خلال {n} دقيقة'], 't.protect': ['Keep this safe: {d}', 'احمِ هذا من الضرر: {d}'], 't.contain': ['Stop the attacker within {n} minutes', 'أوقف المهاجم خلال {n} دقيقة'], 't.clean': ['Leave no infected device behind', 'لا تترك أي جهاز مصاب'], 't.evidence': ['Save evidence from an infected device', 'احفظ أدلة من جهاز مصاب'], 't.online': ['Keep the business running, avoid needless outages', 'أبقِ العمل مستمرًا وتجنب التوقف غير الضروري'], 't.notify': ['Tell management if data or systems are hit', 'أبلغ الإدارة إذا تضررت البيانات أو الأنظمة'],

  // Attack steps, as instructions and as history
  's.phish': ['Fake mail to an employee', 'رسالة مزيفة لموظف'], 's.exploit': ['Use a gap in an outdated public service', 'استغلال ثغرة في خدمة عامة قديمة'], 's.password': ['Sign in with a reused password', 'الدخول بكلمة مرور معاد استخدامها'], 's.insider': ['An employee turns against the company', 'موظف ينقلب على الشركة'], 's.update': ['A manipulated update from a supplier', 'تحديث ملوّث من مورّد'], 's.scan': ['Look around in the network', 'استكشاف الشبكة'], 's.dump': ['Collect passwords', 'جمع كلمات المرور'], 's.persist': ['Leave a backdoor', 'ترك باب خلفي'], 's.spread': ['Move to another device', 'الانتقال إلى جهاز آخر'], 's.wipe': ['Destroy the backups', 'تدمير النسخ الاحتياطية'], 's.steal': ['Steal data', 'سرقة البيانات'], 's.encrypt': ['Lock files and demand money', 'قفل الملفات وطلب فدية'], 's.tamper': ['Take over the machines', 'السيطرة على الآلات'], 's.flood': ['Flood the website with requests', 'إغراق الموقع بالطلبات'],
  'r.phish': ['A fake mail was opened on {on}', 'فُتحت رسالة مزيفة على {on}'], 'r.exploit': ['A gap on {on} let the attacker in', 'ثغرة في {on} أدخلت المهاجم'], 'r.password': ['A reused password opened {on}', 'كلمة مرور معاد استخدامها فتحت {on}'], 'r.insider': ['An employee started looking for data from {on}', 'بدأ موظف يبحث عن بيانات من {on}'], 'r.update': ['A manipulated update was installed on {on}', 'ثُبّت تحديث ملوّث على {on}'], 'r.scan': ['The network was mapped from {on}', 'رُسمت خريطة الشبكة من {on}'], 'r.dump': ['Passwords were taken from {on}', 'سُرقت كلمات مرور من {on}'], 'r.persist': ['A backdoor was left on {on}', 'تُرك باب خلفي على {on}'], 'r.spread': ['The attacker moved from {from} to {on}', 'انتقل المهاجم من {from} إلى {on}'], 'r.wipe': ['The backups on {on} were destroyed', 'دُمّرت النسخ الاحتياطية على {on}'], 'r.steal': ['Data started leaving from {on}', 'بدأ خروج البيانات من {on}'], 'r.stolen': ['Everything on {on} was copied', 'نُسخ كل ما على {on}'], 'r.encrypt': ['The files on {on} were locked', 'قُفلت ملفات {on}'], 'r.tamper': ['The machines behind {on} were taken over', 'استولى المهاجم على آلات {on}'], 'r.flood': ['{on} was flooded with requests', 'أُغرق {on} بالطلبات'], 'r.return': ['The attacker came back to {on} through the backdoor', 'عاد المهاجم إلى {on} عبر الباب الخلفي'], 'r.address': ['The attacker switched to a new address', 'انتقل المهاجم إلى عنوان جديد'],

  // Alerts
  'a.mail': ['Unusual attachment opened', 'فُتح مرفق غير معتاد'], 'a.web': ['Strange request to a public service', 'طلب غريب على خدمة عامة'], 'a.login': ['Unusual sign-in', 'دخول غير معتاد'], 'a.task': ['New program starts by itself', 'برنامج جديد يعمل تلقائيًا'], 'a.scan': ['One device contacts many others', 'جهاز يتصل بأجهزة كثيرة'], 'a.credentials': ['Password store was read', 'قُرئ مخزن كلمات المرور'], 'a.remote': ['Remote access to a device', 'دخول عن بُعد إلى جهاز'], 'a.beacon': ['Regular contact with an unknown address', 'اتصال منتظم بعنوان مجهول'], 'a.backup': ['Backups were deleted', 'حُذفت النسخ الاحتياطية'], 'a.transfer': ['Large amount of data is moving', 'كمية بيانات كبيرة تنتقل'], 'a.locked': ['Files cannot be opened', 'ملفات لا تُفتح'], 'a.process': ['Machines act on their own', 'الآلات تعمل من تلقاء نفسها'], 'a.flood': ['Website is overloaded', 'الموقع محمّل فوق طاقته'],
  'f.mail.real': ['The attachment started a hidden program a few seconds after it was opened. {user} expected no invoice, and the sender address is one letter off. The program talks to address {address}.', 'شغّل المرفق برنامجًا مخفيًا بعد ثوانٍ من فتحه. {user} لا ينتظر فاتورة، وعنوان المرسل مختلف بحرف واحد. البرنامج يتصل بالعنوان {address}.'],
  'f.mail.false': ['{user} asked a customer for the file yesterday. It is an ordinary spreadsheet, and nothing was started.', '{user} طلب الملف من عميل أمس. جدول عادي ولم يشغّل أي شيء.'],
  'f.web.real': ['The request made the service run a command it should never run. It came from address {address}, and the missing update closes exactly this gap.', 'جعل الطلب الخدمة تنفذ أمرًا لا يجب أن تنفذه أبدًا. جاء من العنوان {address}، والتحديث الناقص يغلق هذه الثغرة تحديدًا.'],
  'f.login.real': ['{user} signed in from another country two hours after leaving the office. {user} is at home and did not do this. It came from address {address}.', 'دخل حساب {user} من دولة أخرى بعد ساعتين من مغادرة المكتب. {user} في البيت ولم يفعل ذلك. جاء الدخول من العنوان {address}.'],
  'f.login.insider': ['It really is {user}, on the usual computer. But it is late, nobody assigned this work, and {user} opens folders of other departments one after another.', 'هذا {user} فعلًا ومن الجهاز المعتاد. لكن الوقت متأخر ولم يكلفه أحد بهذا العمل، ويفتح مجلدات أقسام أخرى واحدًا تلو الآخر.'],
  'f.login.false': ['{user} got a new phone this morning and mistyped the password twice. A call confirms it.', '{user} استلم جوالًا جديدًا هذا الصباح وأخطأ في كلمة المرور مرتين. أكدت ذلك مكالمة.'],
  'f.task.real': ['The program was added a few minutes ago and has no publisher. Nobody in IT knows it, and it survives a restart.', 'أُضيف البرنامج قبل دقائق وبلا ناشر معروف. لا أحد في التقنية يعرفه، ويبقى بعد إعادة التشغيل.'],
  'f.task.update': ['It came with the update this morning. The checksum does not match the one the supplier publishes, and it talks to address {address}.', 'جاء مع تحديث هذا الصباح. البصمة الرقمية لا تطابق ما ينشره المورد، ويتصل بالعنوان {address}.'],
  'f.task.false': ['It belongs to the printer software that IT rolled out last night. The signature is valid.', 'يتبع برنامج الطابعة الذي وزعه قسم التقنية البارحة، وتوقيعه صحيح.'],
  'f.scan.real': ['The device tried every address in the network within minutes. It never did that before, and nobody planned it.', 'جرّب الجهاز كل عناوين الشبكة خلال دقائق. لم يفعل ذلك من قبل ولم يخطط له أحد.'],
  'f.scan.false': ['This is the monthly inventory. It is on the IT calendar and was started by the usual account.', 'هذا الجرد الشهري. مسجل في تقويم قسم التقنية وبدأه الحساب المعتاد.'],
  'f.credentials.real': ['A program without a name read the stored passwords. Every account that signed in on this device has to count as stolen.', 'برنامج بلا اسم قرأ كلمات المرور المخزنة. كل حساب دخل من هذا الجهاز يجب اعتباره مسروقًا.'],
  'f.remote.real': ['The account of {user} was used to come here from {from}. {user} knows nothing about it.', 'استُخدم حساب {user} للدخول إلى هنا من {from}. و{user} لا يعلم بذلك.'],
  'f.remote.weakness': ['{from} got in through the missing update, without any password.', 'دخل {from} عبر التحديث الناقص وبدون أي كلمة مرور.'],
  'f.remote.false': ['The service company is repairing something. There is a ticket for it, and the times match.', 'شركة الصيانة تصلح عطلًا. توجد تذكرة لذلك والأوقات متطابقة.'],
  'f.beacon.real': ['The device reports to address {address} every 60 seconds, day and night. No program you use does that.', 'يتصل الجهاز بالعنوان {address} كل 60 ثانية ليلًا ونهارًا. لا يوجد برنامج لديكم يفعل ذلك.'],
  'f.backup.real': ['All backup copies were deleted within one minute. This usually happens shortly before files are locked.', 'حُذفت كل النسخ الاحتياطية خلال دقيقة. يحدث هذا عادة قبيل قفل الملفات.'],
  'f.transfer.real': ['The data leaves the company, file by file in alphabetical order. This is not how people work.', 'البيانات تخرج من الشركة ملفًا بعد ملف بترتيب أبجدي. البشر لا يعملون هكذا.'],
  'f.transfer.false': ['It is the nightly backup, a bit earlier than usual. The target is your own backup.', 'إنه النسخ الاحتياطي الليلي، أبكر قليلًا من المعتاد. الوجهة نظامكم أنتم.'],
  'f.locked.real': ['Every file has a new ending, and there is a note that demands money. The program is still running.', 'كل ملف صار له امتداد جديد، وتوجد رسالة تطلب فدية. البرنامج ما زال يعمل.'],
  'f.process.real': ['The controller got new limits that nobody in production entered. The machines are running too fast.', 'تلقى المتحكم حدودًا جديدة لم يدخلها أحد في الإنتاج. الآلات تعمل أسرع من اللازم.'],
  'f.flood.real': ['Thousands of devices around the world ask for the same page. It can be filtered. Watch what else happens at the same time.', 'آلاف الأجهزة حول العالم تطلب الصفحة نفسها. يمكن تصفيتها. راقب ما يحدث في الوقت نفسه.'],

  // Orders
  'o.investigate': ['Investigate alert', 'التحقيق في تنبيه'], 'o.real': ['Judged as attack', 'الحكم بأنه هجوم'], 'o.false': ['Judged as harmless', 'الحكم بأنه سليم'], 'o.inspect': ['Examine device', 'افحص الجهاز'], 'o.isolate': ['Isolate from network', 'اعزله عن الشبكة'], 'o.release': ['Reconnect', 'أعد توصيله'], 'o.disable': ['Disable account', 'عطّل الحساب'], 'o.enable': ['Enable account', 'فعّل الحساب'], 'o.reset': ['Change password', 'غيّر كلمة المرور'], 'o.mfa': ['Require second step', 'فعّل خطوة ثانية'], 'o.block': ['Block address', 'احظر العنوان'], 'o.patch': ['Install updates', 'ثبّت التحديثات'], 'o.remove': ['Quick cleanup', 'تنظيف سريع'], 'o.rebuild': ['Rebuild from scratch', 'أعد بناءه من الصفر'], 'o.evidence': ['Save evidence', 'احفظ الأدلة'], 'o.restore': ['Restore from backup', 'استرجع من النسخة الاحتياطية'], 'o.protect': ['Take backups offline', 'افصل النسخ الاحتياطية'], 'o.close': ['Block traffic', 'اقطع المرور'], 'o.open': ['Allow traffic', 'اسمح بالمرور'], 'o.filter': ['Filter the flood', 'صفِّ الطلبات'], 'o.notify': ['Inform management', 'أبلغ الإدارة'],
  'h.inspect': ['Shows whether an attacker is on it', 'يكشف إن كان عليه مهاجم'], 'h.isolate': ['Cuts the attacker off. The work on it stops too', 'يقطع المهاجم، ويتوقف العمل عليه أيضًا'], 'h.release': ['Work goes on. Only when it is clean', 'يعود العمل عليه. فقط بعد تنظيفه'], 'h.evidence': ['Do this before you rebuild', 'قبل إعادة البناء'], 'h.remove': ['Fast, but overlooks backdoors', 'سريع لكنه لا يكشف الأبواب الخلفية'], 'h.rebuild': ['Removes everything, evidence too', 'يزيل كل شيء حتى الأدلة'], 'h.patch': ['Closes the gap. Does not remove anybody', 'يغلق الثغرة لكنه لا يطرد أحدًا'], 'h.restore': ['Clean the device first', 'نظّف الجهاز أولًا'], 'h.disable': ['Nobody can use it, not even its owner', 'لا أحد يستخدمه حتى صاحبه'], 'h.enable': ['Its owner can work again', 'يعود صاحبه للعمل'], 'h.reset': ['Useless while the computer is infected', 'بلا فائدة ما دام الجهاز مصابًا'], 'h.mfa': ['A stolen password is no longer enough', 'كلمة المرور المسروقة لا تكفي وحدها'], 'h.protect': ['The attacker can no longer delete them', 'لن يستطيع المهاجم حذفها'], 'h.notify': ['They have to decide and tell those affected', 'عليهم أن يقرروا ويبلغوا المتضررين'], 'h.filter': ['Visitors get through again', 'يعود الزوار للدخول'],

  // Why a decision was good or bad
  'w.right-real': ['A real attack, recognised.', 'هجوم حقيقي واكتشفته.'], 'w.right-false': ['Harmless, and rightly closed.', 'نشاط سليم وأغلقته بحق.'], 'w.missed': ['This was part of the attack.', 'كان هذا جزءًا من الهجوم.'], 'w.scared': ['This was everyday activity.', 'كان هذا نشاطًا يوميًا عاديًا.'],
  'w.found': ['You found the attacker there.', 'وجدت المهاجم هناك.'], 'w.nothing': ['There was nothing to find.', 'لم يكن هناك شيء.'], 'w.cut': ['The attacker lost this device.', 'خسر المهاجم هذا الجهاز.'], 'w.healthy': ['It was healthy. The outage was needless.', 'كان سليمًا، والتوقف لم يكن له داعٍ.'], 'w.released-sick': ['It was still infected when you reconnected it.', 'أعدت توصيله وهو ما زال مصابًا.'], 'w.back': ['Back at work, and clean.', 'عاد للعمل وهو سليم.'],
  'w.gap-closed': ['Closed a gap within the attacker’s reach.', 'أغلقت ثغرة في متناول المهاجم.'], 'w.gap-far': ['Good care, but the attacker could not reach it.', 'عناية جيدة، لكن المهاجم لم يكن يصل إليه.'], 'w.kept': ['The evidence survives the cleanup.', 'بقيت الأدلة بعد التنظيف.'], 'w.backdoor-left': ['A backdoor stayed behind.', 'بقي باب خلفي.'], 'w.removed': ['There was no backdoor, so this was enough.', 'لم يكن هناك باب خلفي، فكان هذا كافيًا.'], 'w.rebuilt': ['Clean for good, with the evidence saved.', 'نظيف تمامًا والأدلة محفوظة.'], 'w.evidence-lost': ['Clean, but the evidence is gone.', 'نظيف، لكن الأدلة ضاعت.'], 'w.no-backup': ['The backups were already gone.', 'كانت النسخ الاحتياطية قد حُذفت.'], 'w.restored': ['The files are back.', 'عادت الملفات.'], 'w.restored-sick': ['The attacker was still there and could lock it again.', 'المهاجم كان ما زال هناك ويستطيع قفله مرة أخرى.'],
  'w.account-cut': ['The stolen account became useless.', 'أصبح الحساب المسروق بلا فائدة.'], 'w.account-fine': ['This account was not stolen.', 'لم يكن هذا الحساب مسروقًا.'], 'w.enabled-stolen': ['The password was still stolen.', 'كانت كلمة المرور ما زالت مسروقة.'], 'w.account-back': ['The owner can work again.', 'عاد صاحبه للعمل.'], 'w.mfa-stops': ['The stolen password was no longer enough.', 'لم تعد كلمة المرور المسروقة تكفي.'], 'w.mfa': ['A sensible precaution.', 'احتياط معقول.'], 'w.insider-reset': ['The person behind it simply got the new password.', 'صاحب الهجوم نفسه حصل على الكلمة الجديدة.'], 'w.stolen-again': ['Too early. The infected computer gave the new one away.', 'مبكر جدًا. الجهاز المصاب سرّب الكلمة الجديدة.'], 'w.key-changed': ['The stolen password stopped working.', 'توقفت كلمة المرور المسروقة عن العمل.'], 'w.not-stolen': ['It had not been stolen.', 'لم تكن مسروقة.'],
  'w.line-cut': ['The attacker lost contact and needed a new address.', 'فقد المهاجم الاتصال واحتاج عنوانًا جديدًا.'], 'w.old-address': ['The attacker had already moved on.', 'كان المهاجم قد غيّر العنوان.'], 'w.way-closed': ['The attacker was behind this connection.', 'كان المهاجم خلف هذا الاتصال.'], 'w.way-unused': ['The attacker was not using it.', 'لم يكن المهاجم يستخدمه.'], 'w.way-open': ['The connection works again.', 'عاد الاتصال.'], 'w.filtered': ['The website was reachable again.', 'عاد الموقع متاحًا.'], 'w.backup-safe': ['The backups were out of reach.', 'صارت النسخ الاحتياطية بعيدة عن المهاجم.'], 'w.backup-late': ['They had already been deleted.', 'كانت قد حُذفت بالفعل.'], 'w.told': ['Management could act in time.', 'استطاعت الإدارة أن تتصرف في الوقت المناسب.'], 'w.told-early': ['There was no damage to report yet.', 'لم يكن هناك ضرر للإبلاغ عنه بعد.'],

  // Hints
  'i.investigate': ['Investigate the alert on {on}.', 'حقّق في التنبيه على {on}.'], 'i.judge': ['Read what the investigation of {on} found and decide.', 'اقرأ نتيجة التحقيق في {on} واحكم عليها.'], 'i.block': ['You know an address of the attacker. Block it under Whole network.', 'أنت تعرف أحد عناوين المهاجم. احظره من الشبكة كاملة.'], 'i.filter': ['Filter the flood under Whole network, then look for what it hides.', 'صفِّ الطلبات من الشبكة كاملة، ثم ابحث عما تخفيه.'], 'i.isolate': ['{on} is compromised and still connected.', '{on} مخترق وما زال متصلًا.'], 'i.evidence': ['{on} is isolated. Save the evidence before you clean it.', '{on} معزول. احفظ الأدلة قبل تنظيفه.'], 'i.rebuild': ['The evidence from {on} is safe. Now rebuild it.', 'أدلة {on} محفوظة. أعد بناءه الآن.'], 'i.patch': ['{on} is clean but still has its gap. Update it before you reconnect it.', '{on} نظيف لكن ثغرته باقية. حدّثه قبل إعادة توصيله.'], 'i.release': ['{on} is clean. Reconnect it.', '{on} نظيف. أعد توصيله.'], 'i.disable': ['The account of {on} is being misused. Disable it.', 'حساب {on} يُساء استخدامه. عطّله.'], 'i.reset': ['The password of {on} is stolen, and the computer is dealt with. Change it now.', 'كلمة مرور {on} مسروقة وقد عولج الجهاز. غيّرها الآن.'], 'i.protect': ['The attack is confirmed. Take the backups offline under Whole network.', 'الهجوم مؤكد. افصل النسخ الاحتياطية من الشبكة كاملة.'], 'i.restore': ['{on} is clean. Restore its files.', '{on} نظيف. استرجع ملفاته.'], 'i.notify': ['Systems are hit. Management has to know.', 'الأنظمة تضررت. يجب أن تعرف الإدارة.'],
} satisfies Record<string, [string, string]>;
export type Key = keyof typeof T;

export function t(key: Key, values: Record<string, string | number> = {}): string {
  const text: string = T[key][lang === 'ar' ? 1 : 0];
  return text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? '…'));
}
export const has = (key: string): key is Key => key in T;
/** For keys that are put together from data. Falls back to the data itself, such as a name somebody typed. */
export const say = (key: string, fallback = key): string => (has(key) ? t(key) : fallback);

const NAMES: Record<string, string> = { Sara: 'سارة', Omar: 'عمر', Lina: 'لينا', Khalid: 'خالد', Noura: 'نورة', Yousef: 'يوسف', Huda: 'هدى', Faisal: 'فيصل', Maha: 'مها', Tariq: 'طارق', Reem: 'ريم', Sami: 'سامي', Dana: 'دانة', Nasser: 'ناصر', Amal: 'أمل', Ziad: 'زياد', Hind: 'هند', Majed: 'ماجد', 'Public services': 'الخدمات العامة', Office: 'المكتب', 'Server room': 'غرفة السيرفرات', Production: 'خط الإنتاج', Guests: 'الضيوف' };
export const nameOf = (x: string): string => (lang === 'ar' ? NAMES[x] ?? x : x);

export function money(k: number): string {
  const n = Math.abs(k);
  const [value, unit] = n >= 1000 ? [String(+(n / 1000).toFixed(n >= 9950 ? 0 : 2)), lang === 'ar' ? ' مليون $' : 'M'] : [String(Math.round(n)), lang === 'ar' ? ' ألف $' : 'k'];
  if (n === 0) return lang === 'ar' ? '0 $' : '$0';
  if (n < 1) return lang === 'ar' ? 'أقل من ألف $' : 'under $1k';
  return lang === 'ar' ? value + unit : `$${value}${unit}`;
}
/** The exercise starts at nine in the morning. */
export const clock = (minutes: number): string => `${String(9 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
export const orderText = (what: ActionKind): string => t(`o.${what}` as Key);
