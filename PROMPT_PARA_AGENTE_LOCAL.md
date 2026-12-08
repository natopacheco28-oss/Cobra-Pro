# Instrucciones para continuar Cobra Pro con un agente local

Actúa como ingeniero Android senior. Trabaja sobre este repositorio sin sustituir el motor gráfico:
- Kotlin + Jetpack Compose + Material 3; BOM 2024.12.01 o superior.
- Arquitectura MVVM, StateFlow, Navigation Compose, Room.
- Tema claro `AppTheme` y paleta en `ui/theme/Color.kt`.
- Cada módulo debe tener Screen + ViewModel en su propio paquete `ui/screens/<feature>/`.

Objetivo: completar un sistema profesional de administración de préstamos y cobranza de campo, independiente de C.Mex. Prioriza primero dominio y persistencia: calendario de cuotas, tabla de amortización configurable, cálculo de saldo por cuota, pagos parciales, liquidación anticipada, mora, reversos auditables y corte de caja. No uses fórmulas financieras implícitas: documenta y prueba cada regla.

Después implementar: autenticación y roles; clientes con expediente y ubicación con permisos runtime; rutas, asignación de cobradores, orden de visita y registro de resultado; reportes filtrables; gastos; importación/exportación Excel/CSV; impresión Bluetooth 58/80 mm; notificaciones; sincronización segura multi-dispositivo con backend autenticado, resolución de conflictos y modo offline-first. Añade pruebas unitarias, instrumentadas y datos demo claramente identificados.

No inventes endpoints ni credenciales. Si backend no está configurado, mantener modo local y mostrar claramente el estado de sincronización. No declarar terminado ningún módulo sin CRUD real, validaciones, manejo de errores, pruebas y estados vacíos/carga.
