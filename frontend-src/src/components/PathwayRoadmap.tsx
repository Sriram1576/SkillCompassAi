import {
  ArrowRight,
  Clock,
  CurrencyDollar,
  GitBranch,
  GraduationCap,
  Info,
  ListChecks,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { LearningPathway, PathwayStep } from '../types/api';

interface PathwayRoadmapProps {
  pathway: LearningPathway;
  activeBudgetCap: string;
  activeHoursCap: string;
  onQuickConstraint: (budgetUsd: string, hours: string) => void;
}

type RoadmapView = 'timeline' | 'dag';

const PRIORITY_STYLE: Record<string, { bg: string; fg: string }> = {
  'P1: Critical Foundation': { bg: 'var(--ep-gap-bg)', fg: 'var(--ep-gap-fg)' },
  'P2: Core Required Gap': { bg: 'var(--accent-soft)', fg: 'var(--accent-primary)' },
  'P3: Verify / Level-Up': { bg: 'var(--ep-missing-bg)', fg: 'var(--ep-missing-fg)' },
  'P4: Preferred Accelerator': { bg: 'var(--ep-inferred-bg)', fg: 'var(--ep-inferred-fg)' },
};

export function PathwayRoadmap({
  pathway,
  activeBudgetCap,
  activeHoursCap,
  onQuickConstraint,
}: PathwayRoadmapProps) {
  const [view, setView] = useState<RoadmapView>('timeline');
  const [focusedSkill, setFocusedSkill] = useState<string | null>(null);

  const presetKey =
    activeBudgetCap === '0' && !activeHoursCap
      ? 'free'
      : activeHoursCap === '25' && !activeBudgetCap
        ? 'sprint'
        : !activeBudgetCap && !activeHoursCap
          ? 'all'
          : 'custom';

  // Group steps into prerequisite depth columns for DAG view
  const dagColumns = useMemo(() => {
    const skillDepth = new Map<string, number>();
    const stepsByTarget = new Map<string, PathwayStep>();
    for (const s of pathway.steps) {
      stepsByTarget.set(s.target_skill.toLowerCase(), s);
    }

    const getDepth = (step: PathwayStep, visiting = new Set<string>()): number => {
      const key = step.target_skill.toLowerCase();
      if (skillDepth.has(key)) return skillDepth.get(key)!;
      if (visiting.has(key)) return 0;
      visiting.add(key);

      let maxPrereqDepth = -1;
      for (const pre of step.prerequisites) {
        const match = stepsByTarget.get(pre.toLowerCase());
        if (match) {
          maxPrereqDepth = Math.max(maxPrereqDepth, getDepth(match, visiting));
        }
      }
      const depth = maxPrereqDepth + 1;
      skillDepth.set(key, depth);
      return depth;
    };

    const cols: PathwayStep[][] = [];
    for (const step of pathway.steps) {
      const d = getDepth(step);
      while (cols.length <= d) cols.push([]);
      cols[d]!.push(step);
    }
    return cols;
  }, [pathway.steps]);

  const focusedStep = pathway.steps.find((s) => s.target_skill === focusedSkill) ?? null;

  return (
    <section className="bento-card rounded-3xl p-5 sm:p-7 space-y-5">
      {/* Header + Quick Constraint Presets + View Mode */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
            NETWORKX PREREQUISITE DAG PLANNER
          </span>
          <h3 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
            Recommended Learning Roadmap
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Topologically ordered from foundations to role specialization by ROI score &amp; constraints.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Budget/Hours Constraint Switcher */}
          <div
            role="group"
            aria-label="Quick roadmap constraint presets"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => onQuickConstraint('', '')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                presetKey === 'all'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Full Plan
            </button>
            <button
              type="button"
              onClick={() => onQuickConstraint('0', '')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                presetKey === 'free'
                  ? 'bg-[var(--bg-surface)] text-[var(--ep-verified-fg)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              $0 Free Only
            </button>
            <button
              type="button"
              onClick={() => onQuickConstraint('', '25')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                presetKey === 'sprint'
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              ≤25h Sprint
            </button>
          </div>

          {/* View Mode Toggle */}
          <div
            role="group"
            aria-label="Roadmap visualization mode"
            className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              aria-pressed={view === 'timeline'}
              onClick={() => setView('timeline')}
              className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                view === 'timeline' ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {view === 'timeline' && (
                <motion.span
                  layoutId="pathway-view-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-xs border border-[var(--border-subtle)]"
                />
              )}
              <ListChecks className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">Sequence</span>
            </button>
            <button
              type="button"
              aria-pressed={view === 'dag'}
              onClick={() => setView('dag')}
              className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                view === 'dag' ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {view === 'dag' && (
                <motion.span
                  layoutId="pathway-view-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-xs border border-[var(--border-subtle)]"
                />
              )}
              <GitBranch className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">DAG Waves</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPIs Strip */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="tabular inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
          <GraduationCap className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>{pathway.steps.length} curated steps</span>
        </span>
        <span className="tabular inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
          <Clock className="h-3.5 w-3.5 text-[var(--accent-cyan)]" aria-hidden="true" />
          <span>{pathway.total_hours.toFixed(0)}h total study</span>
        </span>
        <span
          style={{
            backgroundColor: 'var(--ep-verified-bg)',
            color: 'var(--ep-verified-fg)',
          }}
          className="tabular inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs font-bold"
        >
          <CurrencyDollar className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          <span>{pathway.total_cost_usd === 0 ? '$0 Free Plan' : `$${pathway.total_cost_usd.toFixed(0)} total`}</span>
        </span>
      </div>

      {/* Verify Before Enrolling Callout */}
      {pathway.clarify_before_investing.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--ep-missing-solid)]/35 bg-[var(--ep-missing-bg)]/45 p-3.5 text-xs text-[var(--text-primary)]">
          <Info className="h-4 w-4 shrink-0 text-[var(--ep-missing-fg)] mt-0.5" weight="fill" aria-hidden="true" />
          <div>
            <strong>Verify before enrolling:</strong>{' '}
            <span className="text-[var(--text-secondary)]">
              {pathway.clarify_before_investing.join(', ')} weren&apos;t mentioned in your profile — skip any
              courses covering skills you already practice.
            </span>
          </div>
        </div>
      )}

      {/* Steps Area */}
      {pathway.steps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] p-8 text-center text-sm text-[var(--text-muted)]">
          Your current profile already satisfies the required skills within your selected constraints.
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {view === 'timeline' ? (
            <motion.div
              key="view-timeline"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3"
            >
              {pathway.steps.map((st) => {
                const prio = PRIORITY_STYLE[st.priority_tier] ?? {
                  bg: 'var(--bg-subtle)',
                  fg: 'var(--text-primary)',
                };
                const isRelatedToFocus =
                  focusedStep &&
                  (focusedStep.target_skill === st.target_skill ||
                    focusedStep.prerequisites.some(
                      (p) => p.toLowerCase() === st.target_skill.toLowerCase(),
                    ));
                return (
                  <motion.div
                    key={st.resource_id}
                    whileHover={{ y: -2 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    onMouseEnter={() => setFocusedSkill(st.target_skill)}
                    onMouseLeave={() => setFocusedSkill(null)}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                      isRelatedToFocus
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/50 shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-inset)]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[var(--accent-primary)] text-[10px] text-white">
                            {String(st.step_order).padStart(2, '0')}
                          </span>
                          <span>{st.target_skill}</span>
                        </span>

                        <span
                          style={{ backgroundColor: prio.bg, color: prio.fg }}
                          className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                        >
                          {st.cost_usd === 0 ? 'Free' : `$${st.cost_usd}`}
                        </span>
                      </div>

                      <h4 className="font-display text-sm font-bold leading-snug text-[var(--text-primary)]">
                        {st.title}
                      </h4>

                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                        <span>{st.provider}</span>
                        <span>·</span>
                        <span>{st.level}</span>
                        <span>·</span>
                        <span className="tabular font-semibold text-[var(--text-primary)]">
                          {st.estimated_hours}h
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {st.why_prioritized}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 font-mono text-[10px]">
                      <span className="text-[var(--text-muted)]">
                        {st.prerequisites.length
                          ? `Requires: ${st.prerequisites.join(', ')}`
                          : 'No prerequisites'}
                      </span>
                      <span className="font-semibold text-[var(--accent-cyan)]">
                        ROI {st.roi_score.toFixed(2)}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="view-dag"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="overflow-x-auto pb-2"
            >
              <div className="flex min-w-[680px] items-stretch gap-4">
                {dagColumns.map((col, colIdx) => (
                  <div key={colIdx} className="flex flex-1 items-stretch gap-3">
                    <div className="flex-1 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
                      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                          Wave {colIdx + 1}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {colIdx === 0 ? 'Foundations' : 'Unlocked Next'}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {col.map((st) => (
                          <div
                            key={st.resource_id}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-bold text-[var(--accent-cyan)]">
                                #{st.step_order} · {st.target_skill}
                              </span>
                              <span className="font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                                {st.estimated_hours}h · {st.cost_usd === 0 ? '$0' : `$${st.cost_usd}`}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-bold text-[var(--text-primary)] leading-snug">
                              {st.title}
                            </p>
                            {st.prerequisites.length > 0 && (
                              <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">
                                Prereq: {st.prerequisites.join(', ')}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {colIdx < dagColumns.length - 1 && (
                      <div className="flex items-center justify-center text-[var(--accent-bright)]" aria-hidden="true">
                        <ArrowRight className="h-5 w-5" weight="bold" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {pathway.unaddressed_skills.length > 0 && (
        <p className="font-mono text-[11px] text-[var(--text-muted)]">
          Deferred beyond current cap / catalog: {pathway.unaddressed_skills.join(', ')}
        </p>
      )}
    </section>
  );
}
