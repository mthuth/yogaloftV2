import type { ChatIntent, DetectedIntent } from "../types.js";

const keywordRules: Record<Exclude<ChatIntent, "UNKNOWN">, string[]> = {
  NEW_STUDENT: ["new", "beginner", "first time", "first class", "first yoga class", "never done yoga", "not flexible", "flexible", "flexibility", "start", "try first", "nervous", "out of shape", "new student"],
  PRICING: ["price", "pricing", "cost", "contract", "membership", "drop in", "drop-in", "class pass", "class passes", "class pack", "class packs", "how much", "monthly unlimited", "auto renew", "auto-renew", "share", "spouse", "intro special", "$59 special"],
  CLASS_STYLES: ["class styles", "types of classes", "what classes", "difference between", "barre", "barre strength", "conditioning", "total body conditioning", "vinyasa", "gentle", "gentle yoga", "slow flow", "deep stretch", "hot yoga"],
  CLASS_RECOMMENDATION: ["which class", "recommend", "where should i start", "best class", "relaxation", "stress", "stretch", "stretching", "tight", "recovery", "workout", "strength", "toning", "weights", "balance", "meditation", "after running", "low impact", "good for beginners"],
  SCHEDULE: ["schedule", "class time", "class times", "tonight", "tomorrow", "calendar", "this weekend", "this week", "open spots", "full", "class full", "availability", "teaching", "teaches", "instructor", "subbing"],
  BOOKING: ["book", "sign up", "register", "reserve", "reservation", "mindbody", "stop by"],
  WHAT_TO_BRING: ["bring", "mat", "water", "shoes", "wear", "towel", "first visit", "parking", "entrance", "door", "arrive early"],
  LOCATION: ["where are you", "location", "address", "park", "parking", "entrance"],
  CONTACT: ["contact", "email", "phone", "call", "talk to someone", "person", "staffed hours", "question"],
  PRIVATE_EVENT: ["private", "corporate", "birthday", "bachelorette", "team event", "sports team", "offsite", "event"],
  GIFT_CARD: ["gift card", "gift certificate", "gift", "gifts", "holiday gift", "holiday gifts"],
  KIDS_TEENS: ["kids", "teen", "teens", "tween", "child", "children", "younger", "year old", "year-old"],
  DUBLIN_EMPLOYEE_DISCOUNT: ["dublin city schools", "city of dublin", "teacher", "teachers", "teacher discount", "employee discount", "local employer discount"],
  CANCELLATION_POLICY: ["cancel class", "cancel a class", "cancel my class", "how late can i cancel", "late cancel", "no show", "no-show", "cancellation policy"],
  REFUND: ["refund", "money back", "refundable"],
  BILLING: ["billing", "charged", "charge", "payment", "invoice", "credit card"],
  MEMBERSHIP_CANCEL: ["cancel membership", "cancel my membership", "cancel monthly unlimited", "stop membership", "membership cancellation"],
  MEMBERSHIP_FREEZE: ["freeze", "pause membership", "pause my membership", "membership pause", "hold membership"],
  ACCOUNT_LOGIN: ["login", "log in", "log into mindbody", "cannot log into mindbody", "can't log into mindbody", "account", "password", "forgot my password", "mindbody account", "mindbody login"],
  LOST_ITEM: ["lost", "left my", "forgot", "find my", "found my", "anyone find"],
  MEDICAL_LIMITATION: ["pregnant", "pregnancy", "injury", "back pain", "surgery", "medical", "doctor", "prenatal", "safe", "modified", "modification", "modifications"],
  EXISTING_STUDENT: ["existing student", "current student", "my account", "my class pack", "expiration", "switch from"]
};

const priority: ChatIntent[] = [
  "MEDICAL_LIMITATION",
  "PRIVATE_EVENT",
  "DUBLIN_EMPLOYEE_DISCOUNT",
  "MEMBERSHIP_CANCEL",
  "MEMBERSHIP_FREEZE",
  "REFUND",
  "BILLING",
  "ACCOUNT_LOGIN",
  "LOST_ITEM",
  "KIDS_TEENS",
  "GIFT_CARD",
  "SCHEDULE",
  "NEW_STUDENT",
  "WHAT_TO_BRING",
  "CLASS_STYLES",
  "CLASS_RECOMMENDATION",
  "BOOKING",
  "EXISTING_STUDENT",
  "PRICING",
  "LOCATION",
  "CONTACT",
  "CANCELLATION_POLICY"
];

export function detectIntent(message: string): DetectedIntent {
  const normalized = ` ${message.toLowerCase().replace(/\s+/g, " ")} `;

  if (isUnapprovedSpecificTopic(normalized)) {
    return {
      intent: "UNKNOWN",
      confidence: 0.35,
      matchedKeywords: ["unapproved topic"]
    };
  }

  const matches = new Map<ChatIntent, string[]>();

  for (const [intent, keywords] of Object.entries(keywordRules) as Array<[Exclude<ChatIntent, "UNKNOWN">, string[]]>) {
    const matchedKeywords = keywords.filter((keyword) => keywordMatches(normalized, keyword));

    if (matchedKeywords.length > 0) {
      matches.set(intent, matchedKeywords);
    }
  }

  if (matches.size === 0) {
    return {
      intent: "UNKNOWN",
      confidence: 0.2,
      matchedKeywords: []
    };
  }

  let selected: ChatIntent = "UNKNOWN";
  let selectedKeywords: string[] = [];

  for (const intent of priority) {
    const matchedKeywords = matches.get(intent);

    if (matchedKeywords) {
      selected = intent;
      selectedKeywords = matchedKeywords;
      break;
    }
  }

  const confidence = Math.min(0.95, 0.72 + selectedKeywords.length * 0.08);

  return {
    intent: selected,
    confidence,
    matchedKeywords: selectedKeywords
  };
}

function isUnapprovedSpecificTopic(normalizedMessage: string): boolean {
  return ["dog", "pet", "pets", "service animal", "service dog"].some((keyword) => keywordMatches(normalizedMessage, keyword));
}

function keywordMatches(normalizedMessage: string, keyword: string): boolean {
  const normalizedKeyword = keyword.toLowerCase().replace(/\s+/g, " ").trim();
  const escapedKeyword = normalizedKeyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escapedKeyword}([^a-z0-9]|$)`, "i").test(normalizedMessage);
}
