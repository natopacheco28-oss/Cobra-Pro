package mx.cobrapro.app.ui.screens.loans

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.Client
import mx.cobrapro.app.data.Loan
import mx.cobrapro.app.data.Payment

data class LoanDetailUiState(
    val loan: Loan? = null,
    val client: Client? = null,
    val payments: List<Payment> = emptyList(),
    val paidTotal: Double = 0.0
)

class LoanDetailViewModel(app: Application, savedStateHandle: SavedStateHandle) : AndroidViewModel(app) {
    private val loanId: Long = checkNotNull(savedStateHandle["loanId"])
    private val dao = (app as CobraApp).database.dao()

    val uiState: StateFlow<LoanDetailUiState> = combine(
        dao.loans(),
        dao.clients(),
        dao.paymentsForLoan(loanId)
    ) { loans, clients, payments ->
        val loan = loans.firstOrNull { it.id == loanId }
        LoanDetailUiState(
            loan = loan,
            client = loan?.let { l -> clients.firstOrNull { it.id == l.clientId } },
            payments = payments,
            paidTotal = payments.sumOf { it.amount }
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), LoanDetailUiState())

    /** Registra un abono al crédito actual. Devuelve true si se guardó. */
    suspend fun addPayment(amount: Double): Boolean {
        if (amount <= 0.0) return false
        val loan = uiState.value.loan ?: return false
        dao.insertPayment(Payment(loanId = loan.id, clientId = loan.clientId, amount = amount))
        return true
    }
}
