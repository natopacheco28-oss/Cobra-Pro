package mx.cobrapro.app.ui.screens.more

import android.app.Application
import androidx.lifecycle.AndroidViewModel

class MoreViewModel(app: Application) : AndroidViewModel(app) {
    val appName: String = "Cobra Pro"

    val versionName: String = runCatching {
        app.packageManager.getPackageInfo(app.packageName, 0).versionName ?: "1.0.0"
    }.getOrDefault("1.0.0")

    val buildNumber: String = runCatching {
        @Suppress("DEPRECATION")
        app.packageManager.getPackageInfo(app.packageName, 0).versionCode.toString()
    }.getOrDefault("1")
}
