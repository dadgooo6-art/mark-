import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  db,
  initializeDatabase,
  PRIVATE_DOCS_DIR,
  PRIVATE_BACKUPS_DIR,
  writeAuditLog,
} from './src/server/db';
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  safeResolveStoragePath,
  signDocumentAccessToken,
  signSessionToken,
  verifyDocumentAccessToken,
  verifyMagicBytes,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './src/server/security';
import {
  getEffectiveSmtpConfig,
  saveDbSmtpConfig,
  sendRecruitmentEmail,
  verifySmtpConnection,
} from './src/server/mailer';
import {
  buildApprovalEmailContent,
  hasPermission,
  VALID_STATUS_SET,
  type AdminPermission,
  type AdminRole,
} from './src/shared/lifecycle';
import {
  generateApplicationNumber,
  isValidEmail,
  isValidPassword,
  isValidPhone,
  normalizePhone,
  validateCvFileMeta,
  validateOnboardingFileMeta,
} from './src/shared/validation';

initializeDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const SESSION_COOKIE_NAME = 'drr_session';

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function getRequestOriginBase(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() === 'https';
  const cookieAttrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 12}`,
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() === 'https';
  const cookieAttrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
}

function extractSession(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const parsed = verifySessionToken(token);
    if (parsed) return parsed;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  }
  return null;
}

function verifyMutationOrigin(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Invalid request origin' });
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const userRow = db
    .prepare('SELECT id, is_active FROM users WHERE id = ?')
    .get(session.userId) as { id: number; is_active: number } | undefined;
  if (!userRow || !userRow.is_active) {
    res.status(401).json({ error: 'Account is inactive or not found' });
    return;
  }
  req.session = session;
  next();
}

function requireAdminPermission(permission: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const session = extractSession(req);
    if (!session || session.roleType !== 'admin') {
      res.status(401).json({ error: 'Admin authentication required' });
      return;
    }
    const adminRow = db
      .prepare(`
        SELECT a.role, u.is_active, u.email, u.full_name
        FROM admin_users a
        JOIN users u ON u.id = a.user_id
        WHERE a.user_id = ?
      `)
      .get(session.userId) as
      | { role: AdminRole; is_active: number; email: string; full_name: string }
      | undefined;

    if (!adminRow || !adminRow.is_active) {
      res.status(403).json({ error: 'Admin account disabled' });
      return;
    }
    if (!hasPermission(adminRow.role, permission)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    req.session = {
      ...session,
      adminRole: adminRow.role,
      email: adminRow.email,
      fullName: adminRow.full_name,
    };
    next();
  };
}

function savePrivateUpload(file: Express.Multer.File, prefix: string): {
  storedName: string;
  ext: string;
} {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!verifyMagicBytes(file.buffer, ext)) {
    throw new Error('File signature does not match extension');
  }
  const storedName = `${prefix}_${Date.now()}_${crypto.randomBytes(12).toString('hex')}${ext}`;
  const fullPath = safeResolveStoragePath(PRIVATE_DOCS_DIR, storedName);
  fs.writeFileSync(fullPath, file.buffer, { mode: 0o600 });
  return { storedName, ext };
}

function buildTempDocUrl(docId: number, scopeKey: string, req: Request): string {
  const { token, exp } = signDocumentAccessToken(docId, scopeKey, 600);
  return `${getRequestOriginBase(req)}/api/documents/file/${docId}?token=${encodeURIComponent(token)}&exp=${exp}&scope=${encodeURIComponent(scopeKey)}`;
}

function isEnvSuperAdminConfigured(): boolean {
  return Boolean(process.env.SUPER_ADMIN_PASSWORD && process.env.SUPER_ADMIN_PASSWORD.trim().length >= 8);
}

function getAdminCount(): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM admin_users').get() as { cnt: number };
  return row.cnt;
}

// Apply origin check on all API mutations
app.use('/api', verifyMutationOrigin);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public portal info (contact + Saudi labor compliance)
app.get('/api/public/portal-info', (_req, res) => {
  const rows = db
    .prepare("SELECT key, value_json FROM system_settings WHERE key IN ('portal_contact', 'saudi_labor_compliance')")
    .all() as { key: string; value_json: string }[];
  const data: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      data[row.key] = JSON.parse(row.value_json);
    } catch {
      data[row.key] = {};
    }
  }
  res.json(data);
});

// Public active job listings
app.get('/api/jobs', (_req, res) => {
  const jobs = db
    .prepare('SELECT * FROM job_positions WHERE is_active = 1 ORDER BY id ASC')
    .all();
  res.json({ jobs });
});

// Admin bootstrap status
app.get('/api/auth/admin/status', (_req, res) => {
  const envConfigured = isEnvSuperAdminConfigured();
  const count = getAdminCount();
  res.json({
    adminSetupRequired: !envConfigured && count === 0,
    envAdminConfigured: envConfigured,
  });
});

// First-run Super Admin setup/claim (locked automatically once an admin exists or env passcode is set)
app.post('/api/auth/admin/bootstrap', (req, res) => {
  if (isEnvSuperAdminConfigured() || getAdminCount() > 0) {
    res.status(409).json({ error: 'Admin setup is already completed or locked by environment configuration.' });
    return;
  }

  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name is required' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Valid email is required' });
    return;
  }
  if (!isValidPassword(password)) {
    res.status(400).json({ error: 'Password must be at least 8 characters' });
    return;
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingUser) {
    res.status(409).json({ error: 'Email already exists' });
    return;
  }

  const tx = db.transaction(() => {
    if (getAdminCount() > 0) {
      throw new Error('ALREADY_CLAIMED');
    }
    const passwordHash = hashPassword(password);
    const userRes = db
      .prepare("INSERT INTO users (email, password_hash, role_type, full_name) VALUES (?, ?, 'admin', ?)")
      .run(email, passwordHash, fullName);
    const userId = Number(userRes.lastInsertRowid);
    db.prepare("INSERT INTO admin_users (user_id, role, department) VALUES (?, 'super_admin', 'Executive HR')").run(userId);
    writeAuditLog({
      actorUserId: userId,
      actorEmail: email,
      actorRole: 'super_admin',
      action: 'admin_bootstrap_claimed',
      entityType: 'admin_users',
      entityId: userId,
      ipAddress: req.ip,
    });
    return userId;
  });

  try {
    const userId = tx();
    const token = signSessionToken({
      userId,
      email,
      roleType: 'admin',
      adminRole: 'super_admin',
      fullName,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: { id: userId, email, fullName, roleType: 'admin', adminRole: 'super_admin' },
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      res.status(409).json({ error: 'Admin account already exists' });
      return;
    }
    res.status(500).json({ error: 'Failed to initialize admin account' });
  }
});

// Login (supports candidates & admins, plus SUPER_ADMIN_PASSWORD env override)
app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const expectedPortal = req.body.portal as 'candidate' | 'admin' | undefined;

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Valid email and password are required' });
    return;
  }

  // Env-configured super admin override
  if (isEnvSuperAdminConfigured() && expectedPortal === 'admin') {
    const envEmail = (process.env.SUPER_ADMIN_EMAIL || 'admin@durrat-recruitment.sa').trim().toLowerCase();
    const envPass = process.env.SUPER_ADMIN_PASSWORD!;
    if (email === envEmail && password === envPass) {
      let user = db
        .prepare("SELECT id, email, full_name, role_type, is_active FROM users WHERE email = ? AND role_type = 'admin'")
        .get(email) as { id: number; email: string; full_name: string; role_type: 'admin'; is_active: number } | undefined;
      if (!user) {
        const uRes = db
          .prepare("INSERT INTO users (email, password_hash, role_type, full_name) VALUES (?, ?, 'admin', 'Super Admin')")
          .run(email, hashPassword(password));
        const uid = Number(uRes.lastInsertRowid);
        db.prepare("INSERT INTO admin_users (user_id, role, department) VALUES (?, 'super_admin', 'Management')").run(uid);
        user = { id: uid, email, full_name: 'Super Admin', role_type: 'admin', is_active: 1 };
      }
      const token = signSessionToken({
        userId: user.id,
        email: user.email,
        roleType: 'admin',
        adminRole: 'super_admin',
        fullName: user.full_name,
      });
      setSessionCookie(req, res, token);
      writeAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: 'super_admin',
        action: 'admin_login',
        entityType: 'users',
        entityId: user.id,
        ipAddress: req.ip,
      });
      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          roleType: 'admin',
          adminRole: 'super_admin',
        },
      });
      return;
    }
  }

  const user = db
    .prepare('SELECT id, email, password_hash, role_type, full_name, is_active FROM users WHERE email = ?')
    .get(email) as
    | {
        id: number;
        email: string;
        password_hash: string;
        role_type: 'candidate' | 'admin';
        full_name: string;
        is_active: number;
      }
    | undefined;

  if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  if (expectedPortal && user.role_type !== expectedPortal) {
    res.status(403).json({ error: 'Account does not belong to this portal' });
    return;
  }

  let adminRole: AdminRole | undefined;
  if (user.role_type === 'admin') {
    const adminRow = db
      .prepare('SELECT role FROM admin_users WHERE user_id = ?')
      .get(user.id) as { role: AdminRole } | undefined;
    if (!adminRow) {
      res.status(403).json({ error: 'Admin role missing' });
      return;
    }
    adminRole = adminRow.role;
    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: adminRole,
      action: 'admin_login',
      entityType: 'users',
      entityId: user.id,
      ipAddress: req.ip,
    });
  }

  const token = signSessionToken({
    userId: user.id,
    email: user.email,
    roleType: user.role_type,
    adminRole,
    fullName: user.full_name,
  });
  setSessionCookie(req, res, token);

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      roleType: user.role_type,
      adminRole,
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const session = extractSession(req);
  if (!session) {
    res.json({ user: null });
    return;
  }
  const user = db
    .prepare('SELECT id, email, role_type, full_name, is_active FROM users WHERE id = ?')
    .get(session.userId) as
    | { id: number; email: string; role_type: 'candidate' | 'admin'; full_name: string; is_active: number }
    | undefined;
  if (!user || !user.is_active) {
    res.json({ user: null });
    return;
  }
  let adminRole: AdminRole | undefined;
  if (user.role_type === 'admin') {
    const adminRow = db
      .prepare('SELECT role FROM admin_users WHERE user_id = ?')
      .get(user.id) as { role: AdminRole } | undefined;
    adminRole = adminRow?.role;
  }
  res.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      roleType: user.role_type,
      adminRole,
    },
  });
});

// Candidate Registration + Job Application (multipart with CV upload)
app.post('/api/candidates/register-and-apply', upload.single('cv'), (req, res) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = normalizePhone(String(req.body.phone || ''));
    const country = String(req.body.country || '').trim();
    const city = String(req.body.city || '').trim();
    const dateOfBirth = String(req.body.dateOfBirth || '').trim();
    const qualification = String(req.body.qualification || '').trim();
    const yearsExperience = Number(req.body.yearsExperience || 0);
    const jobPositionId = Number(req.body.jobPositionId);
    const password = String(req.body.password || '');
    const skills = String(req.body.skills || '').trim();
    const experienceSummary = String(req.body.experienceSummary || '').trim();
    const privacyConsent = req.body.privacyConsent === 'true' || req.body.privacyConsent === true;

    if (fullName.length < 3) {
      res.status(400).json({ error: 'الاسم الكامل مطلوب / Full name is required' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'البريد الإلكتروني غير صالح / Invalid email address' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'رقم الهاتف غير صالح / Invalid phone number' });
      return;
    }
    if (!country || !city || !dateOfBirth || !qualification) {
      res.status(400).json({ error: 'يرجى استكمال كافة البيانات الشخصية والتعليمية / Please complete all personal and educational fields' });
      return;
    }
    if (!Number.isFinite(yearsExperience) || yearsExperience < 0 || yearsExperience > 60) {
      res.status(400).json({ error: 'سنوات الخبرة غير صالحة / Invalid years of experience' });
      return;
    }
    if (!isValidPassword(password)) {
      res.status(400).json({ error: 'يجب أن تكون كلمة المرور 8 أحرف على الأقل / Password must be at least 8 characters' });
      return;
    }
    if (!privacyConsent) {
      res.status(400).json({ error: 'يجب الموافقة على سياسة الخصوصية ومعالجة البيانات / Privacy consent is required' });
      return;
    }

    const job = db
      .prepare('SELECT * FROM job_positions WHERE id = ? AND is_active = 1')
      .get(jobPositionId) as { id: number; title_ar: string; title_en: string } | undefined;
    if (!job) {
      res.status(404).json({ error: 'الوظيفة المطلوبة غير متاحة / Selected job is unavailable' });
      return;
    }

    // Duplicate email / phone check
    const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingEmail) {
      res.status(409).json({
        error: 'هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول لمتابعة طلباتك أو التقديم لوظيفة أخرى. / Email already registered. Please sign in to apply or track your application.',
      });
      return;
    }
    const existingPhone = db.prepare('SELECT id FROM candidates WHERE phone = ?').get(phone);
    if (existingPhone) {
      res.status(409).json({
        error: 'رقم الهاتف مسجل مسبقاً في النظام منعاً للتكرار. / This phone number is already associated with an existing candidate profile.',
      });
      return;
    }

    // Validate CV upload if provided (required in form)
    let storedCvName: string | null = null;
    let originalCvName: string | null = null;
    let cvMime = 'application/pdf';
    let cvSize = 0;

    if (!req.file) {
      res.status(400).json({ error: 'يرجى إرفاق السيرة الذاتية / Please upload your CV' });
      return;
    }
    const cvValidation = validateCvFileMeta(req.file.originalname, req.file.mimetype, req.file.size);
    if (!cvValidation.ok) {
      res.status(400).json({ error: `${cvValidation.reasonAr} / ${cvValidation.reasonEn}` });
      return;
    }
    const savedCv = savePrivateUpload(req.file, 'cv');
    storedCvName = savedCv.storedName;
    originalCvName = req.file.originalname;
    cvMime = req.file.mimetype;
    cvSize = req.file.size;

    const tx = db.transaction(() => {
      const passwordHash = hashPassword(password);
      const userRes = db
        .prepare("INSERT INTO users (email, password_hash, role_type, full_name) VALUES (?, ?, 'candidate', ?)")
        .run(email, passwordHash, fullName);
      const userId = Number(userRes.lastInsertRowid);

      const candRes = db
        .prepare(`
          INSERT INTO candidates (
            user_id, full_name, email, phone, country, city, date_of_birth,
            qualification, years_experience, skills, bio_experience, cv_path, cv_original_name, privacy_consent
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `)
        .run(
          userId,
          fullName,
          email,
          phone,
          country,
          city,
          dateOfBirth,
          qualification,
          yearsExperience,
          skills,
          experienceSummary,
          storedCvName,
          originalCvName
        );
      const candidateId = Number(candRes.lastInsertRowid);

      const seqRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 as next_seq FROM job_applications').get() as {
        next_seq: number;
      };
      const applicationNumber = generateApplicationNumber(new Date().getFullYear(), seqRow.next_seq);

      const personalSummary = `${fullName} · ${country} - ${city} · DOB: ${dateOfBirth}`;
      const educationSummary = qualification;

      const appRes = db
        .prepare(`
          INSERT INTO job_applications (
            application_number, candidate_id, job_position_id, status,
            personal_summary, education_summary, experience_summary, skills_summary,
            cv_path, cv_original_name, privacy_accepted
          ) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, 1)
        `)
        .run(
          applicationNumber,
          candidateId,
          job.id,
          personalSummary,
          educationSummary,
          experienceSummary || `${yearsExperience} years`,
          skills,
          storedCvName,
          originalCvName
        );
      const applicationId = Number(appRes.lastInsertRowid);

      if (storedCvName && originalCvName) {
        db.prepare(`
          INSERT INTO candidate_documents (
            application_id, candidate_id, document_type, file_path, original_name, mime_type, file_size, review_status
          ) VALUES (?, ?, 'cv', ?, ?, ?, ?, 'pending')
        `).run(applicationId, candidateId, storedCvName, originalCvName, cvMime, cvSize);
      }

      db.prepare(`
        INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
        VALUES (?, NULL, 'new', ?, 'Application submitted by candidate')
      `).run(applicationId, userId);

      return { userId, candidateId, applicationId, applicationNumber };
    });

    const created = tx();
    const token = signSessionToken({
      userId: created.userId,
      email,
      roleType: 'candidate',
      fullName,
    });
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      applicationNumber: created.applicationNumber,
      applicationId: created.applicationId,
      user: {
        id: created.userId,
        email,
        fullName,
        roleType: 'candidate',
      },
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to submit application',
    });
  }
});

// Logged-in candidate applies to another open position (duplicate guard per job)
app.post('/api/candidate/apply', requireAuth, upload.single('cv'), (req: AuthedRequest, res) => {
  const session = req.session!;
  if (session.roleType !== 'candidate') {
    res.status(403).json({ error: 'Candidate account required' });
    return;
  }

  const candidate = db
    .prepare('SELECT * FROM candidates WHERE user_id = ?')
    .get(session.userId) as
    | {
        id: number;
        full_name: string;
        country: string;
        city: string;
        date_of_birth: string;
        qualification: string;
        years_experience: number;
        skills: string;
        bio_experience: string;
        cv_path: string | null;
        cv_original_name: string | null;
      }
    | undefined;

  if (!candidate) {
    res.status(404).json({ error: 'Candidate profile not found' });
    return;
  }

  const jobPositionId = Number(req.body.jobPositionId);
  const experienceSummary = String(req.body.experienceSummary || candidate.bio_experience || '').trim();
  const skills = String(req.body.skills || candidate.skills || '').trim();
  const privacyConsent = req.body.privacyConsent === 'true' || req.body.privacyConsent === true;

  if (!privacyConsent) {
    res.status(400).json({ error: 'يجب الموافقة على سياسة الخصوصية / Privacy consent required' });
    return;
  }

  const job = db
    .prepare('SELECT * FROM job_positions WHERE id = ? AND is_active = 1')
    .get(jobPositionId) as { id: number } | undefined;
  if (!job) {
    res.status(404).json({ error: 'الوظيفة غير متاحة / Job unavailable' });
    return;
  }

  const duplicate = db
    .prepare("SELECT id, application_number FROM job_applications WHERE candidate_id = ? AND job_position_id = ? AND status != 'rejected'")
    .get(candidate.id, job.id) as { id: number; application_number: string } | undefined;
  if (duplicate) {
    res.status(409).json({
      error: `لديك طلب قائم بالفعل لهذه الوظيفة برقم ${duplicate.application_number} / You already have an active application (${duplicate.application_number}) for this position.`,
    });
    return;
  }

  let storedCvName = candidate.cv_path;
  let originalCvName = candidate.cv_original_name;
  let cvMime = 'application/pdf';
  let cvSize = 0;

  if (req.file) {
    const cvVal = validateCvFileMeta(req.file.originalname, req.file.mimetype, req.file.size);
    if (!cvVal.ok) {
      res.status(400).json({ error: `${cvVal.reasonAr} / ${cvVal.reasonEn}` });
      return;
    }
    const saved = savePrivateUpload(req.file, 'cv');
    storedCvName = saved.storedName;
    originalCvName = req.file.originalname;
    cvMime = req.file.mimetype;
    cvSize = req.file.size;
  }

  const seqRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 as next_seq FROM job_applications').get() as {
    next_seq: number;
  };
  const applicationNumber = generateApplicationNumber(new Date().getFullYear(), seqRow.next_seq);

  const tx = db.transaction(() => {
    const appRes = db
      .prepare(`
        INSERT INTO job_applications (
          application_number, candidate_id, job_position_id, status,
          personal_summary, education_summary, experience_summary, skills_summary,
          cv_path, cv_original_name, privacy_accepted
        ) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, 1)
      `)
      .run(
        applicationNumber,
        candidate.id,
        job.id,
        `${candidate.full_name} · ${candidate.country} - ${candidate.city} · DOB: ${candidate.date_of_birth}`,
        candidate.qualification,
        experienceSummary,
        skills,
        storedCvName,
        originalCvName
      );
    const applicationId = Number(appRes.lastInsertRowid);

    if (req.file && storedCvName && originalCvName) {
      db.prepare(`
        INSERT INTO candidate_documents (
          application_id, candidate_id, document_type, file_path, original_name, mime_type, file_size, review_status
        ) VALUES (?, ?, 'cv', ?, ?, ?, ?, 'pending')
      `).run(applicationId, candidate.id, storedCvName, originalCvName, cvMime, cvSize);
    }

    db.prepare(`
      INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
      VALUES (?, NULL, 'new', ?, 'Application submitted by candidate')
    `).run(applicationId, session.userId);

    return applicationId;
  });

  const applicationId = tx();
  res.status(201).json({ applicationId, applicationNumber });
});

// Candidate dashboard data
app.get('/api/candidate/applications', requireAuth, (req: AuthedRequest, res) => {
  const session = req.session!;
  if (session.roleType !== 'candidate') {
    res.status(403).json({ error: 'Candidate access only' });
    return;
  }

  const candidate = db
    .prepare('SELECT id, full_name, email, phone, country, city, date_of_birth, qualification, years_experience, skills FROM candidates WHERE user_id = ?')
    .get(session.userId) as { id: number } | undefined;

  if (!candidate) {
    res.status(404).json({ error: 'Candidate profile not found' });
    return;
  }

  const applications = db
    .prepare(`
      SELECT a.id, a.application_number, a.status, a.created_at, a.updated_at,
             a.onboarding_token_hash IS NOT NULL as has_onboarding,
             j.id as job_id, j.title_ar, j.title_en, j.salary_sar
      FROM job_applications a
      JOIN job_positions j ON j.id = a.job_position_id
      WHERE a.candidate_id = ?
      ORDER BY a.created_at DESC
    `)
    .all(candidate.id) as Array<Record<string, unknown> & { id: number }>;

  const enriched = applications.map((appRow) => {
    const history = db
      .prepare('SELECT id, from_status, to_status, note, created_at FROM application_status_history WHERE application_id = ? ORDER BY id ASC')
      .all(appRow.id);
    const docs = db
      .prepare('SELECT id, document_type, original_name, mime_type, file_size, review_status, reviewer_comment, uploaded_at FROM candidate_documents WHERE application_id = ? ORDER BY uploaded_at DESC')
      .all(appRow.id) as Array<Record<string, unknown> & { id: number }>;
    const visa = db
      .prepare('SELECT visa_status, process_start_date, visa_issue_date, expected_travel_date, employer_cost_compliance_confirmed FROM visa_applications WHERE application_id = ?')
      .get(appRow.id);

    return {
      ...appRow,
      history,
      documents: docs.map((d) => ({
        ...d,
        signedUrl: buildTempDocUrl(d.id, `user:${session.userId}`, req),
      })),
      visa: visa || null,
    };
  });

  res.json({ candidate, applications: enriched });
});

// Candidate generates/retrieves a short-lived personal onboarding token for their own approved application
app.post('/api/candidate/applications/:id/onboarding-link', requireAuth, (req: AuthedRequest, res) => {
  const session = req.session!;
  const appId = Number(req.params.id);
  const row = db
    .prepare(`
      SELECT a.id, a.status, c.user_id
      FROM job_applications a
      JOIN candidates c ON c.id = a.candidate_id
      WHERE a.id = ?
    `)
    .get(appId) as { id: number; status: string; user_id: number } | undefined;

  if (!row || row.user_id !== session.userId) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const allowedStatuses = new Set([
    'initially_approved',
    'awaiting_documents',
    'documents_uploaded',
    'documents_review',
    'documents_revision_needed',
    'documents_approved',
  ]);

  if (!allowedStatuses.has(row.status)) {
    res.status(400).json({ error: 'Onboarding document upload is only available after initial approval.' });
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();

  db.prepare(`
    UPDATE job_applications
    SET onboarding_token_hash = ?, onboarding_token_expires_at = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(tokenHash, expiresAt, row.id);

  res.json({
    token: rawToken,
    onboardingPath: `/onboarding/${rawToken}`,
  });
});

