"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = new Map();
    this.open = false;
    this.hidden = true;
  }
  append(node) { this.children.push(node); }
  setAttribute(key, value) { this.attributes.set(key, value); }
  focus() { this.focused = true; }
  select() { this.selected = true; }
}

function all(node, tag) {
  const descendants = node.children.flatMap(child => all(child, tag));
  return node.tag === tag ? [node, ...descendants] : descendants;
}

async function smoke() {
  const html = readFileSync(join(__dirname, "index.html"), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, "inline renderer");
  assert.doesNotMatch(html, /<script[^>]+src=|<link\b|@import|\bfetch\s*\(/i);

  const elements = Object.fromEntries(
    ["timeline", "copy", "manual", "status"].map(key => [key, new Element(key)]),
  );
  const document = {
    createElement: tag => new Element(tag),
    getElementById: id => elements[id],
  };
  const clipboard = { writeText: async () => {} };
  const { groups, render, payload } = new Function(
    "document", "navigator", script + "\nreturn { groups, render, payload };",
  )(document, { clipboard });

  assert.deepEqual(groups.map(group => group.n), [218, 236]);
  const cards = all(elements.timeline, "article");
  assert.equal(cards.length, 2);
  let buttons = 0;
  let links = 0;
  for (const [index, card] of cards.entries()) {
    const [detail] = all(card, "details");
    assert.equal(detail.open, false);
    assert.equal(detail.children[0].tag, "summary");
    const anchors = all(detail, "a");
    assert.ok(anchors.every(anchor => payload.includes(anchor.href)));
    assert.ok(anchors.every(anchor => anchor.href.startsWith("https://github.com/rephug/aether/")));
    links += anchors.length;
    for (const button of all(card, "button")) {
      buttons += 1;
      assert.equal(button.type, "button");
      assert.ok(button.attributes.get("aria-label").includes("PR #" + groups[index].n));
      const anchor = anchors.find(item => item.textContent.startsWith(button.textContent + " "));
      assert.ok(anchor);
      detail.open = false;
      anchor.focused = false;
      button.onclick();
      assert.ok(detail.open && anchor.focused);
    }
  }
  assert.equal(buttons, 15);
  assert.equal(links, 16);
  assert.match(payload, /communities\.rs#L76-L101/);
  assert.match(payload, /Pre-merge CI:.*4c5fcf6ff8b896b278bda659bd103654985b9221/);
  assert.match(payload, /PR #218[\s\S]*Historical CI: Exact named receipt at this merge unavailable/);
  assert.match(payload, /PR #236[\s\S]*Historical CI: Passed one named quarantine fixture at this merge/);
  assert.match(payload, /Synthetic impact:.*Arithmetic only/);

  function alternate(change) {
    const records = JSON.parse(JSON.stringify(groups));
    change(records);
    return render(records, new Element("main"));
  }
  const missingReason = alternate(records => { delete records[0].events[0].why; });
  assert.match(missingReason, /Reason not recorded in supplied evidence/);
  assert.doesNotMatch(missingReason, /Existing classifiers disagreed/);
  const missingSource = alternate(records => { delete records[0].events[0].sources; });
  assert.match(missingSource, /What changed: Source unavailable/);
  assert.doesNotMatch(missingSource, /The first shared rule accepted/);
  for (const change of [
    ci => { delete ci.attempt; },
    ci => { ci.repo = "elsewhere/aether"; },
    ci => { ci.checkout = groups[0].merge; },
  ]) {
    const unavailable = alternate(records => change(records[1].ci));
    assert.doesNotMatch(unavailable, /Passed one named quarantine fixture|\/job\/132305299587/);
  }

  let finishWrite;
  const writes = [];
  clipboard.writeText = value => {
    writes.push(value);
    return new Promise(resolve => { finishWrite = resolve; });
  };
  const busy = elements.copy.onclick();
  await elements.copy.onclick();
  assert.deepEqual(writes, [payload]);
  finishWrite();
  await busy;
  assert.equal(elements.manual.hidden, true);
  assert.match(elements.status.textContent, /^Copied/);

  clipboard.writeText = async () => { throw new Error("clipboard denied"); };
  await elements.copy.onclick();
  assert.equal(elements.manual.value, payload);
  assert.equal(elements.manual.hidden, false);
  assert.ok(elements.manual.focused && elements.manual.selected);
  assert.match(elements.status.textContent, /^Clipboard unavailable/);

  clipboard.writeText = async value => { writes.push(value); };
  await elements.copy.onclick();
  assert.deepEqual(writes, [payload, payload]);
  assert.equal(elements.manual.hidden, true);

  console.log("PASS: 2 cards, 15 citation buttons, 16 links, evidence omissions and copy/fallback");
}

smoke().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
