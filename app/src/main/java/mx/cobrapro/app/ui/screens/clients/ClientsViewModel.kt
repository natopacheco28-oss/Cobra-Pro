package mx.cobrapro.app.ui.screens.clients

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.Client

class ClientsViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as CobraApp).database.dao()

    val clients: StateFlow<List<Client>> =
        dao.clients().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** Alta de cliente con validación básica. Devuelve true si se guardó. */
    suspend fun addClient(name: String, phone: String, address: String): Boolean {
        val cleanName = name.trim()
        if (cleanName.isBlank()) return false
        dao.insertClient(Client(name = cleanName, phone = phone.trim(), address = address.trim()))
        return true
    }
}
