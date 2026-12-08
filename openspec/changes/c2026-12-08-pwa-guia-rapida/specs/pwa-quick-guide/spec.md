# Spec Delta

## Purpose

Ofrece una guía pública para entender cómo guardar partidos, estadísticas y recuerdos en DeporTeen, y cómo llegar a ella desde el menú y la home.

## ADDED Requirements

### Requirement: Página pública de guía rápida
El sistema MUST ofrecer `/guia-rapida` sin sesión. La página MUST mostrar la guía completa en el idioma activo, con aire entre párrafos, secciones y elementos de lista.

#### Scenario: Visita sin sesión
- **WHEN** una persona abre `/guia-rapida` sin haber iniciado sesión
- **THEN** ve la guía completa
- **AND** no se le redirige a `/login`

#### Scenario: Lectura con espacio
- **WHEN** se muestra la guía
- **THEN** cada sección es un título seguido de su texto, no un único bloque
- **AND** hay separación visible entre párrafos, entre secciones y dentro de las listas

### Requirement: Orden de secciones
La guía MUST mostrar, en este orden: un kicker, el título principal, dos párrafos de apertura y cinco secciones tituladas.

#### Scenario: Orden en castellano
- **WHEN** el idioma activo es castellano
- **THEN** el kicker es «DeporTeen · Guía rápida»
- **AND** el título principal es «Cada partido cuenta»
- **AND** las secciones siguen en este orden: «Abre DeporTeen desde el móvil», «Prepara tu primer partido», «Anota lo que pasa en el campo», «Guarda también lo que el marcador no cuenta», «Vuelve al historial y mira cómo va la temporada»

#### Scenario: Mismo orden en otros idiomas
- **WHEN** el idioma activo es en, ca, it, pt, eu o gl
- **THEN** aparecen el kicker, el título, los dos párrafos de apertura y las cinco secciones en el mismo orden
- **AND** esos textos están en ese idioma, no en castellano ni resumidos

### Requirement: Apertura en castellano
En castellano, la apertura MUST usar estos dos párrafos, después del título y antes de la primera sección.

#### Scenario: Primer párrafo
- **WHEN** el idioma activo es castellano
- **THEN** se lee «El primer gol de la temporada. La asistencia que cambió el partido. El vídeo de esa jugada que todavía comentáis en casa. Con DeporTeen puedes guardar esos momentos junto a los resultados y las estadísticas de cada encuentro.»

#### Scenario: Segundo párrafo
- **WHEN** el idioma activo es castellano
- **THEN** se lee «Tanto si juegas como si sigues los partidos de tus hijos desde la grada, aquí puedes construir un historial deportivo partido a partido. Y cuando termine la temporada, tendrás a mano los números para ver cómo ha ido y las fotos y vídeos para volver a vivirla.»

### Requirement: Sección de instalación en castellano
La sección «Abre DeporTeen desde el móvil» MUST incluir el párrafo de la PWA, dos viñetas y la frase de quien prefiere el navegador.

#### Scenario: Párrafo de la PWA
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «DeporTeen es una aplicación web instalable, también llamada PWA. Puedes usarla desde el navegador y añadir su icono a la pantalla de inicio para abrirla con un toque, sin pasar por una tienda de aplicaciones.»

#### Scenario: Viñetas de instalación
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** una viñeta dice «Si ves el aviso «Instala DeporTeen», toca Instalar.»
- **AND** otra viñeta dice «En iPhone, abre DeporTeen en Safari, toca Compartir y elige Añadir a pantalla de inicio.»

#### Scenario: Seguir en el navegador
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «¿Prefieres seguir en el navegador? Puedes empezar ahí mismo.»

### Requirement: Sección del primer partido en castellano
La sección «Prepara tu primer partido» MUST incluir tres pasos numerados y el párrafo de deportes admitidos.

#### Scenario: Tres pasos
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** el paso 1 es «Crea tu cuenta y elige un plan para empezar a registrar deportistas.»
- **AND** el paso 2 es «En Mi panel, pulsa Nuevo deportista. Añade su nombre y configura dónde juega, con su deporte, equipo y competición. Si participa en varias categorías o practica más de un deporte, puedes añadir esas participaciones a su ficha.»
- **AND** el paso 3 es «Pulsa Nuevo partido, selecciona al deportista y la competición, e indica la fecha y el rival. ¡Ya puedes empezar a anotar!»

