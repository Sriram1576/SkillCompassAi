import {
  ChatCircleDots,
  Fingerprint,
  PaperPlaneRight,
  Quotes,
  WarningCircle,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { ExtractedSkill, ProfileDiagnostics } from '../types/api';

interface ExtractedEvidenceCardProps {
  extractedSkills: ExtractedSkill[];
  explicitNegations: ExtractedSkill[];
  diagnostics: ProfileDiagnostics;
  inferenceMs: number;
  costUsd: number;
  onSubmitClarification: (answer: string) => void;
}

export function ExtractedEvidenceCard({
  extractedSkills,
  explicitNegations,
  diagnostics,
  inferenceMs,
  costUsd,
  onSubmitClarification,
}: ExtractedEvidenceCardProps) {
  const [selectedSkillName, setSelectedSkillName] = useState<string | null>(
    extractedSkills[0]?.canonical_skill ?? null,
  );
  const [clarifyReply, setClarifyReply] = useState('');

  useEffect(() => {
    setSelectedSkillName(extractedSkills[0]?.canonical_skill ?? null);
  }, [extractedSkills]);

  const activeSkill = extractedSkills.find((s) => s.canonical_skill === selectedSkillName);
  const primaryProvenance = activeSkill?.provenance?.[0];

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = clarifyReply.trim();
    if (!cleaned) return;
    onSubmitClarification(cleaned);
    setClarifyReply('');
  };

  return (
    <article className="bento-card flex h-full flex-col justify-between rounded-3xl p-5 sm:p-6">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-cyan)]">
              <Fingerprint className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
              <span>EVIDENCE PROVENANCE</span>
            </div>
            <h3 className="mt-0.5 font-display text-xl font-bold text-[var(--text-primary)]">
              Grounded Skills Detected
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Select any extracted skill to inspect its exact profile quote &amp; confidence.
            </p>
          </div>
          <span className="tabular rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
            {extractedSkills.length} skills
          </span>
        </div>

        {/* Interactive Extracted Skill Pills */}
        {extractedSkills.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] p-4 text-xs text-[var(--text-muted)]">
            No explicit technical skills detected yet. Answer the clarifying prompt below to
            personalize matches immediately.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {extractedSkills.map((sk) => {
              const active = sk.canonical_skill === selectedSkillName;
              return (
                <motion.button
                  key={sk.canonical_skill}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-pressed={active}
                  onClick={() => setSelectedSkillName(sk.canonical_skill)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span>{sk.canonical_skill}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      active ? 'text-white/85' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    · {sk.inferred_level}
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* Provenance Quote Card */}
        <AnimatePresence mode="wait">
          {activeSkill && primaryProvenance && (
            <motion.div
              key={activeSkill.canonical_skill}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="rounded-2xl border border-[var(--accent-bright)]/30 bg-[var(--accent-soft)] p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-primary)]">
                  <Quotes className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                  <span>
                    Cited in <em>{primaryProvenance.field}</em> ({primaryProvenance.match_method})
                  </span>
                </span>
                <span className="tabular font-mono text-[11px] font-bold text-[var(--text-primary)]">
                  {Math.round(activeSkill.confidence * 100)}% conf.
                </span>
              </div>
              <p className="mt-1.5 italic text-[var(--text-secondary)] leading-relaxed">
                “{primaryProvenance.snippet}”
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Explicit Negations Row */}
        {explicitNegations.length > 0 && (
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ep-gap-fg)]">
              <WarningCircle className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
              <span>Explicitly Negated (Marked Known Gaps)</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {explicitNegations.map((neg) => (
                <span
                  key={neg.canonical_skill}
                  style={{
                    backgroundColor: 'var(--ep-gap-bg)',
                    color: 'var(--ep-gap-fg)',
                  }}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                >
                  {neg.canonical_skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Clarifying Questions Coach */}
        {(diagnostics.is_sparse_or_ambiguous || diagnostics.clarifying_questions.length > 0) && (
          <div className="rounded-2xl border border-[var(--ep-missing-solid)]/40 bg-[var(--ep-missing-bg)]/50 p-4 space-y-2.5">
            <div className="flex items-start gap-2">
              <ChatCircleDots
                className="h-4 w-4 shrink-0 text-[var(--ep-missing-fg)] mt-0.5"
                weight="bold"
                aria-hidden="true"
              />
              <div className="text-xs text-[var(--text-primary)]">
                <p className="font-semibold">
                  {diagnostics.uncertainty_notice || 'Sharpen your match with a quick detail:'}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                  {diagnostics.clarifying_questions.slice(0, 2).map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </div>

            <form onSubmit={handleReplySubmit} className="flex gap-2">
              <label htmlFor="clarify-answer-input" className="sr-only">
                Add missing skill or project clarification
              </label>
              <input
                id="clarify-answer-input"
                type="text"
                value={clarifyReply}
                onChange={(e) => setClarifyReply(e.target.value)}
                placeholder="e.g., Used SQL & Git in DBMS lab..."
                className="min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-bright)] cursor-pointer"
              >
                <span>Update</span>
                <PaperPlaneRight className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Telemetry Footnote */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 font-mono text-[11px] text-[var(--text-muted)] tabular">
        <span>
          Completeness {diagnostics.profile_completeness.toFixed(0)}% · Ambiguity{' '}
          {diagnostics.ambiguity_index.toFixed(0)}
        </span>
        <span>
          {inferenceMs.toFixed(1)} ms · ${costUsd.toFixed(2)} AI cost
        </span>
      </div>
    </article>
  );
}
