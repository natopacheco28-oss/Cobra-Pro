package mx.cobrapro.app.ui.screens.payments

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Payments
import kotlinx.coroutines.launch
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.util.formatDate
import mx.cobrapro.app.ui.util.formatMoney

@Composable
fun PaymentsScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: PaymentsViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var showDialog by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Box(modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Text("Cobranza", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 20.dp))
            Text("Abonos, pagos y liquidaciones", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
            if (state.payments.isEmpty()) {
                EmptyState(
                    title = "Sin movimientos de cobro",
                    subtitle = "Registra un pago para ver el historial",
                    icon = Icons.Default.Payments,
                    modifier = Modifier.padding(top = 16.dp)
                )
            } else {
                LazyColumn(
                    modifier = Modifier.padding(top = 12.dp).padding(bottom = 88.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(state.payments, key = { it.id }) { payment ->
                        val clientName = state.clients.firstOrNull { it.id == payment.clientId }?.name
                            ?: "Cliente #${payment.clientId}"
                        SimpleRow(
                            title = clientName,
                            subtitle = "${formatMoney(payment.amount)} · ${payment.method.lowercase().replaceFirstChar { it.uppercase() }}",
                            detail = "Crédito #${payment.loanId} · ${formatDate(payment.paidAt)}",
                            icon = Icons.Default.Payments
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
            Icon(Icons.Default.Add, contentDescription = "Registrar abono")
        }
    }

    if (showDialog) {
        val clientNameById = state.clients.associate { it.id to it.name }
        PaymentDialog(
            loans = state.loans.map { it.id to ("Crédito #${it.id} · ${clientNameById[it.clientId] ?: "Cliente #${it.clientId}"} · ${formatMoney(it.total)}") },
            onDismiss = { showDialog = false },
            onSave = { loanId, amount ->
                scope.launch {
                    val ok = viewModel.addPayment(loanId, amount)
                    onNotify(if (ok) "Abono registrado" else "Revisa el importe del abono")
                    if (ok) showDialog = false
                }
            }
        )
    }
}

@Composable
private fun PaymentDialog(
    loans: List<Pair<Long, String>>,
    onDismiss: () -> Unit,
    onSave: (loanId: Long, amount: Double) -> Unit
) {
    var amount by remember { mutableStateOf("") }
    var loanId by remember { mutableStateOf(loans.firstOrNull()?.first ?: 0L) }
    var triedToSave by remember { mutableStateOf(false) }

    val amountValue = amount.toDoubleOrNull()
    val amountInvalid = triedToSave && (amountValue == null || amountValue <= 0.0)
    val formValid = loanId > 0 && amountValue != null && amountValue > 0.0

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Registrar abono") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (loans.isEmpty()) {
                    Text(
                        "No hay créditos para cobrar. Crea un crédito primero.",
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium
                    )
                } else {
                    Text("Crédito", style = MaterialTheme.typography.labelLarge)
                    loans.forEach { (id, label) ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.clickable { loanId = id }
                        ) {
                            RadioButton(selected = loanId == id, onClick = { loanId = id })
                            Text(label, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
                OutlinedTextField(
                    value = amount,
                    onValueChange = { amount = it },
                    label = { Text("Importe (MXN)") },
                    isError = amountInvalid,
                    supportingText = { if (amountInvalid) Text("Ingresa un importe mayor a 0") },
                    singleLine = true
                )
            }
        },
        confirmButton = {
            TextButton(onClick = {
                triedToSave = true
                if (formValid) onSave(loanId, amountValue!!)
            }) { Text("Guardar") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )
}
