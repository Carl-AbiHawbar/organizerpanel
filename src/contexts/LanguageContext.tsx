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
    "nav.explore": "Explore",
    "nav.howItWorks": "How it works",
    "nav.help": "Help",
    "nav.organizers": "Organizers",
    "nav.artists": "Artists",
    "nav.festivals": "Festivals",
    "nav.concerts": "Concerts",
    "nav.imAnOrganizer": "I'm an Organizer",
    "nav.login": "Login",
    "nav.signup": "Sign up",
    "nav.signOut": "Sign out",
    "nav.dashboard": "Dashboard",
    "nav.search": "Search for events, artists, venues...",
    
    // Hero
    "hero.title1": "Your Ticket to",
    "hero.title2": "Unforgettable",
    "hero.title3": "Events",
    "hero.subtitle": "Discover concerts, nightlife, workshops and more. Book with confidence on tazaker.",
    "hero.exploreEvents": "Explore Events",
    "hero.drag": "Drag",
    "hero.swipe": "Swipe",
    "hero.menuSliderEyebrow": "Featured event",
    "hero.menuSliderTagline": "Your ticket to live music, festivals & nights out.",
    "hero.from": "From",
    "hero.getTickets": "Get tickets",
    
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
    "auth.signupFirstNote": "Sign up first to create an account, then log in.",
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
    "footer.helpCenter": "Help Center",
    "footer.contactUs": "Contact Us",
    "footer.reportContent": "Report Content",
    "footer.refunds": "Refunds",
    "footer.ourStory": "Our Story",
    "footer.termsOfService": "Terms of Service",
    "footer.privacyPolicy": "Privacy Policy",
    "footer.howItWorks": "How it works",
    "footer.cookiesPolicy": "Cookies policy",

    // Cookies Policy page
    "cookies.title": "Cookies Policy",
    "cookies.lastUpdated": "Last updated",
    "cookies.introTitle": "1. Introduction",
    "cookies.intro": "This Cookies Policy explains how tazaker (“we”, “us”, “our”) uses cookies and similar technologies when you use our website and services. By using tazaker, you consent to the use of cookies as described in this policy.",
    "cookies.whatTitle": "2. What are cookies?",
    "cookies.what": "Cookies are small text files that are placed on your device (computer, tablet, or mobile) when you visit a website. They are widely used to make websites work more efficiently, to remember your preferences, and to provide information to the site owners.",
    "cookies.howTitle": "3. How we use cookies",
    "cookies.howIntro": "We use cookies to:",
    "cookies.use1": "Keep you signed in and manage your session",
    "cookies.use2": "Remember your language and display preferences",
    "cookies.use3": "Understand how you use our site so we can improve it",
    "cookies.use4": "Ensure security and prevent fraud",
    "cookies.use5": "Deliver relevant content and advertising (where applicable)",
    "cookies.typesTitle": "4. Types of cookies we use",
    "cookies.essential": "Essential cookies",
    "cookies.essentialDesc": "Required for the website to function. They enable core features such as security, network management, and account access. You cannot opt out of these.",
    "cookies.preference": "Preference cookies",
    "cookies.preferenceDesc": "Remember your choices (e.g. language, region) to give you a more personalised experience.",
    "cookies.analytics": "Analytics cookies",
    "cookies.analyticsDesc": "Help us understand how visitors interact with our website by collecting and reporting information anonymously.",
    "cookies.marketing": "Marketing cookies",
    "cookies.marketingDesc": "May be used to deliver relevant ads and to track the effectiveness of our campaigns. You can opt out via your browser or our cookie settings.",
    "cookies.manageTitle": "5. Managing cookies",
    "cookies.manage": "You can control and manage cookies through your browser settings. Most browsers allow you to refuse or accept cookies, or to delete existing cookies. Please note that blocking certain cookies may affect how our website works and your user experience.",
    "cookies.thirdPartyTitle": "6. Third-party cookies",
    "cookies.thirdParty": "In addition to our own cookies, we may allow trusted third parties (e.g. analytics or payment providers) to place cookies on your device. Their use of cookies is governed by their own privacy and cookie policies.",
    "cookies.updatesTitle": "7. Updates",
    "cookies.updates": "We may update this Cookies Policy from time to time. We will post the revised policy on this page and update the “Last updated” date. We encourage you to review this policy periodically.",
    "cookies.contactTitle": "8. Contact",
    "cookies.contact": "If you have questions about our use of cookies, please contact us via our ",
    "cookies.contactOr": " or the contact details provided on our website.",

    // Privacy Policy page
    "privacy.title": "Privacy Policy",
    "privacy.lastUpdated": "Last updated",
    "privacy.introTitle": "1. Introduction",
    "privacy.intro": "tazaker (“we”, “us”, “our”) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website and services. By using tazaker, you consent to the practices described in this policy.",
    "privacy.dataTitle": "2. Information we collect",
    "privacy.dataIntro": "We may collect:",
    "privacy.data1": "Account and profile information (name, email, phone, country)",
    "privacy.data2": "Payment and transaction details when you purchase tickets",
    "privacy.data3": "Usage data (how you use our site, device and browser information)",
    "privacy.data4": "Communications when you contact support or interact with us",
    "privacy.data5": "Preferences such as language and notification settings",
    "privacy.useTitle": "3. How we use your information",
    "privacy.use": "We use your information to provide and improve our services, process transactions, send order and event updates, personalise your experience, communicate with you, ensure security and prevent fraud, and comply with legal obligations.",
    "privacy.sharingTitle": "4. Sharing your information",
    "privacy.sharing": "We may share your information with event organisers (as needed for the event), payment and service providers, and when required by law. We do not sell your personal data to third parties for marketing.",
    "privacy.securityTitle": "5. Security",
    "privacy.security": "We use appropriate technical and organisational measures to protect your personal data. Payment data is processed by secure, compliant providers. No method of transmission over the internet is 100% secure; we encourage you to use strong passwords and keep your account details safe.",
    "privacy.rightsTitle": "6. Your rights",
    "privacy.rights": "Depending on your location, you may have the right to access, correct, delete, or port your data, object to or restrict processing, and withdraw consent. Contact us to exercise these rights.",
    "privacy.cookiesTitle": "7. Cookies",
    "privacy.cookies": "We use cookies and similar technologies as described in our",
    "privacy.updatesTitle": "8. Updates",
    "privacy.updates": "We may update this Privacy Policy from time to time. We will post the revised policy on this page and update the “Last updated” date. We encourage you to review this policy periodically.",
    "privacy.contactTitle": "9. Contact",
    "privacy.contact": "If you have questions about this Privacy Policy or your data, please contact us via our",
    "privacy.contactOr": " or the contact details provided on our website.",
    
    // Common
    "common.from": "From",
    "common.followersCount": "followers",
    "common.showMore": "Show more",
    "common.showLess": "Show less",

    // Organizers page
    "organizers.pageTitle": "Organizers",
    "organizers.subtitle": "Search and discover event organizers. Browse by city.",
    "organizers.countLabel": "organizers",
    "organizers.searchPlaceholder": "Search organizers by name or event...",
    "organizers.city": "City",
    "organizers.allCities": "All Cities",
    "organizers.noResults": "No organizers found matching your criteria",
    "organizers.clearFilters": "Clear Filters",

    // Artists page
    "artists.pageTitle": "Artists",
    "artists.subtitle": "Search and discover artists. Browse by city.",
    "artists.countLabel": "artists",
    "artists.searchPlaceholder": "Search artists by name or event...",
    "artists.city": "City",
    "artists.allCities": "All Cities",
    "artists.noResults": "No artists found matching your criteria",
    "artists.clearFilters": "Clear Filters",

    // Festivals page
    "festivals.pageTitle": "Festivals",
    "festivals.subtitle": "Discover music, food, and culture festivals. Browse by city.",
    "festivals.countLabel": "festivals",
    "festivals.searchPlaceholder": "Search festivals by name or venue...",
    "festivals.city": "City",
    "festivals.allCities": "All Cities",
    "festivals.noResults": "No festivals found matching your criteria",
    "festivals.clearFilters": "Clear Filters",

    // Concerts page
    "concerts.pageTitle": "Concerts",
    "concerts.subtitle": "Discover live concerts and performances. Browse by city.",
    "concerts.countLabel": "concerts",
    "concerts.searchPlaceholder": "Search concerts by artist, venue or event...",
    "concerts.city": "City",
    "concerts.allCities": "All Cities",
    "concerts.noResults": "No concerts found matching your criteria",
    "concerts.clearFilters": "Clear Filters",
  },
  ar: {
    // Navigation
    "nav.events": "الفعاليات",
    "nav.explore": "استكشف",
    "nav.howItWorks": "كيف يعمل",
    "nav.help": "المساعدة",
    "nav.organizers": "المنظمون",
    "nav.artists": "الفنانون",
    "nav.festivals": "المهرجانات",
    "nav.concerts": "الحفلات",
    "nav.imAnOrganizer": "أنا منظم",
"nav.login": "تسجيل الدخول",
   "nav.signup": "إنشاء حساب",
   "nav.signOut": "تسجيل الخروج",
   "nav.dashboard": "لوحة التحكم",
    "nav.search": "ابحث عن الفعاليات والفنانين والأماكن...",
    
    // Hero
    "hero.title1": "تذكرتك إلى",
    "hero.title2": "فعاليات",
    "hero.title3": "لا تُنسى",
    "hero.subtitle": "اكتشف الحفلات والحياة الليلية وورش العمل والمزيد. احجز بثقة على تذاكر.",
    "hero.exploreEvents": "استكشف الفعاليات",
    "hero.drag": "اسحب",
    "hero.swipe": "مرر",
    "hero.menuSliderEyebrow": "فعالية مميزة",
    "hero.menuSliderTagline": "تذكرتك للموسيقى الحية والمهرجانات والليالي.",
    "hero.from": "من",
    "hero.getTickets": "احصل على التذاكر",
    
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
    "auth.signupFirstNote": "سجّل حسابًا أولاً ثم سجّل الدخول.",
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
    "footer.helpCenter": "مركز المساعدة",
    "footer.contactUs": "اتصل بنا",
    "footer.reportContent": "الإبلاغ عن محتوى",
    "footer.refunds": "الاستردادات",
    "footer.ourStory": "قصتنا",
    "footer.termsOfService": "شروط الخدمة",
    "footer.privacyPolicy": "سياسة الخصوصية",
    "footer.howItWorks": "كيف يعمل",
    "footer.cookiesPolicy": "سياسة ملفات تعريف الارتباط",
    
    // Common
    "common.from": "من",
    "common.followersCount": "متابع",
    "common.showMore": "عرض المزيد",
    "common.showLess": "عرض أقل",

    // Organizers page
    "organizers.pageTitle": "المنظمون",
    "organizers.subtitle": "ابحث واكتشف منظمي الفعاليات. تصفح حسب المدينة.",
    "organizers.countLabel": "منظمون",
    "organizers.searchPlaceholder": "ابحث عن المنظمين بالاسم أو الفعالية...",
    "organizers.city": "المدينة",
    "organizers.allCities": "جميع المدن",
    "organizers.noResults": "لم يتم العثور على منظمين يطابقون معاييرك",
    "organizers.clearFilters": "مسح الفلاتر",

    // Artists page
    "artists.pageTitle": "الفنانون",
    "artists.subtitle": "ابحث واكتشف الفنانون. تصفح حسب المدينة.",
    "artists.countLabel": "فنانون",
    "artists.searchPlaceholder": "ابحث عن الفنانون بالاسم أو الفعالية...",
    "artists.city": "المدينة",
    "artists.allCities": "جميع المدن",
    "artists.noResults": "لم يتم العثور على فنانون يطابقون معاييرك",
    "artists.clearFilters": "مسح الفلاتر",

    // Festivals page
    "festivals.pageTitle": "المهرجانات",
    "festivals.subtitle": "اكتشف مهرجانات الموسيقى والطعام والثقافة. تصفح حسب المدينة.",
    "festivals.countLabel": "مهرجانات",
    "festivals.searchPlaceholder": "ابحث عن المهرجانات بالاسم أو المكان...",
    "festivals.city": "المدينة",
    "festivals.allCities": "جميع المدن",
    "festivals.noResults": "لم يتم العثور على مهرجانات تطابق معاييرك",
    "festivals.clearFilters": "مسح الفلاتر",

    // Concerts page
    "concerts.pageTitle": "الحفلات",
    "concerts.subtitle": "اكتشف الحفلات والعروض الحية. تصفح حسب المدينة.",
    "concerts.countLabel": "حفلات",
    "concerts.searchPlaceholder": "ابحث عن الحفلات بالفنان أو المكان أو الفعالية...",
    "concerts.city": "المدينة",
    "concerts.allCities": "جميع المدن",
    "concerts.noResults": "لم يتم العثور على حفلات تطابق معاييرك",
    "concerts.clearFilters": "مسح الفلاتر",
  },
  fr: {
    // Navigation
    "nav.events": "Événements",
    "nav.explore": "Explorer",
    "nav.howItWorks": "Comment ça marche",
    "nav.help": "Aide",
    "nav.organizers": "Organisateurs",
    "nav.artists": "Artistes",
    "nav.festivals": "Festivals",
    "nav.concerts": "Concerts",
    "nav.imAnOrganizer": "Je suis organisateur",
"nav.login": "Connexion",
  "nav.signup": "S'inscrire",
  "nav.signOut": "Déconnexion",
  "nav.dashboard": "Tableau de bord",
    "nav.search": "Rechercher des événements, artistes, lieux...",
    
    // Hero
    "hero.title1": "Votre billet pour des",
    "hero.title2": "événements",
    "hero.title3": "inoubliables",
    "hero.subtitle": "Découvrez concerts, vie nocturne, ateliers et plus. Réservez en toute confiance sur tazaker.",
    "hero.exploreEvents": "Explorer les événements",
    "hero.drag": "Glisser",
    "hero.swipe": "Swipe",
    "hero.menuSliderEyebrow": "À la une",
    "hero.menuSliderTagline": "Votre billet pour la musique live, festivals & soirées.",
    "hero.from": "Dès",
    "hero.getTickets": "Billets",
    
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
    "auth.signupFirstNote": "Inscrivez-vous d'abord pour créer un compte, puis connectez-vous.",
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
    "footer.helpCenter": "Centre d'aide",
    "footer.contactUs": "Contactez-nous",
    "footer.reportContent": "Signaler un contenu",
    "footer.refunds": "Remboursements",
    "footer.ourStory": "Notre histoire",
    "footer.termsOfService": "Conditions d'utilisation",
    "footer.privacyPolicy": "Politique de confidentialité",
    "footer.howItWorks": "Comment ça marche",
    "footer.cookiesPolicy": "Politique des cookies",
    
    // Common
    "common.from": "À partir de",
    "common.followersCount": "abonnés",
    "common.showMore": "Voir plus",
    "common.showLess": "Voir moins",

    // Organizers page
    "organizers.pageTitle": "Organisateurs",
    "organizers.subtitle": "Recherchez et découvrez des organisateurs d'événements. Parcourez par ville.",
    "organizers.countLabel": "organisateurs",
    "organizers.searchPlaceholder": "Rechercher des organisateurs par nom ou événement...",
    "organizers.city": "Ville",
    "organizers.allCities": "Toutes les villes",
    "organizers.noResults": "Aucun organisateur trouvé",
    "organizers.clearFilters": "Effacer les filtres",

    // Artists page
    "artists.pageTitle": "Artistes",
    "artists.subtitle": "Recherchez et découvrez des artistes. Parcourez par ville.",
    "artists.countLabel": "artistes",
    "artists.searchPlaceholder": "Rechercher des artistes par nom ou événement...",
    "artists.city": "Ville",
    "artists.allCities": "Toutes les villes",
    "artists.noResults": "Aucun artiste trouvé",
    "artists.clearFilters": "Effacer les filtres",

    // Festivals page
    "festivals.pageTitle": "Festivals",
    "festivals.subtitle": "Découvrez les festivals de musique, gastronomie et culture. Parcourez par ville.",
    "festivals.countLabel": "festivals",
    "festivals.searchPlaceholder": "Rechercher des festivals par nom ou lieu...",
    "festivals.city": "Ville",
    "festivals.allCities": "Toutes les villes",
    "festivals.noResults": "Aucun festival trouvé",
    "festivals.clearFilters": "Effacer les filtres",

    // Concerts page
    "concerts.pageTitle": "Concerts",
    "concerts.subtitle": "Découvrez les concerts et spectacles live. Parcourez par ville.",
    "concerts.countLabel": "concerts",
    "concerts.searchPlaceholder": "Rechercher des concerts par artiste, lieu ou événement...",
    "concerts.city": "Ville",
    "concerts.allCities": "Toutes les villes",
    "concerts.noResults": "Aucun concert trouvé",
    "concerts.clearFilters": "Effacer les filtres",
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
