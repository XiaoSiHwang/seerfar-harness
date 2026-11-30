/**
 * Values exchanged across the `seerfar` Remote namespace: what the mounted
 * gateway resolves for every call, and what one connection test reports.
 *
 * @module @deepseek-ai/dsh-api-seerfar-controller/types
 */

/** Where the mounted gateway sends calls and which credential reference holds the key. */
export interface SeerfarTargetView {
  /** Credential reference every call resolves; a settings surface stores the key under that name. */
  readonly apiKeyEnv: string
  /** Endpoint base URL every call targets. */
  readonly baseUrl: string
}

/** Credit balance the vendor reports for the configured key. */
export interface SeerfarCreditsView {
  /** Credits the plan grants. */
  readonly creditLimit: number
  /** Credits spent so far. */
  readonly creditUsed: number
  /** Free monthly credits granted. */
  readonly freeCreditLimitMonth: number
  /** Free monthly credits spent. */
  readonly freeCreditUsedMonth: number
}

/** Which stage one connection test reached. */
export type SeerfarProbeStatus =
  /** The quota request answered. */
  | 'ok'
  /** No credential resolved for the reference in force. */
  | 'missing'
  /** A credential resolved and the request failed. */
  | 'failed'

/** Outcome of one connection test against the gateway's quota endpoint. */
export interface SeerfarProbeResult {
  /** Which stage the test reached. */
  readonly status: SeerfarProbeStatus
  /** Credits the vendor reported; present only while `status` is `ok`. */
  readonly credits?: SeerfarCreditsView
  /** Gateway-reported failure detail, safe to show; present when `status` is `failed`. */
  readonly detail?: string
}