// Secure onboarding page lookup by personal token
app.get('/api/onboarding/:token', (req, res) => {
  const rawToken = String(req.params.token || '').trim();
  if (!rawToken) {
    res.status(400).json({ error: 'Invalid onboarding token' });
    return;
  }
  const tokenHash = hashToken(rawToken);

  const row = db
    .prepare(`
      SELECT a.id as application_id, a.application_number, a.status, a.onboarding_token_expires_at,
             c.id as candidate_id, c.full_name, c.email, c.phone, c.country, c.city,
             j.title_ar, j.title_en, j.salary_sar
      FROM job_applications a
      JOIN candidates c ON c.id = a.candidate_id
      JOIN job_positions j ON j.id = a.job_position_id
      WHERE a.onboarding_token_hash = ?
    `)
    .get(tokenHash) as
    | {
        application_id: number;
        application_number: string;
        status: string;
        onboarding_token_expires_at: string | null;
        candidate_id: number;
        full_name: string;
        email: string;
        phone: string;
        country: string;
        city: string;
        title_ar: string;
        title_en: string;
        salary_sar: number;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'الرابط غير صالح أو منتهي الصلاحية / Invalid or expired onboarding link' });
    return;
  }

  if (row.onboarding_token_expires_at && new Date(row.onboarding_token_expires_at).getTime() < Date.now()) {
    res.status(410).json({ error: 'انتهت صلاحية هذا الرابط الشخصي / This personal onboarding link has expired' });
    return;
  }

  const docs = db
    .prepare(`
      SELECT id, document_type, original_name, mime_type, file_size, review_status, reviewer_comment, uploaded_at
      FROM candidate_documents
      WHERE application_id = ? AND document_type IN ('passport', 'national_id_front', 'national_id_back')
      ORDER BY id DESC
    `)
    .all(row.application_id) as Array<Record<string, unknown> & { id: number; document_type: string }>;

  // Keep latest per document_type
  const latestByType: Record<string, unknown> = {};
  for (const doc of docs) {
    if (!latestByType[doc.document_type]) {
      latestByType[doc.document_type] = {
        ...doc,
        signedUrl: buildTempDocUrl(doc.id, `onb:${tokenHash}`, req),
      };
    }
  }

  res.json({
    application: {
      id: row.application_id,
      applicationNumber: row.application_number,
      status: row.status,
      candidateName: row.full_name,
      email: row.email,
      jobTitleAr: row.title_ar,
      jobTitleEn: row.title_en,
      salarySar: row.salary_sar,
    },
    documents: latestByType,
  });
});

