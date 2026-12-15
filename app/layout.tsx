import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Geist_Mono, Young_Serif } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { esES } from "@clerk/localizations";
import { Cuenta } from "@/components/cuenta";
import { ProveedorDeConsultas } from "@/components/consultas";
import { ProveedorDeIdentidad } from "@/components/identidad";
import { ProveedorDeTema } from "@/components/tema";
import { Barra } from "@/components/barra";
import { GUION_DEL_BLANCO } from "@/components/blanco";
import { parsearAlias } from "@/lib/alias";

/**
 * The alias list is the file (Phase 32), read here so every page shares one
 * identity. Curating it is editing `public/candidatos/alias.txt` and pushing —
 * the same workflow as the comodín gallery.
 */
function leerAliases(): string[] {
  try {
    return parsearAlias(
      readFileSync(
        join(process.cwd(), "public", "candidatos", "alias.txt"),
        "utf8",
      ),
    );
  } catch {
    return [];
  }
}

/*
 * The type (the redesign, 2026-12). Familjen Grotesk for everything read: a
 * grotesk with ink traps and a little warmth, legible small on a phone. Young
 * Serif for the few titles that are a name — Mazo, a game, a page — the way
 * a deck's box is lettered.
 */
const texto = Familjen_Grotesk({
  variable: "--font-texto",
  subsets: ["latin", "latin-ext"],
});

const titulo = Young_Serif({
  variable: "--font-titulo",
  weight: "400",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mazo",
  description: "Carioca, Mentiroso, Palabras, Punto y Fama y Camino de palabras: juegos de mesa para jugar entre amigos, cada uno desde su teléfono.",
};

// `cover` lets the table reach the notch's row instead of living in a
// letterbox; the game pads its own safe areas so no card hides behind it.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfcfb" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1a15" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${texto.variable} ${titulo.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Before anything paints: the chosen white lands on <html> the way
            the theme class does, so a reload does not flash the default one
            (Phase 43). */}
        <script dangerouslySetInnerHTML={{ __html: GUION_DEL_BLANCO }} />
        <ConPuerta>
        <ProveedorDeTema>
          <ProveedorDeConsultas>
            <ProveedorDeIdentidad aliases={leerAliases()}>
              <Barra cuenta={HAY_PUERTA ? <Cuenta /> : undefined} />
              {children}
            </ProveedorDeIdentidad>
          </ProveedorDeConsultas>
        </ProveedorDeTema>
        </ConPuerta>
      </body>
    </html>
  );
}

/**
 * The door (Phase 116): Clerk only where its keys are. Inside <body>, as
 * Clerk's Core 3 asks; in Spanish, and pointing at Mazo's own pages.
 */
const HAY_PUERTA = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

/**
 * Clerk's forms dressed in Mazo's own tokens (the redesign, 2026-12): CSS
 * variables, so they follow the theme and the white's knob like every page.
 */
const APARIENCIA_DE_CLERK = {
  variables: {
    colorPrimary: "var(--primary)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorBackground: "var(--card)",
    colorForeground: "var(--foreground)",
    colorMuted: "var(--muted)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--background)",
    colorInputForeground: "var(--foreground)",
    colorBorder: "var(--border)",
    colorRing: "var(--ring)",
    colorNeutral: "var(--foreground)",
    colorDanger: "var(--destructive)",
    fontFamily: "inherit",
    borderRadius: "0.75rem",
  },
} as const;

function ConPuerta({ children }: { children: React.ReactNode }) {
  if (!HAY_PUERTA) return <>{children}</>;
  return (
    <ClerkProvider
      localization={esES}
      signInUrl="/entrar"
      signUpUrl="/registro"
      appearance={APARIENCIA_DE_CLERK}
    >
      {children}
    </ClerkProvider>
  );
}
