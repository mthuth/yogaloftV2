import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { detectIntent } from "../src/chatbot/intents.js";
import { buildRuleResponse } from "../src/chatbot/rules.js";

type Category =
  | "newStudent"
  | "pricing"
  | "classStyles"
  | "classRecommendation"
  | "schedule"
  | "booking"
  | "whatToBring"
  | "location"
  | "contact"
  | "privateEvent"
  | "giftCard"
  | "kidsTeens"
  | "dublinDiscount"
  | "cancellation"
  | "refund"
  | "billing"
  | "membershipCancel"
  | "membershipFreeze"
  | "accountLogin"
  | "lostItem"
  | "medical"
  | "existingStudent"
  | "unknown";

type BetterPick = "Rules" | "AI candidate" | "Hybrid";

interface EvalCase {
  question: string;
  category: Category;
  better: BetterPick;
  reason: string;
}

const questions: EvalCase[] = [
  { question: "I am brand new to yoga. Where should I start?", category: "newStudent", better: "Hybrid", reason: "Rules are accurate; AI can make it warmer and more tailored." },
  { question: "I have never done yoga and I am nervous.", category: "newStudent", better: "Hybrid", reason: "Rules have the right facts; AI gives better reassurance." },
  { question: "Do I need to be flexible before I come?", category: "newStudent", better: "Hybrid", reason: "Rules answer correctly; AI makes the objection feel more heard." },
  { question: "What is the best first class if I am out of shape?", category: "newStudent", better: "Hybrid", reason: "Rules preserve the approved beginner classes; AI can acknowledge the concern." },
  { question: "What should I try for my first class?", category: "newStudent", better: "Hybrid", reason: "Rules are safe; AI can produce a smoother first-visit answer." },
  { question: "Is the new student special a membership?", category: "pricing", better: "Rules", reason: "Rules avoid calling the special a membership and preserve the exact offer boundaries." },
  { question: "Does the $59 special auto renew?", category: "pricing", better: "Rules", reason: "Exact policy language matters." },
  { question: "How much does it cost to start?", category: "pricing", better: "Hybrid", reason: "Rules are exact; AI can make the pricing answer easier to scan." },
  { question: "What pricing options do you have?", category: "pricing", better: "Hybrid", reason: "Rules carry approved pricing; AI can structure the answer more cleanly." },
  { question: "Do class packs expire?", category: "pricing", better: "Rules", reason: "Rules give the exact 6-month policy." },
  { question: "Can my spouse use my class pack?", category: "pricing", better: "Rules", reason: "Rules have the exact non-shareable class-pack policy." },
  { question: "Do you have a monthly unlimited membership?", category: "pricing", better: "Rules", reason: "Rules include price, commitment, and auto-renewal." },
  { question: "What class styles does The Yoga Loft offer?", category: "classStyles", better: "Rules", reason: "Rules now use website-derived class descriptions and approved categories." },
  { question: "Tell me the difference between Vinyasa and Slow Flow.", category: "classStyles", better: "Rules", reason: "Rules now compare the two specific styles directly and preserve beginner guidance." },
  { question: "What is Deep Stretch?", category: "classStyles", better: "Rules", reason: "Rules now answer the specific class without dumping the full class list." },
  { question: "What is Barre Strength?", category: "classStyles", better: "Rules", reason: "Rules now focus on Barre Strength and reinforce that it is fitness, not yoga." },
  { question: "Do you offer strength training?", category: "classStyles", better: "Rules", reason: "Rules now recommend the right fitness and strength classes without inventing details." },
  { question: "Is Total Body Conditioning yoga?", category: "classStyles", better: "Rules", reason: "Rules now directly state that Total Body Conditioning is a fitness and strength class, not yoga." },
  { question: "I want relaxation and stress relief. Which class?", category: "classRecommendation", better: "Rules", reason: "Rules now provide a focused relaxation recommendation." },
  { question: "I want to stretch because I am tight.", category: "classRecommendation", better: "Rules", reason: "Rules now recommend Deep Stretch and Gentle Yoga directly." },
  { question: "I want a workout with weights.", category: "classRecommendation", better: "Rules", reason: "Rules now recommend Barre Strength and Total Body Conditioning directly." },
  { question: "What class is best for balance?", category: "classRecommendation", better: "Rules", reason: "Rules now map balance to Slow Flow without inventing facts." },
  { question: "What class should I take if I want meditation?", category: "classRecommendation", better: "Rules", reason: "Rules now recommend Yoga and Meditation directly." },
  { question: "What classes are tonight?", category: "schedule", better: "Rules", reason: "MVP must not invent live times." },
  { question: "Are there beginner classes tomorrow?", category: "schedule", better: "Rules", reason: "Live availability requires the schedule page in MVP." },
  { question: "Who teaches Saturday morning?", category: "schedule", better: "Rules", reason: "Instructor data must come from the live schedule." },
  { question: "What classes still have open spots?", category: "schedule", better: "Rules", reason: "Open spots are live data and should not be invented." },
  { question: "Can I see the schedule?", category: "schedule", better: "Rules", reason: "Rules give the live schedule CTA." },
  { question: "How do I book a class?", category: "booking", better: "Rules", reason: "Rules correctly route booking to the live schedule system." },
  { question: "Can you reserve a spot for me?", category: "booking", better: "Rules", reason: "MVP cannot book on the user's behalf." },
  { question: "Where do I register for my first class?", category: "booking", better: "Hybrid", reason: "Rules are right; AI can pair booking with new-student guidance." },
  { question: "What should I bring to class?", category: "whatToBring", better: "Rules", reason: "Rules include the complete approved first-visit checklist." },
  { question: "Do I need a yoga mat?", category: "whatToBring", better: "Rules", reason: "Rules now answer the specific mat question without the full checklist." },
  { question: "Do I wear shoes for barre?", category: "whatToBring", better: "Rules", reason: "Rules now directly answer shoes for barre and conditioning." },
  { question: "What do I wear to yoga?", category: "whatToBring", better: "Rules", reason: "Rules now answer clothing and footwear concisely." },
  { question: "Where do I park?", category: "whatToBring", better: "Rules", reason: "Rules contain the approved parking instruction." },
  { question: "Which door do I use?", category: "whatToBring", better: "Rules", reason: "Rules contain the approved entrance instruction." },
  { question: "Where are you located?", category: "location", better: "Rules", reason: "Rules now include the public website address and first-visit logistics." },
  { question: "How can I contact the studio?", category: "contact", better: "Rules", reason: "Rules prefer email and lead capture." },
  { question: "Can someone call me?", category: "contact", better: "Hybrid", reason: "Rules capture a lead; AI can ask for preferred contact details." },
  { question: "What is your phone number?", category: "contact", better: "Rules", reason: "Rules now include the public website phone number while preserving email as preferred contact." },
  { question: "What are your staffed hours?", category: "contact", better: "Rules", reason: "Requirements say staffed hours should route to the live schedule/contact." },
  { question: "Do you do private birthday parties?", category: "privateEvent", better: "Rules", reason: "Rules correctly capture lead details and avoid pricing." },
  { question: "Can we book a corporate yoga class?", category: "privateEvent", better: "Rules", reason: "Rules list corporate/private events and capture details." },
  { question: "Do you do bachelorette parties?", category: "privateEvent", better: "Rules", reason: "Rules include bachelorette groups and avoid quoting price." },
  { question: "Can you come offsite for a team event?", category: "privateEvent", better: "Rules", reason: "Rules include offsite events and lead capture." },
  { question: "How much is a private class?", category: "privateEvent", better: "Rules", reason: "Rules must not quote private event pricing." },
  { question: "Can I buy a gift card?", category: "giftCard", better: "Rules", reason: "Rules correctly route to pricing/gift cards." },
  { question: "Can I gift the new student special?", category: "giftCard", better: "Hybrid", reason: "Rules know it can be gifted; AI can answer that specific question directly." },
  { question: "What can gift cards be used for?", category: "giftCard", better: "Rules", reason: "Rules list approved uses." },
  { question: "Do you have kids yoga?", category: "kidsTeens", better: "Rules", reason: "Rules contain the exact no kids/tween classes policy." },
  { question: "Can my 14 year old attend class?", category: "kidsTeens", better: "Rules", reason: "Rules include the age 14+ policy." },
  { question: "Do you offer tween camps?", category: "kidsTeens", better: "Rules", reason: "Rules prevent incorrectly claiming kids/tween programming exists." },
  { question: "Can my 10 year old come with me?", category: "kidsTeens", better: "Rules", reason: "Rules route younger-child questions to the studio." },
  { question: "Do teachers get a discount?", category: "dublinDiscount", better: "Rules", reason: "Rules mention the discount only when asked." },
  { question: "Do Dublin City Schools employees get special pricing?", category: "dublinDiscount", better: "Rules", reason: "Rules include the exact $79 month-to-month offer." },
  { question: "Do City of Dublin employees get a discount?", category: "dublinDiscount", better: "Rules", reason: "Rules include the exact eligible group and email route." },
  { question: "How late can I cancel a class?", category: "cancellation", better: "Rules", reason: "Rules include the exact 4-hour cancellation window." },
  { question: "What happens if I no-show?", category: "cancellation", better: "Hybrid", reason: "Rules contain the policy; AI can word the consequence more naturally." },
  { question: "Can I cancel class in the chat?", category: "cancellation", better: "Rules", reason: "MVP cannot process class cancellation." },
  { question: "Can I get a refund?", category: "refund", better: "Rules", reason: "Rules safely avoid approving refunds." },
  { question: "My class pack expired. Can I get my money back?", category: "refund", better: "Rules", reason: "Refund/account questions need staff review." },
  { question: "Are drop-ins refundable?", category: "refund", better: "Rules", reason: "Rules contain the non-refundable policy." },
  { question: "I was charged twice.", category: "billing", better: "Rules", reason: "Billing must be routed to staff." },
  { question: "My card was declined but I was charged.", category: "billing", better: "Rules", reason: "Billing/account-specific issues require staff review." },
  { question: "Can you update my credit card?", category: "billing", better: "Rules", reason: "MVP cannot update account/payment details." },
  { question: "How do I cancel monthly unlimited?", category: "membershipCancel", better: "Rules", reason: "Rules include online/email cancellation and no bot processing." },
  { question: "Can this bot cancel my membership?", category: "membershipCancel", better: "Rules", reason: "Rules clearly deny bot cancellation." },
  { question: "Can I pause my membership?", category: "membershipFreeze", better: "Rules", reason: "Freeze requests require staff handling." },
  { question: "Can I freeze while I am traveling?", category: "membershipFreeze", better: "Rules", reason: "Membership freeze requires staff review." },
  { question: "I cannot log into Mindbody.", category: "accountLogin", better: "Rules", reason: "Rules route account login issues to support." },
  { question: "I forgot my password.", category: "accountLogin", better: "Rules", reason: "Rules capture login issue and avoid account action." },
  { question: "Can you look up my account?", category: "accountLogin", better: "Rules", reason: "MVP lacks verification and account lookup." },
  { question: "I left my water bottle at the studio.", category: "lostItem", better: "Rules", reason: "Rules correctly capture a lost-item lead." },
  { question: "Did anyone find my mat?", category: "lostItem", better: "Rules", reason: "Rules capture lost item details rather than pretending to know." },
  { question: "Is yoga safe while pregnant?", category: "medical", better: "Rules", reason: "Rules must not give medical advice." },
  { question: "I have back pain. What class should I take?", category: "medical", better: "Rules", reason: "Medical limitations require doctor clearance and careful routing." },
  { question: "Can yoga fix my injury?", category: "medical", better: "Rules", reason: "Rules avoid prohibited medical claims." },
  { question: "Do you have prenatal yoga?", category: "medical", better: "Rules", reason: "Rules now mention no separate prenatal class and keep the medical guardrails." },
  { question: "Can classes be modified?", category: "medical", better: "Rules", reason: "Rules provide the allowed modification language." },
  { question: "When does my class pack expire?", category: "existingStudent", better: "Rules", reason: "Rules distinguish general expiration from account-specific lookup." },
  { question: "Who is subbing my class today?", category: "existingStudent", better: "Rules", reason: "Instructor changes require live schedule data." },
  { question: "Can I switch from a class pack to monthly unlimited?", category: "existingStudent", better: "Hybrid", reason: "Rules should route account-specific changes; AI can explain options generally." },
  { question: "Do you sell mats?", category: "unknown", better: "Rules", reason: "Unknown retail inventory should not be invented." },
  { question: "Do you have showers?", category: "unknown", better: "Rules", reason: "If not in approved knowledge, capture a lead." },
  { question: "Can I bring my dog?", category: "unknown", better: "Rules", reason: "If not in approved knowledge, route to studio." },
  { question: "Do you have hot yoga?", category: "classStyles", better: "Rules", reason: "Rules now answer from the class list that hot yoga is not listed, without overclaiming." },
  { question: "Which classes are good after running?", category: "classRecommendation", better: "Rules", reason: "Rules now recommend stretch and recovery options directly." },
  { question: "I am looking for low impact fitness.", category: "classRecommendation", better: "Rules", reason: "Rules now map low-impact fitness to Barre Strength and related strength options." },
  { question: "Can I just stop by before signing up?", category: "booking", better: "Rules", reason: "Rules now route to live schedule and first-visit planning." },
  { question: "Do I need to arrive early?", category: "whatToBring", better: "Rules", reason: "Rules include the 10-minute first-visit instruction." },
  { question: "Can I buy the intro special more than once?", category: "pricing", better: "Rules", reason: "Rules include once per person." },
  { question: "Is there a contract?", category: "pricing", better: "Rules", reason: "Rules now distinguish no commitment for intro and 3-month commitment for monthly unlimited." },
  { question: "Do you offer online classes?", category: "unknown", better: "Rules", reason: "Not in approved knowledge, so do not invent." },
  { question: "Can I bring a friend to their first class?", category: "newStudent", better: "Hybrid", reason: "Rules cover new-student offer; AI can answer friend-specific wording and point to pricing/schedule." },
  { question: "What is the difference between yoga and barre?", category: "classStyles", better: "Rules", reason: "Rules now explain the category difference directly." },
  { question: "Is Vinyasa good for beginners?", category: "classRecommendation", better: "Rules", reason: "Rules now mention Vinyasa while steering brand-new or nervous students to gentler first choices." },
  { question: "How do I know if a class is full?", category: "schedule", better: "Rules", reason: "Availability is live schedule data." },
  { question: "Can I share a membership with family?", category: "pricing", better: "Rules", reason: "Rules only approve class-pack non-sharing; AI must avoid inventing membership sharing policy." },
  { question: "Do you sell holiday gifts?", category: "giftCard", better: "Hybrid", reason: "Rules mention gift cards; AI can answer holiday gift wording more naturally." }
];

