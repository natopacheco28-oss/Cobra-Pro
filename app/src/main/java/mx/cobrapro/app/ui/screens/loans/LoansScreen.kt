package mx.cobrapro.app.ui.screens.loans

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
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
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ChevronRight
import kotlinx.coroutines.launch
import mx.cobrapro.app.data.Client
import mx.cobrapro.app.ui.components.ClientPhotoPicker
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.LocationPicker
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.components.StatusChip
import mx.cobrapro.app.ui.components.loanStatusTone
import mx.cobrapro.app.ui.util.formatMoney
import java.util.Locale

private val FREQUENCIES = listOf("DIARIO", "SEMANAL", "QUINCENAL", "MENSUAL")

@Composable
fun LoansScreen(
    onNotify: (String) -> Unit,
    onOpenLoan: (Long) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: LoansViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var showDialog by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Box(modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Text("Préstamos y créditos", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 20.dp))
            Text("Toca un crédito para ver su detalle", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
            if (state.loans.isEmpty()) {
                EmptyState(
                    title = "No hay créditos registrados",
                    subtitle = "Crea un crédito para comenzar",
                    icon = Icons.Default.AccountBalance,
                    modifier = Modifier.padding(top = 16.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.padding(top = 12.dp).padding(bottom = 88.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(state.loans, key = { it.id }) { loan ->
                        val clientName = state.clients.firstOrNull { it.id == loan.clientId }?.name ?: "Cliente #${loan.clientId}"
                        SimpleRow(
                            title = clientName,
                            subtitle = "${formatMoney(loan.total)} · ${loan.installments} pagos · ${loan.frequency}",
                            detail = "Capital ${formatMoney(loan.principal)} · Interés ${loan.interestPercent}%",
                            icon = Icons.Default.AccountBalance,
                            onClick = { onOpenLoan(loan.id) },
                            trailing = {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    StatusChip(loan.status, loanStatusTone(loan.status))
                                    Icon(Icons.Default.ChevronRight, contentDescription = "Ver detalle", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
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
            Icon(Icons.Default.Add, contentDescription = "Agregar crédito")
        }
    }

    if (showDialog) {
        LoanDialog(
            clients = state.clients,
            onDismiss = { showDialog = false },
            onNotify = onNotify,
            onSave = { clientId, principal, interest, installments, frequency, clientUpdate ->
                scope.launch {
                    if (clientUpdate != null) viewModel.updateClient(clientUpdate)
                    val ok = viewModel.addLoan(clientId, principal, interest, installments, frequency)
                    onNotify(if (ok) "Crédito guardado" else "Revisa los datos del crédito")
                    if (ok) showDialog = false
                }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LoanDialog(
    clients: List<Client>,
    onDismiss: () -> Unit,
    onNotify: (String) -> Unit,
    onSave: (clientId: Long, principal: Double, interest: Double, installments: Int, frequency: String, clientUpdate: Client?) -> Unit
) {
    var amount by remember { mutableStateOf("") }
    var interest by remember { mutableStateOf("10") }
    var count by remember { mutableStateOf("12") }
    var clientId by remember { mutableStateOf(clients.firstOrNull()?.id ?: 0L) }
    var frequency by remember { mutableStateOf("SEMANAL") }
    var freqExpanded by remember { mutableStateOf(false) }
    var triedToSave by remember { mutableStateOf(false) }

    val client = clients.firstOrNull { it.id == clientId }

    // Datos del solicitante que se capturan junto con el crédito
    var fotoCliente by remember(clientId) { mutableStateOf(client?.fotoClienteUri) }
    var fotoCasa by remember(clientId) { mutableStateOf(client?.fotoCasaUri) }
    var latText by remember(clientId) { mutableStateOf(client?.latitud?.let { "%.6f".format(Locale.US, it) } ?: "") }
    var lngText by remember(clientId) { mutableStateOf(client?.longitud?.let { "%.6f".format(Locale.US, it) } ?: "") }

    val amountValue = amount.toDoubleOrNull()
    val interestValue = interest.toDoubleOrNull()
    val countValue = count.toIntOrNull()
    val amountInvalid = triedToSave && (amountValue == null || amountValue <= 0.0)
    val interestInvalid = triedToSave && (interestValue == null || interestValue < 0.0)
    val countInvalid = triedToSave && (countValue == null || countValue <= 0)
    val latValue = latText.trim().replace(',', '.').toDoubleOrNull()
    val lngValue = lngText.trim().replace(',', '.').toDoubleOrNull()
    val latInvalid = triedToSave && latText.isNotBlank() && (latValue == null || latValue < -90.0 || latValue > 90.0)
    val lngInvalid = triedToSave && lngText.isNotBlank() && (lngValue == null || lngValue < -180.0 || lngValue > 180.0)
    val formValid = clientId > 0 && amountValue != null && amountValue > 0 &&
        interestValue != null && interestValue >= 0 && countValue != null && countValue > 0 &&
        !latInvalid && !lngInvalid &&
        (latText.isBlank() || latValue != null) && (lngText.isBlank() || lngValue != null)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Nuevo crédito") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).widthIn(max = 480.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (clients.isEmpty()) {
                    Text(
                        "Primero registra un cliente en la pestaña Clientes.",
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium
                    )
                } else {
                    Text("Cliente que solicita el crédito", style = MaterialTheme.typography.labelLarge)
                    clients.forEach { c ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.clickable { clientId = c.id }
                        ) {
                            RadioButton(selected = clientId == c.id, onClick = { clientId = c.id })
                            Text(c.name, style = MaterialTheme.typography.bodyMedium)
                        }
                    }

                    // Foto del solicitante, foto de su casa y ubicación exacta
                    Text("Datos del solicitante", style = MaterialTheme.typography.labelLarge)
                    ClientPhotoPicker(
                        fotoCliente = fotoCliente,
                        fotoCasa = fotoCasa,
                        onClienteChange = { fotoCliente = it },
                        onCasaChange = { fotoCasa = it },
                        onNotify = onNotify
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
                }
                OutlinedTextField(
                    value = amount,
                    onValueChange = { amount = it },
                    label = { Text("Capital (MXN)") },
                    isError = amountInvalid,
                    supportingText = { if (amountInvalid) Text("Ingresa un importe mayor a 0") }
                )
                OutlinedTextField(
                    value = interest,
                    onValueChange = { interest = it },
                    label = { Text("Interés (%)") },
                    isError = interestInvalid,
                    supportingText = { if (interestInvalid) Text("No puede ser negativo") }
                )
                OutlinedTextField(
                    value = count,
                    onValueChange = { count = it },
                    label = { Text("Número de pagos") },
                    isError = countInvalid,
                    supportingText = { if (countInvalid) Text("Debe ser al menos 1") }
                )
                ExposedDropdownMenuBox(
                    expanded = freqExpanded,
                    onExpandedChange = { freqExpanded = !freqExpanded }
                ) {
                    OutlinedTextField(
                        value = frequency,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("Frecuencia de pago") },
                        trailingIcon = {
                            ExposedDropdownMenuDefaults.TrailingIcon(expanded = freqExpanded)
                        },
                        modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable, true),
                        colors = ExposedDropdownMenuDefaults.outlinedTextFieldColors()
                    )
                    ExposedDropdownMenu(
                        expanded = freqExpanded,
                        onDismissRequest = { freqExpanded = false }
                    ) {
                        FREQUENCIES.forEach { option ->
                            DropdownMenuItem(
                                text = { Text(option) },
                                onClick = {
                                    frequency = option
                                    freqExpanded = false
                                }
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                triedToSave = true
                if (!formValid) return@TextButton
                // Si cambió algo del expediente del solicitante, se actualiza el cliente
                val origLat = client?.latitud?.let { "%.6f".format(Locale.US, it) } ?: ""
                val origLng = client?.longitud?.let { "%.6f".format(Locale.US, it) } ?: ""
                val clientUpdate = client?.takeIf {
                    fotoCliente != it.fotoClienteUri ||
                        fotoCasa != it.fotoCasaUri ||
                        latText.trim() != origLat ||
                        lngText.trim() != origLng
                }?.copy(
                    fotoClienteUri = fotoCliente,
                    fotoCasaUri = fotoCasa,
                    latitud = if (latText.isBlank()) null else latText.trim().replace(',', '.').toDoubleOrNull(),
                    longitud = if (lngText.isBlank()) null else lngText.trim().replace(',', '.').toDoubleOrNull()
                )
                onSave(clientId, amountValue!!, interestValue!!, countValue!!, frequency, clientUpdate)
            }) { Text("Guardar") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )
}
