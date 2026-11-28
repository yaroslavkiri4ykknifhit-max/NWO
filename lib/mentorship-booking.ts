import { MENTORSHIP_API_URL } from "./mentorship";
export const MENTORSHIP_TIMEZONE = "Europe/Minsk";
export type Member = {
  id: string;
  name: string;
  telegram: string;
  active: boolean;
  expiresAt: string;
};
export type WorkspaceSlot = {
  id: string;
  start: string;
  end: string;
  state?: "free" | "busy" | "mine";
  open?: boolean;
  meetingUrl?: string;
};
export type Booking = {
  id: string;
  slotId: string;
  memberId: string;
  memberName?: string;
  telegram?: string;
  start: string;
  end: string;
  topic: string;
  status: "confirmed" | "cancelled";
  version: number;
  meetingUrl: string;
  cancelReason: string;
};
export type MemberState = {
  valid: true;
  timezone: string;
  user: Member;
  slots: WorkspaceSlot[];
  booking: Booking | null;
};
export type AdminState = {
  valid: true;
  timezone: string;
  members: Member[];
  slots: WorkspaceSlot[];
  bookings: Booking[];
};
export type LoginResult = {
  valid: true;
  token: string;
  user: { id: string; name: string };
};
export class WorkspaceError extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
  }
}
export async function workspaceRequest<T>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const result = await fetch(
      process.env.NEXT_PUBLIC_MENTORSHIP_API_URL || MENTORSHIP_API_URL,
      {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, ...payload }),
        redirect: "follow",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      },
    );
    if (!result.ok)
      throw new WorkspaceError(
        "Сервер не ответил. Повтори запрос через минуту.",
        "network",
      );
    const data = await result.json();
    if (!data.valid)
      throw new WorkspaceError(
        data.message || "Не удалось выполнить действие.",
        data.code || "server",
      );
    return data as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError")
      throw new WorkspaceError(
        "Ответ задерживается. Обнови расписание перед повтором — запись могла сохраниться.",
        "timeout",
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export function dayKey(value: string, timeZone = MENTORSHIP_TIMEZONE) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export function timeLabel(value: string, timeZone = MENTORSHIP_TIMEZONE) {
  return new Intl.DateTimeFormat("ru", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
}
export function dayLabel(value: string, timeZone = MENTORSHIP_TIMEZONE) {
  return new Intl.DateTimeFormat("ru", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  }).format(new Date(value));
}
export function durationLabel(slot: Pick<WorkspaceSlot, "start" | "end">) {
  return `${Math.round((Date.parse(slot.end) - Date.parse(slot.start)) / 60000)} мин`;
}
export function calendarFile(booking: Booking) {
  const escape = (value: string) =>
    value
      .replace(/\r\n?/g, "\n")
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  const stamp = (value: string) =>
    new Date(value)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const description =
    "Индивидуальный созвон NWO с Ярославом. " +
    (booking.topic || "") +
    "\n" +
    (booking.meetingUrl ||
      "Ссылка на созвон появится в кабинете. Связь: https://t.me/yaroslavkirichyk");
  const contents = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NWO//Mentorship//RU",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${booking.id}@newwayout.online`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(booking.start)}`,
    `DTEND:${stamp(booking.end)}`,
    "SUMMARY:Созвон NWO с Ярославом",
    `DESCRIPTION:${escape(description)}`,
    booking.meetingUrl ? `URL:${booking.meetingUrl}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([contents], { type: "text/calendar;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "NWO-call.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
