import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { esES } from "@clerk/localizations";
import { Cuenta } from "@/components/cuenta";
import { ProveedorDeConsultas } from "@/components/consultas";
import { ProveedorDeIdentidad } from "@/components/identidad";
import { ProveedorDeTema, SelectorDeTema } from "@/components/tema";
import { ControlDeBlanco, GUION_DEL_BLANCO } from "@/components/blanco";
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

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mazo",
  description: "Carioca, el Mentiroso, Palabras y Punto y Fama.",
};

// `cover` lets the table reach the notch's row instead of living in a
// letterbox; the game pads its own safe areas so no card hides behind it.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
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
              <div className="mx-auto flex w-full max-w-3xl items-center justify-end gap-3 px-4 pt-3">
                {HAY_PUERTA && <Cuenta />}
                {/* Brightness sits beside the theme because it is the same
                    kind of decision: how this screen should look in the room
                    it is being read in. */}
                <ControlDeBlanco className="w-28" />
                <SelectorDeTema />
              </div>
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

function ConPuerta({ children }: { children: React.ReactNode }) {
  if (!HAY_PUERTA) return <>{children}</>;
  return (
    <ClerkProvider localization={esES} signInUrl="/entrar" signUpUrl="/registro">
      {children}
    </ClerkProvider>
  );
}
