const vm = require("node:vm");
const fs = require("node:fs");
const crypto = require("node:crypto");

function environment() {
  const props = new Map(
    Object.entries({
      MENTORSHIP_SECRET: "a".repeat(64),
      MENTORSHIP_ENABLED: "true",
      MENTORSHIP_CRYPTO_ENABLED: "true",
      MENTORSHIP_SPREADSHEET_ID: "test-private-sheet",
      MENTORSHIP_NOTIFY_EMAIL: "owner@example.com",
      MENTORSHIP_PROVIDER_NAME: "Test provider",
      MENTORSHIP_PROVIDER_UNP: "EE0000000",
      MENTORSHIP_ERIP_ACCOUNT: "123",
      MENTORSHIP_CARD: "test-receiver",
      MENTORSHIP_CARD_HOLDER: "TEST",
      MENTORSHIP_USDT_TON: "test-wallet",
    }),
  );
  const cache = new Map();
  const sent = [];
  let failSend = false;
  let quota = 100;
  class Sheet {
    constructor() {
      this.rows = [["id", "request", "json"]];
    }
    getLastRow() {
      return this.rows.length;
    }
    appendRow(row) {
      this.rows.push(row);
    }
    deleteRow(row) {
      this.rows.splice(row - 1, 1);
    }
    getRange(row, col, count = 1, width = 1) {
      const sheet = this;
      return {
        getValues: () =>
          Array.from({ length: count }, (_, i) =>
            Array.from(
              { length: width },
              (_, j) => sheet.rows[row - 1 + i]?.[col - 1 + j] || "",
            ),
          ),
        getValue: () => sheet.rows[row - 1]?.[col - 1],
        setValue: (v) => {
          sheet.rows[row - 1][col - 1] = v;
        },
        setValues: (values) =>
          values.forEach((v, i) => {
            sheet.rows[row - 1 + i] ||= [];
            v.forEach((cell, j) => {
              sheet.rows[row - 1 + i][col - 1 + j] = cell;
            });
          }),
        createTextFinder: (text) => ({
          matchEntireCell: () => ({
            findNext: () => {
              const index = sheet.rows.findIndex(
                (r, i) =>
                  i >= row - 1 && i < row - 1 + count && r[col - 1] === text,
              );
              return index < 0 ? null : { getRow: () => index + 1 };
            },
          }),
        }),
      };
    }
  }
  const sheets = { Orders: new Sheet(), ReceiptFiles: new Sheet() };
  const context = vm.createContext({
    console,
    Date,
    JSON,
    Object,
    String,
    Number,
    Math,
    Error,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props.get(k),
        setProperty: (k, v) => props.set(k, v),
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: (n) => sheets[n] }),
      flush() {},
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => cache.get(k),
        put: (k, v) => cache.set(k, v),
      }),
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      Charset: { UTF_8: "utf8" },
      DigestAlgorithm: { SHA_256: "sha256" },
      formatDate: () =>
        new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Minsk" }).format(
          new Date(),
        ),
      computeDigest: (_, s) => [
        ...crypto.createHash("sha256").update(s).digest(),
      ],
      computeHmacSha256Signature: (s, k) => [
        ...crypto.createHmac("sha256", k).update(s).digest(),
      ],
      base64EncodeWebSafe: (s) =>
        Buffer.from(typeof s === "string" ? s : s).toString("base64url"),
      base64DecodeWebSafe: (s) => [...Buffer.from(s, "base64url")],
      base64Decode: (s) => [...Buffer.from(s, "base64")],
      newBlob: (b, mime, name) => ({
        getDataAsString: () => Buffer.from(b).toString(),
        bytes: b,
        mime,
        name,
      }),
    },
    MailApp: {
      getRemainingDailyQuota: () => quota,
      sendEmail: (mail) => {
        if (failSend) throw Error("Service down");
        sent.push(mail);
      },
    },
    UrlFetchApp: {
      fetch: () => ({
        getResponseCode: () => 200,
        getContentText: () =>
          JSON.stringify({
            Cur_Abbreviation: "USD",
            Cur_Scale: 1,
            Cur_OfficialRate: 3.1234,
            Date:
              new Intl.DateTimeFormat("en-CA", {
                timeZone: "Europe/Minsk",
              }).format(new Date()) + "T00:00:00",
          }),
      }),
    },
    ContentService: {
      createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }),
      MimeType: { JSON: "json" },
    },
  });
  vm.runInContext(
    fs.readFileSync("mentorship-apps-script.js", "utf8"),
    context,
  );
  const config = context.mcConfig();
  const application = {
    requestId: crypto.randomUUID(),
    quote: config.quote,
    name: '=HYPERLINK("bad")',
    email: "buyer@example.com",
    telegram: "@testbuyer",
    country: "BY",
    method: "erip",
    acceptOffer: true,
    acknowledgePrivacy: true,
    adult: true,
  };
  const receipt = Buffer.from(
    "%PDF-1.7\nsoftware test, not a payment",
  ).toString("base64");
  return {
    context,
    props,
    sheets,
    sent,
    config,
    application,
    receipt,
    setFail: (v) => {
      failSend = v;
    },
    setQuota: (v) => {
      quota = v;
    },
  };
}
module.exports = { environment };