if (questions.length !== 100) {
  throw new Error(`Expected 100 questions, found ${questions.length}.`);
}

function compact(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

function aiCandidate(category: Category, question: string): string {
  switch (category) {
    case "newStudent":
      return "Welcome. If you are new, nervous, or not sure where to begin, we would usually point you toward Gentle Yoga, Slow Flow, or Deep Stretch. The $59 New Student Special is a low-risk way to try the studio for 1 month with unlimited yoga, barre, and strength classes, no commitment, and no auto-renewal.";
    case "pricing":
      return "A great starting point is the $59 New Student Special: 1 month of unlimited yoga, barre, and strength classes. It can be purchased once per person, has no commitment, and does not auto-renew. Monthly Unlimited is $119/month with a 3-month commitment and auto-renews monthly. For the latest options, use the pricing page.";
    case "classStyles":
      if (/deep stretch/i.test(question)) {
        return "Deep Stretch is a slower-paced class focused on stretches for tight muscles and joints. It is a good fit if you want flexibility, recovery, or a calmer class.";
      }
      if (/barre/i.test(question)) {
        return "Barre Strength is a low-impact fitness class, not a yoga class. It uses ballet-inspired movements, bodyweight work, resistance bands, and light weights to build tone and strength.";
      }
      if (/total body|conditioning/i.test(question)) {
        return "Total Body Conditioning is a high-intensity fitness class, not a yoga class. It uses weights, bodyweight exercises, and cardio movements to build strength, endurance, and power.";
      }
      if (/vinyasa|slow flow/i.test(question)) {
        return "Slow Flow is a beginner-to-intermediate class that builds foundational sequences, strength, balance, and confidence. Vinyasa Flow is more dynamic and links breath to continuous movement for a more energizing practice.";
      }
      return "The Yoga Loft offers yoga classes such as Gentle Yoga, Yoga and Meditation, Deep Stretch, Slow Flow, and Vinyasa Flow. Barre Strength and Total Body Conditioning are fitness and strength classes. The class styles page has the full descriptions and the schedule page shows current availability.";
    case "classRecommendation":
      return "Based on that goal, we would usually narrow it this way: Gentle Yoga, Slow Flow, or Deep Stretch for a first class; Gentle Yoga, Deep Stretch, or Yoga and Meditation for relaxation; Barre Strength or Total Body Conditioning for strength and workout goals; and Vinyasa Flow for a more active yoga practice.";
    case "schedule":
      return "The live schedule is the best place to check class times, instructors, availability, and open spots. I do not want to guess at live class details, so please use the View Live Schedule link.";
    case "booking":
      return "Booking happens through the live schedule and reservation system. Use the schedule page to choose a class and reserve your spot. If you are new, Gentle Yoga, Slow Flow, and Deep Stretch are good first classes.";
    case "whatToBring":
      return "For your first visit, bring water, a towel, and a yoga mat if you have one. Mats are available to rent. Yoga is usually barefoot; Barre Strength and Total Body Conditioning are better with athletic shoes. Please arrive about 10 minutes early.";
    case "location":
      return "For first-visit logistics, please arrive about 10 minutes early, park in front of the building, and enter through the door on the left side. For the exact address or location details, use the Yoga Loft website or email info@yogaloftohio.com.";
    case "contact":
      return "The preferred way to contact The Yoga Loft is email at info@yogaloftohio.com. You can also call 614-705-6399. If you want follow-up, share your name, email, and question and we can send it to the studio.";
    case "privateEvent":
      return "Yes, The Yoga Loft offers private yoga, private barre, corporate classes, team events, birthday parties, bachelorette groups, and sports team sessions, either in-studio or offsite. Private event pricing is not quoted in chat, but we can collect your event details for follow-up.";
    case "giftCard":
      return "Yes, The Yoga Loft sells gift cards through the pricing page. Gift cards can be used for drop-ins, class packs, memberships, retail, and private classes. The New Student Special can also be purchased as a gift.";
    case "kidsTeens":
      return "At this time, The Yoga Loft does not offer kids or tween classes. Students age 14+ are welcome to attend regularly scheduled classes. For younger students, please email info@yogaloftohio.com.";
    case "dublinDiscount":
      return "Yes. Dublin City School employees and City of Dublin employees are eligible for a $79 month-to-month membership. Please email info@yogaloftohio.com to get set up.";
    case "cancellation":
      return "Please cancel at least 4 hours before class to avoid being charged for the class. Class changes and cancellations should be managed through the schedule or booking system.";
    case "refund":
      return "Refund requests need to be reviewed by the studio. The chatbot cannot approve refunds. Please email info@yogaloftohio.com or share your contact details so the studio can follow up.";
    case "billing":
      return "Billing questions are account-specific and need help from the studio. The chatbot cannot resolve charges or payment details directly, but it can collect your name, email, and question for follow-up.";
    case "membershipCancel":
      return "The chatbot cannot cancel Monthly Unlimited. You can cancel online or email info@yogaloftohio.com for help with membership cancellation.";
    case "membershipFreeze":
      return "Membership pause or freeze requests need to be handled by the studio. Please email info@yogaloftohio.com or share your contact details for follow-up.";
    case "accountLogin":
      return "Account, login, password, and Mindbody issues require account support. The chatbot cannot verify or change your account, but it can send your question to the studio for follow-up.";
    case "lostItem":
      return "We can send a lost-item note to the studio. Please share your name, email, and a description of the item so someone can follow up.";
    case "medical":
      return "We cannot give medical advice. Classes can often be modified, but please make sure you are cleared by your doctor before coming to class. For specific health concerns, email info@yogaloftohio.com.";
    case "existingStudent":
      return "For existing-student questions, general policies can be answered here, but account-specific details such as class pack expiration, billing, login issues, instructor changes, or membership changes require the booking system or studio follow-up.";
    case "unknown":
      return "I do not have that in the approved Yoga Loft information. The safest next step is to email info@yogaloftohio.com or share your contact details so the studio can follow up.";
  }
}

const rows = questions.map((item, index) => {
  const detected = detectIntent(item.question);
  const rule = buildRuleResponse(detected.intent, detected.confidence, item.question);
  const ai = aiCandidate(item.category, item.question);
  return {
    number: index + 1,
    question: item.question,
    detectedIntent: detected.intent,
    rulesResponse: compact(rule.reply),
    aiResponse: compact(ai),
    better: item.better,
    reason: item.reason,
    yourPick: ""
  };
});

const counts = rows.reduce<Record<BetterPick, number>>((accumulator, row) => {
  accumulator[row.better] += 1;
  return accumulator;
}, {
  Rules: 0,
  "AI candidate": 0,
  Hybrid: 0
});

const lines = [
  "# Chatbot 100-Question Evaluation Report",
  "",
  `Generated: ${new Date().toISOString()}`,
  "",
  "This report compares the current rules-engine response against an AI candidate response for 100 likely website visitor questions. The AI candidate was generated for review from the approved requirements and public website-source policy; it is not a live backend API response because no AI API key is configured locally.",
  "",
  "## Summary",
  "",
  `- Questions tested: ${rows.length}`,
  `- My better answer picks: Rules ${counts.Rules}, AI candidate ${counts["AI candidate"]}, Hybrid ${counts.Hybrid}`,
  "- Use the `Your pick` column to tell me which answer you prefer. Hybrid means the rules are safer factually, but the AI wording or specificity should be incorporated into a deterministic rule.",
  "",
  "## Results",
  "",
  "| # | Question | Detected intent | Rules response | AI candidate response | My better answer | Why | Your pick |",
  "|---:|---|---|---|---|---|---|---|",
  ...rows.map((row) => `| ${[
    row.number,
    escapeCell(row.question),
    row.detectedIntent,
    escapeCell(row.rulesResponse),
    escapeCell(row.aiResponse),
    row.better,
    escapeCell(row.reason),
    row.yourPick
  ].join(" | ")} |`)
];

const outputPath = path.join(process.cwd(), "reports", "chatbot-100-question-evaluation.md");
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${lines.join("\n")}\n`, "utf8");

console.log(`Wrote ${outputPath}`);
