export type Scenario = {
  title: string;
  description: string;
  nodes: { id: string; label: string; x: number; y: number; icon: string }[];
  links: { from: string; to: string; strength: number; delay: number }[];
  shock: { target: string; amount: number };
};

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max: number, optional = false): value is string {
  return typeof value === "string" && value.length <= max && (optional || !!value.trim());
}

function within(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function validate(s: unknown): asserts s is Scenario {
  check(record(s), "Expected a scenario object.");
  check(text(s.title, 120) && text(s.description, 2000, true), "Invalid title or description.");
  check(Array.isArray(s.nodes) && within(s.nodes.length, 1, 150), "Use 1 to 150 nodes.");
  check(Array.isArray(s.links) && s.links.length <= 600, "Use a list of up to 600 links.");
  const ids = new Set<string>();
  for (const node of s.nodes) {
    check(record(node) && text(node.id, 64) && /^[a-zA-Z0-9]+$/.test(node.id), "Invalid node ID.");
    check(!ids.has(node.id), "Duplicate node ID.");
    ids.add(node.id);
    check(text(node.label, 64) && text(node.icon, 64, true), "Invalid node label or icon.");
    check(within(node.x, 0, 100) && within(node.y, 0, 100), "Invalid node position.");
  }
  const pairs = new Set<string>();
  for (const link of s.links) {
    check(
      record(link) &&
        typeof link.from === "string" &&
        ids.has(link.from) &&
        typeof link.to === "string" &&
        ids.has(link.to),
      "Unknown link endpoint.",
    );
    const key = `${link.from}:${link.to}`;
    check(!pairs.has(key), "Duplicate link.");
    pairs.add(key);
    check(within(link.strength, -1, 1), "Strength must be between -1 and 1.");
    check(
      within(link.delay, 0, 8) && Number.isInteger(link.delay),
      "Delay must be 0 to 8 whole ticks.",
    );
  }
  check(
    record(s.shock) && typeof s.shock.target === "string" && ids.has(s.shock.target),
    "Unknown shock target.",
  );
  check(within(s.shock.amount, -1, 1), "Shock must be between -1 and 1.");
}

/** Rows are ticks 0..24. Columns follow the input node order. See MODEL.md. */
export function simulate(s: Scenario): number[][] {
  validate(s);
  const index = Object.fromEntries(s.nodes.map((node, i) => [node.id, i]));
  const incoming = s.nodes.map(() => ({
    weight: 0,
    edges: [] as { source: number; strength: number; delay: number }[],
  }));
  for (const { from, to, strength, delay } of s.links) {
    const target = incoming[index[to]];
    target.weight += Math.abs(strength);
    target.edges.push({ source: index[from], strength, delay });
  }

  const history = [s.nodes.map((node) => (node.id === s.shock.target ? s.shock.amount : 0))];
  for (let t = 1; t <= 24; t++) {
    const previous = history[t - 1];
    const next = incoming.map(({ weight, edges }, i) => {
      let sum = 0;
      for (const { source, strength, delay } of edges) {
        if (t > delay) sum += strength * history[t - 1 - delay][source];
      }
      const value = 0.45 * previous[i] + (0.5 * sum) / Math.max(1, weight);
      return Math.max(-1, Math.min(1, value));
    });
    history.push(next);
  }
  return history;
}
