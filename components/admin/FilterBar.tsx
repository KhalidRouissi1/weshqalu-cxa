'use client';

import React from 'react';
import { UrgencyLevel } from '@/types';

/**
 * Cities present in the seeded data. Kept verbatim from the previous inline
 * lists so the filter keeps matching real `district` values.
 */
export const cityOptions = [
  'الدمام',
  'الخبر',
  'الظهران',
  'النعيرية',
  'حفر الباطن',
  'الاحساء',
  'الجبيل',
  'الخفجي',
  'القطيف',
];

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  urgency: string;
  onUrgencyChange: (value: string) => void;
  city: string;
  onCityChange: (value: string) => void;
  /** Omit to hide the repeated-problems toggle. */
  repetitiveOnly?: boolean;
  onRepetitiveOnlyChange?: (value: boolean) => void;
}

const selectClass =
  'field appearance-none cursor-pointer bg-paper-lift pe-9 bg-no-repeat';

const chevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%2355625A' stroke-width='1.5'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5'/%3E%3C/svg%3E\")";

const selectStyle: React.CSSProperties = {
  backgroundImage: chevron,
  backgroundPosition: 'left 0.75rem center',
  backgroundSize: '12px 12px',
};

/** One filter bar, shared by both tabs. */
const FilterBar: React.FC<FilterBarProps> = ({
  search,
  onSearchChange,
  urgency,
  onUrgencyChange,
  city,
  onCityChange,
  repetitiveOnly,
  onRepetitiveOnlyChange,
}) => (
  <div className="flex flex-col lg:flex-row lg:items-end gap-3 lg:gap-4">
    <div className="flex-grow min-w-0">
      <label htmlFor="admin-search" className="eyebrow text-ink-faint block mb-2">
        بحث
      </label>
      <input
        id="admin-search"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        className="field"
        placeholder="ابحث في النص الأصلي أو الملخص"
      />
    </div>

    <div className="flex flex-col sm:flex-row gap-3 lg:gap-4">
      <div className="sm:w-44">
        <label htmlFor="admin-urgency" className="eyebrow text-ink-faint block mb-2">
          الأولوية
        </label>
        <select
          id="admin-urgency"
          value={urgency}
          onChange={(event) => onUrgencyChange(event.target.value)}
          className={selectClass}
          style={selectStyle}
        >
          <option value="All">كل المستويات</option>
          <option value={UrgencyLevel.NORMAL}>عادي</option>
          <option value={UrgencyLevel.DANGEROUS}>خطير</option>
        </select>
      </div>

      <div className="sm:w-44">
        <label htmlFor="admin-city" className="eyebrow text-ink-faint block mb-2">
          المدينة
        </label>
        <select
          id="admin-city"
          value={city}
          onChange={(event) => onCityChange(event.target.value)}
          className={selectClass}
          style={selectStyle}
        >
          <option value="All">كل المدن</option>
          {cityOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {onRepetitiveOnlyChange && (
        <label className="flex items-center gap-2.5 cursor-pointer select-none sm:pb-3 whitespace-nowrap">
          <input
            type="checkbox"
            checked={Boolean(repetitiveOnly)}
            onChange={(event) => onRepetitiveOnlyChange(event.target.checked)}
            className="w-4 h-4 rounded-sm border-line text-saudi accent-saudi"
          />
          <span className="text-sm text-ink-muted">المتكرر فقط</span>
        </label>
      )}
    </div>
  </div>
);

export default FilterBar;
