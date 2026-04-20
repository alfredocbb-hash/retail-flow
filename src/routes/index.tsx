import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingCart, BarChart3, Shield, Zap, Package, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/GlassCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MarketOS — SaaS para Supermercados y Distribuidoras" },
      {
        name: "description",
        content:
          "Plataforma multi-empresa con POS, inventario, reportes y panel super admin. Multi-tenant con seguridad RLS.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-gradient-to-br from-primary to-accent glow-primary" />
            <span className="text-lg font-semibold">MarketOS</span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Ingresar</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/register">Crear cuenta</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="container mx-auto px-4 py-20 text-center">
        <span className="inline-block rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          Multi-tenant · Seguro · Escalable
        </span>
        <h1 className="mt-6 text-4xl md:text-6xl font-bold tracking-tight">
          Gestión integral para tu <span className="text-gradient">supermercado</span>
        </h1>
        <p className="mt-6 max-w-2xl mx-auto text-lg text-muted-foreground">
          POS de alto rendimiento, control de inventario, reportes en tiempo real y
          aislamiento total entre empresas.
        </p>
        <div className="mt-8 flex justify-center gap-3 flex-wrap">
          <Button asChild size="lg" className="gap-2">
            <Link to="/register">Comenzar <ArrowRight className="size-4" /></Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/login">Ya tengo cuenta</Link>
          </Button>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ShoppingCart, title: "POS Rápido", desc: "Escaneo de códigos, atajos de teclado, drawer con detalle." },
            { icon: Package, title: "Inventario", desc: "Stock crítico, importación CSV y descuento automático." },
            { icon: BarChart3, title: "Reportes", desc: "Dashboard con ventas, margen y exportación a Excel." },
            { icon: Shield, title: "Multi-tenant", desc: "Aislamiento total por empresa con RLS." },
          ].map((f) => (
            <GlassCard key={f.title} className="text-center">
              <f.icon className="size-8 text-primary mx-auto mb-3" />
              <h3 className="font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      <footer className="border-t border-border mt-16 py-8 text-center text-sm text-muted-foreground">
        <Zap className="inline size-4 mr-1" /> MarketOS — {new Date().getFullYear()}
      </footer>
    </div>
  );
}
