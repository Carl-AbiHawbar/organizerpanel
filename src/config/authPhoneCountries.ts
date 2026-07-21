/**
 * Verified country + dial-code list for the buyer signup/login phone field.
 *
 * This list is the single source of truth for the names and dial codes shown in
 * the phone-country dropdown on the user auth page (BuyerAuth). The values below
 * are taken VERBATIM from the verified country-code sheet supplied by the team —
 * do not "fix" a name or code here without an updated sheet.
 *
 * Each row also carries an ISO-3166 alpha-2 `iso` used ONLY internally for
 * libphonenumber formatting (AsYouType) and example-number placeholders. The iso
 * is best-effort and degrades gracefully — if it is unknown/wrong, formatting
 * simply falls back to the raw input; the displayed name + dial code (which is
 * what the sheet guarantees) are always exact.
 *
 * The sheet intentionally lists some countries more than once (different area
 * codes, e.g. Dominican Rep. +1809/+1829/+1849) and a few shared codes
 * (USA/Canada +1, Kazakhstan/Russia +7). Every row is kept 1:1 with the sheet, so
 * the dropdown <Select> value is `${iso}__${dialCode}` (the `id` field) to keep
 * each row uniquely selectable.
 */

export type CountryPhoneOption = {
  /** Unique row id (`${iso}__${dialCode}`) — used as the <Select> value/key. */
  id: string;
  /** ISO-3166 alpha-2 code — internal only, for libphonenumber formatting. */
  iso: string;
  /** Display name, verbatim from the verified sheet. */
  name: string;
  /** Dial code prefix, verbatim from the verified sheet (e.g. "+961"). */
  dialCode: string;
};

