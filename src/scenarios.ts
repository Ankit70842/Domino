import type { Scenario } from "./engine.ts";
function model(
	title: string,
	description: string,
	labels: string[],
	icons: string[],
	weights: number[],
	amount = 0.6,
): Scenario {
	const points = [
		[4, 50],
		[34, 12],
		[34, 88],
		[66, 12],
		[66, 88],
		[96, 50],
	];
	const pairs = [
		[0, 1],
		[0, 2],
		[1, 3],
		[2, 4],
		[3, 5],
		[4, 5],
		[1, 4],
		[5, 0],
	];
	return {
		title,
		description,
		nodes: labels.map((label, i) => ({
			id: String(i),
			label,
			icon: icons[i],
			x: points[i][0],
			y: points[i][1],
		})),
		links: weights.map((strength, i) => ({
			from: String(pairs[i][0]),
			to: String(pairs[i][1]),
			strength,
			delay: [0, 1, 1, 0, 1, 0, 2, 2][i],
		})),
		shock: { target: "0", amount },
	};
}
export const scenarios = [
	model(
		"Fuel price shock",
		"Higher fuel prices raise shipping costs and squeeze household budgets. Watch both routes reduce consumer demand.",
		[
			"Fuel prices",
			"Transport costs",
			"Disposable income",
			"Goods prices",
			"Retail spending",
			"Consumer demand",
		],
		["fuel", "truck", "wallet", "tag", "cart", "bars"],
		[0.9, -0.7, 0.8, 0.7, -0.6, 0.8, -0.4],
	),
	model(
		"Interest rates & housing",
		"Higher rates increase mortgage costs and discourage construction. Fewer homes can partly offset falling demand.",
		[
			"Interest rates",
			"Mortgage costs",
			"Construction",
			"Buyer demand",
			"Home supply",
			"House prices",
		],
		["bank", "wallet", "home", "cart", "bars", "tag"],
		[0.9, -0.6, -0.8, 0.8, 0.9, -0.5],
	),
	model(
		"Supply shortage",
		"Reduce component supply to see longer waits and lower output push prices up.",
		[
			"Parts supply",
			"Wait times",
			"Factory output",
			"Rush fees",
			"Inventory",
			"Final prices",
		],
		["box", "clock", "bars", "truck", "cart", "tag"],
		[-0.8, 0.9, 0.6, 0.8, 0.5, -0.8],
		-0.8,
	),
	model(
		"Sleep & stress",
		"More sleep improves focus and reduces fatigue. Higher productivity eases stress and helps sleep recover.",
		["Sleep", "Focus", "Fatigue", "Productivity", "Errors", "Stress"],
		["moon", "target", "bolt", "bars", "box", "heart"],
		[0.8, -0.7, 0.9, 0.7, -0.8, 0.6, -0.5, -0.8],
	),
	model(
		"City heatwave",
		"Higher temperatures increase cooling needs and reduce water reserves, putting pressure on the grid.",
		[
			"Temperature",
			"Cooling needs",
			"Reservoirs",
			"Power demand",
			"Hydropower",
			"Grid strain",
		],
		["sun", "home", "drop", "bolt", "bars", "target"],
		[0.9, -0.5, 0.8, 0.6, 0.8, -0.6],
	),
];
export const disclaimer =
	"Illustrative models only · Not scientifically validated predictions";
