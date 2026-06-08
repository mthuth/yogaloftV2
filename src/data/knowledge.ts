export const knowledge = {
  studio: {
    name: "The Yoga Loft",
    website: "https://www.yogaloftohio.com",
    schedule: "https://www.yogaloftohio.com/schedule",
    classStyles: "https://www.yogaloftohio.com/yoga-classes",
    pricing: "https://www.yogaloftohio.com/pricing",
    contact: "https://www.yogaloftohio.com/contact",
    email: "info@yogaloftohio.com",
    phone: "614-705-6399",
    address: "9280 Dublin Rd, Unit D, Powell, OH 43065",
    preferredContact: "email",
    publicFactSourcePolicy: "Use yogaloftohio.com as the source of record for public studio facts unless an explicit chatbot requirement is more restrictive."
  },
  offers: {
    newStudentSpecial: {
      price: "$59",
      duration: "1 month",
      description: "Unlimited yoga, barre, and strength classes",
      canPurchaseOncePerPerson: true,
      canBeGifted: true,
      autoRenews: false,
      commitment: "No commitment"
    }
  },
  pricing: {
    sourceUrl: "https://www.yogaloftohio.com/pricing",
    monthlyUnlimited: {
      price: "$119/month",
      commitment: "3-month commitment",
      autoRenews: true,
      cancellation: "Cancel online or email info@yogaloftohio.com"
    },
    oneMonthYoga: {
      price: "$149",
      duration: "1 month",
      commitment: "No contract",
      monthlyCommitment: "No monthly commitment"
    },
    sixMonthsYoga: {
      price: "$675",
      duration: "6 months",
      monthlyEquivalent: "$112.50/month",
      monthlyCommitment: "No monthly commitment"
    },
    yearlyUnlimited: {
      price: "$1200",
      duration: "1 year",
      monthlyEquivalent: "$100/month"
    },
    classPacks: {
      expireAfter: "5-class package expires after 3 months; 10- and 20-class packages expire after 6 months",
      shareableBetweenFamilyMembers: false,
      refundable: false
    },
    classPackOptions: [
      { name: "5 Class Package", price: "$115", perClass: "$23/class", expiresAfter: "3 months from purchase date" },
      { name: "10 Class Package", price: "$200", perClass: "$20/class", expiresAfter: "6 months from purchase date" },
      { name: "20 Class Package", price: "$300", perClass: "$15/class", expiresAfter: "6 months from purchase date" }
    ],
    dropIns: {
      price: "$25/class",
      refundable: false
    }
  },
  classes: {
    yoga: ["Gentle Yoga", "Slow Flow", "Deep Stretch", "Yoga and Meditation", "Vinyasa Flow"],
    fitnessStrength: ["Barre Strength", "Total Body Conditioning"],
    beginnerRecommendations: ["Gentle Yoga", "Slow Flow", "Deep Stretch"],
    relaxation: ["Gentle Yoga", "Deep Stretch", "Yoga and Meditation"],
    activeYoga: ["Vinyasa Flow"],
    sourceUrl: "https://www.yogaloftohio.com/yoga-classes",
    sourcePolicy: "The Yoga Loft website is the source of record for public class-style descriptions unless an explicit requirement override says otherwise.",
    descriptions: {
      "Gentle Yoga": "A calming, beginner-friendly class focused on relaxation, breathwork, and gentle stretches. It is a good fit for newcomers or anyone looking to unwind and release tension.",
      "Yoga and Meditation": "A gentle class that combines yoga with mindful meditation, breath awareness, focus, and mental clarity.",
      "Deep Stretch": "A slow-paced class with stretches targeting tight muscles and joints. It is ideal for improving flexibility and easing stiffness after a long day or intense workouts.",
      "Slow Flow": "A beginner-to-intermediate class that introduces foundational yoga sequences while helping build strength, balance, and confidence.",
      "Vinyasa Flow": "A dynamic, full-body yoga class linking breath to continuous movement. It builds strength, stamina, and flexibility in a challenging, energizing practice.",
      "Barre Strength": "An energizing, low-impact fitness class combining ballet-inspired movements, bodyweight exercises, resistance bands, and light weights to tone and sculpt the body.",
      "Total Body Conditioning": "A high-intensity, full-body fitness class designed to build strength, endurance, and power with weights, bodyweight exercises, and cardio movements."
    }
  },
  firstVisit: {
    arriveEarlyMinutes: 10,
    bring: ["water", "towel", "yoga mat if you have one"],
    matRentalAvailable: true,
    yogaFootwear: "Students usually practice barefoot",
    fitnessFootwear: "Athletic shoes are recommended for Barre Strength and Total Body Conditioning",
    parking: "Park in front of the building",
    entrance: "Enter through the door on the left side of the building"
  },
  policies: {
    cancellation: "Please cancel at least 4 hours before class to avoid being charged for the class.",
    kids: "At this time, we do not have kids or tween classes. Students age 14+ are welcome to attend regularly scheduled classes.",
    dublinEmployeeDiscount: "Dublin City School employees and City of Dublin employees are eligible for a $79 month-to-month membership.",
    medical: "We cannot give medical advice. Many classes can often be modified, but students should make sure they are cleared by their doctor before coming to class."
  },
  leadTypes: {
    newStudent: "New student",
    membershipQuestion: "Membership question",
    privateClass: "Private class",
    privateEvent: "Private event",
    billingIssue: "Billing issue",
    classRecommendation: "Class recommendation",
    accountLogin: "Account login",
    lostItem: "Lost item",
    question: "Question",
    other: "Other"
  }
} as const;
