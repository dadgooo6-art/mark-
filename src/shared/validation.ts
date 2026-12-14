export const ALLOWED_DOCUMENT_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.pdf']);
export const ALLOWED_DOCUMENT_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

export const ALLOWED_CV_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png']);
export const ALLOWED_CV_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, '').trim();
}

export function isValidPhone(phone: string): boolean {
  const normalized = normalizePhone(phone);
  return /^\+?[0-9]{8,16}$/.test(normalized);
}

export function isValidPassword(password: string): boolean {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

export function validateOnboardingFileMeta(
  filename: string,
  mimeType: string,
  sizeBytes: number
): { ok: true } | { ok: false; reasonAr: string; reasonEn: string } {
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';
  if (!ALLOWED_DOCUMENT_EXTENSIONS.has(ext) || !ALLOWED_DOCUMENT_MIMES.has(mimeType.toLowerCase())) {
    return {
      ok: false,
      reasonAr: 'يسمح فقط برفع ملفات بصيغة JPG أو JPEG أو PNG أو PDF.',
      reasonEn: 'Only JPG, JPEG, PNG, or PDF files are permitted.',
    };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      ok: false,
      reasonAr: 'يجب أن يكون حجم الملف بين 1 بايت و 10 ميجابايت.',
      reasonEn: 'File size must be between 1 byte and 10 MB.',
    };
  }
  return { ok: true };
}

export function validateCvFileMeta(
  filename: string,
  mimeType: string,
  sizeBytes: number
): { ok: true } | { ok: false; reasonAr: string; reasonEn: string } {
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';
  if (!ALLOWED_CV_EXTENSIONS.has(ext) || !ALLOWED_CV_MIMES.has(mimeType.toLowerCase())) {
    return {
      ok: false,
      reasonAr: 'صيغة السيرة الذاتية غير مدعومة. الصيغ المدعومة: PDF، DOC، DOCX، JPG، PNG.',
      reasonEn: 'Unsupported CV format. Allowed: PDF, DOC, DOCX, JPG, PNG.',
    };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      ok: false,
      reasonAr: 'يجب أن يكون حجم السيرة الذاتية أقل من 10 ميجابايت.',
      reasonEn: 'CV file size must be under 10 MB.',
    };
  }
  return { ok: true };
}

export function generateApplicationNumber(year: number, seq: number): string {
  const padded = String(seq).padStart(4, '0');
  return `DRR-${year}-${padded}`;
}
