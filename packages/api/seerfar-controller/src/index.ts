/**
 * Host owner of the `seerfar` Remote namespace: the credential reference and
 * endpoint the mounted gateway resolves, plus one quota probe. A Settings page
 * writes the key through the `credentials` namespace and verifies it here, so
 * the page never needs to know which credential reference the deployment
 * configured.
 *
 * @module @deepseek-ai/dsh-api-seerfar-controller
 */

import type { Context } from '@deepseek-ai/cordis'
import { SeerfarError } from '@deepseek-ai/dsh-seerfar'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { SeerfarCreditsView, SeerfarProbeResult, SeerfarTargetView } from './types.ts'

export type * from './types.ts'

/**
 * Copy exactly the four credit counts the seam declares. The vendor envelope is
 * already projected by the provider, and this keeps a provider that attached
 * extra fields from serializing them to the browser.
 * @param quota - the seam's quota for the configured key.
 * @returns the same counts with nothing else attached.
 */
function creditsOf(quota: SeerfarCreditsView): SeerfarCreditsView {
  const { creditLimit, creditUsed, freeCreditLimitMonth, freeCreditUsedMonth } = quota
  return { creditLimit, creditUsed, freeCreditLimitMonth, freeCreditUsedMonth }
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Host owner of the `seerfar` Remote namespace. */
    seerfarController: SeerfarController
  }
}

/** Host service backing the generated `ctx.remote.seerfar` namespace. */
export class SeerfarController extends TypertRemoteService {
  static inject = ['seerfar']

  /** @param ctx - Host context where the Seerfar gateway is mounted. */
  constructor(ctx: Context) {
    super(ctx, 'seerfarController', { namespace: 'seerfar' })
  }

  /**
   * Report the credential reference and endpoint the next call resolves.
   * @returns the reference a settings surface stores the key under, and the endpoint it reaches.
   */
  @Remote('describe')
  describe(): SeerfarTargetView {
    return this.ctx.seerfar.describe()
  }

  /**
   * Verify the configured key with the vendor's cheapest request, the quota
   * read. A missing key and a failed request are outcomes the page reports
   * inline, so they return instead of rejecting the call.
   * @returns the reported credits, or which stage failed.
   */
  @Remote('probe')
  async probe(): Promise<SeerfarProbeResult> {
    try {
      const result = await this.ctx.seerfar.call({ operation: 'quota' })
      // The seam fixes one result kind per query; a provider that answers a
      // quota query with another kind cannot support a connection test.
      if (result.kind !== 'quota') throw new Error(`seerfar probe: a quota query returned ${result.kind}`)
      return { status: 'ok', credits: creditsOf(result.quota) }
    } catch (error) {
      if (!(error instanceof SeerfarError)) throw error
      if (error.code === 'SEERFAR_CREDENTIAL_MISSING') return { status: 'missing' }
      return { status: 'failed', detail: error.message }
    }
  }
}

export default SeerfarController
