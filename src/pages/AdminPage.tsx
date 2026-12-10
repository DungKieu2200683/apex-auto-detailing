import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  Download,
  Inbox,
  Loader2,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import AdminShell from '../components/AdminShell';
import SeoHead from '../components/SeoHead';
import { useAuth } from '../contexts/AuthContext';

type LeadStatus = 'new' | 'contacted' | 'quoted' | 'done' | 'spam';

interface LeadRecord {
  id: string | number;
  name: string;
  phone: string;
  carModel: string;
  service: string;
  note: string;
  status: string;
  cskhNote: string;
  createdAt: string;
}

interface StatusOption {
  value: LeadStatus;
  label: string;
}

interface LeadEditorProps {
  lead: LeadRecord;
  noteDraft: string;
  onNoteChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onSaveNote: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  saving: boolean;
  saved: boolean;
  confirmingDelete: boolean;
  deleting: boolean;
}

const STATUS_OPTIONS: StatusOption[] = [
  { value: 'new', label: 'Mới nhận' },
  { value: 'contacted', label: 'Đã liên hệ' },
  { value: 'quoted', label: 'Đã báo giá' },
  { value: 'done', label: 'Hoàn tất' },
  { value: 'spam', label: 'Spam' },
];

const CSV_HEADERS: string[] = [
  'ID',
  'Thời gian',
  'Họ tên',
  'Số điện thoại',
  'Dòng xe',
  'Gói dịch vụ',
  'Ghi chú khách',
  'Trạng thái',
  'Ghi chú CSKH',
];

function statusLabel(value: string): string {
  const found = STATUS_OPTIONS.find((option) => option.value === value);
  if (found) return found.label;
  return value.length > 0 ? value : 'Không rõ';
}

function pad2(value: number): string {
  return value < 10 ? '0' + String(value) : String(value);
}

function formatDateTime(value: string): string {
  if (value.length === 0) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return (
    pad2(date.getDate()) +
    '/' +
    pad2(date.getMonth() + 1) +
    '/' +
    String(date.getFullYear()) +
    ' ' +
    pad2(date.getHours()) +
    ':' +
    pad2(date.getMinutes())
  );
}

function getDateStamp(): string {
  const now = new Date();
  return String(now.getFullYear()) + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
}

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function normalizeLead(raw: unknown): LeadRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const idValue = row.id;
  if (typeof idValue !== 'string' && typeof idValue !== 'number') return null;
  const statusText = toText(row.status);
  return {
    id: idValue,
    name: toText(row.name),
    phone: toText(row.phone),
    carModel: toText(row.carModel),
    service: toText(row.service),
    note: toText(row.note),
    status: statusText.length > 0 ? statusText : 'new',
    cskhNote: toText(row.cskhNote),
    createdAt: toText(row.createdAt),
  };
}

function extractLeads(data: unknown): LeadRecord[] {
  if (!data || typeof data !== 'object') {
    throw new Error('Dữ liệu danh sách khách đặt lịch sai định dạng.');
  }
  const raw = (data as { leads?: unknown }).leads;
  if (!Array.isArray(raw)) {
    throw new Error('Dữ liệu danh sách khách đặt lịch sai định dạng.');
  }
  const rows: LeadRecord[] = [];
  raw.forEach((item) => {
    const normalized = normalizeLead(item);
    if (normalized) rows.push(normalized);
  });
  return rows;
}

function authHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }
  return headers;
}

function jsonHeaders(token: string | null): Record<string, string> {
  const headers = authHeaders(token);
  headers['Content-Type'] = 'application/json';
  return headers;
}

async function readError(res: Response): Promise<string | null> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === 'object') {
      const raw = (data as { error?: unknown }).error;
      if (typeof raw === 'string' && raw.trim().length > 0) return raw;
    }
  } catch {
    // Phản hồi không phải JSON: bỏ qua.
  }
  return null;
}