// Upload a single onboarding document (passport / national_id_front / national_id_back)
app.post('/api/onboarding/:token/documents', upload.single('file'), (req, res) => {
  const rawToken = String(req.params.token || '').trim();
  const docType = String(req.body.documentType || '').trim();
  if (!['passport', 'national_id_front', 'national_id_back'].includes(docType)) {
    res.status(400).json({ error: 'Invalid document type' });
    return;
  }

  const tokenHash = hashToken(rawToken);
  const appRow = db
    .prepare(`
      SELECT id, candidate_id, status, onboarding_token_expires_at
      FROM job_applications
      WHERE onboarding_token_hash = ?
    `)
    .get(tokenHash) as
    | { id: number; candidate_id: number; status: string; onboarding_token_expires_at: string | null }
    | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Invalid onboarding link' });
    return;
  }
  if (appRow.onboarding_token_expires_at && new Date(appRow.onboarding_token_expires_at).getTime() < Date.now()) {
    res.status(410).json({ error: 'Onboarding link expired' });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: 'لم يتم إرفاق ملف / No file uploaded' });
    return;
  }

  const metaCheck = validateOnboardingFileMeta(req.file.originalname, req.file.mimetype, req.file.size);
  if (!metaCheck.ok) {
    res.status(400).json({ error: `${metaCheck.reasonAr} / ${metaCheck.reasonEn}` });
    return;
  }

  // Prevent replacing already-approved doc
  const existingApproved = db
    .prepare("SELECT id FROM candidate_documents WHERE application_id = ? AND document_type = ? AND review_status = 'approved'")
    .get(appRow.id, docType);
  if (existingApproved) {
    res.status(409).json({ error: 'تم اعتماد هذا المستند بالفعل ولا يمكن استبداله / This document is already approved' });
    return;
  }

  try {
    const saved = savePrivateUpload(req.file, docType);

    const tx = db.transaction(() => {
      // Delete previous unapproved versions of the same document type for cleanliness
      const prevRows = db
        .prepare("SELECT id, file_path FROM candidate_documents WHERE application_id = ? AND document_type = ? AND review_status != 'approved'")
        .all(appRow.id, docType) as Array<{ id: number; file_path: string }>;

      for (const prev of prevRows) {
        try {
          const oldPath = safeResolveStoragePath(PRIVATE_DOCS_DIR, prev.file_path);
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        } catch {
          // ignore cleanup failure
        }
        db.prepare('DELETE FROM candidate_documents WHERE id = ?').run(prev.id);
      }

      const ins = db
        .prepare(`
          INSERT INTO candidate_documents (
            application_id, candidate_id, document_type, file_path, original_name, mime_type, file_size, review_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        `)
        .run(
          appRow.id,
          appRow.candidate_id,
          docType,
          saved.storedName,
          req.file!.originalname,
          req.file!.mimetype,
          req.file!.size
        );

      return Number(ins.lastInsertRowid);
    });

    const docId = tx();
    res.status(201).json({
      id: docId,
      document_type: docType,
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
      review_status: 'pending',
      signedUrl: buildTempDocUrl(docId, `onb:${tokenHash}`, req),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to store document safely',
    });
  }
});

