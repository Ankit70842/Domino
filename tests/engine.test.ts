import assert from "node:assert/strict";
import test from "node:test";
import { type Scenario, simulate, validate } from "../src/engine.ts";

const sample: Scenario = {
  title: "Impulse",
  description: "",
  nodes: ["a", "b", "c"].map((id) => ({ id, label: id, icon: "", x: 0, y: 100 })),
  links: [
    { from: "a", to: "b", strength: 1, delay: 0 },
    { from: "b", to: "c", strength: -0.5, delay: 0 },
  ],
  shock: { target: "a", amount: 1 },
};

test("zero delay uses the previous state, independent of node order", () => {
  const rows = simulate(sample);
  assert.equal(rows.length, 25);
  assert.deepEqual(rows.slice(0, 3), [
    [1, 0, 0],
    [0.45, 0.5, 0],
    [0.2025, 0.45, -0.125],
  ]);
  const reversed = simulate({ ...sample, nodes: [...sample.nodes].reverse() });
  assert.deepEqual(
    reversed.map((row) => row.reverse()),
    rows,
  );
});

test("maximum delay, negative shock, and missing history", () => {
  const s = structuredClone(sample);
  s.links[0].delay = 8;
  s.shock.amount = -1;
  const rows = simulate(s);
  assert.ok(rows.slice(0, 9).every((row) => row[1] === 0));
  assert.equal(rows[9][1], -0.5);
  assert.equal(rows[10][2], 0.125);
});

test("normalization counts absolute weights even before delayed input arrives", () => {
  const s = structuredClone(sample);
  s.links.push({ from: "a", to: "c", strength: 1, delay: 2 });
  const rows = simulate(s);
  assert.equal(rows[2][2], -0.125 / 1.5);
  assert.ok(rows[3][2] > 0);
});

test("zero impulse and disconnected nodes remain at baseline", () => {
  const s = structuredClone(sample);
  s.shock.amount = 0;
  assert.ok(
    simulate(s)
      .flat()
      .every((x) => x === 0),
  );
  s.shock.amount = 1;
  s.links = [];
  assert.equal(simulate(s)[2][0], 0.2025);
  assert.ok(simulate(s).every((row) => row[1] === 0 && row[2] === 0));
});

test("positive self-feedback decays at 0.95 per tick", () => {
  const rows = simulate({ ...sample, links: [{ from: "a", to: "a", strength: 1, delay: 0 }] });
  assert.ok(Math.abs(rows[24][0] - 0.95 ** 24) < 1e-14);
});

test("mixed delayed cycles are bounded, deterministic and pure", () => {
  const s = structuredClone(sample);
  s.links.push(
    { from: "c", to: "a", strength: -1, delay: 8 },
    { from: "b", to: "a", strength: 1, delay: 1 },
  );
  const original = structuredClone(s);
  const rows = simulate(s);
  assert.deepEqual(rows, simulate(s));
  assert.deepEqual(s, original);
  for (const [tick, row] of rows.entries()) {
    assert.ok(row.every((x) => Math.abs(x) <= 0.95 ** Math.ceil(tick / 9)));
  }
});

test("reject malformed scenarios before executing", () => {
  const node = sample.nodes[0];
  const link = sample.links[0];
  for (const value of [null, [], 1, {}, { ...sample, shock: null }]) {
    assert.throws(() => validate(value));
  }
  const invalid: Partial<Scenario>[] = [
    { title: " " },
    { nodes: [] },
    { nodes: [...sample.nodes, node] },
    { nodes: [{ ...node, id: "a:b" }] },
    { nodes: [{ ...node, label: " " }] },
    { nodes: Array(151).fill(node) },
    { links: Array(601).fill(link) },
    { links: [link, link] },
    { links: [{ ...link, from: "unknown" }] },
    { links: [{ ...link, to: "unknown" }] },
    { shock: { target: "missing", amount: 1 } },
  ];
  for (const n of [Number.NaN, Infinity, -Infinity, -2, 101]) {
    invalid.push(
      { shock: { target: "a", amount: n } },
      { links: [{ ...link, strength: n }] },
      { nodes: [{ ...node, x: n }, ...sample.nodes.slice(1)] },
    );
  }
  for (const delay of [NaN, Infinity, -1, 9, 0.5]) invalid.push({ links: [{ ...link, delay }] });
  for (const patch of invalid) assert.throws(() => simulate({ ...sample, ...patch }));
});
