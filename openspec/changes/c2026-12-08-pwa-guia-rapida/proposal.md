## Why

DeporTeen explica la instalación y el primer partido dentro del producto, pero no hay una página que lo cuente de un tirón. Quien llega a la home o abre el menú no tiene un sitio público para leer cómo guardar partidos, estadísticas y fotos.

## What Changes

- Nueva página pública `/guia-rapida`, legible sin sesión, con el texto canónico en castellano y la misma estructura traducida en en, ca, it, pt, eu y gl.
- Enlace «Guía rápida» en el menú principal, entre Inicio y Contacto, en escritorio y en el menú móvil.
- Botón en el banner verde de la home que lleva a esa página. Se ve con sesión y sin ella, y no sustituye a Registro ni a Login.
- La maqueta reutiliza el aire de las páginas públicas: lectura ancha contenida, títulos de sección y espacio entre bloques.

## Capabilities

### New Capabilities

- `pwa-quick-guide`: página pública de guía rápida, su texto por idioma, el enlace del menú principal y el CTA del banner de inicio.

### Modified Capabilities

- Ninguna. `pwa` sigue cubriendo instalación, service worker y almacenamiento. `internationalization` sigue cubriendo paridad de claves y `t()`. Esta guía no cambia esos requisitos.

## Impact

- Nueva ruta `src/app/(public)/guia-rapida/page.tsx`.
- `src/middleware.ts`: incluir `/guia-rapida` en las rutas públicas que no hacen lookup de sesión, igual que `/contacto`.
- `src/components/Navbar.tsx`: el array de escritorio y la lista móvil, que hoy no comparten código.
- `src/components/HeroSection.tsx`: botón dentro del bloque verde del título.
- Claves nuevas en `src/i18n/messages/<locale>/core.json` para es, en, ca, it, pt, eu y gl. El espejo `messages/<locale>.json` queda alineado si el repo lo mantiene.
- Sin cambios de API, Supabase, Stripe, catálogo de deportes, formularios, modo sin conexión ni pie de página.
