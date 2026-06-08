import { afterEach, describe, expect, it } from "vitest";
import {
  buildScheduleCtas,
  filterScheduleClasses,
  formatScheduleReply,
  parseScheduleQuery
} from "../src/chatbot/schedule.js";
import { clearMindbodyScheduleCache, normalizeMindbodyClass, toDateKeyInTimeZone } from "../src/integrations/mindbody.js";

const envKeys = [
  "MINDBODY_SCHEDULE_LOOKAHEAD_DAYS",
  "MINDBODY_SCHEDULE_MAX_RESULTS"
];

const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));
const mondayNoon = new Date("2026-06-08T12:00:00-04:00");

afterEach(() => {
  clearMindbodyScheduleCache();

  for (const key of envKeys) {
    const original = originalEnv.get(key);

    if (original === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = original;
    }
  }
});

describe("schedule query parsing", () => {
  it("maps tonight to the current day evening window", () => {
    const query = parseScheduleQuery("What classes are tonight?", mondayNoon);

    expect(query.rangeLabel).toBe("tonight");
    expect(toDateKeyInTimeZone(query.startDateTime)).toBe("2026-06-08");
    expect(toDateKeyInTimeZone(query.endDateTime)).toBe("2026-06-08");
  });

  it("maps beginner classes tomorrow to beginner-friendly class filters", () => {
    const query = parseScheduleQuery("Are there beginner classes tomorrow?", mondayNoon);

    expect(query.rangeLabel).toBe("tomorrow");
    expect(toDateKeyInTimeZone(query.startDateTime)).toBe("2026-06-09");
    expect(query.filterLabel).toBe("beginner-friendly classes");
    expect(query.filterTerms).toEqual(expect.arrayContaining(["gentle yoga", "slow flow", "deep stretch"]));
  });

  it("maps this weekend to the upcoming Saturday and Sunday", () => {
    const query = parseScheduleQuery("Are there classes this weekend?", mondayNoon);

    expect(query.rangeLabel).toBe("this weekend");
    expect(toDateKeyInTimeZone(query.startDateTime)).toBe("2026-06-13");
    expect(toDateKeyInTimeZone(query.endDateTime)).toBe("2026-06-14");
  });

  it("maps weekday morning questions to that weekday and time window", () => {
    const query = parseScheduleQuery("Who is teaching Saturday morning?", mondayNoon);

    expect(query.rangeLabel).toBe("saturday morning");
    expect(toDateKeyInTimeZone(query.startDateTime)).toBe("2026-06-13");
    expect(toDateKeyInTimeZone(query.endDateTime)).toBe("2026-06-13");
    expect(query.heading).toBe("Here are the saturday morning classes:");
  });

  it("detects class filters and open-spot requests", () => {
    const barre = parseScheduleQuery("What barre classes are available this week?", mondayNoon);
    const open = parseScheduleQuery("What classes still have open spots?", mondayNoon);

    expect(barre.filterLabel).toBe("barre");
    expect(barre.filterTerms).toContain("barre");
    expect(barre.openOnly).toBe(true);
    expect(open.openOnly).toBe(true);
  });
});

