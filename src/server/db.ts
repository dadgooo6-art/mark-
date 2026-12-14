import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = path.join(DATA_DIR, 'recruitment.db');
export const PRIVATE_STORAGE_DIR = path.resolve(process.cwd(), 'private_storage');
export const PRIVATE_DOCS_DIR = path.join(PRIVATE_STORAGE_DIR, 'documents');
export const PRIVATE_BACKUPS_DIR = path.join(PRIVATE_STORAGE_DIR, 'backups');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_BACKUPS_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role_type TEXT NOT NULL CHECK(role_type IN ('candidate', 'admin')),
      full_name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      country TEXT NOT NULL,
      city TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      qualification TEXT NOT NULL,
      years_experience INTEGER NOT NULL DEFAULT 0,
      skills TEXT NOT NULL DEFAULT '',
      bio_experience TEXT NOT NULL DEFAULT '',
      cv_path TEXT,
      cv_original_name TEXT,
      privacy_consent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS job_positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      salary_sar INTEGER NOT NULL CHECK(salary_sar > 0),
      description_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      responsibilities_ar TEXT NOT NULL,
      responsibilities_en TEXT NOT NULL,
      qualifications_ar TEXT NOT NULL,
      qualifications_en TEXT NOT NULL,
      experience_years INTEGER NOT NULL DEFAULT 0,
      skills_ar TEXT NOT NULL,
      skills_en TEXT NOT NULL,
      conditions_ar TEXT NOT NULL,
      conditions_en TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_number TEXT NOT NULL UNIQUE,
      candidate_id INTEGER NOT NULL,
      job_position_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      personal_summary TEXT NOT NULL DEFAULT '',
      education_summary TEXT NOT NULL DEFAULT '',
      experience_summary TEXT NOT NULL DEFAULT '',
      skills_summary TEXT NOT NULL DEFAULT '',
      cv_path TEXT,
      cv_original_name TEXT,
      privacy_accepted INTEGER NOT NULL DEFAULT 1,
      onboarding_token_hash TEXT UNIQUE,
      onboarding_token_expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE,
      FOREIGN KEY (job_position_id) REFERENCES job_positions(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS candidate_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      candidate_id INTEGER NOT NULL,
      document_type TEXT NOT NULL CHECK(document_type IN ('passport', 'national_id_front', 'national_id_back', 'cv', 'visa_doc')),
      file_path TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending', 'approved', 'revision_needed')),
      reviewer_comment TEXT DEFAULT '',
      reviewed_by INTEGER,
      reviewed_at TEXT,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS application_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      changed_by_user_id INTEGER,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS email_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      notification_type TEXT NOT NULL DEFAULT 'initial_approval',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'sent', 'failed')),
      provider_message_id TEXT,
      error_message TEXT,
      sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS visa_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL UNIQUE,
      passport_number TEXT NOT NULL DEFAULT '',
      visa_status TEXT NOT NULL DEFAULT 'not_started',
      process_start_date TEXT,
      visa_issue_date TEXT,
      expected_travel_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      employer_cost_compliance_confirmed INTEGER NOT NULL DEFAULT 1,
      updated_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      author_user_id INTEGER NOT NULL,
      note_text TEXT NOT NULL,
      is_internal INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
      FOREIGN KEY (author_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'recruitment_manager', 'document_reviewer')),
      department TEXT NOT NULL DEFAULT 'Human Resources',
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_email TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      is_secret INTEGER NOT NULL DEFAULT 0,
      updated_by INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_job_apps_candidate ON job_applications(candidate_id);
    CREATE INDEX IF NOT EXISTS idx_job_apps_status ON job_applications(status);
    CREATE INDEX IF NOT EXISTS idx_docs_app ON candidate_documents(application_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);

  seedInitialJobs();
  seedDefaultSettings();
}

