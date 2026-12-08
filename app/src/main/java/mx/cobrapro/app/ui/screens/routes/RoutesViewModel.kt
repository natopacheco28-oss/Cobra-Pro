package mx.cobrapro.app.ui.screens.routes

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.CollectionRoute

class RoutesViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as CobraApp).database.dao()

    val routes: StateFlow<List<CollectionRoute>> =
        dao.routes().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** Alta de ruta de cobranza. Devuelve true si se guardó. */
    suspend fun addRoute(name: String, collector: String): Boolean {
        val cleanName = name.trim()
        if (cleanName.isBlank()) return false
        dao.insertRoute(CollectionRoute(name = cleanName, collector = collector.trim()))
        return true
    }
}
