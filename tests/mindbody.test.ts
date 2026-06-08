import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearMindbodyScheduleCache,
  getMindbodyClasses,
  getMindbodyStatus,
  normalizeMindbodyClass
} from "../src/integrations/mindbody.js";

const envKeys = [
  "MINDBODY_API_KEY",
  "MINDBODY_SITE_ID",
  "MINDBODY_API_BASE_URL",
  "MINDBODY_BOOKING_BASE_URL",
  "MINDBODY_BOOKING_SITE_ID",
  "MINDBODY_DEFAULT_LOCATION_ID",
  "MINDBODY_SCHEDULE_CACHE_TTL_SECONDS",
  "SCHEDULE_BOOK_URL"
];

const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  vi.unstubAllGlobals();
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

describe("MINDBODY integration", () => {
  it("reports missing configuration without exposing secrets", async () => {
    delete process.env.MINDBODY_API_KEY;
    delete process.env.MINDBODY_SITE_ID;

    const status = getMindbodyStatus();

    expect(status.configured).toBe(false);
    expect(status.hasApiKey).toBe(false);
    expect(status.hasSiteId).toBe(false);
    expect(JSON.stringify(status)).not.toContain("secret");
    await expect(getMindbodyClasses({
      startDateTime: new Date("2026-06-08T12:00:00Z"),
      endDateTime: new Date("2026-06-09T12:00:00Z")
    })).rejects.toThrow("MINDBODY_API_KEY");
  });

  it("sends required MINDBODY headers and caches the date-window response", async () => {
    process.env.MINDBODY_API_KEY = "secret-api-key";
    process.env.MINDBODY_SITE_ID = "899846";
    process.env.MINDBODY_API_BASE_URL = "https://example.mindbody.test/public/v6";

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      Classes: [sampleMindbodyClass()]
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const range = {
      startDateTime: new Date("2026-06-08T12:00:00Z"),
      endDateTime: new Date("2026-06-09T12:00:00Z")
    };
    const first = await getMindbodyClasses(range);
    const second = await getMindbodyClasses(range);

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain("/class/classes?");

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers["Api-Key"]).toBe("secret-api-key");
    expect(headers.SiteId).toBe("899846");
  });

  it("records non-200 MINDBODY failures as safe status errors", async () => {
    process.env.MINDBODY_API_KEY = "secret-api-key";
    process.env.MINDBODY_SITE_ID = "899846";

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      Error: { Message: "Invalid request" }
    }), { status: 401 })));

    await expect(getMindbodyClasses({
      startDateTime: new Date("2026-06-08T12:00:00Z"),
      endDateTime: new Date("2026-06-09T12:00:00Z")
    })).rejects.toThrow("Invalid request");

    const status = getMindbodyStatus();
    expect(status.lastFailureAt).toBeTruthy();
    expect(status.lastError).toBe("Invalid request");
    expect(JSON.stringify(status)).not.toContain("secret-api-key");
  });

  it("normalizes class data into safe public schedule fields", () => {
    const normalized = normalizeMindbodyClass(sampleMindbodyClass({
      ClassDescription: {
        Name: " Barre Strength ",
        Description: "<div>High energy&nbsp;class &amp; strength work.</div>",
        SessionType: { Name: "Barre" },
        Category: "Barre"
      },
      Staff: {
        Name: "Terri Ward",
        Email: "private@example.com",
        MobilePhone: "6145551212"
      },
      WebCapacity: 20,
      WebBooked: 6,
      IsAvailable: true,
      IsCanceled: false
    }));

    expect(normalized.className).toBe("Barre Strength");
    expect(normalized.description).toBe("High energy class & strength work.");
    expect(normalized.staffName).toBe("Terri Ward");
    expect(normalized.locationId).toBe("1");
    expect(normalized.spotsOpen).toBe(14);
    expect(normalized.isBookable).toBe(true);
    expect(normalized.action.kind).toBe("book");
    expect(normalized.action.label).toBe("Sign Up");
    expect(normalized.action.url).toContain("https://cart.mindbodyonline.com/sites/26017/cart/add_booking?");
    expect(normalized.action.url).toContain("item%5Bmbo_id%5D=35565");
    expect(normalized.action.url).toContain("item%5Bmbo_location_id%5D=1");
    expect(normalized.action.url).toContain("widget_type=schedule");
    expect(JSON.stringify(normalized)).not.toContain("private@example.com");
    expect(JSON.stringify(normalized)).not.toContain("6145551212");
  });

  it("labels canceled and full classes without implying booking is available", () => {
    const canceled = normalizeMindbodyClass(sampleMindbodyClass({
      IsCanceled: true,
      IsAvailable: true,
      WebCapacity: 20,
      WebBooked: 0
    }));
    const full = normalizeMindbodyClass(sampleMindbodyClass({
      IsCanceled: false,
      IsAvailable: true,
      WebCapacity: 20,
      WebBooked: 20
    }));

    expect(canceled.isBookable).toBe(false);
    expect(canceled.action.label).toBe("Canceled");
    expect(full.isBookable).toBe(false);
    expect(full.action.label).toBe("Class Is Full");
  });
});

export function sampleMindbodyClass(overrides: Record<string, any> = {}): Record<string, any> {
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
      Name: "Terri Ward",
      Email: "private@example.com"
    },
    ...overrides
  };
}
