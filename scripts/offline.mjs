import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";

// Vite has already fingerprinted the JS and CSS. Include static files and
// the worker logic too, so every deployment has a consistent offline set.
const paths = readdirSync("dist", { recursive: true })
	.filter((path) => path !== "sw.js" && statSync(`dist/${path}`).isFile())
	.sort()
	.map((path) => path.replaceAll("\\", "/"));
const hash = createHash("sha256").update(worker.toString());
for (const path of paths) {
	hash.update(path).update(readFileSync(`dist/${path}`));
}
const revision = hash.digest("hex");
writeFileSync(
	"dist/sw.js",
	`(${worker})(${JSON.stringify(paths)}, "${revision}");\n`,
);

function worker(paths, revision) {
	const root = self.registration.scope;
	const prefix = `domino:${root}:`;
	const name = prefix + revision;
	const assets = new Set(paths.map((path) => new URL(path, root).href));

	self.addEventListener("install", (event) => {
		event.waitUntil(
			(async () => {
				const cache = await caches.open(name);
				await cache.addAll(
					[...assets].map((url) => new Request(url, { cache: "reload" })),
				);
			})(),
		);
	});

	// Allow older tabs to close before replacing their asset set.
	self.addEventListener("activate", (event) => {
		event.waitUntil(
			(async () => {
				const old = (await caches.keys()).filter(
					(key) => key.startsWith(prefix) && key !== name,
				);
				await Promise.all(old.map((key) => caches.delete(key)));
				await self.clients.claim();
			})(),
		);
	});

	self.addEventListener("fetch", (event) => {
		if (event.request.method !== "GET") return;
		const url = new URL(event.request.url);
		url.search = "";
		url.hash = "";
		const key = url.href === root ? `${root}index.html` : url.href;
		if (!assets.has(key)) return;
		event.respondWith(
			(async () => {
				const cache = await caches.open(name);
				return (await cache.match(key)) ?? fetch(event.request);
			})(),
		);
	});
}
