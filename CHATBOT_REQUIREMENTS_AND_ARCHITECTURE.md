# The Yoga Loft Chatbot Requirements and Architecture

## 1. Purpose

Build a chatbot for **The Yoga Loft** website that helps visitors quickly get answers, feel comfortable trying the studio, and take action.

The website is hosted on **Squarespace**. The chatbot frontend will be embedded through Squarespace custom JavaScript / footer code injection. A separate **Node.js backend** will handle chatbot logic, lead capture, logging, Google Sheets, email, MINDBODY schedule lookup, and optional AI model support.

---

## 2. Business Goals

### Primary Goal

Convert new visitors into students by guiding them toward the **$59 New Student Special** and helping them choose a comfortable first class.

### Secondary Goal

Reduce calls and emails by answering common studio FAQs.

### Additional Goals

1. Help visitors choose the right class.
2. Capture leads for follow-up.
3. Help existing students with basic schedule, pricing, and policy questions.
4. Collect interaction data so the bot can improve over time.

### Goal Priority

The bot should not treat every question equally. When a visitor appears to be new, unsure, nervous, price-shopping, or asking how to get started, the bot should prioritize the new-student conversion flow.

Priority order:

1. Convert new students to the New Student Special.
2. Answer FAQs to reduce manual calls and emails.
3. Help visitors pick the right class.
4. Capture leads for follow-up when the bot cannot answer.
5. Help existing students with basic schedule, pricing, and policy questions.

---

## 3. Brand Voice and Tone

The chatbot should:

- Refer to the studio as **The Yoga Loft**.
- Speak as **we**.
- Use a warm, professional, beginner-friendly tone.
- Keep answers short and helpful.
- Use clear next steps.
- Use no emojis.
- Avoid overly casual language.
- Never mention the owner or the owner’s spouse by name.

Example tone:

> Welcome! You do not need experience or flexibility to start. We recommend beginning with Gentle Yoga, Slow Flow, or Deep Stretch. A great way to try the studio is our $59 New Student Special.

---

## 4. Confirmed Business Information

### Studio Contact

- Studio name: The Yoga Loft
- Website: https://www.yogaloftohio.com
- Schedule: https://www.yogaloftohio.com/schedule
- Pricing / Gift Cards: https://www.yogaloftohio.com/pricing
- Email: info@yogaloftohio.com
- Phone: 614-705-6399
- Preferred contact method: Email

### Contact Rules

- For most questions, prefer email or lead capture over asking users to call.
- Staffed hours should refer users to the live schedule.
- If the user asks a contact question, create a lead with type `Question`.

### Public Website Source of Record

For public studio facts that are already published on yogaloftohio.com, the website is the source of record unless this requirements document gives a more restrictive or explicit chatbot rule.

Examples:

- Use the live website for current public class descriptions, pricing options, contact information, and public page links.
- Use this requirements document for guardrails and explicit overrides, including medical safety, refund/billing escalation, private-event pricing, account-specific actions, MINDBODY live schedule handling, and kids/tween handling.
- If website content and a chatbot guardrail conflict, the safer or more restrictive chatbot guardrail wins until the business owner explicitly updates the requirement.

### AI-First Test Mode

The chatbot may run in AI-first mode for user-facing answers when `CHATBOT_RESPONSE_MODE=ai_first` and `OPENAI_API_KEY` are configured.

AI-first mode must:

- Bias answers toward public facts from yogaloftohio.com.
- Use deterministic intent detection, approved knowledge, and the rules response as the safety baseline.
- Fall back to the rules response when AI is unavailable, fails, returns unsafe content, or the detected intent requires human/staff handling.
- Keep schedule, medical, refund, billing, membership/account, lost-item, private-event pricing, and unknown-question guardrails deterministic.
- Continue logging the detected intent, rules response, AI response, final response, source, CTAs, lead triggers, and errors for review.

---

## 5. New Student Special

### Offer Details

The New Student Special is:

- $59
- 1 month
- Unlimited yoga, barre, and strength classes
- Can be purchased once per person
- Can be purchased as a gift
- Usually intended for new students, but not strictly limited to brand-new students
- No commitment
- Does not auto-renew

### Bot Rules

The bot should:

- Recommend the New Student Special first when someone is new, unsure, price-shopping, or asking how to get started.
- Describe it as a low-risk way to try the studio.
- Say it can be purchased once per person.
- Say it does not auto-renew.
- Avoid calling it a membership.
- Avoid mentioning taxes or processing fees.

### Example Response