/** [name, dialCode, iso] — order matches the verified sheet exactly. */
const RAW: ReadonlyArray<readonly [string, string, string]> = [
  ["Afghanistan", "+93", "AF"],
  ["Albania", "+355", "AL"],
  ["American Samoa", "+1684", "AS"],
  ["Andorra", "+376", "AD"],
  ["Angola", "+244", "AO"],
  ["Anguilla", "+1264", "AI"],
  ["Anonymous Numbers", "+888", "ANON"],
  ["Antigua & Barbuda", "+1268", "AG"],
  ["Argentina", "+54", "AR"],
  ["Armenia", "+374", "AM"],
  ["Aruba", "+297", "AW"],
  ["Australia", "+61", "AU"],
  ["Austria", "+43", "AT"],
  ["Azerbaijan", "+994", "AZ"],
  ["Bahamas", "+1242", "BS"],
  ["Bahrain", "+973", "BH"],
  ["Bangladesh", "+880", "BD"],
  ["Barbados", "+1246", "BB"],
  ["Belarus", "+375", "BY"],
  ["Belgium", "+32", "BE"],
  ["Belize", "+501", "BZ"],
  ["Benin", "+229", "BJ"],
  ["Bermuda", "+1441", "BM"],
  ["Bhutan", "+975", "BT"],
  ["Bolivia", "+591", "BO"],
  ["Bonaire, Sint Eustatius & Saba", "+599", "BQ"],
  ["Bosnia & Herzegovina", "+387", "BA"],
  ["Botswana", "+267", "BW"],
  ["Brazil", "+55", "BR"],
  ["British Virgin Islands", "+1284", "VG"],
  ["Brunei Darussalam", "+673", "BN"],
  ["Bulgaria", "+359", "BG"],
  ["Burkina Faso", "+226", "BF"],
  ["Burundi", "+257", "BI"],
  ["Cambodia", "+855", "KH"],
  ["Cameroon", "+237", "CM"],
  ["Canada", "+1", "CA"],
  ["Cape Verde", "+238", "CV"],
  ["Cayman Islands", "+1345", "KY"],
  ["Central African Rep.", "+236", "CF"],
  ["Chad", "+235", "TD"],
  ["Chile", "+56", "CL"],
  ["China", "+86", "CN"],
  ["Colombia", "+57", "CO"],
  ["Comoros", "+269", "KM"],
  ["Congo (Dem. Rep.)", "+243", "CD"],
  ["Congo (Rep.)", "+242", "CG"],
  ["Cook Islands", "+682", "CK"],
  ["Costa Rica", "+506", "CR"],
  ["Côte d'Ivoire", "+225", "CI"],
  ["Croatia", "+385", "HR"],
  ["Cuba", "+53", "CU"],
  ["Curaçao", "+599", "CW"],
  ["Cyprus", "+357", "CY"],
  ["Czech Republic", "+420", "CZ"],
  ["Denmark", "+45", "DK"],
  ["Diego Garcia", "+246", "IO"],
  ["Djibouti", "+253", "DJ"],
  ["Dominica", "+1767", "DM"],
  ["Dominican Rep.", "+1809", "DO"],
  ["Dominican Rep.", "+1829", "DO"],
  ["Dominican Rep.", "+1849", "DO"],
  ["Ecuador", "+593", "EC"],
  ["Egypt", "+20", "EG"],
  ["El Salvador", "+503", "SV"],
  ["Equatorial Guinea", "+240", "GQ"],
  ["Eritrea", "+291", "ER"],
  ["Estonia", "+372", "EE"],
  ["Eswatini", "+268", "SZ"],
  ["Ethiopia", "+251", "ET"],
  ["Falkland Islands", "+500", "FK"],
  ["Faroe Islands", "+298", "FO"],
  ["Fiji", "+679", "FJ"],
  ["Finland", "+358", "FI"],
  ["France", "+33", "FR"],
  ["French Guiana", "+594", "GF"],
  ["French Polynesia", "+689", "PF"],
  ["Gabon", "+241", "GA"],
  ["Gambia", "+220", "GM"],
  ["Georgia", "+995", "GE"],
  ["Germany", "+49", "DE"],
  ["Ghana", "+233", "GH"],
  ["Gibraltar", "+350", "GI"],
  ["Greece", "+30", "GR"],
  ["Greenland", "+299", "GL"],
  ["Grenada", "+1473", "GD"],
  ["Guadeloupe", "+590", "GP"],
  ["Guam", "+1671", "GU"],
  ["Guatemala", "+502", "GT"],
  ["Guinea", "+224", "GN"],
  ["Guinea-Bissau", "+245", "GW"],
  ["Guyana", "+592", "GY"],
  ["Haiti", "+509", "HT"],
  ["Honduras", "+504", "HN"],
  ["Hong Kong", "+852", "HK"],
  ["Hungary", "+36", "HU"],
  ["Iceland", "+354", "IS"],
  ["India", "+91", "IN"],
  ["Indonesia", "+62", "ID"],
  ["Iran", "+98", "IR"],
  ["Iraq", "+964", "IQ"],
  ["Ireland", "+353", "IE"],
  ["Israel", "+972", "IL"],
  ["Italy", "+39", "IT"],
  ["Jamaica", "+1876", "JM"],
  ["Japan", "+81", "JP"],
  ["Jordan", "+962", "JO"],
  ["Kazakhstan", "+7", "KZ"],
  ["Kenya", "+254", "KE"],
  ["Kiribati", "+686", "KI"],
  ["Kosovo", "+383", "XK"],
  ["Kuwait", "+965", "KW"],
  ["Kyrgyzstan", "+996", "KG"],
  ["Laos", "+856", "LA"],
  ["Latvia", "+371", "LV"],
  ["Lebanon", "+961", "LB"],
  ["Lesotho", "+266", "LS"],
  ["Liberia", "+231", "LR"],
  ["Libya", "+218", "LY"],
  ["Liechtenstein", "+423", "LI"],
  ["Lithuania", "+370", "LT"],
  ["Luxembourg", "+352", "LU"],
  ["Macau", "+853", "MO"],
  ["Madagascar", "+261", "MG"],
  ["Malawi", "+265", "MW"],
  ["Malaysia", "+60", "MY"],
  ["Maldives", "+960", "MV"],
  ["Mali", "+223", "ML"],
  ["Malta", "+356", "MT"],
  ["Marshall Islands", "+692", "MH"],
  ["Martinique", "+596", "MQ"],
  ["Mauritania", "+222", "MR"],
  ["Mauritius", "+230", "MU"],
  ["Mexico", "+52", "MX"],
  ["Micronesia", "+691", "FM"],
  ["Moldova", "+373", "MD"],
  ["Monaco", "+377", "MC"],
  ["Mongolia", "+976", "MN"],
  ["Montenegro", "+382", "ME"],
  ["Montserrat", "+1664", "MS"],
  ["Morocco", "+212", "MA"],
  ["Mozambique", "+258", "MZ"],
  ["Myanmar", "+95", "MM"],
  ["Namibia", "+264", "NA"],
  ["Nauru", "+674", "NR"],
  ["Nepal", "+977", "NP"],
  ["Netherlands", "+31", "NL"],
  ["New Caledonia", "+687", "NC"],
  ["New Zealand", "+64", "NZ"],
  ["Nicaragua", "+505", "NI"],
  ["Niger", "+227", "NE"],
  ["Nigeria", "+234", "NG"],
  ["Niue", "+683", "NU"],
  ["Norfolk Island", "+672", "NF"],
  ["North Korea", "+850", "KP"],
  ["North Macedonia", "+389", "MK"],
  ["Northern Mariana Islands", "+1670", "MP"],
  ["Norway", "+47", "NO"],
  ["Oman", "+968", "OM"],
  ["Pakistan", "+92", "PK"],
  ["Palau", "+680", "PW"],
  ["Palestine", "+970", "PS"],
  ["Panama", "+507", "PA"],
  ["Papua New Guinea", "+675", "PG"],
  ["Paraguay", "+595", "PY"],
  ["Peru", "+51", "PE"],
  ["Philippines", "+63", "PH"],
  ["Poland", "+48", "PL"],
  ["Portugal", "+351", "PT"],
  ["Puerto Rico", "+1787", "PR"],
  ["Puerto Rico", "+1939", "PR"],
  ["Qatar", "+974", "QA"],
  ["Réunion", "+262", "RE"],
  ["Romania", "+40", "RO"],
  ["Russian Federation", "+7", "RU"],
  ["Rwanda", "+250", "RW"],
  ["Saint Helena", "+247", "SH"],
  ["Saint Helena", "+290", "SH"],
  ["Saint Kitts & Nevis", "+1869", "KN"],
  ["Saint Lucia", "+1758", "LC"],
  ["Saint Pierre & Miquelon", "+508", "PM"],
  ["Saint Vincent & the Grenadines", "+1784", "VC"],
  ["Samoa", "+685", "WS"],
  ["San Marino", "+378", "SM"],
  ["São Tomé & Príncipe", "+239", "ST"],
  ["Saudi Arabia", "+966", "SA"],
  ["Senegal", "+221", "SN"],
  ["Serbia", "+381", "RS"],
  ["Seychelles", "+248", "SC"],
  ["Sierra Leone", "+232", "SL"],
  ["Singapore", "+65", "SG"],
  ["Sint Maarten", "+1721", "SX"],
  ["Slovakia", "+421", "SK"],
  ["Slovenia", "+386", "SI"],
  ["Solomon Islands", "+677", "SB"],
  ["Somalia", "+252", "SO"],
  ["South Africa", "+27", "ZA"],
  ["South Korea", "+82", "KR"],
  ["South Sudan", "+211", "SS"],
  ["Spain", "+34", "ES"],
  ["Sri Lanka", "+94", "LK"],
  ["Sudan", "+249", "SD"],
  ["Suriname", "+597", "SR"],
  ["Sweden", "+46", "SE"],
  ["Switzerland", "+41", "CH"],
  ["Syria", "+963", "SY"],
  ["Taiwan", "+886", "TW"],
  ["Tajikistan", "+992", "TJ"],
  ["Tanzania", "+255", "TZ"],
  ["Thailand", "+66", "TH"],
  ["Timor-Leste", "+670", "TL"],
  ["Togo", "+228", "TG"],
  ["Tokelau", "+690", "TK"],
  ["Tonga", "+676", "TO"],
  ["Trinidad & Tobago", "+1868", "TT"],
  ["Tunisia", "+216", "TN"],
  ["Turkey", "+90", "TR"],
  ["Turkmenistan", "+993", "TM"],
  ["Turks & Caicos Islands", "+1649", "TC"],
  ["Tuvalu", "+688", "TV"],
  ["Uganda", "+256", "UG"],
  ["Ukraine", "+380", "UA"],
  ["United Arab Emirates", "+971", "AE"],
  ["United Kingdom", "+44", "GB"],
  ["Uruguay", "+598", "UY"],
  ["US Virgin Islands", "+1340", "VI"],
  ["USA", "+1", "US"],
  ["Uzbekistan", "+998", "UZ"],
  ["Vanuatu", "+678", "VU"],
  ["Venezuela", "+58", "VE"],
  ["Vietnam", "+84", "VN"],
  ["Wallis & Futuna", "+681", "WF"],
  ["Yemen", "+967", "YE"],
  ["Zambia", "+260", "ZM"],
  ["Zimbabwe", "+263", "ZW"],
];

