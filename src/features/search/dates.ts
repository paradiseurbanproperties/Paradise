import { platformTimeZone } from "@/config/locale";

const platformDateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: platformTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function utcCalendarDate(year: number, month: number, day: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function mexicoCityMidnightUtc(year: number, month: number, day: number) {
  const targetWallTime = utcCalendarDate(year, month, day).getTime();
  let candidate = targetWallTime;
  let resolved = false;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(platformDateParts.formatToParts(candidate).map(({ type, value }) => [type, value]));
    const localAsUtc = utcCalendarDate(
      Number(parts.year),
      Number(parts.month),
      Number(parts.day),
    );
    localAsUtc.setUTCHours(Number(parts.hour), Number(parts.minute), Number(parts.second), 0);
    const correction = targetWallTime - localAsUtc.getTime();
    if (correction === 0) {
      resolved = true;
      break;
    }
    candidate += correction;
  }

  if (!resolved) throw new RangeError("No se pudo resolver el inicio del día en la zona horaria de Paradise.");
  return new Date(candidate).toISOString();
}

function parseIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError("Fecha inválida.");

  const [, rawYear, rawMonth, rawDay] = match;
  const year = Number(rawYear);
  const month = Number(rawMonth);
  const day = Number(rawDay);
  const normalized = utcCalendarDate(year, month, day);
  if (normalized.getUTCFullYear() !== year || normalized.getUTCMonth() + 1 !== month || normalized.getUTCDate() !== day) {
    throw new RangeError("Fecha inválida.");
  }
  return { year, month, day };
}

export function mexicoCityDateStartUtc(value: string) {
  const { year, month, day } = parseIsoDate(value);
  return mexicoCityMidnightUtc(year, month, day);
}

export function mexicoCityDayAfterStartUtc(value: string) {
  const { year, month, day } = parseIsoDate(value);
  const nextDate = utcCalendarDate(year, month, day + 1);
  return mexicoCityMidnightUtc(nextDate.getUTCFullYear(), nextDate.getUTCMonth() + 1, nextDate.getUTCDate());
}
