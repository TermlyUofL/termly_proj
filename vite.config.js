import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Node server (see Dockerfile). It sends the CSP below as a header and
			// proxies /api to the backend in production (src/hooks.server.js).
			adapter: adapter(),

			// Content Security Policy, sent as a header with a fresh nonce per request.
			// Prerendered pages would fall back to a <meta> tag, so avoid `prerender = true`.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					// SvelteKit adds the nonce of its inline bootstrap script. 'strict-dynamic'
					// makes modern browsers trust only that nonce (and what it imports), and ignore
					// 'self'/'unsafe-inline'/https:, which remain as fallbacks for old browsers.
					'script-src': ['self', 'strict-dynamic', 'unsafe-inline', 'https:'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'connect-src': ['self', 'https://cloudflareinsights.com'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none'],
					// Trusted Types: raw-HTML/script DOM writes must go through an approved policy.
					// 'svelte-trusted-html' is the one Svelte's runtime creates for its templates.
					'require-trusted-types-for': ['script'],
					'trusted-types': ['svelte-trusted-html'],
					'upgrade-insecure-requests': true
				}
			}
		})
	],
	server: {
		proxy: {
			'/api': 'http://localhost:5000'
		}
	}
});