// Submit completed onboarding documents package -> transitions status to documents_uploaded & notifies admin
app.post('/api/onboarding/:token/submit', (req, res) => {
  const rawToken = String(req.params.token || '').trim();
  const tokenHash = hashToken(rawToken);
  const appRow = db
    .prepare('SELECT id, candidate_id, status FROM job_applications WHERE onboarding_token_hash = ?')
    .get(tokenHash) as { id: number; candidate_id: number; status: string } | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Invalid onboarding link' });
    return;
  }

  const uploadedTypes = db
    .prepare(`
      SELECT DISTINCT document_type
      FROM candidate_documents
      WHERE application_id = ? AND document_type IN ('passport', 'national_id_front', 'national_id_back')
    `)
    .all(appRow.id) as Array<{ document_type: string }>;

  const have = new Set(uploadedTypes.map((r) => r.document_type));
  const missing = ['passport', 'national_id_front', 'national_id_back'].filter((t) => !have.has(t));
  if (missing.length > 0) {
    res.status(400).json({
      error: 'يرجى رفع كافة المستندات الثلاثة المطلوبة قبل الإرسال النهائي / Please upload all 3 required documents before submitting.',
      missing,
    });
    return;
  }

  const tx = db.transaction(() => {
    db.prepare("UPDATE job_applications SET status = 'documents_uploaded', updated_at = datetime('now') WHERE id = ?").run(
      appRow.id
    );
    db.prepare(`
      INSERT INTO application_status_history (application_id, from_status, to_status, note)
      VALUES (?, ?, 'documents_uploaded', 'Candidate uploaded all required onboarding documents')
    `).run(appRow.id, appRow.status);
    writeAuditLog({
      actorRole: 'candidate',
      action: 'onboarding_documents_submitted',
      entityType: 'job_applications',
      entityId: appRow.id,
      ipAddress: req.ip,
    });
  });

  tx();
  res.json({ ok: true, status: 'documents_uploaded' });
});

