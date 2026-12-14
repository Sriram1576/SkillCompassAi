import {
  CheckCircle,
  GitFork,
  Question,
  WarningCircle,
} from '@phosphor-icons/react';
import type { EpistemicStatus } from '../types/api';

interface EpistemicBadgeProps {
  status: EpistemicStatus;
  compact?: boolean;
}

const META: Record<
  EpistemicStatus,
  {
    label: string;
    shortLabel: string;
    bgVar: string;
    fgVar: string;
    Icon: typeof CheckCircle;
  }
> = {
  VERIFIED: {
    label: 'Verified Match',
    shortLabel: 'Verified',
    bgVar: 'var(--ep-verified-bg)',
    fgVar: 'var(--ep-verified-fg)',
    Icon: CheckCircle,
  },
  INFERRED_ADJACENT: {
    label: 'Transferable Fit',
    shortLabel: 'Transferable',
    bgVar: 'var(--ep-inferred-bg)',
    fgVar: 'var(--ep-inferred-fg)',
    Icon: GitFork,
  },
  UNVERIFIED_MISSING: {
    label: 'Not Mentioned',
    shortLabel: 'Unverified',
    bgVar: 'var(--ep-missing-bg)',
    fgVar: 'var(--ep-missing-fg)',
    Icon: Question,
  },
  EXPLICIT_GAP: {
    label: 'Explicit Gap',
    shortLabel: 'Explicit Gap',
    bgVar: 'var(--ep-gap-bg)',
    fgVar: 'var(--ep-gap-fg)',
    Icon: WarningCircle,
  },
};

export function EpistemicBadge({ status, compact = false }: EpistemicBadgeProps) {
  const cfg = META[status];
  const Icon = cfg.Icon;

  return (
    <span
      style={{
        backgroundColor: cfg.bgVar,
        color: cfg.fgVar,
      }}
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap border border-current/15"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
      <span>{compact ? cfg.shortLabel : cfg.label}</span>
    </span>
  );
}