export const COUNTRY_PHONE_OPTIONS: CountryPhoneOption[] = RAW.map(([name, dialCode, iso]) => ({
  id: `${iso}__${dialCode}`,
  iso,
  name,
  dialCode,
}));

const OPTION_BY_ID = new Map(COUNTRY_PHONE_OPTIONS.map((o) => [o.id, o]));

/** Default selected row — Lebanon (+961). */
export const DEFAULT_PHONE_COUNTRY_ID = "LB__+961";

/** Resolve a row id back to its option (falls back to the default row). */
export function phoneOptionForId(id: string): CountryPhoneOption {
  return OPTION_BY_ID.get(id) ?? OPTION_BY_ID.get(DEFAULT_PHONE_COUNTRY_ID) ?? COUNTRY_PHONE_OPTIONS[0];
}

/** Resolve a row id to its internal ISO code (for libphonenumber formatting). */
export function phoneIsoForId(id: string): string {
  return phoneOptionForId(id).iso;
}

/** First dropdown-row id for an ISO-2 country (e.g. "LB" → "LB__+961"); falls back to the default row. */
export function phoneIdForIso(iso: string): string {
  const match = COUNTRY_PHONE_OPTIONS.find((o) => o.iso === iso);
  return match ? match.id : DEFAULT_PHONE_COUNTRY_ID;
}

