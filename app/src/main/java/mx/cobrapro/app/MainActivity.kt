package mx.cobrapro.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import mx.cobrapro.app.ui.components.CobraTopBar
import mx.cobrapro.app.ui.navigation.CobraNavGraph
import mx.cobrapro.app.ui.navigation.Routes
import mx.cobrapro.app.ui.theme.AppTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { AppTheme { CobraAppShell() } }
    }
}

@Composable
private fun CobraAppShell() {
    val navController = rememberNavController()
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = androidx.compose.runtime.rememberCoroutineScope()

    val notify: (String) -> Unit = { message ->
        scope.launch { snackbarHostState.showSnackbar(message) }
    }

    val backStackEntry = navController.currentBackStackEntryAsState().value
    val currentRoute = backStackEntry?.destination?.route
    val isDetailRoute = currentRoute?.startsWith("credito/") == true

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            CobraTopBar(
                title = if (isDetailRoute) "Detalle de crédito" else "Cobra Pro",
                canNavigateBack = isDetailRoute,
                onNavigateBack = { navController.popBackStack() },
                onSettings = if (isDetailRoute) null else ({ navigateToTab(navController, Routes.Mas.route) })
            )
        },
        bottomBar = {
            if (!isDetailRoute) {
                NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                    Routes.bottomBar.forEach { destination ->
                        NavigationBarItem(
                            selected = currentRoute == destination.route,
                            onClick = { navigateToTab(navController, destination.route) },
                            icon = {
                                Icon(destination.icon!!, contentDescription = destination.label)
                            },
                            label = { Text(destination.label) }
                        )
                    }
                }
            }
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { padding ->
        CobraNavGraph(
            navController = navController,
            onNotify = notify,
            modifier = Modifier.padding(padding)
        )
    }
}

private fun navigateToTab(navController: androidx.navigation.NavHostController, route: String) {
    navController.navigate(route) {
        popUpTo(Routes.Dashboard.route) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
