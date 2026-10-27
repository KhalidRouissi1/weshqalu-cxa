'use client';

import React, { useState, useEffect, useRef } from 'react';
import { UserRole, ComplaintRecord, Task, ComplaintStatus, ProblemInsight, DashboardStats } from '@/types';
import ClientView from '@/components/ClientView';
import AdminView from '@/components/AdminView';
import {
  getCalls,
  createCall,
  deleteCall,
  getTasks,
  updateTask,
  updateCallStatus,
  getProblemInsights,
  CallFilters,
  getStats,
} from '@/services/apiService';

export default function Home() {
  const [role, setRole] = useState<UserRole>(UserRole.CLIENT);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    total: 0,
    dangerous: 0,
    repetitive: 0,
    byCategory: [],
    byCity: [],
    byStatus: [],
  });
  const [insights, setInsights] = useState<ProblemInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  // Ref survives the 10s refresh interval's stale closures.
  const hasLoadedDataRef = useRef(false);

  const [error, setError] = useState<string | null>(null);

  // Pagination & Filter State
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });

  const [filters, setFilters] = useState<CallFilters>({
    page: 1,
    limit: 10,
    authority: 'All',
    category: 'All',
    urgency: 'All',
    search: ''
  });

  // Reusable function to convert API calls to ComplaintRecord format
  const convertCallsToComplaints = (callsData: any[]): ComplaintRecord[] => {
    return callsData.map(call => ({
      id: call.id.toString(),
      timestamp: call.created_at,
      original_text: call.transcript || call.reason_of_call,
      detected_language: 'en', // Default, can be enhanced
      category: call.category as any,
      urgency_level: call.urgent_level as any,
      sentiment: [],
      summary: call.summary,
      key_points: [],
      full_name: call.full_name,
      district: call.district || undefined,
      neighborhood: call.neighborhood || undefined,
      phone_number: call.phone_number,
      authority: call.authority as any,
      reason_of_call: call.reason_of_call,
      transcript: call.transcript,
      city: call.city || undefined,
      tracking_code: call.tracking_code,
      status: call.status,
      priority_score: call.priority_score,
      duplicate_group: call.duplicate_group,
      duplicate_count: call.duplicate_count,
      sla_due_at: call.sla_due_at,
    }));
  };

  // Fetch data from API
  const fetchData = async (showLoading = false) => {
    try {
      // Only show full-page loading on initial load, not on filter changes
      if (showLoading && !initialLoadDone) setLoading(true);
      setError(null);

      const [callsResponse, tasksData, statsData, insightsData] = await Promise.all([
        getCalls(filters),
        getTasks(),
        getStats(),
        getProblemInsights(),
      ]);

      setComplaints(convertCallsToComplaints(callsResponse.calls));
      setPagination({
        page: callsResponse.page,
        limit: filters.limit || 10,
        total: callsResponse.total,
        totalPages: callsResponse.totalPages
      });

      // Ensure tasks have proper types
      setTasks(tasksData.map((task: any) => ({
        ...task,
        authority: task.authority as any
      })));

      setStats(statsData);
      setInsights(insightsData);
      hasLoadedDataRef.current = true;
      setError(null);

      // Mark initial load as done
      if (!initialLoadDone) setInitialLoadDone(true);
    } catch (error) {
      console.error('Error fetching data:', error);
      // Only surface the full error screen when there is nothing to show yet;
      // transient failures during background refresh keep the existing data.
      if (!hasLoadedDataRef.current) {
        setError('لم يستجب مصدر البيانات. تحقّق من اتصال الشبكة ثم أعد المحاولة.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle filter changes from AdminView
  const handleFilterChange = (newFilters: Partial<CallFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters, page: newFilters.page || 1 }));
  };

  // Handle page changes
  const handlePageChange = (newPage: number) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  // Initial fetch and auto-refresh for admin view
  // Initial fetch and re-fetch when filters change
  useEffect(() => {
    if (role === UserRole.ADMIN) {
      fetchData(true);
    }
  }, [role, filters]); // Re-fetch when role or filters change

  // Auto-refresh every 5 seconds (only if no active search/filter interactions to annoying prevent jumps? actually maybe keep it simple)
  // DISABLED auto-refresh for now as it resets pagination cursor if not careful, or we need to pass current filters.
  // We will keep it but make sure it uses current filters.
  useEffect(() => {
    if (role === UserRole.ADMIN) {
      const interval = setInterval(() => {
        fetchData(false);
      }, 10000); // 10s refresh

      return () => clearInterval(interval);
    }
  }, [role, filters]);

  const handleAddComplaint = async (callData: any) => {
    try {
      const newCall = await createCall(callData);
      if (role === UserRole.ADMIN) await fetchData(false);
      return newCall;
    } catch (error) {
      console.error('Error creating call:', error);
      throw error;
    }
  };

  const handleMarkDone = async (id: string | number) => {
    await handleCallStatusUpdate(id, 'resolved', 'تم حل البلاغ من قبل الجهة المختصة');
  };

  const handleCallStatusUpdate = async (id: string | number, status: ComplaintStatus, note?: string) => {
    try {
      await updateCallStatus(Number(id), status, note);
      await fetchData(false);
    } catch (error) {
      console.error('Error updating complaint status:', error);
      alert('فشل تحديث حالة البلاغ. يرجى المحاولة مرة أخرى.');
    }
  };

  const handleTaskUpdate = async (taskId: number, updates: Partial<Task>) => {
    try {
      await updateTask(taskId, updates);
      // Refresh tasks
      const tasksData = await getTasks();
      setTasks(tasksData.map((task: any) => ({
        ...task,
        authority: task.authority as any
      })));
    } catch (error) {
      console.error('Error updating task:', error);
      alert('فشل تحديث المهمة. يرجى المحاولة مرة أخرى.');
    }
  };

  const handleDelete = async (id: string | number) => {
    if (!window.confirm("هل أنت متأكد من حذف هذه المكالمة؟")) {
      return;
    }

    try {
      await deleteCall(Number(id));
      // Refresh data after deletion
      await fetchData(false);
    } catch (error) {
      console.error('Error deleting call:', error);
    }
  };

  const handleClear = () => {
    if (window.confirm("هل أنت متأكد من مسح جميع الشكاوى؟")) {
      // This would need a bulk delete endpoint
      console.log('Bulk delete not implemented yet');
    }
  };

  const handleRoleSwitch = (newRole: UserRole) => {
    if (newRole === UserRole.CLIENT) {
      setError(null);
      setLoading(false);
    }

    // Reset initial load when switching to admin to show loading on first visit
    if (newRole === UserRole.ADMIN && role !== UserRole.ADMIN) {
      setInitialLoadDone(false);
      setLoading(true);
    }
    setRole(newRole);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-basalt text-paper-lift">
        {/* The shemagh weave from the شفالوا mark, at a whisper. */}
        <div className="absolute inset-0 text-saudi-lift opacity-[0.07] weave" aria-hidden />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-2.5 h-2.5 rotate-45 bg-saudi-lift flex-shrink-0" aria-hidden />
              <div className="min-w-0">
                <p className="font-kufi text-lg leading-none tracking-tight">شفالوا</p>
                <p className="eyebrow text-paper-lift/50 mt-1 truncate">برمجان المدينه</p>
              </div>
            </div>

            <nav aria-label="اختيار الواجهة">
              <div className="flex bg-basalt-raised border border-white/10 rounded p-0.5">
                {([
                  [UserRole.CLIENT, 'مواطن'],
                  [UserRole.ADMIN, 'إدارة'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => handleRoleSwitch(value)}
                    aria-current={role === value ? 'page' : undefined}
                    className={`px-4 py-1.5 rounded-sm text-sm transition-colors ${
                      role === value
                        ? 'bg-paper-lift text-basalt font-medium'
                        : 'text-paper-lift/60 hover:text-paper-lift'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </nav>
          </div>
        </div>
      </header>

      <main className="flex-grow">
        {role === UserRole.CLIENT ? (
          <ClientView onSubmission={handleAddComplaint} />
        ) : loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
            <p className="eyebrow text-ink-faint mb-6">جارٍ تحميل لوحة التحكم</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="panel p-5">
                  <div className="h-2.5 w-24 rounded-sm bg-paper-sunk" />
                  <div className="h-8 w-16 rounded-sm bg-paper-sunk mt-4" />
                </div>
              ))}
            </div>
            <div className="panel mt-4 h-64" />
          </div>
        ) : error ? (
          <div className="max-w-xl mx-auto px-4 py-20">
            <div className="panel p-6 border-r-2 border-r-sandstone">
              <p className="eyebrow text-sandstone">تعذّر الاتصال</p>
              <h2 className="text-xl mt-2 mb-2">لا تتوفر بيانات لعرضها</h2>
              <p className="text-sm text-ink-muted leading-relaxed">{error}</p>
              <button onClick={() => fetchData(true)} className="btn btn-primary mt-5">
                إعادة المحاولة
              </button>
            </div>
          </div>
        ) : (
          <AdminView
            complaints={complaints}
            tasks={tasks}
            stats={stats}
            insights={insights}
            pagination={pagination}
            filters={filters}
            onFilterChange={handleFilterChange}
            onPageChange={handlePageChange}
            onClear={handleClear}
            onMarkDone={handleMarkDone}
            onCallStatusUpdate={handleCallStatusUpdate}
            onDelete={handleDelete}
            onTaskUpdate={handleTaskUpdate}
          />
        )}
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="eyebrow text-ink-faint">شفالوا · برمجان المدينه</p>
          <p className="text-xs text-ink-faint">© 2026 · نموذج أولي للمسابقة</p>
        </div>
      </footer>
    </div>
  );
}
