import {
  Compass,
  Cpu,
  Database,
  MagnifyingGlass,
  Moon,
  Sparkle,
  Sun,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';

export type MainTabId = 'studio' | 'architecture' | 'audit';

interface NavbarProps {
  activeTab: MainTabId;
  onTabChange: (tab: MainTabId) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  avgLatencyMs?: number;
  onOpenCommandPalette: () => void;
}

const TABS: { id: MainTabId; label: string; Icon: typeof Sparkle }[] = [
  { id: 'studio', label: 'Career Studio', Icon: Sparkle },
  { id: 'architecture', label: 'Architecture & USPs', Icon: Cpu },
  { id: 'audit', label: 'Batch Audit & Data', Icon: Database },
];

export function Navbar({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  avgLatencyMs,
  onOpenCommandPalette,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--nav-bg)] backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to workspace
      </a>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white shadow-sm"
          >
            <Compass className="h-5 w-5" weight="fill" />
          </div>
          <div className="leading-tight">
            <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
              SkillCompass{' '}
              <span className="text-[var(--accent-bright)]">AI</span>
            </span>
            <span className="hidden sm:block font-mono text-[10px] text-[var(--text-muted)]">
              Epistemic Career Intelligence
            </span>
          </div>
        </div>

        {/* Main Segmented Tab Bar */}
        <nav
          role="tablist"
          aria-label="Primary sections"
          className="order-3 flex w-full sm:order-2 sm:w-auto items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xs overflow-x-auto"
        >
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                id={`tab-btn-${id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`tab-${id}`}
                onClick={() => onTabChange(id)}
                className={`relative flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="studio-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl bg-[var(--accent-primary)]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Status, Quick Switch & Theme Controls */}
        <div className="order-2 sm:order-3 flex items-center gap-2">
          <div
            className="hidden md:inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--text-secondary)]"
            title="Default local inference operates at $0.00 marginal cost"
          >
            <span
              className="h-2 w-2 rounded-full bg-[var(--ep-verified-solid)] animate-live-dot"
              aria-hidden="true"
            />
            <span>$0 Hybrid</span>
            {typeof avgLatencyMs === 'number' && avgLatencyMs > 0 && (
              <span className="text-[var(--text-muted)]">· {avgLatencyMs.toFixed(0)}ms</span>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenCommandPalette}
            aria-label="Quick switch student or role (Ctrl+K)"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <MagnifyingGlass className="h-3.5 w-3.5 text-[var(--accent-bright)]" aria-hidden="true" />
            <span className="hidden lg:inline">Quick Jump</span>
            <kbd className="hidden sm:inline rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
              Ctrl K
            </kbd>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[var(--accent-amber)]" weight="bold" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--accent-primary)]" weight="bold" aria-hidden="true" />
            )}
          </motion.button>
        </div>
      </div>
    </header>
  );
}
