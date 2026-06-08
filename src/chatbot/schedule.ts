import { knowledge } from "../data/knowledge.js";
import {
  MINDBODY_TIME_ZONE,
  addDaysToIsoDate,
  endOfZonedDay,
  getIsoDateWeekday,
  getMindbodyClasses,
  getMindbodyConfig,
  parseMindbodyDateTime,
  startOfZonedDay,
  toDateKeyInTimeZone,
  zonedDateTimeToDate,
  type MindbodyClass
} from "../integrations/mindbody.js";
import type { ChatResponse, Cta } from "../types.js";

export interface ScheduleQuery {
  startDateTime: Date;
  endDateTime: Date;
  heading: string;
  rangeLabel: string;
  filterLabel: string | null;
  filterTerms: string[];
  openOnly: boolean;
}

export interface ScheduleChatResult {
  response: ChatResponse & { matchedRuleId: string } | null;
  error?: string;
}

const scheduleCta = {
  label: "View Live Schedule",
  url: knowledge.studio.schedule
};

const weekdayTokens = [
  { token: "sunday", index: 0 },
  { token: "monday", index: 1 },
  { token: "tuesday", index: 2 },
  { token: "wednesday", index: 3 },
  { token: "thursday", index: 4 },
  { token: "friday", index: 5 },
  { token: "saturday", index: 6 }
];

export async function buildLiveScheduleResponse(message: string, confidence: number, now = new Date()): Promise<ScheduleChatResult> {
  try {
    const query = parseScheduleQuery(message, now);
    const classes = await getMindbodyClasses({
      startDateTime: query.startDateTime,
      endDateTime: query.endDateTime
    });
    const matchingClasses = filterScheduleClasses(classes, query).slice(0, getMindbodyConfig().maxResults);

    return {
      response: {
        matchedRuleId: "mindbody_schedule_live",
        reply: formatScheduleReply(matchingClasses, query),
        intent: "SCHEDULE",
        source: "mindbody",
        confidence,
        cta: buildScheduleCtas(matchingClasses)
      }
    };
  } catch (error) {
    return {
      response: null,
      error: error instanceof Error ? error.message : "Unknown Mindbody schedule error"
    };
  }
}

export function parseScheduleQuery(message: string, now = new Date()): ScheduleQuery {
  const normalized = message.toLowerCase();
  const config = getMindbodyConfig();
  const today = toDateKeyInTimeZone(now);
  const todayWeekday = getIsoDateWeekday(today);
  const filters = detectScheduleFilters(normalized);
  const openOnly = /\b(open spots|spots open|available|availability|still open|not full)\b/.test(normalized);
  const timeWindow = detectTimeWindow(normalized);

  if (normalized.includes("tomorrow")) {
    const isoDate = addDaysToIsoDate(today, 1);
    return dayQuery(isoDate, timeWindow, "Here are the classes for tomorrow:", "tomorrow", filters, openOnly);
  }

  if (normalized.includes("today") || normalized.includes("tonight")) {
    if (normalized.includes("tonight")) {
      const eveningStart = zonedDateTimeToDate({
        ...dateParts(today),
        hour: 17,
        minute: 0,
        second: 0
      });

      return {
        startDateTime: eveningStart > now ? eveningStart : now,
        endDateTime: endOfZonedDay(today),
        heading: "Here are the classes for tonight:",
        rangeLabel: "tonight",
        filterLabel: filters.label,
        filterTerms: filters.terms,
        openOnly
      };
    }

    return {
      startDateTime: now,
      endDateTime: endOfZonedDay(today),
      heading: "Here are the remaining classes for today:",
      rangeLabel: "today",
      filterLabel: filters.label,
      filterTerms: filters.terms,
      openOnly
    };
  }

  if (normalized.includes("this weekend") || normalized.includes("weekend")) {
    const daysUntilSaturday = todayWeekday === 0 ? 0 : (6 - todayWeekday + 7) % 7;
    const weekendStart = addDaysToIsoDate(today, daysUntilSaturday);
    const weekendEnd = todayWeekday === 0 ? today : addDaysToIsoDate(weekendStart, 1);

    return {
      startDateTime: weekendStart === today ? now : startOfZonedDay(weekendStart),
      endDateTime: endOfZonedDay(weekendEnd),
      heading: "Here are the classes for this weekend:",
      rangeLabel: "this weekend",
      filterLabel: filters.label,
      filterTerms: filters.terms,
      openOnly
    };
  }

  const weekday = weekdayTokens.find((item) => normalized.includes(item.token));

  if (weekday) {
    const daysUntil = (weekday.index - todayWeekday + 7) % 7;
    const isoDate = addDaysToIsoDate(today, daysUntil);
    const label = timeWindow ? `${weekday.token} ${timeWindow.label}` : weekday.token;
    return dayQuery(isoDate, timeWindow, `Here are the ${label} classes:`, label, filters, openOnly);
  }

  const endDate = addDaysToIsoDate(today, config.lookaheadDays);
  return {
    startDateTime: now,
    endDateTime: endOfZonedDay(endDate),
    heading: `Here are the next ${config.lookaheadDays} days of classes:`,
    rangeLabel: `the next ${config.lookaheadDays} days`,
    filterLabel: filters.label,
    filterTerms: filters.terms,
    openOnly
  };
}

