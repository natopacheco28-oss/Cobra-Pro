package mx.cobrapro.app.ui.screens.loans

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.background
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Person
import kotlinx.coroutines.launch
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.PaymentDialog
import mx.cobrapro.app.ui.components.SectionTitle
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.components.StatusChip
import mx.cobrapro.app.ui.components.loanStatusTone
import mx.cobrapro.app.ui.util.formatDate
import mx.cobrapro.app.ui.util.formatMoney
import mx.cobrapro.app.ui.util.openClientInMaps
import java.io.File
import java.util.Calendar
import java.util.Locale

@Composable
fun LoanDetailScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: LoanDetailViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var showPaymentDialog by remember { mutableStateOf(false) }
    var photoToPreview by remember { mutableStateOf<String?>(null) }
    var showSchedule by remember { mutableStateOf(false) }

    val loan = state.loan
    val client = state.client

    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        if (loan == null) {
            EmptyState(
                title = "Crédito no encontrado",
                subtitle = "Es posible que el crédito haya sido eliminado",
                modifier = Modifier.padding(top = 32.dp)
            )
            return@Column
        }

        // Encabezado del cliente
        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Row(
                Modifier.fillMaxWidth().padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                val photo = client?.fotoClienteUri
                if (!photo.isNullOrBlank() && File(photo).exists()) {
                    AsyncImage(
                        model = File(photo),
                        contentDescription = "Foto de ${client.name}",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.size(72.dp).clip(CircleShape).clickable { photoToPreview = photo }
                    )
                } else {
                    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.size(72.dp)) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(Icons.Default.Person, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(36.dp))
                        }
                    }
                }
                Column(Modifier.weight(1f)) {
                    Text(client?.name ?: "Cliente #${loan.clientId}", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text(client?.phone?.ifBlank { "Sin teléfono" } ?: "", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (!client?.direccionTexto.isNullOrBlank()) {
                        Text(client!!.direccionTexto, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                StatusChip(loan.status, loanStatusTone(loan.status))
            }
            if (client != null && (client.direccionTexto.isNotBlank() || (client.latitud != null && client.longitud != null))) {
                OutlinedButton(
                    onClick = {
                        val opened = openClientInMaps(
                            context = context,
                            clientName = client.name,
                            direccionTexto = client.direccionTexto,
                            latitud = client.latitud,
                            longitud = client.longitud
                        )
                        if (!opened) onNotify("Agrega dirección o GPS al cliente")
                    },
                    modifier = Modifier.padding(horizontal = 16.dp).padding(bottom = 14.dp).fillMaxWidth()
                ) {
                    Icon(Icons.Default.Map, contentDescription = null)
                    Spacer(Modifier.size(8.dp))
                    Text("Ver ubicación en mapa")
                }
            } else {
                Spacer(Modifier.height(14.dp))
            }
        }

        Spacer(Modifier.height(14.dp))

        // Resumen del crédito
        SectionTitle("Resumen del crédito")
        val cuota = if (loan.installments > 0) loan.total / loan.installments else loan.total
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MiniStat("Capital", formatMoney(loan.principal), Modifier.weight(1f))
            MiniStat("Interés", "${loan.interestPercent}%", Modifier.weight(1f))
            MiniStat("Total", formatMoney(loan.total), Modifier.weight(1f))
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MiniStat("Cuota estimada", formatMoney(cuota), Modifier.weight(1f))
            MiniStat("N° de pagos", loan.installments.toString(), Modifier.weight(1f))
            MiniStat("Frecuencia", loan.frequency.lowercase().replaceFirstChar { it.uppercase(Locale.getDefault()) }, Modifier.weight(1f))
        }
        Spacer(Modifier.height(10.dp))
        MiniStat("Fecha de inicio", formatDate(loan.startDate), Modifier.fillMaxWidth())

        Spacer(Modifier.height(14.dp))

        // Avance de cobro
        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
            Column(Modifier.padding(14.dp)) {
                Text("Cobrado ${formatMoney(state.paidTotal)} de ${formatMoney(loan.total)}", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSecondaryContainer)
                Spacer(Modifier.height(8.dp))
                val pct = if (loan.total > 0) (state.paidTotal / loan.total).coerceIn(0.0, 1.0) else 0.0
                LinearProgressIndicator(
                    progress = { pct.toFloat() },
                    modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)),
                    color = MaterialTheme.colorScheme.secondary
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    "Restante: ${formatMoney((loan.total - state.paidTotal).coerceAtLeast(0.0))} · ${"%.1f".format(Locale.US, pct * 100)}% liquidado",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSecondaryContainer
                )
            }
        }

        Spacer(Modifier.height(14.dp))

        // Expediente fotográfico
        SectionTitle("Expediente del solicitante")
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            PhotoThumb("Foto del cliente", client?.fotoClienteUri, Modifier.weight(1f)) { photoToPreview = it }
            PhotoThumb("Foto de la casa", client?.fotoCasaUri, Modifier.weight(1f)) { photoToPreview = it }
        }

        Spacer(Modifier.height(14.dp))

        // Historial de pagos
        SectionTitle("Historial de pagos (${state.payments.size})")
        if (state.payments.isEmpty()) {
            EmptyState(
                title = "Aún no hay pagos registrados",
                subtitle = "Los abonos que registres para este crédito aparecerán aquí",
                icon = Icons.Default.Payments
            )
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                state.payments.forEach { payment ->
                    SimpleRow(
                        title = formatMoney(payment.amount),
                        subtitle = "Abono #${payment.id} · ${formatDate(payment.paidAt)}",
                        detail = payment.method.lowercase().replaceFirstChar { it.uppercase() },
                        icon = Icons.Default.Payments
                    )
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        Button(
            onClick = { showPaymentDialog = true },
            modifier = Modifier.fillMaxWidth().height(52.dp)
        ) {
            Icon(Icons.Default.Payments, contentDescription = null)
            Spacer(Modifier.size(8.dp))
            Text("Registrar abono")
        }

        Spacer(Modifier.height(8.dp))

        // Calendario estimado (expandible)
        OutlinedButton(onClick = { showSchedule = !showSchedule }, modifier = Modifier.fillMaxWidth()) {
            Text(if (showSchedule) "Ocultar calendario estimado" else "Ver calendario estimado de pagos")
        }
        if (showSchedule) {
            Spacer(Modifier.height(8.dp))
            val schedule = remember(loan.id, loan.installments, loan.startDate, loan.frequency, cuota) {
                buildSchedule(loan.installments, loan.startDate, loan.frequency, cuota)
            }
            var cumulative = 0.0
            schedule.forEachIndexed { index, (date, amount) ->
                cumulative += amount
                val covered = state.paidTotal >= cumulative - 0.005
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("Cuota ${index + 1} de ${loan.installments}", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                        Text(formatDate(date), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Text(formatMoney(amount), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                }
                androidx.compose.material3.HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
            Text(
                "Fechas y montos estimados con distribución simple del total; la aplicación real de abonos puede variar.",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 6.dp)
            )
        }

        Spacer(Modifier.height(24.dp))
    }

    if (showPaymentDialog && loan != null) {
        PaymentDialog(
            loans = listOf(loan.id to "Crédito #${loan.id} · ${client?.name ?: ""}"),
            fixedLoanId = loan.id,
            amountHint = "Cuota estimada: ${formatMoney(if (loan.installments > 0) loan.total / loan.installments else loan.total)}",
            onDismiss = { showPaymentDialog = false },
            onSave = { _, amount ->
                scope.launch {
                    val ok = viewModel.addPayment(amount)
                    onNotify(if (ok) "Abono registrado" else "No se pudo registrar el abono")
                    if (ok) showPaymentDialog = false
                }
            }
        )
    }

    photoToPreview?.let { path ->
        Dialog(onDismissRequest = { photoToPreview = null }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
            Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black)) {
                AsyncImage(
                    model = File(path),
                    contentDescription = "Foto ampliada",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.fillMaxSize()
                )
                IconButton(onClick = { photoToPreview = null }, modifier = Modifier.align(Alignment.TopEnd).padding(16.dp)) {
                    Icon(Icons.Default.Close, contentDescription = "Cerrar", tint = androidx.compose.ui.graphics.Color.White)
                }
            }
        }
    }
}

@Composable
private fun MiniStat(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(Modifier.padding(12.dp)) {
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, maxLines = 1)
            Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun PhotoThumb(label: String, path: String?, modifier: Modifier = Modifier, onClick: (String) -> Unit) {
    Column(modifier = modifier) {
        if (!path.isNullOrBlank() && File(path).exists()) {
            AsyncImage(
                model = File(path),
                contentDescription = label,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(120.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .clickable { onClick(path) }
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(120.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant),
                contentAlignment = Alignment.Center
            ) {
                Text("Sin foto", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Spacer(Modifier.height(4.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

private fun buildSchedule(installments: Int, startMillis: Long, frequency: String, cuota: Double): List<Pair<Long, Double>> {
    val cal = Calendar.getInstance().apply { timeInMillis = startMillis }
    return (1..installments).map { i ->
        when (frequency.uppercase()) {
            "DIARIO" -> cal.add(Calendar.DAY_OF_YEAR, 1)
            "SEMANAL" -> cal.add(Calendar.DAY_OF_YEAR, 7)
            "QUINCENAL" -> cal.add(Calendar.DAY_OF_YEAR, 15)
            else -> cal.add(Calendar.MONTH, 1)
        }
        cal.timeInMillis to cuota
    }
}
