import Link from "next/link";
import { ETIQUETA_DE_VERSION } from "@/lib/version";
import { BookOpen, ChevronRight, Images, LayoutList } from "lucide-react";
import { AliasEditable } from "@/components/identidad";
import { Puerta } from "@/components/puerta";
import { AbanicoDelTitulo } from "@/components/ilustraciones";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-10 px-5 pt-6 pb-10">
      <header className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h1 className="titulo text-[4.5rem] leading-[0.9]" translate="no">
            Mazo
          </h1>
          <AbanicoDelTitulo />
        </div>
        <p className="text-muted-foreground max-w-[34ch] text-lg leading-snug">
          Juegos de mesa para jugar entre amigos, cada uno desde su teléfono.
        </p>
        <AliasEditable />
      </header>

      <Puerta />

      {/*
        The contracts used to be listed here, seven of them, hard-coded —
        until the catalog grew to twelve and which ones a partida plays
        became the host's choice (Phase 61). There is no one list to show,
        so the home page shows none; «Cómo se juega» explains them.
      */}
      <nav aria-label="Más" className="flex flex-col">
        <Enlace
          href="/como-se-juega"
          Icono={BookOpen}
          titulo="Cómo se juega"
          detalle="Las reglas de cada juego, en cinco minutos"
        />
        {/* Open to anyone (Phase 70): the faces the comodines can wear. */}
        <Enlace
          href="/comodines"
          Icono={Images}
          titulo="Los comodines"
          detalle="Todas las caras que puede llevar un comodín"
        />
        {/*
          Visible to everyone (Phase 62): the panel keeps its key, so a
          visitor who follows this meets the key screen and its way back.
        */}
        <Enlace
          href="/panel"
          Icono={LayoutList}
          titulo="Panel"
          detalle="Las partidas abiertas, con clave"
        />
      </nav>

      <footer className="text-muted-foreground mt-auto flex items-baseline justify-between gap-4 border-t pt-5 text-sm">
        <p>
          Hecho por{" "}
          <a
            href="https://github.com/cposada8"
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground hover:text-primary font-medium underline decoration-from-font underline-offset-4 transition-colors"
          >
            Esteban Posada
          </a>
        </p>
        <p className="tabular-nums" translate="no">{ETIQUETA_DE_VERSION}</p>
      </footer>
    </main>
  );
}

function Enlace({
  href,
  Icono,
  titulo,
  detalle,
}: {
  href: string;
  Icono: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  titulo: string;
  detalle: string;
}) {
  return (
    <Link
      href={href}
      className="group hover:bg-accent -mx-3 flex items-center gap-4 rounded-xl px-3 py-3 transition-colors"
    >
      <span className="bg-muted text-muted-foreground group-hover:text-foreground flex size-10 shrink-0 items-center justify-center rounded-full transition-colors">
        <Icono className="size-[18px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{titulo}</span>
        <span className="text-muted-foreground text-sm">{detalle}</span>
      </span>
      <ChevronRight
        className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
