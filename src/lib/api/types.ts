/**
 * The wire contract, as types (SERVER_PLAN §2.3).
 *
 * The server owns this contract; these declarations mirror it so the client
 * breaks at compile time when it drifts, instead of at runtime on a money
 * screen. Amounts are `MoneyString` — a string of minor units — never `number`.
 */

/** "100500" = 1005.00 in a currency with exponent 2. */
export type MoneyString = string

/** ISO-8601 UTC. */
export type IsoDate = string

export interface Me {
  id: string
  email: string
  displayName: string
  isAdmin: boolean
}

export interface Currency {
  code: string
  name: string
  exponent: number
  isActive: boolean
  isBase: boolean
}

export interface Wallet {
  currency: string
  available: MoneyString
  held: MoneyString
  total: MoneyString
}

export type EntryType =
  | 'transfer_out'
  | 'transfer_in'
  | 'fx'
  | 'fee'
  | 'topup'
  | 'self_topup'
  | 'self_withdrawal'
  | 'funding_hold'
  | 'funding_release'
  | 'disbursement'
  | 'repayment_in'
  | 'repayment_out'
  | 'interest_accrued'
  | 'internal_in'
  | 'internal_out'
  | 'adjustment'
  // Старі записи з бізнес-частини, якої більше немає, — лише читання.
  | 'contribution_in'
  | 'contribution_out'
  | 'claim_in'
  | 'claim_out'
  | 'claim_closing'

export interface Counterparty {
  id: string
  name: string
}

export interface TransactionEntry {
  id: string
  transactionId: string
  type: EntryType
  currency: string
  amount: MoneyString
  held: boolean
  /** Старий запис: рух стався не в гаманці, а в колишньому вкладі. */
  invested: boolean
  comment: string | null
  counterparty: Counterparty | null
  createdAt: IsoDate
}

export interface Page<T> {
  items: T[]
  nextCursor: string | null
}

export interface TransactionDetail {
  id: string
  type: string
  createdAt: IsoDate
  meta: Record<string, string>
  legs: TransactionEntry[]
}

export interface UserSearchResult {
  id: string
  displayName: string
  hint: string
}

/** Людина в адмінському списку — з усіма валютами, включно з гривнею. */
export interface AdminParticipant {
  id: string
  /** null — записаний за іменем, без входу. */
  email: string | null
  displayName: string
  isAdmin: boolean
  wallets: Wallet[]
}

/** set — виставити баланс; credit — додати; debit — списати. */
export type AdjustMode = 'set' | 'credit' | 'debit'

export interface AdjustBalanceBody {
  currency: string
  mode: AdjustMode
  amount: MoneyString
  comment: string
}

export interface AdjustBalanceResult {
  transactionId: string
  before: MoneyString
  after: MoneyString
  delta: MoneyString
}

export interface AdminAdjustment {
  id: string
  type: 'adjustment' | 'topup'
  currency: string | null
  before: MoneyString | null
  after: MoneyString | null
  comment: string | null
  actor: string | null
  createdAt: IsoDate
}

export interface FeePreview {
  amount: MoneyString
  fee: MoneyString
  total: MoneyString
  received: MoneyString
  payer: 'sender' | 'recipient'
}

export interface Rate {
  code: string
  bid: string
  sell: string
  observedAt: IsoDate
  isStale: boolean
}

export interface FxQuote {
  quoteId: string
  from: string
  to: string
  amountFrom: MoneyString
  amountTo: MoneyString
  rate: string
  side: 'bid' | 'sell' | 'cross'
  expiresAt: IsoDate
}

export interface Summary {
  baseCurrency: string
  netWorth: MoneyString
}

export interface BalancePoint {
  date: string
  totalBase: MoneyString
  currencies: Record<string, MoneyString>
}

// ─── Request bodies ─────────────────────────────────────────────────────────

export interface TransferBody {
  toUserId: string
  currency: string
  amount: MoneyString
  comment?: string
}

export interface TransactionResult {
  transactionId: string
  replayed?: boolean
}