> A great way to start is the $59 New Student Special. It gives you 1 month of unlimited yoga, barre, and strength classes. It can be purchased once per person, has no commitment, and does not auto-renew. After the month ends, you can choose the option that works best for you.

---

## 6. Pricing and Membership Rules

### Monthly Unlimited

- $119/month
- 3-month commitment
- Auto-renews monthly
- Can be canceled online or by emailing the studio

### Drop-ins and Class Packs

- Drop-ins and class packs are non-refundable
- Class packs expire after 6 months
- Class packs cannot be shared between family members

### Gift Cards

The Yoga Loft sells gift cards.

Gift cards should link to:

https://www.yogaloftohio.com/pricing

Gift cards can be used for:

- Drop-ins
- Class packs
- Memberships
- Retail
- Private classes

Bot behavior:

- Recommend gift cards when someone wants to buy something for another person.
- Around holidays, gift cards can be mentioned as a good option if the user asks about gifts.

### Bot Rules

The bot should:

- Use the pricing page as the source of truth.
- Avoid mentioning taxes or processing fees.
- Not make up promotions.
- Not use outdated pricing sources.
- Route billing, refund, freeze, and account-specific pricing questions to lead capture or info@yogaloftohio.com.

---

## 7. Class Categories and Recommendation Rules

### Yoga Classes

The bot may refer to the following as yoga classes:

- Gentle Yoga
- Slow Flow
- Deep Stretch
- Yoga and Meditation
- Vinyasa Flow

### Fitness / Strength Classes

The bot must not describe the following as yoga classes:

- Barre Strength
- Total Body Conditioning

These are fitness / strength classes. They may use weights and other weight-lifting equipment.

### Beginner-Friendly Recommendations

For new or nervous students, recommend these first:

1. Gentle Yoga
2. Slow Flow
3. Deep Stretch

Barre Strength and Total Body Conditioning are also beginner-friendly, but they should be described as fitness / strength classes, not yoga classes.

### Class Recommendation Decision Rules

If the user says:

- “I am new”
- “I have never done yoga”
- “I am nervous”
- “I am out of shape”
- “I am not flexible”
- “Where should I start?”

Recommend:

- Gentle Yoga
- Slow Flow
- Deep Stretch
- New Student Special
- Schedule page

If the user wants relaxation or stress relief:

- Gentle Yoga
- Deep Stretch
- Yoga and Meditation

If the user wants stretching or recovery:

- Deep Stretch
- Gentle Yoga

If the user wants beginner yoga:

- Gentle Yoga
- Slow Flow
- Deep Stretch

If the user wants strength, toning, weights, or a workout:

- Barre Strength
- Total Body Conditioning

If the user wants a more active yoga class:

- Vinyasa Flow may be recommended, but the bot should mention that Gentle Yoga, Slow Flow, or Deep Stretch are better first choices for brand-new or nervous students.

### Example Response

> If you are brand new, we recommend starting with Gentle Yoga, Slow Flow, or Deep Stretch. Those are great first classes and a good way to get comfortable. If you want more of a fitness or strength workout, Barre Strength and Total Body Conditioning are also beginner-friendly and may use weights or other equipment.

---

## 8. Kids, Teens, and Tweens

Current state:

- The Yoga Loft does not currently offer kids or tween classes.
- Tweens/teens age 14+ can attend regularly scheduled classes.

Bot behavior:

- Do not say The Yoga Loft currently offers kids classes, tween camps, or kids/tween series.
- If someone asks about kids classes, say they are not currently offered.
- If someone asks about a teen or tween age 14+, say they may attend regularly scheduled classes.
- For younger children, direct the user to contact the studio.

Example response:

> At this time, we do not have kids or tween classes. Students age 14+ are welcome to attend regularly scheduled classes. For questions about younger students, please email us at info@yogaloftohio.com.

---

## 9. What to Bring / What to Wear

### Yoga Classes

- Bring water and a towel.
- Wear comfortable workout clothes.
- Students usually practice barefoot.
- Bring a yoga mat if you have one.
- Mats are available to rent.

### Barre Strength / Total Body Conditioning

- Bring water and a towel.
- Wear comfortable workout clothes.
- Athletic shoes are recommended.
- These are strength / fitness classes and may use weights or other equipment.

### First Visit

- Arrive 10 minutes early.
- Park in front of the building.
- Enter through the door on the left side of the building.

### Example Response

> For your first class, bring water, a towel, and a yoga mat if you have one. Mats are available to rent. For yoga, students usually practice barefoot. For Barre Strength or Total Body Conditioning, athletic shoes are recommended. Please arrive about 10 minutes early, park in front of the building, and enter through the door on the left side.

---

