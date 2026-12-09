package mx.cobrapro.app.ui.screens.clients

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Spacer
import android.content.Context
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import androidx.compose.ui.layout.ContentScale
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Person
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.launch
import mx.cobrapro.app.data.Client
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.util.copyImageToAppStorage
import mx.cobrapro.app.ui.util.createClientPhotoFile
import mx.cobrapro.app.ui.util.deleteAppPhoto
import mx.cobrapro.app.ui.util.openClientInMaps
import mx.cobrapro.app.ui.util.photoUri
import java.io.File
import java.util.Locale

private enum class PhotoTarget { CLIENTE, CASA }

@Composable
fun ClientsScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: ClientsViewModel = viewModel()
) {
    val context = LocalContext.current
    val clients by viewModel.clients.collectAsStateWithLifecycle()
    var showDialog by remember { mutableStateOf(false) }
    var editingClient by remember { mutableStateOf<Client?>(null) }
    val scope = rememberCoroutineScope()

    Box(modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Text("Clientes", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 20.dp))
            Text("Directorio y expedientes", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
            if (clients.isEmpty()) {
                EmptyState(
                    title = "Todavía no tienes clientes",
                    subtitle = "Pulsa + para registrar el primero",
                    icon = Icons.Default.Person,
                    modifier = Modifier.padding(top = 16.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.padding(top = 12.dp).padding(bottom = 88.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(clients, key = { it.id }) { client ->
                        ClientRow(
                            client = client,
                            onClick = {
                                editingClient = client
                                showDialog = true
                            },
                            onMapClick = {
                                val opened = openClientInMaps(
                                    context = context,
                                    clientName = client.name,
                                    direccionTexto = client.direccionTexto,
                                    latitud = client.latitud,
                                    longitud = client.longitud
                                )
                                if (!opened) onNotify("Agrega dirección o GPS al cliente")
                            }
                        )
                    }
                }
            }
        }
        FloatingActionButton(
            onClick = {
                editingClient = null
                showDialog = true
            },
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = MaterialTheme.colorScheme.onPrimary,
            shape = MaterialTheme.shapes.large,
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp)
        ) {
            Icon(Icons.Default.Add, contentDescription = "Agregar cliente")
        }
    }

    if (showDialog) {
        ClientDialog(
            initial = editingClient,
            onDismiss = { showDialog = false },
            onNotify = onNotify,
            onSave = { draft ->
                scope.launch {
                    when (val result = viewModel.saveClient(draft)) {
                        is SaveResult.Success -> {
                            onNotify(if (draft.id != null) "Cliente actualizado" else "Cliente guardado")
                            showDialog = false
                        }
                        is SaveResult.Error -> onNotify(result.message)
                    }
                }
            }
        )
    }
}

