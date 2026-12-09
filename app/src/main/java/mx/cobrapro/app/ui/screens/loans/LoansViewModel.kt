package mx.cobrapro.app.ui.screens.loans

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.Client
import mx.cobrapro.app.data.Loan

data class LoansUiState(
    val loans: List<Loan> = emptyList(),
    val clients: List<Client> = emptyList()
)

class LoansViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as CobraApp).database.dao()

    val uiState: StateFlow<LoansUiState> = combine(dao.loans(), dao.clients()) { loans, clients ->
        LoansUiState(loans = loans, clients = clients)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), LoansUiState())

    /** Actualiza los datos del cliente (fotos, GPS, dirección) desde el registro del crédito. */
    suspend fun updateClient(client: Client) {
        dao.updateClient(client)
    }

    /** Alta de crédito. Devuelve true si se guardó. */
    suspend fun addLoan(clientId: Long, principal: Double, interestPercent: Double, installments: Int, frequency: String): Boolean {
        if (clientId <= 0 || principal <= 0.0 || interestPercent < 0.0 || installments <= 0) return false
        val total = principal * (1 + interestPercent / 100.0)
        dao.insertLoan(
            Loan(
                clientId = clientId,
                principal = principal,
                interestPercent = interestPercent,
                total = total,
                installments = installments,
                frequency = frequency
            )
        )
        return true
    }
}
