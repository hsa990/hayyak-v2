// Copy for the visitor website, in the four languages the site offers.
// TODO: Yasser to review these strings in 06-Demo/LANGUAGE_QA.md before the pitch.
// Rules kept here: no prices, no offers, no partnership claims, no identity documents asked for.

export type SiteLang = 'ar' | 'en' | 'ur' | 'id'

export const SITE_LANGS: { id: SiteLang; label: string }[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
  { id: 'ur', label: 'اردو' },
  { id: 'id', label: 'Bahasa Indonesia' },
]

export const isRtl = (l: SiteLang) => l === 'ar' || l === 'ur'

export type Situation = 'noData' | 'noService' | 'notActive' | 'noBalance'
export type Channel = 'sms' | 'voice' | 'wifi' | 'host' | 'guardian' | 'device' | 'desk'

type Chapter = { title: string; body: string; cta?: string }

export type SiteText = {
  langName: string
  skip: string
  nav: { home: string; prepare: string; here: string; help: string; circle: string }
  footer: string
  home: {
    kicker: string
    title: string
    sub: string
    paths: { prepare: [string, string]; here: [string, string]; help: [string, string] }
    noSignIn: string
    storyKicker: string
    storyTitle: string
    chapters: [Chapter, Chapter, Chapter, Chapter, Chapter, Chapter, Chapter]
    promiseTitle: string
    promises: [string, string][]
  }
  help: {
    kicker: string
    title: string
    sub: string
    question: string
    situations: Record<Situation, [string, string]>
    tryFirst: string
    alsoWorks: string
    channels: Record<Channel, [string, string]>
    demoNumber: string
    offlineNote: string
  }
  prepare: {
    kicker: string
    title: string
    sub: string
    steps: [string, string, string, string, string, string]
    trip: string
    trips: { umrah: string; hajj: string; visit: string }
    arrive: string
    cities: { JED: string; MED: string; RUH: string }
    stay: string
    days: string
    phone: string
    phones: { iphone: string; a12: string; unsure: string }
    phoneOk: string
    phoneNo: string
    phoneUnsure: string
    simKind: string
    esim: string
    physical: string
    needs: string
    needList: { video: string; maps: string; chat: string }
    provider: string
    providerNote: string
    noPreference: string
    plan: string
    planNote: string
    recommended: string
    planDays: string
    planData: string
    req: string
    reqList: string[]
    circle: string
    circleGroup: string
    circleGroupSub: string
    circleFamily: string
    circleFamilySub: string
    offline: string
    offlineList: string[]
    back: string
    next: string
    finish: string
    summary: string
    sumTrip: string
    sumPhone: string
    sumSim: string
    sumProvider: string
    sumPlan: string
    sumCircle: string
    notYet: string
    ready: string
    readySub: string
    goPass: string
    simulated: string
  }
  pass: {
    kicker: string
    title: string
    demoVisitor: string
    simulated: string
    provider: string
    plan: string
    dataLeft: string
    of: string
    balance: string
    valid: string
    validDays: string
    activation: string
    activated: string
    notActivated: string
    next: string
    status: Record<'active' | 'low_balance' | 'no_balance' | 'not_activated' | 'suspended', [string, string]>
    topup: string
    confirmTitle: string
    confirmBody: string
    yes: string
    no: string
    working: string
    failed: string
    restored: string
    activate: string
    getHelp: string
    recoverTitle: string
    recoverSub: string
    track: [string, string, string]
    circleLine: string
    circleOff: string
    manage: string
    loading: string
    offlineErr: string
  }
  circle: {
    kicker: string
    title: string
    sub: string
    notLegal: string
    personal: [string, string]
    org: [string, string]
    canSee: string
    canSeeList: string[]
    never: string
    neverList: string[]
    members: string
    memberGroup: string
    memberGroupSub: string
    pending: string
    active: string
    paused: string
    expires: string
    invite: string
    inviteName: string
    inviteNamePh: string
    perms: string
    permStatus: string
    permBalance: string
    permTopup: string
    always: string
    send: string
    code: string
    codeSub: string
    history: string
    noHistory: string
    toppedUp: string
    stop: string
    stopBody: string
    stopYes: string
    resume: string
    stopped: string
    serviceSame: string
    notAvailable: string
    cancel: string
  }
}

