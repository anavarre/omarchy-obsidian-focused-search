// Unit tests for FuzzySearch.js. The file is a QML JavaScript resource with
// no exports, so it is evaluated in a fresh context here.
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "FuzzySearch.js"), "utf8"), context);
const { scoreToken, search } = context;

function row(title, extra) {
  return Object.assign({ title: title, domain: "", tags: [], link: "" }, extra);
}

const tests = {
  "non-matching token scores -1"() {
    assert.equal(scoreToken("xyz", "Daily Note"), -1);
    assert.equal(scoreToken("abc", ""), -1);
    assert.equal(scoreToken("longer query", "short"), -1);
  },

  "lowercase query is case-insensitive"() {
    assert.ok(scoreToken("daily", "Daily Note") >= 0);
  },

  "mixed-case query is case-sensitive"() {
    assert.ok(scoreToken("Daily", "Daily Note") >= 0);
    assert.equal(scoreToken("DAily", "daily note"), -1);
  },

  "exact beats prefix beats substring"() {
    const exact = scoreToken("plan", "plan");
    const prefix = scoreToken("plan", "planning");
    const substring = scoreToken("plan", "replanned");
    assert.ok(exact > prefix, "exact > prefix");
    assert.ok(prefix > substring, "prefix > substring");
  },

  "empty query returns a copy in original order"() {
    const rows = [row("b"), row("a")];
    const result = search("  ", rows);
    assert.deepEqual(result.map((r) => r.title), ["b", "a"]);
    assert.notEqual(result, rows);
  },

  "every token must match some field"() {
    const rows = [row("Project Alpha", { tags: ["work"] }), row("Project Beta")];
    assert.deepEqual(search("project work", rows).map((r) => r.title), ["Project Alpha"]);
    assert.deepEqual(search("project nothing", rows), []);
  },

  "title weight outranks link weight"() {
    const rows = [row("Other", { link: "notes/meeting.md" }), row("Meeting")];
    assert.equal(search("meeting", rows)[0].title, "Meeting");
  },

  "ties keep original order"() {
    const rows = [row("note one"), row("note one")];
    rows[0].id = 0;
    rows[1].id = 1;
    assert.deepEqual(search("note", rows).map((r) => r.id), [0, 1]);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try {
    fn();
    console.log(`  pass  ${name}`);
  } catch (error) {
    failed++;
    console.log(`  FAIL  ${name}\n        ${error.message}`);
  }
}
if (failed) {
  console.log(`${failed} test(s) failed`);
  process.exit(1);
}
