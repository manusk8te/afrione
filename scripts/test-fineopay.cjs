const assert = require('node:assert/strict')
const test = require('node:test')
const { readFileSync } = require('node:fs')
const ts = require('typescript')
const Module = require('node:module')

// Execute the pure production protocol module without starting Next.js.
const filename = require('node:path').resolve(__dirname, '../src/lib/fineopay-protocol.ts')
const mod = new Module(filename, module)
mod.filename = filename
mod._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename)
const { fineoSettings, fineoApiBase, fineoPaymentLink, fineoPaymentTitle, verifyFineoTransaction } = mod.exports

const sandbox = { FINEOPAY_MODE: 'sandbox', FINEOPAY_BUSINESS_CODE: 'afrione',
  FINEOPAY_API_KEY: 'test-key', NEXT_PUBLIC_APP_URL: 'https://test-afrione.vercel.app', VERCEL_ENV: 'preview' }
const production = { ...sandbox, FINEOPAY_MODE: 'production', NEXT_PUBLIC_APP_URL: 'https://www.afrioneapp.com', VERCEL_ENV: 'production' }
const settings = fineoSettings(sandbox)
const id = '45d74a4e-233f-46a1-88be-e4e704aed987'
const expected = { reference: 'TRXTEST12345', syncRef: id, amount: 12500 }
const transaction = { reference: expected.reference, description: fineoPaymentTitle(id),
  amount: expected.amount, direction: 'cashin', status: 'success' }
const envelope = (tx = transaction) => ({ success: true, data: { transaction: tx } })

test('sandbox and production use different official API endpoints', () => {
  assert.ok(settings)
  assert.ok(fineoSettings(production))
  assert.equal(fineoApiBase('sandbox'), 'https://dev.fineopay.com/api/v1/business/dev')
  assert.equal(fineoApiBase('production'), 'https://api.fineopay.com/api/v1/business/dev')
})
test('sandbox cannot run on the production AfriOne domain or environment', () => {
  assert.equal(fineoSettings({...sandbox, VERCEL_ENV:'production'}), null)
  assert.equal(fineoSettings({...sandbox, NEXT_PUBLIC_APP_URL:'https://afrioneapp.com'}), null)
  assert.equal(fineoSettings({...production, VERCEL_ENV:'preview'}), null)
  assert.equal(fineoSettings({...sandbox, FINEOPAY_API_KEY:''}), null)
})
test('checkout links accept only the documented host, path and merchant', () => {
  const valid = 'https://dev.fineopay.com/pay/afrione/check123/checkout'
  const wrap = url => ({ success:true, data:{ checkoutLink:url } })
  assert.equal(fineoPaymentLink(wrap(valid), settings), valid)
  for (const url of [
    'https://dev.fineopay.com.evil.example/pay/afrione/x/checkout',
    'https://dev.fineopay.com/pay/other/x/checkout',
    'https://dev.fineopay.com/pay/afrione/x/checkout?redirect=evil',
    'http://dev.fineopay.com/pay/afrione/x/checkout',
    'https://bad@dev.fineopay.com/pay/afrione/x/checkout',
    'https://api.fineopay.com/pay/afrione/x/checkout',
  ]) assert.throws(() => fineoPaymentLink(wrap(url), settings))
  assert.throws(() => fineoPaymentLink({success:false,data:{checkoutLink:valid}},settings))
})
test('accept authenticated OpenAPI cash-in transaction with the exact checkout title and amount', () => {
  assert.equal(verifyFineoTransaction(envelope(),expected), 'success')
  assert.equal(verifyFineoTransaction(envelope({...transaction,syncRef:id}),expected), 'success')
  assert.equal(verifyFineoTransaction(envelope({...transaction,status:'failed'}),expected), 'failed')
  assert.equal(verifyFineoTransaction(envelope({...transaction,status:'pending'}),expected), 'pending')
})
test('reject callback-shaped and forged or wrong transactions', () => {
  assert.throws(() => verifyFineoTransaction({...transaction,syncRef:id},expected))
  assert.throws(() => verifyFineoTransaction({success:false,data:{transaction}},expected))
  for (const patch of [
    { reference:'ANOTHER' }, { description:'AfriOne - another checkout' }, { syncRef:'another' },
    { amount:1250000 }, { amount:'12500' }, { amount:12499 }, { direction:'cashout' },
    { currency:'EUR' }, { direction:undefined }, { description:undefined }, { status:'unrecognized' },
  ]) assert.throws(() => verifyFineoTransaction(envelope({...transaction,...patch}),expected))
})