function seedInitialJobs(): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM job_positions').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const insertJob = db.prepare(`
    INSERT INTO job_positions (
      slug, title_ar, title_en, salary_sar,
      description_ar, description_en,
      responsibilities_ar, responsibilities_en,
      qualifications_ar, qualifications_en,
      experience_years,
      skills_ar, skills_en,
      conditions_ar, conditions_en,
      is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const jobs = [
    [
      'chef',
      'شيف',
      'Chef',
      6000,
      'نبحث عن شيف محترف متمرس في فنون الطهي الفاخر لتقديم أطباق عالمية وعربية بمستوى فنادق الخمس نجوم ضمن مطابخ منتجع درة الرياض.',
      'We are seeking an experienced luxury hospitality Chef to curate world-class international and Arabic culinary offerings at five-star resort standards.',
      'إعداد وتنفيذ قوائم الطعام الفاخرة للضيوف وكبار الشخصيات.\nالإشراف على جودة المكونات ومعايير سلامة الغذاء (HACCP).\nتدريب وتوجيه فريق الطهاة المساعدين وضمان تناسق الأطباق.\nإدارة المخزون اليومي وتقليل الفاقد في المطبخ.',
      'Prepare and execute fine-dining menus for resort guests and VIP suites.\nEnforce strict food safety and HACCP hygiene standards.\nMentor junior kitchen staff and maintain consistent plating excellence.\nManage daily kitchen inventory and minimize waste.',
      'دبلوم أو بكالوريوس في فنون الطهي أو ما يعادله.\nشهادات معتمدة في سلامة الغذاء.',
      'Diploma or Bachelor degree in Culinary Arts or equivalent.\nCertified food hygiene and HACCP training.',
      3,
      'فنون الطهي الشرقي والعالمي\nإدارة خطوط المطبخ الفندقي\nالابتكار في تقديم الأطباق\nالعمل تحت الضغط',
      'Arabic & International fine dining\nHotel kitchen station leadership\nArtisanal plating & menu execution\nComposure under peak service',
      'جواز سفر ساري المفعول.\nاجتياز الفحص الطبي المعتمد للعمل في قطاع الأغذية.\nالاستعداد للعمل بنظام الورديات في مدينة الرياض.',
      'Valid passport.\nPass accredited medical fitness screening for hospitality food handlers.\nAvailability for shift schedules in Riyadh.',
    ],
    [
      'security-guard',
      'فرد أمن',
      'Security Guard',
      4000,
      'نبحث عن أفراد أمن محترفين يتمتعون باليقظة وحسن المظهر واللباقة لحماية مرافق المنتجع وضيوفه على مدار الساعة وفق أعلى معايير الضيافة الراقية.',
      'We are recruiting poised, attentive Security Guards to safeguard resort grounds, facilities, and VIP guests around the clock with refined five-star hospitality demeanor.',
      'مراقبة مداخل ومخارج المنتجع والتحقق من تصاريح الزوار والمركبات.\nتنفيذ الدوريات الأمنية الميدانية المنتظمة داخل المرافق والحدائق.\nالاستجابة الفورية والمهنية لحالات الطوارئ ورفع التقارير اليومية.\nالتعاون مع فريق استقبال الضيوف لتقديم تجربة آمنة ومريحة.',
      'Monitor resort entry gates and verify visitor and vehicle access.\nConduct scheduled foot patrols across resort villas, pools, and perimeter.\nRespond calmly to incidents and submit accurate shift logs.\nCoordinate seamlessly with guest reception for discreet protection.',
      'شهادة الثانوية العامة كحد أدنى.\nلياقة بدنية عالية وحسن المظهر.',
      'High school diploma or equivalent.\nStrong physical fitness and polished professional presentation.',
      1,
      'المراقبة الأمنية واليقظة\nمهارات التواصل اللبق مع الضيوف\nإدارة الأزمات والطوارئ\nالالتزام والانضباط',
      'Vigilant perimeter & access control\nCourteous guest communication\nEmergency response readiness\nStrict discipline and reliability',
      'جواز سفر ساري المفعول.\nخلو السجل الجنائي.\nاجتياز الفحص الطبي والمقابلة الشخصية.',
      'Valid passport.\nClean criminal background record.\nPass medical examination and recruitment interview.',
    ],
    [
      'security-manager',
      'مدير أمن',
      'Security Manager',
      9000,
      'نبحث عن مدير أمن قيادي ذي خبرة فندقية متقدمة لقيادة منظومة الأمن والسلامة الشاملة للمنتجع وإدارة فرق الأمن وأنظمة المراقبة وخطط الطوارئ.',
      'We are seeking an accomplished hospitality Security Manager to lead comprehensive resort safety operations, security teams, surveillance systems, and VIP protection protocols.',
      'وضع وتنفيذ الخطط الأمنية الشاملة وإدارة المخاطر بالمنتجع.\nقيادة وتوزيع ورديات أفراد الأمن وتقييم أدائهم الدوري.\nالإشراف على غرف المراقبة بالكاميرات وأنظمة التحكم بالدخول.\nالتنسيق المباشر مع الجهات المختصة وإدارة المنتجع في الفعاليات الكبرى.',
      'Design and oversee comprehensive resort security and risk management plans.\nLead, schedule, and evaluate security supervisors and guard teams.\nManage CCTV control rooms, access control infrastructure, and incident audits.\nLiaise with executive leadership and local authorities during VIP events.',
      'بكالوريوس في الإدارة الأمنية أو العلوم العسكرية أو إدارة الضيافة.\nدورات متقدمة في إدارة الأزمات والسلامة الفندقية.',
      'Bachelor degree in Security Management, Hospitality, or related field.\nAdvanced certifications in crisis management and hotel safety.',
      5,
      'القيادة وإدارة الفرق الأمنية\nتقييم المخاطر وإدارة الأزمات\nأنظمة المراقبة الحديثة\nإعداد التقارير التنفيذية باللغتين',
      'Security team leadership\nRisk assessment & crisis management\nModern CCTV & access systems\nExecutive bilingual reporting',
      'خبرة موثقة في إدارة أمن الفنادق والمنتجعات الفاخرة.\nجواز سفر ساري المفعول.\nالقدرة على الانتقال والعمل الدائم في الرياض.',
      'Proven leadership in luxury hotel or resort security.\nValid passport.\nReadiness to relocate and work full-time in Riyadh.',
    ],
  ];

  const insertMany = db.transaction(() => {
    for (const job of jobs) {
      insertJob.run(...job);
    }
  });
  insertMany();
}