function readDraft(notes: Record<string, string>, key: string, fallback: string): string {
  const value = notes[key];
  return typeof value === 'string' ? value : fallback;
}

function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function escapeCsvCell(value: string): string {
  const text = value;
  const needsQuotes =
    text.indexOf('"') >= 0 ||
    text.indexOf(',') >= 0 ||
    text.indexOf('\n') >= 0 ||
    text.indexOf('\r') >= 0;
  if (!needsQuotes) return text;
  return '"' + text.split('"').join('""') + '"';
}

function statCardClass(active: boolean): string {
  const base = 'rounded-2xl border p-4 text-left transition-colors';
  return active
    ? base + ' border-[#D4AF37] bg-[#141821]'
    : base + ' border-white/10 bg-[#141821] hover:border-white/25';
}

const LeadEditor: React.FC<LeadEditorProps> = ({
  lead,
  noteDraft,
  onNoteChange,
  onStatusChange,
  onSaveNote,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  saving,
  saved,
  confirmingDelete,
  deleting,
}) => {
  const hasKnownStatus = STATUS_OPTIONS.some((option) => option.value === lead.status);

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-2'>
        <select
          value={lead.status}
          onChange={(event) => onStatusChange(event.target.value)}
          disabled={saving || deleting}
          aria-label='Trạng thái khách đặt lịch'
          className='rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs font-medium text-slate-100 focus:border-[#D4AF37] focus:outline-none disabled:opacity-60'
        >
          {hasKnownStatus ? null : <option value={lead.status}>{statusLabel(lead.status)}</option>}
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {saving ? (
          <span className='inline-flex items-center gap-1 text-xs text-slate-400'>
            <Loader2 className='h-3.5 w-3.5 animate-spin text-[#D4AF37]' />
            Đang lưu...
          </span>
        ) : null}
        {!saving && saved ? (
          <span className='inline-flex items-center gap-1 text-xs font-medium text-emerald-400'>
            <CheckCircle2 className='h-3.5 w-3.5' />
            Đã lưu
          </span>
        ) : null}
      </div>

      <div className='flex flex-col gap-2 sm:flex-row'>
        <input
          type='text'
          value={noteDraft}
          onChange={(event) => onNoteChange(event.target.value)}
          placeholder='Ghi chú CSKH...'
          aria-label='Ghi chú CSKH'
          className='w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none'
        />
        <button
          type='button'
          onClick={onSaveNote}
          disabled={saving || deleting}
          className='shrink-0 rounded-xl border border-[#D4AF37]/50 px-3 py-2 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/10 disabled:cursor-not-allowed disabled:opacity-60'
        >
          Lưu
        </button>
      </div>

      {confirmingDelete ? (
        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-xs text-rose-300'>Xoá khách này?</span>
          <button
            type='button'
            onClick={onConfirmDelete}
            disabled={deleting}
            className='inline-flex items-center gap-1 rounded-xl bg-[#E11D48] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#be123c] disabled:opacity-60'
          >
            <Trash2 className='h-3.5 w-3.5' />
            {deleting ? 'Đang xoá...' : 'Xác nhận xoá'}
          </button>
          <button
            type='button'
            onClick={onCancelDelete}
            disabled={deleting}
            className='inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:text-white disabled:opacity-60'
          >
            <X className='h-3.5 w-3.5' />
            Huỷ
          </button>
        </div>
      ) : (
        <button
          type='button'
          onClick={onRequestDelete}
          className='inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/50 hover:text-rose-300'
        >
          <Trash2 className='h-3.5 w-3.5' />
          Xoá
        </button>
      )}
    </div>
  );
};

