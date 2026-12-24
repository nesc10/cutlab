import type { Food } from './produce.ts'

export const routeModes = ['自动演示', '分步教学', '自由观察'] as const
export type RouteMode = (typeof routeModes)[number]

const modeKeys: Record<string, RouteMode> = {
  auto: '自动演示',
  step: '分步教学',
  observe: '自由观察',
}

export type RouteState = {
  food: Food
  cut: string
  lab: boolean
  mode: RouteMode
}

export function parseRoute(search: string, foods: Food[]): RouteState {
  const params = new URLSearchParams(search)
  const foodId = params.get('food')
  const cutId = params.get('cut')
  const food = foods.find((f) => f.id === foodId) ?? foods[0]
  const cut = cutId && food.cuts.includes(cutId) ? cutId : food.cuts[0]
  const lab = params.get('lab') === '1'
  const mode = modeKeys[params.get('mode') ?? ''] ?? routeModes[0]
  return { food, cut, lab, mode }
}

export function formatRoute(food: Food, cut: string, lab: boolean, defaultFood: Food): string {
  const isDefault = food.id === defaultFood.id && cut === defaultFood.cuts[0] && !lab
  if (isDefault) return ''
  const params = new URLSearchParams()
  params.set('food', food.id)
  if (lab) params.set('lab', '1')
  else params.set('cut', cut)
  return '?' + params.toString()
}
