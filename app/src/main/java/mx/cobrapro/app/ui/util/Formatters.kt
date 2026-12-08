package mx.cobrapro.app.ui.util

import java.text.NumberFormat
import java.util.Locale

private val mx = Locale("es", "MX")
private val moneyFormat = NumberFormat.getCurrencyInstance(mx)

/** Formatea un importe como moneda mexicana: $1,234.50 */
fun formatMoney(value: Double): String = moneyFormat.format(value)

/** Fecha corta dd/MM/yyyy para listas */
fun formatDate(epochMillis: Long): String =
    java.text.SimpleDateFormat("dd/MM/yyyy", mx).format(java.util.Date(epochMillis))
