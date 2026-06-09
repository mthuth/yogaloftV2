import { fetchWithTimeout } from "./http.js";

export const MINDBODY_TIME_ZONE = "America/New_York";

export interface MindbodyConfig {
  apiBaseUrl: string;
  apiKey?: string;
  siteId?: string;
  bookingBaseUrl: string;
  bookingSiteId: string;
  defaultLocationId: string;
  cacheTtlSeconds: number;
  lookaheadDays: number;
  maxResults: number;
  bookUrl: string;
}

export interface MindbodyStatus {
  configured: boolean;
  hasApiKey: boolean;
  hasSiteId: boolean;
  apiBaseUrl: string;
  bookingBaseUrl: string;
  bookingSiteId: string;
  defaultLocationId: string;
  cacheTtlSeconds: number;
  lookaheadDays: number;
  maxResults: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
}

export interface MindbodyClassAction {
  label: string;
  kind: "book" | "closed" | "canceled";
  disabled: boolean;
  url: string | null;
}

export interface MindbodyClass {
  id: string | null;
  className: string;
  classType: string;
  description: string;
  staffName: string;
  locationName: string;
  locationId: string | null;
  isCanceled: boolean;
  isAvailable: boolean;
  isBookable: boolean;
  bookingStatus: string | null;
  webCapacity: number | null;
  webBooked: number | null;
  spotsOpen: number | null;
  startDateTime: string | null;
  endDateTime: string | null;
  action: MindbodyClassAction;
}

export interface MindbodyScheduleDay {
  key: string;
  isoDate: string;
  weekday: string;
  shortDate: string;
  isToday: boolean;
  classes: MindbodyClass[];
}

export interface MindbodyScheduleWeek {
  startDate: string;
  endDate: string;
  days: MindbodyScheduleDay[];
  staffOptions: string[];
  classTypeOptions: string[];
  bookUrl: string;
  cacheTtlSeconds: number;
}

interface CacheEntry {
  expiresAt: number;
  classes: MindbodyClass[];
}

interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const scheduleCache = new Map<string, CacheEntry>();
let lastSuccessAt: string | null = null;
let lastFailureAt: string | null = null;
let lastError: string | null = null;

export function getMindbodyConfig(): MindbodyConfig {
  return {
    apiBaseUrl: (process.env.MINDBODY_API_BASE_URL || "https://api.mindbodyonline.com/public/v6").replace(/\/$/, ""),
    apiKey: process.env.MINDBODY_API_KEY,
    siteId: process.env.MINDBODY_SITE_ID,
    bookingBaseUrl: (process.env.MINDBODY_BOOKING_BASE_URL || "https://cart.mindbodyonline.com").replace(/\/$/, ""),
    bookingSiteId: process.env.MINDBODY_BOOKING_SITE_ID || "26017",
    defaultLocationId: process.env.MINDBODY_DEFAULT_LOCATION_ID || "1",
    cacheTtlSeconds: parsePositiveInteger(process.env.MINDBODY_SCHEDULE_CACHE_TTL_SECONDS, 60),
    lookaheadDays: parsePositiveInteger(process.env.MINDBODY_SCHEDULE_LOOKAHEAD_DAYS, 7),
    maxResults: parsePositiveInteger(process.env.MINDBODY_SCHEDULE_MAX_RESULTS, 8),
    bookUrl: process.env.SCHEDULE_BOOK_URL || "https://www.yogaloftohio.com/schedule"
  };
}

export function getMindbodyStatus(): MindbodyStatus {
  const config = getMindbodyConfig();
  const hasApiKey = Boolean(config.apiKey);
  const hasSiteId = Boolean(config.siteId);

  return {
    configured: hasApiKey && hasSiteId,
    hasApiKey,
    hasSiteId,
    apiBaseUrl: config.apiBaseUrl,
    bookingBaseUrl: config.bookingBaseUrl,
    bookingSiteId: config.bookingSiteId,
    defaultLocationId: config.defaultLocationId,
    cacheTtlSeconds: config.cacheTtlSeconds,
    lookaheadDays: config.lookaheadDays,
    maxResults: config.maxResults,
    lastSuccessAt,
    lastFailureAt,
    lastError
  };
}