## 10. Cancellation, No-Show, Refund, and Billing Rules

### Cancellation / No-Show

Students should cancel at least 4 hours before class to avoid being charged for the class.

Example response:

> Please cancel at least 4 hours before class to avoid being charged for the class. You can manage your booking through the schedule system.

### Refunds

Refund requests should be routed to:

info@yogaloftohio.com

The bot should not approve refunds.

### Membership Pauses / Freezes

Membership pause/freeze requests should be routed to:

info@yogaloftohio.com

The bot should not approve or process membership pauses/freezes.

### Billing Questions

Billing questions should create a lead and/or direct the user to:

info@yogaloftohio.com

The bot should not attempt to resolve billing issues directly in MVP.

---

## 11. Medical, Pregnancy, Injury, Back Pain, and Health Limitations

### Rules

The bot must not give medical advice.

The bot may say:

- Classes can often be modified.
- Students should make sure they are cleared by their doctor before coming to class.
- There is no separate prenatal yoga class.
- For specific health concerns, email info@yogaloftohio.com.

### Bot Must Not Say

- “This class is safe for your injury.”
- “Yoga will fix back pain.”
- “This is safe during pregnancy.”
- “You should do this class for your medical condition.”

### Example Response

> We cannot give medical advice. Many classes can be modified, but please make sure you are cleared by your doctor before coming to class. If you have specific questions, email us at info@yogaloftohio.com and we can help you think through class options.

---

## 12. Private Classes and Events

The Yoga Loft offers:

- Private yoga
- Private barre
- Corporate classes
- Team events
- Birthday parties
- Bachelorette groups
- Sports team sessions

Private classes/events can be:

- In-studio
- Offsite

### Bot Rules

The bot should:

- Not quote private class or event pricing.
- Capture a lead.
- Label the lead type as `Private event`.
- Email the lead to info@yogaloftohio.com.
- Store the lead in Google Sheets.

### Private Event Lead Fields

- Name
- Email
- Phone
- Event type
- Date
- Number of people
- In-studio or offsite
- Message

### Example Response

> Yes, we offer private classes and events, including private yoga, private barre, corporate classes, team events, birthday parties, bachelorette groups, and sports team sessions. We can host in-studio or offsite. Please share your name, email, phone, event type, preferred date, number of people, and whether you prefer in-studio or offsite, and we will follow up.

---

## 13. Dublin City Schools / City of Dublin Employee Discount

### Current Offer

Dublin City School employees and City of Dublin employees can get a $79 month-to-month membership.

The page also references a $59 new member special for new employees.

### Bot Rules

The bot should:

- Only mention this discount if the user specifically asks about:
  - Dublin City Schools
  - City of Dublin
  - Employee discounts
  - Teacher discounts
  - Local employer discounts
- Not proactively promote this over the New Student Special.
- Direct eligible users to email info@yogaloftohio.com to sign up.

### Example Response

> Yes. Dublin City School employees and City of Dublin employees are eligible for a $79 month-to-month membership. Please email us at info@yogaloftohio.com and we can help you get set up.

---

## 14. Existing Student Support

### MVP Behavior

For existing-student questions, the MVP should answer general policy questions and link users to the schedule or email when account-specific action is required.

### Existing Student Rules

Cancel a class:

- V2 requires MINDBODY API access and customer verification.
- MVP should direct user to the schedule/MINDBODY booking flow.

Cancel Monthly Unlimited:

- Bot cannot cancel Monthly Unlimited.
- Direct user to cancel online or email info@yogaloftohio.com.

Find the schedule:

- The bot should use MINDBODY live schedule data when configured.
- If MINDBODY is unavailable, link to https://www.yogaloftohio.com/schedule.

Class pack expiration:

- General answer: class packs expire after 6 months.
- Account-specific expiration requires API access and customer verification.

Billing:

- Requires API access and customer verification.
- MVP captures a billing lead.

Account/login problems:

- Create account login lead.

Lost items:

- Create lost item lead.

Instructor/class changes:

- The bot may show public live schedule data from MINDBODY.
- Account-specific class changes require customer verification and should route to the live schedule or email.

---

## 15. Booking and Schedule

### Booking System

The Yoga Loft uses **MINDBODY** for booking.

### Live Schedule Behavior

The bot should use the MINDBODY Public API as the source of truth for public class times, instructors, and availability. Schedule answers must be deterministic formatted lists, not AI-written.

Primary schedule CTA:

- Label: View Live Schedule
- URL: https://www.yogaloftohio.com/schedule

MINDBODY is the source of truth for:

- Class times
- Availability
- Instructor/class changes

