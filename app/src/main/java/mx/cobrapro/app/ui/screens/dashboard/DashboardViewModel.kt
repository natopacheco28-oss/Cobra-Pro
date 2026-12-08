package mx.cobrapro.app.ui.screens.dashboard

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.Payment

data class DashboardUiState(
    val clientCount: Int = 0,
    val activeLoans: Int = 0,
    val placedTotal: Double = 0.0,
    val routeCount: Int = 0,
    val recentPayments: List<Payment> = emptyList()
)

class DashboardViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as CobraApp).database.dao()

    val uiState = combine(
        dao.clients(),
        dao.loans(),
        dao.routes(),
        dao.payments()
    ) { clients, loans, routes, payments ->
        val activos = loans.filter { it.status == "ACTIVO" }
        DashboardUiState(
            clientCount = clients.size,
            activeLoans = activos.size,
            placedTotal = activos.sumOf { it.total },
            routeCount = routes.size,
            recentPayments = payments.take(5)
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DashboardUiState())
}
