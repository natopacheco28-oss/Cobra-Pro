package mx.cobrapro.app.ui.screens.routes

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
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
import androidx.compose.material.icons.filled.Route
import kotlinx.coroutines.launch
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.components.StatusChip
import mx.cobrapro.app.ui.components.StatusTone

@Composable
fun RoutesScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: RoutesViewModel = viewModel()
) {
    val routes by viewModel.routes.collectAsStateWithLifecycle()
    var showDialog by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Box(modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Text("Rutas de cobranza", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 20.dp))
            Text("Organiza cobradores y recorridos", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
            if (routes.isEmpty()) {
                EmptyState(
                    title = "No hay rutas creadas",
                    subtitle = "Agrega una ruta para organizar tus visitas",
                    icon = Icons.Default.Route,
                    modifier = Modifier.padding(top = 16.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.padding(top = 12.dp).padding(bottom = 88.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(routes, key = { it.id }) { route ->
                        SimpleRow(
                            title = route.name,
                            subtitle = route.collector.ifBlank { "Sin cobrador asignado" },
                            detail = "",
                            icon = Icons.Default.Route,
                            trailing = {
                                StatusChip(
                                    if (route.active) "ACTIVA" else "INACTIVA",
                                    if (route.active) StatusTone.SUCCESS else StatusTone.NEUTRAL
                                )
                            }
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
            Icon(Icons.Default.Add, contentDescription = "Agregar ruta")
        }
    }

    if (showDialog) {
        RouteDialog(
            onDismiss = { showDialog = false },
            onSave = { name, collector ->
                scope.launch {
                    val ok = viewModel.addRoute(name, collector)
                    onNotify(if (ok) "Ruta guardada" else "Escribe el nombre de la ruta")
                    if (ok) showDialog = false
                }
            }
        )
    }
}

@Composable
private fun RouteDialog(
    onDismiss: () -> Unit,
    onSave: (name: String, collector: String) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var collector by remember { mutableStateOf("") }
    var triedToSave by remember { mutableStateOf(false) }
    val nameInvalid = triedToSave && name.isBlank()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Nueva ruta") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre de ruta") },
                    isError = nameInvalid,
                    supportingText = { if (nameInvalid) Text("El nombre es obligatorio") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = collector,
                    onValueChange = { collector = it },
                    label = { Text("Cobrador") },
                    supportingText = { Text("Opcional") },
                    singleLine = true
                )
            }
        },
        confirmButton = {
            TextButton(onClick = {
                triedToSave = true
                if (name.isNotBlank()) onSave(name, collector)
            }) { Text("Guardar") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )
}