// Protected temporary signed file stream (never public!)
app.get('/api/documents/file/:docId', (req, res) => {
  const docId = Number(req.params.docId);
  const token = String(req.query.token || '');
  const exp = Number(req.query.exp || 0);
  const scope = String(req.query.scope || '');

  if (!Number.isFinite(docId) || !token || !scope) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (!verifyDocumentAccessToken(docId, scope, token, exp)) {
    res.status(403).json({ error: 'Temporary document link expired or invalid' });
    return;
  }

  const doc = db
    .prepare(`
      SELECT d.id, d.file_path, d.original_name, d.mime_type, c.user_id as owner_user_id, a.onboarding_token_hash
      FROM candidate_documents d
      JOIN candidates c ON c.id = d.candidate_id
      JOIN job_applications a ON a.id = d.application_id
      WHERE d.id = ?
    `)
    .get(docId) as
    | {
        id: number;
        file_path: string;
        original_name: string;
        mime_type: string;
        owner_user_id: number;
        onboarding_token_hash: string | null;
      }
    | undefined;

  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  // Verify scope legitimacy
  if (scope.startsWith('admin:')) {
    const session = extractSession(req);
    if (!session || session.roleType !== 'admin') {
      res.status(401).json({ error: 'Admin session required' });
      return;
    }
  } else if (scope.startsWith('user:')) {
    const session = extractSession(req);
    if (!session || session.userId !== doc.owner_user_id) {
      res.status(403).json({ error: 'Owner session required' });
      return;
    }
  } else if (scope.startsWith('onb:')) {
    const expectedHash = scope.slice(4);
    if (!doc.onboarding_token_hash || doc.onboarding_token_hash !== expectedHash) {
      res.status(403).json({ error: 'Onboarding token mismatch' });
      return;
    }
  } else {
    res.status(403).json({ error: 'Invalid document access scope' });
    return;
  }

  try {
    const fullPath = safeResolveStoragePath(PRIVATE_DOCS_DIR, doc.file_path);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Stored file not found' });
      return;
    }
    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(doc.original_name)}`);
    fs.createReadStream(fullPath).pipe(res);
  } catch {
    res.status(403).json({ error: 'Invalid file path' });
  }
});

// ================= ADMIN ROUTES =================

app.get('/api/admin/dashboard', requireAdminPermission('view_dashboard'), (_req, res) => {
  const totalRow = db.prepare('SELECT COUNT(*) as cnt FROM job_applications').get() as { cnt: number };
  const statusRows = db
    .prepare('SELECT status, COUNT(*) as cnt FROM job_applications GROUP BY status')
    .all() as Array<{ status: string; cnt: number }>;

  const byStatus: Record<string, number> = {};
  for (const r of statusRows) {
    byStatus[r.status] = r.cnt;
  }

  const byJob = db
    .prepare(`
      SELECT j.id, j.title_ar, j.title_en, j.salary_sar, COUNT(a.id) as application_count
      FROM job_positions j
      LEFT JOIN job_applications a ON a.job_position_id = j.id
      GROUP BY j.id
      ORDER BY j.id ASC
    `)
    .all();

  const recentEmails = db
    .prepare(`
      SELECT e.id, e.application_id, e.recipient_email, e.subject, e.status, e.error_message, e.sent_at, e.created_at,
             a.application_number
      FROM email_notifications e
      JOIN job_applications a ON a.id = e.application_id
      ORDER BY e.id DESC
      LIMIT 15
    `)
    .all();

  const completedFilesCount = (
    db
      .prepare(`
        SELECT COUNT(*) as cnt FROM job_applications
        WHERE status IN ('documents_uploaded', 'documents_review', 'documents_approved', 'visa_processing', 'visa_issued', 'awaiting_travel', 'hired')
      `)
      .get() as { cnt: number }
  ).cnt;

  res.json({
    metrics: {
      totalApplicants: totalRow.cnt,
      newApplications: byStatus.new || 0,
      underReview: byStatus.under_review || 0,
      approved: (byStatus.initially_approved || 0) + (byStatus.documents_approved || 0) + (byStatus.hired || 0),
      rejected: byStatus.rejected || 0,
      awaitingDocuments: (byStatus.initially_approved || 0) + (byStatus.awaiting_documents || 0) + (byStatus.documents_revision_needed || 0),
      completedFiles: completedFilesCount,
    },
    byStatus,
    byJob,
    recentEmails,
  });
});

app.get('/api/admin/applications', requireAdminPermission('view_applications'), (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || '').trim();
  const jobId = req.query.jobId ? Number(req.query.jobId) : null;

  const where: string[] = [];
  const params: unknown[] = [];

  if (search) {
    where.push('(c.full_name LIKE ? OR c.email LIKE ? OR a.application_number LIKE ? OR c.phone LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (status && status !== 'all') {
    where.push('a.status = ?');
    params.push(status);
  }
  if (jobId && Number.isFinite(jobId)) {
    where.push('a.job_position_id = ?');
    params.push(jobId);
  }

  const sql = `
    SELECT a.id, a.application_number, a.status, a.created_at, a.updated_at,
           c.id as candidate_id, c.full_name, c.email, c.phone, c.country, c.city, c.years_experience, c.qualification,
           j.id as job_id, j.title_ar, j.title_en, j.salary_sar,
           (SELECT COUNT(*) FROM candidate_documents d WHERE d.application_id = a.id AND d.document_type IN ('passport', 'national_id_front', 'national_id_back')) as onboarding_docs_count
    FROM job_applications a
    JOIN candidates c ON c.id = a.candidate_id
    JOIN job_positions j ON j.id = a.job_position_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY a.created_at DESC
  `;

  const applications = db.prepare(sql).all(...params);
  res.json({ applications });
});

app.get('/api/admin/applications/:id', requireAdminPermission('view_applications'), (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const appRow = db
    .prepare(`
      SELECT a.*, c.full_name, c.email, c.phone, c.country, c.city, c.date_of_birth,
             c.qualification, c.years_experience, c.skills, c.bio_experience,
             j.title_ar, j.title_en, j.salary_sar
      FROM job_applications a
      JOIN candidates c ON c.id = a.candidate_id
      JOIN job_positions j ON j.id = a.job_position_id
      WHERE a.id = ?
    `)
    .get(appId) as Record<string, unknown> | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const docs = db
    .prepare(`
      SELECT d.*, u.full_name as reviewer_name
      FROM candidate_documents d
      LEFT JOIN users u ON u.id = d.reviewed_by
      WHERE d.application_id = ?
      ORDER BY d.uploaded_at DESC
    `)
    .all(appId) as Array<Record<string, unknown> & { id: number }>;

  const notes = db
    .prepare(`
      SELECT n.*, u.full_name as author_name, a.role as author_role
      FROM recruitment_notes n
      JOIN users u ON u.id = n.author_user_id
      LEFT JOIN admin_users a ON a.user_id = u.id
      WHERE n.application_id = ?
      ORDER BY n.created_at DESC
    `)
    .all(appId);

  const history = db
    .prepare(`
      SELECT h.*, u.full_name as changed_by_name
      FROM application_status_history h
      LEFT JOIN users u ON u.id = h.changed_by_user_id
      WHERE h.application_id = ?
      ORDER BY h.id ASC
    `)
    .all(appId);

  const emails = db
    .prepare('SELECT * FROM email_notifications WHERE application_id = ? ORDER BY id DESC')
    .all(appId);

  const visa = db.prepare('SELECT * FROM visa_applications WHERE application_id = ?').get(appId);

  const adminScope = `admin:${req.session!.userId}`;
  res.json({
    application: {
      ...appRow,
      onboarding_token_hash: undefined,
    },
    documents: docs.map((d) => ({
      ...d,
      signedUrl: buildTempDocUrl(d.id, adminScope, req),
      downloadUrl: `${buildTempDocUrl(d.id, adminScope, req)}&download=1`,
    })),
    notes,
    history,
    emails,
    visa: visa || null,
  });
});

// Approve application -> status = initially_approved, secure personal token, send real SMTP email
app.post('/api/admin/applications/:id/approve', requireAdminPermission('approve_or_reject_application'), async (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const session = req.session!;

  const appRow = db
    .prepare(`
      SELECT a.id, a.application_number, a.status, c.full_name, c.email,
             j.title_ar, j.title_en, j.salary_sar
      FROM job_applications a
      JOIN candidates c ON c.id = a.candidate_id
      JOIN job_positions j ON j.id = a.job_position_id
      WHERE a.id = ?
    `)
    .get(appId) as
    | {
        id: number;
        application_number: string;
        status: string;
        full_name: string;
        email: string;
        title_ar: string;
        title_en: string;
        salary_sar: number;
      }
    | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
  const onboardingUrl = `${getRequestOriginBase(req)}/onboarding/${rawToken}`;

  db.transaction(() => {
    db.prepare(`
      UPDATE job_applications
      SET status = 'initially_approved',
          onboarding_token_hash = ?,
          onboarding_token_expires_at = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(tokenHash, expiresAt, appRow.id);

    db.prepare(`
      INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
      VALUES (?, ?, 'initially_approved', ?, 'Initial approval granted by recruitment administration')
    `).run(appRow.id, appRow.status, session.userId);

    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'application_initial_approval',
      entityType: 'job_applications',
      entityId: appRow.id,
      metadata: { applicationNumber: appRow.application_number },
      ipAddress: req.ip,
    });
  })();

  const emailContent = buildApprovalEmailContent({
    candidateName: appRow.full_name,
    jobTitleAr: appRow.title_ar,
    jobTitleEn: appRow.title_en,
    salarySar: appRow.salary_sar,
    applicationNumber: appRow.application_number,
    onboardingUrl,
  });

  const emailResult = await sendRecruitmentEmail({
    applicationId: appRow.id,
    to: appRow.email,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
    notificationType: 'initial_approval',
  });

  res.json({
    ok: true,
    status: 'initially_approved',
    onboardingUrl,
    emailResult,
  });
});

