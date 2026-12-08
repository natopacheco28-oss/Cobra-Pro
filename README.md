# Cobra Pro — proyecto Android

Aplicación Android independiente para administración de clientes, créditos, cobranza y rutas de campo.

## Stack
- Kotlin + Jetpack Compose
- Material Design 3
- Room para persistencia local
- Gradle Kotlin DSL
- Android Gradle Plugin 8.7.3 / Kotlin 2.0.21
- Tema claro personalizado basado en la paleta visual solicitada

## Abrir el proyecto
1. Instala Android Studio estable y JDK 17.
2. Clona este repositorio y abre la carpeta raíz en Android Studio.
3. Espera a que Gradle descargue las dependencias.
4. Ejecuta **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

El flujo de GitHub Actions compila el APK Debug y publica el archivo como artefacto en cada push a `main`.

## Estado de desarrollo — leer antes de usar
Este repositorio contiene una **base inicial de desarrollo**, no una reproducción completa ni certificada de C.Mex y tampoco una aplicación lista para producción. Incluye tema visual, pantalla principal y módulos iniciales de resumen, clientes, créditos, cobros, rutas y datos locales Room.

Aún requieren desarrollo y pruebas: autenticación y roles, sincronización segura entre dispositivos, GPS y mapas operativos, asignación y seguimiento completo de rutas, amortización y saldo por cuota, mora, reversos auditables, corte de caja, gastos completos, reportes avanzados, importación/exportación, impresión Bluetooth y notificaciones.

No utilices esta versión para administrar dinero real sin implementar y probar las reglas financieras, transacciones, permisos, seguridad y respaldos.

## Referencia XAPK
El XAPK de referencia declara C.Mex, paquete `com.cobramex`, versión 5.4.9 (código 165), con APK base y splits de arquitectura, idioma español y densidad mdpi. No contiene el proyecto fuente ni documenta el API privado del proveedor. Cobra Pro se desarrolla independientemente y no reutiliza código ni recursos privados.

## Estructura
- `app/src/main/java/mx/cobrapro/app/data/`: entidades, DAO y base Room.
- `app/src/main/java/mx/cobrapro/app/ui/theme/`: colores, tipografía y tema.
- `app/src/main/java/mx/cobrapro/app/MainActivity.kt`: shell Compose y pantallas iniciales.
- `.github/workflows/android.yml`: compilación automática.

## Agente de programación
Consulta [PROMPT_PARA_AGENTE_LOCAL.md](PROMPT_PARA_AGENTE_LOCAL.md) para las prioridades y reglas que debe seguir un agente local.

## Licencia
Todos los derechos reservados. Uso y modificación por el propietario del repositorio.