import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import * as apis from '../api/index.ts'

// Query keys in one place: invalidating "everything money" after a mutation is
// then a single, greppable list rather than a guess at each call site.
export const keys = {
  me: ['me'],
  currencies: ['currencies'],
  wallets: ['wallets'],
  transactions: (filters) => ['transactions', filters],
  transaction: (id) => ['transaction', id],
  rates: ['fx', 'rates'],
  summary: ['stats', 'summary'],
  balanceHistory: (params) => ['stats', 'history', params],
  adminUsers: (query) => ['admin', 'users', query],
  adminAdjustments: (id) => ['admin', 'adjustments', id],
  shares: ['shares'],
  share: (token) => ['share', token],
  userShares: (id) => ['shares', 'user', id],
}

/** Anything that moved money invalidates all of it — cheap and never stale. */
const MONEY_KEYS = [['wallets'], ['transactions'], ['stats'], ['admin'], ['fx']]

// `invalidate` — для мутацій, які нічого не рухають у журналі (посилання на
// баланс): скидати весь грошовий кеш заради списку посилань немає сенсу, а
// лишити його несвіжим — тим паче.
function useMoneyMutation(fn, { success, onSuccess, invalidate, money = true } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, variables, context) => {
      if (money) {
        for (const key of MONEY_KEYS) queryClient.invalidateQueries({ queryKey: key })
      }
      for (const key of invalidate ?? []) queryClient.invalidateQueries({ queryKey: key })
      // `variables` передається так само, як у onSuccess: без нього повідомлення
      // не може залежати від того, що саме надсилали, а спроба це зробити
      // падала винятком уже після успішної проводки.
      if (success) {
        toast.success(typeof success === 'function' ? success(data, variables) : success)
      }
      onSuccess?.(data, variables, context)
    },
    onError: (error) => {
      // Field-level errors are rendered on the form; only the rest become toasts.
      if (!error.fields) toast.error(error.message)
    },
  })
}

// ─── Reference data ─────────────────────────────────────────────────────────

export const useCurrencies = () =>
  useQuery({
    queryKey: keys.currencies,
    queryFn: apis.wallets.currencies,
    staleTime: 60 * 60 * 1000, // currencies do not change during a session
  })

/** Exponent lookup, needed by every amount that gets rendered. */
export function useExponents() {
  const { data } = useCurrencies()
  return Object.fromEntries((data ?? []).map((c) => [c.code, c.exponent]))
}

/**
 * Перерахунок між валютами за середнім курсом — тим самим, яким сервер
 * оцінює підсумки.
 *
 * Клієнт нічого не проводить: це лише підказка «скільки це буде», щоб людина
 * бачила суму до того, як натисне. Остаточне число рахує сервер, і воно може
 * розійтися на копійку через округлення — тому в інтерфейсі воно стоїть із
 * «≈».
 *
 * Курси приходять рядками («44.500000») і котируються до базової валюти, а
 * сама вона в стрічці відсутня — її курс до себе дорівнює одиниці.
 */
export function useConverter() {
  const { data: rates = [] } = useRates()
  const { data: currencies = [] } = useCurrencies()
  const pivot = currencies.find((c) => c.isBase)?.code
  const exponents = Object.fromEntries(currencies.map((c) => [c.code, c.exponent]))
  const mid = new Map(rates.map((r) => [r.code, (Number(r.bid) + Number(r.sell)) / 2]))

  const rateOf = (code) => (code === pivot ? 1 : mid.get(code))

  return (amount, from, to) => {
    if (amount == null || amount === '') return null
    if (from === to) return amount
    const rateFrom = rateOf(from)
    const rateTo = rateOf(to)
    if (!rateFrom || !rateTo) return null
    const scale = 10 ** ((exponents[to] ?? 2) - (exponents[from] ?? 2))
    return String(Math.round((Number(amount) * rateFrom * scale) / rateTo))
  }
}

// ─── Wallet ─────────────────────────────────────────────────────────────────

export const useWallets = () => useQuery({ queryKey: keys.wallets, queryFn: apis.wallets.list })