app.post('/api/admin/applications/:id/reject', requireAdminPermission('approve_or_reject_application'), (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const reason = String(req.body.reason || '').trim();
  const session = req.session!;

  const appRow = db.prepare('SELECT id, status, application_number FROM job_applications WHERE id = ?').get(appId) as
    | { id: number; status: string; application_number: string }
    | undefined;
  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  db.transaction(() => {
    db.prepare("UPDATE job_applications SET status = 'rejected', updated_at = datetime('now') WHERE id = ?").run(appId);
    db.prepare(`
      INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
      VALUES (?, ?, 'rejected', ?, ?)
    `).run(appId, appRow.status, session.userId, reason || 'Application rejected');
    if (reason) {
      db.prepare('INSERT INTO recruitment_notes (application_id, author_user_id, note_text, is_internal) VALUES (?, ?, ?, 1)').run(
        appId,
        session.userId,
        reason
      );
    }
    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'application_rejected',
      entityType: 'job_applications',
      entityId: appId,
      metadata: { applicationNumber: appRow.application_number, reason },
      ipAddress: req.ip,
    });
  })();

  res.json({ ok: true, status: 'rejected' });
});

app.patch('/api/admin/applications/:id/status', requireAdminPermission('change_application_status'), (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const nextStatus = String(req.body.status || '').trim();
  const note = String(req.body.note || '').trim();
  const session = req.session!;

  if (!VALID_STATUS_SET.has(nextStatus)) {
    res.status(400).json({ error: 'Invalid application status' });
    return;
  }

  const appRow = db.prepare('SELECT id, status, application_number FROM job_applications WHERE id = ?').get(appId) as
    | { id: number; status: string; application_number: string }
    | undefined;
  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  db.transaction(() => {
    db.prepare("UPDATE job_applications SET status = ?, updated_at = datetime('now') WHERE id = ?").run(nextStatus, appId);
    db.prepare(`
      INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
      VALUES (?, ?, ?, ?, ?)
    `).run(appId, appRow.status, nextStatus, session.userId, note || `Status changed to ${nextStatus}`);
    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'application_status_changed',
      entityType: 'job_applications',
      entityId: appId,
      metadata: { from: appRow.status, to: nextStatus, note },
      ipAddress: req.ip,
    });
  })();

  res.json({ ok: true, status: nextStatus });
});

app.post('/api/admin/applications/:id/notes', requireAdminPermission('add_notes'), (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const noteText = String(req.body.noteText || '').trim();
  const session = req.session!;

  if (!noteText) {
    res.status(400).json({ error: 'Note text is required' });
    return;
  }

  const appExists = db.prepare('SELECT id FROM job_applications WHERE id = ?').get(appId);
  if (!appExists) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const ins = db
    .prepare('INSERT INTO recruitment_notes (application_id, author_user_id, note_text, is_internal) VALUES (?, ?, ?, 1)')
    .run(appId, session.userId, noteText);

  writeAuditLog({
    actorUserId: session.userId,
    actorEmail: session.email,
    actorRole: session.adminRole,
    action: 'recruitment_note_added',
    entityType: 'recruitment_notes',
    entityId: Number(ins.lastInsertRowid),
    metadata: { applicationId: appId },
    ipAddress: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(ins.lastInsertRowid) });
});

// Resend approval email with fresh personal link
app.post('/api/admin/applications/:id/resend-email', requireAdminPermission('approve_or_reject_application'), async (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const session = req.session!;

  const appRow = db
    .prepare(`
      SELECT a.id, a.application_number, c.full_name, c.email, j.title_ar, j.title_en, j.salary_sar
      FROM job_applications a
      JOIN candidates c ON c.id = a.candidate_id
      JOIN job_positions j ON j.id = a.job_position_id
      WHERE a.id = ?
    `)
    .get(appId) as
    | {
        id: number;
        application_number: string;
        full_name: string;
        email: string;
        title_ar: string;
        title_en: string;
        salary_sar: number;
      }
    | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
  const onboardingUrl = `${getRequestOriginBase(req)}/onboarding/${rawToken}`;

  db.prepare(`
    UPDATE job_applications
    SET onboarding_token_hash = ?, onboarding_token_expires_at = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(tokenHash, expiresAt, appRow.id);

  const emailContent = buildApprovalEmailContent({
    candidateName: appRow.full_name,
    jobTitleAr: appRow.title_ar,
    jobTitleEn: appRow.title_en,
    salarySar: appRow.salary_sar,
    applicationNumber: appRow.application_number,
    onboardingUrl,
  });

  const emailResult = await sendRecruitmentEmail({
    applicationId: appRow.id,
    to: appRow.email,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
    notificationType: 'initial_approval_resend',
  });

  writeAuditLog({
    actorUserId: session.userId,
    actorEmail: session.email,
    actorRole: session.adminRole,
    action: 'approval_email_resent',
    entityType: 'job_applications',
    entityId: appRow.id,
    metadata: { status: emailResult.status },
    ipAddress: req.ip,
  });

  res.json({ ok: true, onboardingUrl, emailResult });
});

// Document review queue & individual document approve/request revision
app.patch('/api/admin/documents/:docId/review', requireAdminPermission('review_documents'), (req: AuthedRequest, res) => {
  const docId = Number(req.params.docId);
  const reviewStatus = String(req.body.reviewStatus || '').trim();
  const comment = String(req.body.comment || '').trim();
  const session = req.session!;

  if (!['approved', 'revision_needed'].includes(reviewStatus)) {
    res.status(400).json({ error: 'Invalid review status' });
    return;
  }

  const doc = db
    .prepare('SELECT id, application_id, document_type FROM candidate_documents WHERE id = ?')
    .get(docId) as { id: number; application_id: number; document_type: string } | undefined;

  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const newAppStatus = db.transaction(() => {
    db.prepare(`
      UPDATE candidate_documents
      SET review_status = ?, reviewer_comment = ?, reviewed_by = ?, reviewed_at = datetime('now')
      WHERE id = ?
    `).run(reviewStatus, comment, session.userId, doc.id);

    const reqDocs = db
      .prepare(`
        SELECT document_type, review_status
        FROM candidate_documents
        WHERE application_id = ? AND document_type IN ('passport', 'national_id_front', 'national_id_back')
      `)
      .all(doc.application_id) as Array<{ document_type: string; review_status: string }>;

    const appCurrent = db
      .prepare('SELECT status FROM job_applications WHERE id = ?')
      .get(doc.application_id) as { status: string };

    let nextAppStatus = appCurrent.status;
    if (reviewStatus === 'revision_needed') {
      nextAppStatus = 'documents_revision_needed';
    } else if (
      ['passport', 'national_id_front', 'national_id_back'].every((t) =>
        reqDocs.some((d) => d.document_type === t && d.review_status === 'approved')
      )
    ) {
      nextAppStatus = 'documents_approved';
    } else {
      nextAppStatus = 'documents_review';
    }

    if (nextAppStatus !== appCurrent.status) {
      db.prepare("UPDATE job_applications SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextAppStatus,
        doc.application_id
      );
      db.prepare(`
        INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        doc.application_id,
        appCurrent.status,
        nextAppStatus,
        session.userId,
        comment || `Document ${doc.document_type} marked ${reviewStatus}`
      );
    }

    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: `document_${reviewStatus}`,
      entityType: 'candidate_documents',
      entityId: doc.id,
      metadata: { applicationId: doc.application_id, documentType: doc.document_type, comment },
      ipAddress: req.ip,
    });

    return nextAppStatus;
  })();

  res.json({ ok: true, applicationStatus: newAppStatus });
});

