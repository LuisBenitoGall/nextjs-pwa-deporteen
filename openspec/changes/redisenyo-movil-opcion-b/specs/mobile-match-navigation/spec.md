## ADDED Requirements

### Requirement: Acceso móvil a los partidos recientes
El panel autenticado MUST mostrar hasta cinco partidos recientes de los deportistas activos del usuario, ordenados por fecha descendente, con acceso directo al encuentro. El historial de competición MUST permitir abrir cada partido sin desplazamiento horizontal y mantener el acceso a estadísticas.

#### Scenario: Recuperación de un partido reciente
- **WHEN** la persona abre el panel con partidos registrados
- **THEN** puede abrir directamente el resumen de un partido reciente de uno de sus deportistas y acceder desde allí a la edición o a la galería

#### Scenario: Historial de competición en móvil
- **WHEN** la persona abre el historial de una competición en un móvil
- **THEN** cada fila muestra el rival, la fecha, la condición y el resultado disponible y permite abrir el partido
