import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GitFork, Globe, LogIn, LogOut, Menu, Moon, PhoneCall, ShieldCheck, Sun, User, X } from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { useAuth } from '../lib/AuthContext';
import { UI_COPY } from '../lib/i18n';
import type { UserRole } from '../lib/types';

interface NavLinkItem {
  to: string;
  label: string;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { role, setRole, language, setLanguage, requests } = useSheetSetu();
  const { user, isConfigured, demoMode, signOut, profile } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = window.localStorage.getItem('sheetsetu_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });
  const location = useLocation();
  const navigate = useNavigate();

  const isSignedInCognito = isConfigured && Boolean(user) && !demoMode;

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    window.localStorage.setItem('sheetsetu_theme', nextTheme);
  };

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

  const preLoginLinks: NavLinkItem[] = [
    { to: '/#hero', label: language === 'hi' ? 'होम' : 'Home' },
    { to: '/#how-it-works', label: language === 'hi' ? 'यह कैसे काम करता है' : 'How it works' },
    { to: '/#features', label: language === 'hi' ? 'फ़ीचर्स' : 'Features' },
    { to: '/#get-started', label: language === 'hi' ? 'शुरू करें' : 'Get Started' },
  ];

  const links = isSignedInCognito && user ? navLinksByRole[role] : preLoginLinks;

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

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
              <div className="hidden sm:flex items-center gap-2 relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((value) => !value)}
                  className="w-[38px] h-[38px] rounded-full bg-[#2563EB] border-2 border-white/30 text-white flex items-center justify-center overflow-hidden font-bold shadow"
                  aria-label="Open profile menu"
                >
                  {profile.image ? (
                    <img src={profile.image} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                {profileMenuOpen && (
                  <div className="absolute right-0 top-12 w-56 rounded-xl bg-white border border-slate-200 shadow-xl p-2 text-[#0B1F3A] z-50">
                    <div className="px-3 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-500">Signed in as</p>
                      <p className="text-sm font-bold truncate">{user.username}</p>
                      <p className="mt-1 text-xs font-semibold text-[#2563EB]">{role.toUpperCase()}</p>
                    </div>
                    <Link to="/profile" onClick={() => setProfileMenuOpen(false)} className="mt-1 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-slate-100">
                      <User className="w-4 h-4" /> Profile
                    </Link>
                    <button type="button" onClick={handleSignOut} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50">
                      <LogOut className="w-4 h-4" /> Sign out
                    </button>
                  </div>
                )}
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
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              title={theme === 'light' ? 'Dark theme' : 'Light theme'}
              className="min-w-[38px] min-h-[38px] px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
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
                <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="inline-flex items-center gap-2 text-sm font-semibold text-white truncate">
                  {profile.image ? (
                    <img src={profile.image} alt="Profile" className="w-8 h-8 rounded-full object-cover border border-white/30" />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center"><User className="w-4 h-4 text-white" aria-hidden="true" /></span>
                  )}
                  <span className="truncate">{profile.displayName || user.username}</span>
                </Link>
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
      <footer className="bg-[#0B1F3A] border-t border-white/10 mt-12 text-slate-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2.5 text-white font-bold"><ShieldCheck className="w-5 h-5 text-[#F59E0B]" /> SheetSetu AI</div>
              <p className="mt-3 text-sm leading-relaxed">A multilingual winter relief coordination network for Gwalior.</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Quick links</h2>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <Link to="/#hero" className="hover:text-white">Home</Link>
                <Link to="/#how-it-works" className="hover:text-white">How it works</Link>
                <Link to="/#features" className="hover:text-white">Features</Link>
                <Link to="/#get-started" className="hover:text-white">Get Started</Link>
              </div>
              <a href="https://github.com/Divyansh8843/AWS_Winter_Hacks_Tech-Titans" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#F59E0B]">
                <GitFork className="w-4 h-4" /> GitHub
              </a>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Contact</h2>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <span>Divyansh Agrawal</span>
                <span>Vanapalli Lakshmi Sai Sri</span>
              </div>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Legal & safety</h2>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <Link to="/" className="hover:text-white">Privacy policy</Link>
                <Link to="/" className="hover:text-white">Terms & conditions</Link>
                <p className="flex items-start gap-2"><PhoneCall className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /> {copy.footerNotice}</p>
              </div>
            </div>
          </div>
          <div className="mt-8 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span>© 2026 SheetSetu AI</span>
            <span>{copy.aiRule} · {copy.demoData}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
