import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	SITE_PASSWORD: {
		description: 'The one password that unlocks the report.',
		// Optional here because builds run without the runtime secret; hooks.server.ts
		// refuses every request (500) when it is missing, so an unset password fails closed.
		schema: (value) => value
	}
});
