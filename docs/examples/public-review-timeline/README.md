# Aether public review timeline

Open [index.html](index.html) from a local checkout. The standalone example uses only public Aether PRs #218 and #236. It groups authored changes and their landing, distinguishes recorded rationale from an open question, and keeps synthetic arithmetic separate from the named historical CI receipts. It uses no server or dependencies. These are two fixed public examples, with no session or dashboard integration.

Use a numbered citation to reveal and focus its source link, or expand the evidence panel for the whole PR. **Copy handoff with citations** copies the text and its source URLs. If clipboard access is unavailable, the page selects the same text for manual copying. Links open public GitHub sources when followed.

From the repository root, run the dependency-free smoke test with Node.js:

```sh
node docs/examples/public-review-timeline/smoke.cjs
```

The test uses a small DOM and clipboard stub to check the standalone script, including provenance omissions, citation focus, overlapping copy requests and manual fallback. For a native smoke test, open the file in a browser, expand a citation with the keyboard, and compare the copied or manually selected text with the source links shown on the page.
