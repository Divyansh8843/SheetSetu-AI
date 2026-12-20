import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Building2, Eye, EyeOff, HandHeart, ShieldCheck, Truck, User } from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { confirmSignUpUser, signUpUser } from '../lib/auth';
import type { UserRole } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const DEMO_ACCOUNTS: Record<UserRole, { email: string; password: string }> = {
  requester: { email: 'requester@example.com', password: 'SheetSetu!2026' },
  ngo: { email: 'ngo@example.com', password: 'SheetSetu!2026' },
  volunteer: { email: 'volunteer@example.com', password: 'SheetSetu!2026' },
  admin: { email: 'admin@example.com', password: 'SheetSetu!2026' },
};

const ROLE_COPY: Record<UserRole, { title: string; description: string; icon: React.ReactNode }> = {
  requester: { title: 'Requester', description: 'Submit and track relief requests.', icon: <HandHeart className="w-5 h-5" /> },
  ngo: { title: 'NGO', description: 'Approve requests and manage inventory.', icon: <Building2 className="w-5 h-5" /> },
  volunteer: { title: 'Volunteer', description: 'Claim and complete delivery tasks.', icon: <Truck className="w-5 h-5" /> },
  admin: { title: 'Admin', description: 'Review organisations and unmet needs.', icon: <ShieldCheck className="w-5 h-5" /> },
};

export function SignupPage() {
  const navigate = useNavigate();
  const { setRole } = useSheetSetu();
  const [selectedRole, setSelectedRole] = useState<UserRole>('requester');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fillDemoAccount = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].password);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!email.trim() || password.length < 8) {
      setError('Enter a valid email and a password with at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpUser(email, password, selectedRole);
      if (result.status === 'CONFIRM') {
        setPendingEmail(result.username);
        setNeedsConfirmation(true);
        setSuccess('Check your email for the verification code.');
      } else {
        setPendingEmail(result.username);
        setNeedsConfirmation(false);
        setSuccess('Account created. Sign in to continue.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmation = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await confirmSignUpUser(pendingEmail, confirmationCode);
      setRole(selectedRole);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <Card padding="lg" className="space-y-6">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/80 text-[#2563EB] flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#0B1F3A]">Create a SheetSetu account</h1>
          <p className="mt-1 text-sm text-slate-600">Select a role and create a verified team account.</p>
        </div>

        {error && <div role="alert" className="flex items-start gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"><AlertCircle className="w-4 h-4 mt-0.5" /><span>{error}</span></div>}
        {success && <div role="status" className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{success}</div>}

        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">Select role</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Object.keys(ROLE_COPY) as UserRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
                className={`min-h-[82px] p-3 rounded-xl border text-left transition-colors ${selectedRole === role ? 'border-[#2563EB] bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
              >
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#2563EB] flex items-center justify-center shrink-0">{ROLE_COPY[role].icon}</span>
                  <span><span className="block text-sm font-bold text-[#0B1F3A]">{ROLE_COPY[role].title}</span><span className="block mt-1 text-xs text-slate-600">{ROLE_COPY[role].description}</span></span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {!needsConfirmation ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
              <input id="signup-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A]" />
            </div>
            <div>
              <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <input id="signup-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimum 8 characters" className="w-full min-h-[46px] px-3.5 pr-11 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A]" />
                <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center" aria-label="Toggle password visibility">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-2">Demo credentials by role</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(DEMO_ACCOUNTS) as UserRole[]).map((role) => (
                  <button key={role} type="button" onClick={() => fillDemoAccount(role)} className="min-h-[44px] px-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50">
                    Use {ROLE_COPY[role].title}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>Create account</Button>
          </form>
        ) : (
          <form onSubmit={handleConfirmation} className="space-y-4">
            <div>
              <label htmlFor="signup-code" className="block text-xs font-semibold text-slate-700 mb-1.5">Verification code</label>
              <input id="signup-code" value={confirmationCode} onChange={(event) => setConfirmationCode(event.target.value)} placeholder="Enter the email verification code" className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A]" />
            </div>
            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>Verify account</Button>
          </form>
        )}

        <p className="text-center text-sm text-slate-600">Already have an account? <Link to="/login" className="font-semibold text-[#2563EB]">Sign in</Link></p>
      </Card>
    </div>
  );
}
