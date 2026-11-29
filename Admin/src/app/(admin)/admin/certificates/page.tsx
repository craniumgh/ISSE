'use client';

import { FormEvent, useEffect, useState } from 'react';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import { Certificate, CertificateInput, isseService } from '@/services/api/isse.service';
import { FiAward, FiEdit2, FiPlus, FiRefreshCw, FiSearch, FiTrash2, FiX } from 'react-icons/fi';

type CertificateForm = Omit<CertificateInput, 'metadata'> & { metadataText: string };

const emptyForm: CertificateForm = {
  certificate_no: '',
  holder_name: '',
  holder_email: '',
  program_name: '',
  cohort_name: '',
  completion_date: '',
  issue_date: '',
  grade: 'Distinction',
  status: 'Valid',
  email_status: 'pending',
  metadataText: '',
};

export default function CertificatesPage() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [editing, setEditing] = useState<Certificate | null>(null);
  const [form, setForm] = useState<CertificateForm>(emptyForm);
  const [modalOpen, setModalOpen] = useState(false);

  const loadCertificates = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await isseService.getCertificates({ page, limit: 20, status: status || undefined, search: appliedSearch || undefined });
      setCertificates(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
      setSelectedIds([]);
    } catch (requestError: any) {
      setError(requestError.message || 'Could not load certificates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCertificates();
  }, [page, status, appliedSearch]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (certificate: Certificate) => {
    setEditing(certificate);
    setForm({
      certificate_no: certificate.certificate_no,
      holder_name: certificate.holder_name,
      holder_email: certificate.holder_email || '',
      program_name: certificate.program_name,
      cohort_name: certificate.cohort_name,
      completion_date: certificate.completion_date,
      issue_date: certificate.issue_date ? certificate.issue_date.slice(0, 10) : '',
      grade: certificate.grade || '',
      status: certificate.status,
      email_status: certificate.email_status,
      metadataText: certificate.metadata ? JSON.stringify(certificate.metadata, null, 2) : '',
    });
    setError('');
    setModalOpen(true);
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      let metadata: Record<string, unknown> | null = null;
      if (form.metadataText.trim()) {
        const parsed: unknown = JSON.parse(form.metadataText);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Metadata must be a JSON object.');
        metadata = parsed as Record<string, unknown>;
      }
      const payload: CertificateInput = {
        certificate_no: form.certificate_no.trim(),
        holder_name: form.holder_name.trim(),
        holder_email: form.holder_email.trim() || null,
        program_name: form.program_name.trim(),
        cohort_name: form.cohort_name.trim(),
        completion_date: form.completion_date.trim(),
        issue_date: form.issue_date || null,
        grade: form.grade.trim() || 'Distinction',
        status: form.status,
        email_status: form.email_status,
        metadata,
      };
      if (editing) await isseService.updateCertificate(editing.id, payload);
      else await isseService.createCertificate(payload);
      setModalOpen(false);
      await loadCertificates();
    } catch (requestError: any) {
      setError(requestError.message || 'Could not save this certificate.');
    } finally {
      setSaving(false);
    }
  };

  const deleteSelected = async () => {
    if (!selectedIds.length || !window.confirm(`Delete ${selectedIds.length} certificate record(s)? This cannot be undone.`)) return;
    try {
      await isseService.bulkDeleteCertificates(selectedIds);
      await loadCertificates();
    } catch (requestError: any) {
      setError(requestError.message || 'Could not delete the selected certificates.');
    }
  };

  const deleteOne = async (certificate: Certificate) => {
    if (!window.confirm(`Delete certificate ${certificate.certificate_no}? This cannot be undone.`)) return;
    try {
      await isseService.deleteCertificate(certificate.id);
      await loadCertificates();
    } catch (requestError: any) {
      setError(requestError.message || 'Could not delete this certificate.');
    }
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  };

  const toggleAll = () => {
    setSelectedIds(selectedIds.length === certificates.length ? [] : certificates.map((certificate) => certificate.id));
  };

  const statusClass = (value: Certificate['status']) => value === 'Valid'
    ? 'bg-emerald-50 text-emerald-700'
    : value === 'Revoked' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Breadcrumb pageName="Certificate Records" />
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Issue, maintain, and revoke ISSE certificates.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedIds.length > 0 && <button onClick={deleteSelected} className="flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white"><FiTrash2 /> Delete selected ({selectedIds.length})</button>}
          <button onClick={() => void loadCertificates()} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"><FiRefreshCw className={loading ? 'animate-spin' : ''} /> Refresh</button>
          <button onClick={openCreate} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white"><FiPlus /> Add certificate</button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-dark sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 overflow-x-auto">
          {[['', 'All'], ['Valid', 'Valid'], ['Revoked', 'Revoked'], ['Expired', 'Expired']].map(([value, label]) => (
            <button key={value} onClick={() => { setPage(1); setStatus(value); }} className={`rounded-md px-3 py-2 text-xs font-semibold ${status === value ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'}`}>{label}</button>
          ))}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedSearch(search.trim()); }} className="relative w-full sm:max-w-sm">
          <FiSearch className="absolute left-3 top-3 text-gray-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search number, name, or program" className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
        </form>
      </div>

      {error && !modalOpen && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-dark">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-500 dark:border-gray-800 dark:bg-gray-800/50">
              <tr>
                <th className="w-10 px-4 py-3"><input aria-label="Select all certificates" type="checkbox" checked={certificates.length > 0 && selectedIds.length === certificates.length} onChange={toggleAll} /></th>
                <th className="px-4 py-3">Certificate</th><th className="px-4 py-3">Holder</th><th className="px-4 py-3">Program / Cohort</th><th className="px-4 py-3">Completion</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? <tr><td colSpan={7} className="py-12 text-center text-gray-500"><FiRefreshCw className="mx-auto mb-2 animate-spin" />Loading certificates...</td></tr>
                : certificates.length ? certificates.map((certificate) => (
                  <tr key={certificate.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                    <td className="px-4 py-3"><input aria-label={`Select ${certificate.certificate_no}`} type="checkbox" checked={selectedIds.includes(certificate.id)} onChange={() => toggleSelected(certificate.id)} /></td>
                    <td className="px-4 py-3"><p className="font-semibold text-gray-900 dark:text-white">{certificate.certificate_no}</p><p className="text-xs text-gray-500">{certificate.grade || 'No grade'}</p></td>
                    <td className="px-4 py-3"><p className="font-medium text-gray-800 dark:text-gray-200">{certificate.holder_name}</p><p className="text-xs text-gray-500">{certificate.holder_email || 'No email'}</p></td>
                    <td className="px-4 py-3"><p className="text-gray-800 dark:text-gray-200">{certificate.program_name}</p><p className="text-xs text-gray-500">{certificate.cohort_name}</p></td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{certificate.completion_date}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(certificate.status)}`}>{certificate.status}</span></td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-2"><button title="Edit certificate" onClick={() => openEdit(certificate)} className="rounded-md border border-gray-200 p-2 text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"><FiEdit2 /></button><button title="Delete certificate" onClick={() => void deleteOne(certificate)} className="rounded-md border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"><FiTrash2 /></button></div></td>
                  </tr>
                )) : <tr><td colSpan={7} className="py-14 text-center text-gray-500"><FiAward className="mx-auto mb-2 h-6 w-6" />No certificate records found.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm dark:border-gray-800">
          <span className="text-gray-500">Page {page} of {totalPages}</span>
          <div className="flex gap-2"><button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-40 dark:border-gray-700">Previous</button><button disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-40 dark:border-gray-700">Next</button></div>
        </div>
      </div>

      {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="certificate-form-title" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 shadow-2xl dark:bg-gray-dark sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="certificate-form-title" className="text-lg font-bold text-gray-900 dark:text-white">{editing ? 'Edit certificate' : 'Add certificate'}</h2><p className="mt-1 text-sm text-gray-500">Certificate details shown on the public verification page are limited to academic credentials.</p></div><button aria-label="Close" onClick={() => setModalOpen(false)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"><FiX /></button></div>
          {error && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <form onSubmit={submitForm} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {([
              ['certificate_no', 'Certificate number'], ['holder_name', 'Holder name'], ['holder_email', 'Holder email'], ['program_name', 'Program name'], ['cohort_name', 'Cohort'], ['completion_date', 'Completion date'], ['issue_date', 'Issue date'], ['grade', 'Grade'],
            ] as const).map(([field, label]) => <label key={field} className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">{label}<input required={['certificate_no', 'holder_name', 'program_name', 'cohort_name', 'completion_date'].includes(field)} type={field === 'issue_date' ? 'date' : field === 'holder_email' ? 'email' : 'text'} value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 outline-none focus:border-primary dark:border-gray-700 dark:bg-gray-800" /></label>)}
            <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">Certificate status<select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as CertificateForm['status'] }))} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800"><option>Valid</option><option>Revoked</option><option>Expired</option></select></label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">Email status<select value={form.email_status} onChange={(event) => setForm((current) => ({ ...current, email_status: event.target.value as CertificateForm['email_status'] }))} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800"><option value="pending">Pending</option><option value="emailed">Emailed</option><option value="failed">Failed</option></select></label>
            <label className="sm:col-span-2 flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">Metadata JSON (optional)<textarea rows={3} value={form.metadataText} onChange={(event) => setForm((current) => ({ ...current, metadataText: event.target.value }))} placeholder={'{\n  "source": "admin"\n}'} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 font-mono text-xs outline-none focus:border-primary dark:border-gray-700 dark:bg-gray-800" /></label>
            <div className="sm:col-span-2 flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-800"><button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-200">Cancel</button><button disabled={saving} type="submit" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : editing ? 'Save changes' : 'Create certificate'}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}