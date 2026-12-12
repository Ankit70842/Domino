import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const url = process.argv[2] ?? "http://localhost:5173/";
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM,
	args: ["--no-sandbox"],
});
try {
	for (const width of [380, 1360]) {
		const mobile = width === 380;
		const context = await browser.newContext({
			viewport: { width, height: mobile ? 844 : 900 },
			hasTouch: mobile,
			isMobile: mobile,
			acceptDownloads: true,
		});
		const page = await context.newPage();
		page.setDefaultTimeout(5000);
		const errors = [];
		page.on("pageerror", (err) => errors.push(err.message));
		page.on("console", (msg) => {
			if (msg.type() === "error") console.log(msg.text());
		});
		const el = (selector) => page.locator(selector);
		const tap = (selector) =>
			mobile ? el(selector).tap() : el(selector).click();
		const save = async () => {
			await tap("#form .primary");
			await el("#form").waitFor({ state: "hidden" });
		};
		const dismiss = async () => {
			if (await el("dialog[open]").count()) await page.keyboard.press("Escape");
		};
		const switchTo = async (id) => {
			await tap("#models");
			await tap(`#${id}`);
		};
		const move = async (selector, dx, dy) => {
			const target = el(selector);
			await target.scrollIntoViewIfNeeded();
			const box = await target.boundingBox();
			const x = box.x + box.width / 2,
				y = box.y + box.height / 2;
			if (mobile) {
				const cdp = await context.newCDPSession(page);
				const send = (type, touchPoints) =>
					cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
				await send("touchStart", [{ x, y }]);
				for (let i = 1; i <= 6; i++)
					await send("touchMove", [
						{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 },
					]);
				await page.waitForTimeout(180);
				await send("touchEnd", []);
			} else {
				await page.mouse.move(x, y);
				await page.mouse.down();
				await page.mouse.move(x + dx, y + dy, { steps: 8 });
				await page.mouse.up();
			}
			await page.waitForTimeout(500);
			const after = await target.boundingBox();
			assert.ok(
				Math.hypot(after.x - box.x, after.y - box.y) > 60,
				"Node should move",
			);
			assert.equal(
				await el("dialog[open]").count(),
				0,
				"Drag should not trigger edit",
			);
		};
		try {
			await page.goto(url);
			await el(".node").first().waitFor();
			await page.screenshot({ path: `/tmp/start${width}.png` });
			assert.ok(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
			);
			await tap("#theme");
			await tap("#help");
			await dismiss();
			await switchTo("m1");
			assert.match(await el("#models").innerText(), /housing/i);
			await switchTo("blank");
			assert.equal(await el(".node").count(), 0);
			await page.reload();
			await el("#empty").waitFor();
			for (const name of ["Cause", "Effect"]) {
				await tap("#add");
				await el("#label").fill(name);
				await save();
				const sign = name === "Cause" ? -1 : 1;
				await move(
					`.node[title="${name}"]`,
					mobile ? 0 : sign * 220,
					mobile ? sign * 128 : 0,
				);
			}
			await tap('.node[title="Cause"]');
			await el("#label").fill("Change");
			await save();
			await tap("#connect");
			await tap('.node[title="Change"]');
			await tap('.node[title="Effect"]');
			await el("#Strength").press("Home");
			await el("#Delay").press("ArrowRight");
			await save();
			await tap(".edge");
			assert.equal(await el("#Strength").inputValue(), "-1");
			assert.equal(await el("#Delay").inputValue(), "1");
			await el("#Delay").press("ArrowLeft");
			await save();
			await tap("#run");
			await page.waitForFunction(
				() => Number(document.getElementById("scrub")?.value) > 0,
			);
			await tap("#run");
			const tick = await el("#scrub").inputValue();
			await page.waitForTimeout(600);
			assert.equal(await el("#scrub").inputValue(), tick);
			await el("#scrub").press("Home");
			await el("#scrub").press("ArrowRight");
			await page.waitForFunction(() =>
				document
					.querySelector('.node[title="Effect"] output')
					?.textContent?.includes("-"),
			);
			await tap("#results");
			await el("canvas").first().waitFor();
			await page.screenshot({ path: `/tmp/results${width}.png` });
			await dismiss();
			await el("#amount").press("End");
			await tap("#run");
			await tap("#results");
			assert.equal(await el("canvas").count(), 2);
			await tap(".dr-col:first-child .dr-row:first-child");
			assert.equal(await el(".dr-row[aria-pressed=true]").count(), 2);
			await dismiss();
			console.log(width, "editing, drag, playback, scrub, results OK");
			await tap("#share");
			const [download] = await Promise.all([
				page.waitForEvent("download"),
				tap("#export"),
			]);
			const file = await download.path();
			const data = JSON.parse(await fs.readFile(file, "utf8"));
			assert.ok(JSON.stringify(data).includes("Change"));
			await dismiss();
			await tap(".edge");
			await tap("#delete");
			assert.equal(await el(".edge").count(), 0);
			await tap('.node[title="Change"]');
			await tap("#delete");
			assert.equal(await el(".node").count(), 1);
			await tap("#share");
			await el("#import").setInputFiles({
				name: "domino.json",
				mimeType: "application/json",
				buffer: Buffer.from(JSON.stringify(data)),
			});
			await el('.node[title="Change"]').waitFor();
			assert.equal(await el(".edge").count(), 1);
			await dismiss();
			console.log(width, "export, delete and import OK");
			await page.waitForFunction(
				async () => !!(await navigator.serviceWorker.getRegistration())?.active,
				null,
				{ timeout: 15000 },
			);
			await page.evaluate(async () => {
				await navigator.serviceWorker.ready;
			});
			await context.setOffline(true);
			const response = await page.reload();
			assert.ok(
				response?.fromServiceWorker(),
				"Offline page should come from SW",
			);
			await el('.node[title="Change"]').waitFor();
			assert.equal(await el(".edge").count(), 1);
			await tap("#run");
			await page.waitForFunction(
				() => Number(document.getElementById("scrub")?.value) > 0,
			);
			await tap("#share");
			await el("#import").setInputFiles({
				name: "invalid.json",
				mimeType: "application/json",
				buffer: Buffer.from("{}"),
			});
			await el("#error").waitFor();
			await dismiss();
			const link = new URL(url);
			link.hash =
				"model=" +
				encodeURIComponent(JSON.stringify({ ...data, title: "Snapshot" }));
			await page.goto(link.href);
			await page.waitForFunction(() =>
				document.querySelector("#models").textContent.includes("Snapshot"),
			);
			const large = {
				...data,
				title: "100 nodes",
				shock: { target: "0", amount: 1 },
				nodes: Array.from({ length: 100 }, (_, i) => ({
					id: String(i),
					label: `Node ${i}`,
					icon: "box",
					x: (i % 10) * 11,
					y: Math.floor(i / 10) * 11,
				})),
				links: Array.from({ length: 100 }, (_, i) => ({
					from: String(i),
					to: String((i + 1) % 100),
					strength: 0.9,
					delay: 0,
				})),
			};
			await tap("#share");
			await el("#import").setInputFiles({
				name: "large.json",
				mimeType: "application/json",
				buffer: Buffer.from(JSON.stringify(large)),
			});
			await page.waitForFunction(
				() => document.querySelectorAll(".node").length === 100,
			);
			const latency = await page.evaluate(async () => {
				const start = performance.now();
				document.querySelector("#run").click();
				await new Promise((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(resolve)),
				);
				return performance.now() - start;
			});
			await page.waitForFunction(
				() => Number(document.querySelector("#scrub").value) > 0,
			);
			console.log(
				width,
				"100-node start through two animation frames (ms)",
				latency,
			);
			assert.deepEqual(errors, []);
			console.log(width, "offline reload, persistence and playback OK");
		} catch (error) {
			await page
				.screenshot({ path: `/tmp/failure${width}.png` })
				.catch(() => {});
			console.error(
				width,
				errors,
				await page
					.locator("body")
					.innerText()
					.catch(() => ""),
			);
			throw error;
		} finally {
			await context.close();
		}
	}
} finally {
	await browser.close();
}
