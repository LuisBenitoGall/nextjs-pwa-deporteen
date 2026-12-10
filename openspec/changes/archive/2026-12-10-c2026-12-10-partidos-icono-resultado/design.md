# Design

## Context

La ficha en `src/app/(public)/matches/[id]/page.tsx` ya pinta el icono junto al marcador grande. Compara `my_score` con `rival_score`. Si alguno es null, no hay icono. Si no: mayor es trofeo verde, menor es flecha rosa, igual es signo ámbar. El círculo es `size-9` y el icono `size-5`, con `aria-label` y `title` de `partido_victoria`, `partido_derrota` o `partido_empate`.

Los tres listados pintan la fila con `MatchListItem`. Recibe `scores` como `[my_score, rival_score]` y `home`. La pastilla ordena local–visitante, o muestra «—» si falta un valor. El chevron queda a la derecha de la pastilla. La tarjeta no tiene `'use client'` ni acceso a `t()`.

Ver proposal.md para el motivo. El spec `match-list-outcome` fija el comportamiento.

## Goals / Non-Goals

**Goals:**

- Calcular el resultado dentro de `MatchListItem` y pintarlo bajo la pastilla, sin cambiar las props.
- Dejar la ficha, el orden del marcador y la tabla admin como están.

**Non-Goals:**

- No extraer un helper compartido con la ficha. Tocar la ficha para ello queda fuera.
- No añadir props de resultado a los tres llamadores.
- No crear claves de idioma.

## Decisions

### 1. La comparación vive en la tarjeta

`MatchListItem` parte `scores` en propios y rival, que es el orden que ya le pasan los tres llamadores. El icono sale de esa pareja, no del array ya volteado para pintar local–visitante. Así un visitante que gana sigue en victoria aunque sus puntos queden a la derecha.

Si `mine` o `theirs` es null, no hay icono. El texto de la pastilla no cambia, incluido «—».

Alternativa descartada: que cada llamador pase el resultado ya calculado. Obligaría a repetir la regla en competición, temporada y panel, y a cambiar el contrato de la tarjeta.

### 2. Mismos iconos y etiquetas, tamaño de lista

Lucide: `Trophy`, `ArrowDownRight`, `Equal`. Mismos fondos que la ficha: `bg-green-100 text-green-950`, `bg-rose-100 text-rose-950`, `bg-amber-100 text-amber-950`. Círculo `size-5` (20 px) e icono `size-3` (12 px). `role="img"`, `aria-label` y `title` con `t('partido_victoria' | 'partido_derrota' | 'partido_empate')`.

La pastilla y el icono van en un `flex` en columna, centrado. El `ChevronRight` sigue siendo hermano, a la derecha.

Alternativa descartada: repetir el `size-9` de la ficha. En la fila empuja la pastilla y deja de ser el icono pequeño pedido.

### 3. Cliente solo para traducir la etiqueta

`MatchListItem` pasa a `'use client'` y usa `useT()`. Los tres llamadores pueden seguir siendo de servidor: un server component puede renderizar este hijo. Las props no cambian.

Alternativa descartada: recibir la etiqueta por prop. Cada llamador tendría que traducir tres cadenas y la tarjeta dejaría de ser el único sitio de la regla.

## Risks / Trade-offs

- [La regla de la ficha y la de la lista se separan] → La comparación es de tres ramas y no se toca la ficha. Si más adelante cambia una, hay que mirar la otra. No se unifican en este change.
- [`'use client'` en la tarjeta] → El coste es el de un componente de fila. No arrastra datos nuevos ni una petición.
- [Un 0 se confunde con marcador vacío] → `0` no es null. 0–0 es empate. Solo null o la pareja incompleta ocultan el icono.

## Migration Plan

Cambio de presentación. No hay datos ni migración. Para revertir, se quita el bloque del icono y el `'use client'` si ya no hace falta.

## Open Questions

Ninguna. El tamaño, los tres listados y la comparación propios–rival quedan cerrados en el spec y en las decisiones 1 a 3.
