package mx.cobrapro.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val AppShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

private val AppColors = lightColorScheme(
    primary = BpElectricBlue,
    onPrimary = BpWhite,
    primaryContainer = BpPrimaryContainer,
    onPrimaryContainer = BpDeepBlue,
    secondary = BpTurquoise,
    onSecondary = BpWhite,
    secondaryContainer = BpSecondaryContainer,
    onSecondaryContainer = BpOnSecondaryContainer,
    tertiary = BpGold,
    onTertiary = BpGraphite,
    tertiaryContainer = BpTertiaryContainer,
    onTertiaryContainer = BpOnTertiaryContainer,
    background = BpLightBg,
    surface = BpWhite,
    surfaceVariant = BpSurfaceVariant,
    onSurfaceVariant = BpTextSecondary,
    onBackground = BpTextPrimary,
    onSurface = BpTextPrimary,
    error = BpErrorRed,
    onError = BpWhite,
    outline = BpOutline,
    outlineVariant = BpOutlineVariant
)

@Composable
fun AppTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = AppColors,
        typography = AppTypography,
        shapes = AppShapes,
        content = content
    )
}
