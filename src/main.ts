import { simulate, type Scenario } from "./engine.ts";
import { scenarios, disclaimer } from "./scenarios.ts";
import { icon } from "./icons.ts";
import { parse, shareUrl, shared, restore } from "./storage.ts";
import "./style.css";
import "./results.css";
import { results, type Run } from "./results.ts";
let current: Run | undefined, previous: Run | undefined;

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const esc = (v: string) =>
	v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
function btn(id: string, label: string, symbol: string, visible = false) {
	return `<button id="${id}" aria-label="${label}" title="${label}">${icon(symbol)}${visible ? `<span>${label}</span>` : ""}</button>`;
}
$("app").innerHTML =
	`<header><strong><i></i>Domino</strong><div class="spacer"></div><div id="extra">${btn("help", "Quick guide", "help")}${btn("theme", "Toggle dark mode", "moon")}${btn("share", "Share", "share", true)}</div>${btn("add", "Add node", "plus", true)}${btn("connect", "Link", "link", true)}</header>
<section id="stage"><div class="title"><button id="models"></button>${btn("info", "Scenario details", "info")}</div>
<div id="viewport"><div id="board"></div></div>
<div id="legend"><span>Positive</span><span>Negative</span><small>Illustrative model</small></div>
<div id="zoom">${btn("out", "Zoom out", "minus")}${btn("fit", "Fit graph", "fit")}${btn("in", "Zoom in", "plus")}</div>
<div id="notice" role="status" hidden></div></section>
<footer><div id="tip" hidden><button id="guide">Drag nodes or tap to edit. Run to see the ripple. →</button>${btn("dismiss", "Dismiss guide", "close")}</div><div class="controls"><label class="target">${icon("bolt")} Shock<select id="target" aria-label="Shock target"></select></label>
<label class="power"><input aria-label="Shock amount" id="amount" type="range" min="-100" max="100"><output id="percent"></output></label>
${btn("reset", "Reset playback", "reset")}${btn("run", "Run simulation", "play", true)}</div><div id="timeline" hidden><span id="time"></span><input type="range" min="0" max="24" aria-label="Simulation tick" id="scrub">${btn("results", "Results", "bars", true)}</div></footer>
<dialog id="modal" aria-labelledby="heading"></dialog>`;
const modal = $<HTMLDialogElement>("modal");
const board = $("board"),
	view = $("viewport");
let s = structuredClone(scenarios[0]);
let zoom = 1,
	linking = false,
	source = "",
	tick = -1,
	timer = 0;
let frames: number[][] = [];
const mobile = () => view.clientWidth < 720;
const pct = (n: number) =>
	`${(n > 0 ? "+" : "") + Number((100 * n).toFixed(1))}%`;
const node = (id: string) =>
	s.nodes.find((n) => n.id === id) as Scenario["nodes"][number];
