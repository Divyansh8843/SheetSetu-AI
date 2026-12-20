import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  HandHeart,
  MapPin,
  MessageSquareHeart,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { useAuth } from '../lib/AuthContext';
import { ITEM_LABELS, UI_COPY } from '../lib/i18n';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoDataBadge, StatusBadge, UrgencyBadge } from '../components/ui/Badge';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/StateViews';
import heroImage from '../assets/images/winter_relief_warmth_1797598413091.jpg';

export function HomePage() {
  const { setRole, language, ngos, requests, isLoading, error, retryLoad } = useSheetSetu();
  const { isConfigured, user, role: signedInRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (!location.hash) return;
    const section = document.querySelector(location.hash);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const copy = UI_COPY[language];

  const totalAvailable = ngos.reduce(
    (sum, ngo) =>
      sum +
      ngo.inventory.blankets.available +
      ngo.inventory.jackets.available +
      ngo.inventory.sweaters.available +
      ngo.inventory.winter_kits.available,
    0
  );

  const goAsRole = (targetRole: 'requester' | 'ngo' | 'volunteer', path: string) => {
    if (isConfigured && !user) {
      window.localStorage.setItem('sheetsetu_intended_role', targetRole);
      setRole(targetRole);
      navigate('/login');
      return;
    }

    if (user && signedInRole !== targetRole && targetRole !== 'requester') {
      navigate(signedInRole === 'admin' ? '/admin' : '/');
      return;
    }

    setRole(targetRole);
    navigate(path);
  };

  return (
    <div className="pb-12">
      {/* Hero Section */}
      <section id="hero" className="hero-frost-bg text-white overflow-hidden scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Hero Copy */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-semibold text-[#F59E0B] tracking-wide">
                {copy.hero.eyebrow}
              </p>

              <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
                {copy.hero.headline}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                {copy.hero.subtext}
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Button
                  variant="amber"
                  size="lg"
                  onClick={() => goAsRole('requester', '/request')}
                  className="sm:w-auto"
                >
                  <MessageSquareHeart className="w-5 h-5" aria-hidden="true" />
                  <span>{copy.hero.primaryCta}</span>
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => navigate(requests.length > 0 ? `/status/${requests[0].id}` : '/status')}
                  className="bg-white/10 text-white border-white/25 hover:bg-white/20 hover:border-white/40 sm:w-auto"
                >
                  <span>{copy.hero.secondaryCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5 text-white font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
                  {copy.aiRule}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="tabular-nums">
                  {ngos.length} {language === 'hi' ? 'साझेदार एनजीओ' : 'Partner NGOs'}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="tabular-nums">
                  {totalAvailable} {language === 'hi' ? 'सामग्री उपलब्ध' : 'items ready'}
                </span>
              </div>
            </div>

            {/* Hero Editorial Visual */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="relative flex-1 min-h-[240px] sm:min-h-[300px] rounded-2xl overflow-hidden border border-white/15 bg-gradient-to-br from-[#132F56] to-[#0B1F3A] shadow-2xl">
                {!imgError ? (
                  <img
                    src={heroImage}
                    alt="Folded wool blankets and winter relief kits prepared inside a community distribution centre"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover lg:absolute lg:inset-0"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                    <HandHeart className="w-12 h-12 text-[#F59E0B]" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold text-white">
                      {copy.brand} · Winter Relief Distribution
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1F3A]/95 via-[#0B1F3A]/65 to-transparent p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-200">
                    <span className="font-medium">
                      {language === 'hi'
                        ? 'ग्वालियर शीतलहर सहायता अभियान'
                        : 'Gwalior Winter Relief Drive'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-white font-semibold">
                      {copy.demoData}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Role Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-10 sm:mt-12">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
            {copy.hero.roleCardsTitle}
          </h2>
          <DemoDataBadge language={language} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Requester Card */}
          <Card interactive padding="lg" className="flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center">
                <MessageSquareHeart className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#0B1F3A]">
                {copy.roles.needHelpTitle}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {copy.roles.needHelpDesc}
              </p>
            </div>
            <div className="mt-6">
              <Button
                variant="primary"
                fullWidth
                onClick={() => goAsRole('requester', '/request')}
              >
                <span>{copy.roles.needHelpCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          {/* NGO Card */}
          <Card interactive padding="lg" className="flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/80 text-[#2563EB] flex items-center justify-center">
                <Building2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#0B1F3A]">
                {copy.roles.ngoTitle}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {copy.roles.ngoDesc}
              </p>
            </div>
            <div className="mt-6">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => goAsRole('ngo', '/ngo')}
              >
                <span>{copy.roles.ngoCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          {/* Volunteer Card */}
          <Card interactive padding="lg" className="flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center">
                <Truck className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-[#0B1F3A]">
                {copy.roles.volunteerTitle}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {copy.roles.volunteerDesc}
              </p>
            </div>
            <div className="mt-6">
              <Button
                variant="outline"
                fullWidth
                onClick={() => goAsRole('volunteer', '/volunteer')}
              >
                <span>{copy.roles.volunteerCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* 4-Step How It Works Strip */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 scroll-mt-20">
        <Card padding="lg" className="bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
              {copy.hero.howItWorksTitle}
            </h2>
            <span className="text-xs sm:text-sm font-medium text-[#2563EB]">
              {copy.aiRule}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {copy.steps.map((step) => (
              <div key={step.num} className="relative flex flex-col">
                <span className="font-mono text-xs font-semibold text-[#F59E0B] tracking-wider">
                  {step.num}
                </span>
                <h3 className="mt-1.5 text-base font-bold text-[#0B1F3A]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Platform Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 scroll-mt-20" aria-labelledby="features-heading">
        <div className="mb-6">
          <p className="text-xs font-semibold text-[#F59E0B] tracking-wide">
            {language === 'hi' ? 'प्लेटफ़ॉर्म क्षमताएँ' : 'Platform Features'}
          </p>
          <h2 id="features-heading" className="mt-2 text-xl sm:text-2xl font-bold text-[#0B1F3A]">
            {language === 'hi' ? 'हर राहत चरण में भरोसा' : 'Reliable at every relief step'}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: <MessageSquareHeart className="w-5 h-5" aria-hidden="true" />,
              title: language === 'hi' ? 'बहुभाषी अनुरोध' : 'Multilingual requests',
              text: language === 'hi' ? 'हिंदी, हिंग्लिश और अंग्रेज़ी में प्राकृतिक अनुरोध।' : 'Natural Hindi, Hinglish, and English intake.',
            },
            {
              icon: <ShieldCheck className="w-5 h-5" aria-hidden="true" />,
              title: language === 'hi' ? 'मानव अनुमोदन' : 'Human approval',
              text: language === 'hi' ? 'AI सुझाव देता है; एनजीओ अंतिम आवंटन सत्यापित करता है।' : 'AI suggests; verified NGOs approve allocations.',
            },
            {
              icon: <Truck className="w-5 h-5" aria-hidden="true" />,
              title: language === 'hi' ? 'सुरक्षित स्वयंसेवक दावा' : 'Safe volunteer claims',
              text: language === 'hi' ? 'एक कार्य के लिए एक ही विजेता और पारदर्शी दावा।' : 'One task, one winner, atomic claim protection.',
            },
            {
              icon: <MapPin className="w-5 h-5" aria-hidden="true" />,
              title: language === 'hi' ? 'लाइव स्थिति ट्रैकिंग' : 'Live status tracking',
              text: language === 'hi' ? 'स्वीकृति से डिलीवरी तक हर अपडेट।' : 'Every update visible from approval to delivery.',
            },
          ].map((feature) => (
            <Card key={feature.title} padding="lg" className="h-full">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center">
                {feature.icon}
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1F3A]">{feature.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feature.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Get Started */}
      <section id="get-started" className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 scroll-mt-20">
        <div className="bg-[#0B1F3A] text-white rounded-2xl px-6 py-8 sm:px-8 sm:py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-[#F59E0B] tracking-wide">
              {language === 'hi' ? 'आज ही शुरू करें' : 'Get Started'}
            </p>
            <h2 className="mt-2 text-xl sm:text-2xl font-bold">
              {language === 'hi' ? 'गर्म वस्तुओं की ज़रूरत या डिलीवरी में मदद करें' : 'Request warmth or help deliver it'}
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button variant="amber" size="lg" onClick={() => goAsRole('requester', '/request')}>
              {language === 'hi' ? 'अनुरोध करें' : 'Start a request'}
            </Button>
            <Button variant="outline" size="lg" className="bg-white/10 text-white border-white/25" onClick={() => goAsRole('volunteer', '/volunteer')}>
              {language === 'hi' ? 'स्वयंसेवक बनें' : 'View volunteer board'}
            </Button>
          </div>
        </div>
      </section>

      {/* Live Sample Requests Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-bold text-[#0B1F3A]">
              {language === 'hi' ? 'सक्रिय राहत अनुरोध' : 'Recent Relief Requests'}
            </h2>
            <p className="text-sm text-slate-600">
              {language === 'hi'
                ? 'लाइव ट्रैकिंग देखने के लिए किसी भी कार्ड पर क्लिक करें।'
                : 'Select any request to inspect its live timeline or test updates.'}
            </p>
          </div>
          <Link
            to="/admin"
            onClick={() => setRole('admin')}
            className="text-sm font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
          >
            {language === 'hi' ? 'सभी देखें' : 'Admin Overview →'}
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={retryLoad} />
        ) : requests.length === 0 ? (
          <EmptyState
            title="No active requests yet"
            description="Start a winter relief request via chat to match with nearby NGOs."
            action={
              <Button onClick={() => goAsRole('requester', '/request')}>
                Create a request
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {requests.slice(0, 3).map((req) => (
              <Link key={req.id} to={`/status/${req.id}`} className="block group">
                <Card interactive padding="md" className="h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {req.id}
                      </span>
                      <StatusBadge status={req.status} language={language} />
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#0B1F3A] group-hover:text-[#2563EB] transition-colors tabular-nums">
                      {req.quantity} {ITEM_LABELS[language][req.item]}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{req.location}</span>
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <UrgencyBadge urgency={req.urgency} language={language} />
                    <span className="text-xs font-semibold text-[#2563EB]">
                      {language === 'hi' ? 'ट्रैक करें →' : 'Track →'}
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
