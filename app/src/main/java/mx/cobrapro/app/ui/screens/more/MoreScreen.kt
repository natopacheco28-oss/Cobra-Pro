package mx.cobrapro.app.ui.screens.more

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Assessment
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.FileDownload
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.Store
import androidx.compose.material.icons.filled.Backup

private data class ModuleItem(val title: String, val detail: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)

@Composable
fun MoreScreen(
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: MoreViewModel = viewModel()
) {
    val modules = listOf(
        ModuleItem("Reportes y estadísticas", "Indicadores de cobranza y colocación", Icons.Default.Assessment),
        ModuleItem("Gastos operativos", "Registra y categoriza tus gastos", Icons.AutoMirrored.Filled.ReceiptLong),
        ModuleItem("Importar / exportar Excel", "Respaldos en CSV y XLSX", Icons.Default.FileDownload),
        ModuleItem("Usuarios y permisos", "Control de acceso por rol", Icons.Default.Groups),
        ModuleItem("Respaldo de información", "Copias de seguridad de tus datos", Icons.Default.Backup),
        ModuleItem("Configuración del negocio", "Datos fiscales y preferencias", Icons.Default.Store),
        ModuleItem("Ayuda y acerca de Cobra Pro", "Versión y soporte", Icons.AutoMirrored.Filled.HelpOutline),
    )

    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        // Encabezado de marca
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth().padding(top = 20.dp)) {
            Surface(
                shape = CircleShape,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(88.dp).clip(CircleShape)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text("C", style = MaterialTheme.typography.displaySmall, color = MaterialTheme.colorScheme.onPrimary, fontWeight = FontWeight.Bold)
                }
            }
            Spacer(Modifier.padding(top = 12.dp))
            Text(viewModel.appName, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text(
                "Versión ${viewModel.versionName} (build ${viewModel.buildNumber})",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium
            )
        }

        // Estado de sincronización
        Spacer(Modifier.padding(top = 20.dp))
        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
            Row(
                Modifier.fillMaxWidth().padding(16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.CloudOff, contentDescription = null, tint = MaterialTheme.colorScheme.onSecondaryContainer)
                Column {
                    Text("Modo local", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSecondaryContainer, fontWeight = FontWeight.SemiBold)
                    Text(
                        "Sin servidor configurado. Tus datos se guardan en este dispositivo.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                }
            }
        }

        // Módulos
        Spacer(Modifier.padding(top = 24.dp))
        Text("Herramientas y administración", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.padding(top = 8.dp))
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            modules.forEach { module ->
                MoreModuleRow(
                    title = module.title,
                    detail = module.detail,
                    icon = module.icon,
                    onClick = { onNotify("${module.title}: disponible próximamente") }
                )
            }
        }
        Spacer(Modifier.padding(bottom = 24.dp))
    }
}

@Composable
private fun MoreModuleRow(
    title: String,
    detail: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Row(
            Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                Text(detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
