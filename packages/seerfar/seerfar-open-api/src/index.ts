/**
 * Serves `ctx.seerfar` through Seerfar's Open API. The plugin resolves its API
 * key from the credential store (falling back to the launcher environment),
 * sends one query per call, and maps the vendor envelope to a seam result.
 * Credential-bearing requests never follow redirects, and every failure that
 * is not the caller's own cancellation surfaces as a {@link SeerfarError}.
 *
 * @module @deepseek-ai/dsh-seerfar-open-api
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { credentialRef, resolveCredentialRef } from '@deepseek-ai/dsh-credentials'
import { launchEnvironmentOf } from '@deepseek-ai/dsh-launch-environment'
import { SeerfarError, SeerfarGateway, type SeerfarQuery, type SeerfarResult, type SeerfarTarget } from '@deepseek-ai/dsh-seerfar'
import { envelopeData, labelOf, requestFor, resultOf } from './wire.ts'

/** Credential reference the plugin resolves when the config names none. */
const DEFAULT_API_KEY_ENV = 'SEERFAR_API_KEY'

/** Launch-environment variable carrying the endpoint, for deployments that move off the public host. */
const BASE_URL_ENV = 'SEERFAR_BASE_URL'

/** Public Open API host. */
const DEFAULT_BASE_URL = 'https://api.seerfar.cn'

/** Default upper bound on one request, including the vendor's own processing time. */
const DEFAULT_TIMEOUT_MS = 30_000

/** Plugin config; omitted fields fall back to the defaults the class schema declares. */
export interface Config {
  /** Endpoint base URL; defaults to `SEERFAR_BASE_URL`, then the public host. */
  baseUrl?: string
  /** Credential reference resolved for every call; defaults to `SEERFAR_API_KEY`. */
  apiKeyEnv?: string
  /** Upper bound on one request in milliseconds. */
  timeoutMs?: number
}

/** Config after the class schema applied its defaults; `baseUrl` stays optional for the environment fallback. */
interface ResolvedConfig {
  /** Endpoint base URL before the environment fallback; `undefined` selects the environment, then the public host. */
  readonly baseUrl: string | undefined
  /** Credential reference resolved for every call, already defaulted to `SEERFAR_API_KEY`. */
  readonly apiKeyEnv: string
  /** Upper bound on one request in milliseconds, already defaulted. */
  readonly timeoutMs: number
}

/** Everything one call needs, with every value already defaulted. */
interface CallOptions {
  readonly baseUrl: string
  readonly apiKeyEnv: string
  readonly timeoutMs: number
}

/**
 * Resolves the endpoint, credential reference, and timeout one call uses.
 * @param ctx - plugin context supplying the launch environment.
 * @param config - the currently authoritative config section.
 * @returns options for one call.
 */
function resolveOptions(ctx: Context, config: ResolvedConfig): CallOptions {
  return {
    baseUrl: config.baseUrl ?? launchEnvironmentOf(ctx).get(BASE_URL_ENV)?.value ?? DEFAULT_BASE_URL,
    apiKeyEnv: config.apiKeyEnv,
    timeoutMs: config.timeoutMs,
  }
}

/**
 * Reads one response body of a call.
 * @param response - the accepted HTTP response.
 * @param label - query label used in the error message.
 * @returns the parsed body.
 */
async function readBody(response: Response, label: string): Promise<unknown> {
  try {
    return await response.json()
  } catch (_notJson) {
    throw new SeerfarError(`Seerfar ${label} returned a body that is not JSON`, 'SEERFAR_MALFORMED_RESPONSE')
  }
}

/**
 * Runs one credential-bearing request without following redirects.
 * @param url - absolute request URL.
 * @param init - method, headers, and body of the request.
 * @param label - query label used in the error message.
 * @param timeoutMs - upper bound on the whole request.
 * @param signal - the caller's cancellation.
 * @returns the response, once the vendor accepted the request.
 */
async function send(
  url: string,
  init: RequestInit,
  label: string,
  timeoutMs: number,
  signal: AbortSignal | undefined,
): Promise<Response> {
  const timeout = AbortSignal.timeout(timeoutMs)
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      // A key-bearing request must fail before following a redirect, so the
      // credential never reaches a host the configured endpoint did not name.
      redirect: 'error',
      signal: signal === undefined ? timeout : AbortSignal.any([signal, timeout]),
    })
  } catch (error) {
    if (signal?.aborted === true) throw error
    const reason = timeout.aborted ? `timed out after ${timeoutMs} ms` : error instanceof Error ? error.message : 'request failed'
    throw new SeerfarError(`Seerfar ${label} could not reach ${url}: ${reason}`, 'SEERFAR_TRANSPORT', { cause: error })
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200)
    throw new SeerfarError(
      `Seerfar ${label} failed with HTTP ${response.status}${detail === '' ? '' : `: ${detail}`}`,
      'SEERFAR_HTTP_STATUS',
    )
  }
  return response
}

/** Open API implementation of {@link SeerfarGateway}. */
class SeerfarOpenApiGateway extends SeerfarGateway {
  static Config: z<Config, ResolvedConfig> = z.object({
    baseUrl: z.string(),
    apiKeyEnv: z.string().role('credential-ref').default(DEFAULT_API_KEY_ENV),
    timeoutMs: z.number().step(1).min(1).default(DEFAULT_TIMEOUT_MS),
  })

  constructor(ctx: Context, readonly config: ResolvedConfig) {
    super(ctx)
  }

  /**
   * Runs one marketplace query against the configured endpoint.
   * @param query - the typed query naming the operation and platform.
   * @param signal - cancels the pending request.
   * @returns the vendor data shaped for the query's operation.
   */
  async call(query: SeerfarQuery, signal?: AbortSignal): Promise<SeerfarResult> {
    const options = resolveOptions(this.ctx, this.config)
    const label = labelOf(query)
    const apiKey = await resolveCredentialRef(this.ctx, credentialRef(options.apiKeyEnv))
    if (apiKey === undefined) {
      throw new SeerfarError(
        `Seerfar API key is not configured; set ${options.apiKeyEnv} or store that credential reference`,
        'SEERFAR_CREDENTIAL_MISSING',
      )
    }
    const spec = requestFor(query)
    const url = `${options.baseUrl.replace(/\/+$/u, '')}${spec.path}`
    const body = spec.body === undefined ? undefined : JSON.stringify(spec.body)
    const response = await send(url, {
      method: spec.method,
      headers: body === undefined
        ? { Authorization: `Bearer ${apiKey}` }
        : { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      ...body === undefined ? {} : { body },
    }, label, options.timeoutMs, signal)
    return resultOf(query, envelopeData(await readBody(response, label), label))
  }

  /**
   * Reports the credential reference and endpoint the next call resolves.
   * @returns the reference and base URL in force, after the environment fallback.
   */
  describe(): SeerfarTarget {
    const options = resolveOptions(this.ctx, this.config)
    return { apiKeyEnv: options.apiKeyEnv, baseUrl: options.baseUrl }
  }
}

export default SeerfarOpenApiGateway