/* ──────────────────────────────────────────────────────────────────────────
 * Localization layer for the phone-country dropdown.
 *
 * The verified English sheet above stays the single source of truth and is
 * NEVER mutated. These maps add a per-language DISPLAY name keyed by the row's
 * ISO code (each ISO maps 1:1 to exactly one English name). Anything missing
 * falls back to the English name, so the dropdown always shows the same set of
 * countries in every language — only the label changes.
 * ────────────────────────────────────────────────────────────────────────── */

export type PhoneLang = "en" | "ar" | "fr";

/** Arabic (MSA) display names, keyed by ISO. */
const NAMES_AR: Record<string, string> = {
  AF: "أفغانستان", AL: "ألبانيا", AS: "ساموا الأمريكية", AD: "أندورا",
  AO: "أنغولا", AI: "أنغويلا", ANON: "أرقام مجهولة", AG: "أنتيغوا وبربودا", AR: "الأرجنتين",
  AM: "أرمينيا", AW: "أروبا", AU: "أستراليا", AT: "النمسا", AZ: "أذربيجان",
  BS: "الباهاما", BH: "البحرين", BD: "بنغلاديش", BB: "بربادوس", BY: "بيلاروسيا",
  BE: "بلجيكا", BZ: "بليز", BJ: "بنين", BM: "برمودا", BT: "بوتان",
  BO: "بوليفيا", BQ: "بونير وسينت أوستاتيوس وسابا", BA: "البوسنة والهرسك", BW: "بوتسوانا", BR: "البرازيل",
  VG: "جزر العذراء البريطانية", BN: "بروناي", BG: "بلغاريا", BF: "بوركينا فاسو", BI: "بوروندي",
  KH: "كمبوديا", CM: "الكاميرون", CA: "كندا", CV: "الرأس الأخضر", KY: "جزر كايمان",
  CF: "جمهورية إفريقيا الوسطى", TD: "تشاد", CL: "تشيلي", CN: "الصين", CO: "كولومبيا",
  KM: "جزر القمر", CD: "الكونغو (الديمقراطية)", CG: "الكونغو (الجمهورية)", CK: "جزر كوك", CR: "كوستاريكا",
  CI: "ساحل العاج", HR: "كرواتيا", CU: "كوبا", CW: "كوراساو", CY: "قبرص",
  CZ: "جمهورية التشيك", DK: "الدنمارك", IO: "دييغو غارسيا", DJ: "جيبوتي", DM: "دومينيكا",
  DO: "جمهورية الدومينيكان", EC: "الإكوادور", EG: "مصر", SV: "السلفادور", GQ: "غينيا الاستوائية",
  ER: "إريتريا", EE: "إستونيا", SZ: "إسواتيني", ET: "إثيوبيا", FK: "جزر فوكلاند",
  FO: "جزر فارو", FJ: "فيجي", FI: "فنلندا", FR: "فرنسا", GF: "غيانا الفرنسية",
  PF: "بولينيزيا الفرنسية", GA: "الغابون", GM: "غامبيا", GE: "جورجيا", DE: "ألمانيا",
  GH: "غانا", GI: "جبل طارق", GR: "اليونان", GL: "غرينلاند", GD: "غرينادا",
  GP: "غوادلوب", GU: "غوام", GT: "غواتيمالا", GN: "غينيا", GW: "غينيا بيساو",
  GY: "غيانا", HT: "هايتي", HN: "هندوراس", HK: "هونغ كونغ", HU: "المجر",
  IS: "آيسلندا", IN: "الهند", ID: "إندونيسيا", IR: "إيران", IQ: "العراق",
  IE: "أيرلندا", IL: "إسرائيل", IT: "إيطاليا", JM: "جامايكا", JP: "اليابان",
  JO: "الأردن", KZ: "كازاخستان", KE: "كينيا", KI: "كيريباتي", XK: "كوسوفو",
  KW: "الكويت", KG: "قيرغيزستان", LA: "لاوس", LV: "لاتفيا", LB: "لبنان",
  LS: "ليسوتو", LR: "ليبيريا", LY: "ليبيا", LI: "ليختنشتاين", LT: "ليتوانيا",
  LU: "لوكسمبورغ", MO: "ماكاو", MG: "مدغشقر", MW: "مالاوي", MY: "ماليزيا",
  MV: "جزر المالديف", ML: "مالي", MT: "مالطا", MH: "جزر مارشال", MQ: "مارتينيك",
  MR: "موريتانيا", MU: "موريشيوس", MX: "المكسيك", FM: "ميكرونيزيا", MD: "مولدوفا",
  MC: "موناكو", MN: "منغوليا", ME: "الجبل الأسود", MS: "مونتسيرات", MA: "المغرب",
  MZ: "موزمبيق", MM: "ميانمار", NA: "ناميبيا", NR: "ناورو", NP: "نيبال",
  NL: "هولندا", NC: "كاليدونيا الجديدة", NZ: "نيوزيلندا", NI: "نيكاراغوا", NE: "النيجر",
  NG: "نيجيريا", NU: "نيوي", NF: "جزيرة نورفولك", KP: "كوريا الشمالية", MK: "مقدونيا الشمالية",
  MP: "جزر ماريانا الشمالية", NO: "النرويج", OM: "عُمان", PK: "باكستان", PW: "بالاو",
  PS: "فلسطين", PA: "بنما", PG: "بابوا غينيا الجديدة", PY: "باراغواي", PE: "بيرو",
  PH: "الفلبين", PL: "بولندا", PT: "البرتغال", PR: "بورتوريكو", QA: "قطر",
  RE: "ريونيون", RO: "رومانيا", RU: "روسيا", RW: "رواندا", SH: "سانت هيلانة",
  KN: "سانت كيتس ونيفيس", LC: "سانت لوسيا", PM: "سان بيير وميكلون", VC: "سانت فنسنت والغرينادين", WS: "ساموا",
  SM: "سان مارينو", ST: "ساو تومي وبرينسيب", SA: "السعودية", SN: "السنغال", RS: "صربيا",
  SC: "سيشل", SL: "سيراليون", SG: "سنغافورة", SX: "سينت مارتن", SK: "سلوفاكيا",
  SI: "سلوفينيا", SB: "جزر سليمان", SO: "الصومال", ZA: "جنوب إفريقيا", KR: "كوريا الجنوبية",
  SS: "جنوب السودان", ES: "إسبانيا", LK: "سريلانكا", SD: "السودان", SR: "سورينام",
  SE: "السويد", CH: "سويسرا", SY: "سوريا", TW: "تايوان", TJ: "طاجيكستان",
  TZ: "تنزانيا", TH: "تايلاند", TL: "تيمور الشرقية", TG: "توغو", TK: "توكيلاو",
  TO: "تونغا", TT: "ترينيداد وتوباغو", TN: "تونس", TR: "تركيا", TM: "تركمانستان",
  TC: "جزر تركس وكايكوس", TV: "توفالو", UG: "أوغندا", UA: "أوكرانيا", AE: "الإمارات العربية المتحدة",
  GB: "المملكة المتحدة", UY: "أوروغواي", VI: "جزر العذراء الأمريكية", US: "الولايات المتحدة", UZ: "أوزبكستان",
  VU: "فانواتو", VE: "فنزويلا", VN: "فيتنام", WF: "واليس وفوتونا", YE: "اليمن",
  ZM: "زامبيا", ZW: "زيمبابوي",
};

