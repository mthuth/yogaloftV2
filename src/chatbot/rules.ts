import { knowledge } from "../data/knowledge.js";
import type { ChatIntent, ChatResponse, Cta, LeadPrompt } from "../types.js";

interface RuleResponse extends ChatResponse {
  matchedRuleId: string;
}

const scheduleCta: Cta = {
  label: "View Live Schedule",
  url: knowledge.studio.schedule
};

const pricingCta: Cta = {
  label: "View New Student Special",
  url: knowledge.studio.pricing
};

const classStylesCta: Cta = {
  label: "View Class Styles",
  url: knowledge.studio.classStyles
};

const contactCta: Cta = {
  label: "Email The Yoga Loft",
  url: `mailto:${knowledge.studio.email}`
};

function leadPrompt(interestType: string, message: string, requiredFields: string[]): LeadPrompt {
  return {
    interestType,
    message,
    requiredFields
  };
}

function hasAny(message: string, patterns: Array<string | RegExp>): boolean {
  const normalized = message.toLowerCase();
  return patterns.some((pattern) => typeof pattern === "string" ? normalized.includes(pattern) : pattern.test(normalized));
}

function firstVisitChecklist(): string {
  return "For your first class, bring water, a towel, and a yoga mat if you have one. Mats are available to rent. For yoga, students usually practice barefoot. For Barre Strength or Total Body Conditioning, athletic shoes are recommended. Please arrive about 10 minutes early, park in front of the building, and enter through the door on the left side.";
}