#### Scenario: Deportes admitidos
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «DeporTeen admite baloncesto, fútbol, fútbol sala, balonmano, voleibol, rugby, waterpolo, hockey sobre patines y hockey hierba. Las estadísticas se adaptan al deporte que elijas.»

### Requirement: Sección de anotación en castellano
La sección «Anota lo que pasa en el campo» MUST incluir los dos párrafos de marcador, estadísticas y conexión.

#### Scenario: Marcador y estadísticas
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «Desde la pantalla del partido puedes llevar el marcador y registrar las estadísticas individuales. Apunta los minutos jugados y, según el deporte, los goles, los puntos, las asistencias u otras acciones. Puedes ir anotándolas durante el encuentro o completar los datos después.»

#### Scenario: Sin conexión
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «Si la cobertura flojea, DeporTeen permite seguir registrando datos sin conexión y sincronizar los cambios pendientes cuando vuelva internet. Antes de ir al campo, deja el partido creado y abierto.»

### Requirement: Sección de fotos y vídeos en castellano
La sección «Guarda también lo que el marcador no cuenta» MUST incluir los dos párrafos de medios y de almacenamiento.

#### Scenario: Medios junto al resultado
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «Añade fotos y vídeos al partido para tenerlos junto al resultado. Así, cuando busques aquel encuentro, podrás recuperar tanto el marcador como el vídeo de la jugada.»

#### Scenario: Dónde quedan los medios
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «Si guardas las fotos y vídeos en el dispositivo, quedarán disponibles en ese móvil. Si quieres acceder a ellos desde otros dispositivos, consulta las opciones de almacenamiento en los ajustes de DeporTeen.»

### Requirement: Sección de temporada y cierre en castellano
La sección «Vuelve al historial y mira cómo va la temporada» MUST incluir el párrafo de la ficha y el cierre.

#### Scenario: Ficha y temporada
- **WHEN** el idioma activo es castellano y se lee esa sección
- **THEN** se lee «Entra en la ficha del deportista para consultar sus partidos, resultados y estadísticas. Puedes volver a un encuentro concreto o revisar el balance de la temporada. ¿Cuántos minutos ha jugado? ¿En qué partido marcó por primera vez? ¿Cómo le fue al equipo en esa competición? Con los partidos registrados, puedes encontrar la respuesta y revivir el momento.»

#### Scenario: Cierre
- **WHEN** el idioma activo es castellano y se lee el final de la guía
- **THEN** se lee «Empieza por un partido. Guarda el resultado, apunta un par de estadísticas y añade esa foto que resume el día. Tu historial deportivo empieza ahí.»

### Requirement: Enlace en el menú principal
El menú principal MUST mostrar un enlace a `/guia-rapida` entre Inicio y Contacto, en escritorio y en móvil. La etiqueta MUST ser la traducción de «Guía rápida».

#### Scenario: Orden en escritorio
- **WHEN** se muestra la barra de escritorio
- **THEN** el orden de esos enlaces es Inicio, Guía rápida, Contacto
- **AND** Guía rápida abre `/guia-rapida`

#### Scenario: Orden en móvil
- **WHEN** se abre el menú móvil
- **THEN** el orden de esos enlaces es Inicio, Guía rápida, Contacto
- **AND** Guía rápida abre `/guia-rapida`

### Requirement: CTA en el banner de inicio
La home MUST mostrar, dentro del banner principal, un botón a `/guia-rapida` con la etiqueta traducida de «Guía rápida». El botón MUST verse con sesión y sin sesión, y MUST contrastar con el fondo del banner. MUST NOT sustituir a Registro ni a Login.

#### Scenario: Visitante sin sesión
- **WHEN** una persona sin sesión ve la home
- **THEN** el banner principal incluye el botón de la guía
- **AND** siguen visibles Registro y Login

#### Scenario: Persona con sesión
- **WHEN** una persona con sesión ve la home
- **THEN** el banner principal sigue mostrando el botón de la guía

#### Scenario: Pulsar el CTA
- **WHEN** se pulsa el botón de la guía en el banner
- **THEN** se abre `/guia-rapida`
