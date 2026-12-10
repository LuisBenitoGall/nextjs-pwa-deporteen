## Why

En la ficha de un partido ya se ve si fue victoria, empate o derrota, pero en los listados solo aparece el marcador. Hay que leer los números para saber el resultado, y en un partido de visitante el orden local–visitante no coincide con «tus puntos a la izquierda».

## What Changes

- La tarjeta de partido muestra, bajo la pastilla del marcador, el mismo icono de la ficha: trofeo verde, signo igual ámbar o flecha rosa.
- La comparación es tus puntos contra los del rival. Si falta un marcador, la pastilla sigue en «—» y no hay icono.
- El icono es más pequeño que en la ficha y sale en los tres listados que usan esa tarjeta: competición, temporada y partidos recientes del panel.

## Capabilities

### New Capabilities

- `match-list-outcome`: indicador de victoria, empate o derrota en las filas de los listados de partidos.

### Modified Capabilities

- Ninguna. `matches` cubre la ficha (ver, editar, vivo y medios) y no estos listados. La ficha no cambia.

## Impact

- `src/components/MatchListItem.tsx`, compartida por el listado de competición, el de temporada y los partidos recientes del panel.
- Sin cambios en `/matches/[id]`, en la tabla admin de partidos, en claves de idioma, en API ni en datos.
