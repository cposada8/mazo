/** Creating an account (Phase 116): Clerk's sign-up, behind the door's «Regístrate». */

import { SignUp } from '@clerk/nextjs'

export const metadata = { title: 'Crear cuenta · Mazo' }

export default function PaginaDeRegistro() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Mazo</h1>
      <SignUp routing="path" path="/registro" signInUrl="/entrar" forceRedirectUrl="/" />
    </main>
  )
}