const index = (id: string) => s.nodes.findIndex((n) => n.id === id);
function options(id: string) {
	return s.nodes
		.map(
			(n) =>
				`<option value="${n.id}" ${n.id === id ? "selected" : ""}>${esc(n.label)}</option>`,
		)
		.join("");
}
function popup(title: string, content: string) {
	modal.innerHTML = `<div class="row"><h2 id="heading">${title}</h2>${btn("close", "Close", "close")}</div>${content}<p role="alert" id="error"></p>`;
	$("close").onclick = () => modal.close();
	modal.showModal();
}
function form(
	title: string,
	content: string,
	save: () => void,
	remove?: () => void,
) {
	popup(
		title,
		`<form id="form">${content}<div class="row">${remove ? '<button type="button" id="delete">Delete</button>' : ""}<button class="primary">Save</button></div></form>`,
	);
	$("form").onsubmit = (e) => {
		e.preventDefault();
		try {
			save();
			modal.close();
			reset();
		} catch (e) {
			$("error").textContent = String(e);
		}
	};
	if (remove)
		$("delete").onclick = () => {
			remove();
			modal.close();
			reset();
		};
}
function edit(id?: string) {
	const n = id ? node(id) : null;
	if (!n && s.nodes.length >= 150)
		return popup("Node limit", "Delete a node first.");
	form(
		n ? "Edit node" : "Add node",
		`<label>Node name<input required pattern=".*\\S.*" maxlength="64" id="label" value="${esc(n?.label || "")}" autofocus></label>`,
		() => {
			const label = $<HTMLInputElement>("label").value.trim();
			if (n) n.label = label;
			else {
				let i = 1;
				while (node(`n${i}`)) i++;
				let x = 50,
					y = 50;
				for (let slot = 0; slot < 150; slot++) {
					if (s.nodes.every((n) => Math.hypot(n.x - x, n.y - y) > 16)) break;
					x = 10 + (slot % 5) * 20;
					y = 10 + (Math.floor(slot / 5) % 5) * 20;
				}
				s.nodes.push({ id: `n${i}`, label, x, y, icon: "box" });
				if (s.nodes.length === 1) s.shock.target = `n${i}`;
			}
		},
		n
			? () => {
					s.nodes.splice(index(n.id), 1);
					s.links = s.links.filter((l) => l.from !== n.id && l.to !== n.id);
					if (n.id === s.shock.target) s.shock.target = s.nodes[0]?.id || "";
				}
			: undefined,
	);
}
function edge(from: string, to: string) {
	const l = s.links.find((e) => e.from === from && e.to === to);
	if (!l && s.links.length >= 600)
		return popup("Link limit", "Delete a link first.");
	const slider = (
		id: string,
		value: number,
		min: number,
		max: number,
		step: number,
	) =>
		`<label>${id} <output>${value}</output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
	form(
		l ? "Edit link" : "Add link",
		`<p>${esc(node(from).label)} → ${esc(node(to).label)}</p>${slider("Strength", l?.strength ?? 0.5, -1, 1, 0.05)}${slider("Delay", l?.delay ?? 0, 0, 8, 1)}<small>Delay adds extra ticks. Zero reaches the next tick.</small>`,
		() => {
			const data = {
				from,
				to,
				strength: $<HTMLInputElement>("Strength").valueAsNumber,
				delay: $<HTMLInputElement>("Delay").valueAsNumber,
			};
			if (l) Object.assign(l, data);
			else s.links.push(data);
		},
		l ? () => s.links.splice(s.links.indexOf(l), 1) : undefined,
	);
	for (const input of modal.querySelectorAll("input"))
		input.oninput = () => {
			(input.previousElementSibling as HTMLElement).textContent = input.value;
		};
}
function pos(n: Scenario["nodes"][number]) {
	const [x, y] = mobile() ? [n.y, n.x] : [n.x, n.y];
	const px = mobile() ? 65 : 96,
		py = mobile() ? 46 : 64;
	return [
		px + (x * (board.clientWidth - 2 * px)) / 100,
		py + (y * (board.clientHeight - 2 * py)) / 100,
	];
}
function paths() {
	const pairs = new Set(s.links.map((l) => `${l.from}:${l.to}`));
	let lines = "",
		labels = "";
	s.links.forEach((l) => {
		const [x, y] = pos(node(l.from)),
			[u, v] = pos(node(l.to));
		const dx = u - x,
			dy = v - y;
		const loop = l.from === l.to;
		const longReturn = mobile()
			? dy < -board.clientHeight * 0.65
			: dx < -board.clientWidth * 0.65;
		const bend = pairs.has(`${l.to}:${l.from}`)
			? 0.18
			: longReturn
				? 85 / Math.hypot(dx, dy)
				: 0;
		const a = loop ? x + 90 : x + (mobile() ? 0 : dx * 0.48) - dy * bend;
		const b = loop
			? y + (y < 100 ? 120 : -100)
			: y + (mobile() ? dy * 0.48 : 0) + dx * bend;
		const c = loop ? x - 90 : u - (mobile() ? 0 : dx * 0.48) - dy * bend;
		const d = loop
			? y + (y < 100 ? 120 : -100)
			: v - (mobile() ? dy * 0.48 : 0) + dx * bend;
		const mx = (x + 3 * a + 3 * c + u) / 8,
			my = (y + 3 * b + 3 * d + v) / 8;
		const kind =
			l.strength === 0 ? "neutral" : l.strength < 0 ? "negative" : "positive";
		const curve = `M${x} ${y}C${a} ${b} ${c} ${d} ${u} ${v}`;
		lines += `<path class="${kind}" d="${curve}"/><circle r="5" class="${kind}" style="offset-path:path('${curve}')"/>`;
		const angle = (Math.atan2(dy + d - b, dx + c - a) * 180) / Math.PI;
		labels += `<button class="edge ${kind}" aria-label="Strength ${l.strength}, delay ${l.delay}. Edit link ${esc(node(l.from).label)} to ${esc(node(l.to).label)}" style="left:${mx}px;top:${my}px"><b>${l.strength > 0 ? "+" : ""}${l.strength}</b><i style="transform:rotate(${angle}deg)">➤</i></button>`;
	});
	$("wires").innerHTML =
		`<svg width="100%" height="100%">${lines}</svg>${labels}`;
	$("wires")
		.querySelectorAll("button")
		.forEach((el, i) => {
			el.onclick = () => {
				const l = s.links[i];
				edge(l.from, l.to);
			};
		});
}
const palette = [
	"#ffda72",
	"#a5ccff",
	"#acedd8",
	"#dbbcff",
	"#ffb7a7",
	"#bfe781",
];
function draw() {
	board.style.width = `${Math.max(mobile() ? 340 : 760, Math.min(view.clientWidth, 1260)) * zoom}px`;
	board.style.height = `${Math.max(mobile() ? 482 : 355, Math.min(view.clientHeight, 720)) * zoom}px`;
	board.innerHTML = '<div id="wires"></div>';
	if (!s.nodes.length)
		board.innerHTML += btn("empty", "Add your first node", "plus", true);
	if ($("empty")) $("empty").onclick = () => edit();
	paths();
	s.nodes.forEach((n, i) => {
		const el = document.createElement("button");
		el.className = `node${s.shock.target === n.id ? " selected" : ""}`;
		el.style.setProperty("--color", palette[i % 6]);
		el.innerHTML = `<b>${icon(n.icon)}</b><span>${esc(n.label)}</span><output></output>`;
		el.title = n.label;
		el.setAttribute("aria-label", n.label);
		el.onkeydown = (e) => {
			if (!e.key.startsWith("Arrow")) return;
			e.preventDefault();
			const horizontal =
				Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
			const vertical =
				Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
			n.x = Math.min(
				100,
				Math.max(0, n.x + 2 * (mobile() ? vertical : horizontal)),
			);
			n.y = Math.min(
				100,
				Math.max(0, n.y + 2 * (mobile() ? horizontal : vertical)),
			);
			place();
			paths();
			paint();
			persist();
		};
		board.append(el);
		function place() {
			const [x, y] = pos(n);
			el.style.left = `${x}px`;
			el.style.top = `${y}px`;
		}
		place();
		let drag = false;
		el.onpointerdown = (e) => {
			el.setPointerCapture(e.pointerId);
			drag = false;
			const [x, y] = pos(n);
			el.onpointermove = (m) => {
				const dx = m.clientX - e.clientX,
					dy = m.clientY - e.clientY;
				if (!drag && Math.hypot(dx, dy) < 5) return;
				drag = true;
				const [ox, oy] = pos({ ...n, x: 0, y: 0 });
				const clip = (v: number) => Math.min(100, Math.max(0, v));
				const h = clip(((x + dx - ox) * 100) / (board.clientWidth - 2 * ox)),
					k = clip(((y + dy - oy) * 100) / (board.clientHeight - 2 * oy));
				n.x = mobile() ? k : h;
				n.y = mobile() ? h : k;
				place();
				paths();
			};
		};
		el.onlostpointercapture = () => {
			el.onpointermove = null;
			if (drag) {
				persist();
				paint();
			}
		};
		el.onclick = (e) => {
			if (drag && e.detail) return;
			if (!linking) return edit(n.id);
			if (!source) {
				source = n.id;
				$("notice").textContent = "Choose the affected node";
				el.classList.add("origin");
			} else {
				edge(source, n.id);
				connect(false);
			}
		};
	});
	paint();
}
function connect(active: boolean) {
	linking = active;
	source = "";
	document.querySelector(".origin")?.classList.remove("origin");
	$("connect").setAttribute("aria-pressed", String(active));
	$("notice").hidden = !active;
	$("notice").textContent = "Choose the cause · Tap Link to cancel";
}
const scrub = $<HTMLInputElement>("scrub");
scrub.oninput = () => {
	pause();
	tick = scrub.valueAsNumber;
	paint();
};
$("results").onclick = () => {
	if (!current) return;
	pause();
	popup("Run results", '<div id="report"></div>');
	results($("report"), current, previous);
};
function paint() {
	board.classList.toggle("playing", tick >= 0);
	$("timeline").hidden = tick < 0;
	scrub.value = String(tick);
	$("time").textContent = `Tick ${tick}/24`;
	const nodes = board.querySelectorAll(".node");
	const indexById = new Map(s.nodes.map((n, i) => [n.id, i]));
	board.querySelectorAll("#wires path").forEach((path, i) => {
		const link = s.links[i];
		const value =
			frames[tick - 1 - link.delay]?.[Number(indexById.get(link.from))] ?? 0;
		const departing =
			frames[tick - link.delay]?.[Number(indexById.get(link.from))] ?? 0;
		path.classList.toggle(
			"sending",
			tick >= 0 && Math.abs(departing * link.strength) > 0.001,
		);
		path.classList.toggle(
			"lit",
			tick > 0 && Math.abs(value * link.strength) > 0.001,
		);
	});
	nodes.forEach((el, i) => {
		const value = frames[tick]?.[i] ?? 0;
		el.classList.toggle("hit", Math.abs(value) > 0.001);
		el.classList.toggle("fall", value < 0);
		el.setAttribute(
			"aria-label",
			tick < 0 ? s.nodes[i].label : `${s.nodes[i].label} ${pct(value)}`,
		);
	});
	board.querySelectorAll(".node output").forEach((o, i) => {
		o.textContent = tick < 0 ? "" : pct(frames[tick][i]);
	});
}
function pause() {
	board.classList.remove("running");
	clearInterval(timer);
	timer = 0;
	$("run").innerHTML = `${icon("play")}<span>Run simulation</span>`;
	$("run").setAttribute("aria-label", "Run simulation");
}
function reset(initial = false) {
	if (!initial) persist();
	pause();
	tick = -1;
	connect(false);
	$("models").innerHTML =
		`${icon("layers")}<span>${esc(s.title)}</span>${icon("down")}`;
	$("target").innerHTML = options(s.shock.target);
	$<HTMLInputElement>("amount").value = String(s.shock.amount * 100);
	$("percent").textContent = pct(s.shock.amount);
	for (const id of ["run", "connect", "target", "amount"])
		($(id) as HTMLButtonElement).disabled = !s.nodes.length;
	draw();
}
$("run").onclick = () => {
	dismiss();
	if (timer) return pause();
	if (tick < 0 || tick === 24) {
		frames = simulate(s);
		previous = current;
		current = { s: structuredClone(s), frames };
		tick = 0;
		paint();
	}
	$("run").innerHTML = `${icon("pause")}<span>Pause</span>`;
	$("run").setAttribute("aria-label", "Pause");
	board.classList.add("running");
	timer = window.setInterval(() => {
		tick++;
		paint();
		if (tick === 24) pause();
	}, 500);
};
$("models").onclick = () => {
	popup(
		"Scenarios",
		`<small>${disclaimer}. Opening one replaces your current draft. Use Share to export a copy first.</small>${scenarios.map((m, i) => `<button class="choice" id="m${i}"><b>${esc(m.title)}</b>${esc(m.description)}</button>`).join("")}<button id="blank">+ Blank scenario</button>`,
	);
	function load(model: Scenario) {
		s = structuredClone(model);
		zoom = 1;
		modal.close();
		reset();
	}
	scenarios.forEach((m, i) => {
		$(`m${i}`).onclick = () => load(m);
	});
	$("blank").onclick = () =>
		load({
			title: "Untitled",
			description: "",
			nodes: [],
			links: [],
			shock: { target: "", amount: 0.6 },
		});
};
$("info").onclick = () =>
	form(
		"Scenario details",
		`<small>${disclaimer}</small><label>Title<input required pattern=".*\\S.*" maxlength="120" id="title" value="${esc(s.title)}"></label><label>Description<textarea id="desc" maxlength="2000">${esc(s.description)}</textarea></label>`,
		() => {
			s.title = $<HTMLInputElement>("title").value.trim();
			s.description = $<HTMLTextAreaElement>("desc").value;
		},
	);
$("add").onclick = () => edit();
$("connect").onclick = () => connect(!linking);
$("reset").onclick = () => reset();
$("target").onchange = () => {
	s.shock.target = $<HTMLSelectElement>("target").value;
	reset();
};
$("amount").oninput = () => {
	s.shock.amount = $<HTMLInputElement>("amount").valueAsNumber / 100;
	$("percent").textContent = pct(s.shock.amount);
	if (tick >= 0) {
		pause();
		tick = -1;
		paint();
	}
	persist();
};
$("in").onclick = () => {
	zoom = Math.min(6, zoom + 0.25);
	draw();
};
$("out").onclick = () => {
	zoom = Math.max(1, zoom - 0.25);
	draw();
};
$("fit").onclick = () => {
	zoom = 1;
	draw();
};
new ResizeObserver(draw).observe(view);

const key = "domino-v1";
function warning(text: string) {
	$("notice").textContent = text;
	$("notice").hidden = false;
}
function persist() {
	try {
		localStorage.setItem(key, JSON.stringify(s));
	} catch {
		setTimeout(() => warning("Autosave unavailable · Export a copy"), 0);
	}
}
function loadShared() {
	if (!location.hash.startsWith("#model=")) return;
	try {
		const model = shared(location.hash);
		modal.close();
		s = model;
		zoom = 1;
		reset();
	} catch {
		warning("Invalid share link · Kept your model");
	}
	history.replaceState(null, "", location.pathname + location.search);
}
window.addEventListener("hashchange", loadShared);
$("share").onclick = () => {
	const disabled = s.nodes.length ? "" : "disabled";
	popup(
		"Save & share",
		`<p>Share a snapshot of this model, including the shock.</p>
 <button class="primary" id="copy" ${disabled}>Copy link</button>
 <textarea id="url" readonly hidden aria-label="Share URL"></textarea>
 <button class="choice" id="export" ${disabled}>Export JSON</button>
 <label>Import JSON<input type="file" accept=".json,application/json" id="import"></label>
 <p><small>Opening a link, importing or choosing another scenario replaces your local model. Export first to keep a copy.</small></p>`,
	);
	$("copy").onclick = async () => {
		const url = shareUrl(s, location.href);
		try {
			await navigator.clipboard.writeText(url);
			$("copy").textContent = "Copied!";
		} catch {
			const field = $<HTMLTextAreaElement>("url");
			field.hidden = false;
			field.value = url;
			field.select();
		}
	};
	$("export").onclick = () => {
		const a = document.createElement("a");
		a.download = "domino.json";
		a.href = URL.createObjectURL(
			new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }),
		);
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 5000);
	};
	const input = $<HTMLInputElement>("import");
	input.onchange = async () => {
		const file = input.files?.[0];
		if (!file) return;
		try {
			if (file.size > 500000) throw Error("File too large");
			s = parse(await file.text());
			zoom = 1;
			modal.close();
			reset();
		} catch (e) {
			$("error").textContent = `Could not import. ${String(e)}`;
			input.value = "";
		}
	};
};
try {
	const raw = localStorage.getItem(key);
	if (raw) s = restore(raw);
} catch {
	setTimeout(() => warning("Cannot restore model · Using example"), 0);
}
reset(true);
loadShared();
function remember(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		/* Preferences remain in memory. */
	}
}
function dismiss() {
	$("tip").hidden = true;
	remember("domino-guide", "seen");
}
function guide() {
	dismiss();
	popup(
		"Quick guide",
		`<p><b>1 · Build a chain</b></p>Tap the scenario title to switch examples. Drag nodes to move them. Tap a node or a numbered arrow to edit or delete it.
 <p><b>2 · Link a cause to an effect</b></p>Tap Link, then two nodes. Positive strengths carry changes forward. Negative ones reverse them. Delay adds waiting time.
 <p><b>3 · Apply a shock</b></p>Pick a target and slide to set a signed change from baseline. Run, pause or scrub through 24 ticks. Open Results after a second run to compare peaks.
 <p><small>${disclaimer}</small></p>`,
	);
}
$("guide").onclick = guide;
$("help").onclick = guide;
$("dismiss").onclick = dismiss;
function theme(dark: boolean) {
	document.documentElement.classList.toggle("dark", dark);
	$("theme").innerHTML = icon(dark ? "sun" : "moon");
	$("theme").setAttribute("aria-pressed", String(dark));
}
$("theme").onclick = () => {
	const dark = !document.documentElement.classList.contains("dark");
	theme(dark);
	remember("domino-dark", String(dark));
};
try {
	$("tip").hidden = !!localStorage.getItem("domino-guide");
	theme(
		(localStorage.getItem("domino-dark") ??
			String(matchMedia("(prefers-color-scheme:dark)").matches)) === "true",
	);
} catch {
	$("tip").hidden = false;
}
if (import.meta.env.PROD && "serviceWorker" in navigator) {
	navigator.serviceWorker
		.register("./sw.js")
		.catch(() => warning("Offline setup failed · Reload online"));
}
