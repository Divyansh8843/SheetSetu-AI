import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSheetSetu } from '../lib/mockApi';
import type { UserRole } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const ROLE_HOME_ROUTE: Record<UserRole, string> = {
  requester: '/request',
  ngo: '/ngo',
  volunteer: '/volunteer',
  admin: '/admin',
};

const LOGIN_COPY = {
  en: {
    title: 'Sign in to SheetSetu AI',
    subtitle: 'Access your winter relief workspace using your team account.',
    newPasswordTitle: 'Set a new password',
    newPasswordSubtitle: 'First-time sign in requires setting a permanent password.',
    usernameLabel: 'Username or Email',
    usernamePlaceholder: 'e.g. ngo@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    newPasswordLabel: 'New password',
    newPasswordPlaceholder: 'Enter new password',
    confirmPasswordLabel: 'Confirm new password',
    confirmPasswordPlaceholder: 'Re-enter new password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    signInBtn: 'Sign in',
    savePasswordBtn: 'Set password & Sign in',
    missingFields: 'Please enter both username and password.',
    passwordMismatch: 'New passwords do not match.',
    passwordTooShort: 'Password must be at least 8 characters.',
  },
  hi: {
    title: 'शीतसेतु AI में साइन इन करें',
    subtitle: 'अपने टीम खाते से शीतकालीन राहत कार्यक्षेत्र खोलें।',
    newPasswordTitle: 'नया पासवर्ड सेट करें',
    newPasswordSubtitle: 'पहली बार साइन इन करने के लिए नया पासवर्ड बनाना आवश्यक है।',
    usernameLabel: 'उपयोगकर्ता नाम या ईमेल',
    usernamePlaceholder: 'जैसे ngo@example.com',
    passwordLabel: 'पासवर्ड',
    passwordPlaceholder: 'अपना पासवर्ड दर्ज करें',
    newPasswordLabel: 'नया पासवर्ड',
    newPasswordPlaceholder: 'नया पासवर्ड दर्ज करें',
    confirmPasswordLabel: 'नया पासवर्ड दोहराएं',
    confirmPasswordPlaceholder: 'पासवर्ड फिर से लिखें',
    showPassword: 'पासवर्ड दिखाएं',
    hidePassword: 'पासवर्ड छिपाएं',
    signInBtn: 'साइन इन करें',
    savePasswordBtn: 'पासवर्ड सेट करें और साइन इन करें',
    missingFields: 'कृपया उपयोगकर्ता नाम और पासवर्ड दोनों दर्ज करें।',
    passwordMismatch: 'नए पासवर्ड मेल नहीं खाते।',
    passwordTooShort: 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
  },
} as const;

export function LoginPage() {
  const { language, setRole } = useSheetSetu();
  const { signIn, completeNewPassword } = useAuth();
  const navigate = useNavigate();

  const t = LOGIN_COPY[language];

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>(() => {
    const intended = window.localStorage.getItem('sheetsetu_intended_role') as UserRole | null;
    if (intended && ['requester', 'ngo', 'volunteer', 'admin'].includes(intended)) return intended;
    return 'requester';
  });
  const [showPassword, setShowPassword] = useState(false);

  const [needsNewPassword, setNeedsNewPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectForRole = (assignedRole: UserRole) => {
    window.localStorage.removeItem('sheetsetu_intended_role');
    setRole(assignedRole);
    navigate(ROLE_HOME_ROUTE[assignedRole] ?? '/', { replace: true });
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!username.trim() || !password) {
      setErrorMsg(t.missingFields);
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await signIn(username, password);
      if (outcome.status === 'NEW_PASSWORD_REQUIRED') {
        setNeedsNewPassword(true);
        return;
      }
      redirectForRole(outcome.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg(t.passwordTooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t.passwordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      const session = await completeNewPassword(newPassword);
      redirectForRole(session.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to set new password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <Card padding="lg" className="space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/80 text-[#2563EB] flex items-center justify-center">
            {needsNewPassword ? (
              <KeyRound className="w-6 h-6" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-[#0B1F3A] tracking-tight">
            {needsNewPassword ? t.newPasswordTitle : t.title}
          </h1>
          <p className="text-sm text-slate-600">
            {needsNewPassword ? t.newPasswordSubtitle : t.subtitle}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!needsNewPassword ? (
          <form onSubmit={handleSignInSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Test role
              </label>
              <select
                id="login-role"
                value={selectedRole}
                onChange={(event) => {
                  const role = event.target.value as UserRole;
                  setSelectedRole(role);
                  const accounts: Record<UserRole, string> = {
                    requester: 'requester@example.com',
                    ngo: 'ngo@example.com',
                    volunteer: 'volunteer@example.com',
                    admin: 'admin@example.com',
                  };
                  setUsername(accounts[role]);
                  setPassword('SheetSetu!2026');
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A]"
              >
                <option value="requester">Requester — requester@example.com</option>
                <option value="ngo">NGO — ngo@example.com</option>
                <option value="volunteer">Volunteer — volunteer@example.com</option>
                <option value="admin">Admin — admin@example.com</option>
              </select>
              <p className="mt-1.5 text-xs text-slate-500">Password: SheetSetu!2026</p>
            </div>
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {t.usernameLabel}
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {t.passwordLabel}
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
              <span>{t.signInBtn}</span>
            </Button>
          </form>
        ) : (
          <form onSubmit={handleNewPasswordSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-new-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {t.newPasswordLabel}
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.newPasswordPlaceholder}
                  className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? t.hidePassword : t.showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 cursor-pointer"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="login-confirm-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {t.confirmPasswordLabel}
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-confirm-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.confirmPasswordPlaceholder}
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB]"
                />
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
              <span>{t.savePasswordBtn}</span>
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-slate-600">
          New to SheetSetu? <Link to="/signup" className="font-semibold text-[#2563EB]">Create account</Link>
        </p>
      </Card>
    </div>
  );
}
