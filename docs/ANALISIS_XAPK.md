# Inspección del XAPK de referencia

Archivo recibido: `C.Mex_com.cobramex.xapk`

El contenedor XAPK se pudo abrir como ZIP. Su `manifest.json` declara:
- `name`: C.Mex
- `package_name`: `com.cobramex`
- `version_name`: `5.4.9`
- `version_code`: `165`
- APK base: `base.apk`
- splits: `armeabi_v7a`, `es` y `mdpi`

El paquete no incluye el proyecto fuente. El manifiesto XAPK tampoco enumera las funciones de negocio ni documenta un API público. Por tanto, las funciones visibles en Cobra Pro son módulos diseñados independientemente a partir de la descripción funcional disponible, no una extracción de la implementación original.
