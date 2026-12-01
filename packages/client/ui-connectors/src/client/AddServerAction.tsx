/** The catalog action that opens MCP management. */
import type { ReactNode } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { CustomServersFace } from './custom-servers-store.ts'
import css from './CustomServers.module.css'

/** Action props: the tab's view change, the dictionary, and the injected face. */
export type AddServerActionProps = PropsRuntime<'connectors.actions'> & PropsLocale<'connectors'> & InjectFace<CustomServersFace>

/**
 * Open the profile’s MCP service manager from the catalog.
 * @param props - the view change, the dictionary, and the custom servers' state.
 * @returns the button, or null while the profile cannot keep custom servers.
 */
export function AddServerAction(props: AddServerActionProps): ReactNode {
  const { t, setView } = props
  const unavailable = props.useCustomServers(state => state.status === 'unavailable')
  if (unavailable) return null
  return (
    <Button variant="primary" size="sm" className={css.addServer} onClick={() => { setView({ kind: 'list' }) }}>
      {t('custom.manage')}
    </Button>
  )
}
