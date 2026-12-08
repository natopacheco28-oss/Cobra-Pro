package mx.cobrapro.app.ui.theme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
private val AppShapes = Shapes(small=RoundedCornerShape(12.dp),medium=RoundedCornerShape(16.dp),large=RoundedCornerShape(20.dp),extraLarge=RoundedCornerShape(24.dp))
private val AppColors = lightColorScheme(primary=BpElectricBlue,onPrimary=BpWhite,primaryContainer=androidx.compose.ui.graphics.Color(0xFFDCE7FC),onPrimaryContainer=BpDeepBlue,secondary=BpTurquoise,onSecondary=BpWhite,secondaryContainer=androidx.compose.ui.graphics.Color(0xFFD3F4EF),onSecondaryContainer=androidx.compose.ui.graphics.Color(0xFF0E5B52),tertiary=BpGold,onTertiary=BpGraphite,tertiaryContainer=androidx.compose.ui.graphics.Color(0xFFF8ECD3),onTertiaryContainer=androidx.compose.ui.graphics.Color(0xFF5B4315),background=BpLightBg,surface=BpWhite,surfaceVariant=androidx.compose.ui.graphics.Color(0xFFEDF1F8),onSurfaceVariant=BpTextSecondary,onBackground=BpTextPrimary,onSurface=BpTextPrimary,error=BpErrorRed,onError=BpWhite,outline=androidx.compose.ui.graphics.Color(0xFFD5DBE6),outlineVariant=androidx.compose.ui.graphics.Color(0xFFE8ECF3))
@Composable fun AppTheme(content: @Composable () -> Unit) { MaterialTheme(colorScheme=AppColors,typography=AppTypography,shapes=AppShapes,content=content) }