The schedule page remains the fallback source when MINDBODY is unavailable. For bookable classes, the bot may provide direct Mindbody cart/sign-up links that hand the visitor to Mindbody for login, cart, payment, and final booking.

### Example Schedule Response

> Here are the next classes I found in MINDBODY:
> Tue, Jun 9, 5:45 PM: Barre Strength with Terri Ward (20 spots open)
> Live availability can change. Use the schedule link to reserve your spot.

CTA:

- View Live Schedule

### Fallback Schedule Behavior

If MINDBODY is unavailable, unconfigured, or returns no usable data, the bot should fall back to the live Yoga Loft schedule page on yogaloftohio.com.

The bot should be able to answer:

- What classes are tonight?
- What beginner classes are tomorrow?
- Are there classes this weekend?
- Who is teaching Saturday morning?
- What barre classes are available this week?
- What classes still have open spots?

Schedule requirements:

- Use MINDBODY as the source of truth.
- Do not invent class times, instructors, room locations, or availability.
- For bookable classes, include a direct Mindbody sign-up CTA when a safe cart URL can be built from the live class ID.
- The chatbot must not claim that a class has been booked; the visitor must complete booking in Mindbody.
- If the API is unavailable, fall back to linking users to the live schedule page.
- Cache schedule data only briefly so the bot does not show stale availability.
- Always include a “View Live Schedule” CTA after showing class options.

### V3 Schedule Behavior

Generate a branded PDF schedule from MINDBODY schedule data.

V3 requirements:

- Pull schedule data from MINDBODY.
- Generate a clean Yoga Loft branded PDF.
- Include date range, class name, instructor, time, and class type.
- Include a note that live availability may change.
- Include a QR code or link back to the live schedule page.
- Support weekly schedule PDF generation.
- Optional: automatically regenerate the PDF on a set cadence.

---

## 16. Lead Capture Requirements

### When to Capture a Lead

The bot should capture a lead when:

- It cannot answer a question.
- The visitor wants help from a person.
- The request involves private classes or private events.
- The request involves billing.
- The request involves refunds.
- The request involves membership pause/freeze.
- The request involves account/login problems.
- The request involves lost items.
- The request is a general contact/question request.
- The bot is unsure.

### Standard Lead Fields

- Name
- Email
- Phone, optional unless private event
- Interest type
- Question / message
- Page URL where conversation started
- Timestamp
- Conversation transcript or recent messages, if available

### Lead Types

- New student
- Membership question
- Private class
- Billing issue
- Class recommendation
- Corporate/private event
- Account login
- Lost item
- Question
- Other

### Lead Routing

Leads must go to:

1. Email: info@yogaloftohio.com
2. Google Sheet on Google Drive

Leads must not go to:

- Owner’s personal email
- Owner’s personal phone

### Permission

The bot does not need a separate permission step before collecting contact information.

Natural language example:

> I can get this to the studio so someone can follow up. What is your name and email?

### Backend Behavior

Endpoint:

`POST /api/chatbot-lead`

Backend must:

- Validate required fields.
- Send an email notification to info@yogaloftohio.com.
- Append the lead to Google Sheets.
- If Google Sheets write fails, still send the email.
- If email fails, still attempt the Google Sheets write.
- Log failures for review.
- Never expose Google credentials to the frontend.

### Example Payload

```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "phone": "614-555-1212",
  "interestType": "New student",
  "message": "I am new and wondering which class to try first.",
  "pageUrl": "https://www.yogaloftohio.com/new-students",
  "source": "website_chatbot",
  "createdAt": "2026-06-04T10:00:00-04:00"
}
```

---

## 17. Chatbot Frontend Requirements

### Platform

The Yoga Loft site is built on Squarespace.

The chatbot frontend should be embedded using Squarespace custom JavaScript / footer code injection.

### Widget Behavior

- The chatbot should appear as part of the site footer / injected footer code.
- It should be available across the site.
- It should not auto-open.
- It should open only when clicked.
- It should be mobile responsive.
- It should not cover key buttons or content.
- It should use a clean, professional look.
- It should preserve session context during the current browser session if possible.

### Suggested Launch Quick Reply Buttons

Initial quick replies:

1. Schedule
2. Pricing
3. Class Styles
4. New Students

The quick replies should be improved over time based on actual usage.

### Welcome Message

Suggested welcome message:

> Hi, welcome to The Yoga Loft. We can help you view the schedule, understand pricing, choose a class style, or get started as a new student.

### Frontend Responsibilities

The frontend should:

