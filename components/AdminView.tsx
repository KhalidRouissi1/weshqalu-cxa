'use client';

import React, { useState, useMemo } from 'react';
import { ComplaintRecord, UrgencyLevel, Category, Task, ComplaintStatus, ProblemInsight, DashboardStats } from '@/types';
import { Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import jsPDF from 'jspdf';
import { arabicFontBase64, arabicFontName } from '@/lib/fonts';

import { CallFilters } from '@/services/apiService';
import {
  palette,
  categoryColors,
  categoryColorByLabel,
  statusColors,
  statusOrder,
  urgencyLabels,
  urgencyPillClass,
  urgencyColors,
  rampColor,
  formatDate,
} from '@/lib/design';
import MasarRail from '@/components/MasarRail';
import Pagination from '@/components/admin/Pagination';
import FilterBar from '@/components/admin/FilterBar';


interface AdminViewProps {
  complaints: ComplaintRecord[];
  tasks: Task[];
  stats: DashboardStats;
  insights: ProblemInsight[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  filters: CallFilters;
  onFilterChange: (filters: Partial<CallFilters>) => void;
  onPageChange: (page: number) => void;
  onClear: () => void;
  onMarkDone: (id: string | number) => void;
  onCallStatusUpdate: (id: string | number, status: ComplaintStatus, note?: string) => Promise<void>;
  onDelete: (id: string | number) => void;
  onTaskUpdate: (taskId: number, updates: Partial<Task>) => Promise<void>;
}

type SidebarTab = 'home' | 'category';
type CategoryType = Category | 'All';

const AdminView: React.FC<AdminViewProps> = ({
  complaints,
  tasks,
  stats,
  insights,
  pagination,
  filters,
  onFilterChange,
  onPageChange,
  onClear,
  onMarkDone,
  onCallStatusUpdate,
  onDelete,
  onTaskUpdate
}) => {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('home');
  // Local UI state
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [showRepetitiveOnly, setShowRepetitiveOnly] = useState(false);
  const [filterTaskAuthority, setFilterTaskAuthority] = useState<string>('All');
  const [expandedTranscripts, setExpandedTranscripts] = useState<Set<string>>(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const statusNames: Record<ComplaintStatus, string> = {
    received: 'تم الاستلام',
    analyzed: 'تم التحليل',
    assigned: 'تم التوجيه',
    in_progress: 'قيد المعالجة',
    resolved: 'تم الحل',
    closed: 'مغلق',
  };

  // Category mapping with Arabic names
  const categoryNames: Record<Category, string> = {
    'SERVICES': 'الخدمات',
    'INFRASTRUCTURE': 'البنية التحتية',
    'DEVELOPMENT_SUGGESTIONS': 'اقتراحات التطوير',
    'MUNICIPALITIES': 'البلديات',
    'WATER': 'المياه',
    'SECURITY': 'الامن',
    'ELECTRICITY': 'الكهرباء',
    'other': 'أخرى'
  };

  const categories: Category[] = [
    'SERVICES', 'INFRASTRUCTURE',
    'MUNICIPALITIES', 'WATER', 'SECURITY', 'ELECTRICITY', 'other'
  ];

  const authorities = [
    'جهات حكومية وخدمات عامة',
    'البلديات',
    'السلطات البلدية الإقليمية',
    'منصات المشاركة المجتمعية',
    'شركة المياه',
    'شركة الكهرباء',
    'أخرى'
  ];

  // Authority name translation (English → Arabic)
  const authorityTranslations: Record<string, string> = {
    'Electricity Utility': 'شركة الكهرباء',
    'Water Utility': 'شركة المياه',
    'Municipalities': 'البلديات',
    'Regional Municipal Authorities': 'السلطات البلدية الإقليمية',
    'Community Engagement Platforms': 'منصات المشاركة المجتمعية',
    'Government and Public Service Entities': 'جهات حكومية وخدمات عامة',
    'Other': 'أخرى'
  };

  // Authority logo mapping
  const authorityLogos: Record<string, string> = {
    'شركة الكهرباء': '/asset/Saudi-Electricity-Company.png',
    'السلطات البلدية الإقليمية': '/asset/Saudi-regional-municipalities.png',
    'شركة المياه': '/asset/Saudi-Water-Company.png',
    'منصات المشاركة المجتمعية': '/asset/Community-engagement-platforms.png',
    'البلديات': '/asset/logo-amana-municipalities.png',
    'جهات حكومية وخدمات عامة': '/asset/Government-and-service-agencies.png',
    // Also map English names to logos
    'Electricity Utility': '/asset/Saudi-Electricity-Company.png',
    'Water Utility': '/asset/Saudi-Water-Company.png',
    'Municipalities': '/asset/logo-amana-municipalities.png',
    'Regional Municipal Authorities': '/asset/Saudi-regional-municipalities.png',
    'Community Engagement Platforms': '/asset/Community-engagement-platforms.png',
    'Government and Public Service Entities': '/asset/Government-and-service-agencies.png'
  };

  // Helper to get Arabic authority name
  const getArabicAuthorityName = (authority: string | undefined): string => {
    if (!authority) return 'غير محدد';
    return authorityTranslations[authority] || authority;
  };

  // Helper function to split text into lines (max 2 words per line)
  const splitTextIntoLines = (text: string, maxWordsPerLine: number = 2): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    for (let i = 0; i < words.length; i += maxWordsPerLine) {
      lines.push(words.slice(i, i + maxWordsPerLine).join(' '));
    }
    return lines;
  };

  // Keep numbers as regular Western numerals (0123456789) - no conversion
  const toArabicNumerals = (num: number | string): string => {
    return num.toString(); // Return as-is, no conversion
  };

  // Find repetitive problems
  const { repetitiveProblems, repetitiveIds, repetitionCountMap } = useMemo(() => {
    const problemGroups: Map<string, ComplaintRecord[]> = new Map();
    const repetitive: ComplaintRecord[] = [];
    const ids = new Set<string>();
    const countMap = new Map<string, number>();

    complaints.forEach(complaint => {
      if (complaint.duplicate_group && (complaint.duplicate_count || 0) > 1) {
        repetitive.push(complaint);
        ids.add(complaint.id);
        countMap.set(complaint.id, complaint.duplicate_count || 2);
        return;
      }
      const normalizedSummary = complaint.summary.toLowerCase().trim();
      const normalizedKeyPoints = complaint.key_points.map(kp => kp.toLowerCase().trim()).sort().join('|');
      const key = `${normalizedSummary}|${normalizedKeyPoints}`;

      if (!problemGroups.has(key)) {
        problemGroups.set(key, []);
      }
      problemGroups.get(key)!.push(complaint);
    });

    problemGroups.forEach((group) => {
      const count = group.length;
      group.forEach(complaint => {
        countMap.set(complaint.id, count);
      });

      if (count > 1) {
        repetitive.push(...group);
        group.forEach(c => ids.add(c.id));
      }
    });

    return {
      repetitiveProblems: repetitive,
      repetitiveIds: ids,
      repetitionCountMap: countMap
    };
  }, [complaints]);

  const getRepetitionCount = (complaint: ComplaintRecord): number => {
    return repetitionCountMap.get(complaint.id) || 1;
  };

  const formatTranscript = (transcript: string | undefined): string[] => {
    if (!transcript) return [];

    return transcript.split('\n').map(line => {
      line = line.trim();
      if (!line) return '';

      // Handle labels at the END of line (like ":Agent" or ":User")
      if (line.match(/:\s*Agent\s*$/i)) {
        const text = line.replace(/:\s*Agent\s*$/i, '').trim();
        return `مساعد: ${text}`;
      } else if (line.match(/:\s*User\s*$/i)) {
        const text = line.replace(/:\s*User\s*$/i, '').trim();
        return `متصل: ${text}`;
      } else if (line.match(/:\s*USER\s*$/i)) {
        const text = line.replace(/:\s*USER\s*$/i, '').trim();
        return `متصل: ${text}`;
      } else if (line.match(/:\s*AGENT\s*$/i)) {
        const text = line.replace(/:\s*AGENT\s*$/i, '').trim();
        return `مساعد: ${text}`;
      }
      // Handle labels at the BEGINNING of line
      else if (line.match(/^USER\s*:/i)) {
        return line.replace(/^USER\s*:/i, 'متصل:');
      } else if (line.match(/^AGENT\s*:/i)) {
        return line.replace(/^AGENT\s*:/i, 'مساعد:');
      } else if (line.match(/^User\s*:/i)) {
        return line.replace(/^User\s*:/i, 'متصل:');
      } else if (line.match(/^Agent\s*:/i)) {
        return line.replace(/^Agent\s*:/i, 'مساعد:');
      } else if (line.startsWith('متصل:') || line.startsWith('مساعد:') || line.startsWith('المستخدم:') || line.startsWith('المساعد:')) {
        // Also handle old format for backward compatibility
        if (line.startsWith('المستخدم:')) {
          return line.replace('المستخدم:', 'متصل:');
        } else if (line.startsWith('المساعد:')) {
          return line.replace('المساعد:', 'مساعد:');
        }
        return line;
      }
      return line;
    }).filter(line => line.length > 0);
  };

  const toggleTranscript = (complaintId: string) => {
    setExpandedTranscripts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(complaintId)) {
        newSet.delete(complaintId);
      } else {
        newSet.add(complaintId);
      }
      return newSet;
    });
  };

  // PostgreSQL returns compact aggregates so the dashboard never downloads every complaint.
  const statsCalculations = useMemo(() => {
    const chartData = stats.byCategory.map((item) => ({
      name: categoryNames[item.category] || item.category,
      value: item.count,
      category: item.category,
    }));
    // Category colour comes from the shared token map, so a slice and its own
    // pill can no longer disagree about what colour that category is.
    const pieData = chartData.map((item) => ({
      ...item,
      fill: categoryColors[item.category] || categoryColorByLabel[item.name] || palette.inkFaint,
    }));
    const cityData = stats.byCity.map((item) => ({ name: item.city, value: item.count }));
    return { dangerousCount: stats.dangerous, chartData, pieData, cityData };
  }, [stats]);

  // Use computed stats with defaults (rename to avoid conflict with props.stats)
  const computedStats = useMemo(() => {
    const computed = statsCalculations;
    return {
      dangerousCount: computed.dangerousCount || 0,
      chartData: computed.chartData || [],
      pieData: computed.pieData || [],
      cityData: computed.cityData || []
    };
  }, [statsCalculations]);

  const filteredComplaints = useMemo(() => {
    // Current complaints are already filtered by server (category, urgency, search)
    // We only apply client-side filters here
    let baseComplaints = showRepetitiveOnly ? repetitiveProblems : complaints;

    return baseComplaints.filter(c => {
      // Server handles: category, urgency, search
      // Client handles: city, repetitive
      const matchesCity = selectedCity === 'All' || (c.district && c.district.includes(selectedCity));
      return matchesCity;
    });
  }, [complaints, selectedCity, showRepetitiveOnly, repetitiveProblems]);

  const filteredTasks = useMemo(() => {
    if (filterTaskAuthority === 'All') return tasks;
    return tasks.filter(t => t.authority === filterTaskAuthority);
  }, [tasks, filterTaskAuthority]);

  const reportsStats = useMemo(() => {
    const totalCalls = stats.total;
    const authorityCounts: Record<string, number> = {};
    tasks.forEach(t => {
      authorityCounts[t.authority] = (authorityCounts[t.authority] || 0) + 1;
    });
    const pendingTasks = tasks.filter(t => t.status === 'pending').length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;

    return {
      totalCalls,
      authorityCounts,
      pendingTasks,
      completedTasks,
      totalTasks: tasks.length
    };
  }, [stats.total, tasks]);

  // Category-specific complaints logic moved to server filtering
  // We use filteredComplaints directly now as the server returns what we asked for
  const categoryComplaints = filteredComplaints;

  // Calculate category stats from full stats data (not paginated)
  const categoryStats = useMemo(() => {
    if (filters.category === 'All') {
      return { total: stats.total, dangerous: stats.dangerous, repetitive: stats.repetitive };
    }
    const category = stats.byCategory.find((item) => item.category === filters.category);
    return {
      total: category?.count || 0,
      dangerous: category?.dangerous || 0,
      repetitive: category?.repetitive || 0,
    };
  }, [stats, filters.category]);

  const generatePDFReport = () => {
    const currentDate = new Date();
    const reportDate = `${currentDate.getDate()} ${currentDate.toLocaleDateString('ar-SA', { month: 'long' })} ${currentDate.getFullYear()}`;

    const doc = new jsPDF();

    doc.addFileToVFS(`${arabicFontName}.ttf`, arabicFontBase64);
    doc.addFont(`${arabicFontName}.ttf`, arabicFontName, 'normal');
    doc.addFont(`${arabicFontName}.ttf`, arabicFontName, 'bold');

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let yPosition = 20;
    const margin = 20;
    const lineHeight = 7;

    const hasArabic = (text: string): boolean => {
      return /[\u0600-\u06FF]/.test(text);
    };

    const addTextWithFont = (text: string, x: number, y: number, fontSize: number = 12, isBold: boolean = false, color: number[] = [0, 0, 0], maxWidth?: number, align: 'left' | 'center' | 'right' = 'right') => {
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);

      const width = maxWidth || (pageWidth - 2 * margin - x);

      // Don't convert numbers - keep as regular Western numerals
      let processedText = text;
      if (hasArabic(text)) {
        doc.setFont(arabicFontName, isBold ? 'bold' : 'normal');
      } else {
        doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      }

      const lines = doc.splitTextToSize(processedText, width);
      doc.text(lines, x, y, { align });
      return lines.length * lineHeight;
    };

    doc.setFillColor(0, 108, 53);
    doc.rect(0, 0, pageWidth, 40, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont(arabicFontName, 'bold');
    doc.text('شفالوا — تقرير البلاغات', pageWidth / 2, 15, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont(arabicFontName, 'normal');
    doc.text('منصة برمجان المدينه', pageWidth / 2, 25, { align: 'center' });
    doc.setFontSize(10);
    addTextWithFont(`تاريخ التقرير: ${reportDate}`, pageWidth / 2, 35, 10, false, [255, 255, 255], pageWidth - 2 * margin, 'center');

    yPosition = 50;

    // Calculate column widths for RTL layout
    const colWidth = (pageWidth - 4 * margin) / 3;
    const col1Right = pageWidth - margin;
    const col1Left = col1Right - colWidth;
    const col2Right = col1Left - margin;
    const col2Left = col2Right - colWidth;
    const col3Right = col2Left - margin;
    const col3Left = col3Right - colWidth;

    // Draw boxes (RTL: right to left)
    doc.setFillColor(247, 248, 245);
    doc.rect(col1Left, yPosition, colWidth, 30, 'F');
    doc.rect(col2Left, yPosition, colWidth, 30, 'F');
    doc.rect(col3Left, yPosition, colWidth, 30, 'F');

    // Labels (right-aligned in each box)
    doc.setTextColor(85, 98, 90);
    doc.setFontSize(9);
    addTextWithFont('إجمالي المكالمات', col1Right - 5, yPosition + 8, 9, false, [85, 98, 90], colWidth - 10, 'right');
    addTextWithFont('المهام المعلقة', col2Right - 5, yPosition + 8, 9, false, [85, 98, 90], colWidth - 10, 'right');
    addTextWithFont('المهام المكتملة', col3Right - 5, yPosition + 8, 9, false, [85, 98, 90], colWidth - 10, 'right');

    // Numbers (centered in each box)
    doc.setTextColor(26, 36, 31);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    const totalCallsStr = reportsStats.totalCalls.toString();
    const pendingTasksStr = reportsStats.pendingTasks.toString();
    const completedTasksStr = reportsStats.completedTasks.toString();
    doc.text(totalCallsStr, (col1Left + col1Right) / 2, yPosition + 25, { align: 'center' });
    doc.text(pendingTasksStr, (col2Left + col2Right) / 2, yPosition + 25, { align: 'center' });
    doc.text(completedTasksStr, (col3Left + col3Right) / 2, yPosition + 25, { align: 'center' });

    yPosition += 45;

    doc.setFillColor(0, 108, 53);
    doc.rect(margin, yPosition, pageWidth - 2 * margin, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    addTextWithFont('المهام حسب الجهة', pageWidth - margin - 5, yPosition + 6, 12, true, [255, 255, 255], pageWidth - 2 * margin - 10, 'right');

    yPosition += 20;

    // Calculate max value for scaling
    const maxValue = Math.max(...authorities.map(auth => reportsStats.authorityCounts[auth] || 0), 1);
    const chartWidth = pageWidth - 2 * margin;
    const chartHeight = 60; // Reduced height for two rows
    const maxBarHeight = chartHeight - 30; // Leave space for labels

    // Split authorities into two rows
    const midPoint = Math.ceil(authorities.length / 2);
    const firstRow = authorities.slice(0, midPoint);
    const secondRow = authorities.slice(midPoint);

    const drawBarRow = (authList: string[], rowIndex: number) => {
      const rowBarWidth = (chartWidth - (authList.length - 1) * 5) / authList.length;
      const startX = margin;
      const startY = yPosition + (rowIndex * (chartHeight + 20));

      // Draw bars
      doc.setFontSize(9);
      authList.forEach((auth, index) => {
        const value = reportsStats.authorityCounts[auth] || 0;
        const barHeight = maxValue > 0 ? (value / maxValue) * maxBarHeight : 0;
        const xPos = startX + index * (rowBarWidth + 5);
        const yPos = startY + maxBarHeight - barHeight;

        // Draw bar
        doc.setFillColor(0, 108, 53);
        doc.rect(xPos, yPos, rowBarWidth, barHeight, 'F');

        // Draw value on top of bar if there's space
        if (barHeight > 8) {
          doc.setTextColor(26, 36, 31);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text(value.toString(), xPos + rowBarWidth / 2, yPos - 2, { align: 'center' });
        }
      });

      // Draw labels under bars
      const labelY = startY + maxBarHeight + 5;
      doc.setFontSize(8);
      doc.setFont(arabicFontName, 'normal');
      doc.setTextColor(26, 36, 31);
      const labelHeight = 8;

      authList.forEach((auth, index) => {
        const xPos = startX + index * (rowBarWidth + 5);
        const labelLines = splitTextIntoLines(auth, 2);

        // Draw each line of the label
        labelLines.forEach((line, lineIndex) => {
          addTextWithFont(line, xPos + rowBarWidth / 2, labelY + (lineIndex * labelHeight), 8, false, [26, 36, 31], rowBarWidth, 'center');
        });
      });

      return labelY + (Math.max(...authList.map(a => splitTextIntoLines(a, 2).length)) * labelHeight) + 5;
    };

    // Draw first row
    const firstRowEndY = drawBarRow(firstRow, 0);

    // Draw second row
    if (secondRow.length > 0) {
      yPosition = firstRowEndY + 10;
      const secondRowEndY = drawBarRow(secondRow, 0);
      yPosition = secondRowEndY;
    } else {
      yPosition = firstRowEndY;
    }

    yPosition += 10;

    yPosition += 10;

    if (yPosition > pageHeight - 40) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFillColor(0, 108, 53);
    doc.rect(margin, yPosition, pageWidth - 2 * margin, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    addTextWithFont('تفاصيل المكالمات', pageWidth - margin - 5, yPosition + 6, 12, true, [255, 255, 255], pageWidth - 2 * margin - 10, 'right');

    yPosition += 15;

    doc.setFillColor(233, 235, 229);
    doc.rect(margin, yPosition, pageWidth - 2 * margin, 8, 'F');
    doc.setTextColor(26, 36, 31);
    doc.setFontSize(9);
    const colWidths = [15, 50, 40, 30, 35];
    const headers = ['ID', 'الاسم', 'الفئة', 'الأولوية', 'التاريخ'];
    let xPos = pageWidth - margin - 5;
    headers.forEach((header, idx) => {
      addTextWithFont(header, xPos, yPosition + 6, 9, true, [26, 36, 31], colWidths[idx] - 2, 'right');
      xPos -= colWidths[headers.length - 1 - idx];
    });

    yPosition += 12;

    doc.setFontSize(8);
    complaints.slice(0, 50).forEach(call => {
      if (yPosition > pageHeight - 15) {
        doc.addPage();
        yPosition = 20;
        doc.setFillColor(233, 235, 229);
        doc.rect(margin, yPosition, pageWidth - 2 * margin, 8, 'F');
        xPos = pageWidth - margin - 5;
        headers.forEach((header, idx) => {
          addTextWithFont(header, xPos, yPosition + 6, 9, true, [26, 36, 31], colWidths[idx] - 2, 'right');
          xPos -= colWidths[headers.length - 1 - idx];
        });
        yPosition += 12;
      }

      xPos = pageWidth - margin - 5;
      const rowData = [
        toArabicNumerals(call.id),
        call.full_name || 'غير متوفر',
        categoryNames[call.category as Category] || call.category,
        call.urgency_level === UrgencyLevel.DANGEROUS ? 'خطير' : 'عادي',
        (() => {
          const d = new Date(call.timestamp);
          return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
        })()
      ];
      rowData.forEach((data, idx) => {
        addTextWithFont(data, xPos, yPosition, 8, false, [26, 36, 31], colWidths[headers.length - 1 - idx] - 2, 'right');
        xPos -= colWidths[headers.length - 1 - idx];
      });
      yPosition += lineHeight + 3;
    });

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(85, 98, 90);
      addTextWithFont(
        `© 2026 منصة الخدمات العامة السعودية بالذكاء الاصطناعي • الصفحة ${i} من ${totalPages}`,
        pageWidth / 2,
        pageHeight - 10,
        8,
        false,
        [85, 98, 90],
        pageWidth - 2 * margin,
        'center'
      );
    }

    doc.save(`Saudi-Citizen-Support-Report-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // Generate PDF for individual call
  const generateCallPDF = (complaint: ComplaintRecord) => {
    const currentDate = new Date();
    const reportDate = `${currentDate.getDate()} ${currentDate.toLocaleDateString('ar-SA', { month: 'long' })} ${currentDate.getFullYear()}`;

    const doc = new jsPDF();

    doc.addFileToVFS(`${arabicFontName}.ttf`, arabicFontBase64);
    doc.addFont(`${arabicFontName}.ttf`, arabicFontName, 'normal');
    doc.addFont(`${arabicFontName}.ttf`, arabicFontName, 'bold');

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let yPosition = 20;
    const margin = 20;
    const lineHeight = 7;

    const hasArabic = (text: string): boolean => {
      return /[\u0600-\u06FF]/.test(text);
    };

    const addTextWithFont = (text: string, x: number, y: number, fontSize: number = 12, isBold: boolean = false, color: number[] = [0, 0, 0], maxWidth?: number, align: 'left' | 'center' | 'right' = 'left') => {
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);

      const width = maxWidth || (pageWidth - 2 * margin - x);

      if (hasArabic(text)) {
        doc.setFont(arabicFontName, isBold ? 'bold' : 'normal');
      } else {
        doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      }

      const lines = doc.splitTextToSize(text, width);
      doc.text(lines, x, y, { align });
      return lines.length * lineHeight;
    };

    // Header
    doc.setFillColor(0, 108, 53);
    doc.rect(0, 0, pageWidth, 40, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont(arabicFontName, 'bold');
    doc.text('تفاصيل المكالمة', pageWidth / 2, 20, { align: 'center' });
    doc.setFontSize(10);
    addTextWithFont(`تاريخ التقرير: ${reportDate}`, pageWidth / 2, 32, 10, false, [255, 255, 255], pageWidth - 2 * margin, 'center');

    yPosition = 50;

    // Call Details
    doc.setTextColor(26, 36, 31);
    doc.setFontSize(14);
    doc.setFont(arabicFontName, 'bold');
    addTextWithFont('معلومات المكالمة', pageWidth - margin, yPosition, 14, true, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += 10;

    doc.setFontSize(11);
    doc.setFont(arabicFontName, 'normal');
    addTextWithFont(`الاسم: ${complaint.full_name || 'غير متوفر'}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += lineHeight + 2;
    addTextWithFont(`رقم الهاتف: ${complaint.phone_number || 'غير متوفر'}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += lineHeight + 2;
    if (complaint.district) {
      addTextWithFont(`الحي: ${complaint.district}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
      yPosition += lineHeight + 2;
    }
    if (complaint.neighborhood) {
      addTextWithFont(`الحي الفرعي: ${complaint.neighborhood}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
      yPosition += lineHeight + 2;
    }
    addTextWithFont(`الفئة: ${categoryNames[complaint.category as Category] || complaint.category}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += lineHeight + 2;
    addTextWithFont(`الأولوية: ${complaint.urgency_level === UrgencyLevel.DANGEROUS ? 'خطير' : 'عادي'}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += lineHeight + 2;
    addTextWithFont(`الجهة: ${getArabicAuthorityName(complaint.authority)}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += lineHeight + 2;
    const callDate = new Date(complaint.timestamp);
    const dateStr = `${callDate.getDate()}/${callDate.getMonth() + 1}/${callDate.getFullYear()} ${callDate.getHours()}:${String(callDate.getMinutes()).padStart(2, '0')}`;
    addTextWithFont(`التاريخ: ${dateStr}`, pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += lineHeight + 5;

    // Transcript
    if (yPosition > pageHeight - 60) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(14);
    doc.setFont(arabicFontName, 'bold');
    addTextWithFont('المحادثة', pageWidth - margin, yPosition, 14, true, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += 10;

    doc.setFontSize(10);
    doc.setFont(arabicFontName, 'normal');
    const transcriptText = complaint.transcript || complaint.original_text || 'لا يوجد نص';
    const transcriptHeight = addTextWithFont(transcriptText, pageWidth - margin, yPosition, 10, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += transcriptHeight + 10;

    // Summary
    if (yPosition > pageHeight - 60) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(14);
    doc.setFont(arabicFontName, 'bold');
    addTextWithFont('ملخص الذكاء الاصطناعي', pageWidth - margin, yPosition, 14, true, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += 10;

    doc.setFontSize(11);
    doc.setFont(arabicFontName, 'normal');
    const summaryHeight = addTextWithFont(complaint.summary || 'لا يوجد ملخص', pageWidth - margin, yPosition, 11, false, [26, 36, 31], pageWidth - 2 * margin, 'right');
    yPosition += summaryHeight + 10;

    // Key Points
    if (complaint.key_points && complaint.key_points.length > 0) {
      if (yPosition > pageHeight - 40) {
        doc.addPage();
        yPosition = 20;
      }

      doc.setFontSize(14);
      doc.setFont(arabicFontName, 'bold');
      addTextWithFont('النقاط الرئيسية', pageWidth - margin, yPosition, 14, true, [26, 36, 31], pageWidth - 2 * margin, 'right');
      yPosition += 10;

      doc.setFontSize(10);
      doc.setFont(arabicFontName, 'normal');
      complaint.key_points.forEach((point, idx) => {
        if (yPosition > pageHeight - 20) {
          doc.addPage();
          yPosition = 20;
        }
        addTextWithFont(`• ${point}`, pageWidth - margin - 5, yPosition, 10, false, [26, 36, 31], pageWidth - 2 * margin - 10, 'right');
        yPosition += lineHeight + 2;
      });
    }

    // Footer
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(85, 98, 90);
      addTextWithFont(
        `© 2026 منصة الخدمات العامة السعودية بالذكاء الاصطناعي • الصفحة ${i} من ${totalPages}`,
        pageWidth / 2,
        pageHeight - 10,
        8,
        false,
        [85, 98, 90],
        pageWidth - 2 * margin,
        'center'
      );
    }

    // Save PDF immediately
    doc.save(`Call-${complaint.id}-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const statusCounts = useMemo(() => {
    const counts: Partial<Record<ComplaintStatus, number>> = {};
    stats.byStatus.forEach((entry) => {
      counts[entry.status] = entry.count;
    });
    return counts;
  }, [stats.byStatus]);

  const categoryLegend = useMemo(
    () => computedStats.pieData.slice().sort((a, b) => b.value - a.value),
    [computedStats.pieData],
  );

  const activeCategoryLabel =
    filters.category === 'All' ? 'كل الفئات' : categoryNames[filters.category as Category] ?? 'الفئات';

  /* -------------------------------------------------------------- */

  const NavItem: React.FC<{
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    label: string;
  }> = ({ active, onClick, icon, label }) => (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center rounded-sm transition-colors ${
        sidebarOpen ? 'gap-3 px-3' : 'justify-center px-2'
      } py-2.5 ${
        active
          ? 'bg-white/10 text-paper-lift'
          : 'text-paper-lift/55 hover:text-paper-lift hover:bg-white/5'
      }`}
      title={sidebarOpen ? undefined : label}
    >
      <span className="flex-shrink-0">{icon}</span>
      {sidebarOpen && <span className="text-sm">{label}</span>}
    </button>
  );

  const homeIcon = (
    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  );

  const layersIcon = (
    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5" />
    </svg>
  );

  /** A figure cell in the instrument panel. Mono numeral, eyebrow label, no chrome. */
  const Figure: React.FC<{ label: string; value: number; tone?: string; note?: string }> = ({
    label,
    value,
    tone,
    note,
  }) => (
    <div className="px-5 py-5 sm:px-6">
      <p className="eyebrow text-ink-faint">{label}</p>
      <p
        className="font-mono text-3xl sm:text-4xl mt-2.5 leading-none tabular"
        style={{ color: tone ?? palette.ink }}
      >
        {value}
      </p>
      {note && <p className="text-xs text-ink-faint mt-2">{note}</p>}
    </div>
  );

  return (
    <div className="flex" dir="rtl">
      {/* ------------------------------ Sidebar ------------------------------ */}
      <aside
        className={`hidden lg:flex flex-col flex-shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-basalt border-l border-white/10 transition-[width] duration-300 ${
          sidebarOpen ? 'w-60' : 'w-16'
        }`}
      >
        <div className="absolute inset-0 text-saudi-lift opacity-[0.05] weave pointer-events-none" aria-hidden />

        <div className={`relative flex items-center border-b border-white/10 px-3 py-3.5 ${sidebarOpen ? 'justify-between' : 'justify-center'}`}>
          {sidebarOpen && <p className="eyebrow text-paper-lift/50">لوحة التحكم</p>}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-sm text-paper-lift/60 hover:text-paper-lift hover:bg-white/10 transition-colors"
            aria-label={sidebarOpen ? 'تصغير القائمة' : 'توسيع القائمة'}
          >
            {/* Sidebar sits on the right, so "collapse" points at the right edge. */}
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d={sidebarOpen ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
            </svg>
          </button>
        </div>

        <nav className="relative flex-1 overflow-y-auto scroll-slim p-2 space-y-1">
          <NavItem active={sidebarTab === 'home'} onClick={() => setSidebarTab('home')} icon={homeIcon} label="الرئيسية" />
          <NavItem active={sidebarTab === 'category'} onClick={() => setSidebarTab('category')} icon={layersIcon} label="الفئات" />

          {sidebarOpen && sidebarTab === 'category' && (
            <ul className="pt-2 pr-3 space-y-0.5 border-r border-white/10 mr-4">
              <li>
                <button
                  onClick={() => onFilterChange({ category: 'All', page: 1 })}
                  className={`w-full text-right px-3 py-1.5 rounded-sm text-[13px] transition-colors ${
                    filters.category === 'All'
                      ? 'text-saudi-lift'
                      : 'text-paper-lift/50 hover:text-paper-lift'
                  }`}
                >
                  كل الفئات
                </button>
              </li>
              {categories.map((category) => {
                const active = filters.category === category;
                return (
                  <li key={category}>
                    <button
                      onClick={() => onFilterChange({ category, page: 1 })}
                      className={`w-full text-right px-3 py-1.5 rounded-sm text-[13px] transition-colors flex items-center gap-2 ${
                        active ? 'text-saudi-lift' : 'text-paper-lift/50 hover:text-paper-lift'
                      }`}
                    >
                      <span
                        className="w-1.5 h-1.5 rotate-45 flex-shrink-0"
                        style={{ backgroundColor: categoryColors[category] ?? palette.inkFaint }}
                        aria-hidden
                      />
                      {categoryNames[category]}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>
      </aside>

      {/* ------------------------------ Main ------------------------------ */}
      <div className="flex-1 min-w-0">
        <div className="px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-[1400px]">
          {/* Page header */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
            <div>
              <p className="eyebrow text-ink-faint">
                {sidebarTab === 'home' ? 'نظرة عامة' : 'تصفّح البلاغات'}
              </p>
              <h1 className="text-2xl sm:text-3xl mt-2">
                {sidebarTab === 'home' ? 'حالة البلاغات الآن' : activeCategoryLabel}
              </h1>
            </div>
            {sidebarTab === 'home' && (
              <button onClick={generatePDFReport} className="btn btn-quiet self-start sm:self-auto py-2.5">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14" />
                </svg>
                نزّل التقرير
              </button>
            )}
          </div>

          {/* Mobile category chips */}
          {sidebarTab === 'category' && (
            <div className="lg:hidden -mx-4 px-4 mb-5 overflow-x-auto scroll-slim">
              <div className="flex gap-2 w-max pb-1">
                <button
                  onClick={() => onFilterChange({ category: 'All', page: 1 })}
                  className={`px-3 py-1.5 rounded-sm text-[13px] border whitespace-nowrap transition-colors ${
                    filters.category === 'All'
                      ? 'bg-saudi text-paper-lift border-saudi'
                      : 'bg-paper-lift text-ink-muted border-line'
                  }`}
                >
                  كل الفئات
                </button>
                {categories.map((category) => (
                  <button
                    key={category}
                    onClick={() => onFilterChange({ category, page: 1 })}
                    className={`px-3 py-1.5 rounded-sm text-[13px] border whitespace-nowrap transition-colors ${
                      filters.category === category
                        ? 'bg-saudi text-paper-lift border-saudi'
                        : 'bg-paper-lift text-ink-muted border-line'
                    }`}
                  >
                    {categoryNames[category]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ============================ HOME ============================ */}
          {sidebarTab === 'home' && (
            <div className="space-y-5">
              {/* Signature use #3: the same rail, now as the operator's funnel. */}
              <section className="relative rounded-lg bg-basalt text-paper-lift overflow-hidden">
                <div className="absolute inset-0 text-saudi-lift opacity-[0.06] weave" aria-hidden />
                <div className="relative px-5 sm:px-8 py-7">
                  <div className="flex items-baseline justify-between gap-4 mb-7">
                    <p className="eyebrow text-paper-lift/50">مسار البلاغات</p>
                    <p className="eyebrow text-paper-lift/40">
                      {stats.total} بلاغ في النظام
                    </p>
                  </div>
                  <MasarRail
                    activeIndex={-1}
                    tone="dark"
                    diagram
                    counts={statusCounts}
                    animate
                  />
                </div>
              </section>

              {/* Instrument panel — one surface, hairline-divided cells. */}
              <section className="panel grid grid-cols-2 lg:grid-cols-4 divide-x divide-x-reverse divide-line [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(-n+2)]:border-line lg:[&>*]:border-b-0">
                <Figure label="إجمالي البلاغات" value={stats.total} />
                <Figure
                  label="حالات خطيرة"
                  value={computedStats.dangerousCount}
                  tone={computedStats.dangerousCount > 0 ? palette.sandstone : undefined}
                  note={computedStats.dangerousCount > 0 ? 'تحتاج معالجة عاجلة' : 'لا شيء عاجل'}
                />
                <Figure label="مهام معلّقة" value={reportsStats.pendingTasks} tone={palette.amber} />
                <Figure label="مهام مكتملة" value={reportsStats.completedTasks} tone={palette.saudi} />
              </section>

              {/* Charts */}
              <div className="grid lg:grid-cols-2 gap-5">
                <section className="panel p-5 sm:p-6">
                  <h2 className="text-base mb-1">توزيع الفئات</h2>
                  <p className="text-xs text-ink-faint mb-4">نسبة البلاغات من كل فئة</p>

                  {categoryLegend.length === 0 ? (
                    <p className="text-sm text-ink-faint py-16 text-center">لا توجد بيانات بعد</p>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center gap-6">
                      <div className="relative w-full sm:w-48 h-48 flex-shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={computedStats.pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={54}
                              outerRadius={80}
                              paddingAngle={2}
                              dataKey="value"
                              stroke={palette.paperLift}
                              strokeWidth={2}
                            >
                              {computedStats.pieData.map((entry) => (
                                <Cell key={entry.name} fill={entry.fill} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                background: palette.paperLift,
                                border: `1px solid ${palette.line}`,
                                borderRadius: 5,
                                fontSize: 12,
                                fontFamily: 'Readex Pro, sans-serif',
                                boxShadow: 'none',
                              }}
                              formatter={(value: any) => [`${value} بلاغ`, '']}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        {/* The total lives in the hole — the chart's own question answered. */}
                        <div className="absolute inset-0 grid place-items-center pointer-events-none">
                          <div className="text-center">
                            <p className="font-mono text-2xl leading-none tabular">{stats.total}</p>
                            <p className="eyebrow text-ink-faint mt-1">بلاغ</p>
                          </div>
                        </div>
                      </div>

                      {/* Our own legend: diamond swatch, label, count. */}
                      <ul className="flex-1 w-full space-y-2">
                        {categoryLegend.map((entry) => (
                          <li key={entry.name} className="flex items-center gap-2.5 text-sm">
                            <span
                              className="w-2 h-2 rotate-45 flex-shrink-0"
                              style={{ backgroundColor: entry.fill }}
                              aria-hidden
                            />
                            <span className="flex-1 truncate text-ink-muted">{entry.name}</span>
                            <span className="font-mono text-ink tabular">{entry.value}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                <section className="panel p-5 sm:p-6">
                  <h2 className="text-base mb-1">البلاغات حسب المدينة</h2>
                  <p className="text-xs text-ink-faint mb-5">الأكثر أولًا</p>
                  {computedStats.cityData.length === 0 ? (
                    <p className="text-sm text-ink-faint py-16 text-center">لا توجد بيانات بعد</p>
                  ) : (
                    /*
                      Plain HTML rather than Recharts. A vertical BarChart puts its
                      category axis at the left edge, which in an RTL document lands
                      the city names on top of the bars themselves. Ranked bars are
                      trivial in CSS, read right-to-left for free, and stay legible
                      to a screen reader as a list.
                    */
                    <ul className="space-y-2.5">
                      {computedStats.cityData.map((entry, index) => {
                        const max = Math.max(...computedStats.cityData.map((c) => c.value), 1);
                        return (
                          <li
                            key={entry.name}
                            className="grid grid-cols-[80px_1fr_32px] sm:grid-cols-[96px_1fr_36px] items-center gap-3"
                          >
                            <span className="text-[13px] text-ink-muted truncate">{entry.name}</span>
                            <span className="h-5 rounded-sm bg-paper-sunk overflow-hidden">
                              <span
                                className="block h-full rounded-sm transition-[width] duration-700 ease-out"
                                style={{
                                  width: `${Math.max((entry.value / max) * 100, 2)}%`,
                                  backgroundColor: rampColor(index, computedStats.cityData.length),
                                }}
                              />
                            </span>
                            <span className="font-mono text-[13px] tabular text-left">{entry.value}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>

              {/* Insights */}
              <section className="panel overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-line flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base">أنماط متكررة</h2>
                    <p className="text-xs text-ink-faint mt-1">
                      بلاغات متشابهة مجمّعة، مع السبب المرجّح والتوصية
                    </p>
                  </div>
                  {insights.length > 0 && (
                    <span className="pill bg-amber-wash text-amber flex-shrink-0">
                      {insights.length} نمط
                    </span>
                  )}
                </div>

                {insights.length === 0 ? (
                  <div className="px-5 sm:px-6 py-12 text-center">
                    <span className="inline-block w-2.5 h-2.5 rotate-45 bg-line mb-4" aria-hidden />
                    <p className="text-sm text-ink-muted">لم يُرصد أي نمط متكرر بعد</p>
                    <p className="text-xs text-ink-faint mt-1.5">
                      يظهر النمط هنا عند تشابه بلاغين أو أكثر.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-line">
                    {insights.map((insight) => (
                      <article key={insight.group_key} className="px-5 sm:px-6 py-5">
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              <span className="pill bg-amber-wash text-amber font-mono">
                                ×{insight.occurrence_count}
                              </span>
                              <span
                                className="pill"
                                style={{
                                  backgroundColor: `${categoryColors[insight.category] ?? palette.inkFaint}14`,
                                  color: categoryColors[insight.category] ?? palette.inkFaint,
                                }}
                              >
                                {categoryNames[insight.category] ?? insight.category}
                              </span>
                              <span className="text-xs text-ink-faint">
                                {insight.city || 'عدة مواقع'}
                              </span>
                            </div>
                            <h3 className="text-[15px] leading-snug">{insight.title}</h3>
                          </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-3">
                          <div className="rounded border border-line bg-paper/60 p-3.5">
                            <p className="eyebrow text-ink-faint mb-1.5">السبب المرجّح</p>
                            <p className="text-sm text-ink-muted leading-relaxed">{insight.root_cause}</p>
                          </div>
                          <div className="rounded border border-saudi/20 bg-saudi-wash p-3.5">
                            <p className="eyebrow text-saudi mb-1.5">التوصية</p>
                            <p className="text-sm text-saudi-deep leading-relaxed">{insight.recommendation}</p>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {/* Recent calls */}
              <section className="panel overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-line">
                  <div className="flex items-baseline justify-between gap-4 mb-4">
                    <h2 className="text-base">أحدث البلاغات</h2>
                    <p className="eyebrow text-ink-faint">
                      {complaints.length} من {pagination.total}
                    </p>
                  </div>
                  <FilterBar
                    search={filters.search || ''}
                    onSearchChange={(value) => onFilterChange({ search: value, page: 1 })}
                    urgency={filters.urgency || 'All'}
                    onUrgencyChange={(value) => onFilterChange({ urgency: value as any, page: 1 })}
                    city={selectedCity}
                    onCityChange={setSelectedCity}
                  />
                </div>

                {filteredComplaints.length === 0 ? (
                  <div className="px-5 sm:px-6 py-16 text-center">
                    <span className="inline-block w-2.5 h-2.5 rotate-45 bg-line mb-4" aria-hidden />
                    <p className="text-sm text-ink-muted">لا بلاغات تطابق هذا التصفية</p>
                    <p className="text-xs text-ink-faint mt-1.5">وسّع نطاق البحث أو أعد ضبط المرشّحات.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {filteredComplaints.slice(0, 10).map((complaint) => {
                      const urgent = complaint.urgency_level === UrgencyLevel.DANGEROUS;
                      const currentStatus = (complaint.status || 'received') as ComplaintStatus;
                      return (
                        <li
                          key={complaint.id}
                          className="px-5 sm:px-6 py-4 hover:bg-paper/60 transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
                            <div className="flex items-start gap-3.5 flex-1 min-w-0">
                              <span
                                className="w-2 h-2 rotate-45 flex-shrink-0 mt-1.5"
                                style={{
                                  backgroundColor:
                                    urgencyColors[complaint.urgency_level] ?? palette.water,
                                }}
                                title={urgencyLabels[complaint.urgency_level] ?? ''}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-medium truncate">
                                    {complaint.full_name || 'مجهول'}
                                  </span>
                                  {complaint.tracking_code && (
                                    <span
                                      dir="ltr"
                                      className="font-mono text-[11px] text-ink-faint tabular"
                                    >
                                      {complaint.tracking_code}
                                    </span>
                                  )}
                                  {repetitiveIds.has(complaint.id) && (
                                    <span className="pill bg-amber-wash text-amber font-mono">
                                      ×{getRepetitionCount(complaint)}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[13px] text-ink-muted mt-1 line-clamp-2 leading-relaxed break-words">
                                  {complaint.summary}
                                </p>
                                <div className="flex items-center gap-2 mt-2 flex-wrap">
                                  <span
                                    className="pill"
                                    style={{
                                      backgroundColor: `${categoryColors[complaint.category] ?? palette.inkFaint}14`,
                                      color: categoryColors[complaint.category] ?? palette.inkFaint,
                                    }}
                                  >
                                    {categoryNames[complaint.category] ?? complaint.category}
                                  </span>
                                  {urgent && (
                                    <span className={`pill ${urgencyPillClass[UrgencyLevel.DANGEROUS]}`}>
                                      خطير
                                    </span>
                                  )}
                                  <span className="eyebrow text-ink-faint">
                                    {formatDate(complaint.timestamp)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0 ps-6 sm:ps-0">
                              <select
                                value={currentStatus}
                                onChange={(event) =>
                                  onCallStatusUpdate(complaint.id, event.target.value as ComplaintStatus)
                                }
                                aria-label="حالة البلاغ"
                                className="rounded-sm border border-line bg-paper-lift px-2.5 py-1.5 text-xs cursor-pointer transition-colors hover:border-saudi"
                                style={{ color: statusColors[currentStatus] }}
                              >
                                {statusOrder.map((status) => (
                                  <option key={status} value={status} style={{ color: palette.ink }}>
                                    {statusNames[status]}
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => generateCallPDF(complaint)}
                                className="btn btn-quiet px-2.5 py-1.5 text-xs"
                                aria-label={`تنزيل تفاصيل بلاغ ${complaint.full_name || complaint.id}`}
                              >
                                PDF
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <Pagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  total={pagination.total}
                  onPageChange={onPageChange}
                />
              </section>
            </div>
          )}

          {/* ============================ CATEGORY ============================ */}
          {sidebarTab === 'category' && (
            <div className="space-y-5">
              <section className="panel p-5 sm:p-6">
                <FilterBar
                  search={filters.search || ''}
                  onSearchChange={(value) => onFilterChange({ search: value, page: 1 })}
                  urgency={filters.urgency || 'All'}
                  onUrgencyChange={(value) => onFilterChange({ urgency: value as any, page: 1 })}
                  city={selectedCity}
                  onCityChange={setSelectedCity}
                  repetitiveOnly={showRepetitiveOnly}
                  onRepetitiveOnlyChange={setShowRepetitiveOnly}
                />
              </section>

              <section className="panel grid grid-cols-3 divide-x divide-x-reverse divide-line">
                <Figure label="إجمالي" value={categoryStats.total} />
                <Figure
                  label="خطيرة"
                  value={categoryStats.dangerous}
                  tone={categoryStats.dangerous > 0 ? palette.sandstone : undefined}
                />
                <Figure
                  label="متكررة"
                  value={categoryStats.repetitive}
                  tone={categoryStats.repetitive > 0 ? palette.amber : undefined}
                />
              </section>

              {categoryComplaints.length === 0 ? (
                <div className="panel border-dashed py-20 text-center">
                  <span className="inline-block w-3 h-3 rotate-45 bg-line mb-5" aria-hidden />
                  <h3 className="text-lg">لا بلاغات هنا</h3>
                  <p className="text-sm text-ink-muted mt-1.5">
                    غيّر الفئة أو وسّع المرشّحات لعرض بلاغات أخرى.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {categoryComplaints.map((complaint) => {
                    const urgent = complaint.urgency_level === UrgencyLevel.DANGEROUS;
                    const currentStatus = (complaint.status || 'received') as ComplaintStatus;
                    const transcriptLines = formatTranscript(complaint.transcript);
                    const isExpanded = expandedTranscripts.has(complaint.id);
                    const visibleLines = isExpanded ? transcriptLines : transcriptLines.slice(0, 3);
                    const logo = complaint.authority ? authorityLogos[complaint.authority] : undefined;

                    return (
                      <article key={complaint.id} className="panel overflow-hidden">
                        {/* Record header */}
                        <div className="px-5 sm:px-6 py-4 border-b border-line flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`pill ${urgencyPillClass[complaint.urgency_level] ?? ''}`}>
                                {urgencyLabels[complaint.urgency_level] ?? complaint.urgency_level}
                              </span>
                              <span
                                className="pill"
                                style={{
                                  backgroundColor: `${categoryColors[complaint.category] ?? palette.inkFaint}14`,
                                  color: categoryColors[complaint.category] ?? palette.inkFaint,
                                }}
                              >
                                {categoryNames[complaint.category] ?? complaint.category}
                              </span>
                              {repetitiveIds.has(complaint.id) && (
                                <span className="pill bg-amber-wash text-amber font-mono">
                                  متكرر ×{getRepetitionCount(complaint)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-3 flex-wrap">
                              <p className="text-sm font-medium">{complaint.full_name || 'مجهول'}</p>
                              {complaint.tracking_code && (
                                <span dir="ltr" className="font-mono text-xs text-ink-faint tabular">
                                  {complaint.tracking_code}
                                </span>
                              )}
                              {complaint.district && (
                                <span className="text-xs text-ink-faint">{complaint.district}</span>
                              )}
                              <span className="eyebrow text-ink-faint">
                                {formatDate(complaint.timestamp)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            {/* The authority marks were declared but never shown. */}
                            {logo && (
                              <img
                                src={logo}
                                alt={getArabicAuthorityName(complaint.authority)}
                                title={getArabicAuthorityName(complaint.authority)}
                                className="w-7 h-7 object-contain opacity-80"
                              />
                            )}
                            <select
                              value={currentStatus}
                              onChange={(event) =>
                                onCallStatusUpdate(complaint.id, event.target.value as ComplaintStatus)
                              }
                              aria-label="حالة البلاغ"
                              className="rounded-sm border border-line bg-paper-lift px-2.5 py-1.5 text-xs cursor-pointer transition-colors hover:border-saudi"
                              style={{ color: statusColors[currentStatus] }}
                            >
                              {statusOrder.map((status) => (
                                <option key={status} value={status} style={{ color: palette.ink }}>
                                  {statusNames[status]}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => generateCallPDF(complaint)}
                              className="btn btn-quiet px-3 py-1.5 text-xs"
                            >
                              PDF
                            </button>
                            <button
                              onClick={() => onDelete(complaint.id)}
                              className="btn btn-danger px-3 py-1.5 text-xs"
                            >
                              حذف
                            </button>
                          </div>
                        </div>

                        {/* Body: conversation beside the analysis */}
                        <div className="grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-line">
                          <div className="px-5 sm:px-6 py-5">
                            <p className="eyebrow text-ink-faint mb-3">المحادثة</p>
                            {visibleLines.length > 0 ? (
                              <>
                                <div className="space-y-2.5">
                                  {visibleLines.map((line, index) => {
                                    const isCaller = line.startsWith('متصل:');
                                    const isAgent = line.startsWith('مساعد:');
                                    return (
                                      <p key={index} className="text-[13px] leading-relaxed">
                                        {(isCaller || isAgent) && (
                                          <span className="eyebrow text-ink-faint me-2">
                                            {isCaller ? 'متصل' : 'مساعد'}
                                          </span>
                                        )}
                                        <span className={isAgent ? 'text-saudi' : 'text-ink'}>
                                          {line.replace(/^(متصل|مساعد):\s*/, '')}
                                        </span>
                                      </p>
                                    );
                                  })}
                                </div>
                                {transcriptLines.length > 3 && (
                                  <button
                                    onClick={() => toggleTranscript(complaint.id)}
                                    className="text-xs text-saudi hover:text-saudi-deep mt-3 underline underline-offset-2"
                                  >
                                    {isExpanded ? 'اطوِ المحادثة' : 'اعرض المحادثة كاملة'}
                                  </button>
                                )}
                              </>
                            ) : (
                              <p className="text-[13px] text-ink-faint leading-relaxed">
                                {complaint.original_text || 'لا يوجد نص محادثة'}
                              </p>
                            )}
                          </div>

                          <div className="px-5 sm:px-6 py-5">
                            <p className="eyebrow text-saudi mb-3">ملخص التحليل</p>
                            <p className="text-sm leading-relaxed mb-4">{complaint.summary}</p>
                            {complaint.key_points?.length > 0 && (
                              <ul className="space-y-1.5">
                                {complaint.key_points.map((point, index) => (
                                  <li key={index} className="flex items-start gap-2.5 text-[13px] text-ink-muted">
                                    <span
                                      className="w-1.5 h-1.5 rotate-45 bg-saudi flex-shrink-0 mt-1.5"
                                      aria-hidden
                                    />
                                    <span className="leading-relaxed">{point}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="panel">
                <Pagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  total={categoryStats.total}
                  onPageChange={onPageChange}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------ Mobile nav ------------------------------ */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-basalt border-t border-white/10">
        <div className="flex items-stretch">
          {([
            ['home', 'الرئيسية', homeIcon],
            ['category', 'الفئات', layersIcon],
          ] as const).map(([tab, label, icon]) => {
            const active = sidebarTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setSidebarTab(tab as SidebarTab)}
                aria-current={active ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center gap-1 py-3 transition-colors ${
                  active ? 'text-saudi-lift' : 'text-paper-lift/50'
                }`}
              >
                {icon}
                <span className="text-[11px]">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default AdminView;
