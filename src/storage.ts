import { validate, type Scenario } from "./engine.ts";
export function parse(text: string): Scenario {
	if (text.length > 500000) throw Error("File too large");
	const data: unknown = JSON.parse(text);
	validate(data);
	return data;
}
export function shareUrl(s: Scenario, url: string) {
	return `${url.split("#")[0]}#model=${encodeURIComponent(JSON.stringify(s))}`;
}
export function shared(hash: string) {
	return parse(decodeURIComponent(hash.slice("#model=".length)));
}
// Empty drafts may be stored locally but are never passed to the engine.
export function restore(text: string): Scenario {
	const data = JSON.parse(text);
	if (
		Array.isArray(data?.nodes) &&
		!data.nodes.length &&
		data.shock?.target === ""
	) {
		validate({
			...data,
			nodes: [{ id: "draft", label: "Draft", icon: "", x: 50, y: 50 }],
			shock: { ...data.shock, target: "draft" },
		});
		if (data.links.length) throw Error("Empty drafts cannot contain links");
		return data;
	}
	return parse(text);
}
