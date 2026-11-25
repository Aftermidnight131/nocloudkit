/// <reference types="astro/client" />
/// <reference types="vite-plugin-pwa/info" />
/// <reference types="vite-plugin-pwa/client" />

/** true i testbyggeriet (`OFFSKY_TEST_HOOKS=1`, astro.config.ts); i produktion false, så testkroge fjernes ved minificering. */
declare const __OFFSKY_TEST_HOOKS__: boolean;
