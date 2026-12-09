package mx.cobrapro.app.ui.screens.clients

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import mx.cobrapro.app.CobraApp
import mx.cobrapro.app.data.Client

data class ClientDraft(
    val id: Long? = null,
    val name: String,
    val phone: String,
    val direccionTexto: String,
    val notes: String,
    val latitud: Double?,
    val longitud: Double?,
    val fotoClienteUri: String?,
    val fotoCasaUri: String?
)

sealed interface SaveResult {
    data object Success : SaveResult
    data class Error(val message: String) : SaveResult
}

class ClientsViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as CobraApp).database.dao()

    val clients: StateFlow<List<Client>> =
        dao.clients().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** Alta o edición de cliente con validación. Devuelve [SaveResult] para mostrar feedback. */
    suspend fun saveClient(draft: ClientDraft): SaveResult {
        val name = draft.name.trim()
        if (name.isBlank()) return SaveResult.Error("El nombre del cliente es obligatorio")
        if ((draft.latitud == null) != (draft.longitud == null)) {
            return SaveResult.Error("Captura latitud y longitud, o deja ambas vacías")
        }
        val lat = draft.latitud
        val lng = draft.longitud
        if (lat != null && (lat < -90.0 || lat > 90.0)) return SaveResult.Error("Latitud fuera de rango (-90 a 90)")
        if (lng != null && (lng < -180.0 || lng > 180.0)) return SaveResult.Error("Longitud fuera de rango (-180 a 180)")

        if (draft.id != null && draft.id > 0) {
            val existing = dao.client(draft.id)
            if (existing == null) return SaveResult.Error("El cliente ya no existe")
            dao.updateClient(
                existing.copy(
                    name = name,
                    phone = draft.phone.trim(),
                    direccionTexto = draft.direccionTexto.trim(),
                    notes = draft.notes.trim(),
                    latitud = draft.latitud,
                    longitud = draft.longitud,
                    fotoClienteUri = draft.fotoClienteUri,
                    fotoCasaUri = draft.fotoCasaUri
                )
            )
        } else {
            dao.insertClient(
                Client(
                    name = name,
                    phone = draft.phone.trim(),
                    direccionTexto = draft.direccionTexto.trim(),
                    notes = draft.notes.trim(),
                    latitud = draft.latitud,
                    longitud = draft.longitud,
                    fotoClienteUri = draft.fotoClienteUri,
                    fotoCasaUri = draft.fotoCasaUri
                )
            )
        }
        return SaveResult.Success
    }
}
