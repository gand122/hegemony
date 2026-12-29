import { countries, type CountryId } from '../../data/countries'
import { baseReceipts } from '../treasury'
import type { Report } from '../model'
import { outlay, revenue, type Budget, type Economy } from './model'
import { bounded, references } from './scenario'

import type { Domestic } from '../politics/model'
import { applyDomesticBudget } from '../politics/links'
export function debtLimit(id: CountryId, e: Economy) {
  return (e.bondBase ?? 0) + Math.floor(countries[id].gdp * 0.6)
}
export function debtService(e: Economy) {
  const inherited = Math.min(e.debt, e.bondBase ?? 0)
  return Math.ceil((inherited * 5 + (e.debt - inherited) * 30) / 10000)
}
export function planBudget(
  id: CountryId,
  e: Economy,
  seed: string,
  turn: number,
  domestic: Domestic
): BudgetPlan {
  const c = countries[id],
    r = references[id],
    p = e.policy
  const base = baseReceipts(seed, turn, id)
  const wageBase = Math.floor(base * 0.6),
    profitBase = Math.floor(base * 0.32)
  const price = e.cpi / 10000
  const privateIndex = Math.max(
    0,
    (e.outputIndex * r.value - e.publicIndex * r.publicValue) / (r.value - r.publicValue) / 10000
  )
  const wages = Math.round(
    wageBase * (p.incomeTax / 20) * (e.gdp / c.gdp) * ((10000 - e.unemployment) / 9400) * price
  )
  const profitPool = Math.round(profitBase * 5 * privateIndex * price)
  const profits = Math.round((profitPool * p.businessTax) / 100)
  const dividends = Math.round((base - wageBase - profitBase) * (e.publicIndex / 10000) * price)
  const operating = Math.round((c.monthlyExpenses * p.spending) / 100)
  const interest = debtService(e)
  const credit = Math.max(0, debtLimit(id, e) - e.debt)
  const available = e.treasury + wages + profits + dividends
  if (!Number.isSafeInteger(available) || !Number.isSafeInteger(available + credit))
    throw new RangeError('RESOURCE_OVERFLOW')
  const ceiling = Math.min(available + credit, operating + interest)
  const fundedInterest = Math.min(interest, ceiling)
  const funded = ceiling - fundedInterest
  const industry = Math.floor((funded * p.industryShare) / 100)
  const infrastructure = Math.floor((funded * p.infrastructureShare) / 100)
  const b: Budget = {
    wages,
    profits,
    dividends,
    services: funded - industry - infrastructure,
    interest: fundedInterest,
    industryUpkeep: 0,
    infrastructureUpkeep: 0,
    industryWorks: 0,
    infrastructureWorks: 0,
    refunds: 0,
    borrowed: 0,
    repaid: 0,
    openingDebt: e.debt,
    openingCash: e.treasury,
    planned: operating + interest,
  }
  const plan = { b, industry, infrastructure, retained: Math.floor((profitPool - profits) * 0.1) }
  applyDomesticBudget(domestic, plan)
  return plan
}
export interface BudgetPlan {
  b: Budget
  industry: number
  infrastructure: number
  retained: number
}
export function closeBudget(id: CountryId, e: Economy, plan: BudgetPlan, turn: number): Report {
  const b = plan.b,
    c = countries[id]
  // Казначейство платит за исполненные этапы и регламентное обслуживание.
  b.industryUpkeep = Math.min(plan.industry - b.industryWorks, Math.floor(c.monthlyExpenses * 0.15))
  b.infrastructureUpkeep = Math.min(
    plan.infrastructure - b.infrastructureWorks,
    Math.floor(c.monthlyExpenses * 0.1)
  )
  const income = revenue(b)
  const surplus = income - outlay(b)
  b.borrowed = Math.max(0, -surplus - e.treasury)
  b.repaid = Math.min(e.debt, Math.floor(Math.max(0, surplus) / 2))
  const reserveLimit = Math.max(c.initialTreasury * 3, Math.round(c.gdp / 4))
  b.refunds = bounded(
    e.treasury + surplus - b.repaid - reserveLimit,
    0,
    Math.max(0, surplus - b.repaid)
  )
  e.treasury += income - outlay(b) + b.borrowed - b.repaid
  e.debt += b.borrowed - b.repaid
  e.privateCapital = Math.min(c.monthlyExpenses * 3, e.privateCapital + plan.retained)
  e.budget = b
  return {
    turn,
    opening: b.openingCash,
    income,
    spent: outlay(b),
    closing: e.treasury,
    ...(b.borrowed ? { borrowed: b.borrowed } : {}),
    ...(b.repaid ? { repaid: b.repaid } : {}),
  }
}
