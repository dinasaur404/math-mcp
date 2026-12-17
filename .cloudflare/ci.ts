// @ts-nocheck
/* eslint-disable */
import { WorkflowEntrypoint } from "cloudflare:workers";

export class CI extends WorkflowEntrypoint {
	async run(event: any, step: any) {
		const { checkout } = event.payload;

		const runCheck = async (name: string, command: string) => {
			const t0 = Date.now();
			const res = await step.runner(
				name,
				{ retries: { limit: 0, delay: "1 second" } },
				{
					command,
					inputs: [checkout],
					cache: "auto",
				},
			);
			return {
				name,
				passed: res.exitCode === 0,
				exitCode: res.exitCode,
				cached: res.cached === true,
				durationMs: Date.now() - t0,
				logs: res.logs?.data ?? "",
			};
		};

		const steps = await Promise.all([
			runCheck("js-syntax", "cd repo && for f in \"client/client-worker.js\" \"server/server.js\"; do node --input-type=module --check < \"$f\" || node --check \"$f\"; done && echo \"JS syntax OK (2 files)\""),
			runCheck("validate-wrangler", "cd repo && for f in \"client/wrangler.toml\" \"server/wrangler.toml\"; do test -s \"$f\" && echo \"$f OK\"; done"),
		]);

		const failed = steps.filter((s) => !s.passed);
		return {
			passed: failed.length === 0,
			steps,
			logs: failed.map((s) => `=== ${s.name} ===\n${s.logs}`).join("\n\n"),
		};
	}
}
