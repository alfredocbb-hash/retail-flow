
Genero un informe técnico completo en PDF, en español (Argentina), con diagramas visuales y roadmap. Lo entrego como archivo descargable (no UI), porque es un documento de referencia para tu equipo.

## Contenido del informe

1. **Resumen ejecutivo** — qué es, para quién, estado actual
2. **Stack tecnológico** — TanStack Start, React, Tailwind, Cloudflare Workers, Lovable Cloud (Supabase)
3. **Arquitectura general** — diagrama de componentes (frontend, edge, DB, RLS)
4. **Modelo de datos** — diagrama ER de las 8 tablas (companies, profiles, user_roles, customers, products, sales, sale_items, subscription_logs) + descripción de columnas clave
5. **Seguridad y roles** — super_admin / owner / cashier, RLS por compañía, funciones SECURITY DEFINER (`has_role`, `is_super_admin`, `get_user_company`, etc.), bootstrap del primer super admin
6. **Módulos funcionales**
   - Autenticación (login/register/bootstrap)
   - Super-admin (gestión de empresas, planes, usuarios)
   - POS (escaneo USB + cámara, carrito, cobro, ticket 80mm)
   - Productos, Clientes, Ventas, Dashboard, Settings
7. **Flujo POS** — diagrama de secuencia (escaneo → carrito → cobro → guardado → ticket)
8. **Preparación fiscal AFIP** — campos ya agregados (CUIT, condición IVA, punto de venta, CAE, QR, tipo_comprobante), estado "interno" vs futuro
9. **Suscripciones** — trial 14 días, planes basic/pro/enterprise, estado active/inactive/trial, suspensión automática
10. **Convenciones de código** — rutas TanStack, componentes UI shadcn, glassmorphism, `formatCurrency`/`formatDate` ARS
11. **Riesgos y limitaciones conocidas** — sin AFIP real aún, sin storage de logos, sin reimpresión desde historial, sin gestión de cajeros por owner
12. **Roadmap por fases**
    - Fase 1 (corto plazo): reimpresión desde /app/sales, datos fiscales en /app/settings, CUIT en clientes
    - Fase 2 (mediano): integración AFIP directa (WSAA + WSFEv1) para Comprobante B, A y Notas de Crédito
    - Fase 3 (largo): generación de etiquetas con códigos internos, gestión de cajeros por owner, multimoneda, reportes avanzados

## Diagramas a incluir (Mermaid → PNG)
- Arquitectura del sistema (cliente → Worker → Supabase)
- ER simplificado de la base de datos
- Flujo de venta en POS (sequence diagram)
- Jerarquía de roles y aislamiento por compañía

## Entregable
Un archivo `Informe_Tecnico_POS.pdf` en `/mnt/documents/`, listo para descargar y compartir con tu equipo. Incluye portada, índice, ~12-15 páginas, tipografía limpia y los 4 diagramas embebidos como imágenes.

## Cómo lo voy a generar
- Render de diagramas Mermaid a PNG
- Composición del PDF con ReportLab (Platypus) usando paleta sobria (azul oscuro / gris) coherente con la app
- QA visual página por página antes de entregar
