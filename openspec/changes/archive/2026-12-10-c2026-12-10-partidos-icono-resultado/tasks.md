# Tasks

## 1. Icono en la tarjeta

- [x] 1.1 En `MatchListItem`, calcular victoria, empate o derrota con `scores[0]` frente a `scores[1]`. Si alguno es null, no pintar icono y dejar la pastilla como está, incluido «—». Si hay marcador, mostrar bajo la pastilla el círculo `size-5` y el icono `size-3`: Trophy verde, Equal ámbar o ArrowDownRight rosa, con `aria-label` y `title` de `partido_victoria`, `partido_empate` o `partido_derrota`. El chevron sigue a la derecha. Pasar el componente a `'use client'` y usar `useT()`. Verificar con un test de la tarjeta: 90–80 es victoria, 70–80 es derrota, 0–0 es empate, `[null, 3]` no tiene icono, y un visitante con `[10, 8]` muestra «8 – 10» y el icono de victoria.

## 2. Alcance de los listados

- [x] 2.1 No editar los tres llamadores ni la ficha ni la tabla admin. Verificar con el diff que el único archivo de aplicación tocado, aparte del test nuevo, es `src/components/MatchListItem.tsx`, y que competición, temporada y panel siguen pasando `scores` como `[my_score, rival_score]`.

## 3. Cierre de la entrega

- [x] 3.1 Ejecutar `pnpm lint`, `pnpm types` y `pnpm test:run` del test nuevo de `MatchListItem`. Si `pnpm` no está en el PATH, los mismos scripts con `npm run`. Verificar que no hay errores nuevos de este change.

## Workflow follow-up

- Revisar los artefactos y aplicar el change con `openspec-apply-change` cuando se pida implementación.
- Archivar el change cuando la revisión del proyecto lo pida, y comprobar el spec en `openspec/specs/match-list-outcome/spec.md`.
