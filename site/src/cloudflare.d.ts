// The Worker bindings this app uses, declared by hand instead of pulling in
// @cloudflare/workers-types for one binding. Keep in step with wrangler.jsonc.
declare module 'cloudflare:workers' {
	export const env: {
		LOGIN_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
	};
}