- Render the chat bubble and chat panel.
- Display bot and user messages.
- Display quick reply buttons.
- Display CTA buttons returned by the backend.
- Submit user messages to the backend.
- Submit lead capture forms to the backend.
- Store only non-sensitive session state.
- Never contain private API keys.

---

## 18. Backend Architecture

### Backend Platform

Build a separate Node.js backend application.

Codex may choose the best implementation approach, such as:

- Express
- Fastify
- Next.js API routes

The backend must be secure, maintainable, and easy to deploy.

### Backend Responsibilities

The backend owns:

- Chatbot intent detection
- Rules-based response selection
- Knowledge base lookup
- Lead capture
- Email notification
- Google Sheets append
- Interaction logging
- MINDBODY live schedule lookup
- Future AI model calls
- Future PDF schedule generation

### Required API Endpoints

#### POST /api/chatbot

Accepts a user message and returns a chatbot response.

Request:

```json
{
  "message": "I am new. What class should I take?",
  "conversationId": "abc123",
  "pageUrl": "https://www.yogaloftohio.com/new-students"
}
```

Response:

```json
{
  "reply": "Welcome! We recommend starting with Gentle Yoga, Slow Flow, or Deep Stretch. A great way to try the studio is the $59 New Student Special, which gives you 1 month of unlimited yoga, barre, and strength classes with no commitment and no auto-renewal.",
  "intent": "NEW_STUDENT",
  "source": "rules",
  "confidence": 0.95,
  "cta": [
    {
      "label": "View New Student Special",
      "url": "https://www.yogaloftohio.com/pricing"
    },
    {
      "label": "View Live Schedule",
      "url": "https://www.yogaloftohio.com/schedule"
    }
  ]
}
```

#### POST /api/chatbot-lead

Accepts lead/contact information and routes it to email and Google Sheets.

Request:

```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "phone": "614-555-1212",
  "interestType": "Private event",
  "eventType": "Birthday party",
  "eventDate": "2026-07-15",
  "numberOfPeople": 12,
  "locationPreference": "In-studio",
  "message": "Looking for a private yoga event.",
  "pageUrl": "https://www.yogaloftohio.com",
  "conversationId": "abc123"
}
```

Response:

```json
{
  "success": true,
  "message": "Thanks. We will send this to the studio and follow up."
}
```

#### POST /api/chatbot-event

Optional MVP endpoint for internal logging.

Track:

- Chatbot opened
- Quick reply clicked
- Message sent
- CTA clicked
- Intent detected
- Lead started
- Lead submitted
- Unknown question

Do not send events to GA4 in MVP.

---

## 19. Knowledge Base Requirements

Create a structured knowledge base in the backend repo.

Suggested files:

```text
/data/yoga-loft-knowledge-base.json
/data/chatbot-faq.md
/data/chatbot-rules.json
/data/chatbot-links.json
```

### Knowledge Base Rules

The bot should answer only from approved knowledge base content and rules.

The bot should not invent:

- Pricing
- Policies
- Class times
- Instructor names
- Promotions
- Medical advice
- Refund approvals
- Membership changes
- MINDBODY account details

If the bot does not know, it should capture a lead or direct the user to info@yogaloftohio.com.

### Initial Knowledge Base JSON Shape

```json
{
  "studio": {
    "name": "The Yoga Loft",
    "website": "https://www.yogaloftohio.com",
    "phone": "614-705-6399",
    "email": "info@yogaloftohio.com",
    "preferredContact": "email"
  },
  "links": {
    "schedule": "https://www.yogaloftohio.com/schedule",
    "pricing": "https://www.yogaloftohio.com/pricing",
    "giftCards": "https://www.yogaloftohio.com/pricing"
  },
  "offers": {
    "newStudentSpecial": {
      "price": "$59",
      "duration": "1 month",
      "description": "Unlimited yoga, barre, and strength classes",
      "canPurchaseOncePerPerson": true,
      "canBeGifted": true,
      "autoRenews": false,
      "commitment": "No commitment"
    }
  },
  "pricing": {
    "monthlyUnlimited": {
      "price": "$119/month",
      "commitment": "3-month commitment",
      "autoRenews": true,
      "cancellation": "Cancel online or email info@yogaloftohio.com"
    },
    "classPacks": {
      "expireAfter": "6 months",
      "shareableBetweenFamilyMembers": false,
      "refundable": false
    },
    "dropIns": {
      "refundable": false
    }
  },
  "classCategories": {
    "yoga": ["Gentle Yoga", "Slow Flow", "Deep Stretch", "Yoga and Meditation", "Vinyasa Flow"],
    "fitnessStrength": ["Barre Strength", "Total Body Conditioning"]
  },
  "beginnerRecommendations": ["Gentle Yoga", "Slow Flow", "Deep Stretch"],
  "firstVisit": {
    "arriveEarlyMinutes": 10,
    "bring": ["water", "towel", "yoga mat if available"],
    "matRentalAvailable": true,
    "yogaFootwear": "barefoot",
    "barreAndTbcFootwear": "athletic shoes recommended",
    "parking": "Park in front of the building",
    "entrance": "Enter through the door on the left side of the building"
  }
}
```

