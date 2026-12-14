import {
  ArrowClockwise,
  ArrowRight,
  Cpu,
  CurrencyDollar,
  Database,
  Funnel,
  GitBranch,
  Lightning,
  Robot,
  Stack,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { ArchitectureResponse } from '../types/api';
import { NumberTicker } from './NumberTicker';

interface ArchitecturePanelProps {
  architecture: ArchitectureResponse | null;
  loading: boolean;
  onRefresh: () => void;
}

const STAGE_ICONS = [Database, Funnel, Stack, Cpu, GitBranch, Robot] as const;

export function ArchitecturePanel({
  architecture,
  loading,
  onRefresh,
}: ArchitecturePanelProps) {
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const [profileScale, setProfileScale] = useState<number>(10000);

  if (!architecture) {
    return (
      <div className="bento-card rounded-3xl p-10 text-center text-sm text-[var(--text-muted)]">
        {loading ? 'Loading live system topology...' : 'Architecture metadata unavailable.'}
      </div>
    );
  }

  const activeStage =
    architecture.pipeline_stages.find((s) => s.step === selectedStep) ??
    architecture.pipeline_stages[0];
  const { ontology_stats: ont, telemetry: tel } = architecture;

  const naiveLlmCost = profileScale * 0.015;
  const hybridRoutedCost = profileScale * 0.08 * 0.002; // 8% ambiguous fraction if key active, $0 local

  return (
    <div className="space-y-6">
      {/* Interactive Pipeline Topology */}
      <section className="bento-card rounded-3xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
              MODULAR SYSTEM TOPOLOGY
            </span>
            <h2 className="mt-0.5 font-display text-2xl font-bold text-[var(--text-primary)]">
              6-Stage Hybrid AI Pipeline
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Select any module node to inspect its architectural responsibility &amp; live graph stats.
            </p>
          </div>

          <span className="tabular inline-flex items-center gap-1.5 self-start rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-1.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
            {ont.canonical_skills} skills · {ont.aliases_registered} aliases · {ont.prerequisite_edges} prereq
            edges · {ont.adjacent_transfer_edges} transfer edges
          </span>
        </div>

        {/* Interactive Node Chain */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {architecture.pipeline_stages.map((stage, idx) => {
            const active = stage.step === selectedStep;
            const Icon = STAGE_ICONS[idx % STAGE_ICONS.length]!;
            return (
              <motion.button
                key={stage.step}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                aria-pressed={active}
                onClick={() => setSelectedStep(stage.step)}
                className={`relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] shadow-xs'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                    <Icon className="h-4 w-4" weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                    <span>STAGE 0{stage.step}</span>
                  </span>
                  {stage.step < 6 ? (
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  ) : (
                    <span className="rounded bg-[var(--ep-missing-bg)] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[var(--ep-missing-fg)]">
                      Optional
                    </span>
                  )}
                </div>

                <h3 className="mt-2 font-display text-sm font-bold text-[var(--text-primary)]">
                  {stage.name}
                </h3>
                <code className="mt-1 block truncate text-[11px] text-[var(--text-muted)]">
                  {stage.module}
                </code>
              </motion.button>
            );
          })}
        </div>

        {/* Selected Stage Inspector Drawer */}
        <AnimatePresence mode="wait">
          {activeStage && (
            <motion.div
              key={activeStage.step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="rounded-2xl border border-[var(--accent-bright)]/35 bg-[var(--bg-inset)] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-[var(--text-primary)]">
                  Stage {activeStage.step}: {activeStage.name}
                </span>
                <code className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                  {activeStage.module}
                </code>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {activeStage.detail}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* USPs & Cost Scale Simulator */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-4 sm:grid-cols-3">
          {architecture.usps.map((usp) => (
            <article key={usp.id} className="bento-card rounded-3xl p-5 space-y-2">
              <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Lightning className="h-4 w-4" weight="fill" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                {usp.title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{usp.summary}</p>
            </article>
          ))}
        </div>

        {/* Interactive Cost-Efficiency Scale Calculator */}
        <article className="lg:col-span-5 bento-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ep-verified-fg)]">
              <CurrencyDollar className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
              <span>Scale Cost Simulator</span>
            </span>
            <span className="tabular font-mono text-xs font-bold text-[var(--text-primary)]">
              {profileScale.toLocaleString()} students
            </span>
          </div>

          <label htmlFor="cost-scale-slider" className="sr-only">
            Simulate student volume for API cost comparison
          </label>
          <input
            id="cost-scale-slider"
            type="range"
            min={500}
            max={100000}
            step={500}
            value={profileScale}
            onChange={(e) => setProfileScale(Number(e.target.value))}
            className="w-full accent-[var(--accent-primary)] cursor-pointer"
          />

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5">
              <span className="block font-mono text-[10px] text-[var(--text-muted)]">All-LLM Naive</span>
              <span className="tabular text-sm font-bold text-[var(--ep-gap-fg)]">
                ${naiveLlmCost.toFixed(0)}
              </span>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5">
              <span className="block font-mono text-[10px] text-[var(--text-muted)]">8% LLM Escalated</span>
              <span className="tabular text-sm font-bold text-[var(--accent-cyan)]">
                ${hybridRoutedCost.toFixed(0)}
              </span>
            </div>
            <div className="rounded-2xl border border-[var(--ep-verified-solid)]/35 bg-[var(--ep-verified-bg)]/50 p-2.5">
              <span className="block font-mono text-[10px] text-[var(--ep-verified-fg)]">Local Hybrid</span>
              <span className="tabular text-sm font-bold text-[var(--ep-verified-fg)]">$0.00</span>
            </div>
          </div>
        </article>
      </div>

      {/* Live Telemetry Row */}
      <section className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Live Runtime Cost &amp; Latency Telemetry
          </h3>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowClockwise className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Telemetry</span>
          </button>
        </div>

        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Total Analyses
            </span>
            <NumberTicker value={tel.total_analyses} className="text-xl font-bold text-[var(--text-primary)]" />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              $0 Local Runs
            </span>
            <NumberTicker value={tel.local_zero_cost_analyses} className="text-xl font-bold text-[var(--ep-verified-fg)]" />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Avg Latency
            </span>
            <NumberTicker value={tel.avg_latency_ms} decimals={1} suffix=" ms" className="text-xl font-bold text-[var(--accent-cyan)]" />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Total API Cost
            </span>
            <span className="tabular block text-xl font-bold text-[var(--text-primary)]">
              ${tel.total_estimated_cost_usd.toFixed(4)}
            </span>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5 col-span-2 sm:col-span-1">
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Est. Savings
            </span>
            <NumberTicker value={tel.estimated_savings_vs_all_llm_usd} decimals={2} prefix="$" className="text-xl font-bold text-[var(--accent-primary)]" />
          </div>
        </div>
      </section>
    </div>
  );
}