@Composable
private fun ClientRow(
    client: Client,
    onClick: () -> Unit,
    onMapClick: () -> Unit
) {
    val coords = if (client.latitud != null && client.longitud != null) {
        " · %.5f, %.5f".format(Locale.US, client.latitud, client.longitud)
    } else ""
    SimpleRow(
        title = client.name,
        subtitle = client.phone.ifBlank { "Sin teléfono" },
        detail = (client.direccionTexto.ifBlank { "Sin dirección" } + coords),
        icon = Icons.Default.Person,
        onClick = onClick,
        leading = {
            val photo = client.fotoClienteUri
            if (!photo.isNullOrBlank() && File(photo).exists()) {
                AsyncImage(
                    model = File(photo),
                    contentDescription = "Foto de ${client.name}",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(44.dp).clip(CircleShape)
                )
            } else {
                Box(
                    Modifier.size(44.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.Person, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                }
            }
        },
        trailing = {
            IconButton(onClick = onMapClick) {
                Icon(Icons.Default.Map, contentDescription = "Ver en mapa", tint = MaterialTheme.colorScheme.primary)
            }
        }
    )
}

@Composable
private fun ClientDialog(
    initial: Client?,
    onDismiss: () -> Unit,
    onNotify: (String) -> Unit,
    onSave: (ClientDraft) -> Unit
) {
    val context = LocalContext.current

    var name by remember(initial?.id) { mutableStateOf(initial?.name ?: "") }
    var phone by remember(initial?.id) { mutableStateOf(initial?.phone ?: "") }
    var address by remember(initial?.id) { mutableStateOf(initial?.direccionTexto ?: "") }
    var notes by remember(initial?.id) { mutableStateOf(initial?.notes ?: "") }
    var latText by remember(initial?.id) { mutableStateOf(initial?.latitud?.let { "%.6f".format(Locale.US, it) } ?: "") }
    var lngText by remember(initial?.id) { mutableStateOf(initial?.longitud?.let { "%.6f".format(Locale.US, it) } ?: "") }
    var fotoCliente by remember(initial?.id) { mutableStateOf(initial?.fotoClienteUri) }
    var fotoCasa by remember(initial?.id) { mutableStateOf(initial?.fotoCasaUri) }

    var triedToSave by remember { mutableStateOf(false) }
    var locating by remember { mutableStateOf(false) }
    var photoTarget by remember { mutableStateOf<PhotoTarget?>(null) }
    var photoChooserOpen by remember { mutableStateOf(false) }
    var pendingCameraFile by remember { mutableStateOf<File?>(null) }

    val fusedLocationClient = remember { LocationServices.getFusedLocationProviderClient(context) }

    fun setCoordinates(latitude: Double, longitude: Double) {
        latText = "%.6f".format(Locale.US, latitude)
        lngText = "%.6f".format(Locale.US, longitude)
        locating = false
        onNotify("Ubicación capturada")
    }

    fun fetchLocation() {
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val gpsOn = lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
        val netOn = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
        if (!gpsOn && !netOn) {
            onNotify("Activa el GPS y vuelve a intentar")
            try {
                context.startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))
            } catch (_: Exception) {
                // Sin pantalla de ajustes disponible
            }
            return
        }
        locating = true
        try {
            fusedLocationClient.lastLocation
                .addOnSuccessListener { last ->
                    if (last != null) {
                        setCoordinates(last.latitude, last.longitude)
                    } else {
                        val cts = CancellationTokenSource()
                        fusedLocationClient.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cts.token)
                            .addOnSuccessListener { current ->
                                if (current != null) setCoordinates(current.latitude, current.longitude)
                                else { locating = false; onNotify("No se pudo obtener la ubicación, intenta de nuevo") }
                            }
                            .addOnFailureListener { locating = false; onNotify("Error al obtener la ubicación") }
                    }
                }
                .addOnFailureListener { locating = false; onNotify("Error al obtener la ubicación") }
        } catch (e: SecurityException) {
            locating = false
            onNotify("Permiso de ubicación denegado")
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        if (perms[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            perms[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        ) {
            fetchLocation()
        } else {
            onNotify("Permiso de ubicación denegado")
        }
    }

    fun onGpsClick() {
        val fine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (fine || coarse) {
            fetchLocation()
        } else {
            locationPermissionLauncher.launch(
                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            )
        }
    }

    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { success ->
        val file = pendingCameraFile
        if (success && file != null) {
            if (photoTarget == PhotoTarget.CLIENTE) fotoCliente = file.absolutePath else fotoCasa = file.absolutePath
        } else {
            file?.delete()
        }
        pendingCameraFile = null
        photoTarget = null
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            val target = photoTarget
            if (target != null) {
                val file = createClientPhotoFile(context)
                pendingCameraFile = file
                cameraLauncher.launch(photoUri(context, file))
            }
        } else {
            onNotify("Se necesita permiso de cámara")
            photoTarget = null
        }
    }

    fun launchCamera(target: PhotoTarget) {
        photoTarget = target
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            val file = createClientPhotoFile(context)
            pendingCameraFile = file
            cameraLauncher.launch(photoUri(context, file))
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    val galleryLauncher = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            val copied = copyImageToAppStorage(context, uri)
            if (copied != null) {
                if (photoTarget == PhotoTarget.CLIENTE) fotoCliente = copied else fotoCasa = copied
            } else {
                onNotify("No se pudo copiar la imagen")
            }
        }
        photoTarget = null
    }

    val nameInvalid = triedToSave && name.isBlank()
    val latValue = latText.trim().replace(',', '.').toDoubleOrNull()
    val lngValue = lngText.trim().replace(',', '.').toDoubleOrNull()
    val latInvalid = triedToSave && latText.isNotBlank() && (latValue == null || latValue < -90.0 || latValue > 90.0)
    val lngInvalid = triedToSave && lngText.isNotBlank() && (lngValue == null || lngValue < -180.0 || lngValue > 180.0)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initial == null) "Nuevo cliente" else "Editar cliente") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).widthIn(max = 480.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Fotos: cliente y fachada
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
                    PhotoCard(
                        label = "Foto del Cliente",
                        path = fotoCliente,
                        placeholderIcon = Icons.Default.Person,
                        onClick = { photoTarget = PhotoTarget.CLIENTE; photoChooserOpen = true },
                        onRemove = {
                            deleteAppPhoto(context, fotoCliente)
                            fotoCliente = null
                        },
                        modifier = Modifier.weight(1f)
                    )
                    PhotoCard(
                        label = "Foto de la Casa",
                        path = fotoCasa,
                        placeholderIcon = Icons.Default.Home,
                        onClick = { photoTarget = PhotoTarget.CASA; photoChooserOpen = true },
                        onRemove = {
                            deleteAppPhoto(context, fotoCasa)
                            fotoCasa = null
                        },
                        modifier = Modifier.weight(1f)
                    )
                }

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre completo *") },
                    isError = nameInvalid,
                    supportingText = { if (nameInvalid) Text("El nombre es obligatorio") },
                    singleLine = true,
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Teléfono") },
                    supportingText = { Text("Opcional") },
                    singleLine = true,
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = address,
                    onValueChange = { address = it },
                    label = { Text("Dirección y referencias") },
                    supportingText = { Text("Calle, número, cruzamientos, colonia y referencias (ej. frente a la tienda)") },
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                    minLines = 2,
                    maxLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )

                // Ubicación
                Text("Ubicación GPS (opcional)", style = MaterialTheme.typography.labelLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedTextField(
                        value = latText,
                        onValueChange = { latText = it },
                        label = { Text("Latitud") },
                        isError = latInvalid,
                        supportingText = { if (latInvalid) Text("-90 a 90") },
                        singleLine = true,
                        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = lngText,
                        onValueChange = { lngText = it },
                        label = { Text("Longitud") },
                        isError = lngInvalid,
                        supportingText = { if (lngInvalid) Text("-180 a 180") },
                        singleLine = true,
                        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedButton(
                    onClick = { onGpsClick() },
                    enabled = !locating,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    if (locating) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        Spacer(Modifier.width(8.dp))
                        Text("Obteniendo ubicación…")
                    } else {
                        Icon(Icons.Default.MyLocation, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.width(8.dp))
                        Text("Obtener ubicación GPS actual")
                    }
                }
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Notas (opcional)") },
                    minLines = 1,
                    maxLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            TextButton(onClick = {
                triedToSave = true
                val lat = if (latText.isBlank()) null else latText.trim().replace(',', '.').toDoubleOrNull()
                val lng = if (lngText.isBlank()) null else lngText.trim().replace(',', '.').toDoubleOrNull()
                val latOk = latText.isBlank() || (lat != null && lat in -90.0..90.0)
                val lngOk = lngText.isBlank() || (lng != null && lng in -180.0..180.0)
                if (name.isBlank() || !latOk || !lngOk) return@TextButton
                onSave(
                    ClientDraft(
                        id = initial?.id,
                        name = name,
                        phone = phone,
                        direccionTexto = address,
                        notes = notes,
                        latitud = lat,
                        longitud = lng,
                        fotoClienteUri = fotoCliente,
                        fotoCasaUri = fotoCasa
                    )
                )
            }) { Text("Guardar") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )

    if (photoChooserOpen) {
        AlertDialog(
            onDismissRequest = { photoChooserOpen = false },
            title = { Text(if (photoTarget == PhotoTarget.CLIENTE) "Foto del cliente" else "Foto de la casa") },
            text = { Text("¿Cómo quieres agregar la foto?") },
            confirmButton = {
                TextButton(onClick = {
                    photoChooserOpen = false
                    photoTarget?.let { launchCamera(it) }
                }) { Text("Tomar foto") }
            },
            dismissButton = {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    val hasPhoto = if (photoTarget == PhotoTarget.CLIENTE) fotoCliente != null else fotoCasa != null
                    if (hasPhoto) {
                        TextButton(onClick = {
                            if (photoTarget == PhotoTarget.CLIENTE) { deleteAppPhoto(context, fotoCliente); fotoCliente = null } else { deleteAppPhoto(context, fotoCasa); fotoCasa = null }
                            photoChooserOpen = false
                        }) { Text("Eliminar", color = MaterialTheme.colorScheme.error) }
                    }
                    TextButton(onClick = {
                        photoChooserOpen = false
                        photoTarget?.let { galleryLauncher.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
                    }) { Text("Galería") }
                }
            }
        )
    }
}

@Composable
private fun PhotoCard(
    label: String,
    path: String?,
    placeholderIcon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
    onRemove: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Box {
            Surface(
                onClick = onClick,
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier.fillMaxWidth().height(112.dp)
            ) {
                Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
                    if (!path.isNullOrBlank() && File(path).exists()) {
                        AsyncImage(
                            model = File(path),
                            contentDescription = label,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(16.dp))
                        )
                    } else {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(placeholderIcon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(32.dp))
                            Spacer(Modifier.height(4.dp))
                            Text("Tocar para agregar", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
            if (!path.isNullOrBlank()) {
                IconButton(
                    onClick = onRemove,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(4.dp)
                        .size(26.dp)
                        .background(color = androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.55f), shape = CircleShape)
                ) {
                    Icon(Icons.Default.Close, contentDescription = "Quitar foto", tint = androidx.compose.ui.graphics.Color.White, modifier = Modifier.size(16.dp))
                }
            }
        }
        Spacer(Modifier.height(4.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
