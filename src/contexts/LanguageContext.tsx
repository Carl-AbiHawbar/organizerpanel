import React, { createContext, useContext, useState, useEffect } from "react";
import { DirectionProvider } from "@radix-ui/react-direction";
import { panelTranslations } from "@/i18n/panel";

type Language = "en" | "ar" | "fr";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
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
    "accountMenu.exploreEvents": "Explore events",
    "accountMenu.myTickets": "My tickets",
    "accountMenu.notifications": "Notifications",
    "accountMenu.profile": "Profile",
    "accountMenu.helpSupport": "Help & support",
    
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
    "section.eventFiltersAria": "Filter upcoming events by type",
    "section.noEventsInFilter": "No upcoming events match this filter.",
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
    "auth.accountAccessSubtitle": "Sign in or create an account to purchase your tickets now!",
    "auth.loginTitle": "Login",
    "auth.signupTitle": "Create account",
    "auth.emailLabel": "Email",
    "auth.firstNamePlaceholder": "First name",
    "auth.lastNamePlaceholder": "Last name",
    "auth.passwordLabel": "Password",
    "auth.phoneLabel": "Phone",
    "auth.countryLabel": "Country",
    "auth.loginCta": "Login",
    "auth.signupCta": "Sign Up",
    "auth.overlayLoginTitle": "Welcome Back!",
    "auth.overlayLoginText": "Log in to view your tickets and event details.",
    "auth.overlaySignupTitle": "Create Your Account",
    "auth.overlaySignupText": "Create your account to access secure ticketing and event updates with tazaker.",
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
    "footer.tazakerSal": "tazaker SAL",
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
    "cookies.heroAlt": "Live event atmosphere — cookies policy",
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
    "privacy.heroAlt": "Crowd and lights — privacy policy",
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

    // Terms of Service (stub — replace with final legal copy when approved)
    "terms.title": "Terms of Service",
    "terms.lastUpdated": "Last updated",
    "terms.heroAlt": "Festival stage energy — terms of service",
    "terms.introTitle": "1. Introduction",
    "terms.intro":
      "These Terms of Service (“Terms”) govern your access to and use of the tazaker website, apps, and related services (“Services”). By using the Services, you agree to these Terms. If you do not agree, do not use the Services.",
    "terms.agreementTitle": "2. Agreement",
    "terms.agreement":
      "You represent that you are legally able to enter into a binding agreement and that your use of the Services complies with applicable law. We may update these Terms from time to time; continued use after changes constitutes acceptance of the revised Terms.",
    "terms.platformTitle": "3. The platform & third parties",
    "terms.platform":
      "tazaker provides a technology platform to discover events and purchase tickets. Event organisers, venues, and artists are independent third parties. Their listings, policies, and conduct are their responsibility. Your contract for attendance is primarily with the organiser as described on each event page.",
    "terms.accountsTitle": "4. Accounts & security",
    "terms.accounts":
      "You must provide accurate registration information and keep your credentials confidential. You are responsible for activity under your account. Notify us promptly of any unauthorised use. We may suspend or terminate accounts that violate these Terms or pose risk to others.",
    "terms.ticketingTitle": "5. Tickets, fees & payments",
    "terms.ticketing":
      "Ticket availability, pricing, refunds, and entry rules are set by organisers and displayed on the event page. Service or processing fees may apply. Payments are processed by payment partners; you agree to their terms where applicable. Chargebacks or fraud may result in cancellation of orders or restricted access.",
    "terms.conductTitle": "6. Acceptable use",
    "terms.conduct":
      "You may not use the Services for unlawful purposes, to harass others, to distribute malware, to scrape or overload our systems without permission, to misrepresent identity, or to circumvent security or access controls. We may remove content and cooperate with authorities when required.",
    "terms.ipTitle": "7. Intellectual property",
    "terms.ip":
      "The Services, branding, and platform content are owned by tazaker or its licensors. Event imagery and descriptions are often provided by organisers. You receive a limited licence to use the Services for personal, non-commercial purposes unless we agree otherwise in writing.",
    "terms.disclaimerTitle": "8. Disclaimers",
    "terms.disclaimer":
      "Events are produced by third parties. We do not guarantee uninterrupted or error-free operation of the Services. To the fullest extent permitted by law, the Services are provided “as is” without warranties of merchantability, fitness for a particular purpose, or non-infringement.",
    "terms.limitationTitle": "9. Limitation of liability",
    "terms.limitation":
      "To the fullest extent permitted by law, tazaker and its affiliates will not be liable for indirect, incidental, special, consequential, or punitive damages, or loss of profits or data, arising from your use of the Services or attendance at events. Our aggregate liability for claims relating to the Services is limited to the greater of amounts you paid to us for the transaction in question or one hundred (100) USD, except where liability cannot be excluded by law.",
    "terms.lawTitle": "10. Governing law",
    "terms.law":
      "These Terms are governed by the laws applicable in the jurisdiction where tazaker operates its business, without regard to conflict-of-law principles, except where mandatory consumer protections in your country apply.",
    "terms.relatedTitle": "11. Related policies",
    "terms.relatedLead": "Please also read our ",
    "terms.relatedMid": " and ",
    "terms.changesTitle": "12. Changes",
    "terms.changes":
      "We may modify these Terms or the Services. Material changes will be indicated by updating the “Last updated” date and, where appropriate, additional notice. Your continued use after changes constitutes acceptance.",
    "terms.contactTitle": "13. Contact",
    "terms.contact": "Questions about these Terms? Reach us via our",
    "terms.contactOr": " or other contact options listed on the site.",
    
    // Common
    "common.from": "From",
    "common.followersCount": "followers",
    "common.showMore": "Show more",
    "common.showLess": "Show less",
    "common.expired": "Expired",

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
    "artists.subtitle": "Search and discover from our artists list: 100+",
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

    // I'm an Organizer landing
    "iamOrganizer.pageTitle": "Host with tazaker",
    "iamOrganizer.heroAlt": "Crowd energy at a live show — host with tazaker",
    "iamOrganizer.intro":
      "Three simple beats to take your event from idea to sold-out room—whether it’s a club night, a festival stage, or a private showcase.",
    "iamOrganizer.patch1Kicker": "01 · Set up",
    "iamOrganizer.patch1Title": "Build your event in one place",
    "iamOrganizer.patch1Body":
      "Add dates, venue, ticket types, and capacity. Keep your lineup and pricing clear so fans know exactly what they’re booking.",
    "iamOrganizer.patch2Kicker": "02 · Reach",
    "iamOrganizer.patch2Title": "Put tickets where your audience already is",
    "iamOrganizer.patch2Body":
      "Share your page, track interest, and sell securely. We handle checkout so you can focus on production and promotion.",
    "iamOrganizer.patch3Kicker": "03 · Grow",
    "iamOrganizer.patch3Title": "See what works, then scale",
    "iamOrganizer.patch3Body":
      "Monitor sales and attendance signals, learn what resonates, and run your next drop with the same trusted flow.",
    "iamOrganizer.ctaButton": "Open organizer login",
    "iamOrganizer.ctaHint": "Already listed an event? Sign in to manage tickets and payouts.",
    "iamOrganizer.ticketStub": "ORG",
    "iamOrganizer.ticketMain": "ACCESS",

    // How it works
    "howItWorks.pageTitle": "How tazaker works",
    "howItWorks.heroAlt": "Live event atmosphere — how tazaker works",
    "howItWorks.intro":
      "Simple, secure ticketing for fans and a clear toolkit for organisers—same brand, one flow from browse to door.",
    "howItWorks.buyersTitle": "For event goers",
    "howItWorks.buyersSubtitle": "Find and book in four steps",
    "howItWorks.buyer1Title": "Browse events",
    "howItWorks.buyer1Desc":
      "Explore concerts, nightlife, workshops, sports, and more—filtered the way you already search the city.",
    "howItWorks.buyer2Title": "Choose tickets",
    "howItWorks.buyer2Desc":
      "Pick your ticket type, quantity, and any seating options the organiser has enabled.",
    "howItWorks.buyer3Title": "Pay securely",
    "howItWorks.buyer3Desc":
      "Checkout uses trusted payment paths; your details stay protected end to end.",
    "howItWorks.buyer4Title": "Get your ticket",
    "howItWorks.buyer4Desc":
      "Receive your digital ticket by email and WhatsApp. Show it at the door and walk in.",
    "howItWorks.organizersTitle": "For organisers",
    "howItWorks.organizersSubtitle": "List, sell, and get paid",
    "howItWorks.org1Title": "Create your account",
    "howItWorks.org1Desc": "Sign up with your organisation profile so buyers know who is behind the event.",
    "howItWorks.org2Title": "Build your event",
    "howItWorks.org2Desc": "Set dates, venue, ticket types, pricing, and capacity in one dashboard.",
    "howItWorks.org3Title": "Sell tickets",
    "howItWorks.org3Desc": "Share your link, track sales in real time, and keep the door list in sync.",
    "howItWorks.org4Title": "Get paid",
    "howItWorks.org4Desc": "Payouts and reporting after the show—see what worked for the next drop.",
    "howItWorks.whyTitle": "Why tazaker",
    "howItWorks.why1Title": "Secure & authentic",
    "howItWorks.why1Desc": "Verified flows and clear policies so fans and venues trust every scan.",
    "howItWorks.why2Title": "Instant delivery",
    "howItWorks.why2Desc": "Digital tickets in your pocket seconds after payment—no printer drama.",
    "howItWorks.why3Title": "Support that shows up",
    "howItWorks.why3Desc": "Help for buyers and organisers when timing matters before doors open.",
    "howItWorks.ctaBrowse": "Browse events",
    "howItWorks.ctaOrganizer": "Open organizer login",

    // Help center
    "help.heroAlt": "Crowd at a live event — help and support",
    "help.pageTitle": "How can we help?",
    "help.pageSubtitle": "Answers to common questions and ways to reach our team.",
    "help.cardEmailTitle": "Email support",
    "help.cardEmailLine": "support@tazaker.com",
    "help.cardEmailHint": "We usually reply within 24 hours.",
    "help.cardChatTitle": "Live chat",
    "help.cardChatLine": "Chat with us",
    "help.cardChatHint": "Available 24/7 where enabled.",
    "help.cardPhoneTitle": "Phone",
    "help.cardPhoneLine": "+961 1 234 567",
    "help.cardPhoneHint": "Mon–Fri, 9am–6pm",
    "help.faqTitle": "Frequently asked questions",
    "help.faq1Q": "How do I purchase tickets?",
    "help.faq1A":
      "Browse events, pick your show, choose ticket type and quantity, then checkout. You will get your digital ticket by email and WhatsApp right after payment.",
    "help.faq2Q": "What payment methods do you accept?",
    "help.faq2A":
      "Major cards, WHISH Money, OMT, and other local providers where available. Transactions use secure encryption.",
    "help.faq3Q": "Can I get a refund for my tickets?",
    "help.faq3A":
      "Refund rules are set by each organizer. Tickets are usually non-refundable unless the event is cancelled or the posted policy allows it—check the event page before you buy.",
    "help.faq4Q": "How do I use my digital ticket?",
    "help.faq4A":
      "Your ticket has a QR or barcode. Show it on your phone at the door; turn brightness up for a quick scan.",
    "help.faq5Q": "I did not receive my ticket. What should I do?",
    "help.faq5A":
      "Check spam first. If it is still missing, contact support with your order reference and we will resend.",
    "help.faq6Q": "Can I transfer my ticket to someone else?",
    "help.faq6A":
      "Transfers depend on the organizer’s policy. Check your ticket or event page, or ask support.",
    "help.faq7Q": "How do I create an event as an organizer?",
    "help.faq7A":
      "Create a vendor account, complete your organization profile, then use Create Event in your dashboard. Add details, ticket types, and publish when ready.",
    "help.faq8Q": "When do organizers receive payouts?",
    "help.faq8A":
      "Typically 3–5 business days after the event. Track status in the vendor dashboard under Payouts.",
    "help.faq9Q": "Is there a fee for selling tickets?",
    "help.faq9A":
      "Yes, a small service fee applies per ticket sold. Rates vary by plan—contact us for details.",
    "help.faq10Q": "How can I contact customer support?",
    "help.faq10A":
      "Use the form below, email support@tazaker.com, or call the number above. We are here to help.",
    "help.formTitle": "Still need help?",
    "help.formSubtitle": "Send a message and we will get back to you as soon as we can.",
    "help.nameLabel": "Name",
    "help.namePh": "Your name",
    "help.emailLabel": "Email",
    "help.emailPh": "your@email.com",
    "help.messageLabel": "Message",
    "help.messagePh": "How can we help?",
    "help.submitCta": "Send message",
    "help.toastTitle": "Message sent",
    "help.toastDesc": "We will get back to you within 24 hours.",

    "pageContact.heroAlt": "Crowd lights at a live event — contact tazaker",
    "pageContact.subtitle": "Orders, events, or partnerships — we read every message.",
    "pageContact.intro":
      "Whether you are holding a ticket, hosting a night, or just curious about the platform, the fastest path is email or WhatsApp. The form below is mirrored for anything you would rather send in one place.",
    "pageContact.cardEmailTitle": "Email us",
    "pageContact.cardEmailHint": "Best for order IDs, screenshots, and follow-ups.",
    "pageContact.cardHelpTitle": "Help center",
    "pageContact.cardHelpHint": "FAQs, tickets, and checkout — start here.",
    "pageContact.cardWaTitle": "WhatsApp",
    "pageContact.cardWaHint": "Quick questions when you are on the move.",
    "pageContact.waUnavailable": "WhatsApp is not configured for this build — use email or the form.",
    "pageContact.formTitle": "Send a note",
    "pageContact.formHint": "We usually reply within one business day.",
    "pageContact.nameLabel": "Name",
    "pageContact.namePh": "Your name",
    "pageContact.emailLabel": "Email",
    "pageContact.emailPh": "you@example.com",
    "pageContact.messageLabel": "Message",
    "pageContact.messagePh": "How can we help?",
    "pageContact.submit": "Send message",
    "pageContact.toastTitle": "Message received",
    "pageContact.toastDesc": "Thanks — we will get back to you soon.",

    "pageReport.heroAlt": "Festival stage lighting — report content",
    "pageReport.subtitle": "Flag listings, media, or behaviour that breaks trust.",
    "pageReport.intro":
      "We take misrepresentation, copied artwork, and unsafe behaviour seriously. Your report helps organisers and buyers stay protected. Add as much detail as you can — URLs and timestamps speed things up.",
    "pageReport.checklistTitle": "Before you submit",
    "pageReport.check1": "Copy the exact page URL (event, artist, or organizer profile).",
    "pageReport.check2": "If it is about a payment, include your order email or reference if you have one.",
    "pageReport.check3": "For urgent safety issues, mention it clearly in the description.",
    "pageReport.formTitle": "Report form",
    "pageReport.urlLabel": "Link to the content (optional)",
    "pageReport.urlPh": "https://…",
    "pageReport.reasonLabel": "What is going on?",
    "pageReport.reasonPlaceholder": "Choose a category",
    "pageReport.reasonScam": "Scam / fake tickets / misleading listing",
    "pageReport.reasonIp": "Copyright or branding misuse",
    "pageReport.reasonSafety": "Harassment, hate, or unsafe content",
    "pageReport.reasonOther": "Something else",
    "pageReport.detailsLabel": "Details",
    "pageReport.detailsPh": "Describe what you saw and why it should be reviewed.",
    "pageReport.submit": "Submit report",
    "pageReport.toastTitle": "Report logged",
    "pageReport.toastDesc": "Thank you. Our team will review and act where needed.",

    "pageRefund.heroAlt": "Concert crowd — refunds information",
    "pageRefund.subtitle": "How refunds work when plans change.",
    "pageRefund.intro":
      "Ticket rules are set by the event organiser. tazaker processes payments securely and helps route legitimate refund cases when policies allow — especially for cancellations or major changes announced by the organiser.",
    "pageRefund.orgTitle": "Organiser policy comes first",
    "pageRefund.orgBody":
      "Each event page should state whether tickets are refundable, exchangeable, or final sale. When in doubt, check that page before you buy — it is the contract between you and the organiser.",
    "pageRefund.cancelTitle": "If the event is cancelled",
    "pageRefund.cancelBody":
      "When an event is officially cancelled or materially changed (postponement with automatic refund window, etc.), we work with the organiser to align payouts and customer communication. You will get email updates on eligible refunds.",
    "pageRefund.timelineTitle": "What usually happens",
    "pageRefund.step1": "You contact us or the organiser with your order reference and the reason.",
    "pageRefund.step2": "We verify the event status and the organiser’s published policy.",
    "pageRefund.step3": "If approved, refunds are returned to the original payment method when possible; timing depends on banks and providers.",
    "pageRefund.footerNote": "Nothing here overrides the specific terms shown on your event — always keep your confirmation email.",

    "pageStory.heroAlt": "Live show atmosphere — our story",
    "pageStory.subtitle": "Built for nights that run late and crowds that feel everything.",
    "pageStory.kicker1": "Origin",
    "pageStory.ch1Title": "From line-ups on phones to tickets in pockets",
    "pageStory.ch1Body":
      "tazaker started as a frustration with scattered links, sketchy DMs, and last-minute chaos. We wanted one trustworthy place to discover what is happening, who is behind it, and to walk in with a real ticket — not a screenshot debate at the door.",
    "pageStory.kicker2": "Today",
    "pageStory.ch2Title": "A home for organisers and fans",
    "pageStory.ch2Body":
      "We blend editorial-feeling discovery with the boring-but-critical stuff: secure checkout, clear policies, and tools for organisers to tell their story properly. Every page should feel like the venue — intentional lighting, honest copy, no clutter.",
    "pageStory.quote": "If the night is good, nobody should be thinking about software. We are here for the moment before and the memory after.",
    "pageStory.ch3Title": "Still writing the next chapter",
    "pageStory.ch3Body":
      "More cities, stranger formats, wilder stages — we are growing with the scene. If you live for live, you are already part of the story.",
    "pageStory.ctaEvents": "Browse events",
    "pageStory.ctaOrganizer": "Host with us",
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
    "accountMenu.exploreEvents": "استكشف الفعاليات",
    "accountMenu.myTickets": "تذاكري",
    "accountMenu.notifications": "الإشعارات",
    "accountMenu.profile": "الملف الشخصي",
    "accountMenu.helpSupport": "المساعدة والدعم",
    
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
    "section.eventFiltersAria": "تصفية الفعاليات القادمة حسب النوع",
    "section.noEventsInFilter": "لا توجد فعاليات قادمة تطابق هذا التصفية.",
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
    "auth.firstNamePlaceholder": "الاسم الأول",
    "auth.lastNamePlaceholder": "اسم العائلة",
    "auth.passwordLabel": "كلمة المرور",
    "auth.phoneLabel": "رقم الهاتف",
    "auth.countryLabel": "الدولة",
    "auth.loginCta": "تسجيل الدخول",
    "auth.signupCta": "إنشاء حساب",
    "auth.overlayLoginTitle": "مرحبًا بعودتك!",
    "auth.overlayLoginText": "سجّل الدخول لعرض تذاكرك وتفاصيل الفعاليات.",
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
    "footer.tazakerSal": "tazaker SAL",
    "footer.helpCenter": "مركز المساعدة",
    "footer.contactUs": "اتصل بنا",
    "footer.reportContent": "الإبلاغ عن محتوى",
    "footer.refunds": "الاستردادات",
    "footer.ourStory": "قصتنا",
    "footer.termsOfService": "شروط الخدمة",
    "footer.privacyPolicy": "سياسة الخصوصية",
    "footer.howItWorks": "كيف يعمل",
    "footer.cookiesPolicy": "سياسة ملفات تعريف الارتباط",

    // Terms of Service (مسودة — استبدل بالنص القانوني النهائي عند الاعتماد)
    "terms.title": "شروط الخدمة",
    "terms.lastUpdated": "آخر تحديث",
    "terms.heroAlt": "طاقة مسرح مهرجان — شروط الخدمة",
    "terms.introTitle": "١. مقدمة",
    "terms.intro":
      "تنظّم شروط الخدمة هذه («الشروط») وصولك إلى موقع تذاكر وتطبيقاتها والخدمات ذات الصلة («الخدمات»). باستخدام الخدمات فإنك توافق على هذه الشروط. إن لم توافق، فلا تستخدم الخدمات.",
    "terms.agreementTitle": "٢. الموافقة",
    "terms.agreement":
      "تقرّ بأنك مؤهل قانونيًا لإبرام اتفاق ملزم وأن استخدامك للخدمات يتوافق مع القوانين المعمول بها. قد نحدّث الشروط من وقت لآخر؛ استمرار الاستخدام بعد التغيير يعني قبول الشروط المعدّلة.",
    "terms.platformTitle": "٣. المنصة والأطراف الثالثة",
    "terms.platform":
      "توفر تذاكر منصة تقنية لاكتشاف الفعاليات وشراء التذاكر. منظمو الفعاليات والأماكن والفنانون أطراف مستقلة. مسؤولية قوائمهم وسياساتهم وسلوكهم عليهم. عقد الحضور يكون أساسًا مع المنظم كما هو موضح في صفحة كل فعالية.",
    "terms.accountsTitle": "٤. الحسابات والأمان",
    "terms.accounts":
      "يجب تقديم معلومات تسجيل دقيقة والحفاظ على سرية بيانات الدخول. أنت مسؤول عن النشاط تحت حسابك. أبلغنا فورًا عن أي استخدام غير مصرح به. قد نعلق أو ننهي الحسابات التي تخالف الشروط أو تشكل خطرًا على الآخرين.",
    "terms.ticketingTitle": "٥. التذاكر والرسوم والمدفوعات",
    "terms.ticketing":
      "توفر التذاكر والأسعار والاسترداد وقواعد الدخول يحددها المنظمون وتُعرض في صفحة الفعالية. قد تُطبَّق رسوم خدمة أو معالجة. تُعالَج المدفوعات عبر شركاء دفع؛ توافق على شروطهم حيث تنطبق. قد تؤدي الاستردادات الاحتيالية أو الاحتيال إلى إلغاء الطلبات أو تقييد الوصول.",
    "terms.conductTitle": "٦. الاستخدام المقبول",
    "terms.conduct":
      "لا يجوز استخدام الخدمات لأغراض غير قانونية أو مضايقة الآخرين أو توزيع برمجيات ضارة أو استخراج البيانات أو إرهاق أنظمتنا دون إذن أو انتحال هوية أو التحايل على الأمان أو ضوابط الوصول. قد نزيل المحتوى ونتعاون مع الجهات عند الاقتضاء.",
    "terms.ipTitle": "٧. الملكية الفكرية",
    "terms.ip":
      "الخدمات والهوية التجارية ومحتوى المنصة مملوكة لتذاكر أو لمرخصيها. غالبًا ما يقدم المنظمون صورًا ووصفًا للفعاليات. تحصل على ترخيص محدود لاستخدام الخدمات لأغراض شخصية غير تجارية ما لم نتفق كتابيًا بخلاف ذلك.",
    "terms.disclaimerTitle": "٨. إخلاء المسؤولية",
    "terms.disclaimer":
      "الفعاليات ينتجها أطراف ثالثة. لا نضمن تشغيل الخدمات دون انقطاع أو خالٍ من الأخطاء. إلى أقصى حد يسمح به القانون، تُقدَّم الخدمات «كما هي» دون ضمانات للتسويق أو الملاءمة لغرض معين أو عدم الانتهاك.",
    "terms.limitationTitle": "٩. حدود المسؤولية",
    "terms.limitation":
      "إلى أقصى حد يسمح به القانون، لن تكون تذاكر والشركات التابعة لها مسؤولة عن أضرار غير مباشرة أو عرضية أو خاصة أو تبعية أو عقابية، أو فقدان أرباح أو بيانات، ناشئة عن استخدامك للخدمات أو حضور الفعاليات. إجمالي مسؤوليتنا عن المطالبات المتعلقة بالخدمات محدود بأكبر ما دفعته لنا مقابل المعاملة المعنية أو مائة (١٠٠) دولار أمريكي، ما لم يُستثنَ ذلك بموجب القانون.",
    "terms.lawTitle": "١٠. القانون الحاكم",
    "terms.law":
      "تخضع هذه الشروط لقوانين الاختصاص الذي تعمل فيه تذاكر، دون مراعاة تعارض القوانين، باستثناء الحماية الإلزامية للمستهلك في بلدك حيث تنطبق.",
    "terms.relatedTitle": "١١. سياسات ذات صلة",
    "terms.relatedLead": "اطلع أيضًا على ",
    "terms.relatedMid": " و",
    "terms.changesTitle": "١٢. التغييرات",
    "terms.changes":
      "قد نعدّل هذه الشروط أو الخدمات. التغييرات الجوهرية تُبيَّن بتحديث تاريخ «آخر تحديث» وعند الاقتضاء بإشعار إضافي. استمرار الاستخدام بعد التغيير يعني القبول.",
    "terms.contactTitle": "١٣. التواصل",
    "terms.contact": "أسئلة حول هذه الشروط؟ تواصل عبر",
    "terms.contactOr": " أو خيارات الاتصال الأخرى على الموقع.",
    
    // Common
    "common.from": "من",
    "common.followersCount": "متابع",
    "common.showMore": "عرض المزيد",
    "common.showLess": "عرض أقل",
    "common.expired": "منتهية",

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
    "artists.subtitle": "ابحث واكتشف من قائمة الفنانين لدينا: 100+",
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

    // I'm an Organizer landing
    "iamOrganizer.pageTitle": "استضف مع تذاكر",
    "iamOrganizer.heroAlt": "طاقة الجمهور في عرض مباشر — استضف مع تذاكر",
    "iamOrganizer.intro":
      "ثلاث خطوات بسيطة لتحويل فكرتك إلى قاعة ممتلئة—ليلة نادي، مهرجان، أو عرض خاص.",
    "iamOrganizer.patch1Kicker": "١ · الإعداد",
    "iamOrganizer.patch1Title": "ابنِ فعاليتك في مكان واحد",
    "iamOrganizer.patch1Body":
      "أضف التواريخ والمكان وأنواع التذاكر والسعة. اجعل البرنامج والأسعار واضحة ليعرف الجمهور ماذا يحجز.",
    "iamOrganizer.patch2Kicker": "٢ · الوصول",
    "iamOrganizer.patch2Title": "ضع التذاكر حيث جمهورك موجود",
    "iamOrganizer.patch2Body":
      "شارك صفحتك، تابع الاهتمام، وبِعْ بأمان. نتولى الدفع بينما تركز على الإنتاج والترويج.",
    "iamOrganizer.patch3Kicker": "٣ · النمو",
    "iamOrganizer.patch3Title": "اعرف ما ينجح ثم وسّع",
    "iamOrganizer.patch3Body":
      "راقب المبيعات وإشارات الحضور، تعلّم ما يلقى صدى، ونفّذ دورتك القادمة بنفس التدفق الموثوق.",
    "iamOrganizer.ctaButton": "دخول المنظمين",
    "iamOrganizer.ctaHint": "أدرجت فعالية من قبل؟ سجّل الدخول لإدارة التذاكر والمدفوعات.",
    "iamOrganizer.ticketStub": "منظم",
    "iamOrganizer.ticketMain": "دخول",

    // How it works
    "howItWorks.pageTitle": "كيف يعمل تذاكر",
    "howItWorks.heroAlt": "أجواء حدث مباشر — كيف يعمل تذاكر",
    "howItWorks.intro":
      "تذاكر بسيطة وآمنة للجمهور وأدوات واضحة للمنظمين—نفس الهوية، من التصفح إلى الباب.",
    "howItWorks.buyersTitle": "لحضور الفعاليات",
    "howItWorks.buyersSubtitle": "احجز في أربع خطوات",
    "howItWorks.buyer1Title": "تصفح الفعاليات",
    "howItWorks.buyer1Desc": "اكتشف الحفلات والنوادي وورش العمل والرياضة والمزيد—بفلاتر تناسب طريقة بحثك.",
    "howItWorks.buyer2Title": "اختر التذاكر",
    "howItWorks.buyer2Desc": "حدد نوع التذكرة والكمية وأي خيارات جلوس يفعّلها المنظم.",
    "howItWorks.buyer3Title": "ادفع بأمان",
    "howItWorks.buyer3Desc": "الدفع عبر مسارات موثوقة؛ بياناتك محمية من البداية للنهاية.",
    "howItWorks.buyer4Title": "استلم تذكرتك",
    "howItWorks.buyer4Desc": "تصلك التذكرة الرقمية بالبريد وواتساب. اعرضها عند المدخل.",
    "howItWorks.organizersTitle": "للمنظمين",
    "howItWorks.organizersSubtitle": "اعرض، بِعْ، واستلم",
    "howItWorks.org1Title": "أنشئ حسابك",
    "howItWorks.org1Desc": "سجّل مع ملف منظمتك ليعرف الجمهور من وراء الفعالية.",
    "howItWorks.org2Title": "ابنِ فعاليتك",
    "howItWorks.org2Desc": "حدد التواريخ والمكان وأنواع التذاكر والأسعار والسعة من لوحة واحدة.",
    "howItWorks.org3Title": "بِعْ التذاكر",
    "howItWorks.org3Desc": "شارك الرابط، تابع المبيعات لحظيًا، ووافق قائمة الباب.",
    "howItWorks.org4Title": "استلم مستحقاتك",
    "howItWorks.org4Desc": "مدفوعات وتقارير بعد العرض—اعرف ما نجح للدورة القادمة.",
    "howItWorks.whyTitle": "لماذا تذاكر",
    "howItWorks.why1Title": "آمنة وموثوقة",
    "howItWorks.why1Desc": "تدفقات موثقة وسياسات واضحة حتى يثق الجمهور والقاعات بكل مسح.",
    "howItWorks.why2Title": "تسليم فوري",
    "howItWorks.why2Desc": "تذاكر رقمية في جيبك بعد الدفع مباشرة—بلا طابعة.",
    "howItWorks.why3Title": "دعم يظهر",
    "howItWorks.why3Desc": "مساعدة للمشترين والمنظمين عندما يهم التوقيت قبل فتح الأبواب.",
    "howItWorks.ctaBrowse": "تصفح الفعاليات",
    "howItWorks.ctaOrganizer": "دخول المنظمين",

    "help.heroAlt": "جمهور في حدث مباشر — المساعدة والدعم",
    "help.pageTitle": "كيف نساعدك؟",
    "help.pageSubtitle": "إجابات لأسئلة شائعة وطرق للتواصل مع فريقنا.",
    "help.cardEmailTitle": "دعم البريد",
    "help.cardEmailLine": "support@tazaker.com",
    "help.cardEmailHint": "نرد عادة خلال ٢٤ ساعة.",
    "help.cardChatTitle": "دردشة مباشرة",
    "help.cardChatLine": "تحدث معنا",
    "help.cardChatHint": "متاح ٢٤/٧ حيث يُفعّل.",
    "help.cardPhoneTitle": "هاتف",
    "help.cardPhoneLine": "+961 1 234 567",
    "help.cardPhoneHint": "الإثنين–الجمعة، ٩ص–٦م",
    "help.faqTitle": "أسئلة شائعة",
    "help.faq1Q": "كيف أشتري تذاكر؟",
    "help.faq1A":
      "تصفح الفعاليات، اختر العرض، نوع التذكرة والكمية، ثم الدفع. تصلك التذكرة الرقمية بالبريد وواتساب فور الدفع.",
    "help.faq2Q": "ما وسائل الدفع؟",
    "help.faq2A": "بطاقات رئيسية، ويش، OMT، ومزودون محليون حيث يتوفر. المعاملات مشفرة.",
    "help.faq3Q": "هل يمكن استرداد التذكرة؟",
    "help.faq3A": "القواعد من المنظم. عادة غير قابلة للاسترداد إلا عند الإلغاء أو حسب السياسة المعروضة—راجع صفحة الفعالية.",
    "help.faq4Q": "كيف أستخدم التذكرة الرقمية؟",
    "help.faq4A": "تحتوي QR أو باركود. اعرضها من الهاتف عند المدخل مع سطوع مناسب.",
    "help.faq5Q": "لم أستلم التذكرة؟",
    "help.faq5A": "تحقق من الرسائل غير المرغوبة. ثم راسلنا برقم الطلب لإعادة الإرسال.",
    "help.faq6Q": "هل أنقل التذكرة لشخص آخر؟",
    "help.faq6A": "يعتمد على سياسة المنظم. راجع التذكرة أو تواصل مع الدعم.",
    "help.faq7Q": "كيف أنشئ فعالية كمنظم؟",
    "help.faq7A": "أنشئ حساب بائع، أكمل الملف، ثم «إنشاء فعالية» من لوحة التحكم وأضف التفاصيل وانشر.",
    "help.faq8Q": "متى يستلم المنظم المدفوعات؟",
    "help.faq8A": "عادة ٣–٥ أيام عمل بعد الفعالية. تابع من لوحة المنظم.",
    "help.faq9Q": "هل توجد رسوم للبيع؟",
    "help.faq9A": "نعم، رسوم خدمة صغيرة لكل تذكرة. التفاصيل حسب الخطة—راسلنا.",
    "help.faq10Q": "كيف أتواصل مع الدعم؟",
    "help.faq10A": "استخدم النموذج أدناه أو البريد أو الهاتف.",
    "help.formTitle": "ما زلت بحاجة لمساعدة؟",
    "help.formSubtitle": "أرسل رسالة وسنعود إليك قريبًا.",
    "help.nameLabel": "الاسم",
    "help.namePh": "اسمك",
    "help.emailLabel": "البريد",
    "help.emailPh": "you@email.com",
    "help.messageLabel": "الرسالة",
    "help.messagePh": "كيف نساعدك؟",
    "help.submitCta": "إرسال",
    "help.toastTitle": "تم الإرسال",
    "help.toastDesc": "سنعود إليك خلال ٢٤ ساعة.",

    "pageContact.heroAlt": "إضاءة حشد في حدث مباشر — اتصل بتذاكر",
    "pageContact.subtitle": "طلبات، فعاليات، أو شراكات — نقرأ كل رسالة.",
    "pageContact.intro":
      "سواء كنت تحمل تذكرة أو تستضيف ليلة أو فضولي حول المنصة، أسرع طريق عبر البريد أو واتساب. النموذج أدناه لكل ما تفضّل إرساله في مكان واحد.",
    "pageContact.cardEmailTitle": "راسلنا بالبريد",
    "pageContact.cardEmailHint": "الأفضل لرقم الطلب ولقطات الشاشة.",
    "pageContact.cardHelpTitle": "مركز المساعدة",
    "pageContact.cardHelpHint": "أسئلة شائعة والدفع — ابدأ هنا.",
    "pageContact.cardWaTitle": "واتساب",
    "pageContact.cardWaHint": "أسئلة سريعة وأنت في الطريق.",
    "pageContact.waUnavailable": "واتساب غير مُعد في هذا الإصدار — استخدم البريد أو النموذج.",
    "pageContact.formTitle": "أرسل رسالة",
    "pageContact.formHint": "نرد عادة خلال يوم عمل.",
    "pageContact.nameLabel": "الاسم",
    "pageContact.namePh": "اسمك",
    "pageContact.emailLabel": "البريد",
    "pageContact.emailPh": "you@example.com",
    "pageContact.messageLabel": "الرسالة",
    "pageContact.messagePh": "كيف نساعدك؟",
    "pageContact.submit": "إرسال",
    "pageContact.toastTitle": "تم الاستلام",
    "pageContact.toastDesc": "شكرًا — سنعود إليك قريبًا.",

    "pageReport.heroAlt": "إضاءة مسرح مهرجان — الإبلاغ عن محتوى",
    "pageReport.subtitle": "أبلغ عن قوائم أو وسائط أو سلوك يكسر الثقة.",
    "pageReport.intro":
      "نتعامل بجدية مع التضليل ونسخ الأعمال الفنية والسلوك غير الآمن. تقريرك يحمي المنظمين والمشترين. أضف تفاصيل قدر الإمكان — الروابط والوقت يسرّعان المعالجة.",
    "pageReport.checklistTitle": "قبل الإرسال",
    "pageReport.check1": "انسخ رابط الصفحة بالضبط (فعالية، فنان، أو ملف منظم).",
    "pageReport.check2": "إن كان الأمر يتعلق بالدفع، أرفق بريد الطلب أو المرجع إن وُجد.",
    "pageReport.check3": "للمسائل الأمنية العاجلة، اذكر ذلك بوضوح في الوصف.",
    "pageReport.formTitle": "نموذج البلاغ",
    "pageReport.urlLabel": "رابط المحتوى (اختياري)",
    "pageReport.urlPh": "https://…",
    "pageReport.reasonLabel": "ما المشكلة؟",
    "pageReport.reasonPlaceholder": "اختر فئة",
    "pageReport.reasonScam": "احتيال / تذاكر مزيفة / listing مضلل",
    "pageReport.reasonIp": "انتهاك حقوق نسخ أو علامة",
    "pageReport.reasonSafety": "تحرش أو كراهية أو محتوى غير آمن",
    "pageReport.reasonOther": "شيء آخر",
    "pageReport.detailsLabel": "التفاصيل",
    "pageReport.detailsPh": "صف ما رأيته ولماذا يجب المراجعة.",
    "pageReport.submit": "إرسال البلاغ",
    "pageReport.toastTitle": "تم تسجيل البلاغ",
    "pageReport.toastDesc": "شكرًا. سيراجع الفريق ويتخذ الإجراء عند الحاجة.",

    "pageRefund.heroAlt": "جمهور حفل — معلومات الاسترداد",
    "pageRefund.subtitle": "كيف تعمل الاستردادات عند تغيّر الخطط.",
    "pageRefund.intro":
      "قواعد التذاكر يحددها منظم الفعالية. تذاكر تعالج المدفوعات بأمان وتساعد في حالات الاسترداد المشروعة عند السماح بالسياسة — خاصة عند الإلغاء أو تغييرات كبيرة يعلنها المنظم.",
    "pageRefund.orgTitle": "سياسة المنظم أولًا",
    "pageRefund.orgBody":
      "يجب أن توضح صفحة كل فعالية إن كانت التذاكر قابلة للاسترداد أو الاستبدال أو بيع نهائي. عند الشك، راجع الصفحة قبل الشراء — هي العقد بينك وبين المنظم.",
    "pageRefund.cancelTitle": "عند إلغاء الفعالية",
    "pageRefund.cancelBody":
      "عند الإلغاء الرسمي أو تغيير جوهري (تأجيل مع نافذة استرداد، إلخ)، نعمل مع المنظم لمواءمة المدفوعات والتواصل. ستصلك تحديثات بالبريد للاسترداد المستحق.",
    "pageRefund.timelineTitle": "ما يحدث عادة",
    "pageRefund.step1": "تتواصل معنا أو مع المنظم مع مرجع الطلب والسبب.",
    "pageRefund.step2": "نتحقق من حالة الفعالية وسياسة المنظم المنشورة.",
    "pageRefund.step3": "إن وُافق، يُعاد المبلغ لوسيلة الدفع الأصلية عند الإمكان؛ التوقيت يعتمد على البنوك والمزودين.",
    "pageRefund.footerNote": "لا يُلغي هذا الشروط الخاصة بفعاليتك — احتفظ ببريد التأكيد.",

    "pageStory.heroAlt": "أجواء عرض مباشر — قصتنا",
    "pageStory.subtitle": "صُمم لليالي الطويلة والجمهور الذي يشعر بكل شيء.",
    "pageStory.kicker1": "البداية",
    "pageStory.ch1Title": "من قوائم على الهاتف إلى تذاكر في الجيب",
    "pageStory.ch1Body":
      "بدأت تذاكر كإزعاج من روابط مبعثرة ورسائل مشبوهة وفوضى اللحظة الأخيرة. أردنا مكانًا موثوقًا واحدًا لاكتشاف ما يحدث، من وراءه، والدخول بتذكرة حقيقية — لا جدل لقطة شاشة عند الباب.",
    "pageStory.kicker2": "اليوم",
    "pageStory.ch2Title": "بيت للمنظمين والجمهور",
    "pageStory.ch2Body":
      "نمزج اكتشافًا يشعرك بالتحرير مع الأساسيات: دفع آمن، سياسات واضحة، وأدوات للمنظمين لرواية قصتهم. كل صفحة يجب أن تشعرك كالقاعة — إضاءة مقصودة، نص صادق، بلا فوضى.",
    "pageStory.quote": "إن كانت الليلة جميلة، لا يفكر أحد بالبرمجيات. نحن هنا للحظة قبل وبعد الذكرى.",
    "pageStory.ch3Title": "ما زلنا نكتب الفصل التالي",
    "pageStory.ch3Body":
      "مدن أكثر، أشكال أغرب، مسارح أجمل — ننمو مع المشهد. إن عشت من أجل الحي، فأنت جزء من القصة.",
    "pageStory.ctaEvents": "تصفح الفعاليات",
    "pageStory.ctaOrganizer": "استضف معنا",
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
    "accountMenu.exploreEvents": "Explorer les événements",
    "accountMenu.myTickets": "Mes billets",
    "accountMenu.notifications": "Notifications",
    "accountMenu.profile": "Profil",
    "accountMenu.helpSupport": "Aide et support",
    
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
    "section.eventFiltersAria": "Filtrer les événements à venir par type",
    "section.noEventsInFilter": "Aucun événement à venir ne correspond à ce filtre.",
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
    "auth.firstNamePlaceholder": "Prénom",
    "auth.lastNamePlaceholder": "Nom",
    "auth.passwordLabel": "Mot de passe",
    "auth.phoneLabel": "Téléphone",
    "auth.countryLabel": "Pays",
    "auth.loginCta": "Connexion",
    "auth.signupCta": "S'inscrire",
    "auth.overlayLoginTitle": "Content de vous revoir !",
    "auth.overlayLoginText": "Connectez-vous pour voir vos billets et les détails des événements.",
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
    "footer.tazakerSal": "tazaker SAL",
    "footer.helpCenter": "Centre d'aide",
    "footer.contactUs": "Contactez-nous",
    "footer.reportContent": "Signaler un contenu",
    "footer.refunds": "Remboursements",
    "footer.ourStory": "Notre histoire",
    "footer.termsOfService": "Conditions d'utilisation",
    "footer.privacyPolicy": "Politique de confidentialité",
    "footer.howItWorks": "Comment ça marche",
    "footer.cookiesPolicy": "Politique des cookies",

    // Terms of Service (ébauche — remplacer par le texte juridique final une fois approuvé)
    "terms.title": "Conditions d'utilisation",
    "terms.lastUpdated": "Dernière mise à jour",
    "terms.heroAlt": "Énergie de scène — conditions d'utilisation",
    "terms.introTitle": "1. Introduction",
    "terms.intro":
      "Les présentes conditions d’utilisation (« Conditions ») régissent votre accès et votre utilisation du site, des applications et des services associés de tazaker (« Services »). En utilisant les Services, vous acceptez ces Conditions. Si vous n’acceptez pas, n’utilisez pas les Services.",
    "terms.agreementTitle": "2. Accord",
    "terms.agreement":
      "Vous déclarez pouvoir conclure un accord juridiquement contraignant et que votre utilisation des Services respecte la loi applicable. Nous pouvons mettre à jour ces Conditions ; l’utilisation continue après modification vaut acceptation des Conditions révisées.",
    "terms.platformTitle": "3. La plateforme & les tiers",
    "terms.platform":
      "tazaker fournit une plateforme technologique pour découvrir des événements et acheter des billets. Organisateurs, lieux et artistes sont des tiers indépendants. Leurs annonces, politiques et comportements relèvent de leur responsabilité. Votre contrat de participation est principalement avec l’organisateur tel qu’indiqué sur chaque page d’événement.",
    "terms.accountsTitle": "4. Comptes & sécurité",
    "terms.accounts":
      "Vous devez fournir des informations d’inscription exactes et garder vos identifiants confidentiels. Vous êtes responsable de l’activité sous votre compte. Informez-nous rapidement de toute utilisation non autorisée. Nous pouvons suspendre ou résilier les comptes qui violent ces Conditions ou présentent un risque pour autrui.",
    "terms.ticketingTitle": "5. Billets, frais & paiements",
    "terms.ticketing":
      "Disponibilité, tarifs, remboursements et règles d’accès sont fixés par les organisateurs et affichés sur la page d’événement. Des frais de service ou de traitement peuvent s’appliquer. Les paiements sont traités par des partenaires ; vous acceptez leurs conditions le cas échéant. Rétrofacturations ou fraude peuvent entraîner l’annulation de commandes ou une restriction d’accès.",
    "terms.conductTitle": "6. Utilisation acceptable",
    "terms.conduct":
      "Il est interdit d’utiliser les Services à des fins illégales, pour harceler autrui, distribuer des logiciels malveillants, extraire des données ou surcharger nos systèmes sans autorisation, usurper une identité ou contourner la sécurité ou les contrôles d’accès. Nous pouvons retirer du contenu et coopérer avec les autorités si nécessaire.",
    "terms.ipTitle": "7. Propriété intellectuelle",
    "terms.ip":
      "Les Services, la marque et le contenu de la plateforme appartiennent à tazaker ou à ses concédants. Visuels et descriptions d’événements sont souvent fournis par les organisateurs. Vous bénéficiez d’une licence limitée pour un usage personnel et non commercial sauf accord écrit contraire.",
    "terms.disclaimerTitle": "8. Avertissements",
    "terms.disclaimer":
      "Les événements sont produits par des tiers. Nous ne garantissons pas un fonctionnement ininterrompu ou sans erreur des Services. Dans toute la mesure permise par la loi, les Services sont fournis « en l’état », sans garantie de qualité marchande, d’adéquation à un usage particulier ou de non-violation.",
    "terms.limitationTitle": "9. Limitation de responsabilité",
    "terms.limitation":
      "Dans toute la mesure permise par la loi, tazaker et ses affiliés ne seront pas responsables des dommages indirects, accessoires, spéciaux, consécutifs ou punitifs, ni de la perte de profits ou de données, liés à votre utilisation des Services ou à votre participation à des événements. Notre responsabilité globale pour les réclamations liées aux Services est limitée au plus élevé entre le montant que vous nous avez payé pour la transaction concernée et cent (100) USD, sauf exclusion impossible par la loi.",
    "terms.lawTitle": "10. Droit applicable",
    "terms.law":
      "Ces Conditions sont régies par les lois du ressort où tazaker exerce son activité, sans égard aux principes de conflits de lois, sous réserve des protections impératives des consommateurs dans votre pays le cas échéant.",
    "terms.relatedTitle": "11. Politiques connexes",
    "terms.relatedLead": "Consultez également la ",
    "terms.relatedMid": " et la ",
    "terms.changesTitle": "12. Modifications",
    "terms.changes":
      "Nous pouvons modifier ces Conditions ou les Services. Les changements importants seront indiqués en mettant à jour la date « Dernière mise à jour » et, le cas échéant, par un avis supplémentaire. L’utilisation continue après modification vaut acceptation.",
    "terms.contactTitle": "13. Contact",
    "terms.contact": "Questions sur ces Conditions ? Écrivez-nous via notre",
    "terms.contactOr": " ou les autres coordonnées sur le site.",
    
    // Common
    "common.from": "À partir de",
    "common.followersCount": "abonnés",
    "common.showMore": "Voir plus",
    "common.showLess": "Voir moins",
    "common.expired": "Expiré",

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
    "artists.subtitle": "Recherchez et découvrez dans notre liste d'artistes : 100+",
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

    // I'm an Organizer landing
    "iamOrganizer.pageTitle": "Organisez avec tazaker",
    "iamOrganizer.heroAlt": "Énergie du public — organiser avec tazaker",
    "iamOrganizer.intro":
      "Trois repères simples pour passer de l’idée à la salle pleine—soirée club, festival ou showcase privé.",
    "iamOrganizer.patch1Kicker": "01 · Préparer",
    "iamOrganizer.patch1Title": "Créez votre événement au même endroit",
    "iamOrganizer.patch1Body":
      "Dates, lieu, types de billets et capacité. Une ligne claire sur la programmation et les tarifs pour que le public sache ce qu’il réserve.",
    "iamOrganizer.patch2Kicker": "02 · Toucher",
    "iamOrganizer.patch2Title": "Mettez les billets là où est votre public",
    "iamOrganizer.patch2Body":
      "Partagez votre page, suivez l’intérêt et vendez en toute sécurité. Nous gérons le paiement pendant que vous produisez et promouvez.",
    "iamOrganizer.patch3Kicker": "03 · Grandir",
    "iamOrganizer.patch3Title": "Voyez ce qui marche, puis scalez",
    "iamOrganizer.patch3Body":
      "Suivez les ventes et les signaux de fréquentation, apprenez ce qui résonne, et enchaînez avec le même parcours fiable.",
    "iamOrganizer.ctaButton": "Connexion organisateur",
    "iamOrganizer.ctaHint": "Déjà un événement listé ? Connectez-vous pour gérer billets et versements.",
    "iamOrganizer.ticketStub": "ORG",
    "iamOrganizer.ticketMain": "ACCÈS",

    // How it works
    "howItWorks.pageTitle": "Comment fonctionne tazaker",
    "howItWorks.heroAlt": "Ambiance live — comment fonctionne tazaker",
    "howItWorks.intro":
      "Billetterie simple et sécurisée pour le public, outils clairs pour les organisateurs—même identité, du browse à l’entrée.",
    "howItWorks.buyersTitle": "Pour le public",
    "howItWorks.buyersSubtitle": "Réserver en quatre étapes",
    "howItWorks.buyer1Title": "Parcourir les événements",
    "howItWorks.buyer1Desc":
      "Concerts, nuits, ateliers, sport et plus—filtré comme vous explorez déjà la ville.",
    "howItWorks.buyer2Title": "Choisir les billets",
    "howItWorks.buyer2Desc":
      "Type de billet, quantité et options de placement activées par l’organisateur.",
    "howItWorks.buyer3Title": "Payer en sécurité",
    "howItWorks.buyer3Desc":
      "Paiement via des parcours de confiance ; vos données restent protégées.",
    "howItWorks.buyer4Title": "Recevoir votre billet",
    "howItWorks.buyer4Desc":
      "Billet numérique par e-mail et WhatsApp. Montrez-le à l’entrée.",
    "howItWorks.organizersTitle": "Pour les organisateurs",
    "howItWorks.organizersSubtitle": "Publier, vendre, encaisser",
    "howItWorks.org1Title": "Créer un compte",
    "howItWorks.org1Desc": "Inscrivez votre organisation pour que le public sache qui produit l’événement.",
    "howItWorks.org2Title": "Construire l’événement",
    "howItWorks.org2Desc": "Dates, lieu, types de billets, tarifs et capacité dans un même tableau de bord.",
    "howItWorks.org3Title": "Vendre des billets",
    "howItWorks.org3Desc": "Partagez le lien, suivez les ventes en temps réel, synchronisez la liste à l’entrée.",
    "howItWorks.org4Title": "Être payé",
    "howItWorks.org4Desc": "Versements et rapports après le show—pour enchaîner sur la prochaine édition.",
    "howItWorks.whyTitle": "Pourquoi tazaker",
    "howItWorks.why1Title": "Sûr & authentique",
    "howItWorks.why1Desc": "Parcours vérifiés et politiques claires pour des scans de confiance.",
    "howItWorks.why2Title": "Livraison instantanée",
    "howItWorks.why2Desc": "Billets numériques dans la poche juste après paiement.",
    "howItWorks.why3Title": "Support présent",
    "howItWorks.why3Desc": "Aide acheteurs et organisateurs quand l’heure d’ouverture approche.",
    "howItWorks.ctaBrowse": "Voir les événements",
    "howItWorks.ctaOrganizer": "Connexion organisateur",

    "help.heroAlt": "Foule à un événement live — aide et support",
    "help.pageTitle": "Comment pouvons-nous aider ?",
    "help.pageSubtitle": "Réponses aux questions fréquentes et moyens de joindre notre équipe.",
    "help.cardEmailTitle": "Support e-mail",
    "help.cardEmailLine": "support@tazaker.com",
    "help.cardEmailHint": "Réponse en général sous 24 h.",
    "help.cardChatTitle": "Chat en direct",
    "help.cardChatLine": "Discutez avec nous",
    "help.cardChatHint": "Disponible 24/7 lorsque activé.",
    "help.cardPhoneTitle": "Téléphone",
    "help.cardPhoneLine": "+961 1 234 567",
    "help.cardPhoneHint": "Lun–Ven, 9h–18h",
    "help.faqTitle": "Questions fréquentes",
    "help.faq1Q": "Comment acheter des billets ?",
    "help.faq1A":
      "Parcourez les événements, choisissez le spectacle, le type et la quantité, puis payez. Vous recevez le billet numérique par e-mail et WhatsApp.",
    "help.faq2Q": "Quels moyens de paiement ?",
    "help.faq2A":
      "Cartes, WHISH Money, OMT et autres fournisseurs locaux selon disponibilité. Paiements chiffrés.",
    "help.faq3Q": "Puis-je me faire rembourser ?",
    "help.faq3A":
      "Les règles viennent de l’organisateur. Souvent non remboursable sauf annulation ou politique affichée—vérifiez la page événement.",
    "help.faq4Q": "Comment utiliser mon billet numérique ?",
    "help.faq4A": "QR ou code-barres sur le téléphone à l’entrée ; luminosité élevée pour le scan.",
    "help.faq5Q": "Je n’ai pas reçu mon billet.",
    "help.faq5A": "Vérifiez les spams. Sinon contactez-nous avec la référence de commande pour renvoi.",
    "help.faq6Q": "Puis-je transférer mon billet ?",
    "help.faq6A": "Selon la politique de l’organisateur. Vérifiez le billet ou contactez le support.",
    "help.faq7Q": "Comment créer un événement en tant qu’organisateur ?",
    "help.faq7A":
      "Compte vendeur, profil organisation, puis Créer un événement dans le tableau de bord. Publiez quand c’est prêt.",
    "help.faq8Q": "Quand les organisateurs sont-ils payés ?",
    "help.faq8A": "En général 3–5 jours ouvrés après l’événement. Suivi dans l’espace organisateur.",
    "help.faq9Q": "Y a-t-il des frais de vente ?",
    "help.faq9A": "Oui, petits frais de service par billet. Tarifs selon l’offre—contactez-nous.",
    "help.faq10Q": "Comment contacter le support ?",
    "help.faq10A": "Formulaire ci-dessous, e-mail ou téléphone ci-dessus.",
    "help.formTitle": "Besoin d’aide encore ?",
    "help.formSubtitle": "Envoyez un message, nous revenons vers vous dès que possible.",
    "help.nameLabel": "Nom",
    "help.namePh": "Votre nom",
    "help.emailLabel": "E-mail",
    "help.emailPh": "vous@exemple.com",
    "help.messageLabel": "Message",
    "help.messagePh": "Comment pouvons-nous aider ?",
    "help.submitCta": "Envoyer",
    "help.toastTitle": "Message envoyé",
    "help.toastDesc": "Réponse sous 24 h en général.",

    "pageContact.heroAlt": "Foule et lumières — contacter tazaker",
    "pageContact.subtitle": "Commandes, événements ou partenariats — nous lisons chaque message.",
    "pageContact.intro":
      "Que vous ayez un billet, organisiez une soirée ou soyez simplement curieux, le plus rapide reste l’e-mail ou WhatsApp. Le formulaire regroupe tout ce que vous préférez envoyer au même endroit.",
    "pageContact.cardEmailTitle": "Nous écrire",
    "pageContact.cardEmailHint": "Idéal pour numéro de commande et captures.",
    "pageContact.cardHelpTitle": "Centre d’aide",
    "pageContact.cardHelpHint": "FAQ, billets, paiement — commencez ici.",
    "pageContact.cardWaTitle": "WhatsApp",
    "pageContact.cardWaHint": "Questions rapides en déplacement.",
    "pageContact.waUnavailable": "WhatsApp n’est pas configuré pour ce build — utilisez l’e-mail ou le formulaire.",
    "pageContact.formTitle": "Envoyer un message",
    "pageContact.formHint": "Réponse en général sous un jour ouvré.",
    "pageContact.nameLabel": "Nom",
    "pageContact.namePh": "Votre nom",
    "pageContact.emailLabel": "E-mail",
    "pageContact.emailPh": "vous@exemple.com",
    "pageContact.messageLabel": "Message",
    "pageContact.messagePh": "Comment pouvons-nous aider ?",
    "pageContact.submit": "Envoyer",
    "pageContact.toastTitle": "Message reçu",
    "pageContact.toastDesc": "Merci — nous revenons vers vous bientôt.",

    "pageReport.heroAlt": "Lumières de scène — signaler un contenu",
    "pageReport.subtitle": "Signalez annonces, médias ou comportements qui brisent la confiance.",
    "pageReport.intro":
      "Nous prenons au sérieux la tromperie, la copie de visuels et les comportements dangereux. Votre signalement protège organisateurs et acheteurs. Plus vous donnez d’URL et d’horodatages, plus c’est rapide.",
    "pageReport.checklistTitle": "Avant d’envoyer",
    "pageReport.check1": "Copiez l’URL exacte (événement, artiste ou organisateur).",
    "pageReport.check2": "S’il s’agit d’un paiement, joignez l’e-mail de commande ou la référence si vous l’avez.",
    "pageReport.check3": "Pour un danger urgent, indiquez-le clairement dans la description.",
    "pageReport.formTitle": "Formulaire de signalement",
    "pageReport.urlLabel": "Lien vers le contenu (optionnel)",
    "pageReport.urlPh": "https://…",
    "pageReport.reasonLabel": "Que se passe-t-il ?",
    "pageReport.reasonPlaceholder": "Choisir une catégorie",
    "pageReport.reasonScam": "Arnaque / faux billets / annonce trompeuse",
    "pageReport.reasonIp": "Contrefaçon ou usage de marque",
    "pageReport.reasonSafety": "Harcèlement, haine ou contenu dangereux",
    "pageReport.reasonOther": "Autre",
    "pageReport.detailsLabel": "Détails",
    "pageReport.detailsPh": "Décrivez ce que vous avez vu et pourquoi il faut examiner.",
    "pageReport.submit": "Envoyer le signalement",
    "pageReport.toastTitle": "Signalement enregistré",
    "pageReport.toastDesc": "Merci. Notre équipe examinera et agira si nécessaire.",

    "pageRefund.heroAlt": "Foule de concert — remboursements",
    "pageRefund.subtitle": "Comment fonctionnent les remboursements quand les plans changent.",
    "pageRefund.intro":
      "Les règles de billetterie sont fixées par l’organisateur. tazaker traite les paiements en toute sécurité et facilite les remboursements légitimes lorsque la politique le permet — surtout en cas d’annulation ou de changement majeur annoncé.",
    "pageRefund.orgTitle": "La politique de l’organisateur prime",
    "pageRefund.orgBody":
      "Chaque page d’événement doit indiquer si les billets sont remboursables, échangeables ou en vente finale. En cas de doute, vérifiez avant d’acheter — c’est le contrat entre vous et l’organisateur.",
    "pageRefund.cancelTitle": "Si l’événement est annulé",
    "pageRefund.cancelBody":
      "En cas d’annulation officielle ou de changement majeur (report avec fenêtre de remboursement, etc.), nous travaillons avec l’organisateur pour aligner versements et communications. Vous recevrez des e-mails sur les remboursements éligibles.",
    "pageRefund.timelineTitle": "Le déroulement habituel",
    "pageRefund.step1": "Vous nous contactez (ou l’organisateur) avec la référence de commande et la raison.",
    "pageRefund.step2": "Nous vérifions le statut de l’événement et la politique publiée.",
    "pageRefund.step3": "Si c’est approuvé, le remboursement retourne sur le moyen de paiement d’origine quand c’est possible ; les délais dépendent des banques.",
    "pageRefund.footerNote": "Rien ici ne remplace les conditions affichées sur votre événement — gardez votre e-mail de confirmation.",

    "pageStory.heroAlt": "Ambiance live — notre histoire",
    "pageStory.subtitle": "Pensé pour les nuits longues et le public qui ressent tout.",
    "pageStory.kicker1": "Origine",
    "pageStory.ch1Title": "Des line-ups sur téléphone aux billets dans la poche",
    "pageStory.ch1Body":
      "tazaker est né d’une frustration : liens éparpillés, DM douteux, chaos de dernière minute. Nous voulions un endroit fiable pour découvrir ce qui se passe, qui tient la barre, et entrer avec un vrai billet — pas un débat capture d’écran à l’entrée.",
    "pageStory.kicker2": "Aujourd’hui",
    "pageStory.ch2Title": "Un foyer pour organisateurs et fans",
    "pageStory.ch2Body":
      "Nous mêlons une découverte presque éditoriale aux fondamentaux : paiement sécurisé, règles claires, outils pour que l’organisateur raconte bien son histoire. Chaque page doit sentir la salle — lumière travaillée, texte honnête, pas de bruit.",
    "pageStory.quote": "Si la nuit est belle, personne ne pense au logiciel. Nous sommes là pour l’instant d’avant et le souvenir d’après.",
    "pageStory.ch3Title": "Nous écrivons encore la suite",
    "pageStory.ch3Body":
      "Plus de villes, des formats plus fous, des scènes plus grandes — nous grandissons avec la scène. Si vous vivez pour le live, vous faites déjà partie de l’histoire.",
    "pageStory.ctaEvents": "Parcourir les événements",
    "pageStory.ctaOrganizer": "Organiser avec nous",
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
    // IN14 fix (2026-07-19, owner-reported, same root cause as tazaker-admin): dir must track
    // language. Pinning documentElement.dir="ltr" for Arabic broke bidi text-run ordering
    // (trailing punctuation lands on the wrong visual end of the line, and any sentence
    // mixing Arabic with a number/email/Latin name gets its clause order scrambled by the
    // browser's own bidi algorithm) — this is separate from layout mirroring. No CSS in this
    // repo is keyed off `[dir="rtl"]` (verified via grep), so this only fixes bidi text
    // direction — layout (the `dir` const below, Radix DirectionProvider) stays pinned ltr.
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  };

  // Lookup order: public-site dict → organizer-panel dict, each falling back to
  // English before echoing the key. `vars` does simple "{name}" interpolation so
  // dynamic copy ("{n} orders") can translate without string concatenation.
  const t = (key: string, vars?: Record<string, string | number>): string => {
    let text =
      translations[language][key] ||
      panelTranslations[language][key] ||
      translations.en[key] ||
      panelTranslations.en[key] ||
      key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.split(`{${k}}`).join(String(v));
      }
    }
    return text;
  };

  // Pinned to ltr by design: switching to Arabic translates the copy without
  // mirroring the layout — everything keeps its place across all three languages.
  const dir = "ltr" as const;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, dir }}>
      {/* Keep Radix's direction context in lockstep with the pinned document
          direction so portalled surfaces (dropdowns, selects, popovers) never
          mirror either — Radix reads this context, not documentElement.dir. */}
      <DirectionProvider dir={dir}>{children}</DirectionProvider>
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