export function clearMindbodyScheduleCache(): void {
  scheduleCache.clear();
  lastSuccessAt = null;
  lastFailureAt = null;
  lastError = null;
}

export async function getMindbodyClasses({
  startDateTime,
  endDateTime,
  bypassCache = false
}: {
  startDateTime: Date;
  endDateTime: Date;
  bypassCache?: boolean;
}): Promise<MindbodyClass[]> {
  const config = getMindbodyConfig();
  assertMindbodyConfig(config);

  const start = startDateTime.toISOString();
  const end = endDateTime.toISOString();
  const cacheKey = `${start}|${end}`;
  const cached = scheduleCache.get(cacheKey);

  if (!bypassCache && cached && cached.expiresAt > Date.now()) {
    return cached.classes;
  }

  const params = new URLSearchParams({
    StartDateTime: start,
    EndDateTime: end,
    Limit: "200"
  });
  const payload = await mindbodyRequest(`/class/classes?${params.toString()}`, config);
  const rawClasses = Array.isArray(payload.Classes) ? payload.Classes : [];
  const classes = rawClasses
    .map((item) => normalizeMindbodyClass(item))
    .filter((item) => Boolean(item.startDateTime))
    .sort(compareClassesByStart);

  scheduleCache.set(cacheKey, {
    expiresAt: Date.now() + config.cacheTtlSeconds * 1000,
    classes
  });

  return classes;
}

export async function getScheduleWeek({
  startDate = null,
  days = 7
}: {
  startDate?: string | null;
  days?: number;
} = {}): Promise<MindbodyScheduleWeek> {
  const config = getMindbodyConfig();
  const safeDays = clampInteger(days, 1, 14, 7);
  const firstDate = isIsoDate(startDate) ? startDate : toDateKeyInTimeZone(new Date());
  const lastDate = addDaysToIsoDate(firstDate, safeDays - 1);
  const windowStart = startOfZonedDay(firstDate);
  const windowEnd = endOfZonedDay(lastDate);
  const classes = await getMindbodyClasses({
    startDateTime: windowStart,
    endDateTime: windowEnd
  });
  const dayMap = new Map<string, MindbodyScheduleDay>();

  for (let index = 0; index < safeDays; index += 1) {
    const isoDate = addDaysToIsoDate(firstDate, index);
    const label = formatDayLabel(isoDate);
    dayMap.set(isoDate, {
      key: isoDate,
      isoDate,
      weekday: label.weekday,
      shortDate: label.shortDate,
      isToday: isoDate === toDateKeyInTimeZone(new Date()),
      classes: []
    });
  }

  for (const item of classes) {
    const classDate = item.startDateTime ? toDateKeyInTimeZone(parseMindbodyDateTime(item.startDateTime) || new Date(item.startDateTime)) : null;

    if (classDate && dayMap.has(classDate)) {
      dayMap.get(classDate)?.classes.push(item);
    }
  }

  return {
    startDate: firstDate,
    endDate: lastDate,
    days: [...dayMap.values()],
    staffOptions: uniqueSorted(classes.map((item) => item.staffName).filter(Boolean)),
    classTypeOptions: uniqueSorted(classes.map((item) => item.classType).filter(Boolean)),
    bookUrl: config.bookUrl,
    cacheTtlSeconds: config.cacheTtlSeconds
  };
}

