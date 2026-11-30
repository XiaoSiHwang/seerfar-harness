/** Local Seerfar Open API responses for the sourcing shortlist replay. */
import { once } from 'node:events'
import { createServer } from 'node:http'

/**
 * Serves two ranked listings and the evidence for the first listing.
 * @returns the fixture URL, observed routes, and server disposer.
 */
export async function startSeerfarFixture() {
  const listing = { sku: '101', title: 'Чашка', price: 1000.03, sales: 30, reviewCount: 4, fulfillment: ['FBS'] }
  const responses = new Map<string, object>([
    ['/open-api/productReport/search/wb', {
      records: [listing, { ...listing, sku: '102', title: 'Чашка 2' }],
      timeInterval: { min: '2026-05-01', max: '2026-05-31' },
      total: 2, current: 1, size: 30, totalPages: 1, currentSize: 2,
    }],
    ['/open-api/product/detail/search/wb', {
      product: { sku: '101', weight: 120 }, startDate: '20260601', endDate: '20260630',
    }],
    ['/open-api/product/monthlySalesTrend/wb', [{ date: '2026-05', sale: 30 }, { date: '2026-04', sale: 21 }]],
  ])
  const calls: string[] = []
  const server = createServer((request, response) => {
    request.resume()
    const path = request.url ?? ''
    calls.push(path)
    const data = responses.get(path)
    if (data === undefined) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ code: 200, data }))
  })
  await once(server.listen(0, '127.0.0.1'), 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('Seerfar fixture has no TCP address')
  return { url: `http://127.0.0.1:${address.port}`, calls, close: () => server[Symbol.asyncDispose]() }
}
