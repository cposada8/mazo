/**
 * The door (Phase 116): a name to enter as a guest, or Clerk's sign-in. The
 * catch-all lets Clerk own its steps (/entrar/factor-one…). `volver` is where
 * the visitor was going; they land there once in.
 */

import { SignIn } from '@clerk/nextjs'
import { redirect } from 'next/navigation'
import { quienSoy } from '@/lib/server/quien'
import { EntradaDeInvitado } from './invitado'

export const metadata = { title: 'Entrar · Mazo' }

/** Only a path on this site: never `//elsewhere` nor a full URL. */
function destino(volver: string | string[] | undefined): string {
  const valor = Array.isArray(volver) ? volver[0] : volver
  return valor && valor.startsWith('/') && !valor.startsWith('//') ? valor : '/'
}

export default async function PaginaDeEntrada({ searchParams }: PageProps<'/entrar/[[...entrar]]'>) {
  const volver = destino((await searchParams).volver)
  // A guest may still come here to sign in (for their statistics, Phase
  // 119); only someone already signed in has nothing to do here.
  const quien = await quienSoy()
  if (quien?.tipo === 'usuario') redirect(volver)

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-8 px-6 py-10">
      <header className="flex flex-col items-center gap-2 text-center">
        <h1 className="titulo text-6xl" translate="no">Mazo</h1>
        <p className="text-muted-foreground max-w-[32ch]">
          Juegos de mesa para jugar entre amigos, cada uno desde su teléfono.
        </p>
      </header>

      {quien ? (
        <p className="text-muted-foreground text-center text-sm">
          Entraste como invitado, <span className="text-foreground font-medium">{quien.nombre}</span>. Con una
          cuenta se guardan tus estadísticas.
        </p>
      ) : (
        <>
          <EntradaDeInvitado volver={volver} />
          <div className="text-muted-foreground flex w-full items-center gap-3 text-xs">
            <span className="bg-border h-px flex-1" />o, con tu cuenta<span className="bg-border h-px flex-1" />
          </div>
        </>
      )}

      <SignIn
        routing="path"
        path="/entrar"
        signUpUrl="/registro"
        forceRedirectUrl={volver}
        signUpForceRedirectUrl={volver}
      />
    </main>
  )
}