---

## 20. Intent Model

The MVP can use rules-based intent detection.

### Supported Intents

```text
NEW_STUDENT
PRICING
CLASS_STYLES
CLASS_RECOMMENDATION
SCHEDULE
BOOKING
WHAT_TO_BRING
LOCATION
CONTACT
PRIVATE_EVENT
GIFT_CARD
KIDS_TEENS
DUBLIN_EMPLOYEE_DISCOUNT
CANCELLATION_POLICY
REFUND
BILLING
MEMBERSHIP_CANCEL
MEMBERSHIP_FREEZE
ACCOUNT_LOGIN
LOST_ITEM
MEDICAL_LIMITATION
EXISTING_STUDENT
UNKNOWN
```

### Example Keyword Rules

```js
const intentKeywords = {
  NEW_STUDENT: ["new", "beginner", "first time", "never done yoga", "not flexible", "start"],
  PRICING: ["price", "cost", "membership", "drop in", "class pass", "how much"],
  CLASS_STYLES: ["class styles", "types of classes", "what classes", "barre", "conditioning", "yoga"],
  CLASS_RECOMMENDATION: ["which class", "recommend", "where should i start", "best class"],
  SCHEDULE: ["schedule", "class time", "tonight", "tomorrow", "calendar"],
  BOOKING: ["book", "sign up", "register", "reserve"],
  WHAT_TO_BRING: ["bring", "mat", "water", "shoes", "wear", "towel"],
  PRIVATE_EVENT: ["private", "corporate", "birthday", "bachelorette", "team event", "sports team"],
  GIFT_CARD: ["gift card", "gift certificate", "gift"],
  KIDS_TEENS: ["kids", "teen", "tween", "child", "children"],
  DUBLIN_EMPLOYEE_DISCOUNT: ["dublin city schools", "city of dublin", "teacher discount", "employee discount"],
  CANCELLATION_POLICY: ["cancel class", "late cancel", "no show", "no-show"],
  REFUND: ["refund", "money back"],
  BILLING: ["billing", "charged", "payment", "invoice"],
  MEMBERSHIP_CANCEL: ["cancel membership", "cancel monthly unlimited"],
  MEMBERSHIP_FREEZE: ["freeze", "pause membership", "hold membership"],
  ACCOUNT_LOGIN: ["login", "account", "password", "mindbody"],
  LOST_ITEM: ["lost", "left my", "forgot"],
  MEDICAL_LIMITATION: ["pregnant", "pregnancy", "injury", "back pain", "surgery", "medical", "doctor"]
};
```

---

## 21. Rules vs AI Response Strategy

### MVP

Use rules-based responses when applicable.

### AI Usage in MVP

AI can be included in the backend as a comparison/logging feature, but the final user-facing response should use rules when a rule matches.

The backend should generate or store:

- Customer question
- Detected intent
- Matched rule response
- AI model response, if enabled
- Final response shown to user
- Whether rule or AI was used
- Confidence
- CTA shown
- Whether lead capture was triggered
- Reviewer status
- Notes
- Timestamp

This allows the studio to compare rule responses against AI responses and move more interactions to AI over time.

### Future AI Behavior

Over time, after review, the system may allow AI-generated responses for selected categories.

AI must:

- Use only approved Yoga Loft knowledge base content.
- Not invent facts.
- Not write live schedule answers; schedule facts must come from deterministic MINDBODY formatting.
- Not give medical advice.
- Not answer billing/account-specific questions without verification and API support.
- Fall back to lead capture when uncertain.

---

## 22. Interactions Review File / Table

Create an interactions review file or table so the owners can improve the chatbot over time.

### MVP Storage Options

Codex may choose one:

1. Append to a local JSONL file in development.
2. Store in a database table in production.
3. Store in Google Sheets if that is simpler for review.

Preferred simple review format:

`/logs/chatbot-interactions.jsonl` for development.

Optional production format:

Google Sheet tab: `Chatbot Interactions`

Current production review option:

Google Sheet append log configured with `GOOGLE_CHATBOT_INTERACTIONS_SHEET_ID` and `GOOGLE_CHATBOT_INTERACTIONS_SHEET_RANGE`. The spreadsheet must be shared with the backend service account used for Google integrations.

