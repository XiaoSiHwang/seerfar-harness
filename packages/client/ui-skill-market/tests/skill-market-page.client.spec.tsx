// @vitest-environment jsdom
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SkillMarketIcon, SkillMarketPage, type SkillMarketPageProps } from '../src/client/SkillMarketPage.tsx'
import { en } from '../src/client/locales.ts'

afterEach(cleanup)

function showMarket(onUseSkill: SkillMarketPageProps['onUseSkill']) {
  render(<SkillMarketPage t={makeTranslate(en)} onUseSkill={onUseSkill} />)
  return screen.getByRole('region', { name: en.title })
}

it('filters the catalog and closes a skill’s examples without selecting it', () => {
  const use = vi.fn<SkillMarketPageProps['onUseSkill']>()
  const market = showMarket(use)
  expect(within(market).getAllByRole('listitem')).toHaveLength(9)
  fireEvent.click(within(market).getByRole('button', { name: en.wildberries }))
  expect(within(market).getAllByRole('listitem')).toHaveLength(7)
  const search = within(market).getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'Ozon' } })
  expect(within(market).getByRole('status').textContent).toBe(en.noMatches)
  fireEvent.change(search, { target: { value: ' promo codes ' } })
  fireEvent.click(within(market).getByRole('button', { name: 'View details for Pricing and promotion' }))
  const details = screen.getByRole('dialog', { name: 'Pricing and promotion' })
  expect(within(details).getByRole('button', { name: en['wb-promotion-and-pricing.example.1'] })).toBeTruthy()
  expect(within(details).getByRole('button', { name: en['wb-promotion-and-pricing.example.2'] })).toBeTruthy()
  fireEvent.click(within(details).getByRole('button', { name: en.close }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(use).toHaveBeenCalledTimes(0)
})

it('shows pending and conflict feedback while opening a marketplace skill', async () => {
  const outcome = Promise.withResolvers<Awaited<ReturnType<SkillMarketPageProps['onUseSkill']>>>()
  const use = vi.fn<SkillMarketPageProps['onUseSkill']>().mockReturnValueOnce(outcome.promise)
    .mockResolvedValueOnce('opened')
  const market = showMarket(use)
  const useButton = within(market).getByRole<HTMLButtonElement>('button', { name: 'Use Ozon cross-border seller rules' })
  fireEvent.click(useButton)
  expect(within(market).getByRole('status').textContent).toBe(en.opening)
  expect(useButton.disabled).toBe(true)
  await act(async () => { outcome.resolve('shadowed') })
  expect(within(market).getByRole('alert').textContent).toBe(en.shadowed)
  await act(async () => { fireEvent.click(useButton) })
  expect(within(market).queryByRole('alert')).toBeNull()
  expect(use).toHaveBeenCalledWith({ id: 'ozon-crossborder', platform: 'ozon' }, undefined)
})

it('passes the selected question and keeps the details open when the skill is unavailable', async () => {
  const outcome = Promise.withResolvers<Awaited<ReturnType<SkillMarketPageProps['onUseSkill']>>>()
  const use = vi.fn<SkillMarketPageProps['onUseSkill']>().mockReturnValueOnce(outcome.promise)
    .mockResolvedValueOnce('superseded')
  const market = showMarket(use)
  fireEvent.click(within(market).getByRole('button', { name: 'View details for Pricing and promotion' }))
  const details = within(screen.getByRole('dialog'))
  const question = en['wb-promotion-and-pricing.example.2']
  const example = details.getByRole<HTMLButtonElement>('button', { name: question })
  fireEvent.click(example)
  expect(use).toHaveBeenCalledExactlyOnceWith({ id: 'wb-promotion-and-pricing', platform: 'wildberries' }, question)
  expect(details.getByRole('status').textContent).toBe(en.opening)
  expect(example.disabled).toBe(true)
  expect(details.getByRole<HTMLButtonElement>('button', { name: en['wb-promotion-and-pricing.example.1'] }).disabled).toBe(true)
  expect(details.getByRole<HTMLButtonElement>('button', { name: en.use }).disabled).toBe(true)
  await act(async () => { outcome.resolve('unavailable') })
  expect(details.getByRole('alert').textContent).toBe(en.unavailable)
  expect(example.disabled).toBe(false)

  fireEvent.click(details.getByRole('button', { name: en.close }))
  fireEvent.click(within(market).getByRole('button', { name: 'View details for Ozon cross-border seller rules' }))
  const other = within(screen.getByRole('dialog'))
  expect(other.queryByRole('alert')).toBeNull()
  await act(async () => { fireEvent.click(other.getByRole('button', { name: en.use })) })
  expect(use).toHaveBeenLastCalledWith({ id: 'ozon-crossborder', platform: 'ozon' }, undefined)
  expect(other.queryByRole('alert')).toBeNull()
})

it('renders a decorative sidebar icon', () => {
  const { container } = render(<SkillMarketIcon size={16} />)
  expect(container.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
})
