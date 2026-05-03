# Temas de colores opcionales

Agregar 3 temas seleccionables por el usuario, persistidos en `localStorage` y aplicados globalmente.

## Temas

1. **Cyan Neon** (actual, por defecto) — fondo navy + primario cyan + acento verde
2. **Purple Dusk** — fondo violeta oscuro + primario magenta + acento dorado
3. **Forest Light** — tema claro con fondo crema + primario verde bosque + acento naranja

## Cambios

### 1. `src/styles.css`
- Mantener el tema actual en `:root` (default = Cyan Neon)
- Agregar bloques `:root[data-theme="purple"] { ... }` y `:root[data-theme="forest"] { ... }` redefiniendo todas las variables de color (`--background`, `--foreground`, `--primary`, `--accent`, `--card`, `--sidebar`, `--chart-*`, `--gradient-primary`, `--shadow-glow`, etc.)
- Para el tema `forest` (claro), también ajustar `color-scheme: light` y los radial-gradients del body via un selector `:root[data-theme="forest"] body`

### 2. `src/hooks/use-theme.ts` (nuevo)
- Hook `useTheme()` que:
  - Lee `localStorage.getItem("app-theme")` (default `"cyan"`)
  - Aplica `document.documentElement.setAttribute("data-theme", theme)` en mount y al cambiar
  - Expone `{ theme, setTheme, themes }`

### 3. `src/components/ThemeSwitcher.tsx` (nuevo)
- Botón con `DropdownMenu` (shadcn ya disponible) e icono `Palette` de `lucide-react`
- Tres items: Cyan Neon, Purple Dusk, Forest Light, cada uno con un swatch de color
- Marca el tema activo con un check

### 4. Integración
- Montar `<ThemeSwitcher />` en el header del `AppSidebar.tsx` (junto al usuario / logout) para que esté disponible en toda la app autenticada
- Aplicar el tema temprano: pequeño script inline en `src/routes/__root.tsx` (dentro del shell `<head>`) que lea `localStorage` y setee `data-theme` antes del primer render para evitar flash

## Notas técnicas

- No se requieren cambios de backend ni de DB (preferencia local por dispositivo)
- Las variables CSS existentes ya están todas centralizadas, así que ningún componente necesita modificarse
- SSR-safe: el script inline maneja el caso `localStorage` no disponible