// ================= VISA MANAGEMENT ROUTES =================

app.get('/api/admin/visas', requireAdminPermission('manage_visas'), (req: AuthedRequest, res) => {
  const adminScope = `admin:${req.session!.userId}`;
  const rows = db
    .prepare(`
      SELECT a.id as application_id, a.application_number, a.status as application_status,
             c.full_name, c.email, c.phone, c.country,
             j.title_ar, j.title_en, j.salary_sar,
             v.id as visa_id, v.passport_number, v.visa_status, v.process_start_date,
             v.visa_issue_date, v.expected_travel_date, v.notes, v.employer_cost_compliance_confirmed, v.updated_at as visa_updated_at
      FROM job_applications a
      JOIN candidates c ON c.id = a.candidate_id
      JOIN job_positions j ON j.id = a.job_position_id
      LEFT JOIN visa_applications v ON v.application_id = a.id
      WHERE a.status IN ('documents_approved', 'visa_processing', 'visa_issued', 'awaiting_travel', 'hired')
         OR v.id IS NOT NULL
      ORDER BY a.updated_at DESC
    `)
    .all() as Array<Record<string, unknown> & { application_id: number }>;

  const enriched = rows.map((row) => {
    const visaDocs = db
      .prepare("SELECT id, document_type, original_name, mime_type, uploaded_at FROM candidate_documents WHERE application_id = ? AND document_type IN ('passport', 'visa_doc') ORDER BY uploaded_at DESC")
      .all(row.application_id) as Array<Record<string, unknown> & { id: number }>;
    return {
      ...row,
      documents: visaDocs.map((d) => ({
        ...d,
        signedUrl: buildTempDocUrl(d.id, adminScope, req),
      })),
    };
  });

  res.json({ visas: enriched });
});

app.put('/api/admin/visas/:applicationId', requireAdminPermission('manage_visas'), (req: AuthedRequest, res) => {
  const applicationId = Number(req.params.applicationId);
  const session = req.session!;
  const passportNumber = String(req.body.passportNumber || '').trim();
  const visaStatus = String(req.body.visaStatus || 'not_started').trim();
  const processStartDate = String(req.body.processStartDate || '').trim() || null;
  const visaIssueDate = String(req.body.visaIssueDate || '').trim() || null;
  const expectedTravelDate = String(req.body.expectedTravelDate || '').trim() || null;
  const notes = String(req.body.notes || '').trim();

  const appRow = db
    .prepare('SELECT id, status FROM job_applications WHERE id = ?')
    .get(applicationId) as { id: number; status: string } | undefined;
  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  db.transaction(() => {
    db.prepare(`
      INSERT INTO visa_applications (
        application_id, passport_number, visa_status, process_start_date,
        visa_issue_date, expected_travel_date, notes, employer_cost_compliance_confirmed, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now'))
      ON CONFLICT(application_id) DO UPDATE SET
        passport_number = excluded.passport_number,
        visa_status = excluded.visa_status,
        process_start_date = excluded.process_start_date,
        visa_issue_date = excluded.visa_issue_date,
        expected_travel_date = excluded.expected_travel_date,
        notes = excluded.notes,
        employer_cost_compliance_confirmed = 1,
        updated_by = excluded.updated_by,
        updated_at = datetime('now')
    `).run(applicationId, passportNumber, visaStatus, processStartDate, visaIssueDate, expectedTravelDate, notes, session.userId);

    // Sync lifecycle status automatically for key visa milestones
    let nextAppStatus = appRow.status;
    if (['medical_check', 'wakala_issued', 'embassy_processing'].includes(visaStatus)) {
      nextAppStatus = 'visa_processing';
    } else if (visaStatus === 'visa_issued') {
      nextAppStatus = 'visa_issued';
    } else if (visaStatus === 'ticket_booked') {
      nextAppStatus = 'awaiting_travel';
    } else if (visaStatus === 'arrived') {
      nextAppStatus = 'hired';
    }

    if (nextAppStatus !== appRow.status) {
      db.prepare("UPDATE job_applications SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextAppStatus,
        applicationId
      );
      db.prepare(`
        INSERT INTO application_status_history (application_id, from_status, to_status, changed_by_user_id, note)
        VALUES (?, ?, ?, ?, ?)
      `).run(applicationId, appRow.status, nextAppStatus, session.userId, `Visa workflow updated: ${visaStatus}`);
    }

    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'visa_record_updated',
      entityType: 'visa_applications',
      entityId: applicationId,
      metadata: { visaStatus, passportNumber },
      ipAddress: req.ip,
    });
  })();

  res.json({ ok: true });
});

