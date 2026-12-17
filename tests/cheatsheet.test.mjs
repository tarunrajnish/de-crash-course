import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "vite";
import { parseHTML } from "linkedom";

const server = await createServer({
  mode: "development",
  cacheDir: "node_modules/.vite-cheatsheet-tests",
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  logLevel: "error",
});
after(() => server.close());

const { cheatsheetGroups } = await server.ssrLoadModule("/src/content/cheatsheet.ts");
const { renderCheatsheet } = await server.ssrLoadModule("/src/pages/cheatsheet.ts");
const { renderPage } = await server.ssrLoadModule("/src/pages/index.ts");
const { pageMetadata } = await server.ssrLoadModule("/src/lib/seo.ts");
const { buildSearchIndex, matchesSearchQuery, initSearch } = await server.ssrLoadModule("/src/lib/search.ts");
const { navigate, onRouteChange, routeToPath } = await server.ssrLoadModule("/src/lib/router.ts");

function installDOM() {
  const { window, document } = parseHTML("<html><body></body></html>");
  const globals = { window, document };
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  return {
    window, document,
    restore() {
      for (const [key, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    },
  };
}

test("development links to both the website summary and the personal cheatsheet", async () => {
  const html = await server.transformIndexHtml("/de-crash-course/", await readFile("index.html", "utf8"));
  const footer = parseHTML(html).document.querySelector("footer");
  assert.ok(footer.querySelector('#local-cheatsheet[href$="/cheatsheet/"]'));
  assert.ok(footer.querySelector('a[href$="/summary/"]'));
  assert.equal(footer.querySelector("#venmo-support"), null);
  assert.equal(footer.querySelector("#donation-status"), null);
  assert.equal(pageMetadata({ name: "cheatsheet" }).found, true);
  const dom = installDOM();
  try {
    const document = dom.document;
    document.body.appendChild(renderPage({ name: "cheatsheet" }));
    const ids = [...document.querySelectorAll("[id]")].map(node => node.id);
    assert.equal(new Set(ids).size, ids.length, "IDs must be unique");
    assert.deepEqual([...document.querySelectorAll(".cheatsheet-group h2")].map(node => node.textContent),
      cheatsheetGroups.map(group => group.title));
    const plain = text => text.replace(/`([^`]+)`/g, "$1");
    for (const group of cheatsheetGroups) {
      for (const tip of group.tips) {
        const article = document.getElementById(tip.id);
        assert.ok(article && !article.hidden, tip.id);
        assert.equal(article.querySelector("h3 a").getAttribute("href"), `#${tip.id}`);
        assert.deepEqual([...article.querySelectorAll("p")].map(node => node.textContent), tip.paragraphs.map(plain));
        assert.equal(article.querySelector("pre code")?.textContent, tip.code);
        assert.equal(article.querySelector("button"), null, "No copy controls");
      }
    }
  } finally { dom.restore(); }
});

test("text and category filters combine, announce counts, hide empty groups, and reset", () => {
  const dom = installDOM();
  try {
    const page = renderCheatsheet();
    const input = page.querySelector('input[type="search"]');
    const select = page.querySelector("select");
    const visible = () => [...page.querySelectorAll(".cheatsheet-tip")].filter(tip => !tip.hidden);
    const search = text => {
      input.value = text;
      input.dispatchEvent(new dom.window.Event("input"));
    };
    const category = value => {
      for (const option of select.querySelectorAll("option")) option.selected = false;
      select.querySelector(`option[value="${value}"]`).selected = true;
      select.dispatchEvent(new dom.window.Event("change"));
    };
    search("  MySQL   median  ");
    assert.deepEqual(visible().map(tip => tip.id), ["sql-mysql-median"]);
    assert.equal(page.querySelectorAll(".cheatsheet-group:not([hidden])").length, 1);
    assert.match(page.querySelector('[role="status"]').textContent, /^1 of \d+ tips$/);
    category("python");
    assert.equal(visible().length, 0);
    assert.equal(page.querySelector(".cheatsheet-empty").hidden, false);
    search("ragged");
    assert.ok(visible().length > 0);
    assert.ok(visible().every(tip => tip.id.startsWith("python-")));
    category("");
    search("CTEs CROSS JOIN");
    assert.deepEqual(visible().map(tip => tip.id), ["sql-ctes"]);
    search("");
    assert.equal(visible().length, cheatsheetGroups.flatMap(group => group.tips).length);
    assert.equal(page.querySelector(".cheatsheet-empty").hidden, true);
  } finally { dom.restore(); }
});

