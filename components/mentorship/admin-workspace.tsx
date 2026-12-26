"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  Plus,
  Copy,
  CalendarDays,
  Users,
  RefreshCw,
  Clock3,
  Video,
  Check,
  ExternalLink,
} from "lucide-react";
import {
  workspaceRequest,
  WorkspaceError,
  dayKey,
  dayLabel,
  timeLabel,
  durationLabel,
  MENTORSHIP_TIMEZONE,
  type AdminState,
  type Member,
  type Booking,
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
type Modal =
  | { type: "slots" }
  | { type: "member"; member?: Member }
  | { type: "cancel"; booking: Booking }
  | { type: "move"; booking: Booking }
  | { type: "slot"; slot: WorkspaceSlot }
  | { type: "rotate"; member: Member }
  | null;
export function AdminWorkspace() {
  const [token, setToken] = useState(""),
    [ready, setReady] = useState(false),
    [data, setData] = useState<AdminState | null>(null),
    [busy, setBusy] = useState(false),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [tab, setTab] = useState<"schedule" | "members">("schedule"),
    [modal, setModal] = useState<Modal>(null),
    [date, setDate] = useState(""),
    [slotDate, setSlotDate] = useState(""),
    [slotEndDate, setSlotEndDate] = useState(""),
    [challenge, setChallenge] = useState(""),
    [otp, setOtp] = useState(""),
    [issued, setIssued] = useState<{ code: string; member: Member } | null>(
      null,
    ),
    [copied, setCopied] = useState(""),
    [duration, setDuration] = useState("60"),
    [gap, setGap] = useState("0"),
    [from, setFrom] = useState("10:00"),
    [to, setTo] = useState("13:00"),
    [search, setSearch] = useState("");
  const seq = useRef(0),
    requestId = useRef(""),
    mutating = useRef(false);
  const today = dayKey(new Date().toISOString()),
    defaultUntil = dayKey(new Date(Date.now() + 30 * 86400000).toISOString());
  const logout = useCallback(() => {
    seq.current++;
    saveWorkspaceSession(true, "");
    setToken("");
    setData(null);
    setIssued(null);
    setModal(null);
    setChallenge("");
    setOtp("");
  }, []);
  useEffect(() => {
    setToken(readWorkspaceSession(true));
    setReady(true);
  }, []);
  const refresh = useCallback(
    async (quiet = false) => {
      if (!token) return;
      const call = ++seq.current;
      if (!quiet) setRefreshing(true);
      try {
        const next = await workspaceRequest<AdminState>("booking_admin_state", {
          token,
        });
        if (call === seq.current) {
          setData(next);
          if (!quiet) setError("");
        }
      } catch (reason) {
        if (call === seq.current) {
          if (reason instanceof WorkspaceError && reason.code === "auth")
            logout();
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось обновить данные.",
          );
        }
      } finally {
        if (call === seq.current) setRefreshing(false);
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
    const timer = setInterval(update, 45000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      seq.current++;
    };
  }, [token, refresh]);
  function open(next: Modal) {
    if (next?.type === "slots" && !slotDate) {
      const tomorrow = dayKey(new Date(Date.now() + 86400000).toISOString());
      setSlotDate(tomorrow);
      setSlotEndDate(tomorrow);
    }
    setModal(next);
    requestId.current = crypto.randomUUID();
    setError("");
    setCopied("");
  }
  async function sendOTP() {
    setBusy(true);
    setError("");
    try {
      const result = await workspaceRequest<{ valid: true; challenge: string }>(
        "booking_admin_otp",
      );
      setChallenge(result.challenge);
      setNotice(
        "Код отправлен на yaroslav.paraonov@gmail.com. Он действует 10 минут.",
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось отправить код.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await workspaceRequest<LoginResult>(
        "booking_admin_verify",
        { challenge, code: otp },
      );
      saveWorkspaceSession(true, result.token);
      setToken(result.token);
      setChallenge("");
      setOtp("");
      setNotice("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось войти.");
    } finally {
      setBusy(false);
    }
  }
  async function mutate<
    T extends { valid: true; created?: number; code?: string; member?: Member },
  >(action: string, payload: Record<string, unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    mutating.current = true;
    setError("");
    try {
      const result = await workspaceRequest<T>(action, {
        ...payload,
        token,
        requestId: requestId.current || crypto.randomUUID(),
      });
      setModal(null);
      setNotice(
        result.created
          ? `Открыто интервалов: ${result.created}. Участники уже могут записываться.`
          : success,
      );
      if (result.code && result.member)
        setIssued({ code: result.code, member: result.member });
      await refresh();
    } catch (reason) {
      if (reason instanceof WorkspaceError && reason.code === "auth") logout();
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось сохранить изменения.",
      );
    } finally {
      setBusy(false);
      mutating.current = false;
    }
  }
  const upcomingSlots = (data?.slots || [])
    .filter((s) => Date.parse(s.end) > Date.now())
    .sort((a, b) => a.start.localeCompare(b.start));
  const activeBookings = (data?.bookings || []).filter(
    (b) => b.status === "confirmed" && Date.parse(b.end) > Date.now(),
  );
  const dates = [...new Set(upcomingSlots.map((s) => dayKey(s.start)))],
    currentDate = dates.includes(date) ? date : dates[0] || "",
    shown = upcomingSlots.filter((s) => dayKey(s.start) === currentDate);
  const freeSlots = upcomingSlots.filter(
    (s) =>
      s.open &&
      !activeBookings.some((b) => b.slotId === s.id) &&
      Date.parse(s.start) > Date.now() + 15 * 60000,
  );
  const filteredMembers = (data?.members || []).filter((m) =>
    `${m.name} ${m.telegram}`.toLowerCase().includes(search.toLowerCase()),
  );
  const overnight = Boolean(from && to && to < from);
  const preview = (() => {
    const [fh, fm] = from.split(":").map(Number),
      [th, tm] = to.split(":").map(Number);
    const days =
      Math.round((Date.parse(slotEndDate) - Date.parse(slotDate)) / 86400000) +
      1;
    const minutes = th * 60 + tm - (fh * 60 + fm) + (overnight ? 1440 : 0);
    const perDay = Math.max(
      0,
      Math.floor((minutes + Number(gap)) / (Number(duration) + Number(gap))),
    );
    const count = days * perDay;
    const error =
      !Number.isFinite(days) || days < 1
        ? "Выбери начало и конец периода."
        : days > 31
          ? "За один раз можно открыть до 31 дня."
          : !Number.isFinite(minutes) || minutes <= 0 || minutes > 960
            ? "Выбери окно от 1 минуты до 16 часов. Для полуночи укажи 00:00."
            : perDay < 1
              ? "В это окно не помещается созвон выбранной длительности."
              : count > 512
                ? "Слишком много интервалов. Сократи период или увеличь длительность."
                : "";
    return { count: error ? 0 : count, days, perDay, error };
  })();
  const previewCount = preview.count;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("Скопировано");
    } catch {
      setCopied("Не удалось скопировать. Выдели текст вручную.");
    }
  }
  function memberForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const member = modal?.type === "member" ? modal.member : undefined;
    void mutate(
      "booking_admin_member",
      {
        memberId: member?.id,
        name: form.get("name"),
        telegram: form.get("telegram"),
        until: form.get("until"),
        ...(member ? { active: form.get("active") === "on" } : {}),
      },
      member
        ? "Данные участника сохранены."
        : "Участник добавлен. Передай ему личный код.",
    );
  }
  if (!ready)
    return (
      <WorkspaceShell admin>
        <p className="workspace-loading">Открываем админку…</p>
      </WorkspaceShell>
    );
  if (!token)
    return (
      <WorkspaceShell admin>
        <div className="workspace-login">
          <div className="workspace-login-copy">
            <div className="nw-label">Менторство</div>
            <h1>
              Панель <br />
              управления<span>.</span>
            </h1>
            <p>
              Открывай удобное время, выдавай личные коды и смотри, кто
              записался на разбор.
            </p>
            <Link href="/mentorship/cabinet/">Открыть вход для участников</Link>
          </div>
          <div className="workspace-login-form">
            <h2>Вход для Ярослава</h2>
            <p>Одноразовый код придёт на почту администратора.</p>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            {!challenge ? (
              <WorkspaceButton busy={busy} onClick={() => void sendOTP()}>
                Получить код на почту
              </WorkspaceButton>
            ) : (
              <form onSubmit={verify} className="workspace-form">
                <label>
                  Код из письма
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    required
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                    className="workspace-code-input"
                    autoFocus
                  />
                </label>
                <WorkspaceButton type="submit" busy={busy}>
                  Войти в панель
                </WorkspaceButton>
                <button
                  type="button"
                  className="workspace-text-button"
                  disabled={busy}
                  onClick={() => void sendOTP()}
                >
                  Отправить новый код
                </button>
              </form>
            )}
            {notice && (
              <p role="status" className="workspace-muted">
                {notice}
              </p>
            )}
            <small>Вход сохраняется на 12 часов в этой вкладке.</small>
          </div>
        </div>
      </WorkspaceShell>
    );
  return (
    <WorkspaceShell admin onLogout={logout}>
      <header className="workspace-title">
        <div>
          <span className="workspace-kicker">Управление менторством</span>
          <h1>{tab === "schedule" ? "Расписание" : "Участники"}</h1>
          <p>
            {tab === "schedule"
              ? "Открой время для записи или выбери день, чтобы посмотреть встречи."
              : "Выдавай личные коды и меняй сроки доступа."}
          </p>
        </div>
        <div className="workspace-actions">
          <button
            className="workspace-refresh"
            disabled={refreshing || busy}
            onClick={() => void refresh()}
            aria-label="Обновить расписание"
          >
            <RefreshCw
              size={18}
              className={refreshing ? "workspace-spin" : ""}
            />
          </button>
          {tab === "schedule" && (
            <WorkspaceButton onClick={() => open({ type: "slots" })}>
              <Plus size={18} />
              Открыть время
            </WorkspaceButton>
          )}
        </div>
      </header>
      <div className="workspace-admin-overview">
        <span>
          <strong>{freeSlots.length}</strong> Свободно
        </span>
        <span>
          <strong>{activeBookings.length}</strong> Записано
        </span>
        <span>
          <strong>
            {data?.members.filter(
              (m) => m.active && Date.parse(m.expiresAt) > Date.now(),
            ).length || 0}
          </strong>{" "}
          С доступом
        </span>
      </div>
      <nav className="workspace-tabs" aria-label="Разделы админки">
        <button
          aria-current={tab === "schedule" ? "page" : undefined}
          onClick={() => setTab("schedule")}
        >
          <CalendarDays size={18} />
          Расписание
        </button>
        <button
          aria-current={tab === "members" ? "page" : undefined}
          onClick={() => setTab("members")}
        >
          <Users size={18} />
          Участники и коды
        </button>
        <Link
          href="/mentorship/cabinet/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Вид участника <ExternalLink size={15} />
        </Link>
      </nav>
      {notice && (
        <p className="workspace-notice" role="status">
          <Check size={18} />
          {notice}
        </p>
      )}
      <WorkspaceErrorNotice>{!modal ? error : ""}</WorkspaceErrorNotice>
      {!data ? (
        <p className="workspace-loading" role="status">
          Загружаем расписание и участников…
        </p>
      ) : tab === "schedule" ? (
        <>
          <div className="workspace-section-title">
            <div>
              <h2>Предстоящие интервалы</h2>
              <p>
                Все даты и время — по Минску (UTC+3). Бронирование обновляется
                автоматически.
              </p>
            </div>
          </div>
          {!upcomingSlots.length ? (
            <div className="workspace-empty">
              <CalendarDays size={32} />
              <h3>Открой время для первого разбора</h3>
              <p>
                Например, выбери день и окно с 10:00 до 13:00. Система разделит
                его на отдельные созвоны.
              </p>
              <WorkspaceButton onClick={() => open({ type: "slots" })}>
                Добавить интервалы
              </WorkspaceButton>
            </div>
          ) : (
            <>
              <div
                className="workspace-days"
                role="group"
                aria-label="Даты расписания"
              >
                {dates.map((day) => {
                  const first = upcomingSlots.find(
                    (s) => dayKey(s.start) === day,
                  )!;
                  return (
                    <button
                      key={day}
                      aria-pressed={currentDate === day}
                      className={currentDate === day ? "is-selected" : ""}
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
                        Свободно ·{" "}
                        {
                          freeSlots.filter((s) => dayKey(s.start) === day)
                            .length
                        }
                      </small>
                    </button>
                  );
                })}
              </div>
              <div className="workspace-admin-slots">
                {shown.map((slot) => {
                  const booking = activeBookings.find(
                    (b) => b.slotId === slot.id,
                  );
                  return (
                    <article
                      key={slot.id}
                      className={
                        booking ? "is-booked" : !slot.open ? "is-closed" : ""
                      }
                    >
                      <div className="workspace-slot-time">
                        <strong>
                          {timeLabel(slot.start)}–{timeLabel(slot.end)}
                        </strong>
                        <span>
                          <Clock3 size={14} />
                          {durationLabel(slot)}
                        </span>
                      </div>
                      <div className="workspace-slot-person">
                        {booking ? (
                          <>
                            <strong>{booking.memberName || "Участник"}</strong>
                            {booking.telegram && (
                              <a
                                href={`https://t.me/${booking.telegram.slice(1)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {booking.telegram}
                              </a>
                            )}
                            {booking.topic && <p>{booking.topic}</p>}
                            <span className="workspace-status">
                              Записан на разбор
                            </span>
                          </>
                        ) : (
                          <>
                            <strong>
                              {slot.open ? "Свободно для записи" : "Закрыто"}
                            </strong>
                            <p>
                              {slot.meetingUrl
                                ? "Ссылка на встречу добавлена"
                                : "Ссылку на встречу можно добавить позже"}
                            </p>
                          </>
                        )}
                      </div>
                      <div className="workspace-slot-actions">
                        <button
                          className="workspace-secondary"
                          onClick={() => open({ type: "slot", slot })}
                        >
                          <Video size={16} />
                          Ссылка и настройки
                        </button>
                        {booking ? (
                          <>
                            <button
                              className="workspace-text-button"
                              onClick={() => open({ type: "move", booking })}
                            >
                              Перенести
                            </button>
                            <button
                              className="workspace-text-button workspace-danger"
                              onClick={() => open({ type: "cancel", booking })}
                            >
                              Отменить запись
                            </button>
                          </>
                        ) : (
                          <button
                            className="workspace-text-button"
                            disabled={busy}
                            onClick={() => {
                              requestId.current = crypto.randomUUID();
                              void mutate(
                                "booking_admin_update_slot",
                                { slotId: slot.id, open: !slot.open },
                                slot.open
                                  ? "Интервал закрыт."
                                  : "Интервал открыт.",
                              );
                            }}
                          >
                            {slot.open ? "Закрыть время" : "Открыть снова"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
          {data.bookings.filter((b) => b.status === "cancelled").length > 0 && (
            <details className="workspace-history">
              <summary>Отменённые записи</summary>
              {data.bookings
                .filter((b) => b.status === "cancelled")
                .slice()
                .reverse()
                .slice(0, 30)
                .map((b) => (
                  <p key={b.id}>
                    <strong>{b.memberName}</strong> · {dayLabel(b.start)},{" "}
                    {timeLabel(b.start)} · {b.cancelReason}
                  </p>
                ))}
            </details>
          )}
        </>
      ) : (
        <>
          <div className="workspace-section-title">
            <div>
              <h2>Участники и личные коды</h2>
              <p>
                Выдавай доступ после подтверждения участия. Новый код отключает
                старый.
              </p>
            </div>
            <WorkspaceButton onClick={() => open({ type: "member" })}>
              <Plus size={18} />
              Добавить участника
            </WorkspaceButton>
          </div>
          <label className="workspace-search">
            Найти участника
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Имя или Telegram"
            />
          </label>
          {!filteredMembers.length ? (
            <div className="workspace-empty">
              <Users size={30} />
              <h3>{search ? "Участник не найден" : "Пока нет участников"}</h3>
              <p>
                {search
                  ? "Попробуй другое имя или Telegram."
                  : "Добавь человека, скопируй личный код и отправь ему ссылку на кабинет."}
              </p>
            </div>
          ) : (
            <div className="workspace-members">
              {filteredMembers.map((member) => {
                const booking = activeBookings.find(
                    (b) => b.memberId === member.id,
                  ),
                  active =
                    member.active && Date.parse(member.expiresAt) > Date.now();
                return (
                  <article key={member.id}>
                    <div>
                      <h3>{member.name}</h3>
                      {member.telegram && (
                        <a
                          href={`https://t.me/${member.telegram.slice(1)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {member.telegram}
                        </a>
                      )}
                      <p className="workspace-muted">
                        {active ? "Доступ до" : "Доступ отключён / до"}{" "}
                        {new Date(member.expiresAt).toLocaleDateString("ru", {
                          timeZone: MENTORSHIP_TIMEZONE,
                        })}
                      </p>
                      <p>
                        {booking
                          ? `Созвон: ${dayLabel(booking.start)}, ${timeLabel(booking.start)}`
                          : "Пока не записался на созвон"}
                      </p>
                    </div>
                    <div className="workspace-member-actions">
                      <button
                        className="workspace-secondary"
                        onClick={() => open({ type: "member", member })}
                      >
                        Изменить доступ
                      </button>
                      <button
                        className="workspace-text-button"
                        onClick={() => open({ type: "rotate", member })}
                      >
                        Новый код
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
      {modal?.type === "slots" && (
        <WorkspaceDialog
          title="Открыть время для созвонов"
          onClose={() => !busy && setModal(null)}
        >
          <form
            className="workspace-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void mutate(
                "booking_admin_create_slots",
                {
                  date: slotDate,
                  toDate: slotEndDate,
                  from,
                  to,
                  duration: Number(duration),
                  gap: Number(gap),
                  meetingUrl: f.get("meetingUrl"),
                },
                "Интервалы открыты.",
              );
            }}
          >
            <p className="workspace-muted">
              Выбери одну дату или период. Это время откроется каждый день,
              включая последнюю дату. Время по Минску.
            </p>
            <div className="workspace-two-fields">
              <label>
                С даты
                <input
                  type="date"
                  required
                  min={today}
                  value={slotDate}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSlotDate(value);
                    if (!slotEndDate || value > slotEndDate)
                      setSlotEndDate(value);
                  }}
                />
              </label>
              <label>
                По дату включительно
                <input
                  type="date"
                  required
                  min={slotDate || today}
                  value={slotEndDate}
                  onChange={(e) => setSlotEndDate(e.target.value)}
                />
              </label>
            </div>
            <div className="workspace-two-fields">
              <label>
                С какого времени
                <input
                  type="time"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  required
                />
              </label>
              <label>
                До какого времени
                <input
                  type="time"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  required
                />
              </label>
              <label>
                Длительность созвона
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                >
                  {[15, 30, 45, 60, 90, 120].map((n) => (
                    <option value={n} key={n}>
                      {n} минут
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Перерыв между ними
                <select value={gap} onChange={(e) => setGap(e.target.value)}>
                  {[0, 5, 10, 15, 30, 60].map((n) => (
                    <option value={n} key={n}>
                      {n ? `${n} минут` : "Без перерыва"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="workspace-muted">
              {overnight
                ? `Окно ${from}–${to} заканчивается на следующий день.`
                : "Например, 21:00–00:00 — с девяти вечера до полуночи."}
            </p>
            <label>
              Ссылка на встречу{" "}
              <span className="workspace-muted">Можно добавить позже</span>
              <input
                type="url"
                name="meetingUrl"
                placeholder="https://meet.google.com/…"
                maxLength={500}
              />
            </label>
            <div className="workspace-preview">
              <strong>
                {preview.error || `Получится созвонов: ${previewCount}`}
              </strong>
              <span>
                {from}–{to}
                {overnight ? " следующего дня" : ""}, по {duration} мин
                {gap !== "0" ? `, перерыв ${gap} мин` : ""}
              </span>
              {!preview.error && (
                <span>
                  {preview.days} дн. × {preview.perDay} интервалов в день
                </span>
              )}
            </div>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton
              type="submit"
              busy={busy}
              disabled={previewCount < 1}
            >
              Открыть {previewCount}{" "}
              {previewCount === 1 ? "интервал" : "интервалов"}
            </WorkspaceButton>
          </form>
        </WorkspaceDialog>
      )}
      {modal?.type === "member" && (
        <WorkspaceDialog
          title={modal.member ? "Доступ участника" : "Новый участник"}
          onClose={() => !busy && setModal(null)}
        >
          <form className="workspace-form" onSubmit={memberForm}>
            <label>
              Имя
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                defaultValue={modal.member?.name || ""}
                autoComplete="off"
                placeholder="Как зовут участника"
              />
            </label>
            <label>
              Telegram <span className="workspace-muted">Необязательно</span>
              <input
                name="telegram"
                defaultValue={modal.member?.telegram || ""}
                maxLength={33}
                pattern="@[a-zA-Z0-9_]{5,32}"
                placeholder="@username"
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
            <label>
              Доступ до
              <input
                name="until"
                type="date"
                required
                min={today}
                defaultValue={
                  modal.member &&
                  Date.parse(modal.member.expiresAt) > Date.now()
                    ? dayKey(modal.member.expiresAt)
                    : defaultUntil
                }
              />
            </label>
            {modal.member && (
              <>
                <label className="workspace-checkbox">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={modal.member.active}
                  />
                  Доступ в кабинет включён
                </label>
                <p className="workspace-muted">
                  Отключение доступа не отменяет уже созданные записи. При
                  необходимости отмени их в расписании.
                </p>
              </>
            )}
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton busy={busy} type="submit">
              {modal.member ? "Сохранить доступ" : "Создать личный код"}
            </WorkspaceButton>
          </form>
        </WorkspaceDialog>
      )}
      {modal?.type === "slot" && (
        <WorkspaceDialog
          title="Настройки созвона"
          onClose={() => !busy && setModal(null)}
        >
          <form
            className="workspace-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void mutate(
                "booking_admin_update_slot",
                { slotId: modal.slot.id, meetingUrl: f.get("meetingUrl") },
                "Ссылка сохранена. Записанный участник увидит её в кабинете.",
              );
            }}
          >
            <p>
              {dayLabel(modal.slot.start)}, {timeLabel(modal.slot.start)}–
              {timeLabel(modal.slot.end)} по Минску.
            </p>
            <label>
              Ссылка на созвон
              <input
                name="meetingUrl"
                type="url"
                maxLength={500}
                defaultValue={modal.slot.meetingUrl || ""}
                placeholder="https://meet.google.com/…"
              />
            </label>
            <p className="workspace-muted">
              Ссылку увидит только записанный на этот интервал участник.
            </p>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton type="submit" busy={busy}>
              Сохранить ссылку
            </WorkspaceButton>
          </form>
        </WorkspaceDialog>
      )}
      {modal?.type === "cancel" && (
        <WorkspaceDialog
          title="Отменить запись участника?"
          onClose={() => !busy && setModal(null)}
        >
          <form
            className="workspace-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void mutate(
                "booking_admin_cancel",
                {
                  bookingId: modal.booking.id,
                  version: modal.booking.version,
                  reason: f.get("reason"),
                },
                "Запись отменена, время снова свободно. Сообщи участнику об изменении.",
              );
            }}
          >
            <p>
              <strong>{modal.booking.memberName}</strong>
              <br />
              {dayLabel(modal.booking.start)}, {timeLabel(modal.booking.start)}{" "}
              по Минску.
            </p>
            <label>
              Причина
              <textarea
                name="reason"
                maxLength={300}
                rows={2}
                defaultValue="Отменено Ярославом"
              />
            </label>
            <p className="workspace-muted">
              Время снова станет свободным. Участник увидит изменение в
              кабинете; сообщи ему об отмене в Telegram.
            </p>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton type="submit" busy={busy}>
              Отменить запись
            </WorkspaceButton>
          </form>
        </WorkspaceDialog>
      )}
      {modal?.type === "move" && (
        <WorkspaceDialog
          title="Перенести запись"
          onClose={() => !busy && setModal(null)}
        >
          <form
            className="workspace-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void mutate(
                "booking_admin_reserve",
                {
                  memberId: modal.booking.memberId,
                  replaceId: modal.booking.id,
                  version: modal.booking.version,
                  slotId: f.get("slotId"),
                  topic: modal.booking.topic,
                },
                "Запись перенесена. Сообщи участнику о новом времени.",
              );
            }}
          >
            <p>
              {modal.booking.memberName}: сейчас {dayLabel(modal.booking.start)}
              , {timeLabel(modal.booking.start)}.
            </p>
            {freeSlots.length ? (
              <label>
                Новое время
                <select name="slotId" required>
                  <option value="">Выбери свободный интервал</option>
                  {freeSlots.map((s) => (
                    <option value={s.id} key={s.id}>
                      {dayLabel(s.start)}, {timeLabel(s.start)} ·{" "}
                      {durationLabel(s)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="workspace-muted">
                Нет Свободно. Сначала открой новое время в расписании.
              </p>
            )}
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton
              busy={busy}
              type="submit"
              disabled={!freeSlots.length}
            >
              Подтвердить перенос
            </WorkspaceButton>
          </form>
        </WorkspaceDialog>
      )}
      {modal?.type === "rotate" && (
        <WorkspaceDialog
          title="Выдать новый код?"
          onClose={() => !busy && setModal(null)}
        >
          <div className="workspace-form">
            <p>
              Участник: <strong>{modal.member.name}</strong>. Старый код и
              открытые сессии перестанут действовать. Запись на созвон
              сохранится.
            </p>
            <WorkspaceErrorNotice>{error}</WorkspaceErrorNotice>
            <WorkspaceButton
              busy={busy}
              onClick={() =>
                void mutate(
                  "booking_admin_rotate",
                  { memberId: modal.member.id },
                  "Новый код создан. Передай его участнику.",
                )
              }
            >
              Создать новый код
            </WorkspaceButton>
          </div>
        </WorkspaceDialog>
      )}
      {issued && (
        <WorkspaceDialog
          title={`Личный код: ${issued.member.name}`}
          onClose={() => {
            setIssued(null);
            setCopied("");
          }}
        >
          <div className="workspace-form">
            <p>
              Скопируй код сейчас. После закрытия он не будет показан снова —
              при необходимости можно выдать новый.
            </p>
            <div className="workspace-issued-code">
              <code>{issued.code}</code>
              <button
                className="workspace-icon"
                onClick={() => void copy(issued.code)}
                aria-label="Скопировать личный код"
              >
                <Copy size={20} />
              </button>
            </div>
            <label>
              Сообщение участнику
              <textarea
                readOnly
                rows={5}
                value={`Привет, ${issued.member.name}! Твой кабинет менторства:\nhttps://newwayout.online/mentorship/cabinet/\n\nЛичный код: ${issued.code}\nВойди и выбери удобное время для первого разбора.`}
              />
            </label>
            <WorkspaceButton
              onClick={() =>
                void copy(
                  `Привет, ${issued.member.name}! Твой кабинет менторства:\nhttps://newwayout.online/mentorship/cabinet/\n\nЛичный код: ${issued.code}\nВойди и выбери удобное время для первого разбора.`,
                )
              }
            >
              <Copy size={18} />
              Скопировать сообщение
            </WorkspaceButton>
            <p role="status" className="workspace-muted">
              {copied}
            </p>
          </div>
        </WorkspaceDialog>
      )}
    </WorkspaceShell>
  );
}
