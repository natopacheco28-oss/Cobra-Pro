# Cobra Pro

Aplicación Android independiente para administración de clientes, créditos, cobranza y rutas de campo. Interfaz en Jetpack Compose + Material 3 con el sistema de diseño de la casa (tema claro, paleta azul eléctrico/grafito/dorado), arquitectura MVVM (ViewModel + StateFlow), Room y Navigation Compose.

## Abrir y compilar
1. Requisitos: JDK 17, Android SDK (plataforma 35) y Android Studio estable — o usa el Gradle Wrapper incluido.
2. Abre la carpeta `CobraPro` en Android Studio y deja que Gradle descargue dependencias.
3. O desde terminal (Windows): `gradlew.bat assembleDebug` · Linux/macOS: `./gradlew assembleDebug`
4. APK: `app/build/outputs/apk/debug/app-debug.apk` (entrega actual: **Cobra Pro V1.3.0.apk**).

En Windows también puedes usar `COMPILAR_EN_WINDOWS.bat`.

## Estado real de esta entrega (V1.3.0)
Nuevo: **detalle de crédito** (toca un crédito en la lista): resumen (capital, interés, total, cuota estimada, frecuencia, nº de pagos, fecha de inicio, estado), barra de avance de cobro, expediente fotográfico del solicitante (foto de cliente y de casa, con visor a pantalla completa), **historial de pagos** (vacío si aún no hay abonos), calendario estimado de cuotas y registro de abono directo desde el detalle. Al **registrar un crédito** se puede capturar en el momento: foto del solicitante, foto de su casa y ubicación GPS exacta (además de datos del crédito); todo eso se guarda en el expediente del cliente y se puede consultar después en el mapa y en el detalle del crédito. La barra superior muestra botón de regreso en el detalle.

## Entrega anterior (V1.2.0)
Incluye tema Material 3 completo (paleta, tipografía y formas del sistema de diseño), navegación inferior con Navigation Compose, una pantalla por feature bajo `ui/screens/<feature>/` con su propio ViewModel, componentes compartidos (`TopBar`, tarjetas, chips de estado, estados vacíos), iconos de app propios y persistencia Room. Las operaciones de alta (clientes, créditos, cobros, rutas) guardan en Room y muestran confirmación con snackbar.

Módulo de clientes completo: ficha con foto de perfil y foto de la casa (cámara o galería, copiadas al almacenamiento privado de la app), dirección con referencias, latitud/longitud con botón **"Obtener ubicación GPS actual"** (permiso de ubicación + GPS activado) y consulta manual de coordenadas; en la lista cada cliente tiene su botón **"Ver en mapa"** que abre Google Maps u otra app de mapas instalada (sin API de pago; si no hay app de mapas abre Google Maps en el navegador). Edición de clientes y migración Room 1 → 2 automática (los datos previos se conservan). Los créditos admiten cobro diario, semanal, quincenal y mensual.

Pendiente de producto (no es una app certificada para dinero real): autenticación y roles, sincronización multi-dispositivo, GPS operativo, amortización/saldo por cuota, mora, reversos, corte de caja, import/export, impresión Bluetooth, notificaciones y pruebas automatizadas. Los módulos de "Más" muestran aviso de "próximamente".

**No es un clon exacto de C.Mex ni una APK lista para producción.** El XAPK de referencia solo permitió confirmar identificador `com.cobramex`, versión 5.4.9 y distribución por splits; no se reutilizó código, marca, datos ni recursos privados.

## Estructura
- `app/src/main/java/mx/cobrapro/app/data/` — entidades Room, DAO y base de datos.
- `app/src/main/java/mx/cobrapro/app/ui/theme/` — Color.kt, Theme.kt (AppTheme), Type.kt.
- `app/src/main/java/mx/cobrapro/app/ui/navigation/` — `Routes.kt` (rutas tipadas) y `NavGraph.kt`.
- `app/src/main/java/mx/cobrapro/app/ui/components/` — `CobraTopBar`, `MetricCard`, `SimpleRow`, `EmptyState`, `SectionTitle`, `StatusChip`.
- `app/src/main/java/mx/cobrapro/app/ui/screens/<feature>/` — `<Feature>Screen.kt` + `<Feature>ViewModel.kt` por módulo (dashboard, clients, loans, payments, routes, more).
- `app/src/main/java/mx/cobrapro/app/ui/util/` — utilidades de formato.
- `.github/workflows/android.yml` — CI en GitHub Actions (compila el APK debug en cada push).
- `gradle/wrapper/` — Gradle Wrapper 8.9 (no requiere Gradle instalado).

## Decisiones importantes antes de producción
- Configurar backend seguro y autenticación real para sincronizar múltiples dispositivos.
- Definir tasas, periodicidad, calendario y reglas legales de crédito; la fórmula de interés actual es una aproximación simple sobre capital.
- Implementar transacciones y saldo por cuota antes de usar dinero real.
- Incorporar consentimiento, cifrado, políticas de privacidad y control de acceso para datos personales y ubicación.
- Probar en dispositivos físicos, impresoras y condiciones de conectividad reales.
