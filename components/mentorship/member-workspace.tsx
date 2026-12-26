"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  CalendarDays,
  Clock3,
  Check,
  RefreshCw,
  Video,
  CalendarPlus,
} from "lucide-react";
import { MENTORSHIP_CONTACT_URL } from "@/lib/mentorship";
import {
  workspaceRequest,
  WorkspaceError,
  dayKey,
  dayLabel,
  timeLabel,
  durationLabel,
  calendarFile,
  MENTORSHIP_TIMEZONE,
  type MemberState,
  type WorkspaceSlot,
  type LoginResult,
} from "@/lib/mentorship-booking";
import {
  WorkspaceShell,
  WorkspaceDialog,
  WorkspaceButton,
  WorkspaceErrorNotice,
  readWorkspaceSession,
  saveWorkspaceSession,
} from "./workspace-shared";
export function MemberWorkspace() {
  const [token, setToken] = useState(""),
    [ready, setReady] = useState(false),
    [data, setData] = useState<MemberState | null>(null),
    [busy, setBusy] = useState(false),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [code, setCode] = useState(""),
    [date, setDate] = useState(""),
    [selected, setSelected] = useState<WorkspaceSlot | null>(null),
    [rescheduling, setRescheduling] = useState(false),
    [cancelOpen, setCancelOpen] = useState(false),
    [localZone, setLocalZone] = useState(MENTORSHIP_TIMEZONE);
  const sequence = useRef(0),
    requestId = useRef(""),
    availability = useRef<HTMLElement>(null),
    mutating = useRef(false);
  const logout = useCallback(() => {
    sequence.current++;
    saveWorkspaceSession(false, "");
    setToken("");
    setData(null);
    setSelected(null);
    setCancelOpen(false);
    setCode("");
    setRescheduling(false);
  }, []);
  useEffect(() => {
    setToken(readWorkspaceSession(false));
    setReady(true);
    setLocalZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  const refresh = useCallback(
    async (quiet = false) => {
      if (!token) return;
      const seq = ++sequence.current;
      if (!quiet) setRefreshing(true);
      try {
        const state = await workspaceRequest<MemberState>("booking_state", {
          token,
        });
        if (sequence.current === seq) {
          setData(state);
          if (!quiet) setError("");
        }
      } catch (reason) {
        if (sequence.current === seq) {
          if (reason instanceof WorkspaceError && reason.code === "auth")
            logout();
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось обновить расписание.",
          );
        }
      } finally {
        if (sequence.current === seq) setRefreshing(false);
      }
    },
    [token, logout],
  );
  useEffect(() => {
    if (!token) return;
    void refresh();
    const update = () => {
      if (!document.hidden && !mutating.current) void refresh(true);
    };
    const interval = setInterval(update, 45000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
      sequence.current++;
    };
  }, [token, refresh]);
  const slots = data?.slots || [],
    days = [...new Set(slots.map((s) => dayKey(s.start)))];
  const currentDate = days.includes(date)
    ? date
    : days.find((day) =>
        slots.some((s) => dayKey(s.start) === day && s.state === "free"),
      ) ||
      days[0] ||
      "";
  const shown = slots.filter((s) => dayKey(s.start) === currentDate),
    booking = data?.booking;
  useEffect(() => {
    if (selected && booking?.slotId === selected.id) {
      setSelected(null);
      setRescheduling(false);
    }
  }, [booking?.slotId, selected]);
  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await workspaceRequest<LoginResult>("booking_login", {
        code,
      });
      saveWorkspaceSession(false, result.token);
      setToken(result.token);
      setCode("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось войти.");
    } finally {
      setBusy(false);
    }
  }
  async function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const form = new FormData(event.currentTarget);
    mutating.current = true;
    setBusy(true);
    setError("");
    if (!requestId.current) requestId.current = crypto.randomUUID();
    try {
      await workspaceRequest("booking_reserve", {
        token,
        slotId: selected.id,
        topic: form.get("topic"),
        requestId: requestId.current,
        ...(rescheduling && booking
          ? { replaceId: booking.id, version: booking.version }
          : {}),
      });
      setSelected(null);
      setRescheduling(false);
      setNotice(
        rescheduling
          ? "Запись перенесена. Старое время освободилось."
          : "Ты записан. Встреча сохранена в твоём кабинете.",
      );
      requestId.current = "";
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось записаться.",
      );
      if (reason instanceof WorkspaceError && reason.code === "auth") logout();
      else void refresh(true);
    } finally {
      mutating.current = false;
      setBusy(false);
    }
  }
  async function cancel() {
    if (!booking || busy) return;
    setBusy(true);
    mutating.current = true;
    setError("");
    try {
      await workspaceRequest("booking_cancel", {
        token,
        bookingId: booking.id,
        version: booking.version,
        requestId: crypto.randomUUID(),
      });
      setCancelOpen(false);
      setRescheduling(false);
      setNotice("Запись отменена. Можно выбрать другое время.");
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось отменить запись.",
      );
    } finally {
      setBusy(false);
      mutating.current = false;
    }
  }
  function select(slot: WorkspaceSlot) {
    if (booking && !rescheduling) return;
    setError("");
    requestId.current = "";
    setSelected(slot);
  }
  if (!ready)
    return (
      <WorkspaceShell>
        <p className="workspace-loading" role="status">
          Открываем кабинет…
        </p>
      </WorkspaceShell>
    );
  if (!token)
    return (
      <WorkspaceShell>
        <div className="workspace-login">
          <div className="workspace-login-copy">
            <div className="nw-label">Менторство</div>
            <h1>
              Кабинет <br />
              участника<span>.</span>
            </h1>
            <p>
              Выбирай удобное время, переноси созвоны и открывай ссылку на
              встречу с Ярославом.
            </p>
            <a
              href={MENTORSHIP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Запросить код у Ярослава
            </a>
          </div>
          <form onSubmit={login} className="workspace-login-form">
            <h2>Вход по коду</h2>
            <p>Код выдаёт Ярослав после подтверждения участия.</p>
            <label>
              Твой код
              <input
                className="workspace-code-input"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="XXXX-XXXX-XXXX-XXXX"
                maxLength={40}
              />
            </label>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton type="submit" busy={busy}>
              Войти в кабинет
            </WorkspaceButton>
            <small>
              В коде можно оставлять пробелы и дефисы. Не передавай личный код
              другим.
            </small>
          </form>
        </div>
      </WorkspaceShell>
    );
  return (
    <WorkspaceShell onLogout={logout}>
      <header className="workspace-title">
        <div>
          <span className="workspace-kicker">Твоё менторство</span>
          <h1>
            {data ? `Привет, ${data.user.name.split(" ")[0]}.` : "Твой кабинет"}
          </h1>
          <p>
            {booking
              ? "Ближайший созвон уже в расписании."
              : "Выбери день и время для личного разбора."}
          </p>
        </div>
        <button
          className="workspace-refresh"
          aria-label="Обновить расписание"
          onClick={() => void refresh()}
          disabled={refreshing || busy}
        >
          <RefreshCw size={17} className={refreshing ? "workspace-spin" : ""} />
          <span>Обновить</span>
        </button>
      </header>
      <WorkspaceErrorNotice>
        {!selected && !cancelOpen ? error : ""}
      </WorkspaceErrorNotice>
      {notice && (
        <p className="workspace-notice" role="status">
          <Check size={18} />
          {notice}
        </p>
      )}
      {!data ? (
        <p className="workspace-loading" role="status">
          Загружаем расписание…
        </p>
      ) : (
        <>
          {booking && (
            <section className="workspace-upcoming">
              <div className="workspace-date-badge">
                <strong>
                  {new Date(booking.start).toLocaleDateString("ru", {
                    day: "numeric",
                    timeZone: MENTORSHIP_TIMEZONE,
                  })}
                </strong>
                <span>
                  {new Date(booking.start).toLocaleDateString("ru", {
                    month: "short",
                    timeZone: MENTORSHIP_TIMEZONE,
                  })}
                </span>
              </div>
              <div className="workspace-upcoming-copy">
                <span className="workspace-kicker">Ты записан</span>
                <h2>{dayLabel(booking.start)}</h2>
                <p>
                  <Clock3 size={17} />
                  {timeLabel(booking.start)}–{timeLabel(booking.end)} · Минск ·{" "}
                  {durationLabel(booking)}
                </p>
                {localZone !== MENTORSHIP_TIMEZONE && (
                  <p className="workspace-muted">
                    У тебя: {dayLabel(booking.start, localZone)},{" "}
                    {timeLabel(booking.start, localZone)} ({localZone})
                  </p>
                )}
                {booking.topic && (
                  <p className="workspace-topic">{booking.topic}</p>
                )}
                <p className="workspace-muted">
                  {booking.meetingUrl
                    ? "Ссылка на встречу готова."
                    : "Ярослав добавит ссылку здесь или пришлёт её в Telegram перед созвоном."}
                </p>
                <div className="workspace-actions">
                  {booking.meetingUrl && (
                    <a
                      className="workspace-button"
                      href={booking.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Video size={18} />
                      Открыть встречу
                    </a>
                  )}
                  <button
                    className="workspace-secondary"
                    onClick={() => calendarFile(booking)}
                  >
                    <CalendarPlus size={17} />В календарь
                  </button>
                  <button
                    className="workspace-text-button"
                    onClick={() => {
                      setRescheduling(true);
                      setNotice("");
                      availability.current?.scrollIntoView({
                        behavior: "auto",
                        block: "start",
                      });
                    }}
                  >
                    Перенести
                  </button>
                  <button
                    className="workspace-text-button workspace-danger"
                    onClick={() => {
                      setError("");
                      setCancelOpen(true);
                    }}
                  >
                    Отменить запись
                  </button>
                </div>
              </div>
            </section>
          )}
          <div className="workspace-booking-layout">
            <section ref={availability} className="workspace-availability">
              <div className="workspace-section-title">
                <div>
                  <h2>
                    {rescheduling
                      ? "Выбери новое время"
                      : "Расписание созвонов"}
                  </h2>
                  <p>
                    {rescheduling
                      ? "Текущая запись сохранится, пока новый слот не будет подтверждён."
                      : "Время указано по Минску (UTC+3). Один созвон — один участник."}
                  </p>
                </div>
                {rescheduling && (
                  <button
                    className="workspace-text-button"
                    onClick={() => {
                      setRescheduling(false);
                      setSelected(null);
                    }}
                  >
                    Оставить прежнее время
                  </button>
                )}
              </div>
              {!days.length ? (
                <div className="workspace-empty">
                  <CalendarDays size={30} />
                  <h3>Ярослав скоро откроет время</h3>
                  <p>
                    Когда появятся свободные интервалы, здесь можно будет
                    записаться. Уже выбранная встреча останется выше.
                  </p>
                  <a
                    href={MENTORSHIP_CONTACT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Уточнить расписание в Telegram
                  </a>
                </div>
              ) : (
                <>
                  <div
                    className="workspace-days"
                    role="group"
                    aria-label="Выбрать дату созвона"
                  >
                    {days.map((day) => {
                      const first = slots.find((s) => dayKey(s.start) === day)!;
                      const free = slots.filter(
                        (s) => dayKey(s.start) === day && s.state === "free",
                      ).length;
                      return (
                        <button
                          key={day}
                          className={currentDate === day ? "is-selected" : ""}
                          aria-pressed={currentDate === day}
                          onClick={(event) => {
                            setDate(day);
                            event.currentTarget.scrollIntoView({
                              inline: "nearest",
                              block: "nearest",
                            });
                          }}
                        >
                          <span>
                            {new Intl.DateTimeFormat("ru", {
                              weekday: "short",
                              timeZone: MENTORSHIP_TIMEZONE,
                            }).format(new Date(first.start))}
                          </span>
                          <strong>
                            {new Date(first.start).toLocaleDateString("ru", {
                              day: "numeric",
                              month: "short",
                              timeZone: MENTORSHIP_TIMEZONE,
                            })}
                          </strong>
                          <small>
                            {free ? `Свободно · ${free}` : "Мест нет"}
                          </small>
                        </button>
                      );
                    })}
                  </div>
                  <h3 className="workspace-selected-date">
                    {shown[0] && dayLabel(shown[0].start)}
                  </h3>
                  <div className="workspace-times">
                    {shown.map((slot) => (
                      <button
                        key={slot.id}
                        disabled={
                          slot.state !== "free" || (!!booking && !rescheduling)
                        }
                        onClick={() => select(slot)}
                        className={slot.state === "mine" ? "is-mine" : ""}
                      >
                        <strong>{timeLabel(slot.start)}</strong>
                        <span>
                          {slot.state === "busy"
                            ? "Занято"
                            : slot.state === "mine"
                              ? "Твоя запись"
                              : durationLabel(slot)}
                        </span>
                      </button>
                    ))}
                  </div>
                  {booking && !rescheduling && (
                    <p className="workspace-muted">
                      У тебя уже есть встреча. Для смены времени нажми
                      «Перенести» в своей записи.
                    </p>
                  )}
                </>
              )}
            </section>
            <aside className="workspace-guide">
              <h3>Что будет на разборе</h3>
              <ol>
                <li>Познакомимся с твоим опытом и продуктом.</li>
                <li>Разберём текущие переговоры и трудности.</li>
                <li>Определим первые задачи для личной работы.</li>
              </ol>
              <p>
                Подготовь пару реальных диалогов и вопросы, с которыми хочешь
                разобраться.
              </p>
              <hr />
              <p>Твои контакты и запись видны только тебе и Ярославу.</p>
              <p className="workspace-muted">
                Доступ до{" "}
                {new Date(data.user.expiresAt).toLocaleDateString("ru", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: MENTORSHIP_TIMEZONE,
                })}
                .
              </p>
            </aside>
          </div>
        </>
      )}
      {selected && (
        <WorkspaceDialog
          title={rescheduling ? "Перенести созвон?" : "Подтвердить запись"}
          onClose={() => !busy && setSelected(null)}
        >
          <form onSubmit={reserve} className="workspace-form">
            <div className="workspace-confirm-time">
              <CalendarDays size={24} />
              <div>
                <strong>{dayLabel(selected.start)}</strong>
                <p>
                  {timeLabel(selected.start)}–{timeLabel(selected.end)} по
                  Минску · {durationLabel(selected)}
                </p>
                {localZone !== MENTORSHIP_TIMEZONE && (
                  <small>
                    У тебя: {timeLabel(selected.start, localZone)} ({localZone})
                  </small>
                )}
              </div>
            </div>
            <label>
              Что хочешь разобрать?{" "}
              <span className="workspace-muted">Необязательно</span>
              <textarea
                name="topic"
                maxLength={1000}
                rows={3}
                defaultValue={booking?.topic || ""}
                placeholder="Например, клиент сомневается из-за цены"
              />
            </label>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton type="submit" busy={busy}>
              {rescheduling ? "Подтвердить перенос" : "Записаться на созвон"}
            </WorkspaceButton>
          </form>
        </WorkspaceDialog>
      )}
      {cancelOpen && booking && (
        <WorkspaceDialog
          title="Отменить запись?"
          onClose={() => !busy && setCancelOpen(false)}
        >
          <div className="workspace-form">
            <p>
              {dayLabel(booking.start)}, {timeLabel(booking.start)} по Минску.
              Это время снова станет свободным.
            </p>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton busy={busy} onClick={() => void cancel()}>
              Да, отменить запись
            </WorkspaceButton>
            <button
              className="workspace-secondary"
              onClick={() => setCancelOpen(false)}
              disabled={busy}
            >
              Сохранить запись
            </button>
          </div>
        </WorkspaceDialog>
      )}
    </WorkspaceShell>
  );
}
