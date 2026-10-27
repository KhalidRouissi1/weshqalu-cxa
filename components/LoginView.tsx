'use client';

import React, { useState } from 'react';

interface LoginViewProps {
  onLogin: (email: string, password: string) => boolean;
  onContinueAsCitizen?: () => void;
}

const LoginView: React.FC<LoginViewProps> = ({ onLogin, onContinueAsCitizen }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    if (!email.trim() || !password.trim()) {
      setError('أدخل البريد الإلكتروني وكلمة المرور.');
      setIsSubmitting(false);
      return;
    }

    const success = onLogin(email.trim(), password);
    if (!success) {
      setError('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    }
    setIsSubmitting(false);
  };

  return (
    <div className="min-h-screen grid place-items-center px-4 py-12" dir="rtl">
      <div className="w-full max-w-md">
        <div className="rounded-lg border border-line overflow-hidden shadow-lifted">
          {/* Basalt cap, carrying the weave like every other identity surface. */}
          <div className="relative bg-basalt text-paper-lift px-7 py-8 overflow-hidden">
            <div className="absolute inset-0 text-saudi-lift opacity-[0.07] weave" aria-hidden />
            <div className="relative">
              <p className="eyebrow text-saudi-lift">شفالوا · برمجان المدينه</p>
              <h1 className="font-kufi text-2xl mt-3">دخول الإدارة</h1>
              <p className="text-sm text-paper-lift/60 mt-2 leading-relaxed">
                لوحة البلاغات والتوجيه والتقارير.
              </p>
            </div>
          </div>

          <div className="bg-paper-lift px-7 py-7">
            {/* Prototype credentials, stated plainly rather than dressed up. */}
            <div className="rounded border border-line bg-paper/70 px-4 py-3.5 mb-6">
              <p className="eyebrow text-ink-faint mb-2.5">بيانات الدخول التجريبية</p>
              <dl className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-muted">البريد</dt>
                  <dd dir="ltr" className="font-mono text-xs text-ink">admin@gmail.com</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-muted">كلمة المرور</dt>
                  <dd dir="ltr" className="font-mono text-xs text-ink">Admin1234@</dd>
                </div>
              </dl>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="email" className="field-label">البريد الإلكتروني</label>
                <input
                  id="email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@gmail.com"
                  className="field text-right"
                  disabled={isSubmitting}
                  autoComplete="email"
                />
              </div>

              <div>
                <label htmlFor="password" className="field-label">كلمة المرور</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="field"
                  disabled={isSubmitting}
                  autoComplete="current-password"
                />
              </div>

              {error && (
                <p className="border-r-2 border-r-sandstone bg-sandstone-wash px-4 py-3 text-sm text-sandstone rounded">
                  {error}
                </p>
              )}

              <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full py-3.5">
                {isSubmitting ? 'جارٍ الدخول…' : 'ادخل'}
              </button>
            </form>

            {onContinueAsCitizen && (
              <div className="mt-6 pt-6 border-t border-line">
                <button onClick={onContinueAsCitizen} className="btn btn-quiet w-full py-3">
                  تابع كمواطن
                </button>
                <p className="text-xs text-ink-faint text-center mt-3 leading-relaxed">
                  تقديم البلاغ ومتابعته لا يحتاجان تسجيل دخول.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginView;
