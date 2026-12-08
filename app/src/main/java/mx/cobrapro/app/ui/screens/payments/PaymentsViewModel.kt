package mx.cobrapro.app.ui.screens.payments

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.Client
import mx.cobrapro.app.data.Loan
import mx.cobrapro.app.data.Payment

data class PaymentsUiState(
    val payments: List<Payment> = emptyList(),
    val loans: List<Loan> = emptyList(),
    val clients: List<Client> = emptyList()
)

class PaymentsViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as CobraApp).database.dao()

    val uiState: StateFlow<PaymentsUiState> = combine(
        dao.payments(),
        dao.loans(),
        dao.clients()
    ) { payments, loans, clients ->
        PaymentsUiState(payments = payments, loans = loans, clients = clients)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), PaymentsUiState())

    /** Registra un abono a un crédito. Devuelve true si se guardó. */
    suspend fun addPayment(loanId: Long, amount: Double): Boolean {
        if (loanId <= 0 || amount <= 0.0) return false
        val loans = dao.loans().first()
        val loan = loans.firstOrNull { it.id == loanId } ?: return false
        dao.insertPayment(Payment(loanId = loan.id, clientId = loan.clientId, amount = amount))
        return true
    }
}
