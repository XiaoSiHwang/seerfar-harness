/**
 * Seerfar settings section, node half. The empty apply exists so the plugin
 * appears in the host cordis.yml / Loader; the browser half owns the page
 * through exports["./client"], discovered from the package.json dsh.client
 * declaration. The `seerfar` Remote namespace the page reads is owned by
 * `@deepseek-ai/dsh-api-seerfar-controller`.
 */

/** Host plugin body — no host-side behavior for this surface plugin. */
export function apply(): void {}
