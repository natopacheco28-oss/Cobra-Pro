package mx.cobrapro.app.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.runtime.LaunchedEffect

/**
 * Diálogo de registro de abono.
 * @param loans lista de créditos disponibles (id a etiqueta visible).
 * @param fixedLoanId si no es null, el crédito no se puede cambiar y se oculta el selector.
 * @param amountHint texto de ayuda opcional (ej. cuota estimada).
 */
@Composable
fun PaymentDialog(
    loans: List<Pair<Long, String>>,
    fixedLoanId: Long? = null,
    amountHint: String? = null,
    onDismiss: () -> Unit,
    onSave: (loanId: Long, amount: Double) -> Unit
) {
    var amount by remember { mutableStateOf("") }
    var loanId by remember { mutableStateOf(fixedLoanId ?: loans.firstOrNull()?.first ?: 0L) }
    var triedToSave by remember { mutableStateOf(false) }

    LaunchedEffect(fixedLoanId) {
        if (fixedLoanId != null) loanId = fixedLoanId
    }

    val amountValue = amount.toDoubleOrNull()
    val amountInvalid = triedToSave && (amountValue == null || amountValue <= 0.0)
    val formValid = loanId > 0 && amountValue != null && amountValue > 0.0

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Registrar abono") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).widthIn(max = 420.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (fixedLoanId == null) {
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
                                modifier = Modifier.fillMaxWidth().clickable { loanId = id }
                            ) {
                                RadioButton(selected = loanId == id, onClick = { loanId = id })
                                Text(label, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
                OutlinedTextField(
                    value = amount,
                    onValueChange = { amount = it },
                    label = { Text("Importe (MXN)") },
                    isError = amountInvalid,
                    supportingText = {
                        if (amountInvalid) Text("Ingresa un importe mayor a 0")
                        else if (amountHint != null) Text(amountHint)
                    },
                    singleLine = true,
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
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
