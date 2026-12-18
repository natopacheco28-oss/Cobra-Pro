# Cobra Pro V2

Aplicación móvil de administración de clientes, créditos y cobranza de campo.
Hecha con **TypeScript + React + Tailwind CSS + HTML5 + CSS3 + Vite + Capacitor + Node.js + npm**.
Reemplaza la versión anterior en Kotlin/Compose (que queda en el historial de Git).

## Funciones

### Clientes y expediente
- Registro y edición de clientes: nombre, teléfono, dirección y referencias, notas.
- **Ubicación exacta**: GPS de alta precisión, mapa interactivo (OpenStreetMap/Leaflet) para tocar o arrastrar el pin, y coordenadas manuales.
- **Fotos**: INE frente, INE reverso, foto del cliente y foto de la casa (cámara o galería, se comprimen a JPEG para ahorrar espacio).
- Botón **Abrir en Google Maps** y **Cómo llegar** (abre la ubicación en el mapa, no solo las coordenadas).
- Ficha con documentos ampliables a pantalla completa y lista de créditos del cliente.

### WhatsApp
- Botón **WhatsApp** por cliente con mensaje editable y plantillas: **Seguimiento**, **Recordatorio de pago**, **Pago recibido** y **Atraso**.
- Las plantillas se arman con los datos del cliente, su crédito activo y el último abono registrado.
- En Android detecta si el teléfono tiene instalado **WhatsApp** (`com.whatsapp`) o **WhatsApp Business** (`com.whatsapp.w4b`).
- Si hay alguna instalada, abre el chat en esa app. Si no hay ninguna, abre **WhatsApp Web** en el navegador.
- En navegador web siempre abre WhatsApp Web.

### Créditos
- Capital, número de pagos (plazo), fecha de inicio y frecuencia: **diario, semanal, quincenal o mensual**.
- Tres formas de calcular el pago:
  - **Pago por $1,000**: es lo que pagará el cliente por cada mil en cada periodo, ya incluye capital e interés. Ejemplo: $1,000 a 24 días con $50 diarios → paga $50 al día, total $1,200 e interés $200. Con $10,000 al mismo plan → paga $500 al día, total $12,000 e interés $2,000.
  - **Porcentaje**: interés total sobre el capital. Ejemplo: 20% de $10,000 = $2,000 de interés y total $12,000.
  - **Interés fijo por periodo**: monto exacto de interés que pagará cada día/semana/quincena/mes, además del capital.
- Vista previa inmediata: pago por periodo, capital, total de intereses, total a pagar y calendario de pagos.
- Detalle del crédito: avance de cobro, calendario con cuotas pagadas/parciales/vencidas, historial de abonos y registro de abonos.
- Los abonos se registran desde el detalle o desde **Cobros**.
- Rutas de cobranza: crear ruta, asignar cobrador y clientes, marcar visitados, abrir WhatsApp o Maps de cada cliente.

### Seguridad y acceso
- Inicio de sesión con usuario y contraseña.
- Opción **Recordar usuario y contraseña** para entrar sin escribir en cada apertura.
- Credenciales iniciales configuradas; **no se muestran en la interfaz ni en esta documentación**.
- En **Ajustes → Cuenta de cobrador → Usuario y contraseña** se pueden cambiar usuario y contraseña para cada cobrador. Esa opción pide una **clave maestra** que no aparece escrita en ninguna pantalla.
- La contraseña se guarda como hash SHA-256, nunca en texto plano dentro de los datos de la app.
- Desde el **inicio de sesión** se puede **restaurar usuario y contraseña desde Google Drive** (descarga el último respaldo con todo y credenciales).

### Reporte de cobranza en Excel
- En **Inicio** (tarjeta "Reporte para tu empleador") o en **Cobros** (botón "Reporte") se genera un archivo `.xlsx` para enviar al empleador o prestamista.
- Periodos: **Hoy**, **Semana actual** (lunes a domingo), **Mes actual** o rango personalizado de fechas.
- El Excel incluye 4 hojas:
  - **Resumen**: total cobrado en el periodo, número de cobros, capital colocado, saldo pendiente total, cuotas pendientes, créditos activos/vencidos/liquidados y cobros por préstamo.
  - **Cobros**: cada abono del periodo con fecha, hora, cliente, teléfono, capital y total del préstamo, abono, método y nota.
  - **Préstamos**: por préstamo: cliente, teléfono, dirección, capital, frecuencia, modalidad de interés, tasa, total a pagar, cobrado en el periodo, abonado histórico, saldo pendiente, cuotas pagadas, próximo pago y estado.
  - **Pendientes**: cuotas no pagadas (pendientes, parciales o vencidas) hasta el final del periodo, con monto, pagado y pendiente.