describe("schedule filtering and formatting", () => {
  it("filters classes by parsed terms and exact open spots", () => {
    const query = parseScheduleQuery("What barre classes are available this week?", mondayNoon);
    const classes = [
      normalizeMindbodyClass(sampleMindbodyClass({
        ClassDescription: { Name: "Barre Strength", Description: "Barre class", SessionType: { Name: "Barre" } },
        WebCapacity: 20,
        WebBooked: 6
      })),
      normalizeMindbodyClass(sampleMindbodyClass({
        ClassDescription: { Name: "Vinyasa Flow", Description: "Yoga flow", SessionType: { Name: "Flow" } },
        WebCapacity: 20,
        WebBooked: 1
      }))
    ];

    const filtered = filterScheduleClasses(classes, query);
    const reply = formatScheduleReply(filtered, query);

    expect(filtered).toHaveLength(1);
    expect(reply).toContain("Barre Strength");
    expect(reply).toContain("14 spots open");
    expect(reply).toContain("Use a Sign Up button");
    expect(reply).toContain("Live availability can change");
    expect(reply).not.toContain("Vinyasa Flow");
  });

  it("builds Mindbody sign-up CTAs for bookable classes", () => {
    const bookable = normalizeMindbodyClass(sampleMindbodyClass({
      ClassDescription: { Name: "Barre Strength", Description: "Barre class", SessionType: { Name: "Barre" } },
      WebCapacity: 20,
      WebBooked: 6
    }));
    const full = normalizeMindbodyClass(sampleMindbodyClass({
      ClassDescription: { Name: "Deep Stretch", Description: "Stretch class", SessionType: { Name: "Deep Stretch" } },
      WebCapacity: 20,
      WebBooked: 20,
      IsAvailable: true
    }));

    const ctas = buildScheduleCtas([bookable, full]);

    expect(ctas.map((cta) => cta.label)).toEqual([
      "View Live Schedule",
      "Sign Up: Tue 5:45 PM Barre Strength"
    ]);
    expect(ctas[1].url).toContain("https://cart.mindbodyonline.com/sites/26017/cart/add_booking?");
    expect(ctas[1].url).toContain("item%5Bmbo_id%5D=35565");
  });

  it("filters out classes outside the parsed date and time window", () => {
    const query = parseScheduleQuery("What classes are tonight?", mondayNoon);
    const classes = [
      normalizeMindbodyClass(sampleMindbodyClass({
        ClassDescription: { Name: "Morning Flow", Description: "Morning class", SessionType: { Name: "Flow" } },
        StartDateTime: "2026-06-08T09:30:00",
        EndDateTime: "2026-06-08T10:30:00",
        WebCapacity: 20,
        WebBooked: 2
      })),
      normalizeMindbodyClass(sampleMindbodyClass({
        ClassDescription: { Name: "Evening Slow Flow", Description: "Evening class", SessionType: { Name: "Slow Flow" } },
        StartDateTime: "2026-06-08T18:30:00",
        EndDateTime: "2026-06-08T19:30:00",
        WebCapacity: 20,
        WebBooked: 4
      }))
    ];

    const filtered = filterScheduleClasses(classes, query);
    const reply = formatScheduleReply(filtered, query);

    expect(filtered).toHaveLength(1);
    expect(reply).toContain("Evening Slow Flow");
    expect(reply).not.toContain("Morning Flow");
  });

  it("labels full classes without calling them open", () => {
    const query = parseScheduleQuery("Can I see the schedule?", mondayNoon);
    const full = normalizeMindbodyClass(sampleMindbodyClass({
      ClassDescription: { Name: "Deep Stretch", Description: "Stretch class", SessionType: { Name: "Deep Stretch" } },
      WebCapacity: 20,
      WebBooked: 20,
      IsAvailable: true
    }));
    const reply = formatScheduleReply([full], query);

    expect(reply).toContain("Deep Stretch");
    expect(reply).toContain("(full)");
    expect(reply).not.toContain("spots open");
  });
});

function sampleMindbodyClass(overrides: Record<string, any> = {}): Record<string, any> {
  return {
    Id: 35565,
    IsCanceled: false,
    IsAvailable: true,
    BookingStatus: "BookAndPayLater",
    StartDateTime: "2026-06-09T17:45:00",
    EndDateTime: "2026-06-09T18:45:00",
    WebCapacity: 20,
    WebBooked: 3,
    Location: {
      Id: 1,
      Name: "The Yoga Loft"
    },
    ClassDescription: {
      Name: "Barre Strength ",
      Description: "<div>Barre Strength is a high energy class.</div>",
      SessionType: {
        Name: "Barre"
      },
      Category: "Barre"
    },
    Staff: {
      Name: "Terri Ward"
    },
    ...overrides
  };
}
