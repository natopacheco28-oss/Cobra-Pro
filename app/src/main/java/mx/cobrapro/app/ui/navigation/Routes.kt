package mx.cobrapro.app.ui.navigation

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.Route
import androidx.compose.ui.graphics.vector.ImageVector

/** Rutas tipadas de la aplicación. */
sealed class Routes(val route: String, val label: String, val icon: ImageVector? = null) {
    data object Dashboard : Routes("dashboard", "Inicio", Icons.Default.Dashboard)
    data object Clientes : Routes("clientes", "Clientes", Icons.Default.People)
    data object Creditos : Routes("creditos", "Créditos", Icons.Default.AccountBalance)
    data object Cobros : Routes("cobros", "Cobros", Icons.Default.Payments)
    data object Rutas : Routes("rutas", "Rutas", Icons.Default.Route)
    data object Mas : Routes("mas", "Más", Icons.Default.MoreHoriz)
    data object CreditoDetalle : Routes("credito/{loanId}", "Detalle de crédito") {
        const val ARG_LOAN_ID = "loanId"
        fun create(loanId: Long) = "credito/$loanId"
    }

    companion object {
        /** Destinos visibles en la barra de navegación inferior, en orden. */
        val bottomBar: List<Routes> = listOf(Dashboard, Clientes, Creditos, Cobros, Rutas, Mas)
        fun fromRoute(route: String?): Routes? = bottomBar.firstOrNull { it.route == route }
    }
}
