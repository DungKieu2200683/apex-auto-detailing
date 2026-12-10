import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { useAuth } from '../contexts/AuthContext';

export const AuthPage: React.FC = () => {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      navigate('/admin', { replace: true });
    }
  }, [loading, user, navigate]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (trimmedEmail.length === 0 || password.length === 0) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(trimmedEmail, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || user) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-[#0B0D12] px-4'>
        <SeoHead
          title='Đăng nhập quản trị | APEX Auto Detailing Studio'
          description='Đăng nhập vào trang quản trị nội bộ của APEX Auto Detailing Studio để quản lý khách đặt lịch.'
          canonicalPath='/login'
          noIndex
        />
        <div className='flex items-center gap-2 text-sm text-slate-300'>
          <Loader2 className='h-4 w-4 animate-spin text-[#D4AF37]' />
          <span>{user ? 'Đang chuyển vào trang quản trị...' : 'Đang kiểm tra phiên đăng nhập...'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className='flex min-h-screen flex-col bg-[#0B0D12] text-slate-100'>
      <SeoHead
        title='Đăng nhập quản trị | APEX Auto Detailing Studio'
        description='Đăng nhập vào trang quản trị nội bộ của APEX Auto Detailing Studio để quản lý khách đặt lịch.'
        canonicalPath='/login'
        noIndex
      />

      <div className='mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10'>
        <Link
          to='/'
          className='mb-6 inline-flex w-fit items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-[#D4AF37]'
        >
          <ArrowLeft className='h-4 w-4' />
          Quay về trang chủ
        </Link>

        <div className='rounded-2xl border border-white/10 bg-[#141821] p-6 sm:p-8'>
          <div className='flex items-center gap-3'>
            <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#0B0D12]'>
              <ShieldCheck className='h-5 w-5 text-[#D4AF37]' />
            </div>
            <div>
              <p className='text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D4AF37]'>
                APEX Auto Detailing Studio
              </p>
              <h1 className='text-xl font-semibold text-white'>Đăng nhập quản trị</h1>
            </div>
          </div>

          <p className='mt-4 text-sm text-slate-400'>
            Khu vực dành cho nhân sự được cấp tài khoản. Vui lòng không chia sẻ thông tin đăng nhập.
          </p>

          {error ? (
            <div
              role='alert'
              className='mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200'
            >
              <AlertCircle className='mt-0.5 h-4 w-4 shrink-0 text-rose-400' />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className='mt-5 space-y-4' noValidate>
            <div>
              <label htmlFor='apex-admin-email' className='mb-1.5 block text-sm font-medium text-slate-200'>
                Email
              </label>
              <div className='relative'>
                <Mail className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500' />
                <input
                  id='apex-admin-email'
                  type='email'
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete='username'
                  placeholder='admin@apexdetailing.vn'
                  className='w-full rounded-xl border border-white/10 bg-[#0B0D12] py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none'
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor='apex-admin-password' className='mb-1.5 block text-sm font-medium text-slate-200'>
                Mật khẩu
              </label>
              <div className='relative'>
                <Lock className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500' />
                <input
                  id='apex-admin-password'
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete='current-password'
                  placeholder='Nhập mật khẩu'
                  className='w-full rounded-xl border border-white/10 bg-[#0B0D12] py-2.5 pl-9 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none'
                  required
                />
                <button
                  type='button'
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className='absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:text-white'
                >
                  {showPassword ? <EyeOff className='h-4 w-4' /> : <Eye className='h-4 w-4' />}
                </button>
              </div>
            </div>

            <button
              type='submit'
              disabled={submitting}
              className='flex w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#be123c] disabled:cursor-not-allowed disabled:opacity-60'
            >
              {submitting ? (
                <span className='inline-flex items-center gap-2'>
                  <Loader2 className='h-4 w-4 animate-spin' />
                  Đang đăng nhập...
                </span>
              ) : (
                'Đăng nhập'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
