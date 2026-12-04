## ADDED Requirements

### Requirement: Avatares de deportistas en el servidor

El avatar MUST guardarse en el almacenamiento de la aplicación por medio de `POST /api/player-avatar/upload`. Este flujo es independiente del proveedor y de la cuota de medios de partido. La cuenta debe estar autenticada, poseer al deportista y enviar una imagen para una temporada existente. El cliente admite un archivo original de hasta 10 MiB y el servidor acepta como máximo 100 KiB por imagen enviada.

#### Scenario: Avatar sin almacenamiento de partidos contratado

- **WHEN** la cuenta sube una imagen válida para uno de sus deportistas y una temporada existente
- **THEN** el servidor guarda el avatar y devuelve su URL aunque la cuenta carezca de plan cloud

#### Scenario: Sustitución del avatar

- **WHEN** la cuenta sube otra imagen para el mismo deportista y temporada
- **THEN** ocupa la misma ubicación aunque cambie la extensión original y se conservan las referencias de las demás temporadas
