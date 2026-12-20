import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Globe, LogIn, LogOut, Menu, PhoneCall, ShieldCheck, User, X } from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { useAuth } from '../lib/AuthContext';
import { ROLE_LABELS, UI_COPY } from '../lib/i18n';
import type { UserRole } from '../lib/types';

interface NavLinkItem {
  to: string;
  label: string;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { role, setRole, language, setLanguage, requests } = useSheetSetu();
  const { user, isConfigured, demoMode, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isSignedInCognito = isConfigured && Boolean(user) && !demoMode;

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOut();
    navigate('/login');
  };

  const copy = UI_COPY[language];
  const pickStatusPath = (preferredId: string) => {
    if (requests.some((r) => r.id === preferredId)) return `/status/${preferredId}`;
    return requests.length > 0 ? `/status/${requests[0].id}` : '/status';
  };

  const navLinksByRole: Record<UserRole, NavLinkItem[]> = {
    requester: [
      { to: '/', label: copy.nav.home },
      { to: '/request', label: copy.nav.request },
      { to: pickStatusPath('REQ-104'), label: copy.nav.status },
    ],
    ngo: [
      { to: '/', label: copy.nav.home },
      { to: '/ngo', label: copy.nav.ngo },
      { to: pickStatusPath('REQ-101'), label: copy.nav.status },
    ],
    volunteer: [
      { to: '/', label: copy.nav.home },
      { to: '/volunteer', label: copy.nav.volunteer },
      { to: pickStatusPath('REQ-106'), label: copy.nav.status },
    ],
    admin: [
      { to: '/', label: copy.nav.home },
      { to: '/admin', label: copy.nav.admin },
      { to: '/ngo', label: copy.nav.ngo },
      { to: '/volunteer', label: copy.nav.volunteer },
    ],
  };

  const links = navLinksByRole[role];

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setMobileMenuOpen(false);
    if (nextRole === 'requester') navigate('/request');
    if (nextRole === 'ngo') navigate('/ngo');
    if (nextRole === 'volunteer') navigate('/volunteer');
    if (nextRole === 'admin') navigate('/admin');
  };

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    const base = '/' + to.split('/')[1];
    return location.pathname.startsWith(base);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7FC] text-[#0B1F3A]">
      {/* Compact sticky top bar (56px mobile, 64px desktop) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-[#0B1F3A] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand mark */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded-lg"
          >
            <span className="w-8 h-8 rounded-xl bg-[#2563EB] flex items-center justify-center shadow-inner">
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M4 15c2.5-5 13.5-5 16 0" />
                <path d="M6 18h12" stroke="#F59E0B" />
                <path d="M12 5v4M9.5 6.5l5 3M14.5 6.5l-5 3" />
              </svg>
            </span>
            <span>{copy.brand}</span>
          </Link>

          {/* Zone 2: Desktop role-aware nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {links.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-white border-[#F59E0B]'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-white/40'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Role Switcher (or Signed-in user) + EN/Hindi toggle + mobile menu button */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isSignedInCognito && user ? (
              <div className="hidden sm:flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                  <User className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
                  <span className="max-w-[160px] truncate">{user.username}</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <label htmlFor="desktop-role-select" className="sr-only">
                  Switch active role
                </label>
                <select
                  id="desktop-role-select"
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl bg-white/10 text-white border border-white/20 hover:bg-white/15 cursor-pointer"
                >
                  <option value="requester" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].requester}
                  </option>
                  <option value="ngo" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].ngo}
                  </option>
                  <option value="volunteer" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].volunteer}
                  </option>
                  <option value="admin" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].admin}
                  </option>
                </select>
                {isConfigured && (
                  <Link
                    to="/login"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{language === 'hi' ? 'साइन इन' : 'Sign in'}</span>
                  </Link>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              aria-label="Toggle language between English and Hindi"
              className="min-h-[38px] min-w-[76px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
              <span>{language === 'en' ? 'EN / हिंदी' : 'हिंदी / EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0B1F3A] border-t border-white/10 px-4 py-4 space-y-4 shadow-xl">
            {isSignedInCognito && user ? (
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-white truncate">
                  <User className="w-4 h-4 text-[#F59E0B] shrink-0" aria-hidden="true" />
                  <span className="truncate">{user.username}</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor="mobile-role-select"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  {language === 'hi' ? 'भूमिका चुनें' : 'Active Role'}
                </label>
                <select
                  id="mobile-role-select"
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/10 text-white border border-white/20 text-sm font-semibold"
                >
                  <option value="requester" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].requester}
                  </option>
                  <option value="ngo" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].ngo}
                  </option>
                  <option value="volunteer" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].volunteer}
                  </option>
                  <option value="admin" className="text-[#0B1F3A]">
                    {ROLE_LABELS[language].admin}
                  </option>
                </select>
                {isConfigured && (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#2563EB] text-white flex items-center justify-center gap-2 text-sm font-semibold"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>{language === 'hi' ? 'साइन इन' : 'Sign in'}</span>
                  </Link>
                )}
              </div>
            )}

            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {links.map((item) => {
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-[44px] px-3.5 rounded-xl flex items-center text-sm font-semibold ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Required Global Footer */}
      <footer className="bg-white border-t border-slate-200/80 py-5 px-4 sm:px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <div className="flex items-center gap-2 font-medium text-[#0B1F3A]">
            <PhoneCall className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>{copy.footerNotice}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span>{copy.aiRule}</span>
            <span aria-hidden="true">·</span>
            <span>{copy.demoData}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
