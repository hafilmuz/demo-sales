export const CATEGORIES = [
  'Rice',
  'Juice',
  'Biscuits'
]

export const STOCK_UNITS = [
  'kg',
  'g',
  'mg',
  'litre',
  'ml',
  'packet',
  'piece',
  'dozen',
]

const UNIT_GROUP = {
  kg: 'weight',
  g: 'weight',
  mg: 'weight',
  litre: 'volume',
  ml: 'volume',
  piece: 'count',
  dozen: 'count',
  packet: 'packet',
}

export const FACTOR = {
  kg: 1000,
  g: 1,
  mg: 0.001,
  litre: 1000,
  ml: 1,
  piece: 1,
  dozen: 12,
  packet: 1,
}

export function getUnitGroup(unit) {
  return UNIT_GROUP[unit] || 'count'
}

export function unitsFor(unit) {
  const group = getUnitGroup(unit)
  return Object.keys(UNIT_GROUP).filter((u) => UNIT_GROUP[u] === group)
}

export function toBase(qty, unit) {
  return Number(qty || 0) * (FACTOR[unit] || 1)
}

export function fromBase(baseQty, unit) {
  return Number(baseQty || 0) / (FACTOR[unit] || 1)
}

export function formatQty(n) {
  return Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })
}

export function formatMoney(n) {
  return (
    '₹' +
    Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  )
}