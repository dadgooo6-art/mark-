import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLICATION_LIFECYCLE,
  buildApprovalEmailContent,
  hasPermission,
  getStatusDefinition,
} from './lifecycle';
import {
  isValidEmail,
  isValidPhone,
  validateOnboardingFileMeta,
  generateApplicationNumber,
} from './validation';

test('application lifecycle contains all 13 ordered stages', () => {
  assert.equal(APPLICATION_LIFECYCLE.length, 13);
  assert.equal(APPLICATION_LIFECYCLE[0].code, 'new');
  assert.equal(APPLICATION_LIFECYCLE[0].labelAr, 'طلب جديد');
  assert.equal(APPLICATION_LIFECYCLE[2].code, 'initially_approved');
  assert.equal(APPLICATION_LIFECYCLE[2].labelAr, 'تمت الموافقة المبدئية');
  assert.equal(APPLICATION_LIFECYCLE[12].code, 'hired');
  assert.equal(APPLICATION_LIFECYCLE[12].labelAr, 'تم التوظيف');
});

test('RBAC permissions strictly enforce 3 admin tiers', () => {
  assert.equal(hasPermission('super_admin', 'manage_admin_users'), true);
  assert.equal(hasPermission('super_admin', 'download_db_backup'), true);
  assert.equal(hasPermission('recruitment_manager', 'approve_or_reject_application'), true);
  assert.equal(hasPermission('recruitment_manager', 'manage_visas'), true);
  assert.equal(hasPermission('recruitment_manager', 'manage_admin_users'), false);
  assert.equal(hasPermission('document_reviewer', 'review_documents'), true);
  assert.equal(hasPermission('document_reviewer', 'approve_or_reject_application'), false);
  assert.equal(hasPermission('document_reviewer', 'manage_settings'), false);
});

test('approval email template includes required Arabic greeting, salary, application ID, and link', () => {
  const email = buildApprovalEmailContent({
    candidateName: 'أحمد محمود',
    jobTitleAr: 'شيف',
    jobTitleEn: 'Chef',
    salarySar: 6000,
    applicationNumber: 'DRR-2026-0001',
    onboardingUrl: 'https://example.com/onboarding/abc123',
  });
  assert.equal(email.subject, 'تهانينا! تمت الموافقة المبدئية على طلب توظيفك.');
  assert.ok(email.text.includes('أحمد محمود'));
  assert.ok(email.text.includes('6,000 ريال سعودي'));
  assert.ok(email.text.includes('DRR-2026-0001'));
  assert.ok(email.text.includes('https://example.com/onboarding/abc123'));
  assert.ok(email.html.includes('استكمال إجراءات التوظيف'));
});

test('email, phone, and file validations work accurately', () => {
  assert.equal(isValidEmail('candidate@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidPhone('+20 100 123 4567'), true);
  assert.equal(isValidPhone('123'), false);

  assert.equal(validateOnboardingFileMeta('passport.pdf', 'application/pdf', 1024).ok, true);
  assert.equal(validateOnboardingFileMeta('id.exe', 'application/x-msdownload', 1024).ok, false);
  assert.equal(validateOnboardingFileMeta('huge.jpg', 'image/jpeg', 20 * 1024 * 1024).ok, false);
  assert.equal(generateApplicationNumber(2026, 7), 'DRR-2026-0007');
  assert.equal(getStatusDefinition('visa_issued').labelAr, 'التأشيرة صادرة');
});
