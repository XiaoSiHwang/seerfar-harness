/**
 * Connectors, browser half: the Plugins page tab with the official connector catalog and MCP service manager.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import remote from '@deepseek-ai/dsh-client-ui-connectors/remote'
import type { ConnectorsActionOwnerProps } from './ConnectorsTab.tsx'
import type { CustomServersOwnerProps } from './CustomServersSection.tsx'
import type { ConnectorsLocaleKey } from './locales.ts'
import { mountConnectors } from './mount.ts'

export { inject } from './mount.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Connectors tab copy. */
    connectors: ConnectorsLocaleKey
  }
  interface SlotMap {
    /** The Connectors toolbar actions, including the button that opens MCP management. */
    'connectors.actions': { kind: 'list'; scope: 'root'; owner: ConnectorsActionOwnerProps }
    /** The MCP management dialog and its forms, rendered when the tab opens it and the MCP Remote is available. */
    'connectors.custom': { kind: 'single'; scope: 'root'; owner: CustomServersOwnerProps }
  }
}

/**
 * Contribute the Connectors tab, its custom servers section, and the section's add action for this plugin's lifetime.
 * @param ctx - the browser plugin context.
 * @returns the disposer that withdraws the section and its add action before the generated Remote.
 */
export async function apply(ctx: ClientContext): Promise<() => Promise<void>> {
  return await mountConnectors(ctx, remote)
}
