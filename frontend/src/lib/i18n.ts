import type { ItemType, Language, RequestStatus, UrgencyLevel, UserRole } from './types';

export const ITEM_LABELS: Record<Language, Record<ItemType, string>> = {
  en: {
    blankets: 'Blankets',
    jackets: 'Jackets',
    sweaters: 'Sweaters',
    winter_kits: 'Winter Kits',
  },
  hi: {
    blankets: 'कंबल',
    jackets: 'जैकेट',
    sweaters: 'स्वेटर',
    winter_kits: 'विंटर किट',
  },
};

export const STATUS_LABELS: Record<Language, Record<RequestStatus, string>> = {
  en: {
    SUBMITTED: 'Submitted',
    MATCHED: 'Matched',
    APPROVED: 'Approved',
    ASSIGNED: 'Assigned',
    IN_TRANSIT: 'In transit',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  },
  hi: {
    SUBMITTED: 'सबमिट किया गया',
    MATCHED: 'मैच किया गया',
    APPROVED: 'स्वीकृत',
    ASSIGNED: 'सौंपा गया',
    IN_TRANSIT: 'रास्ते में',
    COMPLETED: 'पूर्ण',
    CANCELLED: 'रद्द',
  },
};

export const URGENCY_LABELS: Record<Language, Record<UrgencyLevel, string>> = {
  en: {
    LOW: 'Low',
    MEDIUM: 'Medium',
    HIGH: 'High',
    CRITICAL: 'Urgent',
  },
  hi: {
    LOW: 'सामान्य',
    MEDIUM: 'मध्यम',
    HIGH: 'उच्च',
    CRITICAL: 'अति आवश्यक',
  },
};

export const ROLE_LABELS: Record<Language, Record<UserRole, string>> = {
  en: {
    requester: 'Requester',
    ngo: 'NGO',
    volunteer: 'Volunteer',
    admin: 'Admin',
  },
  hi: {
    requester: 'अनुरोधकर्ता',
    ngo: 'एनजीओ',
    volunteer: 'स्वयंसेवक',
    admin: 'प्रशासक',
  },
};

export const UI_COPY = {
  en: {
    brand: 'SheetSetu AI',
    demoData: 'Demo data',
    aiRule: 'AI suggests, humans approve.',
    footerNotice: 'Not an emergency service. For danger to life, call 112.',
    nav: {
      home: 'Home',
      request: 'Request Help',
      ngo: 'NGO Hub',
      volunteer: 'Volunteer Board',
      status: 'Track Status',
      admin: 'Admin',
    },
    hero: {
      eyebrow: 'Winter Cold-Wave Relief Network · Gwalior Pilot',
      headline: 'Warmth, delivered faster',
      subtext:
        'Bridging people facing bitter cold waves with verified NGO blanket stocks and neighborhood volunteers.',
      primaryCta: 'Request Blankets & Warmth',
      secondaryCta: 'Track Live Request',
      roleCardsTitle: 'Choose how you want to participate',
      howItWorksTitle: 'How SheetSetu AI works',
    },
    roles: {
      needHelpTitle: 'I need help',
      needHelpDesc: 'Chat in Hindi, Hinglish, or English to request blankets or warm clothing.',
      needHelpCta: 'Start Request Chat',
      ngoTitle: "I'm an NGO",
      ngoDesc: 'Manage winter inventory, review AI-matched requests, and approve dispatches.',
      ngoCta: 'Open NGO Dashboard',
      volunteerTitle: 'I want to volunteer',
      volunteerDesc: 'Claim verified nearby pickup-to-shelter deliveries and mark handovers.',
      volunteerCta: 'View Delivery Board',
    },
    steps: [
      {
        num: '01',
        title: 'Share need in your language',
        desc: 'Type naturally in Hindi, Hinglish, or English. No long forms required.',
      },
      {
        num: '02',
        title: 'AI matches closest stock',
        desc: 'Finds the nearest NGO centre with capacity and explains why.',
      },
      {
        num: '03',
        title: 'Human coordinator approves',
        desc: 'NGO teams verify shortages, adjust counts, and reserve warmth kits.',
      },
      {
        num: '04',
        title: 'Volunteer delivers & confirms',
        desc: 'Live step-by-step tracking until blankets reach the shelter safely.',
      },
    ],
  },
  hi: {
    brand: 'शीतसेतु AI',
    demoData: 'डेमो डेटा',
    aiRule: 'AI सुझाव देता है, इंसान स्वीकृति देते हैं।',
    footerNotice: 'यह आपातकालीन सेवा नहीं है। जान को खतरा होने पर 112 पर कॉल करें।',
    nav: {
      home: 'होम',
      request: 'मदद मांगें',
      ngo: 'एनजीओ हब',
      volunteer: 'स्वयंसेवक बोर्ड',
      status: 'स्थिति ट्रैक करें',
      admin: 'प्रशासन',
    },
    hero: {
      eyebrow: 'शीतलहर राहत नेटवर्क · ग्वालियर पायलट',
      headline: 'गर्माहट, अब और तेज़ी से',
      subtext:
        'कड़ाके की ठंड में जरूरतमंद लोगों को नजदीकी एनजीओ के कंबल स्टॉक और स्वयंसेवकों से जोड़ने का सेतु।',
      primaryCta: 'कंबल और गर्म कपड़े मांगें',
      secondaryCta: 'अनुरोध ट्रैक करें',
      roleCardsTitle: 'अपनी भूमिका चुनें',
      howItWorksTitle: 'शीतसेतु AI कैसे काम करता है',
    },
    roles: {
      needHelpTitle: 'मुझे मदद चाहिए',
      needHelpDesc: 'कंबल या गर्म कपड़ों के लिए हिंदी, हिंग्लिश या अंग्रेज़ी में चैट करें।',
      needHelpCta: 'मदद चैट शुरू करें',
      ngoTitle: 'मैं एक एनजीओ हूँ',
      ngoDesc: 'स्टॉक संभालें, AI सुझावों की समीक्षा करें और राहत वितरण को मंजूरी दें।',
      ngoCta: 'एनजीओ डैशबोर्ड खोलें',
      volunteerTitle: 'मैं स्वयंसेवक बनना चाहता हूँ',
      volunteerDesc: 'नजदीकी पिकअप कार्य चुनें और आश्रय स्थल तक सुरक्षित पहुँचाएं।',
      volunteerCta: 'डिलीवरी बोर्ड देखें',
    },
    steps: [
      {
        num: '01',
        title: 'अपनी भाषा में जरूरत बताएं',
        desc: 'हिंदी, हिंग्लिश या अंग्रेज़ी में संदेश लिखें। कोई कठिन फॉर्म नहीं।',
      },
      {
        num: '02',
        title: 'AI नजदीकी स्टॉक खोजता है',
        desc: 'उपलब्ध स्टॉक और दूरी के आधार पर कारण सहित केंद्र का सुझाव।',
      },
      {
        num: '03',
        title: 'एनजीओ समन्वयक मंजूरी देते हैं',
        desc: 'मानवीय जांच के बाद स्टॉक आरक्षित किया जाता है।',
      },
      {
        num: '04',
        title: 'स्वयंसेवक डिलीवरी पूरी करते हैं',
        desc: 'आश्रय स्थल पर पहुँचने तक हर चरण की लाइव ट्रैकिंग।',
      },
    ],
  },
} as const;
