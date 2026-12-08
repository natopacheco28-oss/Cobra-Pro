package mx.cobrapro.app.ui.theme

import androidx.compose.ui.graphics.Color

// Base de marca
val BpGraphite = Color(0xFF20232B)      // grafito oscuro
val BpDeepBlue = Color(0xFF263A5B)      // azul profundo
val BpElectricBlue = Color(0xFF4778E8)  // azul eléctrico / acento primario
val BpTurquoise = Color(0xFF24B8A6)     // turquesa
val BpGold = Color(0xFFD6A84B)          // dorado elegante
val BpLightBg = Color(0xFFF4F6FA)       // fondo claro
val BpWhite = Color(0xFFFFFFFF)         // superficies
val BpSuccess = Color(0xFF20A675)       // verde éxito
val BpWarning = Color(0xFFF0A33B)       // naranja advertencia
val BpErrorRed = Color(0xFFDF5B63)      // rojo error
val BpTextPrimary = Color(0xFF202534)   // texto principal
val BpTextSecondary = Color(0xFF788195) // texto secundario

// Colores de estado (badges, chips, gráficas)
val BpConfirmado = BpSuccess            // Confirmado / éxito
val BpPendiente = BpWarning             // Pendiente / aviso
val BpEnCurso = BpElectricBlue          // En curso / info
val BpFinalizado = BpTextSecondary      // Finalizado / neutro
val BpCancelado = BpErrorRed            // Cancelado / error
val BpNoShow = Color(0xFF8B5CF6)        // No-show

// Serie de colores para gráficas (en orden)
val BpChartSeries = listOf(
    BpElectricBlue, // #4778E8
    BpTurquoise,    // #24B8A6
    BpGold,         // #D6A84B
    BpSuccess,      // #20A675
    BpWarning,      // #F0A33B
    BpDeepBlue,     // #263A5B
    BpNoShow,       // #8B5CF6
    BpErrorRed,     // #DF5B63
)

// Contenedores Material 3 (mapeo exacto del sistema de diseño)
val BpPrimaryContainer = Color(0xFFDCE7FC)
val BpSecondaryContainer = Color(0xFFD3F4EF)
val BpOnSecondaryContainer = Color(0xFF0E5B52)
val BpTertiaryContainer = Color(0xFFF8ECD3)
val BpOnTertiaryContainer = Color(0xFF5B4315)
val BpSurfaceVariant = Color(0xFFEDF1F8)
val BpOutline = Color(0xFFD5DBE6)
val BpOutlineVariant = Color(0xFFE8ECF3)