export function normalizeMindbodyClass(item: Record<string, any> = {}): MindbodyClass {
  const classDescription = asRecord(item.ClassDescription);
  const sessionType = asRecord(classDescription.SessionType);
  const staff = asRecord(item.Staff);
  const location = asRecord(item.Location);
  const config = getMindbodyConfig();
  const webCapacity = toNullableNumber(item.WebCapacity);
  const webBooked = toNullableNumber(item.WebBooked);
  const spotsOpen = webCapacity !== null && webBooked !== null ? Math.max(webCapacity - webBooked, 0) : null;
  const isCanceled = Boolean(item.IsCanceled);
  const isAvailable = Boolean(item.IsAvailable) && !isCanceled;
  const isBookable = isAvailable && (spotsOpen === null || spotsOpen > 0);
  const className = cleanText(classDescription.Name || classDescription.Description || item.ClassDescription || "Class");
  const classType = cleanText(sessionType.Name || classDescription.Category || "Class");

  const normalized: MindbodyClass = {
    id: item.Id === undefined || item.Id === null ? null : String(item.Id),
    className,
    classType,
    description: cleanText(classDescription.Description || ""),
    staffName: cleanText(staff.Name || staff.DisplayName || "Instructor TBA"),
    locationName: cleanText(location.Name || ""),
    locationId: getLocationId(item, location, config.defaultLocationId),
    isCanceled,
    isAvailable,
    isBookable,
    bookingStatus: typeof item.BookingStatus === "string" ? item.BookingStatus : null,
    webCapacity,
    webBooked,
    spotsOpen,
    startDateTime: typeof item.StartDateTime === "string" ? item.StartDateTime : null,
    endDateTime: typeof item.EndDateTime === "string" ? item.EndDateTime : null,
    action: {
      label: "Class Is Closed",
      kind: "closed",
      disabled: true,
      url: null
    }
  };

  normalized.action = getMindbodyClassAction(normalized);
  return normalized;
}

export function getMindbodyClassAction(
  item: Pick<MindbodyClass, "id" | "className" | "isCanceled" | "isBookable" | "locationId" | "spotsOpen" | "startDateTime">
): MindbodyClassAction {
  const config = getMindbodyConfig();

  if (item.isCanceled) {
    return {
      label: "Canceled",
      kind: "canceled",
      disabled: true,
      url: null
    };
  }

  if (item.isBookable) {
    const bookingUrl = buildMindbodyBookingUrl(item, config);

    return {
      label: bookingUrl ? "Sign Up" : "View Live Schedule",
      kind: "book",
      disabled: false,
      url: bookingUrl || config.bookUrl
    };
  }

  return {
    label: item.spotsOpen === 0 ? "Class Is Full" : "Class Is Closed",
    kind: "closed",
    disabled: true,
    url: null
  };
}

export function buildMindbodyBookingUrl(
  item: Pick<MindbodyClass, "id" | "className" | "locationId" | "startDateTime">,
  config = getMindbodyConfig()
): string | null {
  if (!item.id || !config.bookingSiteId) {
    return null;
  }

  const params = new URLSearchParams({
    "item[info]": formatMindbodyBookingInfo(item.startDateTime),
    "item[mbo_id]": item.id,
    "item[mbo_location_id]": item.locationId || config.defaultLocationId,
    "item[name]": item.className,
    "item[type]": "Class",
    theme: "legacy",
    widget_type: "schedule"
  });

  return `${config.bookingBaseUrl}/sites/${encodeURIComponent(config.bookingSiteId)}/cart/add_booking?${params.toString()}`;
}

export function parseMindbodyDateTime(value: string | null): Date | null {
  if (!value) {
    return null;
  }

  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);

  if (!match) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return zonedDateTimeToDate({
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] || 0)
  });
}

export function toDateKeyInTimeZone(date: Date, timeZone = MINDBODY_TIME_ZONE): string {
  const parts = getZonedDateParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function startOfZonedDay(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return zonedDateTimeToDate({
    year,
    month,
    day,
    hour: 0,
    minute: 0,
    second: 0
  });
}

export function endOfZonedDay(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return zonedDateTimeToDate({
    year,
    month,
    day,
    hour: 23,
    minute: 59,
    second: 59
  });
}

export function zonedDateTimeToDate(parts: ZonedDateParts, timeZone = MINDBODY_TIME_ZONE): Date {
  const targetUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  let date = new Date(targetUtc);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const observed = getZonedDateParts(date, timeZone);
    const observedUtc = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute, observed.second);
    const diff = targetUtc - observedUtc;

    if (diff === 0) {
      break;
    }

    date = new Date(date.getTime() + diff);
  }

  return date;
}

