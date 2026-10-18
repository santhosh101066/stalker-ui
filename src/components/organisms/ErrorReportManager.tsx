import React, { useEffect, useState } from 'react';
import {
  getAdminErrorReports,
  updateAdminErrorReport,
  deleteAdminErrorReport,
  type ErrorReportItem,
} from '@/services/services';
import { toast } from 'react-toastify';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Trash2,
  Mail,
  RefreshCw,
  Tv,
  Monitor,
  MessageSquare,
  Search,
  Filter,
} from 'lucide-react';

export const ErrorReportManager: React.FC = () => {
  const [reports, setReports] = useState<ErrorReportItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<ErrorReportItem | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState<string>('');
  const [sendEmailNotification, setSendEmailNotification] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const data = await getAdminErrorReports();
      setReports(data || []);
      if (selectedReport) {
        const updated = data?.find((r) => r.id === selectedReport.id);
        if (updated) setSelectedReport(updated);
      }
    } catch (err: any) {
      console.error('Failed to load error reports:', err);
      toast.error('Failed to fetch error reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleUpdateStatus = async (
    id: number,
    newStatus: 'open' | 'in_progress' | 'resolved' | 'ignored',
    notes?: string,
    notify?: boolean
  ) => {
    setUpdating(true);
    try {
      const res = await updateAdminErrorReport(id, {
        status: newStatus,
        resolutionNotes: notes,
        sendEmail: notify,
      });

      if (res.success) {
        toast.success(res.message || `Report updated to ${newStatus}`);
        await fetchReports();
      } else {
        toast.error(res.message || 'Failed to update report');
      }
    } catch (err: any) {
      console.error('Error updating report:', err);
      toast.error('Failed to update report');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this error report?')) return;
    try {
      const res = await deleteAdminErrorReport(id);
      if (res.success) {
        toast.success('Report deleted');
        if (selectedReport?.id === id) setSelectedReport(null);
        await fetchReports();
      }
    } catch (err: any) {
      console.error('Error deleting report:', err);
      toast.error('Failed to delete report');
    }
  };

  const filteredReports = reports.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !query ||
      r.errorTitle?.toLowerCase().includes(query) ||
      r.errorMessage?.toLowerCase().includes(query) ||
      r.userEmail?.toLowerCase().includes(query) ||
      r.userName?.toLowerCase().includes(query) ||
      r.mediaInfo?.title?.toLowerCase().includes(query) ||
      r.userComments?.toLowerCase().includes(query);

    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: ErrorReportItem['status']) => {
    switch (status) {
      case 'open':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-400 border border-red-500/20">
            <AlertCircle size={12} />
            Open
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400 border border-amber-500/20">
            <Clock size={12} />
            In Progress
          </span>
        );
      case 'resolved':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 size={12} />
            Resolved
          </span>
        );
      case 'ignored':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-500/10 px-2.5 py-0.5 text-xs font-semibold text-gray-400 border border-gray-500/20">
            Ignored
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header / Filter Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-gray-800 bg-gray-900/40 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
            <AlertCircle size={20} />
          </div>
          <div>
            <h3 className="font-bold text-white sm:text-lg">User Playback Issue Reports</h3>
            <p className="text-xs text-gray-400">
              Track issues reported from player and send resolution emails to users.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search reports or media..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-gray-700/60 bg-gray-800/80 py-2 pl-9 pr-3 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1 rounded-xl border border-gray-700/60 bg-gray-800/80 p-1">
            <Filter size={14} className="ml-2 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent pr-2 py-1 text-xs font-semibold text-gray-300 focus:outline-none"
            >
              <option value="all" className="bg-gray-900 text-gray-200">All Statuses</option>
              <option value="open" className="bg-gray-900 text-gray-200">Open</option>
              <option value="in_progress" className="bg-gray-900 text-gray-200">In Progress</option>
              <option value="resolved" className="bg-gray-900 text-gray-200">Resolved</option>
              <option value="ignored" className="bg-gray-900 text-gray-200">Ignored</option>
            </select>
          </div>

          <button
            onClick={fetchReports}
            className="flex items-center gap-1.5 rounded-xl border border-gray-700/60 bg-gray-800/80 px-3 py-2 text-xs font-semibold text-gray-300 transition-colors hover:bg-gray-700 active:scale-95"
            title="Refresh reports"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Grid: List on Left, Details/Action on Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Reports List */}
        <div className="space-y-3 lg:col-span-7">
          {loading && reports.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-2xl border border-gray-800 bg-gray-900/20 text-sm text-gray-400">
              <RefreshCw className="mr-2 h-5 w-5 animate-spin" /> Loading issue reports...
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-gray-800 bg-gray-900/20 p-6 text-center">
              <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-400" />
              <div className="font-semibold text-gray-200">No reports found</div>
              <p className="mt-1 text-xs text-gray-500">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your filters.'
                  : 'All streams are currently operating without user-reported errors.'}
              </p>
            </div>
          ) : (
            filteredReports.map((report) => {
              const isSelected = selectedReport?.id === report.id;
              return (
                <div
                  key={report.id}
                  onClick={() => {
                    setSelectedReport(report);
                    setResolutionNotes(report.resolutionNotes || '');
                  }}
                  className={`group cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
                    isSelected
                      ? 'border-blue-500/60 bg-blue-950/20 shadow-lg shadow-blue-500/5'
                      : 'border-gray-800/80 bg-gray-900/30 hover:border-gray-700 hover:bg-gray-900/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(report.status)}
                        <h4 className="truncate font-bold text-white text-sm sm:text-base">
                          {report.mediaInfo?.title || 'Unknown Media'}
                        </h4>
                        {report.mediaInfo?.type && (
                          <span className="rounded bg-gray-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gray-400">
                            {report.mediaInfo.type}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 text-xs font-semibold text-red-400">
                        {report.errorTitle}
                      </div>

                      {report.userComments && (
                        <p className="mt-1 line-clamp-2 text-xs text-gray-300">
                          &ldquo;{report.userComments}&rdquo;
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-gray-500">
                        <span className="flex items-center gap-1">
                          <Mail size={12} />
                          {report.userEmail || 'Anonymous'}
                        </span>
                        <span className="flex items-center gap-1">
                          {report.deviceInfo?.isTizen ? (
                            <Tv size={12} className="text-emerald-400" />
                          ) : (
                            <Monitor size={12} />
                          )}
                          {report.deviceInfo?.platform || 'Web'}
                        </span>
                        <span>{new Date(report.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(report.id);
                      }}
                      className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                      title="Delete report"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Detailed Inspector & Resolution Actions */}
        <div className="lg:col-span-5">
          {selectedReport ? (
            <div className="sticky top-20 rounded-2xl border border-gray-800 bg-gray-900/50 p-5 backdrop-blur-md">
              <div className="border-b border-gray-800 pb-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Report Details #{selectedReport.id}
                  </span>
                  {getStatusBadge(selectedReport.status)}
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">
                  {selectedReport.mediaInfo?.title || 'Unknown Media'}
                </h3>
                <div className="mt-1 text-xs text-red-400 font-semibold">
                  {selectedReport.errorTitle}
                </div>
              </div>

              {/* Information Rows */}
              <div className="space-y-3 py-4 text-xs text-gray-300 border-b border-gray-800">
                <div>
                  <div className="text-[11px] font-semibold uppercase text-gray-500">User Details</div>
                  <div className="mt-0.5 text-gray-200">
                    {selectedReport.userName ? `${selectedReport.userName} • ` : ''}
                    {selectedReport.userEmail || 'Guest (No email provided)'}
                  </div>
                </div>

                {selectedReport.userComments && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-gray-500">User Comments</div>
                    <div className="mt-1 rounded-xl bg-gray-800/60 p-2.5 text-gray-200">
                      {selectedReport.userComments}
                    </div>
                  </div>
                )}

                {selectedReport.errorMessage && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-gray-500">Error Message / Stack</div>
                    <div className="mt-1 max-h-24 overflow-y-auto rounded-xl bg-black/40 p-2 font-mono text-[11px] text-red-300">
                      {selectedReport.errorMessage}
                    </div>
                  </div>
                )}

                {selectedReport.mediaInfo?.streamUrl && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-gray-500">Stream URL</div>
                    <div className="mt-1 break-all rounded-xl bg-black/40 p-2 font-mono text-[10px] text-blue-400">
                      {selectedReport.mediaInfo.streamUrl}
                    </div>
                  </div>
                )}
              </div>

              {/* Resolution Form */}
              <div className="pt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Resolution Notes (included in email to user)
                  </label>
                  <textarea
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="e.g. Fixed stream source URL, audio sync corrected, or refreshed playlist link."
                    className="w-full rounded-xl border border-gray-700/60 bg-gray-800/90 p-2.5 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {selectedReport.userEmail && (
                  <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendEmailNotification}
                      onChange={(e) => setSendEmailNotification(e.target.checked)}
                      className="rounded border-gray-700 bg-gray-800 text-blue-600 focus:ring-0"
                    />
                    <span>
                      Send email resolution update to <strong>{selectedReport.userEmail}</strong>
                    </span>
                  </label>
                )}

                {/* Status Action Buttons */}
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={updating}
                    onClick={() =>
                      handleUpdateStatus(
                        selectedReport.id,
                        'resolved',
                        resolutionNotes,
                        sendEmailNotification
                      )
                    }
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition-all hover:bg-emerald-500 active:scale-95 disabled:opacity-50"
                  >
                    <CheckCircle2 size={14} />
                    <span>Mark Resolved & Send Mail</span>
                  </button>

                  <button
                    disabled={updating}
                    onClick={() =>
                      handleUpdateStatus(
                        selectedReport.id,
                        'in_progress',
                        resolutionNotes,
                        false
                      )
                    }
                    className="flex items-center gap-1 rounded-xl bg-amber-600/80 px-3 py-2 text-xs font-bold text-white transition-all hover:bg-amber-600 active:scale-95 disabled:opacity-50"
                  >
                    <Clock size={14} />
                    <span>In Progress</span>
                  </button>

                  <button
                    disabled={updating}
                    onClick={() =>
                      handleUpdateStatus(
                        selectedReport.id,
                        'ignored',
                        resolutionNotes,
                        false
                      )
                    }
                    className="flex items-center gap-1 rounded-xl bg-gray-800 px-3 py-2 text-xs font-semibold text-gray-400 hover:text-white transition-all hover:bg-gray-700 active:scale-95 disabled:opacity-50"
                  >
                    <span>Ignore</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-gray-800 p-6 text-center text-gray-500">
              <MessageSquare className="mb-2 h-8 w-8 text-gray-600" />
              <div className="text-sm font-semibold text-gray-400">No Report Selected</div>
              <p className="mt-1 text-xs">
                Click on any issue report from the list to inspect diagnostic details and send a resolution email.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