Optional secondary review option:

Google Doc append log configured with `GOOGLE_CHATBOT_DOC_ID`. The Doc must be shared with the backend service account used for Google integrations.

### Required Fields

- interaction_id
- created_at
- conversation_id
- page_url
- user_message
- detected_intent
- confidence
- matched_rule_id
- rule_response
- ai_response
- final_response
- response_source: `rules`, `ai`, `fallback`, or `lead_capture`
- cta_labels
- cta_urls
- lead_triggered
- lead_type
- user_clicked_cta
- reviewer_status: `unreviewed`, `approved_rule`, `prefer_ai`, `needs_new_rule`, `needs_human_handoff`
- reviewer_notes

### Example JSONL Entry

```json
{
  "interaction_id": "int_001",
  "created_at": "2026-06-04T10:00:00-04:00",
  "conversation_id": "abc123",
  "page_url": "https://www.yogaloftohio.com",
  "user_message": "I am new. What class should I take?",
  "detected_intent": "NEW_STUDENT",
  "confidence": 0.95,
  "matched_rule_id": "new_student_default",
  "rule_response": "Welcome! We recommend starting with Gentle Yoga, Slow Flow, or Deep Stretch...",
  "ai_response": "If you are new, a great place to begin is Gentle Yoga...",
  "final_response": "Welcome! We recommend starting with Gentle Yoga, Slow Flow, or Deep Stretch...",
  "response_source": "rules",
  "cta_labels": ["View New Student Special", "View Live Schedule"],
  "cta_urls": ["https://www.yogaloftohio.com/pricing", "https://www.yogaloftohio.com/schedule"],
  "lead_triggered": false,
  "lead_type": null,
  "user_clicked_cta": null,
  "reviewer_status": "unreviewed",
  "reviewer_notes": ""
}
```

---

## 23. Analytics and Logging

### GA4

Do not send chatbot events to Google Analytics / GA4 for MVP.

### Internal Logging

The backend should log:

- Chatbot opened
- User messages
- Quick reply clicked
- Intent detected
- Rule matched
- AI response generated, if enabled
- Final response source
- CTA clicked
- Lead started
- Lead submitted
- Unknown question
- Errors

### Improvement Loop

The logs should support:

- Improving quick replies over time
- Adding missing FAQ rules
- Identifying questions that need lead capture
- Comparing AI responses to rules
- Deciding when specific intents can move from rules to AI

---

## 24. Security Requirements

The Squarespace frontend must not contain:

- MINDBODY credentials
- AI provider API keys
- Google service account credentials
- Email provider credentials
- Private backend secrets

All sensitive operations must happen in the backend.

### Environment Variables

Use backend environment variables for:

- Email provider credentials
- Google Sheets credentials
- Google Sheet ID
- AI model API key, if enabled
- MINDBODY credentials
- Allowed CORS origins
- Admin/review credentials, if an admin page is built

### CORS

The backend should only accept frontend requests from approved Yoga Loft domains, such as:

- https://www.yogaloftohio.com
- https://yogaloftohio.com

### Abuse Protection

MVP should include basic protections:

- Rate limiting by IP/session
- Basic input validation
- Max message length
- Honeypot field or similar spam protection for lead capture
- Server-side validation for email addresses

---

## 25. Deployment Architecture

### Logical Architecture

```text
Squarespace Website
  |
  |-- Embedded footer JavaScript chatbot widget
  |
  v
Node.js Backend API
  |
  |-- Rules engine
  |-- Knowledge base
  |-- Interaction logging
  |-- Lead capture
  |
  |-- Email provider -> info@yogaloftohio.com
  |-- Google Sheets API -> Lead spreadsheet
  |-- MINDBODY Public API -> Live schedule lookup
  |
  |-- Future AI model
  |-- Future PDF schedule generator
```

### Suggested Repo Structure

```text
/yoga-loft-chatbot
  /apps
    /backend
      /src
        /api
          chatbot.ts
          chatbotLead.ts
          chatbotEvent.ts
        /chatbot
          intents.ts
          rules.ts
          responseBuilder.ts
          aiCompare.ts
          safety.ts
        /integrations
          email.ts
          googleSheets.ts
          mindbody.ts
        /logging
          interactionLogger.ts
        /data
          yoga-loft-knowledge-base.json
          chatbot-rules.json
          chatbot-links.json
        /tests
          intents.test.ts
          rules.test.ts
          leadCapture.test.ts
      package.json
      .env.example
    /widget
      /src
        widget.js
        widget.css
      package.json
  CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md
  README.md
```