export function getIsoDateWeekday(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
}

function assertMindbodyConfig(config: MindbodyConfig): void {
  const missing = [];

  if (!config.apiKey) {
    missing.push("MINDBODY_API_KEY");
  }

  if (!config.siteId) {
    missing.push("MINDBODY_SITE_ID");
  }

  if (missing.length > 0) {
    throw new Error(`Mindbody config is missing: ${missing.join(", ")}`);
  }
}

async function mindbodyRequest(pathname: string, config: MindbodyConfig): Promise<Record<string, any>> {
  try {
    const response = await fetchWithTimeout(`${config.apiBaseUrl}${pathname}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Api-Key": String(config.apiKey),
        "Content-Type": "application/json",
        SiteId: String(config.siteId),
        "User-Agent": "YogaLoftChatbot/0.1"
      }
    }, "MINDBODY");
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      const message = payload?.Error?.Message || payload?.error?.message || payload?.Message || response.statusText || "Mindbody request failed.";
      throw new Error(message);
    }

    lastSuccessAt = new Date().toISOString();
    lastError = null;
    return payload;
  } catch (error) {
    lastFailureAt = new Date().toISOString();
    lastError = error instanceof Error ? error.message : "Unknown Mindbody error";
    throw error;
  }
}

function compareClassesByStart(left: MindbodyClass, right: MindbodyClass): number {
  const leftDate = left.startDateTime ? parseMindbodyDateTime(left.startDateTime) : null;
  const rightDate = right.startDateTime ? parseMindbodyDateTime(right.startDateTime) : null;
  return (leftDate?.getTime() || 0) - (rightDate?.getTime() || 0);
}

function getZonedDateParts(date: Date, timeZone: string): ZonedDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second")
  };
}

function formatDayLabel(isoDate: string): { weekday: string; shortDate: string } {
  const noon = zonedDateTimeToDate({
    ...datePartsFromIsoDate(isoDate),
    hour: 12,
    minute: 0,
    second: 0
  });

  return {
    weekday: new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: MINDBODY_TIME_ZONE }).format(noon),
    shortDate: new Intl.DateTimeFormat("en-US", { month: "2-digit", day: "2-digit", timeZone: MINDBODY_TIME_ZONE }).format(noon)
  };
}

function formatMindbodyBookingInfo(value: string | null): string {
  const date = parseMindbodyDateTime(value);

  if (!date) {
    return "Class";
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: MINDBODY_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "";

  return `${get("weekday")}. ${get("month")} ${get("day")}, ${get("year")} ${get("hour")}:${get("minute")} ${get("dayPeriod").toLowerCase()}`;
}

function getLocationId(item: Record<string, any>, location: Record<string, any>, fallback: string): string | null {
  const id = location.Id ?? location.ID ?? location.LocationId ?? location.LocationID ?? item.LocationId ?? item.LocationID ?? fallback;
  return id === undefined || id === null || id === "" ? null : String(id);
}

function datePartsFromIsoDate(isoDate: string): Pick<ZonedDateParts, "year" | "month" | "day"> {
  const [year, month, day] = isoDate.split("-").map(Number);
  return { year, month, day };
}

function cleanText(value: unknown): string {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&rsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === "object" ? value as Record<string, any> : {};
}

function toNullableNumber(value: unknown): number | null {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function clampInteger(value: number, min: number, max: number, fallback: number): number {
  return Number.isInteger(value) ? Math.min(Math.max(value, min), max) : fallback;
}

function isIsoDate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