export const AdminPage: React.FC = () => {
  const { token, user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleUnauthorized = useCallback((): void => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  const loadLeads = useCallback(async (): Promise<void> => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/leads', { headers: authHeaders(token), cache: 'no-store' });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        const apiMessage = await readError(res);
        throw new Error(apiMessage || 'Không tải được danh sách khách đặt lịch (HTTP ' + res.status + ').');
      }
      const data: unknown = await res.json();
      const rows = extractLeads(data);
      setLeads(rows);
      setDraftNotes((prev) => {
        const next: Record<string, string> = {};
        rows.forEach((row) => {
          const key = String(row.id);
          next[key] = readDraft(prev, key, row.cskhNote);
        });
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách khách đặt lịch.');
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    if (!token) return;
    void loadLeads();
  }, [token, loadLeads]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    STATUS_OPTIONS.forEach((option) => {
      map[option.value] = 0;
    });
    leads.forEach((lead) => {
      const current = map[lead.status];
      map[lead.status] = (typeof current === 'number' ? current : 0) + 1;
    });
    return map;
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const keyword = normalizeForSearch(search);
    return leads.filter((lead) => {
      if (statusFilter !== 'all' && lead.status !== statusFilter) return false;
      if (keyword.length === 0) return true;
      const haystack = normalizeForSearch(lead.name + ' ' + lead.phone + ' ' + lead.carModel);
      return haystack.indexOf(keyword) >= 0;
    });
  }, [leads, statusFilter, search]);

  const markSaved = (idKey: string): void => {
    setSavedId(idKey);
    window.setTimeout(() => {
      setSavedId((current) => (current === idKey ? null : current));
    }, 2000);
  };

  const handleStatusChange = async (lead: LeadRecord, nextStatus: string): Promise<void> => {
    if (!token) return;
    const idKey = String(lead.id);
    const previousStatus = lead.status;
    setActionError(null);
    setSavingId(idKey);
    setLeads((prev) =>
      prev.map((item) => (String(item.id) === idKey ? { ...item, status: nextStatus } : item)),
    );
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: jsonHeaders(token),
        body: JSON.stringify({ id: lead.id, status: nextStatus }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        const apiMessage = await readError(res);
        throw new Error(apiMessage || 'Không cập nhật được trạng thái (HTTP ' + res.status + ').');
      }
      markSaved(idKey);
    } catch (err) {
      setLeads((prev) =>
        prev.map((item) => (String(item.id) === idKey ? { ...item, status: previousStatus } : item)),
      );
      setActionError(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveNote = async (lead: LeadRecord): Promise<void> => {
    if (!token) return;
    const idKey = String(lead.id);
    const nextNote = readDraft(draftNotes, idKey, lead.cskhNote);
    setActionError(null);
    setSavingId(idKey);
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: jsonHeaders(token),
        body: JSON.stringify({ id: lead.id, cskhNote: nextNote }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        const apiMessage = await readError(res);
        throw new Error(apiMessage || 'Không lưu được ghi chú CSKH (HTTP ' + res.status + ').');
      }
      setLeads((prev) =>
        prev.map((item) => (String(item.id) === idKey ? { ...item, cskhNote: nextNote } : item)),
      );
      markSaved(idKey);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không lưu được ghi chú CSKH.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (lead: LeadRecord): Promise<void> => {
    if (!token) return;
    const idKey = String(lead.id);
    setActionError(null);
    setDeletingId(idKey);
    try {
      const res = await fetch('/api/leads?id=' + encodeURIComponent(idKey), {
        method: 'DELETE',
        headers: authHeaders(token),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        const apiMessage = await readError(res);
        throw new Error(apiMessage || 'Không xoá được khách đặt lịch (HTTP ' + res.status + ').');
      }
      setLeads((prev) => prev.filter((item) => String(item.id) !== idKey));
      setDraftNotes((prev) => {
        const next: Record<string, string> = {};
        Object.keys(prev).forEach((key) => {
          if (key !== idKey) {
            next[key] = readDraft(prev, key, '');
          }
        });
        return next;
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không xoá được khách đặt lịch.');
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const handleExportCsv = (): void => {
    if (filteredLeads.length === 0) return;
    const rows: string[][] = filteredLeads.map((lead) => [
      String(lead.id),
      formatDateTime(lead.createdAt),
      lead.name,
      lead.phone,
      lead.carModel,
      lead.service,
      lead.note,
      statusLabel(lead.status),
      lead.cskhNote,
    ]);
    const allRows: string[][] = [CSV_HEADERS].concat(rows);
    const csvBody = allRows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const csv = '\uFEFF' + csvBody;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'apex-leads-' + getDateStamp() + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  const handleLogout = (): void => {
    logout();
    navigate('/login', { replace: true });
  };

  if (authLoading) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-[#0B0D12] px-4'>
        <SeoHead
          title='Quản trị khách đặt lịch | APEX Auto Detailing Studio'
          description='Trang quản trị nội bộ của APEX Auto Detailing Studio: quản lý khách đặt lịch, cập nhật trạng thái và ghi chú CSKH.'
          canonicalPath='/admin'
          noIndex
        />
        <div className='flex items-center gap-2 text-sm text-slate-300'>
          <Loader2 className='h-4 w-4 animate-spin text-[#D4AF37]' />
          <span>Đang kiểm tra phiên đăng nhập...</span>
        </div>
      </div>
    );
  }

  if (!user || !token) {
    return <Navigate to='/login' replace />;
  }

  return (
    <AdminShell
      title='Quản lý khách đặt lịch'
      subtitle={String(leads.length) + ' yêu cầu · ' + String(filteredLeads.length) + ' đang hiển thị'}
      onLogout={handleLogout}
    >
      <SeoHead
        title='Quản trị khách đặt lịch | APEX Auto Detailing Studio'
        description='Trang quản trị nội bộ của APEX Auto Detailing Studio: quản lý khách đặt lịch, cập nhật trạng thái và ghi chú CSKH.'
        canonicalPath='/admin'
        noIndex
      />

      <section className='rounded-2xl border border-white/10 bg-[#141821] p-4 sm:p-5'>
        <div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
          <div className='flex flex-1 flex-col gap-3 sm:flex-row sm:items-center'>
            <div className='relative flex-1'>
              <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500' />
              <input
                type='search'
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder='Tìm theo tên, số điện thoại hoặc dòng xe...'
                aria-label='Tìm kiếm khách đặt lịch'
                className='w-full rounded-xl border border-white/10 bg-[#0B0D12] py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none'
              />
            </div>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label='Lọc theo trạng thái'
              className='rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-slate-100 focus:border-[#D4AF37] focus:outline-none'
            >
              <option value='all'>Tất cả trạng thái</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <button
              type='button'
              onClick={() => {
                void loadLeads();
              }}
              disabled={loading}
              className='inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#D4AF37]/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-60'
            >
              <RefreshCw className={'h-4 w-4' + (loading ? ' animate-spin' : '')} />
              Làm mới
            </button>
            <button
              type='button'
              onClick={handleExportCsv}
              disabled={filteredLeads.length === 0}
              className='inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 px-3 py-2 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/10 disabled:cursor-not-allowed disabled:opacity-50'
            >
              <Download className='h-4 w-4' />
              Xuất CSV
            </button>
          </div>
        </div>
      </section>

      <section className='mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6'>
        <button type='button' onClick={() => setStatusFilter('all')} className={statCardClass(statusFilter === 'all')}>
          <p className='text-xs text-slate-400'>Tổng cộng</p>
          <p className='mt-1 text-2xl font-semibold text-white'>{leads.length}</p>
        </button>
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.value}
            type='button'
            onClick={() => setStatusFilter(option.value)}
            className={statCardClass(statusFilter === option.value)}
          >
            <p className='text-xs text-slate-400'>{option.label}</p>
            <p className='mt-1 text-2xl font-semibold text-white'>{counts[option.value] ?? 0}</p>
          </button>
        ))}
      </section>

      {actionError ? (
        <div
          role='alert'
          className='mt-4 flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200'
        >
          <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0 text-rose-400' />
          <span>{actionError}</span>
        </div>
      ) : null}

      {loading ? (
        <div className='mt-4 rounded-2xl border border-white/10 bg-[#141821] p-10 text-center'>
          <Loader2 className='mx-auto h-6 w-6 animate-spin text-[#D4AF37]' />
          <p className='mt-3 text-sm text-slate-400'>Đang tải danh sách khách đặt lịch...</p>
        </div>
      ) : error ? (
        <div role='alert' className='mt-4 rounded-2xl border border-rose-500/40 bg-[#141821] p-8 text-center'>
          <AlertTriangle className='mx-auto h-6 w-6 text-rose-400' />
          <p className='mt-3 text-sm text-rose-200'>{error}</p>
          <button
            type='button'
            onClick={() => {
              void loadLeads();
            }}
            className='mt-4 inline-flex items-center gap-2 rounded-xl bg-[#E11D48] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#be123c]'
          >
            <RefreshCw className='h-4 w-4' />
            Thử lại
          </button>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className='mt-4 rounded-2xl border border-white/10 bg-[#141821] p-10 text-center'>
          <Inbox className='mx-auto h-6 w-6 text-slate-500' />
          <p className='mt-3 text-sm font-medium text-slate-200'>
            {leads.length === 0 ? 'Chưa có khách đặt lịch nào.' : 'Không có khách đặt lịch nào khớp bộ lọc.'}
          </p>
          {leads.length > 0 ? (
            <button
              type='button'
              onClick={() => {
                setStatusFilter('all');
                setSearch('');
              }}
              className='mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-[#D4AF37]/60 hover:text-white'
            >
              Xoá bộ lọc
            </button>
          ) : null}
        </div>
      ) : (
        <div className='mt-4'>
          <div className='hidden overflow-x-auto rounded-2xl border border-white/10 bg-[#141821] lg:block'>
            <table className='w-full min-w-[960px] border-collapse text-left text-sm'>
              <thead>
                <tr className='border-b border-white/10 text-xs uppercase tracking-wider text-slate-400'>
                  <th className='px-4 py-3 font-semibold'>Khách hàng</th>
                  <th className='px-4 py-3 font-semibold'>Dòng xe / Dịch vụ</th>
                  <th className='px-4 py-3 font-semibold'>Ghi chú khách</th>
                  <th className='px-4 py-3 font-semibold'>Thời gian</th>
                  <th className='px-4 py-3 font-semibold'>Trạng thái & CSKH</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-white/5'>
                {filteredLeads.map((lead) => {
                  const key = String(lead.id);
                  return (
                    <tr key={key}>
                      <td className='px-4 py-4 align-top'>
                        <p className='font-medium text-white'>{lead.name.length > 0 ? lead.name : 'Khách chưa để tên'}</p>
                        <p className='mt-1 text-xs text-slate-500'>ID: {key}</p>
                        {lead.phone.length > 0 ? (
                          <a
                            href={'tel:' + lead.phone}
                            className='mt-1 inline-flex items-center gap-1 text-xs text-[#D4AF37] hover:underline'
                          >
                            <Phone className='h-3 w-3' />
                            {lead.phone}
                          </a>
                        ) : null}
                      </td>
                      <td className='px-4 py-4 align-top'>
                        <p className='inline-flex items-center gap-1.5 text-slate-200'>
                          <Car className='h-3.5 w-3.5 text-[#D4AF37]' />
                          {lead.carModel.length > 0 ? lead.carModel : '—'}
                        </p>
                        <p className='mt-1 text-xs text-slate-400'>
                          {lead.service.length > 0 ? lead.service : '—'}
                        </p>
                      </td>
                      <td className='px-4 py-4 align-top text-xs text-slate-300'>
                        {lead.note.length > 0 ? (
                          <span className='inline-flex items-start gap-1.5'>
                            <MessageSquare className='mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500' />
                            <span className='whitespace-pre-line'>{lead.note}</span>
                          </span>
                        ) : (
                          <span className='text-slate-500'>Không có ghi chú</span>
                        )}
                      </td>
                      <td className='px-4 py-4 align-top text-xs text-slate-300'>
                        <span className='inline-flex items-center gap-1.5'>
                          <Calendar className='h-3.5 w-3.5 text-slate-500' />
                          {formatDateTime(lead.createdAt).length > 0 ? formatDateTime(lead.createdAt) : '—'}
                        </span>
                      </td>
                      <td className='w-[300px] px-4 py-4 align-top'>
                        <LeadEditor
                          lead={lead}
                          noteDraft={readDraft(draftNotes, key, lead.cskhNote)}
                          onNoteChange={(value) => setDraftNotes((prev) => ({ ...prev, [key]: value }))}
                          onStatusChange={(value) => {
                            void handleStatusChange(lead, value);
                          }}
                          onSaveNote={() => {
                            void handleSaveNote(lead);
                          }}
                          onRequestDelete={() => setConfirmDeleteId(key)}
                          onCancelDelete={() => setConfirmDeleteId(null)}
                          onConfirmDelete={() => {
                            void handleDelete(lead);
                          }}
                          saving={savingId === key}
                          saved={savedId === key}
                          confirmingDelete={confirmDeleteId === key}
                          deleting={deletingId === key}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className='space-y-3 lg:hidden'>
            {filteredLeads.map((lead) => {
              const key = String(lead.id);
              return (
                <div key={key} className='rounded-2xl border border-white/10 bg-[#141821] p-4'>
                  <div className='flex items-start justify-between gap-3'>
                    <div>
                      <p className='inline-flex items-center gap-1.5 font-medium text-white'>
                        <User className='h-4 w-4 text-[#D4AF37]' />
                        {lead.name.length > 0 ? lead.name : 'Khách chưa để tên'}
                      </p>
                      <p className='mt-1 text-xs text-slate-500'>ID: {key}</p>
                    </div>
                    <span className='shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-slate-300'>
                      {statusLabel(lead.status)}
                    </span>
                  </div>

                  <div className='mt-3 space-y-1.5 text-xs text-slate-300'>
                    {lead.phone.length > 0 ? (
                      <p className='flex items-center gap-1.5'>
                        <Phone className='h-3.5 w-3.5 text-[#D4AF37]' />
                        {lead.phone}
                      </p>
                    ) : null}
                    <p className='flex items-center gap-1.5'>
                      <Car className='h-3.5 w-3.5 text-[#D4AF37]' />
                      {lead.carModel.length > 0 ? lead.carModel : '—'}
                    </p>
                    <p className='text-slate-400'>{lead.service.length > 0 ? lead.service : '—'}</p>
                    <p className='flex items-center gap-1.5'>
                      <Calendar className='h-3.5 w-3.5 text-slate-500' />
                      {formatDateTime(lead.createdAt).length > 0 ? formatDateTime(lead.createdAt) : '—'}
                    </p>
                    {lead.note.length > 0 ? (
                      <p className='flex items-start gap-1.5'>
                        <MessageSquare className='mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500' />
                        <span className='whitespace-pre-line'>{lead.note}</span>
                      </p>
                    ) : null}
                  </div>

                  <div className='mt-3 border-t border-white/10 pt-3'>
                    <LeadEditor
                      lead={lead}
                      noteDraft={readDraft(draftNotes, key, lead.cskhNote)}
                      onNoteChange={(value) => setDraftNotes((prev) => ({ ...prev, [key]: value }))}
                      onStatusChange={(value) => {
                        void handleStatusChange(lead, value);
                      }}
                      onSaveNote={() => {
                        void handleSaveNote(lead);
                      }}
                      onRequestDelete={() => setConfirmDeleteId(key)}
                      onCancelDelete={() => setConfirmDeleteId(null)}
                      onConfirmDelete={() => {
                        void handleDelete(lead);
                      }}
                      saving={savingId === key}
                      saved={savedId === key}
                      confirmingDelete={confirmDeleteId === key}
                      deleting={deletingId === key}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AdminShell>
  );
};

export default AdminPage;
