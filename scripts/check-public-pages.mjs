// Run after pnpm build. Verify the generated site, including its metadata.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file) => readFileSync(resolve("out", file), "utf8");
const home = read("index.html");
const formats = home.match(/<section id="formats".*?<\/section>/s)?.[0];
assert.ok(formats);
assert.equal(formats.match(/data-program-link=/g)?.length, 2);
assert.match(formats, /href="\/free\/"/);
assert.match(formats, /href="\/mentorship\/"/);
assert.doesNotMatch(formats, /black|premium/i);

const hero = home.match(/<section id="hero".*?<\/section>/s)?.[0];
assert.ok(hero);
assert.match(hero, /href="https:\/\/t\.me\/[^"]+"[^>]*data-placement="hero"/);
assert.match(hero, /Перейти в Telegram/);
assert.doesNotMatch(hero, /тренажёр|начать тренировку/i);

const routes = [
  "", "free/", "premium/", "blog/", "blog/how-i-made-11k/",
  "blog/why-managers-burn-out/", "mentorship/", "mentorship/admin/",
  "mentorship/cabinet/", "mentorship/buy/", "mentorship/terms/",
  "mentorship/privacy/", "loader-demo/", "404/",
];
for (const path of routes) {
  const html = read(path + "index.html");
  assert.ok(!/\$17(?!\d)|Получить доступ|Купить (?:NWO )?Black|Программа Black/i.test(html), path);
  if (!["premium/", "loader-demo/"].includes(path)) {
    assert.ok(html.includes('id="main-content"'), `Missing main landmark at /${path}`);
  }
}
for (const path of ["", "mentorship/", "mentorship/buy/"]) {
  const html = read(path + "index.html").replaceAll("<!-- -->", "");
  assert.ok(html.includes("$170"), path);
  assert.ok(!/\$70(?!\d)/.test(html), path);
  if (path) assert.ok(html.includes('"price":"170"'), path);
}
const login = read("premium/index.html");
assert.match(login, /noindex/);
assert.doesNotMatch(login, /"@type":"Offer"/);
assert.doesNotMatch(read("sitemap.xml"), /\/premium\//);
assert.match(home, /href="\/premium\/#login"/);
assert.match(read("404.html"), /href="\/"/);
assert.match(read("test-loader.html"), /prefers-reduced-motion/);
assert.match(read("mentorship/index.html"), /href="\/mentorship\/buy\/"/);
assert.match(read("mentorship/admin/index.html"), /workspace-site/);
assert.match(read("mentorship/cabinet/index.html"), /workspace-site/);
console.log(`Checked ${routes.length} routes and standalone loader`);
