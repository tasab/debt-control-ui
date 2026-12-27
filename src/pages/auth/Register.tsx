import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'
import { registerSchema } from '@/lib/schema/forms'
import { applyServerErrors } from '@/lib/formErrors'
import { FieldError } from './Login.tsx'

export default function Register() {
  const { register: registerUser } = useAuth()
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', displayName: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await registerUser.mutateAsync(values)
    } catch (error) {
      applyServerErrors(form, error)
    }
  })

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-lg items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Реєстрація</CardTitle>
          <CardDescription>Облік грошей з повною історією.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <div className="space-y-2">
              <Label htmlFor="displayName">Ім’я</Label>
              <Input
                id="displayName"
                placeholder="Іван Петренко"
                autoComplete="name"
                {...form.register('displayName')}
              />
              <FieldError message={form.formState.errors.displayName?.message} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Пошта</Label>
              <Input
                id="email"
                type="email"
                placeholder="ivan@example.com"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                {...form.register('email')}
              />
              <FieldError message={form.formState.errors.email?.message} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Пароль</Label>
              <Input
                id="password"
                type="password"
                placeholder="Щонайменше 8 символів"
                autoComplete="new-password"
                {...form.register('password')}
              />
              <FieldError message={form.formState.errors.password?.message} />
            </div>

            <FieldError message={form.formState.errors.root?.message} />

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? 'Створюємо…' : 'Створити акаунт'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Уже маєте акаунт?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Увійти
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