/** French display names, keyed by ISO. */
const NAMES_FR: Record<string, string> = {
  AF: "Afghanistan", AL: "Albanie", AS: "Samoa américaines", AD: "Andorre",
  AO: "Angola", AI: "Anguilla", ANON: "Numéros anonymes", AG: "Antigua-et-Barbuda", AR: "Argentine",
  AM: "Arménie", AW: "Aruba", AU: "Australie", AT: "Autriche", AZ: "Azerbaïdjan",
  BS: "Bahamas", BH: "Bahreïn", BD: "Bangladesh", BB: "Barbade", BY: "Biélorussie",
  BE: "Belgique", BZ: "Belize", BJ: "Bénin", BM: "Bermudes", BT: "Bhoutan",
  BO: "Bolivie", BQ: "Bonaire, Saint-Eustache et Saba", BA: "Bosnie-Herzégovine", BW: "Botswana", BR: "Brésil",
  VG: "Îles Vierges britanniques", BN: "Brunéi", BG: "Bulgarie", BF: "Burkina Faso", BI: "Burundi",
  KH: "Cambodge", CM: "Cameroun", CA: "Canada", CV: "Cap-Vert", KY: "Îles Caïmans",
  CF: "République centrafricaine", TD: "Tchad", CL: "Chili", CN: "Chine", CO: "Colombie",
  KM: "Comores", CD: "Congo (Rép. dém.)", CG: "Congo (Rép.)", CK: "Îles Cook", CR: "Costa Rica",
  CI: "Côte d'Ivoire", HR: "Croatie", CU: "Cuba", CW: "Curaçao", CY: "Chypre",
  CZ: "République tchèque", DK: "Danemark", IO: "Diego Garcia", DJ: "Djibouti", DM: "Dominique",
  DO: "République dominicaine", EC: "Équateur", EG: "Égypte", SV: "Salvador", GQ: "Guinée équatoriale",
  ER: "Érythrée", EE: "Estonie", SZ: "Eswatini", ET: "Éthiopie", FK: "Îles Malouines",
  FO: "Îles Féroé", FJ: "Fidji", FI: "Finlande", FR: "France", GF: "Guyane française",
  PF: "Polynésie française", GA: "Gabon", GM: "Gambie", GE: "Géorgie", DE: "Allemagne",
  GH: "Ghana", GI: "Gibraltar", GR: "Grèce", GL: "Groenland", GD: "Grenade",
  GP: "Guadeloupe", GU: "Guam", GT: "Guatemala", GN: "Guinée", GW: "Guinée-Bissau",
  GY: "Guyana", HT: "Haïti", HN: "Honduras", HK: "Hong Kong", HU: "Hongrie",
  IS: "Islande", IN: "Inde", ID: "Indonésie", IR: "Iran", IQ: "Irak",
  IE: "Irlande", IL: "Israël", IT: "Italie", JM: "Jamaïque", JP: "Japon",
  JO: "Jordanie", KZ: "Kazakhstan", KE: "Kenya", KI: "Kiribati", XK: "Kosovo",
  KW: "Koweït", KG: "Kirghizistan", LA: "Laos", LV: "Lettonie", LB: "Liban",
  LS: "Lesotho", LR: "Liberia", LY: "Libye", LI: "Liechtenstein", LT: "Lituanie",
  LU: "Luxembourg", MO: "Macao", MG: "Madagascar", MW: "Malawi", MY: "Malaisie",
  MV: "Maldives", ML: "Mali", MT: "Malte", MH: "Îles Marshall", MQ: "Martinique",
  MR: "Mauritanie", MU: "Maurice", MX: "Mexique", FM: "Micronésie", MD: "Moldavie",
  MC: "Monaco", MN: "Mongolie", ME: "Monténégro", MS: "Montserrat", MA: "Maroc",
  MZ: "Mozambique", MM: "Myanmar", NA: "Namibie", NR: "Nauru", NP: "Népal",
  NL: "Pays-Bas", NC: "Nouvelle-Calédonie", NZ: "Nouvelle-Zélande", NI: "Nicaragua", NE: "Niger",
  NG: "Nigeria", NU: "Niue", NF: "Île Norfolk", KP: "Corée du Nord", MK: "Macédoine du Nord",
  MP: "Îles Mariannes du Nord", NO: "Norvège", OM: "Oman", PK: "Pakistan", PW: "Palaos",
  PS: "Palestine", PA: "Panama", PG: "Papouasie-Nouvelle-Guinée", PY: "Paraguay", PE: "Pérou",
  PH: "Philippines", PL: "Pologne", PT: "Portugal", PR: "Porto Rico", QA: "Qatar",
  RE: "Réunion", RO: "Roumanie", RU: "Russie", RW: "Rwanda", SH: "Sainte-Hélène",
  KN: "Saint-Kitts-et-Nevis", LC: "Sainte-Lucie", PM: "Saint-Pierre-et-Miquelon", VC: "Saint-Vincent-et-les-Grenadines", WS: "Samoa",
  SM: "Saint-Marin", ST: "Sao Tomé-et-Principe", SA: "Arabie saoudite", SN: "Sénégal", RS: "Serbie",
  SC: "Seychelles", SL: "Sierra Leone", SG: "Singapour", SX: "Sint Maarten", SK: "Slovaquie",
  SI: "Slovénie", SB: "Îles Salomon", SO: "Somalie", ZA: "Afrique du Sud", KR: "Corée du Sud",
  SS: "Soudan du Sud", ES: "Espagne", LK: "Sri Lanka", SD: "Soudan", SR: "Suriname",
  SE: "Suède", CH: "Suisse", SY: "Syrie", TW: "Taïwan", TJ: "Tadjikistan",
  TZ: "Tanzanie", TH: "Thaïlande", TL: "Timor oriental", TG: "Togo", TK: "Tokelau",
  TO: "Tonga", TT: "Trinité-et-Tobago", TN: "Tunisie", TR: "Turquie", TM: "Turkménistan",
  TC: "Îles Turques-et-Caïques", TV: "Tuvalu", UG: "Ouganda", UA: "Ukraine", AE: "Émirats arabes unis",
  GB: "Royaume-Uni", UY: "Uruguay", VI: "Îles Vierges américaines", US: "États-Unis", UZ: "Ouzbékistan",
  VU: "Vanuatu", VE: "Venezuela", VN: "Vietnam", WF: "Wallis-et-Futuna", YE: "Yémen",
  ZM: "Zambie", ZW: "Zimbabwe",
};

const ARABIC_INDIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/** Western ASCII digits (0-9) → Arabic-Indic (٠-٩). Non-digit chars (incl. "+") pass through unchanged. */
export function toArabicDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[Number(d)]);
}

/** Arabic-Indic (٠-٩) and Extended/Persian (۰-۹) digits → Western ASCII (0-9). Everything else passes through. */
export function toWesternDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Localized display name for a country row (falls back to the verified English name). */
export function localizedCountryName(option: CountryPhoneOption, lang: PhoneLang): string {
  if (lang === "ar") return NAMES_AR[option.iso] ?? option.name;
  if (lang === "fr") return NAMES_FR[option.iso] ?? option.name;
  return option.name;
}

/** Dial code for display: Arabic-Indic digits in Arabic (e.g. "+961" → "+٩٦١"), Western otherwise. */
export function localizedDialCode(dialCode: string, lang: PhoneLang): string {
  return lang === "ar" ? toArabicDigits(dialCode) : dialCode;
}
