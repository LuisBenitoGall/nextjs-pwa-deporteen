## ADDED Requirements

### Requirement: Acceso móvil a los partidos recientes
El panel autenticado MUST mostrar hasta cinco partidos recientes de los deportistas activos del usuario, ordenados por fecha descendente, con acceso directo al encuentro. El historial de competición MUST permitir abrir cada partido sin desplazamiento horizontal y mantener el acceso a estadísticas.

#### Scenario: Recuperación de un partido reciente
- **WHEN** la persona abre el panel con partidos registrados
- **THEN** puede abrir directamente el resumen de un partido reciente de uno de sus deportistas y acceder desde allí a la edición o a la galería

#### Scenario: Volver al resumen desde la edición en directo
- **WHEN** la persona edita el marcador o las estadísticas de un partido
- **THEN** puede volver al resumen del mismo encuentro o abrir un modal para editar la fecha, el lugar y el equipo rival sin salir de la vista en directo
- **AND** el resumen ofrece un único acceso a la edición del partido

#### Scenario: Consulta de una temporada anterior
- **WHEN** la persona consulta temporadas anteriores desde la ficha de un deportista
- **THEN** cada temporada se abre desde toda su fila y sus partidos enlazan al resumen con el deporte y el tanteo disponibles

#### Scenario: Historial de competición en móvil
- **WHEN** la persona abre el historial de una competición en un móvil
- **THEN** cada fila muestra el rival, la fecha, la condición y el resultado disponible y permite abrir el partido

### Requirement: Resultado junto al marcador
El resumen MUST mostrar un icono de victoria, derrota o empate junto al marcador cuando estén registrados ambos tanteos. El icono MUST tener un nombre accesible traducido. La comparación usa el tanteo del equipo del deportista aunque juegue como visitante.

#### Scenario: Victoria como visitante
- **WHEN** el equipo del deportista es visitante y su tanteo es mayor
- **THEN** se muestra el icono de victoria aunque su tanteo aparezca en segundo lugar

#### Scenario: Tanteo incompleto
- **WHEN** falta uno de los tanteos
- **THEN** se omite la etiqueta de resultado

### Requirement: Interfaz coherente en los recorridos de usuario
La portada y los recorridos de acceso, perfil, cuenta y galería MUST compartir los estilos de la PWA y conservar los recursos deportivos existentes. Las tablas de competiciones del deportista, gestiones de la cuenta y recibos MUST exponer sus datos y acciones en filas apiladas en móvil.

#### Scenario: Nombre visible junto a la ilustración del deporte
- **WHEN** una vista muestra la ilustración de un deporte
- **THEN** el nombre aparece a su izquierda y centrado verticalmente en pantallas amplias, y debajo en pantallas estrechas

#### Scenario: Elección y gestión de planes en móvil
- **WHEN** la persona consulta su suscripción, renovación o almacenamiento cloud
- **THEN** puede comparar precios y seleccionar planes sin desplazamiento horizontal
- **AND** si tiene almacenamiento cloud activo, puede consultar el espacio utilizado y disponible en la pantalla de gestión del plan

#### Scenario: Edición de cuenta en móvil
- **WHEN** la persona edita su cuenta en una pantalla estrecha
- **THEN** el enlace de vuelta queda separado de las pestañas de perfil y contraseña, ambas pestañas admiten navegación por teclado y sus formularios caben sin desplazamiento horizontal

#### Scenario: Gestión de avatares y consulta de ayuda en móvil
- **WHEN** la persona edita un avatar o consulta contacto, autenticación o un documento legal
- **THEN** la vista utiliza el título, la navegación y los controles comunes, con formularios y documentos legibles sin desplazamiento horizontal
- **AND** la edición de avatares permite volver a la ficha mediante el enlace común

#### Scenario: Consulta de competiciones en móvil
- **WHEN** la familia abre el perfil del deportista desde un móvil
- **THEN** puede identificar el deporte por su ilustración y acceder a los partidos desde cada competición sin desplazamiento horizontal
