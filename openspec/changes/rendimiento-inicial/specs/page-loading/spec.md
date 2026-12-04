## ADDED Requirements

### Requirement: Carga inicial de la aplicación

El fondo MUST mantener sus dimensiones, apariencia y transparencia con una variante comprimida y alternativa compatible. Las vistas autenticadas pueden compartir la verificación segura de sesión durante el mismo render. Los resultados privados permanecen asociados a la sesión de esa petición.

#### Scenario: Sincronización pendiente en una navegación

- **WHEN** la aplicación abre con una cola de medios pendiente, recupera conexión o recibe el aviso de sincronización del service worker
- **THEN** carga y ejecuta la sincronización si hay archivos pendientes
- **AND** una cola vacía no requiere cargar el módulo de sincronización
