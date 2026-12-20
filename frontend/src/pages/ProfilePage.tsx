import React, { useRef, useState } from 'react';
import { Camera, Mail, Building2, Phone, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useSheetSetu } from '../lib/mockApi';
import { ROLE_LABELS } from '../lib/i18n';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function ProfilePage() {
  const { user, role, profile, updateProfile } = useAuth();
  const { language } = useSheetSetu();
  const inputRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [email, setEmail] = useState(profile.email || user?.username || '');
  const [phone, setPhone] = useState(profile.phone);
  const [organization, setOrganization] = useState(profile.organization);
  const [image, setImage] = useState(profile.image);
  const [saved, setSaved] = useState(false);

  const handleImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setSaved(false);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    updateProfile({ displayName, email, phone, organization, image });
    setSaved(true);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A]">Profile</h1>
        <p className="mt-1 text-sm text-slate-600">Manage your SheetSetu account details.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-4 text-center">
          <div className="relative mx-auto w-32 h-32">
            {image ? (
              <img src={image} alt="Profile" className="w-full h-full rounded-full object-cover border-4 border-white shadow-lg" />
            ) : (
              <div className="w-full h-full rounded-full bg-[#2563EB] text-white flex items-center justify-center border-4 border-white shadow-lg">
                <User className="w-12 h-12" />
              </div>
            )}
            <button type="button" onClick={() => inputRef.current?.click()} className="absolute bottom-0 right-0 w-10 h-10 rounded-full bg-[#0B1F3A] text-white border-2 border-white flex items-center justify-center shadow" aria-label="Upload profile image">
              <Camera className="w-4 h-4" />
            </button>
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#0B1F3A]">{displayName || 'SheetSetu User'}</h2>
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 text-[#2563EB] text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {ROLE_LABELS[language][role]}
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-8">
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700 mb-1.5">Display name</label>
              <input id="profile-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0B1F3A]" />
            </div>
            <div>
              <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0B1F3A]" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">Phone</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input id="profile-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 ..." className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0B1F3A]" />
                </div>
              </div>
              <div>
                <label htmlFor="profile-org" className="block text-xs font-semibold text-slate-700 mb-1.5">Organisation</label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input id="profile-org" value={organization} onChange={(event) => setOrganization(event.target.value)} placeholder="Organisation name" className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0B1F3A]" />
                </div>
              </div>
            </div>
            {saved && <p className="text-sm font-semibold text-emerald-700">Profile saved.</p>}
            <Button type="submit" variant="primary">Save profile</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
