import { Outlet, createRootRoute, HeadContent, Scripts, Link } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth-context";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center glass rounded-2xl p-10">
        <h1 className="text-7xl font-bold text-gradient">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La ruta que buscás no existe o fue movida.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MarketOS — Gestión integral de Supermercados" },
      {
        name: "description",
        content:
          "SaaS multi-empresa para supermercados y distribuidoras: POS de alto rendimiento, inventario, ventas y reportes en tiempo real.",
      },
      { property: "og:title", content: "MarketOS — Gestión integral de Supermercados" },
      { name: "twitter:title", content: "MarketOS — Gestión integral de Supermercados" },
      { name: "description", content: "Retail Flow is a SaaS platform for managing supermarkets and distributors, offering integrated sales, inventory, and customer management." },
      { property: "og:description", content: "Retail Flow is a SaaS platform for managing supermarkets and distributors, offering integrated sales, inventory, and customer management." },
      { name: "twitter:description", content: "Retail Flow is a SaaS platform for managing supermarkets and distributors, offering integrated sales, inventory, and customer management." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7ca05c5d-5e56-4778-a4c8-5a6f2399d97c/id-preview-eded2ee1--aae051a4-342e-4c01-8eaf-7184d334e36f.lovable.app-1777842149540.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7ca05c5d-5e56-4778-a4c8-5a6f2399d97c/id-preview-eded2ee1--aae051a4-342e-4c01-8eaf-7184d334e36f.lovable.app-1777842149540.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "stylesheet", href: appCss }, { rel: "preconnect", href: "https://fonts.googleapis.com" }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap" }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('app-theme');if(t==='purple'||t==='forest'||t==='cyan'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <AuthProvider>
      <Outlet />
      <Toaster richColors position="top-right" />
    </AuthProvider>
  );
}
