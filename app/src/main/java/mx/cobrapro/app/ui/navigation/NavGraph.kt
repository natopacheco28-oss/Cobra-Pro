package mx.cobrapro.app.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.navigation.NavType
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.navArgument
import mx.cobrapro.app.ui.screens.clients.ClientsScreen
import mx.cobrapro.app.ui.screens.dashboard.DashboardScreen
import mx.cobrapro.app.ui.screens.loans.LoanDetailScreen
import mx.cobrapro.app.ui.screens.loans.LoansScreen
import mx.cobrapro.app.ui.screens.more.MoreScreen
import mx.cobrapro.app.ui.screens.payments.PaymentsScreen
import mx.cobrapro.app.ui.screens.routes.RoutesScreen

@Composable
fun CobraNavGraph(
    navController: NavHostController,
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    NavHost(
        navController = navController,
        startDestination = Routes.Dashboard.route,
        modifier = modifier
    ) {
        composable(Routes.Dashboard.route) { DashboardScreen(onNotify = onNotify) }
        composable(Routes.Clientes.route) { ClientsScreen(onNotify = onNotify) }
        composable(Routes.Creditos.route) {
            LoansScreen(
                onNotify = onNotify,
                onOpenLoan = { loanId -> navController.navigate(Routes.CreditoDetalle.create(loanId)) }
            )
        }
        composable(Routes.Cobros.route) { PaymentsScreen(onNotify = onNotify) }
        composable(Routes.Rutas.route) { RoutesScreen(onNotify = onNotify) }
        composable(Routes.Mas.route) { MoreScreen(onNotify = onNotify) }
        composable(
            route = Routes.CreditoDetalle.route,
            arguments = listOf(navArgument(Routes.CreditoDetalle.ARG_LOAN_ID) { type = NavType.LongType })
        ) {
            LoanDetailScreen(onNotify = onNotify)
        }
    }
}
