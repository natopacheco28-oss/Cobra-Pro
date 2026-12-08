package mx.cobrapro.app.ui.screens.clients

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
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
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Person
import kotlinx.coroutines.launch
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.SimpleRow

@Composable
fun ClientsScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: ClientsViewModel = viewModel()
) {
    val clients by viewModel.clients.collectAsStateWithLifecycle()
    var showDialog by remember { mutableStateOf(false) }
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
                        SimpleRow(
                            title = client.name,
                            subtitle = client.phone.ifBlank { "Sin teléfono" },
                            detail = client.address,
                            icon = Icons.Default.Person
                        )
                    }
                }
            }
        }
        FloatingActionButton(
            onClick = { showDialog = true },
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
            onDismiss = { showDialog = false },
            onSave = { name, phone, address ->
                scope.launch {
                    val ok = viewModel.addClient(name, phone, address)
                    onNotify(if (ok) "Cliente guardado" else "Escribe el nombre del cliente")
                    if (ok) showDialog = false
                }
            }
        )
    }
}

@Composable
private fun ClientDialog(
    onDismiss: () -> Unit,
    onSave: (name: String, phone: String, address: String) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var address by remember { mutableStateOf("") }
    var triedToSave by remember { mutableStateOf(false) }
    val nameInvalid = triedToSave && name.isBlank()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Nuevo cliente") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre completo") },
                    isError = nameInvalid,
                    supportingText = { if (nameInvalid) Text("El nombre es obligatorio") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Teléfono") },
                    supportingText = { Text("Opcional") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = address,
                    onValueChange = { address = it },
                    label = { Text("Dirección") },
                    supportingText = { Text("Opcional") },
                    singleLine = true
                )
            }
        },
        confirmButton = {
            TextButton(onClick = {
                triedToSave = true
                if (name.isNotBlank()) onSave(name, phone, address)
            }) { Text("Guardar") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )
}
