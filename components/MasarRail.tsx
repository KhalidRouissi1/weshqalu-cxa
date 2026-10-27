'use client';

import React, { useEffect, useState } from 'react';
import { ComplaintStatus } from '@/types';
import { statusColors, statusColorsOnDark, statusLabels, statusOrder, palette } from '@/lib/design';

type Tone = 'dark' | 'light';

interface MasarRailProps {
  /** Index of the stage currently reached. -1 shows the rail with nothing reached yet. */
  activeIndex: number;
  tone?: Tone;
  /** Per-stage figures. Supplied by the admin funnel; omitted elsewhere. */
  counts?: Partial<Record<ComplaintStatus, number>>;
  /**
   * Render the whole path as a reference diagram: every stage in its own
   * colour, uniform weight, nothing singled out. Without this the last node
   * would carry the "you are here" ring, which in the hero would read as
   * every report being closed.
   */
  diagram?: boolean;
  /** Draw the fill in from zero on mount. */
  animate?: boolean;
  className?: string;
}

/**
 * The Masar rail (مسار — path).
 *
 * The complaint lifecycle is a genuine ordered sequence, so ordered markers
 * here carry information rather than decorate. One motif, three honest uses:
 * the hero diagram of what happens to a report, the citizen's live position,
 * and the operator's throughput funnel.
 *
 * Nodes are diamonds because that is the shape the shemagh crosshatch in the
 * شفالوا mark actually makes where its threads cross.
 */
const MasarRail: React.FC<MasarRailProps> = ({
  activeIndex,
  tone = 'light',
  counts,
  diagram = false,
  animate = false,
  className = '',
}) => {
  const [drawn, setDrawn] = useState(!animate);

  useEffect(() => {
    if (!animate) {
      setDrawn(true);
      return;
    }
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, [animate]);

  const dark = tone === 'dark';
  const total = statusOrder.length;
  const reached = Math.max(-1, Math.min(activeIndex, total - 1));
  const progress = reached <= 0 ? 0 : (reached / (total - 1)) * 100;

  const colorFor = (status: ComplaintStatus) =>
    dark ? statusColorsOnDark[status] : statusColors[status];

  const trackColor = dark ? 'rgba(247, 248, 245, 0.16)' : palette.line;
  const labelReached = dark ? 'text-paper-lift' : 'text-ink';
  const labelPending = dark ? 'text-paper-lift/40' : 'text-ink-faint';
  const labelMuted = dark ? 'text-paper-lift/70' : 'text-ink-muted';

  return (
    <div className={className}>
      {/* Horizontal rail, sm and up */}
      <div className="hidden sm:block">
        <div className="relative">
          <div
            className="absolute top-[7px] right-[7px] left-[7px] h-px"
            style={{ backgroundColor: trackColor }}
            aria-hidden
          />
          <div
            className="absolute top-[7px] right-[7px] h-px origin-right transition-[width] duration-1000 ease-out"
            style={{
              width: drawn ? `calc((100% - 14px) * ${diagram ? 1 : progress / 100})` : 0,
              backgroundColor: dark ? palette.saudiLift : palette.saudi,
            }}
            aria-hidden
          />
          <ol className="relative flex items-start justify-between">
            {statusOrder.map((status, index) => {
              const isReached = diagram || index <= reached;
              const isCurrent = !diagram && index === reached;
              return (
                <li
                  key={status}
                  className="flex flex-col items-center gap-2"
                  style={{ width: `${100 / total}%` }}
                >
                  <span className="flex h-[14px] w-[14px] items-center justify-center">
                    <span
                      className="block rotate-45 transition-all duration-500"
                      style={{
                        width: isCurrent ? 12 : 9,
                        height: isCurrent ? 12 : 9,
                        backgroundColor: isReached ? colorFor(status) : 'transparent',
                        border: isReached ? 'none' : `1px solid ${trackColor}`,
                        boxShadow: isCurrent
                          ? `0 0 0 4px ${dark ? 'rgba(47,169,107,0.20)' : 'rgba(0,108,53,0.14)'}`
                          : 'none',
                      }}
                    />
                  </span>
                  {counts && (
                    <span
                      className={`font-mono text-lg leading-none tabular ${isReached ? labelReached : labelPending}`}
                    >
                      {counts[status] ?? 0}
                    </span>
                  )}
                  <span
                    className={`eyebrow text-center leading-tight ${isCurrent ? labelReached : isReached ? labelMuted : labelPending}`}
                  >
                    {statusLabels[status]}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Vertical rail on narrow screens — six labels never fit a phone width */}
      <ol className="sm:hidden">
        {statusOrder.map((status, index) => {
          const isReached = diagram || index <= reached;
          const isCurrent = !diagram && index === reached;
          const isLast = index === total - 1;
          return (
            <li key={status} className="flex gap-3">
              <div className="flex flex-col items-center pt-[3px]">
                <span className="flex h-[14px] w-[14px] items-center justify-center">
                  <span
                    className="block rotate-45"
                    style={{
                      width: isCurrent ? 12 : 9,
                      height: isCurrent ? 12 : 9,
                      backgroundColor: isReached ? colorFor(status) : 'transparent',
                      border: isReached ? 'none' : `1px solid ${trackColor}`,
                    }}
                  />
                </span>
                {!isLast && (
                  <span
                    className="w-px flex-1"
                    style={{
                      minHeight: 28,
                      backgroundColor: diagram || index < reached
                        ? (dark ? palette.saudiLift : palette.saudi)
                        : trackColor,
                    }}
                  />
                )}
              </div>
              <div className={isLast ? '' : 'pb-4'}>
                <span
                  className={`eyebrow block ${isCurrent ? labelReached : isReached ? labelMuted : labelPending}`}
                >
                  {statusLabels[status]}
                </span>
                {counts && (
                  <span className={`font-mono text-base tabular ${isReached ? labelReached : labelPending}`}>
                    {counts[status] ?? 0}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default MasarRail;
