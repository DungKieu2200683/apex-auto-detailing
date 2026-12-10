import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LogOut, ShieldCheck } from 'lucide-react';

export interface AdminShellProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  onLogout?: () => void;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  title = 'Quản trị hệ thống',
  subtitle,
  children,
  onLogout,
}) => {
  return (
    <div className='min-h-screen bg-[#0B0D12] text-slate-100'>
      <header className='border-b border-white/10 bg-[#0B0D12]'>
        <div className='mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8'>
          <div className='flex items-center gap-3'>
            <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#141821]'>
              <ShieldCheck className='h-5 w-5 text-[#D4AF37]' />
            </div>
            <div>
              <p className='text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D4AF37]'>
                APEX Auto Detailing Studio
              </p>
              <h1 className='text-base font-semibold text-white sm:text-lg'>{title}</h1>
              {subtitle ? <p className='text-xs text-slate-400'>{subtitle}</p> : null}
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <Link
              to='/'
              className='inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141821] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#D4AF37]/60 hover:text-white'
            >
              <ExternalLink className='h-3.5 w-3.5 text-[#D4AF37]' />
              Xem trang chủ
            </Link>
            <button
              type='button'
              onClick={onLogout}
              className='inline-flex items-center gap-1.5 rounded-xl bg-[#E11D48] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#be123c]'
            >
              <LogOut className='h-3.5 w-3.5' />
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className='mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8'>{children}</main>

      <footer className='border-t border-white/5 py-6 text-center text-xs text-slate-500'>
        APEX Auto Detailing Studio · Trang quản trị nội bộ
      </footer>
    </div>
  );
};

export default AdminShell;
