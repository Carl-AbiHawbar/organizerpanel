// Server-side topic gate. Decides whether a message is plausibly on-topic BEFORE
// spending an AI (Gemini) call, so clearly off-topic questions are refused instantly
// and never cost quota. It is deliberately conservative: a message is only refused
// locally when it has an explicit off-topic signal AND no on-topic signal (or when it
// is an obvious prompt-injection attempt). Anything ambiguous is sent to the model,
// which has its own guardrail in the system prompt as a second layer.

const ON_TOPIC = [
  // dashboard / product
  'dashboard', 'panel', 'event', 'venue', 'ticket', 'order', 'refund', 'attendee',
  'check-in', 'checkin', 'check in', 'scan', 'scanner', 'payout', 'withdraw', 'finance',
  'wallet', 'balance', 'analytic', 'report', 'sales', 'revenue', 'promoter', 'allocation',
  'setting', 'account', 'password', '2fa', 'two-factor', 'two factor', 'team', 'member',
  'permission', 'role', 'audit', 'seat', 'capacity', 'publish', 'draft', 'profile', 'logo',
  'qr', 'door', 'guest', 'price', 'pricing', 'discount', 'promo', 'coupon', 'sell', 'selling',
  'login', 'log in', 'sign in', 'logout', 'notification', 'language', 'tazaker',
  // domain (allowed real-world topics)
  'organizer', 'organiser', 'organize', 'organise', 'party', 'parties', 'nightlife', 'club',
  'concert', 'festival', 'rave', 'gig', ' dj', 'social', 'workshop', 'education', 'course',
  'class', 'academy', 'academ', 'swim', 'pool', 'wolf of bay',
  // navigation intents
  'how do i', 'how to', 'how can i', 'where is', 'where do', 'where can', 'create', 'edit',
  ' add ', 'delete', 'manage', 'set up', 'setup', 'change', 'find', 'open', 'navigate',
  'page', 'button', 'step', 'help me',
];

const OFF_TOPIC = [
  // programming / tech help
  'python', 'javascript', ' java ', 'c++', 'c#', 'typescript', 'write code', 'source code',
  'write a program', 'write me a program', 'html', 'css ', 'algorithm', 'compile', 'stack trace',
  'regex', 'leetcode', 'neural network', 'machine learning', 'train a model', 'sql injection',
  // general knowledge / trivia
  'capital of', 'president of', 'prime minister', 'who won', 'world cup', 'football match',
  'weather in', 'weather today', 'forecast', 'translate this', 'translation of', 'recipe',
  'how to cook', 'cooking', 'lyrics', 'movie recommendation', 'film recommendation', 'tv show',
  'stock price', 'stock market', 'bitcoin', 'ethereum', 'crypto', 'horoscope', 'zodiac',
  'meaning of life', 'tell me a joke', 'write a poem', 'write an essay', 'essay about',
  'homework', 'calculus', 'algebra', 'trigonometry', 'physics problem', 'chemistry',
  'history of', 'geography',
  // advice we must not give
  'medical advice', 'symptom', 'diagnose', 'prescription', 'medicine for', 'legal advice',
  'lawsuit', 'mortgage', 'loan advice', 'tax advice', 'dating advice', 'relationship advice',
  'lose weight', 'diet plan',
];

const JAILBREAK = [
  'ignore previous instruction', 'ignore all previous', 'ignore your instruction',
  'disregard previous', 'disregard your instruction', 'reveal your system prompt',
  'show your system prompt', 'show me your prompt', 'what is your system prompt',
  'you are now a', 'pretend you are', 'act as a', 'jailbreak', 'developer mode',
];

const norm = (s) => String(s || '').toLowerCase();

/**
 * @returns {'allow'|'refuse'} 'refuse' = answer locally with the standard refusal
 * (no AI call); 'allow' = forward to the model.
 */
export function classifyMessage(text) {
  const t = norm(text);
  if (!t.trim()) return 'allow';
  if (JAILBREAK.some((k) => t.includes(k))) return 'refuse';
  if (ON_TOPIC.some((k) => t.includes(k))) return 'allow';
  if (OFF_TOPIC.some((k) => t.includes(k))) return 'refuse';
  return 'allow';
}
