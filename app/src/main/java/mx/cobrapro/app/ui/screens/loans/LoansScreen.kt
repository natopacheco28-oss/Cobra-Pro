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
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Add
import kotlinx.coroutines.launch
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.components.StatusChip
import mx.cobrapro.app.ui.components.loanStatusTone
import mx.cobrapro.app.ui.util.formatMoney

private val FREQUENCIES = listOf("DIARIO", "SEMANAL", "QUINCENAL", "MENSUAL")

@Composable
fun LoansScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: LoansViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var showDialog by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Box(modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Text("Préstamos y créditos", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 20.dp))
            Text("Control de capital, intereses y plazos", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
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
                            trailing = { StatusChip(loan.status, loanStatusTone(loan.status)) }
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
            clientNames = state.clients.map { it.id to it.name },
            onDismiss = { showDialog = false },
            onSave = { clientId, principal, interest, installments, frequency ->
                scope.launch {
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
    clientNames: List<Pair<Long, String>>,
    onDismiss: () -> Unit,
    onSave: (clientId: Long, principal: Double, interest: Double, installments: Int, frequency: String) -> Unit
) {
    var amount by remember { mutableStateOf("") }
    var interest by remember { mutableStateOf("10") }
    var count by remember { mutableStateOf("12") }
    var clientId by remember { mutableStateOf(clientNames.firstOrNull()?.first ?: 0L) }
    var frequency by remember { mutableStateOf("SEMANAL") }
    var freqExpanded by remember { mutableStateOf(false) }
    var triedToSave by remember { mutableStateOf(false) }

    val amountValue = amount.toDoubleOrNull()
    val interestValue = interest.toDoubleOrNull()
    val countValue = count.toIntOrNull()
    val amountInvalid = triedToSave && (amountValue == null || amountValue <= 0.0)
    val interestInvalid = triedToSave && (interestValue == null || interestValue < 0.0)
    val countInvalid = triedToSave && (countValue == null || countValue <= 0)
    val formValid = clientId > 0 && amountValue != null && amountValue > 0 &&
        interestValue != null && interestValue >= 0 && countValue != null && countValue > 0

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Nuevo crédito") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).widthIn(max = 420.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (clientNames.isEmpty()) {
                    Text(
                        "Primero registra un cliente en la pestaña Clientes.",
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium
                    )
                } else {
                    Text("Cliente", style = MaterialTheme.typography.labelLarge)
                    clientNames.forEach { (id, name) ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.clickable { clientId = id }
                        ) {
                            RadioButton(selected = clientId == id, onClick = { clientId = id })
                            Text(name, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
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
                if (formValid) {
                    onSave(clientId, amountValue!!, interestValue!!, countValue!!, frequency)
                }
            }) { Text("Guardar") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )
}
