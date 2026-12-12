import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, shareUrl, shared, restore } from "../src/storage.ts";
import { scenarios } from "../src/scenarios.ts";
test("share preserves Pages path, Unicode, symbols and replaces stale fragment", () => {
	const s = { ...scenarios[1], title: "❤️ 42% & #s" };
	const url = new URL(shareUrl(s, "https://example.org/Domino/#old"));
	assert.equal(url.pathname, "/Domino/");
	assert.deepEqual(shared(url.hash), s);
});
test("reject damaged imports", () => {
	for (const text of ["null", "{}", "x", " ".repeat(500001)])
		assert.throws(() => parse(text));
	assert.throws(() => shared("#model=%"));
});
test("empty drafts restore locally but cannot run or import", () => {
	const draft = {
		title: "New",
		description: "",
		nodes: [],
		links: [],
		shock: { target: "", amount: 0.2 },
	};
	const raw = JSON.stringify(draft);
	assert.deepEqual(restore(raw), draft);
	assert.throws(() => parse(raw));
	assert.throws(() => restore(JSON.stringify({ ...draft, links: [{}] })));
});
