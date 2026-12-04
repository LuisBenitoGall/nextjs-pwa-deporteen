## ADDED Requirements

### Requirement: Acceso móvil a los partidos recientes
El panel autenticado MUST mostrar hasta cinco partidos recientes de los deportistas activos del usuario, ordenados por fecha descendente, con acceso directo al encuentro. El historial de competición MUST permitir abrir cada partido sin desplazamiento horizontal y mantener el acceso a estadísticas.

#### Scenario: Recuperación de un partido reciente
- **WHEN** la persona abre el panel con partidos registrados
- **THEN** puede abrir directamente el resumen de un partido reciente de uno de sus deportistas y acceder desde allí a la edición o a la galería

#### Scenario: Historial de competición en móvil
- **WHEN** la persona abre el historial de una competición en un móvil
- **THEN** cada fila muestra el rival, la fecha, la condición y el resultado disponible y permite abrir el partido

### Requirement: Resultado junto al marcador
El resumen MUST mostrar victoria, derrota o empate junto al marcador cuando estén registrados ambos tanteos. La comparación usa el tanteo del equipo del deportista aunque juegue como visitante.

#### Scenario: Victoria como visitante
- **WHEN** el equipo del deportista es visitante y su tanteo es mayor
- **THEN** se muestra Victoria aunque su tanteo aparezca en segundo lugar

#### Scenario: Tanteo incompleto
- **WHEN** falta uno de los tanteos
- **THEN** se omite la etiqueta de resultado

### Requirement: Interfaz coherente en los recorridos de usuario
La portada y los recorridos de acceso, perfil, cuenta y galería MUST compartir los estilos de la PWA y conservar los recursos deportivos existentes. Las tablas de competiciones del deportista, gestiones de la cuenta y recibos MUST exponer sus datos y acciones en filas apiladas en móvil.

#### Scenario: Consulta de competiciones en móvil
- **WHEN** la familia abre el perfil del deportista desde un móvil
- **THEN** puede identificar el deporte por su ilustración y acceder a los partidos desde cada competición sin desplazamiento horizontal
