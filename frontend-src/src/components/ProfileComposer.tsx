import {
  ArrowRight,
  CircleNotch,
  FileText,
  FloppyDisk,
  SlidersHorizontal,
  Sparkle,
  UploadSimple,
  UserList,
  UsersThree,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { BIO_PRESETS } from '../lib/api';
import type { DatasetStudent } from '../types/api';

export type ComposerMode = 'csv' | 'freetext' | 'structured';

export interface StructuredFormValues {
  name: string;
  education: string;
  skills: string;
  certifications: string;
  projects: string;
  careerInterests: string;
}

interface ProfileComposerProps {
  mode: ComposerMode;
  onModeChange: (mode: ComposerMode) => void;
  students: DatasetStudent[];
  selectedStudentId: string;
  onSelectStudent: (id: string) => void;
  freeText: string;
  onFreeTextChange: (val: string) => void;
  structured: StructuredFormValues;
  onStructuredChange: (next: StructuredFormValues) => void;
  maxBudgetUsd: string;
  onMaxBudgetChange: (val: string) => void;
  maxHours: string;
  onMaxHoursChange: (val: string) => void;
  useLlm: boolean;
  onUseLlmChange: (val: boolean) => void;
  onAnalyze: (overrideFreeText?: string) => void;
  onSaveToCsv?: () => void;
  onOpenUpload?: () => void;
  savingStudent?: boolean;
  loading: boolean;
}

const MODES: { id: ComposerMode; label: string; Icon: typeof UsersThree }[] = [
  { id: 'csv', label: 'Sample Student', Icon: UsersThree },
  { id: 'freetext', label: 'Write Bio', Icon: FileText },
  { id: 'structured', label: 'Structured Form', Icon: UserList },
];

export function ProfileComposer({
  mode,
  onModeChange,
  students,
  selectedStudentId,
  onSelectStudent,
  freeText,
  onFreeTextChange,
  structured,
  onStructuredChange,
  maxBudgetUsd,
  onMaxBudgetChange,
  maxHours,
  onMaxHoursChange,
  useLlm,
  onUseLlmChange,
  onAnalyze,
  onSaveToCsv,
  onOpenUpload,
  savingStudent = false,
  loading,
}: ProfileComposerProps) {
  const [prefsOpen, setPrefsOpen] = useState(false);

  const selectedStudent = students.find((s) => s.student_id === selectedStudentId);

  return (
    <section className="bento-card relative overflow-hidden rounded-3xl p-5 sm:p-7">
      {/* Decorative Subtle Accent Top Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-bright)] to-[var(--accent-cyan)]"
      />

      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-primary)]">
            <Sparkle className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
            <span>EPISTEMIC SKILL &amp; CAREER STUDIO</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Turn student profiles into transparent career roadmaps.
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Inspect evidence citations, separate <em>unmentioned information</em> from{' '}
            <em>confirmed gaps</em>, and unlock prerequisite-ordered learning paths at{' '}
            <strong className="font-semibold text-[var(--text-primary)]">$0.00</strong> marginal cost.
          </p>
        </div>

        {/* Mode Switch + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Choose how to enter a profile"
            className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
          >
            {MODES.map(({ id, label, Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onModeChange(id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="composer-mode-pill"
                      transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-xs border border-[var(--border-subtle)]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setPrefsOpen((prev) => !prev)}
            aria-expanded={prefsOpen}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              prefsOpen || maxBudgetUsd || maxHours
                ? 'border-[var(--accent-bright)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            <span>Budget &amp; Hours</span>
          </button>

          <motion.button
            type="button"
            disabled={loading}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onAnalyze()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[var(--accent-bright)] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <CircleNotch className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4" weight="bold" aria-hidden="true" />
            )}
            <span>{loading ? 'Analyzing...' : 'Analyze Fit'}</span>
          </motion.button>

          {mode !== 'csv' && onSaveToCsv && (
            <button
              type="button"
              disabled={savingStudent}
              onClick={onSaveToCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-60 cursor-pointer"
              title="Save this student profile into data/student_profiles.csv"
            >
              <FloppyDisk className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{savingStudent ? 'Saving...' : 'Save to CSV'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Budget & Hours Drawer */}
      <AnimatePresence initial={false}>
        {prefsOpen && (
          <motion.div
            key="constraints-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div className="mt-5 grid gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 sm:grid-cols-3 sm:items-end">
              <div>
                <label
                  htmlFor="inp-budget"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  Max Course Budget ($ USD)
                </label>
                <input
                  id="inp-budget"
                  type="number"
                  min={0}
                  step={5}
                  value={maxBudgetUsd}
                  onChange={(e) => onMaxBudgetChange(e.target.value)}
                  placeholder="0 for free courses only"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div>
                <label
                  htmlFor="inp-hours"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  Max Study Time (Hours)
                </label>
                <input
                  id="inp-hours"
                  type="number"
                  min={4}
                  step={5}
                  value={maxHours}
                  onChange={(e) => onMaxHoursChange(e.target.value)}
                  placeholder="e.g., 30 hours"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useLlm}
                  onChange={(e) => onUseLlmChange(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-primary)]"
                />
                <span>Use optional Tiered LLM when API key configured</span>
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Input Panel */}
      <div className="mt-5">
        <AnimatePresence mode="wait">
          {mode === 'csv' && (
            <motion.div
              key="panel-csv"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              <div className="grid gap-3 md:grid-cols-12 md:items-center">
                <div className="md:col-span-5">
                  <label htmlFor="student-select" className="sr-only">
                    Select a student profile from dataset
                  </label>
                  <select
                    id="student-select"
                    value={selectedStudentId}
                    onChange={(e) => onSelectStudent(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    {students.map((stu) => (
                      <option key={stu.student_id} value={stu.student_id}>
                        {stu.student_id} · {stu.name} — {stu.education || 'Profile'}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedStudent && (
                  <div className="md:col-span-5 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                    <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                      {selectedStudent.profile_archetype.replace(/_/g, ' ')}
                    </span>
                    <span className="line-clamp-1">
                      {[selectedStudent.projects || selectedStudent.raw_profile_notes]
                        .filter(Boolean)
                        .join(' — ') || 'Minimal record loaded cleanly for epistemic analysis.'}
                    </span>
                  </div>
                )}

                {onOpenUpload && (
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={onOpenUpload}
                      className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2.5 text-xs font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    >
                      <UploadSimple className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                      <span>Upload CSV / Add</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {mode === 'freetext' && (
            <motion.div
              key="panel-freetext"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              <label htmlFor="inp-freetext" className="sr-only">
                Natural language bio or resume notes
              </label>
              <textarea
                id="inp-freetext"
                rows={3}
                value={freeText}
                onChange={(e) => onFreeTextChange(e.target.value)}
                placeholder="Describe your branch, projects, tools, certifications, or skills you explicitly haven't learned yet..."
                className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  One-click edge cases:
                </span>
                {BIO_PRESETS.map((preset) => (
                  <motion.button
                    key={preset.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      onFreeTextChange(preset.text);
                      onAnalyze(preset.text);
                    }}
                    title={preset.hint}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-bright)] hover:text-[var(--accent-primary)] cursor-pointer"
                  >
                    <span>{preset.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {mode === 'structured' && (
            <motion.div
              key="panel-structured"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              <div>
                <label htmlFor="inp-name" className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Student Name
                </label>
                <input
                  id="inp-name"
                  value={structured.name}
                  onChange={(e) => onStructuredChange({ ...structured, name: e.target.value })}
                  placeholder="e.g., Priya Nair"
                  className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label htmlFor="inp-education" className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Education
                </label>
                <input
                  id="inp-education"
                  value={structured.education}
                  onChange={(e) => onStructuredChange({ ...structured, education: e.target.value })}
                  placeholder="e.g., B.Tech CSE 3rd Year"
                  className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label htmlFor="inp-skills" className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Skills
                </label>
                <input
                  id="inp-skills"
                  value={structured.skills}
                  onChange={(e) => onStructuredChange({ ...structured, skills: e.target.value })}
                  placeholder="e.g., Python, SQL, ReactJS, Git"
                  className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label htmlFor="inp-certs" className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Certifications
                </label>
                <input
                  id="inp-certs"
                  value={structured.certifications}
                  onChange={(e) =>
                    onStructuredChange({ ...structured, certifications: e.target.value })
                  }
                  placeholder="e.g., AWS Cloud Practitioner"
                  className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label htmlFor="inp-projects" className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Projects &amp; Experience
                </label>
                <input
                  id="inp-projects"
                  value={structured.projects}
                  onChange={(e) => onStructuredChange({ ...structured, projects: e.target.value })}
                  placeholder="e.g., Built FastAPI REST API + PostgreSQL"
                  className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label htmlFor="inp-interests" className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Career Interests
                </label>
                <input
                  id="inp-interests"
                  value={structured.careerInterests}
                  onChange={(e) =>
                    onStructuredChange({ ...structured, careerInterests: e.target.value })
                  }
                  placeholder="e.g., Backend Engineer or Data Analyst"
                  className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
