package mx.cobrapro.app.ui.util

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * Abre el selector de apps de mapas instaladas (Google Maps, Waze, etc.) con la ruta de un cliente.
 *
 * Reglas:
 * - Si hay lat/lng: `geo:lat,lng?q=lat,lng(nombre - dirección)`
 * - Si solo hay dirección escrita: `geo:0,0?q=dirección`
 * - Si no hay ninguna app de mapas: abre Google Maps en el navegador (sin API key).
 *
 * @return true si se abrió alguna app/navegador; false si no había datos suficientes.
 */
fun openClientInMaps(
    context: Context,
    clientName: String,
    direccionTexto: String,
    latitud: Double?,
    longitud: Double?
): Boolean {
    val hasCoords = latitud != null && longitud != null
    val address = direccionTexto.trim()

    if (!hasCoords && address.isEmpty()) return false

    val geoUri: Uri = if (hasCoords) {
        val label = Uri.encode(
            listOf(clientName.trim(), address).filter { it.isNotBlank() }.joinToString(" - ")
        )
        Uri.parse("geo:$latitud,$longitud?q=$latitud,$longitud($label)")
    } else {
        Uri.parse("geo:0,0?q=${Uri.encode(address)}")
    }

    return try {
        val mapIntent = Intent(Intent.ACTION_VIEW, geoUri)
        context.startActivity(Intent.createChooser(mapIntent, "Abrir en mapas"))
        true
    } catch (e: ActivityNotFoundException) {
        val query = if (hasCoords) "$latitud,$longitud" else address
        val webUri = Uri.parse("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(query))
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, webUri))
            true
        } catch (e2: ActivityNotFoundException) {
            false
        }
    }
}
