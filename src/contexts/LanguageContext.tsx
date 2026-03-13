import React, { createContext, useContext, useState, useEffect } from "react";

type Language = "en" | "ar" | "fr";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  dir: "ltr" | "rtl";
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    // Navigation
    "nav.events": "Events",
    "nav.howItWorks": "How it works",
    "nav.help": "Help",
    "nav.organizers": "Organizers",
    "nav.artists": "Artists",
    "nav.festivals": "Festivals",
    "nav.concerts": "Concerts",
    "nav.imAnOrganizer": "I'm an Organizer",
    "nav.login": "Login",
    "nav.signup": "Sign up",
    "nav.search": "Search for events, artists, venues...",
    
    // Hero
    "hero.title1": "Your Ticket to",
    "hero.title2": "Unforgettable",
    "hero.title3": "Events",
    "hero.subtitle": "Discover concerts, nightlife, workshops and more. Book with confidence on tazaker.",
    "hero.exploreEvents": "Explore Events",
    
    // Categories
    "category.all": "All Events",
    "category.concerts": "Concerts",
    "category.nightlife": "Nightlife",
    "category.workshops": "Workshops",
    "category.sports": "Sports",
    "category.theater": "Theater",
    "category.comedy": "Comedy",
    
    // Sections
    "section.upcomingEvents": "Upcoming Events",
    "section.upcomingEventsDesc": "Don't miss out on these amazing experiences",
    "section.viewAll": "View All",
    "section.popularOrganizers": "Popular Organizers",
    "section.popularArtists": "Popular Artists",
    "section.featuredArtists": "Featured Artists",
    
    // Security
    "security.title": "100% Secure & Authentic",
    "security.description": "All tickets are verified and transactions are protected",
    "security.learnMore": "Learn More",
    
    // CTA
    "cta.title": "Ready to host your own event?",
    "cta.description": "Join thousands of organizers who trust tazaker to manage their events and ticket sales.",
    "cta.button": "Start Selling Tickets",
    // Auth (login / signup)
    "auth.accountAccessTitle": "ACCOUNT ACCESS",
    "auth.accountAccessSubtitle": "Sign in or create an account to access your dashboard",
    "auth.loginTitle": "Login",
    "auth.signupTitle": "Create account",
    "auth.emailLabel": "Email",
    "auth.passwordLabel": "Password",
    "auth.phoneLabel": "Phone",
    "auth.countryLabel": "Country",
    "auth.loginCta": "Login",
    "auth.signupCta": "Sign Up",
    "auth.overlayLoginTitle": "Welcome Back!",
    "auth.overlayLoginText": "To keep connected with us please login with your personal info",
    "auth.overlaySignupTitle": "Hello, Friend!",
    "auth.overlaySignupText": "Enter your personal details and start your journey with us",
    "auth.orContinueWith": "or continue with",
    "auth.demoModeNote": "Demo mode — any credentials will work",
    "auth.emailPlaceholder": "your@email.com",
    "auth.phonePlaceholder": "e.g. 70123456",
    "auth.countryPlaceholder": "Select country",
    "auth.loginLoading": "Authenticating...",
    "auth.signupLoading": "Creating...",
    
    // Footer
    "footer.description": "Your trusted platform for discovering and booking unforgettable events.",
    "footer.joinSocials": "Join us on our socials",
    "footer.support": "Support",
    "footer.about": "About",
    "footer.authenticity": "Authenticity",
    "footer.acceptedPayments": "Accepted Payments",
    "footer.secureTransactions": "100% Secure Transactions",
    "footer.authenticTickets": "Authentic Tickets Guaranteed",
    
    // Common
    "common.from": "From",
    "common.followersCount": "followers",
    "common.showMore": "Show more",
  },
  ar: {
    // Navigation
    "nav.events": "الفعاليات",
    "nav.howItWorks": "كيف يعمل",
    "nav.help": "المساعدة",
    "nav.organizers": "المنظمون",
    "nav.artists": "الفنانون",
    "nav.festivals": "المهرجانات",
    "nav.concerts": "الحفلات",
    "nav.imAnOrganizer": "أنا منظم",
    "nav.login": "تسجيل الدخول",
    "nav.signup": "إنشاء حساب",
    "nav.search": "ابحث عن الفعاليات والفنانين والأماكن...",
    
    // Hero
    "hero.title1": "تذكرتك إلى",
    "hero.title2": "فعاليات",
    "hero.title3": "لا تُنسى",
    "hero.subtitle": "اكتشف الحفلات والحياة الليلية وورش العمل والمزيد. احجز بثقة على تذاكر.",
    "hero.exploreEvents": "استكشف الفعاليات",
    
    // Categories
    "category.all": "جميع الفعاليات",
    "category.concerts": "حفلات",
    "category.nightlife": "حياة ليلية",
    "category.workshops": "ورش عمل",
    "category.sports": "رياضة",
    "category.theater": "مسرح",
    "category.comedy": "كوميديا",
    
    // Sections
    "section.upcomingEvents": "الفعاليات القادمة",
    "section.upcomingEventsDesc": "لا تفوت هذه التجارب المذهلة",
    "section.viewAll": "عرض الكل",
    "section.popularOrganizers": "المنظمون المشهورون",
    "section.popularArtists": "الفنانون المشهورون",
    "section.featuredArtists": "الفنانون المميزون",
    
    // Security
    "security.title": "آمن وموثق 100%",
    "security.description": "جميع التذاكر موثقة والمعاملات محمية",
    "security.learnMore": "اعرف المزيد",
    
    // CTA
    "cta.title": "هل أنت مستعد لاستضافة فعاليتك؟",
    "cta.description": "انضم إلى آلاف المنظمين الذين يثقون في تذاكر لإدارة فعالياتهم ومبيعات التذاكر.",
    "cta.button": "ابدأ بيع التذاكر",
    // Auth (login / signup)
    "auth.accountAccessTitle": "وصول الحساب",
    "auth.accountAccessSubtitle": "سجّل الدخول أو أنشئ حسابًا للوصول إلى لوحة التحكم الخاصة بك",
    "auth.loginTitle": "تسجيل الدخول",
    "auth.signupTitle": "إنشاء حساب",
    "auth.emailLabel": "البريد الإلكتروني",
    "auth.passwordLabel": "كلمة المرور",
    "auth.phoneLabel": "رقم الهاتف",
    "auth.countryLabel": "الدولة",
    "auth.loginCta": "تسجيل الدخول",
    "auth.signupCta": "إنشاء حساب",
    "auth.overlayLoginTitle": "مرحبًا بعودتك!",
    "auth.overlayLoginText": "للبقاء على اتصال معنا، يرجى تسجيل الدخول بمعلوماتك الشخصية",
    "auth.overlaySignupTitle": "مرحبًا، صديقنا!",
    "auth.overlaySignupText": "أدخل بياناتك الشخصية وابدأ رحلتك معنا",
    "auth.orContinueWith": "أو المتابعة عبر",
    "auth.demoModeNote": "وضع تجربة — أي بيانات ستعمل",
    "auth.emailPlaceholder": "your@email.com",
    "auth.phonePlaceholder": "مثال: 70123456",
    "auth.countryPlaceholder": "اختر الدولة",
    "auth.loginLoading": "جارٍ التحقق...",
    "auth.signupLoading": "جارٍ الإنشاء...",
    
    // Footer
    "footer.description": "منصتك الموثوقة لاكتشاف وحجز الفعاليات التي لا تُنسى.",
    "footer.joinSocials": "انضم إلينا على شبكاتنا الاجتماعية",
    "footer.support": "الدعم",
    "footer.about": "حول",
    "footer.authenticity": "المصداقية",
    "footer.acceptedPayments": "طرق الدفع المقبولة",
    "footer.secureTransactions": "معاملات آمنة 100%",
    "footer.authenticTickets": "تذاكر أصلية مضمونة",
    
    // Common
    "common.from": "من",
    "common.followersCount": "متابع",
    "common.showMore": "عرض المزيد",
  },
  fr: {
    // Navigation
    "nav.events": "Événements",
    "nav.howItWorks": "Comment ça marche",
    "nav.help": "Aide",
    "nav.organizers": "Organisateurs",
    "nav.artists": "Artistes",
    "nav.festivals": "Festivals",
    "nav.concerts": "Concerts",
    "nav.imAnOrganizer": "Je suis organisateur",
    "nav.login": "Connexion",
    "nav.signup": "S'inscrire",
    "nav.search": "Rechercher des événements, artistes, lieux...",
    
    // Hero
    "hero.title1": "Votre billet pour des",
    "hero.title2": "événements",
    "hero.title3": "inoubliables",
    "hero.subtitle": "Découvrez concerts, vie nocturne, ateliers et plus. Réservez en toute confiance sur tazaker.",
    "hero.exploreEvents": "Explorer les événements",
    
    // Categories
    "category.all": "Tous les événements",
    "category.concerts": "Concerts",
    "category.nightlife": "Vie nocturne",
    "category.workshops": "Ateliers",
    "category.sports": "Sports",
    "category.theater": "Théâtre",
    "category.comedy": "Comédie",
    
    // Sections
    "section.upcomingEvents": "Événements à venir",
    "section.upcomingEventsDesc": "Ne manquez pas ces expériences incroyables",
    "section.viewAll": "Voir tout",
    "section.popularOrganizers": "Organisateurs populaires",
    "section.popularArtists": "Artistes populaires",
    "section.featuredArtists": "Artistes à la une",
    
    // Security
    "security.title": "100% Sécurisé et Authentique",
    "security.description": "Tous les billets sont vérifiés et les transactions sont protégées",
    "security.learnMore": "En savoir plus",
    
    // CTA
    "cta.title": "Prêt à organiser votre propre événement?",
    "cta.description": "Rejoignez des milliers d'organisateurs qui font confiance à tazaker pour gérer leurs événements et ventes de billets.",
    "cta.button": "Commencer à vendre des billets",
    // Auth (login / signup)
    "auth.accountAccessTitle": "ACCÈS AU COMPTE",
    "auth.accountAccessSubtitle": "Connectez-vous ou créez un compte pour accéder à votre tableau de bord",
    "auth.loginTitle": "Connexion",
    "auth.signupTitle": "Créer un compte",
    "auth.emailLabel": "E-mail",
    "auth.passwordLabel": "Mot de passe",
    "auth.phoneLabel": "Téléphone",
    "auth.countryLabel": "Pays",
    "auth.loginCta": "Connexion",
    "auth.signupCta": "S'inscrire",
    "auth.overlayLoginTitle": "Content de vous revoir !",
    "auth.overlayLoginText": "Pour rester connecté avec nous, veuillez vous connecter avec vos informations personnelles",
    "auth.overlaySignupTitle": "Bonjour, ami !",
    "auth.overlaySignupText": "Entrez vos informations personnelles et commencez votre aventure avec nous",
    "auth.orContinueWith": "ou continuer avec",
    "auth.demoModeNote": "Mode démo — n'importe quelles informations fonctionneront",
    "auth.emailPlaceholder": "votre@email.com",
    "auth.phonePlaceholder": "ex : 70123456",
    "auth.countryPlaceholder": "Sélectionnez un pays",
    "auth.loginLoading": "Connexion...",
    "auth.signupLoading": "Création...",
    
    // Footer
    "footer.description": "Votre plateforme de confiance pour découvrir et réserver des événements inoubliables.",
    "footer.joinSocials": "Rejoignez-nous sur nos réseaux sociaux",
    "footer.support": "Support",
    "footer.about": "À propos",
    "footer.authenticity": "Authenticité",
    "footer.acceptedPayments": "Paiements acceptés",
    "footer.secureTransactions": "Transactions 100% sécurisées",
    "footer.authenticTickets": "Billets authentiques garantis",
    
    // Common
    "common.from": "À partir de",
    "common.followersCount": "abonnés",
    "common.showMore": "Voir plus",
  },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = "language";

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem(STORAGE_KEY) as Language | null;
    return saved === "ar" || saved === "fr" ? saved : "en";
  });

  useEffect(() => {
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  };

  const t = (key: string): string => {
    return translations[language][key] || translations.en[key] || key;
  };

  const dir = language === "ar" ? "rtl" : "ltr";

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, dir }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
};
