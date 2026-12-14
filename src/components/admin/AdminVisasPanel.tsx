import React, { useEffect, useState } from 'react';
import { Eye, Save, ShieldCheck, Upload } from 'lucide-react';
import { VISA_STATUS_DEFINITIONS, type Language, type VisaStatus } from '../../shared/lifecycle';
import type { VisaRecordRow } from '../../types';
import { apiFetch } from '../../lib/api';

interface AdminVisasPanelProps {
  lang: Language;
  onDataChanged: () => void;
}

export const AdminVisasPanel: React.FC<AdminVisasPanelProps> = ({ lang, onDataChanged }) => {
  const [visas, setVisas] = useState<VisaRecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingAppId, setEditingAppId] = useState<number | null>(null);
  const [formState, setFormState] = useState<{
    passportNumber: string;
    visaStatus: VisaStatus;
    processStartDate: string;
    visaIssueDate: string;
    expectedTravelDate: string;
    notes: string;
  }>({
    passportNumber: '',
    visaStatus: 'not_started',
    processStartDate: '',
    visaIssueDate: '',
    expectedTravelDate: '',
    notes: '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadVisas = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ visas: VisaRecordRow[] }>('/api/admin/visas');
      setVisas(res.visas);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVisas();
  }, []);

  const startEdit = (row: VisaRecordRow) => {
    setEditingAppId(row.application_id);
    setFormState({
      passportNumber: row.passport_number || '',
      visaStatus: (row.visa_status || 'not_started') as VisaStatus,
      processStartDate: row.process_start_date || new Date().toISOString().slice(0, 10),
      visaIssueDate: row.visa_issue_date || '',
      expectedTravelDate: row.expected_travel_date || '',
      notes: row.notes || '',
    });
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAppId) return;
    await apiFetch(`/api/admin/visas/${editingAppId}`, {
      method: 'PUT',
      body: JSON.stringify(formState),
    });
    setFeedback(lang === 'ar' ? 'تم تحديث بيانات التأشيرة بنجاح.' : 'Visa record updated.');
    setEditingAppId(null);
    await loadVisas();
    onDataChanged();
  };

  const handleUploadVisaDoc = async (applicationId: number, file: File | null) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    await apiFetch(`/api/admin/visas/${applicationId}/documents`, {
      method: 'POST',
      body: fd,
    });
    await loadVisas();
  };

  return (
    <div className="space-y-6">
      {/* Saudi Labor Law Compliance Banner */}
      <div className="bg-[#0B162C] text-white border border-[#C8A253]/50 rounded-lg p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#E5C98B] shrink-0 mt-0.5" />
        <div className="text-sm leading-relaxed">
          <strong className="block text-[#E5C98B] mb-1">
            {lang === 'ar'
              ? 'الالتزام بنظام العمل السعودي — عدم تحصيل أي رسوم من المتقدم'
              : 'Saudi Labor Law Compliance — Zero Applicant Fee Policy'}
          </strong>
          <span className="text-slate-200">
            {lang === 'ar'
              ? 'تتم إدارة تكاليف الاستقدام وتأشيرات العمل وتذاكر السفر بالكامل على نفقة صاحب العمل دون تحصيل أي مبالغ من المرشحين.'
              : 'All recruitment, visa issuance, and mobilization costs are borne strictly by the employer. No fee collection fields or charges are applied to candidates.'}
          </span>
        </div>
      </div>

      {feedback && (
        <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md text-sm">
          {feedback}
        </div>
      )}

      {editingAppId && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0B162C]">
            {lang === 'ar' ? 'تحديث سجل التأشيرة والاستقدام' : 'Update Visa & Mobilization Record'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'رقم جواز السفر' : 'Passport Number'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={formState.passportNumber}
                onChange={(e) => setFormState({ ...formState, passportNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono-data"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'حالة إجراءات التأشيرة' : 'Visa Process Status'}
              </label>
              <select
                value={formState.visaStatus}
                onChange={(e) => setFormState({ ...formState, visaStatus: e.target.value as VisaStatus })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                {VISA_STATUS_DEFINITIONS.map((v) => (
                  <option key={v.code} value={v.code}>
                    {lang === 'ar' ? v.labelAr : v.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'تاريخ بدء الإجراءات' : 'Process Start Date'}
              </label>
              <input
                type="date"
                value={formState.processStartDate}
                onChange={(e) => setFormState({ ...formState, processStartDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'تاريخ إصدار التأشيرة' : 'Visa Issue Date'}
              </label>
              <input
                type="date"
                value={formState.visaIssueDate}
                onChange={(e) => setFormState({ ...formState, visaIssueDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'تاريخ السفر المتوقع' : 'Expected Travel Date'}
              </label>
              <input
                type="date"
                value={formState.expectedTravelDate}
                onChange={(e) => setFormState({ ...formState, expectedTravelDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'ملاحظات التأشيرة' : 'Notes'}
              </label>
              <input
                type="text"
                value={formState.notes}
                onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingAppId(null)}
              className="px-4 py-2 text-xs text-slate-600 cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#0B162C] text-white rounded-md cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'حفظ التحديثات' : 'Save Visa Record'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'جاري التحميل...' : 'Loading visa pipeline...'}
          </div>
        ) : visas.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {lang === 'ar'
              ? 'تظهر هنا الطلبات التي تم اعتماد مستنداتها للبدء في إجراءات التأشيرة والاستقدام.'
              : 'Applications with approved documents appear here for visa & mobilization tracking.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المرشح' : 'Candidate'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الجواز' : 'Passport'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الوظيفة' : 'Role'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'حالة التأشيرة' : 'Visa Status'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التواريخ' : 'Dates'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المستندات' : 'Documents'}</th>
                  <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إدارة' : 'Manage'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visas.map((v) => {
                  const statusLabel =
                    VISA_STATUS_DEFINITIONS.find((s) => s.code === v.visa_status)?.[
                      lang === 'ar' ? 'labelAr' : 'labelEn'
                    ] || (lang === 'ar' ? 'لم تبدأ' : 'Not Started');

                  return (
                    <tr key={v.application_id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0B162C]">{v.full_name}</div>
                        <div className="text-xs font-mono-data text-slate-500">{v.application_number}</div>
                      </td>
                      <td className="py-3 px-4 font-mono-data text-xs">{v.passport_number || '—'}</td>
                      <td className="py-3 px-4 text-xs">{lang === 'ar' ? v.title_ar : v.title_en}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#0B162C]">{statusLabel}</td>
                      <td className="py-3 px-4 text-xs font-mono-data text-slate-600">
                        <div>{v.process_start_date || '—'}</div>
                        {v.expected_travel_date && (
                          <div className="text-[#A88336]">✈ {v.expected_travel_date}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs space-y-1">
                        {v.documents.map((d) => (
                          <a
                            key={d.id}
                            href={d.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#0B162C] hover:text-[#A88336] me-2"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{d.document_type}</span>
                          </a>
                        ))}
                        <label className="inline-flex items-center gap-1 text-xs text-[#A88336] cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>{lang === 'ar' ? 'إرفاق' : 'Upload'}</span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="sr-only"
                            onChange={(e) =>
                              handleUploadVisaDoc(v.application_id, e.target.files?.[0] || null)
                            }
                          />
                        </label>
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => startEdit(v)}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#0B162C] text-white rounded hover:bg-[#112240] cursor-pointer"
                        >
                          {lang === 'ar' ? 'تحديث' : 'Edit'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