- En Android abre el menú para **compartir el archivo** por WhatsApp, correo, Google Drive, etc. En navegador lo **descarga**.
- Archivo generado: `Reporte_CobraPro_AAAA-MM-DD.xlsx` (o con rango de fechas).

### Preferencias del negocio, impresora y acerca de
- **Preferencias del negocio**: logo de la financiera, nombre, dirección, teléfono y WhatsApp. Se usan en la app, los mensajes y los recibos.
- **Impresora térmica Bluetooth** de 58 mm y 80 mm (ESC/POS): la app busca impresoras, permite vincularlas y conectarlas desde Ajustes, imprime una prueba y el recibo de cada abono al registrarlo.
- **Acerca de Cobra Pro**: créditos de desarrollo (Nathanael Pacheco, 986 110 7921).

### Cartera (venta o traspaso)
- En **Ajustes → Cartera (venta o traspaso)** hay botones **Respaldar cartera** y **Restaurar cartera**.
- El respaldo de cartera incluye clientes, créditos, pagos, rutas y fotos. **No incluye** usuario, contraseña, configuración ni cuenta de Google.
- El archivo `Cartera_CobraPro_AAAA-MM-DD.json` se comparte (WhatsApp, Drive, correo, etc.) en Android o se descarga en navegador. El otro cobrador lo restaura y sus datos se agregan sin duplicar registros.

### Eliminar todos los datos
- En **Ajustes → Zona de riesgo → Eliminar todos los datos** se borran clientes, créditos, pagos, rutas, fotos, preferencias, impresora, cuenta de Google y credenciales recordadas. La app queda como nueva.
- La acción requiere la **clave maestra** del desarrollador y no se puede deshacer.

### Respaldo en Google Drive
- Respaldo de todo: clientes, créditos, pagos, rutas, fotos (INE, cliente, casa), configuración, usuario y contraseña (hash).
- El usuario solo inicia sesión con su cuenta de Google; el ID de cliente OAuth se configura al compilar la app (no se pide en pantalla).
- Se guarda un archivo `CobraPro-backup.json` en el Drive de la cuenta conectada (creado por la app, permiso `drive.file`).
- Botones **Conectar cuenta de Google**, **Respaldar ahora**, **Restaurar desde Drive** y **Desconectar**.
- Sincronización automática: **Nunca, Diario, Semanal o Mensual**, con hora configurable (similar a WhatsApp).
  - Se revisa al abrir la app, al volver a la app y cada minuto mientras está abierta.
  - El acceso a Google dura ~1 hora. Si la sesión de Google vence, la app muestra un aviso en Ajustes; pulsa **Respaldar ahora** para reconectar y continuar.
- La cuenta de Google y el token de acceso nunca se incluyen en el respaldo.

## Requisitos
- Node.js 20 o superior y npm.
- JDK 21 (para compilar Android con Capacitor 7).
- Android SDK con plataforma 35 y build-tools 35.0.0.
- Android Studio o Gradle Wrapper incluido en `android/`.

## Ejecutar en navegador (desarrollo)
```bash
npm install
npm run dev
```
Abre `http://127.0.0.1:5173`.

## Compilar la APK
```bash
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```
APK: `android/app/build/outputs/apk/debug/Cobra Pro V<versión>.apk` (por ejemplo `Cobra Pro V1.1.0.apk`). La versión se toma de `package.json`; el nombre instalado en el teléfono siempre es **Cobra Pro**.

En Windows también puedes ejecutar `COMPILAR_EN_WINDOWS.bat`.
El workflow `.github/workflows/android.yml` compila la web y la APK debug en cada push.

## Configurar Google Drive (API gratuita de Google Cloud)

