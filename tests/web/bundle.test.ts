import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

import { PAYLOAD_SCHEMA_VERSION, type PersonaData, type RewindPayload } from "../../src/contracts/payload.js";
import { buildDemoPayload, escapeEmbeddedJson, renderHtmlBundle } from "../../src/web/index.js";

function extractPayloadJson(html: string): string {
  const match = html.match(/<script id="rewind-payload" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(match, "expected #rewind-payload script tag");
  return match[1];
}

function extractClientScript(html: string): string {
  const match = html.match(/<script>\n([\s\S]*?)\n<\/script>/);
  assert.ok(match, "expected inline client script tag");
  return match[1];
}

test("renderHtmlBundle emits clean HTML, valid JS, and round-trip demo payload", () => {
  const demo = buildDemoPayload();
  const html = renderHtmlBundle(demo);

  assert.equal(html.includes("<!--"), false, "HTML must not contain HTML comments");
  assert.equal(html.includes("/*"), false, "HTML/CSS/JS must not contain block comments");
  const standaloneSlashComment = html.split("\n").find(line => /^\s*\/\//.test(line));
  assert.equal(standaloneSlashComment, undefined, "HTML/CSS/JS must not contain standalone // comment lines");

  const clientScript = extractClientScript(html);
  assert.doesNotThrow(() => new vm.Script(clientScript), "inline client script must parse as valid JS");

  const embedded = extractPayloadJson(html);
  const parsed = JSON.parse(embedded) as RewindPayload;
  assert.equal(parsed.schema_version, PAYLOAD_SCHEMA_VERSION);
  assert.deepEqual(parsed, demo);

  assert.ok(html.includes('lang="zh-CN"'));
  assert.ok(html.includes('data-default-lang="zh"'));
  assert.ok(html.includes("npx @recall-org/recap"));
  assert.ok(html.includes('id="usage-file-input"'));
  assert.ok(html.includes('data-pick-usage="1"'));
});

test("renderHtmlBundle escapes script breakout and HTML comments in embedded payload", () => {
  const cloned: RewindPayload = structuredClone(buildDemoPayload());
  const xssSnippet = "</script><script>alert(1)</script>";
  const commentSnippet = "<!-- injected -->";
  cloned.personas.demo.first_prompt.text = `Before ${xssSnippet} after`;
  cloned.personas.demo.operator_corrections[0].text = `Guard ${commentSnippet} and ${xssSnippet}`;

  const rawEscaped = escapeEmbeddedJson(cloned);
  assert.equal(rawEscaped.includes("</script>"), false);
  assert.ok(rawEscaped.includes("<\\/script>"));
  assert.equal(rawEscaped.includes("<!--"), false);

  const html = renderHtmlBundle(cloned);
  assert.equal(html.includes("<!--"), false);

  const payloadBody = extractPayloadJson(html);
  assert.equal(payloadBody.includes("</script>"), false);
  assert.ok(payloadBody.includes("<\\/script>"));

  const roundTripped = JSON.parse(payloadBody) as RewindPayload;
  assert.equal(roundTripped.personas.demo.first_prompt.text, `Before ${xssSnippet} after`);
  assert.equal(
    roundTripped.personas.demo.operator_corrections[0].text,
    `Guard ${commentSnippet} and ${xssSnippet}`
  );
});

test("renderHtmlBundle honors defaultLang en and local mode chrome", () => {
  const demo = buildDemoPayload();
  const enHtml = renderHtmlBundle(demo, { defaultLang: "en" });
  assert.ok(enHtml.includes('<html lang="en" data-default-lang="en" data-mode="demo">'));

  const localPayload: RewindPayload = {
    schema_version: PAYLOAD_SCHEMA_VERSION,
    mode: "local",
    default_persona: "local",
    extracted_seconds: 0.14,
    personas: {
      local: structuredClone(demo.personas.single)
    }
  };
  const localHtml = renderHtmlBundle(localPayload, { defaultLang: "en" });
  assert.ok(localHtml.includes('data-mode="local"'));
  assert.ok(localHtml.includes('<div id="recap-demo-slot" class="is-hidden"></div>'));
  assert.equal(localHtml.includes('id="usage-file-input"'), false);
});

test("bundled client usageJsonToPersona converts recall usage JSON accurately", () => {
  const html = renderHtmlBundle(buildDemoPayload());
  const clientScript = extractClientScript(html);

  const sandbox: Record<string, unknown> = {
    Math,
    Number,
    String,
    Array,
    Object,
    Date,
    Map,
    Set,
    Error,
    RegExp,
    JSON
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(clientScript, sandbox);

  const converter = sandbox.__RECALL_RECAP_USAGE_CONVERTER__ as (raw: unknown) => PersonaData;
  assert.equal(typeof converter, "function");

  const sampleUsage = {
    summary: {
      events: 210,
      sessions: 25,
      sources: 2,
      models: 4,
      tokens: {
        input_tokens: 1000000,
        output_tokens: 200000,
        cache_read_tokens: 8000000,
        cache_write_tokens: 500000,
        reasoning_tokens: 300000,
        total_tokens: 10000000
      }
    },
    by_source: [
      {
        source: "claude-code",
        sessions: 15,
        events: 130,
        tokens: {
          input_tokens: 600000,
          output_tokens: 120000,
          cache_read_tokens: 5200000,
          cache_write_tokens: 300000,
          reasoning_tokens: 180000,
          total_tokens: 6400000
        }
      },
      {
        source: "codex",
        sessions: 10,
        events: 80,
        tokens: {
          input_tokens: 400000,
          output_tokens: 80000,
          cache_read_tokens: 2800000,
          cache_write_tokens: 200000,
          reasoning_tokens: 120000,
          total_tokens: 3600000
        }
      }
    ],
    by_model: [
      {
        source: "claude-code",
        provider: "anthropic",
        model: "claude-opus-4-6",
        sessions: 8,
        events: 70,
        tokens: { input_tokens: 400000, output_tokens: 80000, cache_read_tokens: 4000000, cache_write_tokens: 200000, reasoning_tokens: 120000, total_tokens: 4800000 }
      },
      {
        source: "cursor",
        provider: "openrouter",
        model: "claude-opus-4-6",
        sessions: 4,
        events: 20,
        tokens: { input_tokens: 100000, output_tokens: 20000, cache_read_tokens: 400000, cache_write_tokens: 50000, reasoning_tokens: 30000, total_tokens: 600000 }
      },
      {
        source: "codex",
        provider: "openai",
        model: "gpt-5.3-codex",
        sessions: 10,
        events: 80,
        tokens: { input_tokens: 400000, output_tokens: 80000, cache_read_tokens: 2800000, cache_write_tokens: 200000, reasoning_tokens: 120000, total_tokens: 3600000 }
      },
      {
        source: "claude-code",
        provider: "internal",
        model: "<synthetic>",
        sessions: 99,
        events: 500,
        tokens: { input_tokens: 99999999, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 99999999 }
      },
      {
        source: "claude-code",
        provider: "anthropic",
        model: "   ",
        sessions: 3,
        events: 5,
        tokens: { input_tokens: 100, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 100 }
      }
    ],
    daily: [
      { period: "2026-11-10", sessions: 6, events: 40, tokens: { total_tokens: 2500000 } },
      { period: "2026-11-11", sessions: 8, events: 65, tokens: { total_tokens: 3500000 } },
      { period: "2026-11-12", sessions: 5, events: 50, tokens: { total_tokens: 2000000 } },
      { period: "2026-11-15", sessions: 6, events: 55, tokens: { total_tokens: 2000000 } }
    ],
    monthly: [
      { period: "2026-11", sessions: 25, events: 210, tokens: { total_tokens: 10000000 } }
    ]
  };

  const persona = JSON.parse(JSON.stringify(converter(sampleUsage))) as PersonaData;
  assert.equal(persona.year, 2026);
  assert.equal(persona.total_sessions, 25);
  assert.equal(persona.total_tokens, 10000000);
  assert.equal(persona.cache_reuse_pct, 80);
  assert.equal(persona.active_days, 4);
  assert.equal(persona.longest_streak, 3);
  assert.equal(persona.agents_count, 2);
  assert.equal(persona.token_breakdown.models_count, 2);
  assert.equal(persona.favorite_models.length, 2);
  assert.equal(persona.favorite_models[0].model, "claude-opus-4-6");
  assert.equal(persona.favorite_models[0].provider, "anthropic");
  assert.equal(persona.favorite_models[0].tokens, 5400000);
  assert.equal(persona.favorite_models[0].sessions, 12);
  assert.deepEqual(persona.favorite_models[0].sources, ["claude-code", "cursor"]);
  assert.equal(persona.monthly_sessions[10], 25);
  assert.equal(persona.monthly_tokens[10], 10000000);
  assert.deepEqual(persona.daily_heatmap["2026-11-11"], [8, 3500000]);
  assert.ok(persona.coverage_warning && persona.coverage_warning.includes("< 45 days"));

  const manyModels = Array.from({ length: 11 }, (_, i) => ({
    source: "codex",
    provider: "openai",
    model: `tok-heavy-${i + 1}`,
    sessions: 2,
    events: 10,
    tokens: { total_tokens: (20 - i) * 1000000 }
  })).concat([
    {
      source: "claude-code",
      provider: "anthropic",
      model: "session-heavy-low-tok",
      sessions: 99,
      events: 150,
      tokens: { total_tokens: 1000 }
    }
  ]);
  const unionPersona = JSON.parse(
    JSON.stringify(
      converter({
        summary: { sessions: 121, sources: 2, models: 12, tokens: { total_tokens: 165001000 } },
        by_model: manyModels,
        daily: [{ period: "2026-01-01", sessions: 50, tokens: { total_tokens: 50000000 } }, { period: "2026-06-01", sessions: 71, tokens: { total_tokens: 115001000 } }]
      })
    )
  ) as PersonaData;
  assert.equal(unionPersona.token_breakdown.models_count, 12);
  assert.equal(unionPersona.favorite_models.length, 11);
  assert.ok(unionPersona.favorite_models.some(m => m.model === "session-heavy-low-tok"));
  assert.equal(unionPersona.coverage_warning, null);

  assert.throws(() => converter({ unrelated: true }));
  assert.throws(() => converter(null));
});

test("empty-data placeholder slides render placeholders instead of falling through to share card", () => {
  const html = renderHtmlBundle(buildDemoPayload(), { defaultLang: "en" });
  const clientScript = extractClientScript(html);
  const embeddedPayload = extractPayloadJson(html);

  interface StubElement {
    id: string;
    innerHTML: string;
    textContent: string;
    value: string;
    disabled: boolean;
    hidden: boolean;
    dataset: Record<string, string>;
    attrs: Record<string, string>;
    listeners: Record<string, Array<(ev?: unknown) => void>>;
    classList: {
      set: Set<string>;
      add(...names: string[]): void;
      remove(...names: string[]): void;
      toggle(name: string, force?: boolean): boolean;
      contains(name: string): boolean;
    };
    addEventListener(type: string, fn: (ev?: unknown) => void): void;
    setAttribute(k: string, v: string): void;
    getAttribute(k: string): string | null;
    querySelectorAll(sel: string): StubElement[];
    querySelector(sel: string): StubElement | null;
    getContext(): unknown;
    toDataURL(): string;
    toBlob(cb: (b: unknown) => void): void;
    click(): void;
  }

  function makeEl(id = ""): StubElement {
    const classSet = new Set<string>();
    const el: StubElement = {
      id,
      innerHTML: "",
      textContent: "",
      value: "",
      disabled: false,
      hidden: false,
      dataset: {},
      attrs: {},
      listeners: {},
      classList: {
        set: classSet,
        add(...names: string[]) { for (const n of names) classSet.add(n); },
        remove(...names: string[]) { for (const n of names) classSet.delete(n); },
        toggle(name: string, force?: boolean) {
          if (force === true) { classSet.add(name); return true; }
          if (force === false) { classSet.delete(name); return false; }
          if (classSet.has(name)) { classSet.delete(name); return false; }
          classSet.add(name);
          return true;
        },
        contains(name: string) { return classSet.has(name); }
      },
      addEventListener(type: string, fn: (ev?: unknown) => void) {
        (this.listeners[type] ||= []).push(fn);
      },
      setAttribute(k: string, v: string) { this.attrs[k] = String(v); },
      getAttribute(k: string) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      querySelectorAll() { return []; },
      querySelector() { return null; },
      getContext() {
        return new Proxy({}, {
          get(_t, prop) {
            if (prop === "measureText") return () => ({ width: 40 });
            if (prop === "createLinearGradient" || prop === "createRadialGradient") {
              return () => ({ addColorStop() {} });
            }
            return () => {};
          }
        });
      },
      toDataURL() { return "data:image/png;base64,"; },
      toBlob(cb: (b: unknown) => void) { cb(null); },
      click() {
        for (const fn of this.listeners.click || []) fn({ preventDefault() {} });
      }
    };
    return el;
  }

  const elements = new Map<string, StubElement>();
  const getOrCreate = (id: string): StubElement => {
    let el = elements.get(id);
    if (!el) {
      el = makeEl(id);
      elements.set(id, el);
    }
    return el;
  };
  getOrCreate("rewind-payload").textContent = embeddedPayload;

  const docEl = makeEl("html");
  docEl.attrs["data-default-lang"] = "en";
  docEl.attrs["data-mode"] = "demo";
  docEl.dataset.defaultLang = "en";
  docEl.dataset.mode = "demo";

  const bodyEl = makeEl("body");
  const winListeners: Record<string, Array<(ev?: unknown) => void>> = {};

  class StubFileReader {
    result = "";
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsText(file: { textContent: string }) {
      this.result = file.textContent;
      if (this.onload) this.onload();
    }
  }

  const locationObj = { hash: "#recap" };
  const sandbox: Record<string, unknown> = {
    Math, Number, String, Array, Object, Date, Map, Set, Error, RegExp, JSON, Promise,
    setTimeout: () => 0,
    clearTimeout: () => {},
    requestAnimationFrame: (cb: () => void) => { cb(); return 0; },
    FileReader: StubFileReader,
    location: locationObj,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: {
      documentElement: docEl,
      body: bodyEl,
      title: "",
      getElementById: (id: string) => getOrCreate(id),
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: () => makeEl(""),
      addEventListener: () => {}
    },
    window: {
      location: locationObj,
      addEventListener: (type: string, fn: (ev?: unknown) => void) => {
        (winListeners[type] ||= []).push(fn);
      },
      matchMedia: () => ({ matches: false }),
      scrollTo: () => {},
      open: () => null
    },
    navigator: { clipboard: { writeText: async () => {} } },
    history: { replaceState: () => {} }
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(clientScript, sandbox);

  const fileInput = getOrCreate("usage-file-input");
  const sampleUsageJson = JSON.stringify({
    summary: { sessions: 12, sources: 1, models: 1, tokens: { input_tokens: 1000, output_tokens: 500, cache_read_tokens: 4000, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 5500 } },
    by_source: [{ source: "codex", sessions: 12, events: 40, tokens: { input_tokens: 1000, output_tokens: 500, cache_read_tokens: 4000, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 5500 } }],
    by_model: [{ source: "codex", provider: "openai", model: "gpt-5.3-codex", sessions: 12, events: 40, tokens: { input_tokens: 1000, output_tokens: 500, cache_read_tokens: 4000, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 5500 } }],
    daily: [{ period: "2026-05-01", sessions: 12, tokens: { total_tokens: 5500 } }],
    monthly: [{ period: "2026-05", sessions: 12, tokens: { total_tokens: 5500 } }]
  });
  for (const fn of fileInput.listeners.change || []) {
    fn({ target: { files: [{ textContent: sampleUsageJson }], value: "usage.json" } });
  }

  const vp = getOrCreate("slide-viewport");
  const nextBtn = getOrCreate("btn-next");
  const slidesHtml: string[] = [vp.innerHTML];
  for (let i = 1; i < 8; i += 1) {
    nextBtn.click();
    slidesHtml.push(vp.innerHTML);
  }

  assert.ok(slidesHtml[3].includes("04 / HUMAN VOICEPRINT"), "slide 4 must show voiceprint placeholder");
  assert.equal(slidesHtml[3].includes("08 / SHARE TO X"), false, "slide 4 must not fall through to share card");
  assert.ok(slidesHtml[4].includes("05 / THE BOOKENDS"), "slide 5 must show bookends placeholder");
  assert.equal(slidesHtml[4].includes("08 / SHARE TO X"), false, "slide 5 must not fall through to share card");
  assert.ok(slidesHtml[5].includes("06 / THE LONGEST NIGHT"), "slide 6 must show longest night placeholder");
  assert.equal(slidesHtml[5].includes("08 / SHARE TO X"), false, "slide 6 must not fall through to share card");
  assert.ok(slidesHtml[6].includes("07 / GIFTS FOR"), "slide 7 must show gifts placeholder");
  assert.equal(slidesHtml[6].includes("08 / SHARE TO X"), false, "slide 7 must not fall through to share card");
  assert.ok(slidesHtml[7].includes("08 / SHARE TO X"), "slide 8 must render share card");
});
