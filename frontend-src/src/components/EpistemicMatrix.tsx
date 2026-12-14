import {
  CheckCircle,
  GitFork,
  PlusCircle,
  Quotes,
  Question,
  WarningCircle,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { EpistemicStatus, RoleMatchResult, SkillRequirementEvaluation } from '../types/api';
import { EpistemicBadge } from './EpistemicBadge';

interface EpistemicMatrixProps {
  role: RoleMatchResult;
  onConfirmSkill: (skillName: string) => void;
}

type EvalFilter = 'all' | 'gaps' | 'verified';

const FILTER_OPTIONS: { id: EvalFilter; label: string }[] = [
  { id: 'all', label: 'All Skills' },
  { id: 'gaps', label: 'Gaps & To Verify' },
  { id: 'verified', label: 'Strengths' },
];

const STATUS_LEGEND: {
  status: EpistemicStatus;
  label: string;
  solidVar: string;
  Icon: typeof CheckCircle;
}[] = [
  { status: 'VERIFIED', label: 'Verified Match', solidVar: 'var(--ep-verified-solid)', Icon: CheckCircle },
  { status: 'INFERRED_ADJACENT', label: 'Transferable', solidVar: 'var(--ep-inferred-solid)', Icon: GitFork },
  { status: 'UNVERIFIED_MISSING', label: 'Not Mentioned (No Penalty)', solidVar: 'var(--ep-missing-solid)', Icon: Question },
  { status: 'EXPLICIT_GAP', label: 'Explicit Gap', solidVar: 'var(--ep-gap-solid)', Icon: WarningCircle },
];

export function EpistemicMatrix({ role, onConfirmSkill }: EpistemicMatrixProps) {
  const [filter, setFilter] = useState<EvalFilter>('all');
  const [expandedSkill, setExpandedSkill] = useState<string | null>(null);

  const evaluations = role.all_skill_evaluations;
  const total = evaluations.length || 1;

  const counts: Record<EpistemicStatus, number> = {
    VERIFIED: 0,
    INFERRED_ADJACENT: 0,
    UNVERIFIED_MISSING: 0,
    EXPLICIT_GAP: 0,
  };
  for (const ev of evaluations) {
    counts[ev.epistemic_status] += 1;
  }

  const filtered = evaluations.filter((ev) => {
    if (filter === 'gaps') {
      return ev.epistemic_status === 'UNVERIFIED_MISSING' || ev.epistemic_status === 'EXPLICIT_GAP';
    }
    if (filter === 'verified') {
      return ev.epistemic_status === 'VERIFIED' || ev.epistemic_status === 'INFERRED_ADJACENT';
    }
    return true;
  });

  const renderCitations = (ev: SkillRequirementEvaluation) => {
    if (!ev.evidence_citations?.length) return null;
    return (
      <ul className="mt-2.5 space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
        {ev.evidence_citations.map((cit, idx) => (
          <li key={`${cit.field}-${idx}`} className="flex items-start gap-2 text-[var(--text-secondary)]">
            <Quotes className="h-3.5 w-3.5 shrink-0 text-[var(--accent-bright)] mt-0.5" aria-hidden="true" />
            <span>
              <strong className="font-mono text-[10px] uppercase text-[var(--text-primary)]">
                [{cit.field} · {cit.match_method}]
              </strong>{' '}
              “{cit.snippet}”
            </span>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section className="bento-card rounded-3xl p-5 sm:p-7 space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
            4-STATE EPISTEMIC AUDIT
          </span>
          <h3 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
            Where You Stand — {role.role_title}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Unmentioned skills stay flagged as <strong>Not Mentioned</strong> so sparse profiles are
            never falsely marked failing.
          </p>
        </div>

        {/* Filter Pills */}
        <div
          role="group"
          aria-label="Filter skill evaluations"
          className="inline-flex self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(opt.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="eval-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-xs border border-[var(--border-subtle)]"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stacked Epistemic Summary Bar + Direct Accessible Legend */}
      <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          role="img"
          aria-label={`Skill breakdown across ${total} criteria`}
        >
          {STATUS_LEGEND.map(({ status, solidVar }) => {
            const pct = (counts[status] / total) * 100;
            if (pct <= 0) return null;
            return (
              <motion.div
                key={status}
                initial={false}
                animate={{ width: `${pct}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 28 }}
                style={{ backgroundColor: solidVar }}
                className="h-full border-r border-[var(--bg-surface)] last:border-r-0"
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          {STATUS_LEGEND.map(({ status, label, solidVar, Icon }) => (
            <div key={status} className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <Icon style={{ color: solidVar }} className="h-3.5 w-3.5 shrink-0" weight="fill" aria-hidden="true" />
              <span>{label}:</span>
              <strong className="tabular font-mono text-[var(--text-primary)]">{counts[status]}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* Evaluations Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] p-8 text-center text-sm text-[var(--text-muted)]">
          No skills match the selected filter view.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((ev) => {
            const hasCitations = ev.evidence_citations && ev.evidence_citations.length > 0;
            const isExpanded = expandedSkill === ev.skill;
            return (
              <motion.div
                key={ev.skill}
                layout="position"
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {ev.skill}
                      </span>
                      <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] border border-[var(--border-subtle)]">
                        {ev.importance} · {ev.target_level}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {ev.explanation}
                    </p>
                  </div>

                  <EpistemicBadge status={ev.epistemic_status} compact />
                </div>

                {/* Action Strip: Inspect Source or Verify Unmentioned */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular">
                    Coverage {Math.round(ev.coverage_score * 100)}%
                    {ev.student_level ? ` · Current: ${ev.student_level}` : ''}
                  </span>

                  <div className="flex items-center gap-2">
                    {hasCitations && (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedSkill(isExpanded ? null : ev.skill)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Quotes className="h-3 w-3 text-[var(--accent-bright)]" aria-hidden="true" />
                        <span>{isExpanded ? 'Hide Quote' : 'Cite Evidence'}</span>
                      </button>
                    )}

                    {ev.epistemic_status === 'UNVERIFIED_MISSING' && (
                      <button
                        type="button"
                        onClick={() => onConfirmSkill(ev.skill)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--ep-missing-solid)]/40 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ep-missing-fg)] hover:bg-[var(--ep-missing-bg)] cursor-pointer"
                      >
                        <PlusCircle className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                        <span>Confirm I know {ev.skill}</span>
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isExpanded && hasCitations && (
                    <motion.div
                      key="citations"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      style={{ overflow: 'hidden' }}
                    >
                      {renderCitations(ev)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
