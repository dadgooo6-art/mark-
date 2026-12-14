import type { Language } from '../shared/lifecycle';

export const TRANSLATIONS = {
  ar: {
    brandTitle: 'درة الرياض · التوظيف',
    navJobs: 'الوظائف',
    navBenefits: 'المميزات',
    navSteps: 'خطوات التقديم',
    navCandidate: 'متابعة الطلب',
    navAdmin: 'الإدارة',
    navApplyCta: 'تقديم طلب توظيف',
    langSwitch: 'English',

    heroEyebrow: 'بوابة التوظيف والفرص المهنية · المملكة العربية السعودية',
    heroTitle: 'ابدأ مستقبلك المهني معنا',
    heroSubtitle:
      'انضم إلى نخبة الكوادر الفندقية والأمنية والطهي في بيئة ضيافة فاخرة بمعايير عالمية في منتجع درة الرياض – إنتركونتيننتال بالرياض.',
    heroBrowseJobs: 'تصفح الوظائف',
    heroApplyNow: 'تقديم طلب توظيف',
    heroLocationLabel: 'الرياض، المملكة العربية السعودية',
    heroComplianceNote: 'توظيف مباشر · تغطية كاملة لتكاليف الاستقدام وفق نظام العمل السعودي',

    introTitle: 'فرص العمل في بيئة ضيافة فاخرة',
    introBody:
      'نؤمن بأن التميز في الضيافة يبدأ بالكفاءات البشرية المؤهلة. تتيح هذه البوابة التقديم الإلكتروني المباشر للوظائف التشغيلية والقيادية المعتمدة، ومتابعة حالة الطلب بشفافية كاملة من لحظة التسجيل وحتى استكمال المستندات وإصدار تأشيرة العمل.',

    jobsSectionTitle: 'الوظائف المتاحة حالياً',
    jobsSectionDesc: 'اختر الوظيفة المناسبة لمؤهلاتك واطّلع على المهام والراتب الشهري بالريال السعودي وشروط التقديم.',
    salaryPerMonth: 'ريال سعودي / شهرياً',
    yearsExpLabel: 'سنوات الخبرة المطلوبة',
    yearsUnit: 'سنوات',
    viewDetailsBtn: 'عرض التفاصيل',
    applyJobBtn: 'تقديم الطلب',
    dutiesTitle: 'المهام والمسؤوليات',
    qualificationsTitle: 'المؤهلات المطلوبة',
    skillsTitle: 'المهارات المطلوبة',
    conditionsTitle: 'شروط التقديم',
    noJobsAvailable: 'لا توجد وظائف مفتوحة حالياً.',

    benefitsTitle: 'مميزات العمل معنا',
    benefitsList: [
      {
        num: '01',
        title: 'رواتب مجزية ومحددة بوضوح',
        desc: 'هيكل رواتب ثابت بالريال السعودي يصرف بانتظام وفق عقود عمل موثقة.',
      },
      {
        num: '02',
        title: 'بيئة منتجع وفندقة خمس نجوم',
        desc: 'العمل ضمن منشأة ضيافة راقية تلتزم بأعلى معايير الجودة والاحترافية.',
      },
      {
        num: '03',
        title: 'استقدام نظامي على نفقة المنشأة',
        desc: 'تغطية تكاليف التأشيرة وإجراءات الاستقدام المقررة نظاماً دون تحميل المتقدم أي رسوم.',
      },
      {
        num: '04',
        title: 'تطوير مهني ومسار وظيفي واضح',
        desc: 'برامج تدريب وتأهيل مستمرة في فنون الطهي والأمن الفندقي والقيادة.',
      },
    ],

    stepsTitle: 'خطوات التقديم والمتابعة',
    stepsList: [
      {
        num: '01',
        title: 'اختيار الوظيفة وإنشاء الحساب',
        desc: 'استعرض الشواغر المتاحة وأنشئ حسابك مع إرفاق السيرة الذاتية المحدثة.',
      },
      {
        num: '02',
        title: 'مراجعة الطلب والموافقة المبدئية',
        desc: 'تقوم إدارة التوظيف بدراسة مؤهلاتك وإشعارك عبر البريد الإلكتروني عند الموافقة المبدئية.',
      },
      {
        num: '03',
        title: 'رفع مستندات التوظيف',
        desc: 'تسليم صورة جواز السفر والرقم القومي من الأمام والخلف عبر رابطك الشخصي الآمن.',
      },
      {
        num: '04',
        title: 'إجراءات التأشيرة والسفر',
        desc: 'اعتماد المستندات وبدء إجراءات التأشيرة والاستقدام حتى استلام العمل.',
      },
    ],

    faqTitle: 'الأسئلة الشائعة',
    faqItems: [
      {
        q: 'هل توجد أي رسوم على المتقدم للتقديم أو استخراج التأشيرة؟',
        a: 'لا، التقديم مجاني بالكامل. ووفق نظام العمل السعودي، يتحمل صاحب العمل كافة رسوم الاستقدام وتأشيرة العمل وتكاليف السفر النظامية ولا يتم تحصيل أي مبالغ من المتقدمين.',
      },
      {
        q: 'كيف أتابع حالة طلب التوظيف الخاص بي بعد الإرسال؟',
        a: 'فور إرسال الطلب ستحصل على رقم طلب فريد، ويمكنك تسجيل الدخول في قسم «متابعة الطلب» لمتابعة جميع المراحل الثلاث عشرة لحظة بلحظة.',
      },
      {
        q: 'ما هي المستندات المطلوبة بعد الموافقة المبدئية؟',
        a: 'يُطلب رفع صورة واضحة من جواز السفر الساري، وصورة بطاقة الرقم القومي المصري من الأمام، وصورة من الخلف بصيغة JPG أو PNG أو PDF عبر رابط خاص ومشفر.',
      },
      {
        q: 'هل يمكنني التقديم على أكثر من وظيفة أو تعديل بياناتي؟',
        a: 'يمكنك تسجيل الدخول إلى حسابك الشخصي للتقديم على شاغر آخر مناسب لمؤهلاتك، مع منع تكرار الطلب لنفس الوظيفة حفاظاً على دقة الفرز.',
      },
    ],

    footerDisclaimerTitle: 'إشعار هام حول الهوية والعلامة التجارية',
    footerDisclaimer:
      'هذه المنصة بوابة توظيف إلكترونية مخصصة لاستقبال طلبات المرشحين وإدارة ملفات التوظيف، ولا تستخدم الشعار الرسمي أو تمثل الموقع المؤسسي الرسمي لإنتركونتيننتال إلا بعد استكمال التفويضات النظامية المعتمدة.',
    footerContactTitle: 'بيانات التواصل',
    footerPrivacyBtn: 'سياسة الخصوصية وحماية البيانات',
    privacyTitle: 'سياسة الخصوصية ومعالجة البيانات الشخصية',
    privacyBody:
      'تُعالج كافة البيانات الشخصية والمستندات الرسمية (بما في ذلك السيرة الذاتية وصور جواز السفر والرقم القومي) بسرية تامة ووفق نظام حماية البيانات الشخصية المعمول به في المملكة العربية السعودية (PDPL). تُحفظ المستندات في تخزين خاص غير متاح للعامة، ولا يتم الوصول إليها إلا عبر روابط مؤقتة ومشفرة من قِبل مسؤولي التوظيف المخولين لغرض إتمام إجراءات التوظيف والاستقدام حصراً.',
    closeBtn: 'إغلاق',

    // Application Modal
    applyModalTitle: 'نموذج التقديم والتسجيل',
    fullNameLabel: 'الاسم بالكامل',
    emailLabel: 'البريد الإلكتروني',
    phoneLabel: 'رقم الهاتف (مع رمز الدولة)',
    countryLabel: 'الدولة',
    cityLabel: 'المدينة',
    dobLabel: 'تاريخ الميلاد',
    qualificationLabel: 'المؤهل الدراسي',
    experienceYearsLabel: 'سنوات الخبرة',
    desiredJobLabel: 'الوظيفة المطلوبة',
    experienceSummaryLabel: 'الخبرات السابقة',
    skillsInputLabel: 'المهارات',
    cvUploadLabel: 'السيرة الذاتية (PDF / DOC / DOCX / JPG / PNG)',
    passwordLabel: 'كلمة المرور (8 أحرف على الأقل)',
    privacyCheckboxLabel: 'أوافق على سياسة الخصوصية ومعالجة بياناتي الشخصية ومستنداتي لأغراض التوظيف وفق الأنظمة السعودية.',
    submitApplicationBtn: 'إرسال طلب التوظيف',
    submittingText: 'جاري حفظ الطلب...',
    applicationSuccessTitle: 'تم استلام طلب التوظيف بنجاح',
    applicationSuccessNumber: 'رقم الطلب الفريد',
    applicationSuccessDesc: 'احتفظ برقم الطلب وسجّل الدخول عبر بوابة المتقدمين لمتابعة مراحل الطلب في أي وقت.',
    goToTrackerBtn: 'الانتقال لمتابعة الطلب',

    // Candidate Portal
    candidatePortalTitle: 'حساب المتقدم ومتابعة الطلبات',
    candidateLoginSubtitle: 'سجّل الدخول بالبريد الإلكتروني وكلمة المرور لمتابعة حالة طلباتك واستكمال المستندات.',
    signInBtn: 'تسجيل الدخول',
    signOutBtn: 'تسجيل الخروج',
    myApplicationsTitle: 'طلباتي المقدمة',
    completeDocsBtn: 'استكمال ورفع المستندات',
    applyAnotherJobBtn: 'التقديم على وظيفة إضافية',

    // Onboarding
    onboardingCongrats: 'تهانينا! تمت الموافقة المبدئية على طلب توظيفك',
    onboardingInstructions:
      'يرجى مراجعة بيانات الوظيفة المقبولة أدناه، ثم رفع المستندات الثلاثة المطلوبة بوضوح تام. يمكنك معاينة كل ملف أو استبداله قبل الإرسال النهائي للاعتماد.',
    onboardingSubmitAllBtn: 'إرسال المستندات للاعتماد',
    docVerifiedStatus: 'معتمد',
    docUploadedStatus: 'مرفوع بانتظار المراجعة',
    docRevisionStatus: 'بحاجة إلى تعديل',
    docMissingStatus: 'مطلوب رفعه',
  },
  en: {
    brandTitle: 'Durrat Al Riyadh · Careers',
    navJobs: 'Positions',
    navBenefits: 'Benefits',
    navSteps: 'Process',
    navCandidate: 'Track Application',
    navAdmin: 'Admin',
    navApplyCta: 'Apply Now',
    langSwitch: 'العربية',

    heroEyebrow: 'Luxury Hospitality Recruitment Portal · Riyadh, Saudi Arabia',
    heroTitle: 'Begin Your Career With Us',
    heroSubtitle:
      'Join dedicated culinary, security, and hospitality professionals delivering five-star resort excellence at Durrat Al Riyadh Resort & Spa – InterContinental.',
    heroBrowseJobs: 'Browse Positions',
    heroApplyNow: 'Submit Application',
    heroLocationLabel: 'Riyadh, Kingdom of Saudi Arabia',
    heroComplianceNote: 'Direct Recruitment · Employer Covers Statutory Visa Costs Under Saudi Labor Law',

    introTitle: 'Hospitality Excellence Built by Talent',
    introBody:
      'Exceptional resort experiences begin with disciplined, gracious professionals. Through this portal, candidates can apply directly for open operational and leadership roles, track all 13 recruitment milestones, and securely submit onboarding documents.',

    jobsSectionTitle: 'Available Positions',
    jobsSectionDesc: 'Review each role’s monthly compensation in Saudi Riyals, responsibilities, qualifications, and application conditions.',
    salaryPerMonth: 'SAR / month',
    yearsExpLabel: 'Required Experience',
    yearsUnit: 'years',
    viewDetailsBtn: 'Role Details',
    applyJobBtn: 'Apply Now',
    dutiesTitle: 'Duties & Responsibilities',
    qualificationsTitle: 'Required Qualifications',
    skillsTitle: 'Required Skills',
    conditionsTitle: 'Application Conditions',
    noJobsAvailable: 'No open positions are currently listed.',

    benefitsTitle: 'Why Build Your Career Here',
    benefitsList: [
      {
        num: '01',
        title: 'Transparent SAR Compensation',
        desc: 'Competitive monthly salaries paid on schedule under formal Saudi employment contracts.',
      },
      {
        num: '02',
        title: 'Five-Star Resort Environment',
        desc: 'Operate within an architectural desert oasis committed to refined international hospitality standards.',
      },
      {
        num: '03',
        title: 'Employer-Borne Visa & Mobilization',
        desc: 'Full compliance with Saudi Labor Law: statutory visa and recruitment costs are covered by the employer.',
      },
      {
        num: '04',
        title: 'Structured Career Progression',
        desc: 'Continuous hospitality, culinary safety, and security leadership development pathways.',
      },
    ],

    stepsTitle: 'Recruitment & Onboarding Journey',
    stepsList: [
      {
        num: '01',
        title: 'Select Role & Register',
        desc: 'Choose an open position, create your candidate account, and attach your current CV.',
      },
      {
        num: '02',
        title: 'Screening & Initial Approval',
        desc: 'Recruitment managers review your credentials and send an automated approval notice via email.',
      },
      {
        num: '03',
        title: 'Secure Document Submission',
        desc: 'Upload your clear passport and Egyptian National ID (front & back) via your private onboarding link.',
      },
      {
        num: '04',
        title: 'Visa Processing & Arrival',
        desc: 'Track document approval, embassy visa issuance, travel readiness, and final onboarding.',
      },
    ],

    faqTitle: 'Frequently Asked Questions',
    faqItems: [
      {
        q: 'Are there any application or visa fees charged to candidates?',
        a: 'No. Applying is completely free. Under Saudi Labor Law, all statutory recruitment, visa, and mobilization costs are borne by the employer, and no payments are requested from applicants.',
      },
      {
        q: 'How can I track my application status after submitting?',
        a: 'You receive a unique Application ID immediately upon submission and can sign in to the Candidate Portal anytime to view your live status across all 13 stages.',
      },
      {
        q: 'Which documents are required after initial approval?',
        a: 'You will upload a clear passport bio-page copy and both front and back sides of your Egyptian National ID (JPG, JPEG, PNG, or PDF) inside your encrypted private onboarding link.',
      },
      {
        q: 'Can I apply to another role if I already have an account?',
        a: 'Yes. Sign in to your candidate account to submit an application for a different open position while duplicate applications for the same position are prevented.',
      },
    ],

    footerDisclaimerTitle: 'Brand & Portal Authorization Notice',
    footerDisclaimer:
      'This dedicated recruitment portal manages candidate applications and onboarding workflows. Official corporate trademarks or logos are not claimed prior to formal brand authorization.',
    footerContactTitle: 'Recruitment Contact',
    footerPrivacyBtn: 'Privacy Policy & Data Protection',
    privacyTitle: 'Privacy Policy & Personal Data Protection',
    privacyBody:
      'All personal records and identity documents (CVs, passport copies, and national IDs) are handled in strict confidentiality under Saudi Personal Data Protection Law (PDPL). Files are stored in non-public server storage and accessed exclusively via expiring signed links by authorized recruitment personnel.',
    closeBtn: 'Close',

    applyModalTitle: 'Candidate Registration & Application',
    fullNameLabel: 'Full Name',
    emailLabel: 'Email Address',
    phoneLabel: 'Phone Number (with country code)',
    countryLabel: 'Country',
    cityLabel: 'City',
    dobLabel: 'Date of Birth',
    qualificationLabel: 'Academic Qualification',
    experienceYearsLabel: 'Years of Experience',
    desiredJobLabel: 'Target Position',
    experienceSummaryLabel: 'Previous Experience Summary',
    skillsInputLabel: 'Key Skills',
    cvUploadLabel: 'Curriculum Vitae (PDF / DOC / DOCX / JPG / PNG)',
    passwordLabel: 'Account Password (min 8 characters)',
    privacyCheckboxLabel: 'I consent to the Privacy Policy and processing of my personal data and documents for recruitment purposes.',
    submitApplicationBtn: 'Submit Application',
    submittingText: 'Submitting application...',
    applicationSuccessTitle: 'Application Submitted Successfully',
    applicationSuccessNumber: 'Unique Application ID',
    applicationSuccessDesc: 'Save your Application ID and sign in anytime via Track Application to follow your progress.',
    goToTrackerBtn: 'Go to Application Tracker',

    candidatePortalTitle: 'Candidate Account & Application Tracker',
    candidateLoginSubtitle: 'Sign in with your email and password to follow your 13-stage recruitment status and upload documents.',
    signInBtn: 'Sign In',
    signOutBtn: 'Sign Out',
    myApplicationsTitle: 'My Applications',
    completeDocsBtn: 'Complete & Upload Documents',
    applyAnotherJobBtn: 'Apply for Another Position',

    onboardingCongrats: 'Congratulations! Your Application Received Initial Approval',
    onboardingInstructions:
      'Review your approved position details below and upload all three required documents clearly. You may preview or replace any file before final submission.',
    onboardingSubmitAllBtn: 'Submit Documents for Review',
    docVerifiedStatus: 'Approved',
    docUploadedStatus: 'Uploaded · Pending Review',
    docRevisionStatus: 'Revision Needed',
    docMissingStatus: 'Required',
  },
} as const;

export function t(lang: Language) {
  return TRANSLATIONS[lang];
}
