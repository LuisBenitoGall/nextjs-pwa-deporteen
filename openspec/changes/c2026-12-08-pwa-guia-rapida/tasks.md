# Tasks

## 1. Castellano en el diccionario

- [x] 1.1 Añadir las claves `guia_*` del design (rótulo, kicker, título, párrafos, títulos de sección, viñetas, pasos y cierre) en `src/i18n/messages/es.json` y en `src/i18n/messages/es/core.json`, con el texto literal del spec. Verificar que el primer párrafo de apertura coincide con el escenario «Primer párrafo» y que `src/i18n/__tests__/core-size.test.ts` pasa. Si `es/core.json` supera 40 kB, subir `CORE_MESSAGES_MAX_BYTES_ES` solo en ese exceso y dejar el test en verde.

## 2. Traducciones

- [x] 2.1 Escribir las mismas claves en `messages/<locale>.json` y `messages/<locale>/core.json` de en, ca, it, pt, eu y gl. Cada sección traduce el castellano del spec, sin resumir ni dejar el texto en castellano. Verificar que `src/i18n/__tests__/locale-parity.test.ts` pasa.

## 3. Página

- [x] 3.1 Crear `src/app/(public)/guia-rapida/page.tsx` como server component con `tServer()`. Pintar kicker, título, dos párrafos de apertura y las cinco secciones en el orden del spec, con listas para las dos viñetas y los tres pasos, y espacio entre bloques al estilo de las páginas públicas. Verificar en el código que no hay formulario ni cliente de sesión, y que cada fragmento sale de su clave `guia_*`.

## 4. Menú

- [x] 4.1 Insertar en `navLinks` de `src/components/Navbar.tsx` el enlace `/guia-rapida` con `t('guia_nav')` entre `/` y `/contacto`. Verificar en el código que el orden de ese array es Inicio, Guía rápida, Contacto.
- [x] 4.2 Insertar en la lista móvil, que no usa `navLinks`, el mismo enlace con icono entre Inicio y Contacto. Verificar en el código que el orden visual es el mismo y que el `href` es `/guia-rapida`.

## 5. Banner de inicio

- [x] 5.1 En `HeroSection`, bajo la descripción del bloque verde y antes del par Registro/Login, añadir un `Link` a ancho completo hacia `/guia-rapida` con `t('guia_nav')`, fondo claro y texto verde oscuro. El botón se pinta con sesión y sin ella. No añadir un `h3`. Verificar que `src/components/__tests__/HeroSection.test.tsx` y `HeroSection.stable-keys.test.tsx` siguen pasando.

## 6. Ruta pública

- [x] 6.1 Añadir `pathname === '/guia-rapida'` a `isAuthOptionalPublicPath` en `src/middleware.ts`. No añadirla a `isProtectedAppPath`. Verificar con un expect en `src/lib/auth/__tests__/protectedRoutes.test.ts` de que `/guia-rapida` no es ruta protegida.

## 7. Cierre de la entrega

- [x] 7.1 Ejecutar `pnpm lint`, `pnpm types` y `pnpm test:run src/i18n/__tests__/locale-parity.test.ts src/i18n/__tests__/message-keys.test.ts src/i18n/__tests__/core-size.test.ts src/components/__tests__/HeroSection.test.tsx src/components/__tests__/HeroSection.stable-keys.test.tsx src/lib/auth/__tests__/protectedRoutes.test.ts`. Si `pnpm` no está en el PATH, los mismos scripts con `npm run`. Verificar que no hay errores nuevos de este change. `message-keys` debe ver `guia_nav` en es.

## Workflow follow-up

- Revisar los artefactos y aplicar el change con `openspec-apply-change` cuando se pida implementación.
- Archivar el change cuando la revisión del proyecto lo pida, y comprobar el spec en `openspec/specs/pwa-quick-guide/spec.md`.