test("an incoming tip anchor reveals a tip hidden by the current filters", () => {
  const dom = installDOM();
  const previousLocation = Object.getOwnPropertyDescriptor(dom.window, "location");
  try {
    Object.defineProperty(dom.window, "location", {
      configurable: true, value: { hash: "#python-list-instance" },
    });
    const page = renderCheatsheet();
    document.body.appendChild(page);
    const input = page.querySelector("input");
    input.value = "mysql median";
    input.dispatchEvent(new dom.window.Event("input"));
    const target = document.getElementById("python-list-instance");
    assert.equal(target.hidden, true);
    let scrolled = false;
    target.scrollIntoView = () => { scrolled = true; };
    dom.window.dispatchEvent(new dom.window.Event("hashchange"));
    assert.equal(input.value, "");
    assert.equal(target.hidden, false);
    assert.equal(target.parentElement.hidden, false);
    assert.equal(scrolled, true);
  } finally {
    if (previousLocation) Object.defineProperty(dom.window, "location", previousLocation);
    else delete dom.window.location;
    dom.restore();
  }
});

test("global search finds tip explanations and code and navigates to the matching anchor", () => {
  const index = buildSearchIndex();
  assert.ok(index.some(entry => entry.route.name === "topic-detail"), "Keep lesson results");
  assert.ok(index.find(entry => entry.route.name === "topic-detail").description);
  const destinations = index.map(entry => `${routeToPath(entry.route)}#${entry.fragment ?? ""}`);
  assert.equal(new Set(destinations).size, destinations.length, "Each destination appears once");
  for (const [query, id] of [
    ["mysql median row_number", "sql-mysql-median"],
    ["python descriptor", "python-list-instance"],
    ["debEzium kafka", "de-cdc-batch-streaming"],
    ["size economics", "de-pipeline-requirements"],
    ["vacuum dry run", "de-delta-retention"],
    ["version as of", "de-delta-retention"],
    ["liquid clustering keys", "de-delta-layout"],
    ["cdf downstream", "de-delta-change-data-feed"],
  ]) {
    const results = index.filter(entry => matchesSearchQuery(entry.haystack, query));
    assert.ok(results.some(entry => entry.route.name === "cheatsheet" && entry.fragment === id), query);
  }
  const dom = installDOM();
  const previousLocation = Object.getOwnPropertyDescriptor(dom.window, "location");
  try {
    let destination;
    Object.defineProperty(dom.window, "location", {
      configurable: true,
      value: { assign: href => { destination = href; } },
    });
    const controls = document.createElement("div");
    document.body.appendChild(controls);
    initSearch(controls);
    assert.ok(controls.querySelector(".search-trigger"), "Search belongs in the shared site controls");
    const input = document.querySelector(".search-input");
    input.value = "mysql median";
    input.dispatchEvent(new dom.window.Event("input"));
    const result = document.querySelector(".search-result");
    assert.match(result.textContent, /median/);
    assert.match(result.textContent, /Cheatsheet \/ MySQL/);
    assert.ok(result.querySelector(".search-result-description").textContent);
    assert.ok(!result.querySelector(".search-result-description").textContent.includes("`"));
    result.click();
    assert.equal(destination, `${routeToPath({ name: "cheatsheet" })}#sql-mysql-median`);
    navigate({ name: "home" });
    assert.equal(destination, routeToPath({ name: "home" }));
  } finally {
    if (previousLocation) Object.defineProperty(dom.window, "location", previousLocation);
    else delete dom.window.location;
    dom.restore();
  }
});