El respaldo usa la **Google Drive API** con OAuth 2.0 y el permiso `drive.file` (solo archivos creados por la app). No requiere backend ni clave secreta.

1. Entra a <https://console.cloud.google.com> y crea un proyecto (o usa uno existente).
2. En **APIs y servicios → Biblioteca**, busca **Google Drive API** y pulsa **Habilitar**.
3. En **APIs y servicios → Pantalla de consentimiento de OAuth**:
   - Tipo de usuario: **Externo** (o Interno si usas Google Workspace).
   - Completa nombre de la app, correo de soporte y correo del desarrollador.
   - En **Usuarios de prueba**, agrega tu(s) correo(s) de Google mientras la app esté en modo de prueba.
4. En **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - **Aplicación web** (obligatorio, se usa en Android y en navegador):
     - Orígenes de JavaScript autorizados: `http://127.0.0.1:5173`, `http://localhost:5173` y `https://localhost` (este último es el origen que usa la app dentro de Android).
     - Puedes agregar el dominio donde publiques la versión web.
     - Copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).
   - **Android** (para que funcione el inicio de sesión nativo en la APK):
     - Nombre del paquete: `mx.cobrapro.app`.
     - Huella digital SHA-1 del keystore con el que firmas la APK.
       - Debug: `keytool -list -v -keystore %USERPROFILE%\.android\debug.keystore -alias androiddebugkey -storepass android -keypass android`
       - Release: usa la SHA-1 de tu keystore de producción.
5. Define el **Web Client ID** al compilar, creando un archivo `.env` en la raíz (copia `.env.example`):
   ```
   VITE_GOOGLE_CLIENT_ID=1234567890-xxxx.apps.googleusercontent.com
   ```
   Después ejecuta `npm run build` y `npx cap sync android`. El usuario final ya no ve ni escribe este dato: solo pulsa **Conectar cuenta de Google Drive** e inicia sesión con su correo.
6. Vuelve a compilar la APK, abre **Ajustes → Conectar cuenta de Google Drive** y acepta los permisos.
7. En el inicio de sesión, si el dispositivo es nuevo, pulsa **Restaurar usuario y contraseña desde Google Drive** e inicia sesión con tu cuenta de Google.

### Notas sobre Google Drive
- El archivo de respaldo se llama `CobraPro-backup.json` y se actualiza en cada respaldo.
- El respaldo **no está cifrado**: contiene fotos de INE y el hash de la contraseña. Mantén tu cuenta de Google protegida y no compartas el archivo.
- Si Google muestra error 403, revisa que la Drive API esté habilitada, que tu correo esté en usuarios de prueba y que la SHA-1 registrada coincida con la APK instalada.
- En modo prueba de Google Cloud, solo los correos agregados como usuarios de prueba pueden conectar su cuenta.

## Estructura
- `src/types.ts` — modelos de datos (clientes, créditos, pagos, rutas, ajustes).
- `src/lib/` — lógica: almacenamiento IndexedDB, cálculo de créditos y calendario, WhatsApp, mapas, Google Drive, respaldo, utilidades.
- `src/store/AppContext.tsx` — estado global, autenticación, CRUD y respaldo automático.
- `src/components/` — componentes reutilizables (UI, fotos, ubicación con mapa, diálogo de WhatsApp).
- `src/screens/` — pantallas: login, inicio, clientes, créditos, cobros, rutas y ajustes.
- `android/` — proyecto Android generado por Capacitor + plugin nativo `CobraNativePlugin.java` (detección de WhatsApp y apertura de apps).
- `.env.example` — variable opcional del Web Client ID de Google.

## Notas técnicas y límites
- Los datos viven en el dispositivo en **IndexedDB** (con respaldo auxiliar en localStorage si IndexedDB falla).
- La detección de WhatsApp revisa si la app está instalada en el teléfono; no consulta si el número tiene cuenta de WhatsApp (eso requiere la API de negocios de Meta).
- El respaldo automático corre mientras la app está abierta o al abrirla/volver a ella; no usa un servicio en segundo plano del sistema.
- Las fotos se comprimen a JPEG (máx. 1600 px) antes de guardarse.
- Para producción: usa una keystore propia, evalúa cifrar el respaldo y revisa los avisos de privacidad de datos personales y ubicación.
