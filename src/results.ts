import type { Scenario } from "./engine.ts";

export type Run = { s: Scenario; frames: number[][] };

function percent(n: number) {
	if (!n) return "0%";
	const magnitude = Math.abs(n * 100);
	return (
		(n < 0 ? "−" : "+") +
		(magnitude < 0.05 ? "<0.1" : String(Number(magnitude.toFixed(1)))) +
		"%"
	);
}

function series(run: Run) {
	return run.s.nodes
		.map(({ label, id }, index) => {
			const values = run.frames.map((frame) => frame[index]);
			const tick = values.reduce(
				(best, value, t) =>
					Math.abs(value) > Math.abs(values[best]) ? t : best,
				0,
			);
			const duplicate = run.s.nodes.some(
				(node) => node.id !== id && node.label === label,
			);
			return {
				label: duplicate ? `${label} (${id})` : label,
				id,
				values,
				tick,
				peak: values[tick],
			};
		})
		.sort((a, b) => Math.abs(b.peak) - Math.abs(a.peak));
}

type Trace = ReturnType<typeof series>[number] & { color: string };

function plot(
	canvas: HTMLCanvasElement,
	traces: Trace[],
	limit: number,
	selected?: string,
) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const { width: w, height: h } = canvas;
	ctx.clearRect(0, 0, w, h);
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	const x = (t: number) => 12 + (t * (w - 24)) / (traces[0].values.length - 1);
	const y = (v: number) => h / 2 - ((h / 2 - 12) * v) / limit;

	const focus = traces.find((trace) => trace.label === selected);
	for (const trace of traces
		.filter((trace) => trace !== focus)
		.reverse()
		.concat(focus ? [focus] : [])) {
		ctx.strokeStyle = trace.color;
		ctx.lineWidth = focus === trace ? 10 : 6;
		ctx.globalAlpha = focus && focus !== trace ? 0.14 : 1;
		ctx.beginPath();
		trace.values.forEach((value, t) => {
			ctx.lineTo(x(t), y(value));
		});
		ctx.stroke();
		if (trace === focus || (!focus && trace.peak && traces.length <= 10)) {
			ctx.beginPath();
			ctx.fillStyle = trace.color;
			ctx.arc(x(trace.tick), y(trace.peak), 11, 0, 2 * Math.PI);
			ctx.fill();
		}
	}
}

function part<K extends keyof HTMLElementTagNameMap>(
	parent: HTMLElement,
	tag: K,
	style: string,
	content = "",
) {
	const el = document.createElement(tag);
	el.className = `dr-${style}`;
	el.textContent = content;
	parent.append(el);
	return el;
}

export function results(el: HTMLElement, current: Run, previous?: Run) {
	el.replaceChildren();
	const runs = previous ? [current, previous] : [current];
	const data = runs.map(series);
	const labels = Array.from(new Set(data.flat().map((trace) => trace.label)));
	const limit = Math.max(
		0.1,
		Math.ceil(
			Math.max(...data.flat().map((trace) => Math.abs(trace.peak))) * 10,
		) / 10,
	);
	const palette = [
		"#6695ff",
		"#fc7758",
		"#16b697",
		"#b687fa",
		"#ebac35",
		"#ec68a8",
		"#64bded",
	];
	const redraw: ((selected?: string) => void)[] = [];
	let selected: string | undefined;

	part(
		el,
		"p",
		"hint",
		previous
			? "Both charts use the same scale. Tap a node to isolate its line across runs."
			: "Tap a node to isolate its line. Run a second shock to compare results.",
	);
	const grid = part(el, "div", "grid");
	if (previous) grid.classList.add("dr-pair");
	runs.forEach(({ s }, i) => {
		const traces = data[i].map((trace) => {
			const n = labels.indexOf(trace.label);
			return { ...trace, color: palette[n] ?? `hsl(${n * 137.5} 70% 54%)` };
		});
		const col = part(grid, "section", "col");
		part(col, "span", "badge", i ? "Previous" : "Current");
		part(col, "h3", "title", s.title);
		const origin = traces.find((trace) => trace.id === s.shock.target);
		part(col, "div", "source", `${origin?.label} ${percent(s.shock.amount)}`);
		const chart = part(col, "div", "chart");
		const scale = part(chart, "div", "scale");
		for (const value of [limit, 0, -limit])
			part(scale, "span", "unit", percent(value));
		const canvas = part(chart, "canvas", "canvas");
		canvas.width = 1080;
		canvas.height = 480;
		canvas.setAttribute("role", "img");
		canvas.setAttribute(
			"aria-label",
			"Change from baseline over time. Peak values and ticks listed below.",
		);
		const time = part(chart, "div", "time");
		for (const t of [0, 12, 24])
			part(time, "span", "unit", t === 0 ? "T0" : String(t));
		part(col, "h4", "heading", "Peak change");
		const list = part(col, "div", "list");
		const buttons = traces.map((trace, n) => {
			const button = part(list, "button", "row");
			button.type = "button";
			button.style.setProperty("--trace", trace.color);
			part(button, "span", "rank", String(n + 1));
			part(button, "span", "name", trace.label);
			part(button, "span", "value", percent(trace.peak));
			part(
				button,
				"span",
				"tick",
				trace.peak ? `Tick ${trace.tick}` : "No change",
			);
			button.onclick = () => {
				selected = selected === trace.label ? undefined : trace.label;
				for (const update of redraw) update(selected);
			};
			return button;
		});
		redraw.push((label) => {
			plot(canvas, traces, limit, label);
			buttons.forEach((button, index) => {
				button.setAttribute(
					"aria-pressed",
					String(traces[index].label === label),
				);
			});
		});
	});
	for (const update of redraw) update();
}
