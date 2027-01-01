/** FineoPay Business API v1 — intentionally independent of database and UI. */
export type FineoEnvironment = 'sandbox' | 'production'
export type FineoSettings = { businessCode: string; apiKey: string; mode: FineoEnvironment; appUrl: string }

export const FINEOPAY_MIN_AMOUNT = 200 // FCFA — compatible with all documented channels.
export const FINEOPAY_MAX_AMOUNT = 2_000_000 // AfriOne's existing per-mission ceiling.
export const fineoReference = /^[A-Za-z0-9_-]{1,128}$/

export function fineoSettings(env: NodeJS.ProcessEnv = process.env): FineoSettings | null {
  const { FINEOPAY_BUSINESS_CODE: businessCode, FINEOPAY_API_KEY: apiKey, FINEOPAY_MODE: mode,
    NEXT_PUBLIC_APP_URL: appUrl } = env
  if (!businessCode || !/^[a-z0-9_-]{1,128}$/.test(businessCode) || !apiKey || !appUrl ||
      (mode !== 'sandbox' && mode !== 'production')) return null
  let app: URL
  try { app = new URL(appUrl) } catch { return null }
  if (app.protocol !== 'https:' || app.username || app.password || app.pathname !== '/' || app.search || app.hash) return null
  // Test transactions must never confirm real missions; the SQL also enforces test-only.
  if (mode === 'sandbox' && (env.VERCEL_ENV === 'production' || /^(www\.)?afrioneapp\.com$/i.test(app.hostname))) return null
  if (mode === 'production' && (env.VERCEL_ENV !== 'production' || app.origin !== 'https://www.afrioneapp.com')) return null
  return { businessCode, apiKey, mode, appUrl: app.origin }
}

export function fineoApiBase(mode: FineoEnvironment) {
  return `https://${mode === 'sandbox' ? 'dev' : 'api'}.fineopay.com/api/v1/business/dev`
}

export function fineoCheckoutUrl(value: unknown, settings: FineoSettings): URL {
  if (typeof value !== 'string') throw new Error('Invalid FineoPay checkout URL')
  const url = new URL(value)
  const hosts = settings.mode === 'sandbox' ? ['dev.fineopay.com']
    : ['fineopay.com', 'www.fineopay.com', 'api.fineopay.com', 'pay.fineopay.com']
  const match = /^\/pay\/([a-z0-9_-]+)\/([A-Za-z0-9_-]+)\/checkout\/?$/.exec(url.pathname)
  if (url.protocol !== 'https:' || !hosts.includes(url.hostname) || url.port || url.username || url.password ||
      url.hash || url.search || !match || match[1] !== settings.businessCode) throw new Error('Invalid FineoPay checkout URL')
  return url
}

export function fineoPaymentLink(response: unknown, settings: FineoSettings) {
  const body = response as { success?: unknown; data?: { checkoutLink?: unknown } }
  if (body?.success !== true) throw new Error('FineoPay did not confirm checkout creation')
  return fineoCheckoutUrl(body.data?.checkoutLink, settings).href
}

// The authenticated GET example exposes a merchant-controlled description, not syncRef.
export function fineoPaymentTitle(checkoutId: string) {
  return `AfriOne - ${checkoutId}`
}

export function verifyFineoTransaction(response: unknown, expected: {
  reference: string; syncRef: string; amount: number
}): 'success' | 'failed' | 'pending' {
  // FineoPay OpenAPI TransactionResponse: {success:true,data:{transaction:{...}}}.
  // Never accept the public callback as proof. Its syncRef alone is not authenticated.
  const body = response as { success?: unknown; data?: { transaction?: Record<string, unknown> } } | null
  const tx = body?.data?.transaction
  if (body?.success !== true || !tx || typeof tx !== 'object') throw new Error('Unverified FineoPay transaction')

  // Bind the receipt to this specific merchant-created checkout. The documented
  // GET response has description but not syncRef, so set a unique title upon
  // creation and require its exact description in the receipt. If syncRef is
  // present, verify it too. Sandbox must demonstrate this mapping before go-live.
  if (tx.reference !== expected.reference || tx.description !== fineoPaymentTitle(expected.syncRef) ||
      (tx.syncRef !== undefined && tx.syncRef !== expected.syncRef) || tx.direction !== 'cashin' ||
      !Number.isSafeInteger(tx.amount) || tx.amount !== expected.amount ||
      (tx.currency !== undefined && tx.currency !== 'XOF')) throw new Error('FineoPay transaction mismatch')
  if (tx.status === 'success' || tx.status === 'failed' || tx.status === 'pending') return tx.status
  throw new Error('Unknown FineoPay transaction status')
}
