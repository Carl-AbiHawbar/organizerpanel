import type { PanelModule } from "./types";

// Organizer-panel translations for the "createEvent" module. Flat keys, prefixed "createEvent.".
// Filled by the panel translation pass — keep en/fr/ar key sets identical.
const createEvent: PanelModule = {
  en: {
    "createEvent.dayLabelsLabel": "Day labels",
    "createEvent.dayLabelsHint": "Rename how each day is shown to buyers (e.g. \"Day 1\" → \"Friday\"). Leave blank to keep the default.",
    "createEvent.dayLabelPrefix": "Day {n}",
    "createEvent.salePriceToggleLabel": "Sale / early-bird price",
    "createEvent.salePriceHint": "Buyers pay this lower price while it's on. Promo codes are blocked on tickets already at a sale price.",
    "createEvent.salePriceFieldLabel": "Sale price",
    "createEvent.issue.ticketSalePriceInvalid": "Sale price for \"{label}\" must be greater than $0 and lower than the regular price.",
    "createEvent.issue.descriptionTooShort": "Add a bit more detail to the description — at least {min} characters",
    "createEvent.descriptionCounterShort": "{count} / {min} characters — add a bit more detail",
    "createEvent.descriptionCounterOk": "{count} characters — looks good",
    "createEvent.repeatsSameDayHint": "Tip: for multiple showtimes on the SAME day (e.g. 8:00 PM and 10:00 PM), add two dates below with the same day but a different time — each gets its own capacity and price.",
  },
  fr: {
    "createEvent.dayLabelsLabel": "Libellés des jours",
    "createEvent.dayLabelsHint": "Renommez l'affichage de chaque jour pour les acheteurs (ex. « Jour 1 » → « Vendredi »). Laissez vide pour garder la valeur par défaut.",
    "createEvent.dayLabelPrefix": "Jour {n}",
    "createEvent.salePriceToggleLabel": "Prix promo / prévente",
    "createEvent.salePriceHint": "Les acheteurs paient ce prix réduit tant que c'est activé. Les codes promo sont bloqués sur les billets déjà en prix réduit.",
    "createEvent.salePriceFieldLabel": "Prix promo",
    "createEvent.issue.ticketSalePriceInvalid": "Le prix promo de « {label} » doit être supérieur à 0 $ et inférieur au prix normal.",
    "createEvent.issue.descriptionTooShort": "Ajoutez un peu plus de détails à la description — au moins {min} caractères",
    "createEvent.descriptionCounterShort": "{count} / {min} caractères — ajoutez un peu plus de détails",
    "createEvent.descriptionCounterOk": "{count} caractères — c'est bon",
    "createEvent.repeatsSameDayHint": "Astuce : pour plusieurs séances le MÊME jour (ex. 20h00 et 22h00), ajoutez ci-dessous deux dates avec le même jour mais une heure différente — chacune a sa propre capacité et son propre prix.",
  },
  ar: {
    "createEvent.dayLabelsLabel": "تسميات الأيام",
    "createEvent.dayLabelsHint": "أعد تسمية كل يوم كما يظهر للمشترين (مثال: \"اليوم 1\" ← \"الجمعة\"). اتركه فارغًا للإبقاء على الاسم الافتراضي.",
    "createEvent.dayLabelPrefix": "اليوم {n}",
    "createEvent.salePriceToggleLabel": "سعر تخفيض / حجز مبكر",
    "createEvent.salePriceHint": "يدفع المشترون هذا السعر الأقل طالما هو مفعّل. أكواد الخصم محظورة على التذاكر التي عليها سعر تخفيض بالفعل.",
    "createEvent.salePriceFieldLabel": "سعر التخفيض",
    "createEvent.issue.ticketSalePriceInvalid": "سعر التخفيض لـ \"{label}\" يجب أن يكون أكبر من 0 دولار وأقل من السعر العادي.",
    "createEvent.issue.descriptionTooShort": "أضف بعض التفاصيل الإضافية للوصف — {min} حرفًا على الأقل",
    "createEvent.descriptionCounterShort": "{count} / {min} حرفًا — أضف بعض التفاصيل الإضافية",
    "createEvent.descriptionCounterOk": "{count} حرفًا — يبدو جيدًا",
    "createEvent.repeatsSameDayHint": "نصيحة: لعرض عدة مواعيد في نفس اليوم (مثال: 8:00 مساءً و10:00 مساءً)، أضف أدناه تاريخين بنفس اليوم مع وقت مختلف — لكل موعد سعته وسعره الخاص.",
  },
};

export default createEvent;