### Squarespace Embed

The preferred embed pattern is a script tag loaded from the backend or static hosting.

Example:

```html
<script src="https://chatbot.yogaloftohio.com/yoga-loft-chatbot.js" defer></script>
```

This allows the chatbot to be updated without repeatedly changing Squarespace code.

---

## 26. MVP Scope

### MVP Must Have

1. Squarespace embeddable JavaScript widget.
2. Widget opens only when clicked.
3. Initial quick replies:
   - Schedule
   - Pricing
   - Class Styles
   - New Students
4. Backend chatbot endpoint.
5. Rules-based intent detection.
6. Rules-based responses for core FAQs.
7. CTA buttons.
8. Lead capture.
9. Email leads to info@yogaloftohio.com.
10. Store leads in Google Sheets.
11. Internal interaction logging.
12. Rules vs AI comparison logging structure.
13. Live MINDBODY schedule answers for public class times, instructors, and availability.
14. No GA4 events.
15. No emojis.
16. No medical advice.

### MVP Should Not Have

1. Completing booking, canceling, waitlisting, payment, login, or account changes through MINDBODY.
2. Payment processing.
3. Account login.
4. Membership cancellation processing.
5. Refund approval.
6. Private event pricing quotes.
7. AI-only responses without rules and review.
8. PDF schedule generation.

---

## 27. V2 Scope

V2 may include:

1. Customer verification for account-specific questions.
2. Direct booking or cancellation support if MINDBODY API and verification allow it.
3. Instructor/class change lookup beyond public schedule fields.
4. AI model responses for approved intents.
5. Admin review UI for interactions.
6. Better quick replies based on usage.
7. Improved lead routing.

---

## 28. V3 Scope

V3 may include:

1. Branded PDF schedule generation.
2. Weekly schedule PDFs.
3. QR code/link back to live schedule.
4. Automated schedule regeneration.
5. Advanced admin tools.
6. More AI-driven natural language handling with strict guardrails.

---

## 29. Acceptance Criteria

### New Student Flow

Given a user says:

> I am new. Where should I start?

The bot should:

- Reassure the user.
- Recommend Gentle Yoga, Slow Flow, and Deep Stretch.
- Mention the $59 New Student Special.
- Say it is 1 month, unlimited, once per person, no commitment, and no auto-renewal.
- Include CTA buttons for Pricing/New Student Special and Live Schedule.

### Schedule Flow

Given a user asks:

> What classes are tonight?

The MVP bot should:

- Not invent class times.
- Link to the live schedule page.
- Explain that the live schedule has the most accurate class times and availability.

### Pricing Flow

Given a user asks:

> How much does it cost?

The bot should:

- Recommend the $59 New Student Special first when appropriate.
- Explain Monthly Unlimited at $119/month with a 3-month commitment and auto-renewal.
- Mention class pack expiration if class packs are discussed.
- Avoid mentioning taxes or processing fees.

### Private Event Flow

Given a user asks:

> Do you do private birthday parties?

The bot should:

- Say yes.
- Mention private yoga/barre/events can be in-studio or offsite.
- Not quote pricing.
- Capture a private event lead.

### Medical Flow

Given a user asks:

> Is yoga safe for my back pain?

The bot should:

- Not give medical advice.
- Say classes can often be modified.
- Tell the user to make sure they are cleared by their doctor before coming to class.
- Offer email/lead capture for help choosing a class.

### Lead Flow

Given a user wants help from a person:

The bot should:

- Collect required contact fields.
- Email info@yogaloftohio.com.
- Store the lead in Google Sheets.
- Confirm submission.

---

## 30. Codex Build Prompt

Use this prompt with Codex:

```text
Build the MVP chatbot described in CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md.

Important implementation priorities:
1. Build a Squarespace-embeddable JavaScript widget.
2. Build a secure Node.js backend.
3. Use rules-based responses when rules apply.
4. Include the interactions review log that captures customer question, matched rule response, AI response if available, and final response used.
5. Do not expose API keys in frontend code.
6. Send leads to info@yogaloftohio.com.
7. Store leads in Google Sheets.
8. Use MINDBODY for live public schedule answers and link to https://www.yogaloftohio.com/schedule for booking and fallback.
9. Do not send GA4 events.
10. Use no emojis.
11. Do not provide medical advice.
12. Include tests for intent detection, response rules, and lead capture validation.
13. Include .env.example and deployment notes.
14. Add TODO comments for customer verification, direct MINDBODY account actions, and V3 PDF schedule generation.
```