export const useTransactions = (filters = {}) =>
  useInfiniteQuery({
    queryKey: keys.transactions(filters),
    queryFn: ({ pageParam }) => apis.wallets.transactions({ ...filters, cursor: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

export const useTransaction = (id) =>
  useQuery({ queryKey: keys.transaction(id), queryFn: () => apis.wallets.transaction(id), enabled: !!id })

export const useUserSearch = (query) =>
  useQuery({
    queryKey: ['users', query],
    queryFn: () => apis.auth.searchUsers(query),
    enabled: query.trim().length >= 2,
    staleTime: 30_000,
  })

/** Усі, кому можна переказати: той самий ендпоінт, але без запиту. */
export const useTransferRecipients = () =>
  useQuery({
    queryKey: ['users', ''],
    queryFn: () => apis.auth.searchUsers(''),
    staleTime: 30_000,
  })

export const useTransfer = () =>
  useMoneyMutation(({ body, key }) => apis.transfers.create(body, keyOption(key)), {
    success: 'Переказ виконано',
  })

/** Записати собі власні кошти — без адміністратора, у свій же гаманець. */
export const useTopUpSelf = () =>
  useMoneyMutation(({ body, key }) => apis.transfers.topUpSelf(body, keyOption(key)), {
    success: 'Записано',
  })

/** Зняти власні кошти з гаманця — дзеркало запису. */
export const useWithdrawSelf = () =>
  useMoneyMutation(({ body, key }) => apis.transfers.withdrawSelf(body, keyOption(key)), {
    success: 'Знято',
  })

// ─── FX ─────────────────────────────────────────────────────────────────────

export const useRates = () =>
  useQuery({
    queryKey: keys.rates,
    queryFn: apis.fx.rates,
    refetchInterval: 60_000,
  })

/** Власні курси обмінника. Перемагають стрічку й не старіють. */
export const useSetRate = () =>
  useMoneyMutation(apis.fx.setRate, { success: (data) => `Курс ${data.code} збережено` })

export const useQuote = () => useMutation({ mutationFn: apis.fx.quote })

export const useExecuteQuote = () =>
  useMoneyMutation(({ quoteId, key }) => apis.fx.execute({ quoteId }, keyOption(key)), {
    success: 'Конвертацію виконано',
  })

// ─── Stats ──────────────────────────────────────────────────────────────────

// Валюта показу — частина ключа, а `keys.summary` лишається префіксом:
// інвалідація після переказу чи обміну зачіпає підсумок у будь-якій валюті.
export const useSummary = (currency = null) =>
  useQuery({
    queryKey: [...keys.summary, currency],
    queryFn: () => apis.stats.summary(currency ? { in: currency } : undefined),
    placeholderData: (previous) => previous,
  })

export const useBalanceHistory = (params = {}) =>
  useQuery({ queryKey: keys.balanceHistory(params), queryFn: () => apis.stats.balanceHistory(params) })

// ─── Посилання на баланс ────────────────────────────────────────────────────

export const useShares = () => useQuery({ queryKey: keys.shares, queryFn: apis.shares.list })

export const useCreateShare = () =>
  useMoneyMutation(() => apis.shares.create(), {
    success: 'Посилання створено',
    money: false,
    invalidate: [keys.shares],
  })

export const useRevokeShare = () =>
  useMoneyMutation((id) => apis.shares.revoke(id), {
    success: 'Посилання відкликано',
    money: false,
    invalidate: [keys.shares],
  })

// ─── Те саме для чужого балансу, з адмінки ──────────────────────────────────

export const useUserShares = (userId, enabled = true) =>
  useQuery({
    queryKey: keys.userShares(userId),
    queryFn: () => apis.shares.listFor(userId),
    enabled: !!userId && enabled,
  })

export const useCreateUserShare = (userId) =>
  useMoneyMutation(() => apis.shares.createFor(userId), {
    success: 'Посилання створено',
    money: false,
    invalidate: [keys.userShares(userId)],
  })

export const useRevokeUserShare = (userId) =>
  useMoneyMutation((id) => apis.shares.revokeFor(userId, id), {
    success: 'Посилання відкликано',
    money: false,
    invalidate: [keys.userShares(userId)],
  })

/**
 * Сторінка за посиланням. Без ретраїв: недійсний токен недійсний остаточно, і
 * три спроби поспіль лише затягують показ пояснення.
 */
export const useSharedBalance = (token) =>
  useQuery({
    queryKey: keys.share(token),
    queryFn: () => apis.shares.view(token),
    enabled: !!token,
    retry: false,
  })

// ─── Admin ──────────────────────────────────────────────────────────────────

/** М'яке видалення: людина зникає зі списків, проводки лишаються. */
export const useDeleteUser = () =>
  useMoneyMutation(({ id, force }) => apis.admin.deleteUser(id, force), {
    success: (data) =>
      data.writtenOff?.length > 0
        ? 'Користувача видалено, залишки списано'
        : 'Користувача видалено',
  })

/** Записати людину за іменем — акаунт їй для цього не потрібен. */
export const useCreatePerson = () =>
  useMoneyMutation(apis.admin.createPerson, {
    success: (data) => `${data.displayName} — у списку`,
  })

export const useAdminUsers = (query = '') =>
  useQuery({ queryKey: keys.adminUsers(query), queryFn: () => apis.admin.users({ q: query, limit: 200 }) })

export const useAdminAdjustments = (id) =>
  useQuery({
    queryKey: keys.adminAdjustments(id),
    queryFn: () => apis.admin.adjustments(id),
    enabled: !!id,
  })

/** Виписка людини в адмінці — запит іде лише коли її відкрили. */
export const useAdminUserTransactions = (id, enabled) =>
  useQuery({
    queryKey: ['admin', 'users', id, 'transactions'],
    queryFn: () => apis.admin.transactions(id),
    enabled: Boolean(id) && enabled,
  })

export const useAdjustBalance = () =>
  useMoneyMutation(({ id, body, key }) => apis.admin.adjust(id, body, keyOption(key)), {
    success: 'Баланс змінено',
  })

const keyOption = (key) => (key ? { headers: { 'idempotency-key': key } } : undefined)
