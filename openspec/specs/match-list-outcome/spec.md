# match-list-outcome Specification

## Purpose

Muestra en los listados de partidos si el resultado fue victoria, empate o derrota, con el mismo criterio que la ficha y sin obligar a interpretar el marcador.

## Requirements

### Requirement: Icono bajo el marcador
Cada fila de listado de partidos MUST mostrar bajo la pastilla del marcador un icono de victoria, empate o derrota. MUST compararse los puntos propios con los del rival, no el orden local–visitante pintado. El icono MUST ser más pequeño que el de la ficha, centrado bajo el resultado, y MUST exponer la etiqueta accesible ya existente.

#### Scenario: Victoria
- **WHEN** una fila tiene puntos propios mayores que los del rival
- **THEN** bajo el marcador aparece el trofeo verde de victoria

#### Scenario: Derrota
- **WHEN** una fila tiene puntos propios menores que los del rival
- **THEN** bajo el marcador aparece la flecha rosa de derrota

#### Scenario: Empate
- **WHEN** los puntos propios y los del rival son iguales, incluido 0–0
- **THEN** bajo el marcador aparece el signo igual ámbar de empate

#### Scenario: Marcador incompleto
- **WHEN** falta el marcador propio o el del rival
- **THEN** la pastilla muestra la raya de marcador ausente
- **AND** no aparece icono de resultado

#### Scenario: Visitante que gana
- **WHEN** el partido es de visitante y los puntos propios superan a los del rival
- **THEN** el marcador pintado deja los puntos propios a la derecha
- **AND** el icono es el de victoria

### Requirement: Misma regla en los tres listados
El icono MUST verse en el listado de partidos de una competición, en el de una temporada y en los partidos recientes del panel, con la misma regla.

#### Scenario: Listado de competición
- **WHEN** se abre el listado de partidos de una competición
- **THEN** cada fila con marcador completo muestra el icono bajo el resultado

#### Scenario: Temporada y panel
- **WHEN** se abre el listado de partidos de una temporada o los partidos recientes del panel
- **THEN** el icono se comporta igual que en el listado de la competición
