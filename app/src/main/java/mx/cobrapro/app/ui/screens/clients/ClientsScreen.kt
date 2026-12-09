package mx.cobrapro.app.ui.screens.clients

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import androidx.compose.ui.layout.ContentScale
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Person
import kotlinx.coroutines.launch
import mx.cobrapro.app.data.Client
import mx.cobrapro.app.ui.components.ClientPhotoPicker
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.LocationPicker
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.util.openClientInMaps
import java.io.File
import java.util.Locale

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
    var name by remember(initial?.id) { mutableStateOf(initial?.name ?: "") }
    var phone by remember(initial?.id) { mutableStateOf(initial?.phone ?: "") }
    var address by remember(initial?.id) { mutableStateOf(initial?.direccionTexto ?: "") }
    var notes by remember(initial?.id) { mutableStateOf(initial?.notes ?: "") }
    var latText by remember(initial?.id) { mutableStateOf(initial?.latitud?.let { "%.6f".format(Locale.US, it) } ?: "") }
    var lngText by remember(initial?.id) { mutableStateOf(initial?.longitud?.let { "%.6f".format(Locale.US, it) } ?: "") }
    var fotoCliente by remember(initial?.id) { mutableStateOf(initial?.fotoClienteUri) }
    var fotoCasa by remember(initial?.id) { mutableStateOf(initial?.fotoCasaUri) }
    var triedToSave by remember { mutableStateOf(false) }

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
                ClientPhotoPicker(
                    fotoCliente = fotoCliente,
                    fotoCasa = fotoCasa,
                    onClienteChange = { fotoCliente = it },
                    onCasaChange = { fotoCasa = it },
                    onNotify = onNotify
                )

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre completo *") },
                    isError = nameInvalid,
                    supportingText = { if (nameInvalid) Text("El nombre es obligatorio") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Teléfono") },
                    supportingText = { Text("Opcional") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = address,
                    onValueChange = { address = it },
                    label = { Text("Dirección y referencias") },
                    supportingText = { Text("Calle, número, cruzamientos, colonia y referencias (ej. frente a la tienda)") },
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                    minLines = 2,
                    maxLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
                LocationPicker(
                    latText = latText,
                    lngText = lngText,
                    onLatChange = { latText = it },
                    onLngChange = { lngText = it },
                    latError = latInvalid,
                    lngError = lngInvalid,
                    onNotify = onNotify
                )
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
}