app.post('/api/admin/visas/:applicationId/documents', requireAdminPermission('manage_visas'), upload.single('file'), (req: AuthedRequest, res) => {
  const applicationId = Number(req.params.applicationId);
  const session = req.session!;
  const appRow = db
    .prepare('SELECT id, candidate_id FROM job_applications WHERE id = ?')
    .get(applicationId) as { id: number; candidate_id: number } | undefined;
  if (!appRow || !req.file) {
    res.status(400).json({ error: 'Application and file required' });
    return;
  }

  const check = validateOnboardingFileMeta(req.file.originalname, req.file.mimetype, req.file.size);
  if (!check.ok) {
    res.status(400).json({ error: `${check.reasonAr} / ${check.reasonEn}` });
    return;
  }

  try {
    const saved = savePrivateUpload(req.file, 'visa');
    const ins = db
      .prepare(`
        INSERT INTO candidate_documents (
          application_id, candidate_id, document_type, file_path, original_name, mime_type, file_size, review_status, reviewed_by, reviewed_at
        ) VALUES (?, ?, 'visa_doc', ?, ?, ?, ?, 'approved', ?, datetime('now'))
      `)
      .run(
        appRow.id,
        appRow.candidate_id,
        saved.storedName,
        req.file.originalname,
        req.file.mimetype,
        req.file.size,
        session.userId
      );

    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'visa_document_uploaded',
      entityType: 'candidate_documents',
      entityId: Number(ins.lastInsertRowid),
      metadata: { applicationId },
      ipAddress: req.ip,
    });

    res.status(201).json({ ok: true, id: Number(ins.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
  }
});

// ================= JOBS CRUD ROUTES =================

app.get('/api/admin/jobs', requireAdminPermission('view_dashboard'), (_req, res) => {
  const jobs = db.prepare('SELECT * FROM job_positions ORDER BY id ASC').all();
  res.json({ jobs });
});

app.post('/api/admin/jobs', requireAdminPermission('manage_jobs'), (req: AuthedRequest, res) => {
  const session = req.session!;
  const titleAr = String(req.body.title_ar || '').trim();
  const titleEn = String(req.body.title_en || '').trim();
  const salarySar = Number(req.body.salary_sar || 0);
  if (!titleAr || !titleEn || !Number.isFinite(salarySar) || salarySar <= 0) {
    res.status(400).json({ error: 'Arabic title, English title, and positive SAR salary are required' });
    return;
  }

  const slug =
    titleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Date.now().toString(36);

  const ins = db
    .prepare(`
      INSERT INTO job_positions (
        slug, title_ar, title_en, salary_sar,
        description_ar, description_en,
        responsibilities_ar, responsibilities_en,
        qualifications_ar, qualifications_en,
        experience_years, skills_ar, skills_en,
        conditions_ar, conditions_en, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      slug,
      titleAr,
      titleEn,
      salarySar,
      String(req.body.description_ar || ''),
      String(req.body.description_en || ''),
      String(req.body.responsibilities_ar || ''),
      String(req.body.responsibilities_en || ''),
      String(req.body.qualifications_ar || ''),
      String(req.body.qualifications_en || ''),
      Number(req.body.experience_years || 0),
      String(req.body.skills_ar || ''),
      String(req.body.skills_en || ''),
      String(req.body.conditions_ar || ''),
      String(req.body.conditions_en || ''),
      req.body.is_active === false ? 0 : 1
    );

  writeAuditLog({
    actorUserId: session.userId,
    actorEmail: session.email,
    actorRole: session.adminRole,
    action: 'job_created',
    entityType: 'job_positions',
    entityId: Number(ins.lastInsertRowid),
    metadata: { titleEn, salarySar },
    ipAddress: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(ins.lastInsertRowid) });
});

app.put('/api/admin/jobs/:id', requireAdminPermission('manage_jobs'), (req: AuthedRequest, res) => {
  const jobId = Number(req.params.id);
  const session = req.session!;
  const existing = db.prepare('SELECT id FROM job_positions WHERE id = ?').get(jobId);
  if (!existing) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }

  const salarySar = Number(req.body.salary_sar);
  if (!Number.isFinite(salarySar) || salarySar <= 0) {
    res.status(400).json({ error: 'Valid positive salary required' });
    return;
  }

  db.prepare(`
    UPDATE job_positions SET
      title_ar = ?, title_en = ?, salary_sar = ?,
      description_ar = ?, description_en = ?,
      responsibilities_ar = ?, responsibilities_en = ?,
      qualifications_ar = ?, qualifications_en = ?,
      experience_years = ?, skills_ar = ?, skills_en = ?,
      conditions_ar = ?, conditions_en = ?, is_active = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(req.body.title_ar || ''),
    String(req.body.title_en || ''),
    salarySar,
    String(req.body.description_ar || ''),
    String(req.body.description_en || ''),
    String(req.body.responsibilities_ar || ''),
    String(req.body.responsibilities_en || ''),
    String(req.body.qualifications_ar || ''),
    String(req.body.qualifications_en || ''),
    Number(req.body.experience_years || 0),
    String(req.body.skills_ar || ''),
    String(req.body.skills_en || ''),
    String(req.body.conditions_ar || ''),
    String(req.body.conditions_en || ''),
    req.body.is_active ? 1 : 0,
    jobId
  );

  writeAuditLog({
    actorUserId: session.userId,
    actorEmail: session.email,
    actorRole: session.adminRole,
    action: 'job_updated',
    entityType: 'job_positions',
    entityId: jobId,
    metadata: { salarySar },
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});

app.delete('/api/admin/jobs/:id', requireAdminPermission('manage_jobs'), (req: AuthedRequest, res) => {
  const jobId = Number(req.params.id);
  const session = req.session!;
  const used = db
    .prepare('SELECT COUNT(*) as cnt FROM job_applications WHERE job_position_id = ?')
    .get(jobId) as { cnt: number };

  if (used.cnt > 0) {
    db.prepare("UPDATE job_positions SET is_active = 0, updated_at = datetime('now') WHERE id = ?").run(jobId);
  } else {
    db.prepare('DELETE FROM job_positions WHERE id = ?').run(jobId);
  }

  writeAuditLog({
    actorUserId: session.userId,
    actorEmail: session.email,
    actorRole: session.adminRole,
    action: used.cnt > 0 ? 'job_deactivated' : 'job_deleted',
    entityType: 'job_positions',
    entityId: jobId,
    ipAddress: req.ip,
  });

  res.json({ ok: true, archived: used.cnt > 0 });
});

// ================= ADMIN USERS & RBAC =================

app.get('/api/admin/users', requireAdminPermission('manage_admin_users'), (_req, res) => {
  const users = db
    .prepare(`
      SELECT a.id, a.user_id, a.role, a.department, a.created_at,
             u.email, u.full_name, u.is_active
      FROM admin_users a
      JOIN users u ON u.id = a.user_id
      ORDER BY a.id ASC
    `)
    .all();
  res.json({ users });
});

app.post('/api/admin/users', requireAdminPermission('manage_admin_users'), (req: AuthedRequest, res) => {
  const session = req.session!;
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const role = String(req.body.role || 'document_reviewer') as AdminRole;
  const department = String(req.body.department || 'Human Resources').trim();

  if (!fullName || !isValidEmail(email) || !isValidPassword(password)) {
    res.status(400).json({ error: 'Valid name, email, and 8+ character password are required' });
    return;
  }
  if (!['super_admin', 'recruitment_manager', 'document_reviewer'].includes(role)) {
    res.status(400).json({ error: 'Invalid admin role' });
    return;
  }
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) {
    res.status(409).json({ error: 'Email already exists' });
    return;
  }

  const userId = db.transaction(() => {
    const uRes = db
      .prepare("INSERT INTO users (email, password_hash, role_type, full_name) VALUES (?, ?, 'admin', ?)")
      .run(email, hashPassword(password), fullName);
    const uid = Number(uRes.lastInsertRowid);
    db.prepare('INSERT INTO admin_users (user_id, role, department, created_by) VALUES (?, ?, ?, ?)').run(
      uid,
      role,
      department,
      session.userId
    );
    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'admin_user_created',
      entityType: 'admin_users',
      entityId: uid,
      metadata: { email, role },
      ipAddress: req.ip,
    });
    return uid;
  })();

  res.status(201).json({ ok: true, userId });
});

app.patch('/api/admin/users/:userId', requireAdminPermission('manage_admin_users'), (req: AuthedRequest, res) => {
  const targetUserId = Number(req.params.userId);
  const session = req.session!;
  const role = req.body.role as AdminRole | undefined;
  const isActive = req.body.isActive;

  if (role && !['super_admin', 'recruitment_manager', 'document_reviewer'].includes(role)) {
    res.status(400).json({ error: 'Invalid role' });
    return;
  }
  if (targetUserId === session.userId && isActive === false) {
    res.status(400).json({ error: 'Cannot deactivate your own active account' });
    return;
  }

  db.transaction(() => {
    if (role) {
      db.prepare('UPDATE admin_users SET role = ? WHERE user_id = ?').run(role, targetUserId);
    }
    if (typeof isActive === 'boolean') {
      db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(
        isActive ? 1 : 0,
        targetUserId
      );
    }
    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'admin_user_updated',
      entityType: 'admin_users',
      entityId: targetUserId,
      metadata: { role, isActive },
      ipAddress: req.ip,
    });
  })();

  res.json({ ok: true });
});

// ================= SETTINGS, AUDIT LOGS & DB BACKUP =================

app.get('/api/admin/settings', requireAdminPermission('manage_settings'), (_req, res) => {
  const smtp = getEffectiveSmtpConfig();
  res.json({
    smtp: {
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      user: smtp.user,
      from: smtp.from,
      hasPassword: Boolean(smtp.pass),
      source: smtp.source,
    },
  });
});

app.put('/api/admin/settings/smtp', requireAdminPermission('manage_settings'), (req: AuthedRequest, res) => {
  const session = req.session!;
  const host = String(req.body.host || '').trim();
  const port = Number(req.body.port || 587);
  const secure = Boolean(req.body.secure);
  const user = String(req.body.user || '').trim();
  const pass = String(req.body.pass || '');
  const from = String(req.body.from || user).trim();

  if (!host || !user) {
    res.status(400).json({ error: 'SMTP host and username are required' });
    return;
  }

  saveDbSmtpConfig({ host, port, secure, user, pass, from }, session.userId);
  writeAuditLog({
    actorUserId: session.userId,
    actorEmail: session.email,
    actorRole: session.adminRole,
    action: 'smtp_settings_updated',
    entityType: 'system_settings',
    entityId: 'smtp_config',
    metadata: { host, port, secure, user },
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});

app.post('/api/admin/settings/test-smtp', requireAdminPermission('manage_settings'), async (_req, res) => {
  const result = await verifySmtpConnection();
  res.json(result);
});

app.get('/api/admin/audit-logs', requireAdminPermission('view_audit_logs'), (_req, res) => {
  const logs = db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150')
    .all();
  res.json({ logs });
});

app.post('/api/admin/backup', requireAdminPermission('download_db_backup'), async (req: AuthedRequest, res) => {
  const session = req.session!;
  const fileName = `recruitment_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  const backupPath = safeResolveStoragePath(PRIVATE_BACKUPS_DIR, fileName);

  try {
    await db.backup(backupPath);
    writeAuditLog({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.adminRole,
      action: 'database_backup_created',
      entityType: 'database',
      entityId: fileName,
      ipAddress: req.ip,
    });
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    fs.createReadStream(backupPath).pipe(res);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Backup failed' });
  }
});

// ================= VITE / STATIC FRONTEND =================

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Recruitment Portal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
