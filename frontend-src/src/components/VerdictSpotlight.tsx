import { Briefcase, ChartBar, Sparkle, TrendUp } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import type { RoleMatchResult } from '../types/api';
import { NumberTicker } from './NumberTicker';
import { TiltSurface } from './TiltSurface';

interface VerdictSpotlightProps {
  studentName: string;
  selectedRole: RoleMatchResult;
  roles: RoleMatchResult[];
  onSelectRole: (roleId: string) => void;
  inferenceMs: number;
  costUsd: number;
}

const OUTER_RADIUS = 62;
const INNER_RADIUS = 48;
const OUTER_CIRC = 2 * Math.PI * OUTER_RADIUS;
const INNER_CIRC = 2 * Math.PI * INNER_RADIUS;

export function VerdictSpotlight({
  studentName,
  selectedRole,
  roles,
  onSelectRole,
  inferenceMs,
  costUsd,
}: VerdictSpotlightProps) {
  const readyPct = Math.max(0, Math.min(100, selectedRole.readiness_score));
  const ceilingPct = Math.max(readyPct, Math.min(100, selectedRole.optimistic_ceiling_score));
  const upsideDelta = Math.max(0, Math.round(ceilingPct - readyPct));

  const readyOffset = INNER_CIRC * (1 - readyPct / 100);
  const ceilingOffset = OUTER_CIRC * (1 - ceilingPct / 100);

  const bandStyle =
    selectedRole.confidence_band === 'High'
      ? { bg: 'var(--ep-verified-bg)', fg: 'var(--ep-verified-fg)', label: 'Strong Match' }
      : selectedRole.confidence_band === 'Moderate'
        ? { bg: 'var(--ep-inferred-bg)', fg: 'var(--ep-inferred-fg)', label: 'Promising Fit' }
        : { bg: 'var(--ep-missing-bg)', fg: 'var(--ep-missing-fg)', label: 'Exploratory Fit' };

  return (
    <TiltSurface maxTilt={3}>
      <article className="bento-card flex h-full flex-col justify-between rounded-3xl p-5 sm:p-7">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
              TOP FIT HORIZON // {studentName.toUpperCase()}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight">
              {selectedRole.role_title}
            </h2>
            <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {selectedRole.domain} · {selectedRole.experience_level}
              </span>
            </p>
          </div>

          <span
            style={{ backgroundColor: bandStyle.bg, color: bandStyle.fg }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold border border-current/15"
          >
            <Sparkle className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
            <span>{bandStyle.label}</span>
          </span>
        </div>

        {/* Center Visual: Dual-Layer Epistemic Confidence Gauge + Breakdown */}
        <div className="my-6 grid gap-6 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-5 flex flex-col items-center justify-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg
                className="h-full w-full -rotate-90"
                viewBox="0 0 156 156"
                role="img"
                aria-label={`Readiness ${readyPct.toFixed(0)}% and optimistic ceiling ${ceilingPct.toFixed(0)}%`}
              >
                {/* Outer Track + Optimistic Ceiling Envelope */}
                <circle
                  cx="78"
                  cy="78"
                  r={OUTER_RADIUS}
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="8"
                />
                <motion.circle
                  cx="78"
                  cy="78"
                  r={OUTER_RADIUS}
                  fill="none"
                  stroke="var(--accent-cyan)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeOpacity={0.5}
                  strokeDasharray={OUTER_CIRC}
                  initial={false}
                  animate={{ strokeDashoffset: ceilingOffset }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                />

                {/* Inner Track + Verified Conservative Readiness */}
                <circle
                  cx="78"
                  cy="78"
                  r={INNER_RADIUS}
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="10"
                />
                <motion.circle
                  cx="78"
                  cy="78"
                  r={INNER_RADIUS}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={INNER_CIRC}
                  initial={false}
                  animate={{ strokeDashoffset: readyOffset }}
                  transition={{ type: 'spring', stiffness: 130, damping: 22 }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <NumberTicker
                  value={readyPct}
                  suffix="%"
                  className="font-display text-3xl font-bold text-[var(--text-primary)]"
                />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Readiness
                </span>
              </div>
            </div>

            {upsideDelta > 0 && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--ep-missing-bg)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ep-missing-fg)]">
                <TrendUp className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                <span>+{upsideDelta}% if unverified confirmed</span>
              </div>
            )}
          </div>

          {/* Direct Accessible Textual Breakdown & KPIs */}
          <div className="sm:col-span-7 space-y-4">
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {selectedRole.rationale}
            </p>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Ceiling Bound
                </span>
                <NumberTicker
                  value={ceilingPct}
                  suffix="%"
                  className="mt-0.5 block text-lg font-bold text-[var(--accent-cyan)]"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  TF-IDF Fit
                </span>
                <NumberTicker
                  value={selectedRole.semantic_similarity_score}
                  suffix="%"
                  className="mt-0.5 block text-lg font-bold text-[var(--text-primary)]"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Verified Req
                </span>
                <span className="tabular mt-0.5 block text-lg font-bold text-[var(--ep-verified-fg)]">
                  {selectedRole.required_verified_count}/{selectedRole.total_required}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Top Roles Comparison Selector */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <ChartBar className="h-3.5 w-3.5 text-[var(--accent-bright)]" aria-hidden="true" />
              <span>Compare Top Ranked Roles</span>
            </span>
            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular">
              {inferenceMs.toFixed(1)} ms · ${costUsd.toFixed(2)}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {roles.slice(0, 6).map((role) => {
              const active = role.role_id === selectedRole.role_id;
              return (
                <motion.button
                  key={role.role_id}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onSelectRole(role.role_id)}
                  aria-pressed={active}
                  className={`relative flex flex-col justify-between rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold leading-snug text-[var(--text-primary)] line-clamp-1">
                      {role.role_title}
                    </span>
                    <span className="tabular shrink-0 font-mono text-xs font-bold text-[var(--accent-primary)]">
                      {role.readiness_score.toFixed(0)}%
                    </span>
                  </div>

                  {/* Mini Dual-Interval Bar */}
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                    <div className="relative h-full w-full">
                      <div
                        style={{ width: `${Math.min(100, role.optimistic_ceiling_score)}%` }}
                        className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-cyan)]/40"
                      />
                      <div
                        style={{ width: `${Math.min(100, role.readiness_score)}%` }}
                        className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-primary)]"
                      />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </article>
    </TiltSurface>
  );
}
