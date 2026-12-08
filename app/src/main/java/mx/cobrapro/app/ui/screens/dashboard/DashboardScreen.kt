package mx.cobrapro.app.ui.screens.dashboard

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import mx.cobrapro.app.ui.components.EmptyState
import mx.cobrapro.app.ui.components.MetricCard
import mx.cobrapro.app.ui.components.SectionTitle
import mx.cobrapro.app.ui.components.SimpleRow
import mx.cobrapro.app.ui.util.formatMoney

@Composable
fun DashboardScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: DashboardViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Text("Resumen general", style = MaterialTheme.typography.headlineMedium)
        Text("Tu operación, de un vistazo", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.padding(top = 16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MetricCard("Clientes", state.clientCount.toString(), Icons.Default.People, Modifier.weight(1f))
            MetricCard("Créditos activos", state.activeLoans.toString(), Icons.Default.AccountBalance, Modifier.weight(1f))
        }
        Spacer(Modifier.padding(top = 10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MetricCard("Colocado", formatMoney(state.placedTotal), Icons.AutoMirrored.Filled.TrendingUp, Modifier.weight(1f))
            MetricCard("Rutas", state.routeCount.toString(), Icons.Default.Route, Modifier.weight(1f))
        }
        Spacer(Modifier.padding(top = 18.dp))
        SectionTitle("Actividad reciente")
        if (state.recentPayments.isEmpty()) {
            EmptyState(
                title = "Aún no hay cobros registrados",
                subtitle = "Los pagos que registres aparecerán aquí",
                icon = Icons.Default.Payments
            )
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                state.recentPayments.forEach { payment ->
                    SimpleRow(
                        title = "Abono registrado",
                        subtitle = formatMoney(payment.amount),
                        detail = "Cliente #${payment.clientId}",
                        icon = Icons.Default.Payments
                    )
                }
            }
        }
        Spacer(Modifier.padding(bottom = 16.dp))
    }
}
