# Design

## Context

La home y el menú no enlazan a ninguna guía. `/contacto` es el modelo de página pública: vive en `src/app/(public)/` y `isAuthOptionalPublicPath` en `src/middleware.ts` la deja fuera del lookup de sesión. `/guia-rapida` no está en `isProtectedAppPath`, así que tampoco exige login, pero sin esa lista el edge sí abre cliente de Auth.

El menú de escritorio sale de `navLinks` en `Navbar.tsx`. El menú móvil no usa ese array: repite Inicio y Contacto con icono. El pie lista Inicio, Mi panel, Mi cuenta y Contacto; queda fuera.

El banner principal es el bloque `bg-green-950` de `HeroSection`. Registro y Login solo se pintan sin sesión. Los tests de esa sección cuentan seis `h3` de características y una tarjeta por deporte.

El runtime traduce con `core.json`. `pnpm i18n:sync` lee y escribe el espejo `messages/<locale>.json` y, al final, parte el base en `core.json` y chunks. El núcleo de es pesa unos 30,7 kB, con tope `CORE_MESSAGES_MAX_BYTES_ES` de 40 kB. Las claves que no empiezan por `admin_` ni `stripe_` (salvo una excepción) ni son `legal` caen en el núcleo.

## Goals / Non-Goals

**Goals:**

- Una página de servidor en `/guia-rapida` que pinte el texto del spec con `tServer()`, en el orden y con el aire pedidos.
- El rótulo corto «Guía rápida» en el menú (escritorio y móvil) y en el botón del banner, siempre visible.
- Las mismas claves en los siete locales, en el JSON plano y en `core.json`, para que un sync posterior no borre el texto.

**Non-Goals:**

- No unificar el menú móvil con `navLinks`.
- No tocar el pie, el catálogo de deportes, los formularios, el offline ni el almacenamiento.
- No crear un chunk lazy. El cuerpo cabe en el margen del núcleo si no se duplica.

## Decisions

### 1. Página de servidor

`src/app/(public)/guia-rapida/page.tsx` es un server component y usa `tServer()`. El texto largo sale en el HTML inicial. Contacto es cliente porque tiene formulario; esta página no.

Alternativa descartada: client component con `useT()`. El primer pintado de un locale distinto de es puede mostrar castellano y luego sustituir, que es el comportamiento ya aceptado del provider, pero el HTML indexable saldría peor para una página de lectura.

### 2. Claves planas en el núcleo

Prefijo `guia_`. Una clave por fragmento del spec: kicker, título, dos párrafos de apertura, título y cuerpo de cada sección, cada viñeta, cada paso, el párrafo de deportes y el cierre. El rótulo del menú y del CTA es una sola clave, `guia_nav`.

Se escriben a mano en `messages/<locale>.json` y en `messages/<locale>/core.json` de es, en, ca, it, pt, eu y gl. El castellano es el del spec, sin parafrasear. Los otros seis dicen lo mismo, sección por sección.

Alternativa descartada: lanzar `i18n:sync` para traducir. Ese script llama a un traductor automático y puede dejar castellano si la API falla. Sirve para no olvidar el espejo, no para redactar esta guía.

### 3. Tope del núcleo

Tras añadir el castellano, `es/core.json` MUST seguir en o bajo 40 kB. El margen actual es de unos 9 kB y el texto de la guía es menor. Si el archivo se pasa, se sube `CORE_MESSAGES_MAX_BYTES_ES` solo en lo que ocupe esta guía y se anota el nuevo tope en el test. No se mueve el cuerpo a un chunk: el brief deja el texto en el núcleo, y un chunk nuevo no lo cargan ni el menú ni la home.

### 4. Dos sitios del menú

En `navLinks`, el objeto de `/guia-rapida` queda entre `/` y `/contacto`. En la lista móvil se inserta un `Link` equivalente, con icono, entre Inicio y Contacto. Misma etiqueta `t('guia_nav')`.

Alternativa descartada: hacer que el móvil recorra `navLinks`. Hoy esa lista lleva iconos propios y el cambio arrastraría el resto del panel.

### 5. Botón del banner

En la columna de texto de `HeroSection`, debajo de la descripción y antes del par Registro/Login, un `Link` a `/guia-rapida` a ancho completo. Fondo claro y texto verde oscuro, como el botón de registro, para contrastar con `bg-green-950`. No es un `h3` ni una tarjeta de deporte. Se pinta siempre. El par de auth sigue condicionado a `authChecked && !session`.

### 6. Middleware

`isAuthOptionalPublicPath` acepta `pathname === '/guia-rapida'`, junto a `/` y `/contacto`. No se añade a `protectedRoutes`.

## Risks / Trade-offs

- [El núcleo de es supera 40 kB] → Medir el archivo después de las claves. Subir el tope solo en ese exceso, en el mismo change. No partir el texto.
- [Un sync lee `es.json` viejo y reescribe `core.json` sin la guía] → Escribir también `messages/es.json` y el plano de cada locale. El runtime y el script quedan con las mismas claves.
- [Las traducciones resumen o dejan castellano] → Cada sección del spec tiene su clave. La paridad de `locale-parity.test.ts` exige clave y marcadores; no exige calidad. La revisión de apply compara el sentido con el castellano del spec.
- [El CTA añade un `h3` y rompe el test de seis características] → El botón es un enlace, no un heading de característica.
- [El menú móvil se olvida porque no usa `navLinks`] → Tarea distinta de la barra de escritorio.

## Migration Plan

Cambio de frontend e i18n. No hay migración de datos. El despliegue es el del frontend. Para revertir, se quitan la ruta, los dos enlaces, el botón y las claves `guia_*`.

## Open Questions

Ninguna. Ruta, rótulo, pie fuera, CTA siempre visible y texto canónico quedan cerrados en el spec y en las decisiones 1 a 6.
