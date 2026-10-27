'use client';

import React from 'react';

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  /** What the total counts, e.g. "بلاغ". */
  unit?: string;
}

/**
 * One pagination. The two tabs previously carried byte-identical 145-line
 * copies of this block that could drift apart.
 */
const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  total,
  onPageChange,
  unit = 'بلاغ',
}) => {
  if (totalPages <= 1) {
    return (
      <div className="border-t border-line px-4 sm:px-6 py-4">
        <p className="eyebrow text-ink-faint text-center">
          {total} {unit}
        </p>
      </div>
    );
  }

  // A window of pages around the current one, with ends always reachable.
  const window: Array<number | 'gap'> = [];
  const push = (value: number | 'gap') => window.push(value);
  const from = Math.max(2, page - 1);
  const to = Math.min(totalPages - 1, page + 1);

  push(1);
  if (from > 2) push('gap');
  for (let index = from; index <= to; index += 1) push(index);
  if (to < totalPages - 1) push('gap');
  if (totalPages > 1) push(totalPages);

  const stepClass =
    'h-9 min-w-9 px-2.5 inline-flex items-center justify-center rounded-sm border border-line bg-paper-lift text-ink-muted text-sm transition-colors hover:border-saudi hover:text-saudi disabled:opacity-40 disabled:pointer-events-none';

  return (
    <nav
      className="border-t border-line px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4"
      aria-label="تصفّح الصفحات"
    >
      <p className="eyebrow text-ink-faint order-2 sm:order-1">
        صفحة {page} من {totalPages} · {total} {unit}
      </p>

      <div className="flex items-center gap-1.5 order-1 sm:order-2">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className={stepClass}
          aria-label="الصفحة السابقة"
        >
          السابق
        </button>

        <div className="flex items-center gap-1">
          {window.map((entry, index) =>
            entry === 'gap' ? (
              <span key={`gap-${index}`} className="px-1 text-ink-faint" aria-hidden>
                ·
              </span>
            ) : (
              <button
                key={entry}
                onClick={() => onPageChange(entry)}
                aria-current={entry === page ? 'page' : undefined}
                className={`h-9 min-w-9 px-2 inline-flex items-center justify-center rounded-sm font-mono text-sm tabular transition-colors ${
                  entry === page
                    ? 'bg-saudi text-paper-lift'
                    : 'border border-line bg-paper-lift text-ink-muted hover:border-saudi hover:text-saudi'
                }`}
              >
                {entry}
              </button>
            ),
          )}
        </div>

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className={stepClass}
          aria-label="الصفحة التالية"
        >
          التالي
        </button>
      </div>
    </nav>
  );
};

export default Pagination;