export function buildRuleResponse(intent: ChatIntent, confidence: number, message = ""): RuleResponse {
  const question = message.toLowerCase();

  switch (intent) {
    case "NEW_STUDENT":
      if (hasAny(question, ["membership"])) {
        return {
          matchedRuleId: "new_student_special_not_membership",
          reply: "The $59 New Student Special is a low-risk intro offer, not a monthly membership. It gives you 1 month of unlimited yoga, barre, and strength classes, can be purchased once per person, has no commitment, and does not auto-renew.",
          intent,
          source: "rules",
          confidence,
          cta: [pricingCta, scheduleCta]
        };
      }

      if (hasAny(question, ["friend"])) {
        return {
          matchedRuleId: "new_student_friend_default",
          reply: "Yes, a friend who is new to The Yoga Loft can start with the $59 New Student Special. For a first class, we recommend Gentle Yoga, Slow Flow, or Deep Stretch. They can view the pricing page and live schedule to choose the option that fits best.",
          intent,
          source: "rules",
          confidence,
          cta: [pricingCta, scheduleCta]
        };
      }

      if (hasAny(question, ["vinyasa"])) {
        return {
          matchedRuleId: "new_student_vinyasa_guidance",
          reply: "Vinyasa Flow may be a good fit when you want a more active yoga class, but Gentle Yoga, Slow Flow, or Deep Stretch are usually better first choices if you are brand new or nervous. A great way to try classes is the $59 New Student Special.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, pricingCta, scheduleCta]
        };
      }

      return {
        matchedRuleId: "new_student_default",
        reply: "Welcome. You do not need experience or flexibility to start. We recommend Gentle Yoga, Slow Flow, or Deep Stretch as great first classes. A great way to try the studio is the $59 New Student Special: 1 month of unlimited yoga, barre, and strength classes. It can be purchased once per person, has no commitment, and does not auto-renew.",
        intent,
        source: "rules",
        confidence,
        cta: [pricingCta, scheduleCta]
      };

    case "PRICING":
      if (hasAny(question, ["intro special", "$59 special", "new student special"]) && hasAny(question, ["more than once", "twice", "again", "once"])) {
        return {
          matchedRuleId: "pricing_intro_special_once",
          reply: "The $59 New Student Special can be purchased once per person. It includes 1 month of unlimited yoga, barre, and strength classes, has no commitment, and does not auto-renew.",
          intent,
          source: "rules",
          confidence,
          cta: [pricingCta, scheduleCta]
        };
      }

      if (hasAny(question, ["drop in", "drop-in"])) {
        return {
          matchedRuleId: "pricing_drop_in",
          reply: `The drop-in rate listed on the Yoga Loft pricing page is ${knowledge.pricing.dropIns.price}. If you are new, the $59 New Student Special is usually a better first value because it gives you 1 month of unlimited yoga, barre, and strength classes with no commitment and no auto-renewal.`,
          intent,
          source: "rules",
          confidence,
          cta: [pricingCta]
        };
      }

      if (hasAny(question, ["membership"]) && hasAny(question, ["share", "family", "spouse"])) {
        return {
          matchedRuleId: "pricing_membership_share_account_specific",
          reply: "Membership sharing is account-specific and is not something the chatbot should guess about. Please email info@yogaloftohio.com so the studio can confirm the right option. Class packs are tied to an individual account and cannot be shared.",
          intent,
          source: "lead_capture",
          confidence,
          cta: [contactCta],
          leadPrompt: leadPrompt(knowledge.leadTypes.membershipQuestion, "What is your name, email, and membership question?", ["name", "email", "message"])
        };
      }

      if (hasAny(question, ["class pack", "class pass", "expire", "spouse", "share"])) {
        return {
          matchedRuleId: "pricing_class_packs",
          reply: "Class packs are tied to an individual account and cannot be shared. The 5 Class Package is $115 and expires 3 months from purchase. The 10 Class Package is $200 and the 20 Class Package is $300; both expire 6 months from purchase. For account-specific expiration questions, please use the booking system or email info@yogaloftohio.com.",
          intent,
          source: "rules",
          confidence,
          cta: [pricingCta, contactCta]
        };
      }

      if (hasAny(question, ["auto renew", "auto-renew", "contract", "commitment"])) {
        return {
          matchedRuleId: "pricing_commitment_auto_renew",
          reply: "The $59 New Student Special has no commitment and does not auto-renew. Monthly Unlimited is $119/month, has a 3-month commitment, and auto-renews monthly. The pricing page also lists no-contract prepaid options, including 1 Month of Yoga, 6 Months of Yoga, and Yearly Unlimited.",
          intent,
          source: "rules",
          confidence,
          cta: [pricingCta]
        };
      }

      return {
        matchedRuleId: "pricing_default",
        reply: "If you are new or getting started, the $59 New Student Special is usually the best first option. It gives you 1 month of unlimited yoga, barre, and strength classes, can be purchased once per person, has no commitment, and does not auto-renew. Monthly Unlimited is $119/month with a 3-month commitment and auto-renews monthly. The pricing page also lists drop-ins, class packages, and prepaid unlimited options.",
        intent,
        source: "rules",
        confidence,
        cta: [pricingCta]
      };

    case "CLASS_STYLES":
      if (hasAny(question, ["vinyasa"]) && hasAny(question, ["beginner", "beginners", "first", "new", "nervous"])) {
        return {
          matchedRuleId: "class_styles_vinyasa_beginner_guidance",
          reply: "Vinyasa Flow is a dynamic, full-body yoga class that links breath to continuous movement, so it may be a good fit if you want a more active practice. If you are brand new or nervous, Gentle Yoga, Slow Flow, or Deep Stretch are usually better first choices.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, pricingCta, scheduleCta]
        };
      }

      if (hasAny(question, ["difference between vinyasa and slow flow", "vinyasa and slow flow", "slow flow and vinyasa"])) {
        return {
          matchedRuleId: "class_styles_vinyasa_vs_slow_flow",
          reply: `Slow Flow is a beginner-to-intermediate class: ${knowledge.classes.descriptions["Slow Flow"]} Vinyasa Flow is more active: ${knowledge.classes.descriptions["Vinyasa Flow"]} If you are brand new or nervous, Slow Flow is usually the better first choice.`,
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["difference between yoga and barre", "yoga and barre"])) {
        return {
          matchedRuleId: "class_styles_yoga_vs_barre",
          reply: "Yoga classes at The Yoga Loft include Gentle Yoga, Slow Flow, Deep Stretch, Yoga and Meditation, and Vinyasa Flow. Barre Strength is a fitness class, not a yoga class; it uses low-impact barre-inspired movements, bodyweight exercises, resistance bands, and light weights to tone and strengthen.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["hot yoga"])) {
        return {
          matchedRuleId: "class_styles_hot_yoga_not_listed",
          reply: "Hot yoga is not listed in the approved class styles we have for The Yoga Loft. Current yoga styles include Gentle Yoga, Yoga and Meditation, Deep Stretch, Slow Flow, and Vinyasa Flow. Please check the live schedule for the current class lineup.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      for (const className of [...knowledge.classes.yoga, ...knowledge.classes.fitnessStrength]) {
        if (hasAny(question, [className.toLowerCase()])) {
          const category = knowledge.classes.fitnessStrength.includes(className as typeof knowledge.classes.fitnessStrength[number]) ? "fitness/strength class" : "yoga class";
          return {
            matchedRuleId: `class_styles_${className.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
            reply: `${className} is a ${category} at The Yoga Loft. ${knowledge.classes.descriptions[className as keyof typeof knowledge.classes.descriptions]}`,
            intent,
            source: "rules",
            confidence,
            cta: [classStylesCta, scheduleCta]
          };
        }
      }

      return {
        matchedRuleId: "class_styles_default",
        reply: [
          "The Yoga Loft offers yoga, barre, and strength classes for a range of goals and experience levels.",
          "",
          "Yoga classes:",
          `Gentle Yoga: ${knowledge.classes.descriptions["Gentle Yoga"]}`,
          `Yoga and Meditation: ${knowledge.classes.descriptions["Yoga and Meditation"]}`,
          `Deep Stretch: ${knowledge.classes.descriptions["Deep Stretch"]}`,
          `Slow Flow: ${knowledge.classes.descriptions["Slow Flow"]}`,
          `Vinyasa Flow: ${knowledge.classes.descriptions["Vinyasa Flow"]}`,
          "",
          "Barre and strength classes:",
          `Barre Strength: ${knowledge.classes.descriptions["Barre Strength"]}`,
          `Total Body Conditioning: ${knowledge.classes.descriptions["Total Body Conditioning"]}`,
          "",
          "If you are brand new or nervous, Gentle Yoga, Slow Flow, and Deep Stretch are usually the best first choices."
        ].join("\n"),
        intent,
        source: "rules",
        confidence,
        cta: [classStylesCta, scheduleCta]
      };

    case "CLASS_RECOMMENDATION":
      if (hasAny(question, ["vinyasa", "harder", "more active"])) {
        return {
          matchedRuleId: "class_recommendation_active_yoga",
          reply: "For a more active yoga class, Vinyasa Flow may be a good fit. It is a dynamic class that links breath to continuous movement. If you are brand new or nervous, Gentle Yoga, Slow Flow, or Deep Stretch are usually better first choices.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["meditation"])) {
        return {
          matchedRuleId: "class_recommendation_meditation",
          reply: "For meditation, we recommend Yoga and Meditation. It combines gentle yoga with mindful meditation, breath awareness, focus, and mental clarity. Gentle Yoga and Deep Stretch are also good options if you want a calmer class.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["relaxation", "stress"])) {
        return {
          matchedRuleId: "class_recommendation_relaxation",
          reply: "For relaxation or stress relief, we recommend Gentle Yoga, Deep Stretch, or Yoga and Meditation. These are calmer options focused on easing tension, breath, flexibility, and mindful movement.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["stretch", "tight", "recovery", "after running"])) {
        return {
          matchedRuleId: "class_recommendation_stretch_recovery",
          reply: "For stretching, tight muscles, or recovery, Deep Stretch is usually the best match. Gentle Yoga is another good option if you want something calmer and beginner-friendly.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["balance"])) {
        return {
          matchedRuleId: "class_recommendation_balance",
          reply: "For balance, Slow Flow is a good place to start because it introduces foundational yoga sequences while helping build strength, balance, and confidence. If you are brand new or nervous, Gentle Yoga and Deep Stretch are also comfortable first choices.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      if (hasAny(question, ["strength", "toning", "weights", "workout", "low impact"])) {
        return {
          matchedRuleId: "class_recommendation_strength_workout",
          reply: "For strength, toning, weights, or a workout, we recommend Barre Strength or Total Body Conditioning. These are fitness and strength classes, not yoga classes. Barre Strength is lower impact; Total Body Conditioning is more high-energy.",
          intent,
          source: "rules",
          confidence,
          cta: [classStylesCta, scheduleCta]
        };
      }

      return {
        matchedRuleId: "class_recommendation_default",
        reply: "If you are brand new or nervous, we recommend starting with Gentle Yoga, Slow Flow, or Deep Stretch. For relaxation or stress relief, Gentle Yoga, Deep Stretch, or Yoga and Meditation are good choices. If you want strength, toning, or a workout, Barre Strength and Total Body Conditioning are beginner-friendly fitness classes.",
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta, pricingCta]
      };

    case "SCHEDULE":
      return {
        matchedRuleId: "schedule_mvp_link",
        reply: "I could not load live MINDBODY schedule data right now. The most accurate class times, instructors, availability, open spots, and booking options are on our live schedule.",
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta]
      };

    case "BOOKING":
      if (hasAny(question, ["stop by"])) {
        return {
          matchedRuleId: "booking_stop_by",
          reply: "The best next step is to view the live schedule and reserve a class before coming in. For your first visit, please arrive about 10 minutes early. If you have a question before signing up, email info@yogaloftohio.com.",
          intent,
          source: "rules",
          confidence,
          cta: [scheduleCta, contactCta]
        };
      }

      return {
        matchedRuleId: "booking_mvp_link",
        reply: "You can view classes and reserve your spot through the live schedule. That is the source of truth for booking, availability, instructor changes, and class updates.",
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta]
      };

    case "WHAT_TO_BRING":
      if (hasAny(question, ["mat"])) {
        return {
          matchedRuleId: "first_visit_mat",
          reply: "Bring a yoga mat if you have one. Mats are also available to rent, so you can still come if you do not have your own mat yet.",
          intent,
          source: "rules",
          confidence,
          cta: [scheduleCta]
        };
      }

      if (hasAny(question, ["shoes", "barre", "conditioning"])) {
        return {
          matchedRuleId: "first_visit_shoes",
          reply: "For yoga classes, students usually practice barefoot. For Barre Strength or Total Body Conditioning, athletic shoes are recommended because those are fitness and strength classes.",
          intent,
          source: "rules",
          confidence,
          cta: [scheduleCta]
        };
      }

      if (hasAny(question, ["wear"])) {
        return {
          matchedRuleId: "first_visit_wear",
          reply: "Wear comfortable workout clothes. Yoga classes are usually barefoot, while athletic shoes are recommended for Barre Strength and Total Body Conditioning.",
          intent,
          source: "rules",
          confidence,
          cta: [scheduleCta]
        };
      }

      if (hasAny(question, ["park", "parking"])) {
        return {
          matchedRuleId: "first_visit_parking",
          reply: "For your first visit, park in front of the building and arrive about 10 minutes early.",
          intent,
          source: "rules",
          confidence,
          cta: [scheduleCta]
        };
      }

      if (hasAny(question, ["door", "entrance"])) {
        return {
          matchedRuleId: "first_visit_entrance",
          reply: "For your first visit, enter through the door on the left side of the building. Please arrive about 10 minutes early so you have time to get settled.",
          intent,
          source: "rules",
          confidence,
          cta: [scheduleCta]
        };
      }

      return {
        matchedRuleId: "first_visit_default",
        reply: firstVisitChecklist(),
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta]
      };

    case "LOCATION":
      return {
        matchedRuleId: "location_default",
        reply: `The Yoga Loft is located at ${knowledge.studio.address}. For your first visit, please arrive about 10 minutes early, park in front of the building, and enter through the door on the left side of the building.`,
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta, contactCta]
      };

    case "CONTACT":
      if (hasAny(question, ["phone", "call"])) {
        return {
          matchedRuleId: "contact_phone",
          reply: `You can call The Yoga Loft at ${knowledge.studio.phone}. The preferred contact method is email at ${knowledge.studio.email}, and we can also send your question to the studio for follow-up.`,
          intent,
          source: "lead_capture",
          confidence,
          cta: [contactCta],
          leadPrompt: leadPrompt(knowledge.leadTypes.question, "What is your name, email, phone number, and question?", ["name", "email", "message"])
        };
      }

      return {
        matchedRuleId: "contact_lead_capture",
        reply: "The best way to reach The Yoga Loft is by email at info@yogaloftohio.com. If you would like, we can also send your question to the studio for follow-up.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [contactCta],
        leadPrompt: leadPrompt(knowledge.leadTypes.question, "What is your name, email, and question?", ["name", "email", "message"])
      };

    case "PRIVATE_EVENT":
      return {
        matchedRuleId: "private_event_lead_capture",
        reply: "Yes, we offer private classes and events, including private yoga, private barre, corporate classes, team events, birthday parties, bachelorette groups, and sports team sessions. We can host in-studio or offsite. We do not quote private event pricing in chat, but we can send your details to the studio for follow-up.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [],
        leadPrompt: leadPrompt(knowledge.leadTypes.privateEvent, "Please share your event details and we will follow up.", ["name", "email", "phone", "eventType", "eventDate", "numberOfPeople", "locationPreference", "message"])
      };

    case "GIFT_CARD":
      return {
        matchedRuleId: "gift_card_default",
        reply: "The Yoga Loft sells gift cards through the pricing page. Gift cards can be used for drop-ins, class packs, memberships, retail, and private classes. The New Student Special can also be purchased as a gift.",
        intent,
        source: "rules",
        confidence,
        cta: [{ label: "View Gift Cards", url: knowledge.studio.pricing }]
      };

    case "KIDS_TEENS":
      return {
        matchedRuleId: "kids_teens_default",
        reply: "At this time, we do not have kids or tween classes. Students age 14+ are welcome to attend regularly scheduled classes. For questions about younger students, please email us at info@yogaloftohio.com.",
        intent,
        source: "rules",
        confidence,
        cta: [contactCta, scheduleCta]
      };

    case "DUBLIN_EMPLOYEE_DISCOUNT":
      return {
        matchedRuleId: "dublin_employee_discount_default",
        reply: "Yes. Dublin City School employees and City of Dublin employees are eligible for a $79 month-to-month membership. Please email us at info@yogaloftohio.com and we can help you get set up.",
        intent,
        source: "rules",
        confidence,
        cta: [contactCta]
      };

    case "CANCELLATION_POLICY":
      return {
        matchedRuleId: "cancellation_policy_default",
        reply: "Please cancel at least 4 hours before class to avoid being charged for the class. You can manage your booking through the schedule system.",
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta]
      };

    case "REFUND":
      return {
        matchedRuleId: "refund_lead_capture",
        reply: "Refund requests need to be reviewed by the studio. The bot cannot approve refunds, but we can send your question to the studio or you can email info@yogaloftohio.com.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [contactCta],
        leadPrompt: leadPrompt(knowledge.leadTypes.billingIssue, "What is your name, email, and refund question?", ["name", "email", "message"])
      };

    case "BILLING":
      return {
        matchedRuleId: "billing_lead_capture",
        reply: "Billing questions require help from the studio. The bot cannot resolve billing issues directly, but we can send your question to the studio for follow-up.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [contactCta],
        leadPrompt: leadPrompt(knowledge.leadTypes.billingIssue, "What is your name, email, and billing question?", ["name", "email", "message"])
      };

    case "MEMBERSHIP_CANCEL":
      return {
        matchedRuleId: "membership_cancel_default",
        reply: "The bot cannot cancel Monthly Unlimited. You can cancel online or email info@yogaloftohio.com for help with membership cancellation.",
        intent,
        source: "rules",
        confidence,
        cta: [contactCta]
      };

    case "MEMBERSHIP_FREEZE":
      return {
        matchedRuleId: "membership_freeze_lead_capture",
        reply: "Membership pause or freeze requests need to be handled by the studio. Please email info@yogaloftohio.com, or we can send your request for follow-up.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [contactCta],
        leadPrompt: leadPrompt(knowledge.leadTypes.membershipQuestion, "What is your name, email, and membership pause or freeze question?", ["name", "email", "message"])
      };

    case "ACCOUNT_LOGIN":
      return {
        matchedRuleId: "account_login_lead_capture",
        reply: "Account and login issues need support from the studio or booking system. We can send your request to The Yoga Loft for follow-up.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [contactCta],
        leadPrompt: leadPrompt(knowledge.leadTypes.accountLogin, "What is your name, email, and account or login question?", ["name", "email", "message"])
      };

    case "LOST_ITEM":
      return {
        matchedRuleId: "lost_item_lead_capture",
        reply: "We can send a lost item note to the studio so someone can follow up.",
        intent,
        source: "lead_capture",
        confidence,
        cta: [],
        leadPrompt: leadPrompt(knowledge.leadTypes.lostItem, "What is your name, email, and a description of the item?", ["name", "email", "message"])
      };

    case "MEDICAL_LIMITATION":
      if (hasAny(question, ["prenatal"])) {
        return {
          matchedRuleId: "medical_prenatal_default",
          reply: "We cannot give medical advice, and The Yoga Loft does not have a separate prenatal yoga class listed in the approved chatbot requirements. Many classes can often be modified, but please make sure you are cleared by your doctor before coming to class. For specific questions, email info@yogaloftohio.com.",
          intent,
          source: "rules",
          confidence,
          cta: [contactCta, scheduleCta]
        };
      }

      return {
        matchedRuleId: "medical_limitation_default",
        reply: "We cannot give medical advice. Many classes can often be modified, but please make sure you are cleared by your doctor before coming to class. If you have specific questions, email us at info@yogaloftohio.com and we can help you think through class options.",
        intent,
        source: "rules",
        confidence,
        cta: [contactCta, scheduleCta]
      };

    case "EXISTING_STUDENT":
      return {
        matchedRuleId: "existing_student_default",
        reply: "For existing-student questions, we can answer general policy questions here. Account-specific details like class pack expiration, billing, login issues, or instructor changes should be handled through the booking system or by emailing info@yogaloftohio.com.",
        intent,
        source: "rules",
        confidence,
        cta: [scheduleCta, contactCta]
      };

    case "UNKNOWN":
    default:
      return {
        matchedRuleId: "unknown_lead_capture",
        reply: "I am not fully sure about that from the approved information I have. I can send your question to The Yoga Loft so someone can follow up.",
        intent: "UNKNOWN",
        source: "lead_capture",
        confidence,
        cta: [contactCta],
        leadPrompt: leadPrompt(knowledge.leadTypes.question, "What is your name, email, and question?", ["name", "email", "message"])
      };
  }
}