export const SITE_TEXT: Record<SiteLang, SiteText> = {
  en: {
    langName: 'English',
    skip: 'Skip to content',
    nav: { home: 'Home', prepare: 'Plan My Journey', here: 'During My Stay', help: 'Support', circle: 'Trusted Circle' },
    footer: 'Telethon 2026 prototype. Operator data on this site is simulated. HAYYAK is not affiliated with any mobile operator.',
    home: {
      kicker: 'For pilgrims, visitors and their hosts',
      title: 'Every journey deserves a connection.',
      sub: 'From the day you plan your trip to the day you fly home, HAYYAK helps you get a Saudi line, keep it working, and get help in your own language.',
      paths: {
        prepare: ['Prepare for my trip', 'Check your phone and choose a SIM or eSIM before you fly.'],
        here: ["I'm already in Saudi Arabia", 'Activate, check and top up the line you have.'],
        help: ['I need help connecting', 'No internet, no signal, or a SIM that will not start.'],
      },
      noSignIn: 'No account. No sign-in. Pick your language and start.',
      storyKicker: 'Your journey, in seven chapters',
      storyTitle: 'Connected from the first step to the last.',
      chapters: [
        { title: 'Welcome', body: 'Choose your language once. Every screen, message and call follows it.' },
        { title: 'Before you arrive', body: 'Check whether your phone takes an eSIM, compare plans from home, and know what to bring.', cta: 'Prepare' },
        { title: 'Arrival', body: 'An eSIM starts when you land. A SIM card is collected at the operator counter or your group desk.', cta: 'Activate' },
        { title: 'During your visit', body: 'Your connectivity pass shows data left, days left and the one thing to do next.', cta: 'Open my pass' },
        { title: 'Trusted Circle', body: 'Let your group or family help keep you connected. You choose what they see, and you can stop at any time.', cta: 'Set up' },
        { title: 'When something breaks', body: "We're here. Even with no data, a text message or a call reaches HAYYAK in your language.", cta: 'Get help' },
        { title: 'Going home', body: 'A reminder before your plan ends. When your trip ends, sharing stops and shared data is deleted.' },
      ],
      promiseTitle: 'What HAYYAK promises',
      promises: [
        ['Your language', 'Arabic, English, Urdu and Bahasa Indonesia, written and spoken.'],
        ['Your yes first', 'Nothing is bought or changed on your line until you say yes.'],
        ['Your privacy', 'No location, no messages, no identity documents. Ever.'],
        ['Help without data', 'SMS and voice work when the internet does not.'],
      ],
    },
    help: {
      kicker: "We're here.",
      title: "Let's get you connected again.",
      sub: 'Tell us what you see. We will show the fastest way back, starting with what still works on your phone.',
      question: 'What is happening?',
      situations: {
        noData: ['Signal, but no internet', 'Bars show, but apps and pages will not load.'],
        noService: ['No signal at all', 'The phone says "No service" or "SOS only".'],
        notActive: ['My new SIM will not start', 'The SIM or eSIM is in, but nothing works yet.'],
        noBalance: ['My balance ran out', 'Calls or data stopped after a message about balance.'],
      },
      tryFirst: 'Try this first',
      alsoWorks: 'Also works',
      channels: {
        sms: ['Text 900', 'Works without a data plan. Write your problem in any language.'],
        voice: ['Call 900', 'Speak in your language. HAYYAK answers by voice.'],
        wifi: ['Use Wi‑Fi', 'Hotel, airport or mosque Wi‑Fi is enough to open this site or chat.'],
        host: ['Ask your group leader', 'If you agreed, your group can see your line status and top up for you.'],
        guardian: ['Ask your Trusted Circle', 'Someone you chose can top up your line from their own phone.'],
        device: ['Use another phone', "Open this site on a companion's phone and enter your number."],
        desk: ['Visit an operator counter', 'Arrival halls and operator shops can register, replace or fix a SIM.'],
      },
      demoNumber: '900 is the short number used in this demo.',
      offlineNote: 'No internet means this page cannot open unless your phone saved it before. That is why SMS and calls come first.',
    },
    prepare: {
      kicker: 'Before you arrive',
      title: 'Arrive connected.',
      sub: 'A few questions. Your journey summary builds as you answer.',
      steps: ['Your trip', 'Your phone', 'Your needs', 'Provider and plan', 'Trusted Circle', 'Offline help'],
      trip: 'Type of trip',
      trips: { umrah: 'Umrah', hajj: 'Hajj', visit: 'Visit' },
      arrive: 'Arriving at',
      cities: { JED: 'Jeddah', MED: 'Madinah', RUH: 'Riyadh' },
      stay: 'Length of stay',
      days: '{n} days',
      phone: 'Your phone',
      phones: { iphone: 'iPhone XS or newer', a12: 'Samsung Galaxy A12', unsure: 'Other / not sure' },
      phoneOk: 'This phone takes an eSIM. You can install it at home and land connected.',
      phoneNo: 'This phone does not take an eSIM. Collect a SIM card on arrival.',
      phoneUnsure: 'Dial *#06#. If an EID number appears, your phone usually takes an eSIM.',
      simKind: 'SIM type',
      esim: 'eSIM',
      physical: 'SIM card',
      needs: 'What will you use most?',
      needList: { video: 'Video calls home', maps: 'Maps and transport', chat: 'Messages only' },
      provider: 'Mobile provider',
      providerNote: 'stc, Mobily and Zain all sell visitor lines. Compare current offers on their own sites. HAYYAK is not affiliated with any of them.',
      noPreference: 'No preference',
      plan: 'Plan',
      planNote: 'Simulated catalogue for this demo. Not a real offer. Nothing is paid here.',
      recommended: 'Fits your {n} days',
      planDays: '{n} days',
      planData: '{n} GB',
      req: 'What to know',
      reqList: [
        'Registration is completed with the operator, at the counter or in its own app.',
        'HAYYAK never asks for your passport, visa or fingerprints.',
        'Keep your home number for banking codes; your Saudi line is for local use.',
      ],
      circle: 'Who can help you?',
      circleGroup: 'My Umrah group',
      circleGroupSub: 'Sees whether your line works. Balance only if you agree.',
      circleFamily: 'Someone at home',
      circleFamilySub: 'Can top up your line from abroad. You get a notice each time.',
      offline: 'Save this before you fly',
      offlineList: [
        'With no internet, text 900. It works without data.',
        'Or call 900 and speak your language.',
        'Your group leader can see your line status and help.',
      ],
      back: 'Back',
      next: 'Continue',
      finish: 'Finish',
      summary: 'Your journey',
      sumTrip: 'Trip',
      sumPhone: 'Phone',
      sumSim: 'SIM',
      sumProvider: 'Provider',
      sumPlan: 'Plan',
      sumCircle: 'Trusted Circle',
      notYet: 'Not chosen yet',
      ready: 'You are ready to travel.',
      readySub: 'When you land, open your connectivity pass.',
      goPass: 'Open my pass',
      simulated: 'Simulated',
    },
    pass: {
      kicker: 'During your visit',
      title: 'Your connectivity pass',
      demoVisitor: 'Demo visitor',
      simulated: 'Simulated operator data · refreshes every 2 seconds',
      provider: 'Provider',
      plan: 'Plan',
      dataLeft: 'Data left',
      of: 'of {n} GB',
      balance: 'Balance',
      valid: 'Valid',
      validDays: '{n} more days',
      activation: 'Activation',
      activated: 'Active',
      notActivated: 'Waiting',
      next: 'Next step',
      status: {
        active: ['Connected', 'Calls and internet are working. Nothing to do.'],
        low_balance: ['Balance running low', 'Top up before it runs out to stay connected.'],
        no_balance: ['Balance ran out', 'Calls and data have stopped. A top-up brings them back.'],
        not_activated: ['Not activated yet', 'Your line is ready. Finish activation to start using it.'],
        suspended: ['Line paused', 'The operator paused this line. HAYYAK can explain why and what to do.'],
      },
      topup: 'Top up 30 SAR',
      confirmTitle: 'Top up 30 SAR?',
      confirmBody: 'The operator adds 30 SAR to this line. Nothing happens until you confirm.',
      yes: 'Yes, top up',
      no: 'Not now',
      working: 'Working…',
      failed: 'That did not go through. Your line was not changed. Try again.',
      restored: 'Done. You are connected again.',
      activate: 'Activate my line',
      getHelp: 'Get help',
      recoverTitle: "We're here. Let's get you connected again.",
      recoverSub: 'Three steps. You approve every change.',
      track: ['Problem found', 'Your approval', 'Connected again'],
      circleLine: '{g} can see your line status',
      circleOff: 'Not shared with anyone',
      manage: 'Manage',
      loading: 'Loading your line…',
      offlineErr: 'Cannot reach the service. Showing the last known state.',
    },
    circle: {
      kicker: 'Trusted Circle',
      title: 'People you choose, helping you stay connected.',
      sub: 'Invite your group or a family member. They see only what you allow, and you can stop sharing at any moment.',
      notLegal: 'This is help with your phone line only. It is not legal guardianship, and nobody gets control of your account.',
      personal: ['Family and friends', 'A son, daughter or friend at home can see whether your line works and top it up.'],
      org: ['Your group or host', 'Your Umrah group or host company sees line status for everyone who agreed, and helps fast.'],
      canSee: 'They can',
      canSeeList: ['See whether your line works', 'See balance and data, only if you allow it', 'Get an alert when you need help', 'Top up your line, and you get a notice'],
      never: 'They never see',
      neverList: ['Where you are', 'Your messages or calls', 'Your passport or personal details'],
      members: 'Your circle',
      memberGroup: 'Al-Noor Umrah Group',
      memberGroupSub: 'Organisation · added at registration',
      pending: 'Invitation sent',
      active: 'Sharing',
      paused: 'Stopped',
      expires: 'Ends with your trip',
      invite: 'Invite someone',
      inviteName: 'Name',
      inviteNamePh: 'e.g. Ahmad (son)',
      perms: 'What can they do?',
      permStatus: 'See whether my line works',
      permBalance: 'See balance and data',
      permTopup: 'Top up my line',
      always: 'Always on',
      send: 'Create invitation',
      code: 'Invitation code',
      codeSub: 'They enter this code on their phone to join. Demo only: no message is sent.',
      history: 'Activity',
      noHistory: 'No help needed yet.',
      toppedUp: '{g} topped up {n} SAR',
      stop: 'Stop sharing',
      stopBody: 'Your group will stop seeing your line. Your calls and internet do not change.',
      stopYes: 'Stop sharing',
      resume: 'Share again',
      stopped: 'Sharing stopped.',
      serviceSame: 'Your service never changes when you stop sharing.',
      notAvailable: 'Not available right now. Nothing was changed.',
      cancel: 'Cancel',
    },
  },

  ar: {
    langName: 'العربية',
    skip: 'تخطَّ إلى المحتوى',
    nav: { home: 'الرئيسية', prepare: 'خطّط لرحلتي', here: 'أثناء إقامتي', help: 'الدعم', circle: 'الدائرة الموثوقة' },
    footer: 'نموذج أولي لهاكاثون تيليثون 2026. بيانات المشغّل في هذا الموقع محاكاة. حيّاك غير تابع لأي مشغّل اتصالات.',
    home: {
      kicker: 'للحجاج والمعتمرين والزوار ومستضيفيهم',
      title: 'كل رحلة تستحق اتصالاً.',
      sub: 'من يوم التخطيط لرحلتك حتى يوم عودتك، يساعدك حيّاك على الحصول على خط سعودي، وإبقائه يعمل، وطلب المساعدة بلغتك.',
      paths: {
        prepare: ['أستعد لرحلتي', 'تحقّق من جوالك واختر شريحة أو شريحة إلكترونية قبل السفر.'],
        here: ['أنا في السعودية الآن', 'فعّل خطك وتابعه واشحنه.'],
        help: ['أحتاج مساعدة في الاتصال', 'لا إنترنت، أو لا تغطية، أو شريحة لا تعمل.'],
      },
      noSignIn: 'بلا حساب وبلا تسجيل دخول. اختر لغتك وابدأ.',
      storyKicker: 'رحلتك في سبعة فصول',
      storyTitle: 'متصل من الخطوة الأولى حتى الأخيرة.',
      chapters: [
        { title: 'أهلاً بك', body: 'اختر لغتك مرة واحدة، وتتبعها كل شاشة ورسالة ومكالمة.' },
        { title: 'قبل الوصول', body: 'تحقّق هل يدعم جوالك الشريحة الإلكترونية، وقارن الباقات من بيتك، واعرف ما تحتاجه.', cta: 'استعد' },
        { title: 'الوصول', body: 'تبدأ الشريحة الإلكترونية عند الهبوط، وتُستلم الشريحة العادية من كاونتر المشغّل أو مكتب مجموعتك.', cta: 'فعّل' },
        { title: 'أثناء الزيارة', body: 'بطاقة اتصالك تعرض البيانات المتبقية والأيام المتبقية والخطوة التالية.', cta: 'افتح بطاقتي' },
        { title: 'الدائرة الموثوقة', body: 'دع مجموعتك أو عائلتك تساعدك على البقاء متصلاً. أنت تختار ما يرونه، وتستطيع الإيقاف متى شئت.', cta: 'أعدّها' },
        { title: 'عند حدوث مشكلة', body: 'نحن هنا. حتى دون بيانات، تصل رسالة نصية أو مكالمة إلى حيّاك بلغتك.', cta: 'اطلب المساعدة' },
        { title: 'العودة', body: 'تذكير قبل انتهاء باقتك. وعند انتهاء رحلتك تتوقف المشاركة وتُحذف البيانات المشتركة.' },
      ],
      promiseTitle: 'ما يعدك به حيّاك',
      promises: [
        ['لغتك', 'العربية والإنجليزية والأردية والإندونيسية، كتابةً وصوتاً.'],
        ['موافقتك أولاً', 'لا يُشترى شيء ولا يتغيّر خطك قبل أن تقول نعم.'],
        ['خصوصيتك', 'لا موقع، ولا رسائل، ولا وثائق هوية. أبداً.'],
        ['مساعدة دون بيانات', 'الرسائل النصية والمكالمات تعمل حين لا يعمل الإنترنت.'],
      ],
    },
    help: {
      kicker: 'نحن هنا.',
      title: 'لنُعِدك متصلاً من جديد.',
      sub: 'أخبرنا بما تراه، ونريك أسرع طريق للعودة، بدءاً بما ما زال يعمل في جوالك.',
      question: 'ماذا يحدث؟',
      situations: {
        noData: ['تغطية بلا إنترنت', 'تظهر الإشارة، لكن التطبيقات والصفحات لا تفتح.'],
        noService: ['لا تغطية إطلاقاً', 'يظهر في الجوال «لا توجد خدمة» أو «طوارئ فقط».'],
        notActive: ['شريحتي الجديدة لا تعمل', 'الشريحة مركّبة لكن لا شيء يعمل بعد.'],
        noBalance: ['نفد رصيدي', 'توقفت المكالمات أو البيانات بعد رسالة عن الرصيد.'],
      },
      tryFirst: 'جرّب هذا أولاً',
      alsoWorks: 'يعمل أيضاً',
      channels: {
        sms: ['أرسل رسالة إلى 900', 'تعمل دون باقة بيانات. اكتب مشكلتك بأي لغة.'],
        voice: ['اتصل بـ 900', 'تحدّث بلغتك، ويرد حيّاك صوتياً.'],
        wifi: ['استخدم الواي فاي', 'واي فاي الفندق أو المطار أو المسجد يكفي لفتح هذا الموقع أو المحادثة.'],
        host: ['اسأل قائد مجموعتك', 'إن وافقت، ترى مجموعتك حالة خطك وتستطيع شحنه لك.'],
        guardian: ['اسأل دائرتك الموثوقة', 'شخص اخترته يستطيع شحن خطك من جواله.'],
        device: ['استخدم جوالاً آخر', 'افتح هذا الموقع على جوال مرافقك وأدخل رقمك.'],
        desk: ['زر كاونتر المشغّل', 'صالات الوصول ومتاجر المشغّلين تسجّل الشريحة أو تستبدلها أو تصلحها.'],
      },
      demoNumber: 'الرقم 900 رقم قصير مستخدم في هذا العرض.',
      offlineNote: 'دون إنترنت لا تفتح هذه الصفحة إلا إن حفظها جوالك من قبل. لذلك تأتي الرسائل والمكالمات أولاً.',
    },
    prepare: {
      kicker: 'قبل الوصول',
      title: 'اهبط متصلاً.',
      sub: 'أسئلة قليلة، ويُبنى ملخص رحلتك مع كل إجابة.',
      steps: ['رحلتك', 'جوالك', 'احتياجك', 'المشغّل والباقة', 'الدائرة الموثوقة', 'مساعدة دون إنترنت'],
      trip: 'نوع الرحلة',
      trips: { umrah: 'عمرة', hajj: 'حج', visit: 'زيارة' },
      arrive: 'مطار الوصول',
      cities: { JED: 'جدة', MED: 'المدينة المنورة', RUH: 'الرياض' },
      stay: 'مدة الإقامة',
      days: '{n} يوماً',
      phone: 'جوالك',
      phones: { iphone: 'آيفون XS أو أحدث', a12: 'سامسونج جالاكسي A12', unsure: 'غير ذلك / لا أعرف' },
      phoneOk: 'هذا الجوال يدعم الشريحة الإلكترونية. ثبّتها في بيتك واهبط متصلاً.',
      phoneNo: 'هذا الجوال لا يدعم الشريحة الإلكترونية. استلم شريحة عادية عند الوصول.',
      phoneUnsure: 'اطلب ‎*#06#‎. إن ظهر رقم EID فجوالك غالباً يدعم الشريحة الإلكترونية.',
      simKind: 'نوع الشريحة',
      esim: 'شريحة إلكترونية',
      physical: 'شريحة عادية',
      needs: 'ماذا ستستخدم أكثر؟',
      needList: { video: 'مكالمات فيديو مع الأهل', maps: 'الخرائط والتنقل', chat: 'الرسائل فقط' },
      provider: 'مشغّل الاتصالات',
      providerNote: 'stc وموبايلي وزين تبيع خطوط الزوار. قارن العروض الحالية في مواقعها الرسمية. حيّاك غير تابع لأي منها.',
      noPreference: 'لا تفضيل',
      plan: 'الباقة',
      planNote: 'كتالوج محاكى لهذا العرض، وليس عرضاً حقيقياً. لا يُدفع شيء هنا.',
      recommended: 'تناسب {n} يوماً',
      planDays: '{n} يوماً',
      planData: '{n} جيجابايت',
      req: 'ما يجب معرفته',
      reqList: [
        'يكتمل التسجيل لدى المشغّل، في الكاونتر أو في تطبيقه.',
        'حيّاك لا يطلب جوازك ولا تأشيرتك ولا بصمتك.',
        'احتفظ برقمك الأصلي لرموز البنك، وخطك السعودي للاستخدام المحلي.',
      ],
      circle: 'من يستطيع مساعدتك؟',
      circleGroup: 'مجموعة العمرة',
      circleGroupSub: 'ترى هل خطك يعمل. والرصيد فقط إن وافقت.',
      circleFamily: 'شخص في بلدي',
      circleFamilySub: 'يستطيع شحن خطك من الخارج، ويصلك إشعار في كل مرة.',
      offline: 'احفظ هذا قبل السفر',
      offlineList: [
        'دون إنترنت، أرسل رسالة إلى 900. تعمل دون بيانات.',
        'أو اتصل بـ 900 وتحدّث بلغتك.',
        'قائد مجموعتك يرى حالة خطك ويستطيع المساعدة.',
      ],
      back: 'رجوع',
      next: 'متابعة',
      finish: 'إنهاء',
      summary: 'رحلتك',
      sumTrip: 'الرحلة',
      sumPhone: 'الجوال',
      sumSim: 'الشريحة',
      sumProvider: 'المشغّل',
      sumPlan: 'الباقة',
      sumCircle: 'الدائرة الموثوقة',
      notYet: 'لم يُختر بعد',
      ready: 'أنت جاهز للسفر.',
      readySub: 'عند الهبوط، افتح بطاقة اتصالك.',
      goPass: 'افتح بطاقتي',
      simulated: 'محاكاة',
    },
    pass: {
      kicker: 'أثناء الزيارة',
      title: 'بطاقة اتصالك',
      demoVisitor: 'زائر تجريبي',
      simulated: 'بيانات مشغّل محاكاة · تتحدّث كل ثانيتين',
      provider: 'المشغّل',
      plan: 'الباقة',
      dataLeft: 'البيانات المتبقية',
      of: 'من {n} جيجابايت',
      balance: 'الرصيد',
      valid: 'الصلاحية',
      validDays: '{n} أيام متبقية',
      activation: 'التفعيل',
      activated: 'مفعّل',
      notActivated: 'بانتظار التفعيل',
      next: 'الخطوة التالية',
      status: {
        active: ['متصل', 'المكالمات والإنترنت تعمل. لا شيء مطلوب.'],
        low_balance: ['الرصيد منخفض', 'اشحن قبل أن ينفد لتبقى متصلاً.'],
        no_balance: ['نفد الرصيد', 'توقفت المكالمات والبيانات. الشحن يعيدها.'],
        not_activated: ['لم يُفعّل بعد', 'خطك جاهز. أكمل التفعيل لتبدأ.'],
        suspended: ['الخط موقوف', 'أوقف المشغّل هذا الخط. يشرح لك حيّاك السبب وما تفعله.'],
      },
      topup: 'اشحن 30 ريالاً',
      confirmTitle: 'شحن 30 ريالاً؟',
      confirmBody: 'يضيف المشغّل 30 ريالاً إلى هذا الخط. لا يحدث شيء قبل تأكيدك.',
      yes: 'نعم، اشحن',
      no: 'ليس الآن',
      working: 'جارٍ التنفيذ…',
      failed: 'لم تكتمل العملية ولم يتغيّر خطك. حاول مجدداً.',
      restored: 'تم. أنت متصل من جديد.',
      activate: 'فعّل خطي',
      getHelp: 'اطلب المساعدة',
      recoverTitle: 'نحن هنا. لنُعِدك متصلاً من جديد.',
      recoverSub: 'ثلاث خطوات، وتوافق أنت على كل تغيير.',
      track: ['اكتُشفت المشكلة', 'موافقتك', 'عاد الاتصال'],
      circleLine: '{g} ترى حالة خطك',
      circleOff: 'غير مشارَك مع أحد',
      manage: 'إدارة',
      loading: 'جارٍ تحميل خطك…',
      offlineErr: 'تعذّر الوصول إلى الخدمة. نعرض آخر حالة معروفة.',
    },
    circle: {
      kicker: 'الدائرة الموثوقة',
      title: 'أشخاص تختارهم، يساعدونك على البقاء متصلاً.',
      sub: 'ادعُ مجموعتك أو أحد أفراد عائلتك. يرون فقط ما تسمح به، وتستطيع إيقاف المشاركة في أي لحظة.',
      notLegal: 'هذه مساعدة في خط الجوال فقط. ليست ولاية قانونية، ولا يتحكم أحد في حسابك.',
      personal: ['العائلة والأصدقاء', 'ابن أو ابنة أو صديق في بلدك يرى هل خطك يعمل ويشحنه.'],
      org: ['مجموعتك أو مستضيفك', 'مجموعة العمرة أو الشركة المستضيفة ترى حالة الخطوط لمن وافق، وتساعد بسرعة.'],
      canSee: 'يستطيعون',
      canSeeList: ['رؤية هل خطك يعمل', 'رؤية الرصيد والبيانات، فقط إن سمحت', 'تلقي تنبيه حين تحتاج مساعدة', 'شحن خطك، ويصلك إشعار'],
      never: 'لا يرون أبداً',
      neverList: ['مكانك', 'رسائلك أو مكالماتك', 'جوازك أو بياناتك الشخصية'],
      members: 'دائرتك',
      memberGroup: 'مجموعة النور للعمرة',
      memberGroupSub: 'جهة · أُضيفت عند التسجيل',
      pending: 'أُرسلت الدعوة',
      active: 'مشاركة',
      paused: 'متوقفة',
      expires: 'تنتهي بانتهاء رحلتك',
      invite: 'ادعُ شخصاً',
      inviteName: 'الاسم',
      inviteNamePh: 'مثلاً: أحمد (ابني)',
      perms: 'ماذا يستطيع؟',
      permStatus: 'رؤية هل خطي يعمل',
      permBalance: 'رؤية الرصيد والبيانات',
      permTopup: 'شحن خطي',
      always: 'دائماً',
      send: 'أنشئ الدعوة',
      code: 'رمز الدعوة',
      codeSub: 'يُدخل هذا الرمز في جواله للانضمام. للعرض فقط: لا تُرسل أي رسالة.',
      history: 'النشاط',
      noHistory: 'لم تحتج مساعدة بعد.',
      toppedUp: 'شحنت {g} مبلغ {n} ريال',
      stop: 'أوقف المشاركة',
      stopBody: 'ستتوقف مجموعتك عن رؤية خطك. مكالماتك وإنترنتك لا تتغيّر.',
      stopYes: 'أوقف المشاركة',
      resume: 'شارك من جديد',
      stopped: 'توقفت المشاركة.',
      serviceSame: 'خدمتك لا تتغيّر أبداً عند إيقاف المشاركة.',
      notAvailable: 'غير متاح الآن. لم يتغيّر شيء.',
      cancel: 'إلغاء',
    },
  },

  ur: {
    langName: 'اردو',
    skip: 'مواد پر جائیں',
    nav: { home: 'ہوم', prepare: 'سفر کی منصوبہ بندی', here: 'قیام کے دوران', help: 'مدد', circle: 'قابلِ اعتماد حلقہ' },
    footer: 'ٹیلی تھون 2026 کا پروٹوٹائپ۔ اس سائٹ پر آپریٹر کا ڈیٹا فرضی ہے۔ حیّاک کسی موبائل آپریٹر سے وابستہ نہیں۔',
    home: {
      kicker: 'حاجیوں، زائرین اور ان کے میزبانوں کے لیے',
      title: 'ہر سفر ایک کنکشن کا حق دار ہے۔',
      sub: 'سفر کی منصوبہ بندی سے لے کر واپسی تک، حیّاک آپ کو سعودی لائن لینے، اسے چلتا رکھنے اور اپنی زبان میں مدد پانے میں ساتھ دیتا ہے۔',
      paths: {
        prepare: ['میں سفر کی تیاری کر رہا ہوں', 'سفر سے پہلے فون چیک کریں اور سم یا ای سم منتخب کریں۔'],
        here: ['میں سعودی عرب میں ہوں', 'اپنی لائن فعال کریں، دیکھیں اور ری چارج کریں۔'],
        help: ['مجھے کنکشن میں مدد چاہیے', 'انٹرنیٹ نہیں، سگنل نہیں، یا سم شروع نہیں ہو رہی۔'],
      },
      noSignIn: 'کوئی اکاؤنٹ نہیں، کوئی لاگ اِن نہیں۔ اپنی زبان چنیں اور شروع کریں۔',
      storyKicker: 'آپ کا سفر، سات ابواب میں',
      storyTitle: 'پہلے قدم سے آخری قدم تک منسلک۔',
      chapters: [
        { title: 'خوش آمدید', body: 'ایک بار زبان چنیں۔ ہر اسکرین، پیغام اور کال اسی میں ہوگی۔' },
        { title: 'آمد سے پہلے', body: 'دیکھیں کہ فون ای سم لیتا ہے یا نہیں، گھر سے پیکج موازنہ کریں، اور جانیں کیا ساتھ لانا ہے۔', cta: 'تیاری' },
        { title: 'آمد', body: 'ای سم اترتے ہی شروع ہو جاتی ہے۔ سم کارڈ آپریٹر کاؤنٹر یا گروپ ڈیسک سے ملتا ہے۔', cta: 'فعال کریں' },
        { title: 'قیام کے دوران', body: 'آپ کا کنکشن پاس باقی ڈیٹا، باقی دن اور اگلا قدم دکھاتا ہے۔', cta: 'میرا پاس' },
        { title: 'قابلِ اعتماد حلقہ', body: 'اپنے گروپ یا گھر والوں کو مدد کرنے دیں۔ وہ کیا دیکھیں، یہ آپ طے کرتے ہیں، اور جب چاہیں روک سکتے ہیں۔', cta: 'ترتیب دیں' },
        { title: 'جب کچھ خراب ہو', body: 'ہم یہاں ہیں۔ ڈیٹا کے بغیر بھی SMS یا کال آپ کی زبان میں حیّاک تک پہنچتی ہے۔', cta: 'مدد لیں' },
        { title: 'واپسی', body: 'پیکج ختم ہونے سے پہلے یاد دہانی۔ سفر ختم ہونے پر شیئرنگ رک جاتی ہے اور شیئر کیا گیا ڈیٹا حذف ہو جاتا ہے۔' },
      ],
      promiseTitle: 'حیّاک کا وعدہ',
      promises: [
        ['آپ کی زبان', 'عربی، انگریزی، اردو اور انڈونیشیائی، لکھ کر اور بول کر۔'],
        ['پہلے آپ کی ہاں', 'آپ کی ہاں کے بغیر لائن پر کچھ نہیں خریدا یا بدلا جاتا۔'],
        ['آپ کی رازداری', 'نہ مقام، نہ پیغامات، نہ شناختی دستاویزات۔ کبھی نہیں۔'],
        ['ڈیٹا کے بغیر مدد', 'جب انٹرنیٹ نہ چلے تو SMS اور کال کام کرتی ہیں۔'],
      ],
    },
    help: {
      kicker: 'ہم یہاں ہیں۔',
      title: 'آئیے آپ کو دوبارہ منسلک کریں۔',
      sub: 'بتائیں آپ کیا دیکھ رہے ہیں۔ ہم واپسی کا تیز ترین راستہ دکھائیں گے، اس سے شروع کر کے جو ابھی بھی فون پر چلتا ہے۔',
      question: 'کیا ہو رہا ہے؟',
      situations: {
        noData: ['سگنل ہے، انٹرنیٹ نہیں', 'سگنل نظر آتا ہے مگر ایپس اور صفحات نہیں کھلتے۔'],
        noService: ['بالکل سگنل نہیں', 'فون پر "No service" یا "SOS only" لکھا ہے۔'],
        notActive: ['نئی سم شروع نہیں ہو رہی', 'سم لگی ہے مگر ابھی کچھ نہیں چلتا۔'],
        noBalance: ['بیلنس ختم ہو گیا', 'بیلنس کے پیغام کے بعد کالز یا ڈیٹا رک گیا۔'],
      },
      tryFirst: 'پہلے یہ آزمائیں',
      alsoWorks: 'یہ بھی کام کرتا ہے',
      channels: {
        sms: ['900 پر SMS بھیجیں', 'ڈیٹا پیکج کے بغیر چلتا ہے۔ کسی بھی زبان میں مسئلہ لکھیں۔'],
        voice: ['900 پر کال کریں', 'اپنی زبان میں بات کریں، حیّاک آواز میں جواب دیتا ہے۔'],
        wifi: ['وائی فائی استعمال کریں', 'ہوٹل، ایئرپورٹ یا مسجد کا وائی فائی یہ سائٹ یا چیٹ کھولنے کو کافی ہے۔'],
        host: ['گروپ لیڈر سے پوچھیں', 'اگر آپ نے اجازت دی ہے تو گروپ آپ کی لائن کی حالت دیکھ کر ری چارج کر سکتا ہے۔'],
        guardian: ['اپنے حلقے سے پوچھیں', 'جسے آپ نے چنا ہے وہ اپنے فون سے آپ کی لائن ری چارج کر سکتا ہے۔'],
        device: ['دوسرا فون استعمال کریں', 'ساتھی کے فون پر یہ سائٹ کھولیں اور اپنا نمبر درج کریں۔'],
        desk: ['آپریٹر کاؤنٹر پر جائیں', 'آمد ہال اور آپریٹر کی دکانیں سم رجسٹر، تبدیل یا ٹھیک کرتی ہیں۔'],
      },
      demoNumber: '900 اس ڈیمو میں استعمال ہونے والا مختصر نمبر ہے۔',
      offlineNote: 'انٹرنیٹ کے بغیر یہ صفحہ نہیں کھلتا جب تک فون نے اسے پہلے محفوظ نہ کیا ہو۔ اسی لیے SMS اور کال پہلے ہیں۔',
    },
    prepare: {
      kicker: 'آمد سے پہلے',
      title: 'پہنچتے ہی منسلک۔',
      sub: 'چند سوالات۔ ہر جواب کے ساتھ آپ کے سفر کا خلاصہ بنتا جائے گا۔',
      steps: ['آپ کا سفر', 'آپ کا فون', 'آپ کی ضرورت', 'آپریٹر اور پیکج', 'قابلِ اعتماد حلقہ', 'آف لائن مدد'],
      trip: 'سفر کی قسم',
      trips: { umrah: 'عمرہ', hajj: 'حج', visit: 'سیاحت' },
      arrive: 'آمد کا ایئرپورٹ',
      cities: { JED: 'جدہ', MED: 'مدینہ', RUH: 'ریاض' },
      stay: 'قیام کی مدت',
      days: '{n} دن',
      phone: 'آپ کا فون',
      phones: { iphone: 'iPhone XS یا نیا', a12: 'Samsung Galaxy A12', unsure: 'کوئی اور / معلوم نہیں' },
      phoneOk: 'یہ فون ای سم لیتا ہے۔ گھر پر انسٹال کریں اور اترتے ہی منسلک ہوں۔',
      phoneNo: 'یہ فون ای سم نہیں لیتا۔ آمد پر سم کارڈ لیں۔',
      phoneUnsure: '*#06# ڈائل کریں۔ اگر EID نمبر نظر آئے تو فون عموماً ای سم لیتا ہے۔',
      simKind: 'سم کی قسم',
      esim: 'ای سم',
      physical: 'سم کارڈ',
      needs: 'آپ سب سے زیادہ کیا استعمال کریں گے؟',
      needList: { video: 'گھر ویڈیو کال', maps: 'نقشے اور سفر', chat: 'صرف پیغامات' },
      provider: 'موبائل آپریٹر',
      providerNote: 'stc، Mobily اور Zain سب زائرین کو لائنیں بیچتے ہیں۔ تازہ آفرز ان کی اپنی سائٹس پر دیکھیں۔ حیّاک ان میں سے کسی سے وابستہ نہیں۔',
      noPreference: 'کوئی ترجیح نہیں',
      plan: 'پیکج',
      planNote: 'اس ڈیمو کے لیے فرضی فہرست، حقیقی آفر نہیں۔ یہاں کوئی ادائیگی نہیں ہوتی۔',
      recommended: 'آپ کے {n} دنوں کے لیے موزوں',
      planDays: '{n} دن',
      planData: '{n} GB',
      req: 'جاننے کی باتیں',
      reqList: [
        'رجسٹریشن آپریٹر کے پاس مکمل ہوتی ہے، کاؤنٹر پر یا اس کی اپنی ایپ میں۔',
        'حیّاک کبھی پاسپورٹ، ویزا یا انگلیوں کے نشان نہیں مانگتا۔',
        'بینک کوڈز کے لیے اپنا گھر کا نمبر رکھیں؛ سعودی لائن مقامی استعمال کے لیے ہے۔',
      ],
      circle: 'آپ کی مدد کون کر سکتا ہے؟',
      circleGroup: 'میرا عمرہ گروپ',
      circleGroupSub: 'دیکھتا ہے کہ لائن چل رہی ہے۔ بیلنس صرف آپ کی اجازت سے۔',
      circleFamily: 'گھر پر کوئی',
      circleFamilySub: 'بیرون ملک سے آپ کی لائن ری چارج کر سکتا ہے۔ ہر بار آپ کو اطلاع ملتی ہے۔',
      offline: 'سفر سے پہلے یہ محفوظ کریں',
      offlineList: [
        'انٹرنیٹ نہ ہو تو 900 پر SMS کریں۔ یہ ڈیٹا کے بغیر چلتا ہے۔',
        'یا 900 پر کال کریں اور اپنی زبان میں بات کریں۔',
        'آپ کا گروپ لیڈر لائن کی حالت دیکھ کر مدد کر سکتا ہے۔',
      ],
      back: 'واپس',
      next: 'جاری رکھیں',
      finish: 'مکمل',
      summary: 'آپ کا سفر',
      sumTrip: 'سفر',
      sumPhone: 'فون',
      sumSim: 'سم',
      sumProvider: 'آپریٹر',
      sumPlan: 'پیکج',
      sumCircle: 'قابلِ اعتماد حلقہ',
      notYet: 'ابھی منتخب نہیں',
      ready: 'آپ سفر کے لیے تیار ہیں۔',
      readySub: 'اترنے پر اپنا کنکشن پاس کھولیں۔',
      goPass: 'میرا پاس کھولیں',
      simulated: 'فرضی',
    },
    pass: {
      kicker: 'قیام کے دوران',
      title: 'آپ کا کنکشن پاس',
      demoVisitor: 'ڈیمو زائر',
      simulated: 'فرضی آپریٹر ڈیٹا · ہر 2 سیکنڈ میں تازہ',
      provider: 'آپریٹر',
      plan: 'پیکج',
      dataLeft: 'باقی ڈیٹا',
      of: '{n} GB میں سے',
      balance: 'بیلنس',
      valid: 'مدت',
      validDays: 'مزید {n} دن',
      activation: 'فعالیت',
      activated: 'فعال',
      notActivated: 'انتظار میں',
      next: 'اگلا قدم',
      status: {
        active: ['منسلک', 'کالز اور انٹرنیٹ چل رہے ہیں۔ کچھ کرنے کی ضرورت نہیں۔'],
        low_balance: ['بیلنس کم ہے', 'ختم ہونے سے پہلے ری چارج کریں۔'],
        no_balance: ['بیلنس ختم', 'کالز اور ڈیٹا رک گئے ہیں۔ ری چارج سے واپس آئیں گے۔'],
        not_activated: ['ابھی فعال نہیں', 'لائن تیار ہے۔ شروع کرنے کے لیے فعالیت مکمل کریں۔'],
        suspended: ['لائن معطل', 'آپریٹر نے یہ لائن روک دی ہے۔ حیّاک وجہ اور حل بتائے گا۔'],
      },
      topup: '30 SAR ری چارج',
      confirmTitle: '30 SAR ری چارج کریں؟',
      confirmBody: 'آپریٹر اس لائن میں 30 SAR شامل کرے گا۔ آپ کی تصدیق کے بغیر کچھ نہیں ہوگا۔',
      yes: 'ہاں، ری چارج کریں',
      no: 'ابھی نہیں',
      working: 'جاری ہے…',
      failed: 'یہ مکمل نہیں ہوا۔ آپ کی لائن نہیں بدلی۔ دوبارہ کوشش کریں۔',
      restored: 'ہو گیا۔ آپ دوبارہ منسلک ہیں۔',
      activate: 'میری لائن فعال کریں',
      getHelp: 'مدد لیں',
      recoverTitle: 'ہم یہاں ہیں۔ آئیے آپ کو دوبارہ منسلک کریں۔',
      recoverSub: 'تین قدم۔ ہر تبدیلی آپ کی منظوری سے۔',
      track: ['مسئلہ ملا', 'آپ کی منظوری', 'دوبارہ منسلک'],
      circleLine: '{g} آپ کی لائن کی حالت دیکھ سکتا ہے',
      circleOff: 'کسی سے شیئر نہیں',
      manage: 'ترتیب',
      loading: 'آپ کی لائن لوڈ ہو رہی ہے…',
      offlineErr: 'سروس تک رسائی نہیں۔ آخری معلوم حالت دکھا رہے ہیں۔',
    },
    circle: {
      kicker: 'قابلِ اعتماد حلقہ',
      title: 'آپ کے چنے ہوئے لوگ، آپ کو منسلک رکھنے میں مدد کرتے ہیں۔',
      sub: 'اپنے گروپ یا گھر کے کسی فرد کو مدعو کریں۔ وہ صرف وہی دیکھتے ہیں جس کی آپ اجازت دیں، اور آپ کسی بھی وقت شیئرنگ روک سکتے ہیں۔',
      notLegal: 'یہ صرف فون لائن کی مدد ہے۔ یہ قانونی سرپرستی نہیں، اور کسی کو آپ کے اکاؤنٹ کا کنٹرول نہیں ملتا۔',
      personal: ['گھر والے اور دوست', 'بیٹا، بیٹی یا دوست گھر سے دیکھ سکتا ہے کہ لائن چل رہی ہے اور ری چارج کر سکتا ہے۔'],
      org: ['آپ کا گروپ یا میزبان', 'عمرہ گروپ یا میزبان کمپنی رضامند افراد کی لائن کی حالت دیکھ کر جلد مدد کرتی ہے۔'],
      canSee: 'وہ کر سکتے ہیں',
      canSeeList: ['دیکھنا کہ لائن چل رہی ہے', 'بیلنس اور ڈیٹا دیکھنا، صرف آپ کی اجازت سے', 'مدد کی ضرورت پر الرٹ پانا', 'آپ کی لائن ری چارج کرنا، اور آپ کو اطلاع ملتی ہے'],
      never: 'وہ کبھی نہیں دیکھتے',
      neverList: ['آپ کہاں ہیں', 'آپ کے پیغامات یا کالز', 'پاسپورٹ یا ذاتی تفصیلات'],
      members: 'آپ کا حلقہ',
      memberGroup: 'النور عمرہ گروپ',
      memberGroupSub: 'ادارہ · رجسٹریشن پر شامل',
      pending: 'دعوت بھیجی گئی',
      active: 'شیئرنگ جاری',
      paused: 'روکی گئی',
      expires: 'سفر کے ساتھ ختم',
      invite: 'کسی کو مدعو کریں',
      inviteName: 'نام',
      inviteNamePh: 'مثلاً احمد (بیٹا)',
      perms: 'وہ کیا کر سکتے ہیں؟',
      permStatus: 'دیکھنا کہ لائن چل رہی ہے',
      permBalance: 'بیلنس اور ڈیٹا دیکھنا',
      permTopup: 'لائن ری چارج کرنا',
      always: 'ہمیشہ',
      send: 'دعوت بنائیں',
      code: 'دعوتی کوڈ',
      codeSub: 'وہ شامل ہونے کے لیے یہ کوڈ اپنے فون پر درج کریں۔ صرف ڈیمو: کوئی پیغام نہیں بھیجا جاتا۔',
      history: 'سرگرمی',
      noHistory: 'ابھی تک مدد کی ضرورت نہیں پڑی۔',
      toppedUp: '{g} نے {n} SAR ری چارج کیا',
      stop: 'شیئرنگ روکیں',
      stopBody: 'آپ کا گروپ آپ کی لائن دیکھنا بند کر دے گا۔ کالز اور انٹرنیٹ نہیں بدلیں گے۔',
      stopYes: 'شیئرنگ روکیں',
      resume: 'دوبارہ شیئر کریں',
      stopped: 'شیئرنگ رک گئی۔',
      serviceSame: 'شیئرنگ روکنے سے آپ کی سروس کبھی نہیں بدلتی۔',
      notAvailable: 'ابھی دستیاب نہیں۔ کچھ نہیں بدلا۔',
      cancel: 'منسوخ',
    },
  },

  id: {
    langName: 'Bahasa Indonesia',
    skip: 'Lewati ke konten',
    nav: { home: 'Beranda', prepare: 'Rencanakan Perjalanan', here: 'Selama Tinggal', help: 'Bantuan', circle: 'Lingkar Tepercaya' },
    footer: 'Prototipe Telethon 2026. Data operator di situs ini adalah simulasi. HAYYAK tidak berafiliasi dengan operator seluler mana pun.',
    home: {
      kicker: 'Untuk jemaah, pengunjung, dan tuan rumah mereka',
      title: 'Setiap perjalanan layak terhubung.',
      sub: 'Sejak Anda merencanakan perjalanan hingga pulang, HAYYAK membantu Anda mendapat nomor Saudi, menjaganya tetap aktif, dan meminta bantuan dalam bahasa Anda.',
      paths: {
        prepare: ['Persiapan perjalanan', 'Cek ponsel dan pilih SIM atau eSIM sebelum terbang.'],
        here: ['Saya sudah di Arab Saudi', 'Aktifkan, cek, dan isi ulang nomor Anda.'],
        help: ['Saya butuh bantuan koneksi', 'Tanpa internet, tanpa sinyal, atau SIM tidak mau aktif.'],
      },
      noSignIn: 'Tanpa akun. Tanpa login. Pilih bahasa dan mulai.',
      storyKicker: 'Perjalanan Anda, dalam tujuh bab',
      storyTitle: 'Terhubung dari langkah pertama hingga terakhir.',
      chapters: [
        { title: 'Selamat datang', body: 'Pilih bahasa sekali. Semua layar, pesan, dan panggilan mengikutinya.' },
        { title: 'Sebelum tiba', body: 'Cek apakah ponsel mendukung eSIM, bandingkan paket dari rumah, dan ketahui yang perlu dibawa.', cta: 'Persiapan' },
        { title: 'Kedatangan', body: 'eSIM aktif saat mendarat. Kartu SIM diambil di konter operator atau meja grup Anda.', cta: 'Aktifkan' },
        { title: 'Selama kunjungan', body: 'Kartu koneksi Anda menunjukkan sisa kuota, sisa hari, dan satu langkah berikutnya.', cta: 'Buka kartu saya' },
        { title: 'Lingkar Tepercaya', body: 'Biarkan grup atau keluarga membantu Anda tetap terhubung. Anda memilih apa yang mereka lihat, dan bisa berhenti kapan saja.', cta: 'Atur' },
        { title: 'Saat ada masalah', body: 'Kami di sini. Tanpa kuota pun, SMS atau panggilan sampai ke HAYYAK dalam bahasa Anda.', cta: 'Minta bantuan' },
        { title: 'Pulang', body: 'Pengingat sebelum paket berakhir. Saat perjalanan selesai, berbagi berhenti dan data yang dibagikan dihapus.' },
      ],
      promiseTitle: 'Janji HAYYAK',
      promises: [
        ['Bahasa Anda', 'Arab, Inggris, Urdu, dan Indonesia, tertulis dan lisan.'],
        ['Persetujuan Anda dulu', 'Tidak ada pembelian atau perubahan nomor sebelum Anda setuju.'],
        ['Privasi Anda', 'Tanpa lokasi, tanpa pesan, tanpa dokumen identitas. Selamanya.'],
        ['Bantuan tanpa kuota', 'SMS dan panggilan tetap jalan saat internet tidak.'],
      ],
    },
    help: {
      kicker: 'Kami di sini.',
      title: 'Mari hubungkan Anda kembali.',
      sub: 'Ceritakan yang Anda lihat. Kami tunjukkan jalan tercepat, dimulai dari yang masih berfungsi di ponsel Anda.',
      question: 'Apa yang terjadi?',
      situations: {
        noData: ['Ada sinyal, tanpa internet', 'Sinyal muncul, tapi aplikasi dan halaman tidak terbuka.'],
        noService: ['Tidak ada sinyal sama sekali', 'Ponsel menulis "Tidak ada layanan" atau "Hanya SOS".'],
        notActive: ['SIM baru tidak mau aktif', 'SIM atau eSIM terpasang, tapi belum ada yang berfungsi.'],
        noBalance: ['Saldo saya habis', 'Panggilan atau data berhenti setelah pesan tentang saldo.'],
      },
      tryFirst: 'Coba ini dulu',
      alsoWorks: 'Juga bisa',
      channels: {
        sms: ['Kirim SMS ke 900', 'Berfungsi tanpa paket data. Tulis masalah dalam bahasa apa pun.'],
        voice: ['Telepon 900', 'Bicara dalam bahasa Anda. HAYYAK menjawab dengan suara.'],
        wifi: ['Pakai Wi‑Fi', 'Wi‑Fi hotel, bandara, atau masjid cukup untuk membuka situs ini atau chat.'],
        host: ['Tanya pembimbing grup', 'Jika Anda setuju, grup bisa melihat status nomor dan mengisi ulang untuk Anda.'],
        guardian: ['Tanya Lingkar Tepercaya', 'Orang yang Anda pilih bisa mengisi ulang nomor Anda dari ponselnya.'],
        device: ['Pakai ponsel lain', 'Buka situs ini di ponsel teman dan masukkan nomor Anda.'],
        desk: ['Datangi konter operator', 'Aula kedatangan dan toko operator bisa mendaftarkan, mengganti, atau memperbaiki SIM.'],
      },
      demoNumber: '900 adalah nomor pendek yang dipakai di demo ini.',
      offlineNote: 'Tanpa internet, halaman ini tidak bisa terbuka kecuali ponsel sudah menyimpannya. Karena itu SMS dan panggilan didahulukan.',
    },
    prepare: {
      kicker: 'Sebelum tiba',
      title: 'Tiba, langsung terhubung.',
      sub: 'Beberapa pertanyaan. Ringkasan perjalanan Anda tersusun saat Anda menjawab.',
      steps: ['Perjalanan', 'Ponsel', 'Kebutuhan', 'Operator dan paket', 'Lingkar Tepercaya', 'Bantuan offline'],
      trip: 'Jenis perjalanan',
      trips: { umrah: 'Umrah', hajj: 'Haji', visit: 'Kunjungan' },
      arrive: 'Tiba di',
      cities: { JED: 'Jeddah', MED: 'Madinah', RUH: 'Riyadh' },
      stay: 'Lama tinggal',
      days: '{n} hari',
      phone: 'Ponsel Anda',
      phones: { iphone: 'iPhone XS atau lebih baru', a12: 'Samsung Galaxy A12', unsure: 'Lainnya / tidak tahu' },
      phoneOk: 'Ponsel ini mendukung eSIM. Pasang di rumah dan mendarat langsung terhubung.',
      phoneNo: 'Ponsel ini tidak mendukung eSIM. Ambil kartu SIM saat tiba.',
      phoneUnsure: 'Tekan *#06#. Jika muncul nomor EID, ponsel biasanya mendukung eSIM.',
      simKind: 'Jenis SIM',
      esim: 'eSIM',
      physical: 'Kartu SIM',
      needs: 'Apa yang paling sering dipakai?',
      needList: { video: 'Video call ke rumah', maps: 'Peta dan transportasi', chat: 'Pesan saja' },
      provider: 'Operator seluler',
      providerNote: 'stc, Mobily, dan Zain menjual nomor untuk pengunjung. Bandingkan penawaran terbaru di situs resmi mereka. HAYYAK tidak berafiliasi dengan mereka.',
      noPreference: 'Tidak ada preferensi',
      plan: 'Paket',
      planNote: 'Katalog simulasi untuk demo ini, bukan penawaran nyata. Tidak ada pembayaran di sini.',
      recommended: 'Cocok untuk {n} hari Anda',
      planDays: '{n} hari',
      planData: '{n} GB',
      req: 'Yang perlu diketahui',
      reqList: [
        'Pendaftaran diselesaikan di operator, di konter atau aplikasinya sendiri.',
        'HAYYAK tidak pernah meminta paspor, visa, atau sidik jari Anda.',
        'Simpan nomor asal untuk kode bank; nomor Saudi untuk pemakaian lokal.',
      ],
      circle: 'Siapa yang bisa membantu?',
      circleGroup: 'Grup Umrah saya',
      circleGroupSub: 'Melihat apakah nomor aktif. Saldo hanya jika Anda setuju.',
      circleFamily: 'Seseorang di rumah',
      circleFamilySub: 'Bisa mengisi ulang dari luar negeri. Anda mendapat pemberitahuan setiap kali.',
      offline: 'Simpan ini sebelum terbang',
      offlineList: [
        'Tanpa internet, kirim SMS ke 900. Berfungsi tanpa data.',
        'Atau telepon 900 dan bicara dalam bahasa Anda.',
        'Pembimbing grup bisa melihat status nomor dan membantu.',
      ],
      back: 'Kembali',
      next: 'Lanjut',
      finish: 'Selesai',
      summary: 'Perjalanan Anda',
      sumTrip: 'Perjalanan',
      sumPhone: 'Ponsel',
      sumSim: 'SIM',
      sumProvider: 'Operator',
      sumPlan: 'Paket',
      sumCircle: 'Lingkar Tepercaya',
      notYet: 'Belum dipilih',
      ready: 'Anda siap berangkat.',
      readySub: 'Saat mendarat, buka kartu koneksi Anda.',
      goPass: 'Buka kartu saya',
      simulated: 'Simulasi',
    },
    pass: {
      kicker: 'Selama kunjungan',
      title: 'Kartu koneksi Anda',
      demoVisitor: 'Pengunjung demo',
      simulated: 'Data operator simulasi · diperbarui tiap 2 detik',
      provider: 'Operator',
      plan: 'Paket',
      dataLeft: 'Sisa kuota',
      of: 'dari {n} GB',
      balance: 'Saldo',
      valid: 'Berlaku',
      validDays: '{n} hari lagi',
      activation: 'Aktivasi',
      activated: 'Aktif',
      notActivated: 'Menunggu',
      next: 'Langkah berikutnya',
      status: {
        active: ['Terhubung', 'Panggilan dan internet berjalan. Tidak perlu apa-apa.'],
        low_balance: ['Saldo menipis', 'Isi ulang sebelum habis agar tetap terhubung.'],
        no_balance: ['Saldo habis', 'Panggilan dan data berhenti. Isi ulang akan memulihkannya.'],
        not_activated: ['Belum aktif', 'Nomor Anda siap. Selesaikan aktivasi untuk mulai.'],
        suspended: ['Nomor ditangguhkan', 'Operator menangguhkan nomor ini. HAYYAK menjelaskan sebab dan solusinya.'],
      },
      topup: 'Isi ulang 30 SAR',
      confirmTitle: 'Isi ulang 30 SAR?',
      confirmBody: 'Operator menambah 30 SAR ke nomor ini. Tidak ada yang terjadi sebelum Anda konfirmasi.',
      yes: 'Ya, isi ulang',
      no: 'Nanti saja',
      working: 'Memproses…',
      failed: 'Gagal. Nomor Anda tidak berubah. Coba lagi.',
      restored: 'Selesai. Anda terhubung kembali.',
      activate: 'Aktifkan nomor saya',
      getHelp: 'Minta bantuan',
      recoverTitle: 'Kami di sini. Mari hubungkan Anda kembali.',
      recoverSub: 'Tiga langkah. Setiap perubahan dengan persetujuan Anda.',
      track: ['Masalah ditemukan', 'Persetujuan Anda', 'Terhubung kembali'],
      circleLine: '{g} bisa melihat status nomor Anda',
      circleOff: 'Tidak dibagikan',
      manage: 'Atur',
      loading: 'Memuat nomor Anda…',
      offlineErr: 'Layanan tidak terjangkau. Menampilkan status terakhir.',
    },
    circle: {
      kicker: 'Lingkar Tepercaya',
      title: 'Orang pilihan Anda, membantu Anda tetap terhubung.',
      sub: 'Undang grup atau anggota keluarga. Mereka hanya melihat yang Anda izinkan, dan Anda bisa berhenti berbagi kapan saja.',
      notLegal: 'Ini hanya bantuan untuk nomor ponsel. Bukan perwalian hukum, dan tidak ada yang mengendalikan akun Anda.',
      personal: ['Keluarga dan teman', 'Anak atau teman di rumah bisa melihat apakah nomor aktif dan mengisi ulang.'],
      org: ['Grup atau tuan rumah', 'Grup Umrah atau perusahaan tuan rumah melihat status nomor bagi yang setuju, dan membantu cepat.'],
      canSee: 'Mereka bisa',
      canSeeList: ['Melihat apakah nomor aktif', 'Melihat saldo dan kuota, hanya jika diizinkan', 'Menerima peringatan saat Anda butuh bantuan', 'Mengisi ulang nomor, dan Anda diberi tahu'],
      never: 'Mereka tidak pernah melihat',
      neverList: ['Lokasi Anda', 'Pesan atau panggilan Anda', 'Paspor atau data pribadi'],
      members: 'Lingkar Anda',
      memberGroup: 'Grup Umrah Al-Noor',
      memberGroupSub: 'Organisasi · ditambahkan saat pendaftaran',
      pending: 'Undangan terkirim',
      active: 'Berbagi',
      paused: 'Dihentikan',
      expires: 'Berakhir bersama perjalanan',
      invite: 'Undang seseorang',
      inviteName: 'Nama',
      inviteNamePh: 'mis. Ahmad (anak)',
      perms: 'Apa yang boleh mereka lakukan?',
      permStatus: 'Melihat apakah nomor aktif',
      permBalance: 'Melihat saldo dan kuota',
      permTopup: 'Mengisi ulang nomor',
      always: 'Selalu',
      send: 'Buat undangan',
      code: 'Kode undangan',
      codeSub: 'Mereka memasukkan kode ini di ponselnya untuk bergabung. Hanya demo: tidak ada pesan terkirim.',
      history: 'Aktivitas',
      noHistory: 'Belum ada bantuan yang diperlukan.',
      toppedUp: '{g} mengisi ulang {n} SAR',
      stop: 'Hentikan berbagi',
      stopBody: 'Grup Anda tidak akan melihat nomor Anda lagi. Panggilan dan internet tidak berubah.',
      stopYes: 'Hentikan berbagi',
      resume: 'Bagikan lagi',
      stopped: 'Berbagi dihentikan.',
      serviceSame: 'Layanan Anda tidak pernah berubah saat berhenti berbagi.',
      notAvailable: 'Tidak tersedia sekarang. Tidak ada yang berubah.',
      cancel: 'Batal',
    },
  },
}

export const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
