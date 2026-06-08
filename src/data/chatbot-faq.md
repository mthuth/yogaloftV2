# Yoga Loft Chatbot FAQ

This file mirrors the approved MVP knowledge in `CHATBOT_REQUIREMENTS_AND_ARCHITECTURE.md`.

- Public studio facts should use the Yoga Loft website as the source of record unless an explicit chatbot requirement is more restrictive or says otherwise.
- If website content and a chatbot guardrail conflict, the safer or more restrictive chatbot guardrail wins until the business owner explicitly updates the requirement.
- New students should be guided toward Gentle Yoga, Slow Flow, Deep Stretch, and the $59 New Student Special.
- Class-style answers should use `https://www.yogaloftohio.com/yoga-classes` for the current public class list and descriptions.
- Live schedule questions should use backend MINDBODY data when configured; if MINDBODY is unavailable, link to `https://www.yogaloftohio.com/schedule`.
- Pricing questions should use `https://www.yogaloftohio.com/pricing` as the source of truth.
- Medical questions must not receive medical advice.
- Private event, billing, refund, account, and unknown questions should capture a lead or route to `info@yogaloftohio.com`.
