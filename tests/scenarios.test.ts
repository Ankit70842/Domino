import { test } from "node:test";
import assert from "node:assert/strict";
import { scenarios } from "../src/scenarios.ts";
import { simulate } from "../src/engine.ts";
test("all five examples reach every node", () => {
	assert.equal(scenarios.length, 5);
	for (const s of scenarios) {
		const frames = simulate(s);
		assert.ok(s.nodes.every((_, i) => frames.some((row) => row[i] !== 0)));
	}
});
