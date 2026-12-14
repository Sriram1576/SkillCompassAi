import {
  Cpu,
  Database,
  MagnifyingGlass,
  Moon,
  Sparkle,
  Sun,
  User,
  X,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DatasetStudent } from '../types/api';
import type { MainTabId } from './Navbar';

interface QuickJumpModalProps {
  open: boolean;
  onClose: () => void;
  students: DatasetStudent[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSwitchTab: (tab: MainTabId) => void;
  onInspectStudent: (studentId: string) => void;
}

interface ActionItem {
  id: string;
  group: 'Workspace' | 'Students';
  label: string;
  hint: string;
  keywords: string;
  perform: () => void;
}

export function QuickJumpModal({
  open,
  onClose,
  students,
  theme,
  onToggleTheme,
  onSwitchTab,
  onInspectStudent,
}: QuickJumpModalProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else if (openerRef.current) {
      openerRef.current.focus();
      openerRef.current = null;
    }
  }, [open]);

  const actions = useMemo<ActionItem[]>(() => {
    const workspace: ActionItem[] = [
      {
        id: 'tab-studio',
        group: 'Workspace',
        label: 'Go to Career Studio',
        hint: 'Tab 01',
        keywords: 'studio profile analyze roadmap',
        perform: () => {
          onSwitchTab('studio');
          onClose();
        },
      },
      {
        id: 'tab-arch',
        group: 'Workspace',
        label: 'Go to System Architecture & Cost Simulator',
        hint: 'Tab 02',
        keywords: 'architecture usp pipeline telemetry cost',
        perform: () => {
          onSwitchTab('architecture');
          onClose();
        },
      },
      {
        id: 'tab-audit',
        group: 'Workspace',
        label: 'Go to Batch CSV Audit & Dataset Explorer',
        hint: 'Tab 03',
        keywords: 'audit csv datasets roles resources students',
        perform: () => {
          onSwitchTab('audit');
          onClose();
        },
      },
      {
        id: 'toggle-theme',
        group: 'Workspace',
        label: `Switch to ${theme === 'dark' ? 'Precision Light' : 'Obsidian Dark'} Theme`,
        hint: 'Theme',
        keywords: 'dark light theme color mode',
        perform: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    const stuItems: ActionItem[] = students.map((s) => ({
      id: `stu-${s.student_id}`,
      group: 'Students',
      label: `${s.student_id} · ${s.name} (${s.profile_archetype.replace(/_/g, ' ')})`,
      hint: 'Load Profile',
      keywords: `${s.student_id} ${s.name} ${s.education} ${s.skills} ${s.profile_archetype}`,
      perform: () => {
        onInspectStudent(s.student_id);
        onClose();
      },
    }));

    return [...workspace, ...stuItems];
  }, [onClose, onInspectStudent, onSwitchTab, onToggleTheme, students, theme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 10);
    return actions
      .filter((a) => `${a.label} ${a.keywords}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [actions, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      filtered[activeIdx]!.perform();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      role="dialog"
      aria-modal="true"
      aria-label="Quick switch workspace or student profile"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-20 sm:pt-28 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <MagnifyingGlass className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <label htmlFor="quick-jump-input" className="sr-only">
            Search workspace views or student profiles
          </label>
          <input
            ref={inputRef}
            id="quick-jump-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a student (STU-003, Aarav, negation) or workspace tab..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick switch"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul role="listbox" className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
              No matching students or actions.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIdx;
              const Icon =
                item.id === 'toggle-theme'
                  ? theme === 'dark'
                    ? Sun
                    : Moon
                  : item.id === 'tab-arch'
                    ? Cpu
                    : item.id === 'tab-audit'
                      ? Database
                      : item.group === 'Workspace'
                        ? Sparkle
                        : User;
              return (
                <li key={item.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={item.perform}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border border-[var(--accent-bright)]/40'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-inset)] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                      <span className="truncate text-xs sm:text-sm font-medium">{item.label}</span>
                    </span>
                    <span className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                      {item.hint}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-2 font-mono text-[11px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · Enter Select · Esc Close</span>
          <span>SkillCompass Studio</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
