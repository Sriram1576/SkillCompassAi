import {
  ArrowClockwise,
  CheckCircle,
  DownloadSimple,
  MagnifyingGlass,
  Play,
  UploadSimple,
  UserPlus,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import type {
  AddStudentRequest,
  BatchAuditSummary,
  CSVUploadRequest,
  DatasetKind,
  DatasetsResponse,
  UploadMode,
} from '../types/api';
import { NumberTicker } from './NumberTicker';

export type DataPanelMode = 'closed' | 'upload' | 'add';

interface AuditExplorerPanelProps {
  datasets: DatasetsResponse;
  auditSummary: BatchAuditSummary | null;
  auditing: boolean;
  dataPanelMode: DataPanelMode;
  onDataPanelModeChange: (mode: DataPanelMode) => void;
  onRunAudit: () => void;
  onReloadCsv: () => void;
  onUploadCsv: (payload: CSVUploadRequest) => Promise<void>;
  onAddStudent: (payload: AddStudentRequest) => Promise<void>;
  onInspectStudent: (studentId: string) => void;
}

type AuditSubview = 'audit' | 'roles' | 'resources' | 'students';

export function AuditExplorerPanel({
  datasets,
  auditSummary,
  auditing,
  dataPanelMode,
  onDataPanelModeChange,
  onRunAudit,
  onReloadCsv,
  onUploadCsv,
  onAddStudent,
  onInspectStudent,
}: AuditExplorerPanelProps) {
  const [subview, setSubview] = useState<AuditSubview>('audit');
  const [search, setSearch] = useState('');
  const [uploadKind, setUploadKind] = useState<DatasetKind>('students');
  const [uploadMode, setUploadMode] = useState<UploadMode>('append');
  const [uploading, setUploading] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [newStudent, setNewStudent] = useState<AddStudentRequest>({
    name: '',
    education: '',
    skills: '',
    projects: '',
    certifications: '',
    career_interests: '',
    raw_profile_notes: '',
  });
  const [addingStudent, setAddingStudent] = useState(false);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setUploading(true);
    try {
      const csvContent = await file.text();
      await onUploadCsv({
        dataset_type: uploadKind,
        mode: uploadMode,
        csv_content: csvContent,
      });
      setSubview(uploadKind);
      onDataPanelModeChange('closed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!newStudent.name.trim()) return;
    setAddingStudent(true);
    try {
      await onAddStudent(newStudent);
      setNewStudent({
        name: '',
        education: '',
        skills: '',
        projects: '',
        certifications: '',
        career_interests: '',
        raw_profile_notes: '',
      });
      onDataPanelModeChange('closed');
    } finally {
      setAddingStudent(false);
    }
  };

  const q = search.trim().toLowerCase();

  const subTabs: { id: AuditSubview; label: string }[] = [
    { id: 'audit', label: 'Batch Audit' },
    { id: 'roles', label: `Job Roles (${datasets.roles.length})` },
    { id: 'resources', label: `Resources (${datasets.resources.length})` },
    { id: 'students', label: `Students (${datasets.students.length})` },
  ];

  const auditRows = (auditSummary?.results ?? []).filter(
    (r) =>
      !q ||
      `${r.student_id} ${r.name} ${r.top_role_title} ${r.profile_archetype}`
        .toLowerCase()
        .includes(q),
  );

  const filteredRoles = datasets.roles.filter(
    (r) => !q || `${r.role_id} ${r.role_title} ${r.domain}`.toLowerCase().includes(q),
  );

  const filteredResources = datasets.resources.filter(
    (r) => !q || `${r.resource_id} ${r.title} ${r.target_skill} ${r.provider}`.toLowerCase().includes(q),
  );

  const filteredStudents = datasets.students.filter(
    (s) => !q || `${s.student_id} ${s.name} ${s.skills} ${s.projects}`.toLowerCase().includes(q),
  );

  return (
    <section className="bento-card rounded-3xl p-5 sm:p-7 space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
            EPISTEMIC INVARIANT &amp; DATASET AUDIT
          </span>
          <h2 className="mt-0.5 font-display text-2xl font-bold text-[var(--text-primary)]">
            All Profiles Audit &amp; CSV Explorer
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Run live invariant checks across every student profile or search roles &amp; learning resources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onDataPanelModeChange(dataPanelMode === 'upload' ? 'closed' : 'upload')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              dataPanelMode === 'upload'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UploadSimple className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            <span>Upload CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onDataPanelModeChange(dataPanelMode === 'add' ? 'closed' : 'add')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              dataPanelMode === 'add'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            <span>Add Student</span>
          </button>
          <button
            type="button"
            onClick={onReloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowClockwise className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload CSVs</span>
          </button>
          <motion.button
            type="button"
            disabled={auditing}
            whileTap={{ scale: 0.97 }}
            onClick={onRunAudit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-bright)] disabled:opacity-60 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
            <span>{auditing ? 'Auditing Profiles...' : 'Run Full Profile Audit'}</span>
          </motion.button>
        </div>
      </div>

      {/* Collapsible Upload CSV / Add Student Drawer */}
      <AnimatePresence initial={false}>
        {dataPanelMode !== 'closed' && (
          <motion.div
            key="data-import-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ overflow: 'hidden' }}
          >
            {dataPanelMode === 'upload' ? (
              <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-inset)] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Upload CSV Dataset
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Import new student profiles, job roles, or learning resources and immediately refit the AI engine.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close upload panel"
                    onClick={() => onDataPanelModeChange('closed')}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="upload-kind" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Target CSV File
                    </label>
                    <select
                      id="upload-kind"
                      value={uploadKind}
                      onChange={(e) => setUploadKind(e.target.value as DatasetKind)}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <option value="students">Student Profiles (student_profiles.csv)</option>
                      <option value="roles">Job Roles (job_roles.csv)</option>
                      <option value="resources">Learning Resources (learning_resources.csv)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="upload-mode" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Import Mode
                    </label>
                    <select
                      id="upload-mode"
                      value={uploadMode}
                      onChange={(e) => setUploadMode(e.target.value as UploadMode)}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <option value="append">Append / Update by ID</option>
                      <option value="replace">Replace Entire Dataset</option>
                    </select>
                  </div>

                  <div className="flex items-end gap-2">
                    <a
                      href={`/api/datasets/template/${uploadKind}`}
                      download={`${uploadKind}_template.csv`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                    >
                      <DownloadSimple className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download Template</span>
                    </a>
                  </div>
                </div>

                <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-6 text-center hover:border-[var(--accent-primary)] cursor-pointer transition-colors">
                  <UploadSimple className="h-6 w-6 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {uploading
                      ? `Uploading ${selectedFileName}...`
                      : 'Click to choose a .csv file from your computer'}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    UTF-8 CSV validated automatically before saving
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                  />
                </label>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleCreateStudent(e)}
                className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-inset)] p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Add New Student to Dataset
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Persists directly to <code>data/student_profiles.csv</code> and opens in Career Studio.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close add student form"
                    onClick={() => onDataPanelModeChange('closed')}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label htmlFor="add-stu-name" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Student Name *
                    </label>
                    <input
                      id="add-stu-name"
                      required
                      value={newStudent.name}
                      onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                      placeholder="e.g., Riya Sen"
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-stu-edu" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Education
                    </label>
                    <input
                      id="add-stu-edu"
                      value={newStudent.education}
                      onChange={(e) => setNewStudent({ ...newStudent, education: e.target.value })}
                      placeholder="e.g., B.Tech CSE 3rd Year"
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-stu-skills" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Skills
                    </label>
                    <input
                      id="add-stu-skills"
                      value={newStudent.skills}
                      onChange={(e) => setNewStudent({ ...newStudent, skills: e.target.value })}
                      placeholder="e.g., Python; SQL; Git"
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-stu-projects" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Projects
                    </label>
                    <input
                      id="add-stu-projects"
                      value={newStudent.projects}
                      onChange={(e) => setNewStudent({ ...newStudent, projects: e.target.value })}
                      placeholder="e.g., Built FastAPI REST service"
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-stu-certs" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Certifications
                    </label>
                    <input
                      id="add-stu-certs"
                      value={newStudent.certifications}
                      onChange={(e) => setNewStudent({ ...newStudent, certifications: e.target.value })}
                      placeholder="e.g., AWS Cloud Practitioner"
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-stu-interests" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      Career Interests
                    </label>
                    <input
                      id="add-stu-interests"
                      value={newStudent.career_interests}
                      onChange={(e) => setNewStudent({ ...newStudent, career_interests: e.target.value })}
                      placeholder="e.g., Backend Engineer"
                      className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row gap-3 sm:items-end">
                    <div className="flex-1">
                      <label htmlFor="add-stu-notes" className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                        Additional Bio / Notes
                      </label>
                      <input
                        id="add-stu-notes"
                        value={newStudent.raw_profile_notes}
                        onChange={(e) => setNewStudent({ ...newStudent, raw_profile_notes: e.target.value })}
                        placeholder="Optional free-text notes (e.g., never worked with Kubernetes yet)"
                        className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={addingStudent}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-bright)] disabled:opacity-60 cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                      <span>{addingStudent ? 'Saving...' : 'Save & Analyze Student'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subview Bar + Search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
          {subTabs.map((t) => {
            const active = subview === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSubview(t.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="audit-subview-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-xs border border-[var(--border-subtle)]"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <MagnifyingGlass
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <label htmlFor="audit-search-input" className="sr-only">
            Filter table rows
          </label>
          <input
            id="audit-search-input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter current table..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] py-2 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      {/* Audit KPI Row */}
      {auditSummary && (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Invariants Passed
            </span>
            <span className="tabular text-xl font-bold text-[var(--ep-verified-fg)]">
              {auditSummary.passed_count} / {auditSummary.applicable_profiles_tested}
            </span>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Total Runtime
            </span>
            <NumberTicker
              value={auditSummary.total_runtime_ms}
              decimals={1}
              suffix=" ms"
              className="text-xl font-bold text-[var(--text-primary)]"
            />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Avg / Profile
            </span>
            <NumberTicker
              value={auditSummary.avg_inference_ms}
              decimals={1}
              suffix=" ms"
              className="text-xl font-bold text-[var(--accent-cyan)]"
            />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Total API Cost
            </span>
            <span className="tabular text-xl font-bold text-[var(--ep-verified-fg)]">
              ${auditSummary.total_estimated_api_cost_usd.toFixed(2)}
            </span>
          </div>
        </div>
      )}

      {/* Tables */}
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)]">
        {subview === 'audit' && (
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Top Role</th>
                <th className="px-4 py-3">Readiness → Ceiling</th>
                <th className="px-4 py-3">Pathway</th>
                <th className="px-4 py-3">Invariant</th>
                <th className="px-4 py-3 text-right">Studio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {!auditSummary ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[var(--text-muted)]">
                    Click <strong>Run Full Profile Audit</strong> to test every profile against epistemic
                    invariants.
                  </td>
                </tr>
              ) : auditRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    No matching profiles found.
                  </td>
                </tr>
              ) : (
                auditRows.map((row) => (
                  <tr key={row.student_id} className="hover:bg-[var(--bg-inset)] transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-[var(--text-primary)]">
                      {row.student_id}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-[var(--text-primary)]">{row.name}</span>
                      <span className="block text-[10px] text-[var(--text-muted)]">
                        {row.profile_archetype.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                      {row.top_role_title}
                    </td>
                    <td className="px-4 py-3 tabular font-mono text-[var(--accent-primary)] font-semibold">
                      {row.readiness_score.toFixed(0)}% → {row.optimistic_ceiling_score.toFixed(0)}%
                    </td>
                    <td className="px-4 py-3 tabular font-mono text-[var(--text-secondary)]">
                      {row.pathway_steps_count} steps ({row.pathway_hours.toFixed(0)}h)
                    </td>
                    <td className="px-4 py-3">
                      {row.invariant_passed ? (
                        <span
                          style={{
                            backgroundColor: 'var(--ep-verified-bg)',
                            color: 'var(--ep-verified-fg)',
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold"
                        >
                          <CheckCircle className="h-3 w-3" weight="fill" aria-hidden="true" />
                          PASS
                        </span>
                      ) : (
                        <span
                          style={{
                            backgroundColor: 'var(--ep-gap-bg)',
                            color: 'var(--ep-gap-fg)',
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold"
                        >
                          <WarningCircle className="h-3 w-3" weight="fill" aria-hidden="true" />
                          FAIL
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectStudent(row.student_id)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-1 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {subview === 'roles' && (
          <table className="w-full min-w-[650px] border-collapse text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Role Title</th>
                <th className="px-4 py-3">Domain</th>
                <th className="px-4 py-3">Required Skills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {filteredRoles.map((r) => (
                <tr key={r.role_id} className="hover:bg-[var(--bg-inset)]">
                  <td className="px-4 py-3 font-mono font-bold text-[var(--text-primary)]">{r.role_id}</td>
                  <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{r.role_title}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{r.domain}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {r.required_skills.map((s) => `${s.skill} (${s.target_level})`).join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subview === 'resources' && (
          <table className="w-full min-w-[650px] border-collapse text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Course / Lab Title</th>
                <th className="px-4 py-3">Target Skill</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Hours</th>
                <th className="px-4 py-3">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {filteredResources.map((r) => (
                <tr key={r.resource_id} className="hover:bg-[var(--bg-inset)]">
                  <td className="px-4 py-3 font-mono font-bold text-[var(--text-primary)]">{r.resource_id}</td>
                  <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{r.title}</td>
                  <td className="px-4 py-3 text-[var(--accent-primary)] font-medium">{r.target_skill}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{r.level}</td>
                  <td className="px-4 py-3 tabular font-mono">{r.estimated_hours}h</td>
                  <td className="px-4 py-3 tabular font-mono font-semibold">${r.cost_usd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subview === 'students' && (
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Education</th>
                <th className="px-4 py-3">Listed Skills</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {filteredStudents.map((s) => (
                <tr key={s.student_id} className="hover:bg-[var(--bg-inset)]">
                  <td className="px-4 py-3 font-mono font-bold text-[var(--text-primary)]">{s.student_id}</td>
                  <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{s.name}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{s.education}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)] max-w-xs truncate">
                    {s.skills || '— (implicit in projects/notes)'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectStudent(s.student_id)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-1 font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                    >
                      Analyze
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
