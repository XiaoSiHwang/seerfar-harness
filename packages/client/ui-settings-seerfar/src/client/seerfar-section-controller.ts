/**
 * Page state for the Seerfar settings section: the credential reference and
 * endpoint the mounted Seerfar plugins resolve, the key stored under that
 * reference, and the outcome of the last quota probe.
 *
 * @module @deepseek-ai/dsh-client-ui-settings-seerfar/client/seerfar-section-controller
 */

import type { Context } from '@deepseek-ai/cordis'
// Type-only: the `remote.seerfar` namespace merge.
import type {} from '@deepseek-ai/dsh-api-seerfar-controller/remote'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {
  SeerfarCreditsView,
  SeerfarProbeResult,
  SeerfarTargetView,
} from '@deepseek-ai/dsh-api-seerfar-controller/types'

/** Outcome of the most recent connection test. */
export type SeerfarConnection =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running' }
  | { readonly kind: 'quota'; readonly credits: SeerfarCreditsView }
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed'; readonly detail: string }

/** What the credential store reports for the reference the page writes. */
export interface SeerfarKeyState {
  /** Whether the reference resolves at all, from the credential file or the launch environment. */
  readonly configured: boolean
  /** Where the value comes from: `file` for a stored key, `env` for the launch environment. */
  readonly source: string | undefined
  /** Vendor-masked preview of a stored key; the full value never leaves the host. */
  readonly masked: string | undefined
}

/** Everything the Seerfar settings section renders. */
export interface SeerfarSectionState {
  /** Reference and endpoint the next Seerfar call resolves; absent until the host answers. */
  target?: SeerfarTargetView
  /** Key state for `target.apiKeyEnv`; absent until the host answers. */
  key?: SeerfarKeyState
  /** Outcome of the last connection test. */
  connection: SeerfarConnection
  /** Whether a save or a removal is in flight. */
  writing: boolean
  /** A host failure the section states instead of a value. */
  failure?: 'load' | 'write' | undefined
}

/**
 * Translate one probe result into the state the section renders.
 * @param probe - the host's quota probe outcome.
 * @returns the connection state; an `ok` result that carries no credits counts as failed.
 */
function connectionOf(probe: SeerfarProbeResult): SeerfarConnection {
  if (probe.status === 'missing') return { kind: 'missing' }
  if (probe.credits === undefined) return { kind: 'failed', detail: probe.detail ?? '' }
  return { kind: 'quota', credits: probe.credits }
}

/** Page state behind the Seerfar settings section. */
export class SeerfarSectionController {
  private readonly store = createSnapshotStore<SeerfarSectionState>({
    connection: { kind: 'idle' },
    writing: false,
  })

  private disposed = false
  private generation = 0

  /** @param ctx - page context whose `remote.seerfar` and `remote.credentials` namespaces answer. */
  constructor(private readonly ctx: Context) {}

  /** Observable state the section subscribes to. */
  get state(): SnapshotStore<SeerfarSectionState> {
    return this.store
  }

  /**
   * Read the key reference and endpoint from the host, then test the key
   * already configured so the page opens with a status rather than a claim.
   * @returns a promise settled once the key state is published; a started test keeps running.
   */
  async load(): Promise<void> {
    const generation = ++this.generation
    this.store.update((draft) => { draft.connection = { kind: 'idle' } })
    const described = await this.ctx.remote.seerfar.describe()
    if (this.disposed || generation !== this.generation) return
    if (!described.ok) {
      this.store.update((draft) => { draft.failure = 'load' })
      return
    }
    const target = described.value
    const credentials = await this.ctx.remote.credentials.describe([target.apiKeyEnv])
    if (this.disposed || generation !== this.generation) return
    if (!credentials.ok) {
      this.store.update((draft) => { draft.failure = 'load' })
      return
    }
    const info = credentials.value[target.apiKeyEnv]
    // A reference the Host did not answer is treated as unconfigured: the page stays usable and a write is the Host's to refuse.
    const key: SeerfarKeyState = { configured: info?.configured ?? false, source: info?.source, masked: info?.masked }
    this.store.update((draft) => {
      draft.target = target
      draft.key = key
      draft.failure = undefined
    })
    if (key.configured) await this.probe()
  }

  /**
   * Store a new key, then re-read it so the page shows the stored source and preview.
   * @param value - the key the user pasted; the host validates and stores it.
   * @returns a promise settled once the write and the re-read finish.
   */
  async save(value: string): Promise<void> {
    const target = this.store.getSnapshot().target
    if (target === undefined) return
    if (await this.write(() => this.ctx.remote.credentials.set(target.apiKeyEnv, value))) {
      await this.load()
    }
  }

  /**
   * Remove the stored key, which leaves the launch environment value in force when it sets one.
   * @returns a promise settled once the removal and the re-read finish.
   */
  async remove(): Promise<void> {
    const target = this.store.getSnapshot().target
    if (target === undefined) return
    if (await this.write(() => this.ctx.remote.credentials.unset(target.apiKeyEnv))) {
      await this.load()
    }
  }

  /**
   * Test the key in force against the vendor quota endpoint.
   * @returns a promise settled once the outcome is published.
   */
  async probe(): Promise<void> {
    const generation = ++this.generation
    this.store.update((draft) => { draft.connection = { kind: 'running' } })
    const probed = await this.ctx.remote.seerfar.probe()
    if (this.disposed || generation !== this.generation) return
    this.store.update((draft) => {
      draft.connection = probed.ok
        ? connectionOf(probed.value)
        : { kind: 'failed', detail: probed.error.message }
    })
  }

  /**
   * Hand the section its observable state and actions.
   * @returns the state and actions the section renders.
   */
  inject(): SeerfarSectionInjected {
    return {
      hooks: { snapshot: this.store },
      save: value => this.save(value),
      remove: () => this.remove(),
      probe: () => this.probe(),
      reload: () => this.load(),
    }
  }

  /**
   * Whether an invalidated credential reference is the one this page reports.
   * @param ref - the reference the Host reported as changed.
   * @returns true when the page has not resolved its reference yet, or `ref` is that reference.
   */
  watches(ref: string): boolean {
    const target = this.store.getSnapshot().target
    return target === undefined || target.apiKeyEnv === ref
  }

  /** Stop publishing into the store; an answer that arrives after this point is dropped. */
  dispose(): void {
    this.disposed = true
  }

  /**
   * Run one credential mutation and publish its failure.
   * @param request - one write or removal against the credentials namespace.
   * @returns whether the host accepted the mutation.
   */
  private async write(request: () => Promise<{ ok: boolean }>): Promise<boolean> {
    this.store.update((draft) => { draft.writing = true })
    const written = await request()
    if (this.disposed) return false
    this.store.update((draft) => {
      draft.writing = false
      draft.failure = written.ok ? undefined : 'write'
    })
    return written.ok
  }

}

/** Props the section receives from its controller. */
export interface SeerfarSectionInjected {
  /** Observable page state, bound as the section's `useSnapshot` prop. */
  readonly hooks: { readonly snapshot: SnapshotStore<SeerfarSectionState> }
  /**
   * Store a pasted key.
   * @param value - key text the user entered.
   * @returns a promise settled once the write and re-read finish.
   */
  save(value: string): Promise<void>
  /**
   * Remove the stored key.
   * @returns a promise settled once the removal and re-read finish.
   */
  remove(): Promise<void>
  /**
   * Test the key in force.
   * @returns a promise settled once the outcome is published.
   */
  probe(): Promise<void>
  /**
   * Re-read the page state after a failed load.
   * @returns a promise settled once the state is published.
   */
  reload(): Promise<void>
}
