<script lang="ts">
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<!-- Styled by the report's own sheet (the .signin-* rules), served from static/. -->
<svelte:head>
	<title>Sign in · San Diego City Council Election Analysis</title>
	<!-- Same Bootstrap pin as CDN_STYLESHEETS in pipeline/report_generator.py; bump both. -->
	<link
		rel="stylesheet"
		href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
		integrity="sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH"
		crossorigin="anonymous"
		referrerpolicy="no-referrer"
	/>
	<link rel="stylesheet" href="/fonts/fonts.css" />
	<link rel="stylesheet" href="/css/report.css" />
</svelte:head>

<main class="signin-cover">
	<form method="POST" class="signin-card">
		<h1>San Diego Election Analysis</h1>
		<p class="signin-lede">This report is private. Enter the password to continue.</p>
		<label for="password">Password</label>
		<input id="password" name="password" type="password" autocomplete="current-password" required />
		<p class="signin-error" role="alert">{form?.tooMany
			? 'Too many attempts. Wait a minute and try again.'
			: form?.wrong
				? 'That password is not correct.'
				: ''}</p>
		<button class="btn signin-submit">Sign in</button>
	</form>
</main>
