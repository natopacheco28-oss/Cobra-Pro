package mx.cobrapro.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import mx.cobrapro.app.ui.theme.BpElectricBlue
import mx.cobrapro.app.ui.theme.BpErrorRed
import mx.cobrapro.app.ui.theme.BpNoShow
import mx.cobrapro.app.ui.theme.BpSuccess
import mx.cobrapro.app.ui.theme.BpWarning

/** Tone de Chip de estado según el sistema de diseño (paleta de marca). */
enum class StatusTone { INFO, SUCCESS, WARNING, ERROR, NEUTRAL, NOSHOW }

/** Chip compacto de estado (confirmado, pendiente, en curso, etc.). */
@Composable
fun StatusChip(text: String, tone: StatusTone, modifier: Modifier = Modifier) {
    val (bg, fg) = when (tone) {
        StatusTone.INFO -> BpElectricBlue.copy(alpha = 0.12f) to BpElectricBlue
        StatusTone.SUCCESS -> BpSuccess.copy(alpha = 0.14f) to BpSuccess
        StatusTone.WARNING -> BpWarning.copy(alpha = 0.20f) to MaterialTheme.colorScheme.onBackground
        StatusTone.ERROR -> BpErrorRed.copy(alpha = 0.12f) to BpErrorRed
        StatusTone.NEUTRAL -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
        StatusTone.NOSHOW -> BpNoShow.copy(alpha = 0.14f) to BpNoShow
    }
    Text(
        text = text.uppercase(),
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.Bold,
        color = fg,
        modifier = modifier
            .clip(CircleShape)
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 4.dp)
    )
}

/** Mapea el estado de un crédito del dominio a un tono visual. */
fun loanStatusTone(status: String): StatusTone = when (status.uppercase()) {
    "ACTIVO" -> StatusTone.INFO
    "LIQUIDADO" -> StatusTone.SUCCESS
    "VENCIDO" -> StatusTone.ERROR
    "CANCELADO" -> StatusTone.NEUTRAL
    else -> StatusTone.NEUTRAL
}
