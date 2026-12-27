import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { AmountBlock } from '@/components/money/Amount'
import { BalanceChart } from '@/components/money/BalanceChart'
import { useAuth } from '@/lib/auth'
import { useSummary } from '@/lib/hooks'

export default function Profile() {
  const { user, logout } = useAuth()
  const summary = useSummary()

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <span
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xl font-semibold text-primary"
          aria-hidden
        >
          {user?.displayName?.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
            {user?.displayName}
          </h1>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
        </div>
      </div>

      {summary.data && (
        <Card>
          <CardContent className="px-4 py-5">
            <AmountBlock
              label="Усього"
              value={summary.data.netWorth}
              currency={summary.data.baseCurrency}
            />
          </CardContent>
        </Card>
      )}

      <BalanceChart title="Динаміка балансу" defaultRange="90" />

      {/* Вихід продубльовано тут, а не лише в меню шапки: на телефоні його
          шукають у профілі — там, де він є в кожному іншому додатку. */}
      <Button
        variant="outline"
        size="lg"
        className="w-full text-destructive sm:w-auto"
        onClick={() => logout.mutate()}
      >
        <LogOut className="size-4" aria-hidden />
        Вийти з акаунта
      </Button>
    </div>
  )
}