export function filterScheduleClasses(classes: MindbodyClass[], query: ScheduleQuery): MindbodyClass[] {
  return classes.filter((item) => {
    const classStart = parseMindbodyDateTime(item.startDateTime);

    if (!classStart || classStart < query.startDateTime || classStart > query.endDateTime) {
      return false;
    }

    if (query.openOnly && !item.isBookable) {
      return false;
    }

    if (query.filterTerms.length === 0) {
      return true;
    }

    const haystack = `${item.className} ${item.classType} ${item.description}`.toLowerCase();
    return query.filterTerms.some((term) => haystack.includes(term));
  });
}

export function formatScheduleReply(classes: MindbodyClass[], query: ScheduleQuery): string {
  const heading = query.filterLabel ? `${query.heading.replace(/:$/, "")} matching ${query.filterLabel}:` : query.heading;

  if (classes.length === 0) {
    return [
      `I checked MINDBODY and did not find matching classes for ${query.rangeLabel}.`,
      "Live availability can change, so please use the live schedule link to double-check and reserve your spot."
    ].join(" ");
  }

  return [
    heading,
    ...classes.map(formatClassLine),
    classes.some((item) => item.isBookable && item.action.url)
      ? "Live availability can change. Use a Sign Up button to continue in Mindbody, or use the schedule link to see all classes."
      : "Live availability can change. Use the schedule link to reserve your spot."
  ].join("\n");
}

export function buildScheduleCtas(classes: MindbodyClass[]): Cta[] {
  const signUpCtas = classes
    .filter((item) => item.isBookable && Boolean(item.action.url))
    .map((item) => ({
      label: formatSignUpLabel(item),
      url: String(item.action.url)
    }));

  return [scheduleCta, ...signUpCtas];
}

function dayQuery(
  isoDate: string,
  timeWindow: ReturnType<typeof detectTimeWindow>,
  heading: string,
  rangeLabel: string,
  filters: { label: string | null; terms: string[] },
  openOnly: boolean
): ScheduleQuery {
  if (!timeWindow) {
    return {
      startDateTime: startOfZonedDay(isoDate),
      endDateTime: endOfZonedDay(isoDate),
      heading,
      rangeLabel,
      filterLabel: filters.label,
      filterTerms: filters.terms,
      openOnly
    };
  }

  return {
    startDateTime: zonedDateTimeToDate({
      ...dateParts(isoDate),
      hour: timeWindow.startHour,
      minute: 0,
      second: 0
    }),
    endDateTime: zonedDateTimeToDate({
      ...dateParts(isoDate),
      hour: timeWindow.endHour,
      minute: 59,
      second: 59
    }),
    heading,
    rangeLabel,
    filterLabel: filters.label,
    filterTerms: filters.terms,
    openOnly
  };
}

function detectTimeWindow(message: string): { label: string; startHour: number; endHour: number } | null {
  if (message.includes("morning")) {
    return {
      label: "morning",
      startHour: 0,
      endHour: 11
    };
  }

  if (message.includes("afternoon")) {
    return {
      label: "afternoon",
      startHour: 12,
      endHour: 16
    };
  }

  if (message.includes("evening")) {
    return {
      label: "evening",
      startHour: 17,
      endHour: 23
    };
  }

  return null;
}

function detectScheduleFilters(message: string): { label: string | null; terms: string[] } {
  if (/\b(beginner|new student|first class)\b/.test(message)) {
    return {
      label: "beginner-friendly classes",
      terms: ["gentle yoga", "slow flow", "deep stretch", "beginner"]
    };
  }

  const filters: Array<{ label: string; terms: string[] }> = [
    { label: "barre", terms: ["barre"] },
    { label: "vinyasa", terms: ["vinyasa"] },
    { label: "slow flow", terms: ["slow flow"] },
    { label: "gentle yoga", terms: ["gentle yoga"] },
    { label: "deep stretch", terms: ["deep stretch"] },
    { label: "meditation", terms: ["meditation"] },
    { label: "strength or conditioning", terms: ["strength", "conditioning", "total body"] }
  ];
  const matched = filters.filter((filter) => filter.terms.some((term) => message.includes(term)));

  return {
    label: matched.length > 0 ? matched.map((filter) => filter.label).join(", ") : null,
    terms: matched.flatMap((filter) => filter.terms)
  };
}

function formatClassLine(item: MindbodyClass): string {
  const when = formatClassDateTime(item.startDateTime);
  return `- ${when}: ${item.className} with ${item.staffName} (${formatAvailability(item)})`;
}

function formatClassDateTime(value: string | null): string {
  const date = parseMindbodyDateTime(value);

  if (!date) {
    return "Time TBA";
  }

  return new Intl.DateTimeFormat("en-US", {
    timeZone: MINDBODY_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function formatAvailability(item: MindbodyClass): string {
  if (item.isCanceled) {
    return "canceled";
  }

  if (!item.isBookable) {
    return item.spotsOpen === 0 ? "full" : "closed";
  }

  if (item.spotsOpen === null) {
    return "open";
  }

  return item.spotsOpen === 1 ? "1 spot open" : `${item.spotsOpen} spots open`;
}

function formatSignUpLabel(item: MindbodyClass): string {
  const date = parseMindbodyDateTime(item.startDateTime);

  if (!date) {
    return `Sign Up: ${item.className}`;
  }

  const when = new Intl.DateTimeFormat("en-US", {
    timeZone: MINDBODY_TIME_ZONE,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);

  return `Sign Up: ${when} ${item.className}`;
}

function dateParts(isoDate: string): { year: number; month: number; day: number } {
  const [year, month, day] = isoDate.split("-").map(Number);
  return { year, month, day };
}
