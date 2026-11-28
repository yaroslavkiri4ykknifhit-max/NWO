const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const { environment } = require("./helpers/apps-script-env.cjs");
function env() {
  const e = environment(),
    c = e.context;
  e.props.set("MB_ENABLED", "true");
  e.props.set("MENTORSHIP_NOTIFY_EMAIL", "yaroslav.paraonov@gmail.com");
  for (const name of [
    "MentorshipMembers",
    "MentorshipSlots",
    "MentorshipBookings",
  ])
    e.sheets[name] = new e.sheets.Orders.constructor();
  c.Utilities.formatDate = (date, zone, pattern) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
    const day = `${p.year}-${p.month}-${p.day}`;
    return pattern === "yyyy-MM-dd HH:mm"
      ? `${day} ${p.hour}:${p.minute}`
      : day;
  };
  const cache = new Map();
  c.CacheService.getScriptCache = () => ({
    get: (k) => cache.get(k),
    put: (k, v) => cache.set(k, v),
    remove: (k) => cache.delete(k),
  });
  let locked = false,
    locks = 0;
  c.LockService.getScriptLock = () => ({
    waitLock() {
      assert.equal(locked, false);
      locked = true;
      locks++;
    },
    releaseLock() {
      locked = false;
    },
  });
  vm.runInContext(fs.readFileSync("mentorship-booking.gs", "utf8"), c);
  const save = c.mbSave;
  c.mbSave = (...args) => {
    assert.equal(locked, true, "database mutation must hold the script lock");
    return save(...args);
  };
  const admin = c.mbToken("admin", "yaroslav.paraonov@gmail.com", "1");
  const date = (delta) =>
    c.Utilities.formatDate(
      new Date(Date.now() + delta * 86400000),
      "Europe/Minsk",
      "yyyy-MM-dd",
    );
  const call = (action, p = {}, token = admin) =>
    c.mbDispatch({ action, token, ...p });
  const createMember = (name = "First") =>
    call("booking_admin_member", {
      requestId: crypto.randomUUID(),
      name,
      telegram: "@nwo_test",
      until: date(30),
    });
  const slots = () => {
    const r = call("booking_admin_create_slots", {
      requestId: crypto.randomUUID(),
      date: date(1),
      from: "10:00",
      to: "13:00",
      duration: 60,
      gap: 0,
      meetingUrl: "https://meet.google.com/test-only",
    });
    assert.equal(r.valid, true, r.message);
    return call("booking_admin_state").slots;
  };
  const member = (name = "First") => {
    const m = createMember(name);
    assert.equal(m.valid, true, m.message);
    const login = call("booking_login", { code: m.code }, "");
    assert.equal(login.valid, true);
    return { ...m, token: login.token };
  };
  return {
    ...e,
    c,
    call,
    admin,
    date,
    createMember,
    slots,
    member,
    getLocks: () => locks,
  };
}
test("server blocks anonymous and member access to admin; rejects forged sessions", () => {
  const e = env(),
    m = e.member();
  assert.equal(e.call("booking_admin_state", {}, "").valid, false);
  assert.equal(
    e.call("booking_admin_member", { name: "Intruder" }, m.token).code,
    "forbidden",
  );
  assert.equal(e.call("booking_state", {}, m.token + "tampered").code, "auth");
  assert.equal(e.call("booking_admin_state", {}, m.token).valid, false);
});
test("invites store no plaintext code; rotation revokes the old code AND active sessions", () => {
  const e = env(),
    m = e.member();
  const stored = e.c.mbFind("members", m.member.id).value;
  assert.equal(
    JSON.stringify(stored).includes(m.code.replace(/-/g, "")),
    false,
  );
  const next = e.call("booking_admin_rotate", { memberId: m.member.id });
  assert.equal(next.valid, true);
  assert.equal(e.call("booking_login", { code: m.code }, "").valid, false);
  assert.equal(e.call("booking_state", {}, m.token).code, "auth");
  assert.equal(e.call("booking_login", { code: next.code }, "").valid, true);
});
test("an occupied slot rejects the second participant; first booking remains the only booking", () => {
  const e = env(),
    a = e.member("A user"),
    b = e.member("B user"),
    slots = e.slots();
  const one = e.call(
    "booking_reserve",
    { slotId: slots[0].id, requestId: crypto.randomUUID() },
    a.token,
  );
  const two = e.call(
    "booking_reserve",
    { slotId: slots[0].id, requestId: crypto.randomUUID() },
    b.token,
  );
  assert.equal(one.valid, true);
  assert.equal(two.code, "slot");
  assert.equal(
    e
      .call("booking_admin_state")
      .bookings.filter((b) => b.status === "confirmed").length,
    1,
  );
  assert.ok(e.getLocks() >= 4);
});
test("a second participant sees busy times without another name, Telegram, topic or meeting URL", () => {
  const e = env(),
    a = e.member("Private user"),
    b = e.member("Other user"),
    slots = e.slots();
  e.call(
    "booking_reserve",
    {
      slotId: slots[0].id,
      topic: "PRIVATE TOPIC",
      requestId: crypto.randomUUID(),
    },
    a.token,
  );
  const state = e.call("booking_state", {}, b.token),
    text = JSON.stringify(state);
  assert.equal(state.slots[0].state, "busy");
  assert.equal(text.includes("Private user"), false);
  assert.equal(text.includes("PRIVATE TOPIC"), false);
  assert.equal(text.includes("meet.google.com"), false);
  assert.equal(state.booking, null);
});
test("retries do not duplicate booking; client cannot reserve on behalf of another member", () => {
  const e = env(),
    a = e.member("A user"),
    b = e.member("B user"),
    slots = e.slots(),
    requestId = crypto.randomUUID();
  const p = { slotId: slots[0].id, memberId: b.member.id, requestId };
  const first = e.call("booking_reserve", p, a.token),
    retry = e.call("booking_reserve", p, a.token);
  assert.equal(first.bookingId, retry.bookingId);
  assert.equal(
    e.call("booking_state", {}, a.token).booking.memberId,
    a.member.id,
  );
  assert.equal(e.call("booking_state", {}, b.token).booking, null);
});
test("one future booking per member; failed move leaves old booking intact", () => {
  const e = env(),
    a = e.member("A user"),
    b = e.member("B user"),
    slots = e.slots();
  e.call(
    "booking_reserve",
    { slotId: slots[0].id, requestId: crypto.randomUUID() },
    a.token,
  );
  e.call(
    "booking_reserve",
    { slotId: slots[1].id, requestId: crypto.randomUUID() },
    b.token,
  );
  const current = e.call("booking_state", {}, a.token).booking;
  assert.equal(
    e.call(
      "booking_reserve",
      { slotId: slots[2].id, requestId: crypto.randomUUID() },
      a.token,
    ).code,
    "conflict",
  );
  assert.equal(
    e.call(
      "booking_reserve",
      {
        slotId: slots[1].id,
        replaceId: current.id,
        version: current.version,
        requestId: crypto.randomUUID(),
      },
      a.token,
    ).code,
    "slot",
  );
  assert.equal(
    e.call("booking_state", {}, a.token).booking.slotId,
    slots[0].id,
  );
});
test("rescheduling updates one booking record atomically, releases old slot and rejects a stale version", () => {
  const e = env(),
    a = e.member(),
    slots = e.slots();
  e.call(
    "booking_reserve",
    { slotId: slots[0].id, requestId: crypto.randomUUID() },
    a.token,
  );
  const current = e.call("booking_state", {}, a.token).booking;
  assert.equal(
    e.call(
      "booking_reserve",
      {
        slotId: slots[1].id,
        replaceId: current.id,
        version: current.version,
        requestId: crypto.randomUUID(),
      },
      a.token,
    ).valid,
    true,
  );
  assert.equal(e.c.mbRead("bookings").length, 1);
  const next = e.call("booking_state", {}, a.token);
  assert.equal(next.slots[0].state, "free");
  assert.equal(next.booking.slotId, slots[1].id);
  assert.equal(
    e.call(
      "booking_cancel",
      {
        bookingId: current.id,
        version: current.version,
        requestId: crypto.randomUUID(),
      },
      a.token,
    ).code,
    "conflict",
  );
});
test("members cannot cancel other bookings; own cancellation frees time without retry resurrection", () => {
  const e = env(),
    a = e.member("A user"),
    b = e.member("B user"),
    slots = e.slots(),
    requestId = crypto.randomUUID();
  const r = e.call(
      "booking_reserve",
      { slotId: slots[0].id, requestId },
      a.token,
    ),
    booking = e.call("booking_state", {}, a.token).booking;
  assert.equal(
    e.call(
      "booking_cancel",
      {
        bookingId: r.bookingId,
        version: booking.version,
        requestId: crypto.randomUUID(),
      },
      b.token,
    ).code,
    "forbidden",
  );
  assert.equal(
    e.call(
      "booking_cancel",
      {
        bookingId: r.bookingId,
        version: booking.version,
        requestId: crypto.randomUUID(),
      },
      a.token,
    ).valid,
    true,
  );
  e.call("booking_reserve", { slotId: slots[0].id, requestId }, a.token);
  assert.equal(e.call("booking_state", {}, a.token).booking, null);
  assert.equal(e.call("booking_state", {}, b.token).slots[0].state, "free");
});
test("bulk intervals reject overlap, remain idempotent, and occupied slots cannot be closed", () => {
  const e = env(),
    a = e.member(),
    requestId = crypto.randomUUID();
  const p = {
    requestId,
    date: e.date(1),
    from: "10:00",
    to: "13:00",
    duration: 60,
    gap: 0,
  };
  assert.equal(e.call("booking_admin_create_slots", p).created, 3);
  assert.equal(e.call("booking_admin_create_slots", p).created, 0);
  assert.equal(
    e.call("booking_admin_create_slots", {
      ...p,
      requestId: crypto.randomUUID(),
    }).code,
    "conflict",
  );
  const slot = e.call("booking_admin_state").slots[0];
  e.call(
    "booking_reserve",
    { slotId: slot.id, requestId: crypto.randomUUID() },
    a.token,
  );
  assert.equal(
    e.call("booking_admin_update_slot", { slotId: slot.id, open: false }).valid,
    false,
  );
  assert.equal(
    e.call("booking_admin_update_slot", {
      slotId: slot.id,
      meetingUrl: "javascript:alert(1)",
    }).valid,
    false,
  );
});
test("evening windows include midnight and later calls on the next Minsk date", () => {
  const e = env();
  const p = {requestId: crypto.randomUUID(), date: e.date(2), from: "21:00", to: "00:00", duration: 60, gap: 0};
  assert.equal(e.call("booking_admin_create_slots", p).created, 3);
  const slots = e.call("booking_admin_state").slots;
  assert.equal(slots[0].start, `${e.date(2)}T18:00:00.000Z`);
  assert.equal(slots[2].end, `${e.date(2)}T21:00:00.000Z`);
  const late = {...p, requestId: crypto.randomUUID(), date: e.date(3), from: "23:30", to: "01:30", duration: 45, gap: 15};
  assert.equal(e.call("booking_admin_create_slots", late).created, 2);
  const result = e.call("booking_admin_state").slots;
  assert.equal(e.c.Utilities.formatDate(new Date(result[4].start), "Europe/Minsk", "yyyy-MM-dd HH:mm"), `${e.date(4)} 00:30`);
});
test("inclusive date ranges repeat the window, deduplicate retries and write nothing on a later-day conflict", () => {
  const e = env();
  const p = {requestId: crypto.randomUUID(), date: e.date(2), toDate: e.date(4), from: "21:00", to: "00:00", duration: 60, gap: 0};
  assert.equal(e.call("booking_admin_create_slots", p).created, 9);
  assert.equal(e.call("booking_admin_create_slots", p).created, 0);
  const slots = e.call("booking_admin_state").slots;
  assert.equal(slots.length, 9);
  assert.equal(slots[8].end, `${e.date(4)}T21:00:00.000Z`);
  const conflict = {...p, requestId: crypto.randomUUID(), date: e.date(1), toDate: e.date(2)};
  assert.equal(e.call("booking_admin_create_slots", conflict).code, "conflict");
  assert.equal(e.call("booking_admin_state").slots.length, 9);
});
test("range and window limits reject bad dates, reverse periods and excessive batches before writing", () => {
  const e = env();
  const p = {requestId: crypto.randomUUID(), date: e.date(2), toDate: e.date(3), from: "21:00", to: "00:00", duration: 60, gap: 0};
  for (const changes of [
    {toDate: e.date(1)}, {toDate: e.date(33)}, {toDate: "2027-02-30"},
    {to: "21:00"}, {from: "01:00", to: "00:00"}, {from: "25:00"},
    {toDate: e.date(32), from: "09:00", to: "21:00", duration: 15},
  ]) {
    const r = e.call("booking_admin_create_slots", {...p, ...changes, requestId: crypto.randomUUID()});
    assert.equal(r.valid, false, JSON.stringify(changes));
    assert.equal(e.call("booking_admin_state").slots.length, 0);
  }
});
test("expired/revoked members lose sessions; invalid calendar dates are rejected", () => {
  const e = env(),
    a = e.member();
  const row = e.c.mbFind("members", a.member.id);
  row.value.active = false;
  e.sheets.MentorshipMembers.rows[row.row - 1][1] = JSON.stringify(row.value);
  assert.equal(e.call("booking_state", {}, a.token).code, "auth");
  assert.equal(
    e.call("booking_admin_member", {
      requestId: crypto.randomUUID(),
      name: "Bad date",
      until: "2027-02-31",
    }).valid,
    false,
  );
});
test("admin OTP goes only to the owner, wrong codes fail and successful challenge cannot be replayed", () => {
  const e = env(),
    r = e.call("booking_admin_otp", { email: "attacker@example.com" }, "");
  assert.equal(r.valid, true);
  assert.equal(e.sent[0].to, "yaroslav.paraonov@gmail.com");
  const code = e.sent[0].body.match(/Код входа: (\d{6})/)[1];
  assert.equal(
    e.call(
      "booking_admin_verify",
      { challenge: r.challenge, code: code === "000000" ? "000001" : "000000" },
      "",
    ).valid,
    false,
  );
  const good = e.call(
    "booking_admin_verify",
    { challenge: r.challenge, code },
    "",
  );
  assert.equal(good.valid, true);
  assert.equal(e.call("booking_admin_state", {}, good.token).valid, true);
  assert.equal(
    e.call("booking_admin_verify", { challenge: r.challenge, code }, "").valid,
    false,
  );
});
