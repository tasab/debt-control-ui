import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronRight,
  Coins,
  History,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Snowflake,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { UserShareDialog } from '@/pages/wallet/ShareBalance'
import { MovesList } from '@/pages/wallet/TransactionList'
import { Amount } from '@/components/money/Amount'
import { Flag, CurrencyCode } from '@/components/money/Flag'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { AmountInput } from '@/components/money/AmountInput'
import { EmptyState, ErrorState, RowsSkeleton } from '@/components/layout/states'
import { FieldError } from '@/pages/auth/Login'
import { useConfirm } from '@/components/layout/Confirm'
import { formatAmount } from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  useAdjustBalance,
  useAdminAdjustments,
  useAdminUserTransactions,
  useAdminUsers,
  useCreatePerson,
  useDeleteUser,
  useExponents,
} from '@/lib/hooks'
import { withFlag } from '@/lib/currency'

/**
 * Облік людей: у кого скільки грошей.
 *
 * Баланс не поле, а сума незмінного журналу, тому кожна правка — це звичайне
 * збалансоване проведення проти `external` (як поповнення). Наслідок, який
 * видно тут: у користувача правка з’являється у виписці, а не змінює число
 * нишком. Заморожені кошти не редагуються — вони належать відкритій заявці.
 */
const MODES = {
  set: {
    title: 'Встановити баланс',
    field: 'Новий баланс',
    verb: 'Стане',
    submit: 'Підтвердити',
  },
  credit: {
    title: 'Додати до балансу',
    field: 'Скільки додати',
    verb: 'Стане',
    submit: 'Додати',
  },
  debit: {
    title: 'Зняти з балансу',
    field: 'Скільки зняти',
    verb: 'Стане',
    submit: 'Зняти',
  },
}

const balanceRows = (user) =>
  (user.wallets ?? []).map(({ currency, available, held }) => ({ currency, available, held }))

/**
 * Показувати нулі немає сенсу: у людини активних валют одна-дві, а список
 * усіх — це вісім рядків, серед яких треба знайти потрібний. Але додати
 * валюту комусь треба саме тоді, коли її ще немає, тож порожній рядок
 * з'являється на вимогу.
 */
const visibleRows = (user, shown = []) =>
  balanceRows(user).filter(
    (row) => row.available !== '0' || row.held !== '0' || shown.includes(row.currency),
  )

