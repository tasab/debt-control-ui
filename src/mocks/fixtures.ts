/**
 * Fixtures written strictly against SERVER_PLAN §2 — the contract, not the
 * running server. If the real API disagrees with these, the contract document
 * is what gets fixed first (CLIENT_PLAN §2).
 */

export const currencies = [
  { code: 'UAH', name: 'Гривня', exponent: 2, isActive: true, isBase: true },
  { code: 'USD', name: 'Долар США', exponent: 2, isActive: true, isBase: false },
  { code: 'EUR', name: 'Євро', exponent: 2, isActive: true, isBase: false },
]

export const me = {
  id: 'usr_oleksa',
  email: 'oleksa@debt.local',
  displayName: 'Олекса Коваль',
  isAdmin: false,
}

export const wallets = [
  { currency: 'UAH', available: '48750000', held: '10000000', total: '58750000' },
  { currency: 'USD', available: '243900', held: '0', total: '243900' },
  { currency: 'EUR', available: '0', held: '0', total: '0' },
]

// Адмінський список людей: усі валюти, включно з тими, що на нулі.
export const adminUsers = {
  items: [
    {
      id: 'usr_oleksa',
      email: 'oleksa@debt.local',
      displayName: 'Олекса Коваль',
      isAdmin: false,
      wallets: [
        { currency: 'UAH', available: '48750000', held: '10000000', total: '58750000' },
        { currency: 'USD', available: '243900', held: '0', total: '243900' },
        { currency: 'EUR', available: '0', held: '0', total: '0' },
      ],
    },
    {
      id: 'usr_maria',
      email: 'maria@debt.local',
      displayName: 'Марія Шевчук',
      isAdmin: false,
      wallets: [
        { currency: 'UAH', available: '1200000', held: '0', total: '1200000' },
        { currency: 'USD', available: '0', held: '0', total: '0' },
        { currency: 'EUR', available: '0', held: '0', total: '0' },
      ],
    },
  ],
}

export const adminAdjustments = {
  items: [
    {
      id: 'txn_adj_1',
      type: 'adjustment',
      currency: 'UAH',
      before: '48000000',
      after: '48750000',
      comment: 'звірка з банківською випискою',
      actor: 'Адміністратор',
      createdAt: '2026-07-24T10:00:00Z',
    },
  ],
}

export const transactions = {
  items: [
    {
      id: 'led_1',
      transactionId: 'txn_1',
      type: 'transfer_out',
      currency: 'UAH',
      amount: '-100500',
      comment: 'за оренду',
      counterparty: { id: 'usr_maria', name: 'Марія' },
      createdAt: '2026-07-24T10:15:00Z',
    },
    {
      id: 'led_2',
      transactionId: 'txn_2',
      type: 'funding_hold',
      currency: 'UAH',
      amount: '-10000000',
      comment: 'заморожено під заявку',
      counterparty: null,
      createdAt: '2026-07-23T09:00:00Z',
    },
    {
      id: 'led_3',
      transactionId: 'txn_3',
      type: 'topup',
      currency: 'UAH',
      amount: '50000000',
      comment: 'поповнення',
      counterparty: null,
      createdAt: '2026-07-20T08:00:00Z',
    },
  ],
  nextCursor: null,
}

export const rates = [
  { code: 'USD', bid: '41.200000', sell: '42.100000', observedAt: '2026-07-25T09:00:00Z', isStale: false },
  { code: 'EUR', bid: '44.600000', sell: '45.600000', observedAt: '2026-07-25T09:00:00Z', isStale: true },
]

export const summary = {
  baseCurrency: 'UAH',
  netWorth: '68750000',
}