function seedDefaultSettings(): void {
  const upsert = db.prepare(`
    INSERT OR IGNORE INTO system_settings (key, value_json, is_secret)
    VALUES (?, ?, ?)
  `);
  upsert.run(
    'portal_contact',
    JSON.stringify({
      email: 'careers@durrat-recruitment.example',
      phone: '+966 11 000 0000',
      locationAr: 'طريق صلبوخ، درة الرياض، المملكة العربية السعودية',
      locationEn: 'Salboukh Road, Durrat Al Riyadh, Saudi Arabia',
    }),
    0
  );
  upsert.run(
    'saudi_labor_compliance',
    JSON.stringify({
      employerCoversVisaCosts: true,
      noteAr:
        'تتحمل المنشأة (صاحب العمل) كافة رسوم الاستقدام والتأشيرات ورخص العمل وتذاكر القدوم النظامية وفق نظام العمل السعودي، ولا يتم تحصيل أي رسوم من المتقدم.',
      noteEn:
        'In full compliance with Saudi Labor Law, the employer bears all statutory recruitment, visa, work permit, and onboarding travel costs. Zero fees are collected from candidates.',
    }),
    0
  );
}

export function writeAuditLog(params: {
  actorUserId?: number | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): void {
  db.prepare(`
    INSERT INTO audit_logs (
      actor_user_id, actor_email, actor_role, action, entity_type, entity_id, metadata_json, ip_address
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.actorUserId ?? null,
    params.actorEmail ?? null,
    params.actorRole ?? null,
    params.action,
    params.entityType,
    params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
    JSON.stringify(params.metadata ?? {}),
    params.ipAddress ?? null
  );
}
