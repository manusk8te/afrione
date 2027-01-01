import 'server-only'
import { fineoSettings } from './fineopay-protocol'
import { jekoSettings } from './jeko-checkout'

export function selectedPaymentProvider() {
  // Retain Jèko until the FineoPay sandbox is validated and production is explicitly enabled.
  return process.env.PAYMENT_PROVIDER === 'fineopay' ? 'fineopay' : 'jeko'
}

export function paymentAvailability(isTest: boolean) {
  const provider = selectedPaymentProvider()
  const fineo = fineoSettings()
  const sandbox = provider === 'fineopay' && fineo?.mode === 'sandbox'
  const enabled = provider === 'fineopay' ? !!fineo && isTest === sandbox : !!jekoSettings() && !isTest
  return { provider, enabled, sandbox }
}
