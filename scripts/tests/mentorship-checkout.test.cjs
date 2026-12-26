const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const crypto = require("node:crypto");

const { environment } = require("./helpers/apps-script-env.cjs");

test("banking details only after saved application; server price ignores submitted amount", () => {
  const e = environment();
  assert.equal(JSON.stringify(e.config).includes("test-receiver"), false);
  const result = e.context.mcCreate({
    ...e.application,
    price: { usd: 1, byn: 1 },
  });
  assert.equal(result.order.price.usd, 170);
  assert.equal(result.order.price.byn, 530.98);
  assert.equal(e.sheets.Orders.rows.length, 2);
  assert.equal(result.order.instructions.account, "123");
  assert.equal(result.order.status, "awaiting_payment");
  assert.equal(e.sheets.Orders.rows[1][2][0], "{"); // Applicant input is inside JSON, never a sheet formula.
});
test("all three acknowledgements are required server-side and forged quotes are rejected", () => {
  const e = environment();
  for (const key of ["acceptOffer", "acknowledgePrivacy", "adult"])
    assert.throws(() => e.context.mcCreate({ ...e.application, [key]: false }));
  assert.throws(() =>
    e.context.mcCreate({
      ...e.application,
      quote: e.config.quote + "tampered",
    }),
  );
  assert.equal(e.sheets.Orders.rows.length, 1);
});
test("request retries create one order; another email cannot reuse request id", () => {
  const e = environment();
  const first = e.context.mcCreate(e.application).order;
  const second = e.context.mcCreate(e.application).order;
  assert.equal(first.id, second.id);
  assert.equal(first.token, second.token);
  assert.equal(e.sheets.Orders.rows.length, 2);
  assert.throws(() =>
    e.context.mcCreate({ ...e.application, email: "different@example.com" }),
  );
});
test("another visitor cannot read or attach receipt; MIME mismatch and oversize are rejected", () => {
  const e = environment();
  const order = e.context.mcCreate(e.application).order;
  assert.throws(() => e.context.mcAuthorized({ id: order.id, token: "wrong" }));
  assert.throws(() =>
    e.context.mcReceipt({
      id: order.id,
      token: "wrong",
      base64: e.receipt,
      mime: "application/pdf",
    }),
  );
  assert.throws(() =>
    e.context.mcValidateFile({ base64: e.receipt, mime: "image/png" }),
  );
  assert.throws(() =>
    e.context.mcValidateFile({
      base64: "a".repeat(7_000_000),
      mime: "application/pdf",
    }),
  );
  assert.equal(e.sheets.ReceiptFiles.rows.length, 1);
});
test("a receipt is saved before email; retries send one attachment and never mark payment paid", () => {
  const e = environment();
  const o = e.context.mcCreate(e.application).order;
  const p = {
    id: o.id,
    token: o.token,
    base64: e.receipt,
    mime: "application/pdf",
  };
  const result = e.context.mcReceipt(p);
  const repeated = e.context.mcReceipt(p);
  assert.equal(result.order.status, "receipt_received");
  assert.equal(repeated.order.status, "receipt_received");
  assert.equal(e.sent.length, 1);
  assert.equal(e.sent[0].to, "owner@example.com");
  assert.equal(e.sent[0].attachments.length, 2);
  assert.equal(e.sheets.ReceiptFiles.rows.length, 2);
  assert.equal(JSON.stringify(result).includes(e.receipt), false);
  assert.equal(JSON.stringify(result).includes("paid"), false);
});
test("failed email retains receipt, reports pending and does not send duplicates on uncertain delivery", () => {
  const e = environment();
  const o = e.context.mcCreate(e.application).order;
  e.setFail(true);
  const p = {
    id: o.id,
    token: o.token,
    base64: e.receipt,
    mime: "application/pdf",
  };
  assert.equal(e.context.mcReceipt(p).order.status, "receipt_pending");
  assert.equal(e.sheets.ReceiptFiles.rows.length, 2);
  e.setFail(false);
  assert.equal(e.context.mcReceipt(p).order.status, "receipt_pending");
  assert.equal(e.sent.length, 0);
});
test("quota exhaustion keeps notification pending and retry trigger delivers saved attachment", () => {
  const e = environment();
  const o = e.context.mcCreate(e.application).order;
  e.setQuota(0);
  assert.equal(
    e.context.mcReceipt({
      id: o.id,
      token: o.token,
      base64: e.receipt,
      mime: "application/pdf",
    }).order.status,
    "receipt_pending",
  );
  e.setQuota(10);
  e.context.retryMentorshipNotifications();
  assert.equal(e.sent.length, 1);
  assert.equal(e.context.mcFind(o.id).order.status, "receipt_received");
});
test("consent snapshot is immutable; updated offer invalidates unused quote", () => {
  const e = environment();
  const o = e.context.mcCreate(e.application).order;
  e.props.set("MENTORSHIP_PROVIDER_NAME", "Changed");
  assert.equal(
    e.context
      .mcFind(o.id)
      .order.documents.offer.sections[0].paragraphs[0].includes(
        "Test provider",
      ),
    true,
  );
  assert.throws(() =>
    e.context.mcCreate({ ...e.application, requestId: crypto.randomUUID() }),
  );
});
test("crypto network and country restrictions cannot be bypassed from client", () => {
  const e = environment();
  assert.throws(() =>
    e.context.mcCreate({ ...e.application, method: "usdt", network: "ton" }),
  );
  assert.throws(() =>
    e.context.mcCreate({
      ...e.application,
      country: "OTHER",
      method: "usdt",
      network: "fake",
    }),
  );
  const o = e.context.mcCreate({
    ...e.application,
    country: "OTHER",
    method: "usdt",
    network: "ton",
  }).order;
  assert.equal(o.instructions.address, "test-wallet");
  assert.equal(o.network, "ton");
});

test("new quotes and terms use $170, saved orders keep their agreed price", () => {
  const e = environment();
  assert.equal(e.config.price.usd, 170);
  const terms = JSON.stringify(e.config.documents.offer);
  assert.match(terms, /170 долларов США/);
  assert.match(terms, /170 USDT/);
  e.context.MENTORSHIP_USD = 70;
  const previous = e.context.mcConfig();
  const oldOrder = e.context.mcCreate({
    ...e.application, quote: previous.quote, country: "OTHER",
    method: "usdt", network: "ton",
  }).order;
  e.context.MENTORSHIP_USD = 170;
  assert.throws(() => e.context.mcQuote(previous.quote));
  const saved = e.context.mcFind(oldOrder.id).order;
  assert.equal(saved.price.usd, 70);
  assert.match(e.context.mcMailBody(saved), /\$70, 30 дней/);
  assert.match(e.context.mcMailBody(saved), /Сумма: 70 USDT/);
  assert.match(JSON.stringify(saved.documents.offer), /эквивалент 70 долларов/);
});
