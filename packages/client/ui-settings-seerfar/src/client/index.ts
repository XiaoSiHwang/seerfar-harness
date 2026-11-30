/**
 * The Seerfar settings section, browser half: the Open API key the mounted
 * Seerfar plugins resolve, where that key comes from, and a connection test
 * that reports the vendor credit quota. The page registers into the settings
 * shell's `settings.section` slot; the key itself never leaves the Host.
 */

// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: the settings shell's SlotMap merge (the 'settings.section' entry).
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
// Type-only: the ctx.slots Context merge.
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: the LocaleNamespaceMap merge.
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
// Type-only: the ctx.remote Context merge and the forwarded-event key face.
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { SeerfarSection } from './SeerfarSection.tsx'
import { SeerfarSectionController } from './seerfar-section-controller.ts'
import { en, ja, es, fr, de, ru, pt, zh, type SeerfarSettingsLocaleKey } from './locales.ts'

export type { SeerfarSectionProps } from './SeerfarSection.tsx'
export type {
  SeerfarConnection, SeerfarKeyState, SeerfarSectionInjected, SeerfarSectionState,
} from './seerfar-section-controller.ts'
export type { SeerfarSettingsLocaleKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Seerfar settings section copy. */
    'settings.seerfar': SeerfarSettingsLocaleKey
  }
}

/** Dictionary namespace owned by this plugin. */
export const NS = 'settings.seerfar'

/** Required services (cordis fiber inject). */
export const inject = ['slots', 'locale', 'remote', 'remote.credentials', 'remote.seerfar']

/**
 * Mount the Seerfar settings section.
 * @param ctx - the browser plugin context.
 */
export function apply(ctx: ClientContext): void {
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'ui-settings-seerfar: dictionaries')
  const section = new SeerfarSectionController(ctx)
  ctx.effect(() => () => { section.dispose() }, 'ui-settings-seerfar: page state')
  // A key written on another surface is not part of any settings section, so
  // no scope publishes the write; this reference update is the only signal.
  ctx.effect(
    () => ctx.remote.$on('credentials/reference-updated', (ref) => {
      if (section.watches(ref)) void section.load()
    }),
    'ui-settings-seerfar: credential invalidations',
  )
  ctx.effect(() => ctx.on('connection/reset', () => { void section.load() }), 'ui-settings-seerfar: host resets')
  ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: 'seerfar', order: 30, label: () => t('nav'), locale: NS, inject: () => section.inject(),
  }, SeerfarSection)), 'ui-settings-seerfar: page')
}