export default function Admin() {
  const [search, setSearch] = useState('')
  const users = useAdminUsers(search)
  // Розгорнута людина — одна: відкритих карток більше однієї не буває, бо
  // правлять завжди чийсь один рахунок.
  const [openId, setOpenId] = useState(null)
  // Валюти з нулем, які адмін попросив показати, — по набору на людину.
  // Живуть у пам'яті сторінки: це не налаштування, а «зараз мені треба».
  const [shown, setShown] = useState({})
  // Чию валюту зараз редагуємо і якою дією — null, поки діалог
  // закритий.
  const [editing, setEditing] = useState<{
    user: any
    wallet: any
    mode: string
  } | null>(null)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Users className="size-5 text-primary" aria-hidden />
          Люди
        </h1>
        <p className="text-sm text-muted-foreground">
          У кого скільки грошей. Кожна зміна записується в історію людини з датою й причиною.
        </p>
        {/* Курси живуть на своїй сторінці: їх правлять раз на день, а сюди
            заходять щоразу, коли треба знайти чийсь рахунок. */}
        <div className="flex flex-wrap gap-2 pt-2">
          <AddPersonDialog
            onCreated={(person) => {
              // Одразу до справи: картка нової людини розгорнута, і гривня в
              // ній уже є, тож лишається натиснути «Додати».
              setSearch('')
              setOpenId(person.id)
              setShown((current) => ({ ...current, [person.id]: ['UAH'] }))
            }}
          />
          <Button asChild variant="outline" size="sm">
            <Link to="/rates">
              <Coins className="size-3.5" aria-hidden />
              Курси валют
            </Link>
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          className="pl-9"
          placeholder="Пошук за ім’ям або поштою"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {users.isLoading && <RowsSkeleton rows={4} />}
      {users.isError && <ErrorState error={users.error} onRetry={users.refetch} />}
      {users.data?.items?.length === 0 && (
        <EmptyState
          icon={Search}
          title="Нікого не знайдено"
          description="Спробуйте інший запит — пошук іде за ім’ям і поштою."
        />
      )}

      {/* Список людей — акордеон: на екран їх десятки, і розгорнуті
          баланси всіх одразу перетворювали сторінку на кілометр рядків, серед
          яких і треба було шукати потрібний. Коли пошук лишив одного — він
          розгорнутий сам: іншого кандидата все одно немає. */}
      <div className="space-y-3">
        {users.data?.items?.map((user) => {
          const items = users.data.items
          const open = openId ? openId === user.id : items.length === 1
          // Згорнута картка — це сам рядок: відступ під ним читався б як
          // порожній блок, у якому щось мало бути.

          return (
            <Card key={user.id} className={cn(!open && 'py-4')}>
              <CardHeader className={cn(open && 'pb-3')}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <button
                    type="button"
                    className="tap -m-1 flex min-w-0 flex-1 items-start gap-2 rounded-md p-1 text-left"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? '' : user.id)}
                  >
                    <ChevronRight
                      className={cn(
                        'mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform',
                        open && 'rotate-90',
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <CardTitle className="truncate text-base">{user.displayName}</CardTitle>
                      <CardDescription className="truncate">{user.email ?? 'без входу'}</CardDescription>
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {user.isAdmin && <Badge variant="secondary">адмін</Badge>}
                    <UserHistoryDialog user={user} />
                    <UserShareDialog user={user} />
                    <DeleteUserButton user={user} />
                  </div>
                </div>
              </CardHeader>

              {open && (
                <CardContent>
                  <ul className="divide-y">
                    {visibleRows(user, shown[user.id]).map((row) => (
                      <li
                        key={row.currency}
                        className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                      >
                        <CurrencyCode
                          code={row.currency}
                          className="min-w-12 font-mono text-sm text-muted-foreground"
                        />
                        <div className="flex flex-1 flex-wrap items-center justify-end gap-x-6 gap-y-1">
                          <Amount value={row.available} currency={row.currency} />
                          {BigInt(row.held) > 0n && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Snowflake className="size-3.5" aria-hidden />
                              заморожено{' '}
                              <Amount
                                value={row.held}
                                currency={row.currency}
                                size="sm"
                                showCurrency={false}
                              />
                            </span>
                          )}
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditing({ user, wallet: row, mode: 'set' })}
                            >
                              <SlidersHorizontal className="size-3.5" aria-hidden />
                              Змінити
                            </Button>
                            {/* Напрям руху грошей видно ще до натискання: додати —
                            зелене, зняти — червоне, як і самі суми в списках. */}
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-success/40 text-success hover:bg-success/10 hover:text-success"
                              onClick={() =>
                                setEditing({ user, wallet: row, mode: 'credit' })
                              }
                            >
                              <Plus className="size-3.5" aria-hidden />
                              Додати
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() =>
                                setEditing({ user, wallet: row, mode: 'debit' })
                              }
                            >
                              <Minus className="size-3.5" aria-hidden />
                              Зняти
                            </Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <AddCurrency
                    hidden={balanceRows(user)
                      .filter((row) => row.available === '0' && row.held === '0')
                      .map((row) => row.currency)
                      .filter((code) => !(shown[user.id] ?? []).includes(code))}
                    onPick={(code) =>
                      setShown((current) => ({
                        ...current,
                        [user.id]: [...(current[user.id] ?? []), code],
                      }))
                    }
                  />
                </CardContent>
              )}
            </Card>
          )
        })}
      </div>

      {editing && (
        <AdjustDialog
          key={`${editing.user.id}:${editing.wallet.currency}:${editing.mode}`}
          user={editing.user}
          wallet={editing.wallet}
          mode={editing.mode}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

/** Нова людина в обліку: досить імені, реєструватися їй не треба. */
function AddPersonDialog({ onCreated }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const create = useCreatePerson()

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    try {
      const person = await create.mutateAsync({ displayName: name.trim() })
      setOpen(false)
      onCreated(person)
    } catch (err) {
      setError(err.fields?.displayName ?? err.message)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setName('')
        setError(null)
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlus className="size-3.5" aria-hidden />
          Додати людину
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Додати людину</DialogTitle>
          <DialogDescription>Досить імені — реєструватися людині не треба.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="person-name">Ім’я</Label>
            <Input
              id="person-name"
              placeholder="Іван Петренко"
              autoComplete="off"
              maxLength={80}
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <FieldError message={error} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending || name.trim().length < 2}>
              {create.isPending ? 'Додаємо…' : 'Додати'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Додати валюту, якої в людини ще немає.
 *
 * Рахунок не створюється — він з'явиться сам разом із першою проводкою.
 * Тут лише показується порожній рядок, щоб було куди натиснути «Додати».
 */
function AddCurrency({ hidden, onPick }) {
  if (hidden.length === 0) return null

  return (
    <Select value="" onValueChange={onPick}>
      <SelectTrigger
        className="mt-2 h-8 w-auto gap-1.5 border-dashed text-xs text-muted-foreground"
        aria-label="Показати ще валюту"
      >
        <Plus className="size-3.5" aria-hidden />
        Валюта
      </SelectTrigger>
      <SelectContent>
        {hidden.map((code) => (
          <SelectItem key={code} value={code}>
            <Flag code={code} />
            <span className="font-medium">{code}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Виписка людини.
 *
 * Питання, з яким сюди заходять: звідки в людини ця сума — сама записала,
 * провів адмін, прийшло переказом. Тому це вся стрічка, а не самі лише
 * коригування; вигляд у неї той самий, що й у власній історії користувача.
 *
 * Запит іде лише коли вікно відкрили: інакше сторінка адміна тягнула б
 * виписку кожного одразу після завантаження.
 */
function UserHistoryDialog({ user }) {
  const [open, setOpen] = useState(false)
  const history = useAdminUserTransactions(user.id, open)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground"
          aria-label={`Історія ${user.displayName}`}
        >
          <History className="size-4" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Історія · {user.displayName}</DialogTitle>
          <DialogDescription>
            Що надходило й що списувалося: власні записи, коригування адміністратора, перекази.
          </DialogDescription>
        </DialogHeader>

        {history.isLoading && <RowsSkeleton rows={4} />}
        {history.isError && <ErrorState error={history.error} onRetry={history.refetch} />}
        {history.data && <MovesList items={history.data.items} />}
      </DialogContent>
    </Dialog>
  )
}

/**
 * Видалення користувача.
 *
 * Сервер відмовить, якщо за людиною лишилися гроші, — і тут це
 * сказано наперед, щоб вікно не пропонувало того, чого не станеться.
 */
function DeleteUserButton({ user }) {
  const remove = useDeleteUser()
  const confirm = useConfirm()
  const exponents = useExponents()

  const money = (amount, currency) =>
    `${formatAmount(amount, { exponent: exponents[currency] ?? 2 })} ${withFlag(currency)}`

  // Усе, що зникне разом із людиною. Модалка називає це поіменно — списувати
  // гроші наосліп не можна.
  const losses = (user.wallets ?? [])
    .filter((wallet) => wallet.available !== '0')
    .map((wallet) => money(wallet.available, wallet.currency))

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-7 text-muted-foreground hover:text-destructive"
      aria-label={`Видалити ${user.displayName}`}
      disabled={remove.isPending}
      onClick={async () => {
        const ok = await confirm({
          title: `Видалити «${user.displayName}»?`,
          description:
            losses.length > 0
              ? `Буде списано: ${losses.join(', ')}. Скасувати це можна лише вручну через журнал.`
              : 'Людина зникне зі списків і не зможе увійти, активні сесії обірвуться. Проводки в журналі залишаться.',
          confirmLabel: losses.length > 0 ? 'Списати й видалити' : 'Видалити',
          destructive: true,
        })
        if (ok) remove.mutate({ id: user.id, force: losses.length > 0 })
      }}
    >
      <Trash2 className="size-4" aria-hidden />
    </Button>
  )
}

/**
 * Правка балансу людини.
 *
 * Дію задає кнопка, якою вікно відкрили: «Змінити» каже «має бути стільки»,
 * «Додати» й «Зняти» — «на стільки більше чи менше». Вибирати її ще раз
 * усередині нема з чого.
 */
function AdjustDialog({ user, wallet, mode, onClose }) {
  const adjust = useAdjustBalance()
  const history = useAdminAdjustments(user.id)
  // Поле починається порожнім: підставлений баланс читався як уже введена
  // сума, і робота починалася зі стирання чужих нулів.
  const [amount, setAmount] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)

  const before = BigInt(wallet.available)
  const entered = amount ? BigInt(amount) : 0n
  const after = !amount
    ? before
    : mode === 'set'
      ? entered
      : mode === 'credit'
        ? before + entered
        : before - entered
  const belowZero = after < 0n
  const unchanged = after === before

  const submit = async (event) => {
    event.preventDefault()
    setError(null)
    try {
      await adjust.mutateAsync({
        id: user.id,
        body: {
          currency: wallet.currency,
          mode,
          amount: amount || '0',
          comment,
        },
        key: crypto.randomUUID(),
      })
      onClose()
    } catch (err) {
      // Тут немає react-hook-form, тож показуємо те поле, на яке лаявся сервер.
      setError(err.fields ? Object.values(err.fields)[0] : err.message)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {MODES[mode].title}
            <span className="ml-2 font-normal text-muted-foreground">
              {user.displayName} · <CurrencyCode code={wallet.currency} />
            </span>
          </DialogTitle>
          <DialogDescription>
            Зараз: <Amount value={wallet.available} currency={wallet.currency} size="sm" />
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="adjust-amount">{MODES[mode].field}</Label>
            <AmountInput
              id="adjust-amount"
              currency={wallet.currency}
              value={amount}
              onChange={(value) => setAmount(value ?? '')}
              max={mode === 'debit' ? wallet.available : undefined}
              onMax={mode === 'debit' ? (value) => setAmount(value) : undefined}
              error={belowZero ? 'Баланс не може стати від’ємним' : undefined}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adjust-comment">Причина</Label>
            <Textarea
              id="adjust-comment"
              rows={2}
              placeholder="Позичив до зарплати"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Залишиться в історії — її побачить і сама людина.
            </p>
          </div>

          <div className="rounded-lg border p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Було</span>
              <Amount value={wallet.available} currency={wallet.currency} />
            </div>
            <div className="mt-2 flex justify-between font-medium">
              <span>{MODES[mode].verb}</span>
              <Amount
                value={(after < 0n ? 0n : after).toString()}
                currency={wallet.currency}
                colored
              />
            </div>
          </div>

          <FieldError message={error} />

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Скасувати
            </Button>
            <Button
              type="submit"
              // Колір кнопки той самий, що й у рядку списку, — щоб у вікні не
              // доводилося перечитувати, яку саме дію підтверджуєш.
              variant={mode === 'debit' ? 'destructive' : 'default'}
              className={
                mode === 'credit'
                  ? 'bg-success text-success-foreground hover:bg-success/90'
                  : undefined
              }
              disabled={
                adjust.isPending || !amount || belowZero || unchanged || comment.trim().length < 3
              }
            >
              {adjust.isPending ? 'Проводимо…' : MODES[mode].submit}
            </Button>
          </DialogFooter>
        </form>

        {history.data?.items?.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Останні коригування</p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {history.data.items.slice(0, 5).map((row) => (
                  <li key={row.id} className="flex justify-between gap-3">
                    <span className="truncate">
                      {new Date(row.createdAt).toLocaleDateString('uk-UA')} · {row.actor ?? '—'}
                      {row.comment ? ` · ${row.comment}` : ''}
                    </span>
                    {row.before !== null && row.after !== null && (
                      <span className="flex shrink-0 items-center gap-1">
                        <Amount
                          value={row.before}
                          currency={row.currency}
                          size="sm"
                          showCurrency={false}
                        />
                        →
                        <Amount value={row.after} currency={row.currency} size="sm" />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
