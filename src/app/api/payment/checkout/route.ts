import { NextRequest } from 'next/server'
import { POST as fineoPay } from '../fineopay/route'
import { POST as jekoPay } from '../jeko/route'
import { selectedPaymentProvider } from '@/lib/payment-provider'

export const dynamic = 'force-dynamic'
export async function POST(req: NextRequest) {
  return selectedPaymentProvider() === 'fineopay' ? fineoPay(req) : jekoPay(req)
}