test("search descriptions appear and closing restores focus without a delayed refocus", () => {
  const dom = installDOM();
  const previousAnimationFrame = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
  const previousLocation = Object.getOwnPropertyDescriptor(dom.window, "location");
  const frames = [];
  let destination;
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true, value: callback => { frames.push(callback); },
  });
  Object.defineProperty(dom.window, "location", {
    configurable: true, value: { assign: href => { destination = href; } },
  });
  try {
    const controls = document.createElement("div");
    document.body.appendChild(controls);
    initSearch(controls);
    const trigger = controls.querySelector(".search-trigger");
    const input = document.querySelector(".search-input");
    const overlay = document.querySelector(".search-overlay");
    let focus = "";
    trigger.focus = () => { focus = "trigger"; };
    input.focus = () => { focus = "input"; };
    const key = (target, key, extra = {}) => {
      const event = new dom.window.Event("keydown", { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        key: { value: key },
        ctrlKey: { value: extra.ctrlKey ?? false },
        metaKey: { value: extra.metaKey ?? false },
      });
      target.dispatchEvent(event);
    };

    trigger.click();
    assert.equal(trigger.getAttribute("aria-expanded"), "true");
    frames.shift()();
    assert.equal(focus, "input");
    const lesson = buildSearchIndex().find(entry => entry.route.name === "topic-detail");
    assert.equal(overlay.querySelector(".search-result-description").textContent, lesson.description);
    key(overlay.querySelector(".search-result"), "Escape");
    assert.equal(focus, "trigger");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    assert.equal(overlay.classList.contains("search-overlay--open"), false);

    key(document, "k", { ctrlKey: true });
    key(document, "k", { ctrlKey: true });
    assert.equal(focus, "trigger");
    frames.shift()();
    assert.equal(focus, "trigger", "A pending open must not focus a closed panel");

    trigger.click();
    frames.shift()();
    overlay.click();
    assert.equal(focus, "trigger");
    trigger.click();
    frames.shift()();
    focus = "before navigation";
    overlay.querySelector(".search-result").click();
    assert.ok(destination);
    assert.equal(focus, "before navigation", "Navigating should not restore focus to the trigger");
  } finally {
    if (previousAnimationFrame) Object.defineProperty(globalThis, "requestAnimationFrame", previousAnimationFrame);
    else delete globalThis.requestAnimationFrame;
    if (previousLocation) Object.defineProperty(dom.window, "location", previousLocation);
    else delete dom.window.location;
    dom.restore();
  }
});

test("tip fragment changes preserve the rendered page while legacy hash routes still redirect", () => {
  const dom = installDOM();
  const previousLocation = Object.getOwnPropertyDescriptor(dom.window, "location");
  let dispose;
  try {
    let destination;
    const location = {
      hash: "",
      pathname: routeToPath({ name: "cheatsheet" }),
      replace: href => { destination = href; },
    };
    Object.defineProperty(dom.window, "location", { configurable: true, value: location });
    let renders = 0;
    dispose = onRouteChange(() => { renders++; });
    assert.equal(renders, 1);
    location.hash = "#sql-mysql-median";
    dom.window.dispatchEvent(new dom.window.Event("hashchange"));
    assert.equal(renders, 1, "Anchor navigation must preserve filters and scroll");
    location.hash = "#/course/spark-delta-basics/topic/what-is-spark";
    dom.window.dispatchEvent(new dom.window.Event("hashchange"));
    assert.equal(destination, routeToPath({
      name: "topic-detail", courseId: "spark-delta-basics", topicId: "what-is-spark",
    }));
  } finally {
    dispose?.();
    if (previousLocation) Object.defineProperty(dom.window, "location", previousLocation);
    else delete dom.window.location;
    dom.restore();
  }
});

test("the cheatsheet always renders as a single fit-to-screen sheet with a way home", () => {
  const dom = installDOM();
  try {
    const page = renderCheatsheet();
    assert.equal(page.classList.contains("cheatsheet-sheet"), true);
    assert.equal(page.querySelector(".cheatsheet-fit-toggle"), null);
    assert.ok(page.querySelector(".cheatsheet-home").getAttribute("href"));
    assert.equal([...page.querySelectorAll(".cheatsheet-tip")].filter(tip => tip.hidden).length, 0);
  } finally { dom.restore(); }
});
