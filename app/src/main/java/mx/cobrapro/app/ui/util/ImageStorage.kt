package mx.cobrapro.app.ui.util

import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

/** Crea un archivo de foto dentro del almacenamiento privado de la app y devuelve su File. */
fun createClientPhotoFile(context: Context): File {
    val dir = File(context.filesDir, "photos").apply { mkdirs() }
    return File(dir, "client_${System.currentTimeMillis()}.jpg")
}

/** URI para que la cámara escriba en [file] usando el FileProvider declarado en el manifest. */
fun photoUri(context: Context, file: File): Uri =
    FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)

/** Copia una imagen elegida de la galería al almacenamiento privado de la app. Devuelve la ruta o null. */
fun copyImageToAppStorage(context: Context, source: Uri): String? {
    return try {
        val target = createClientPhotoFile(context)
        val input = context.contentResolver.openInputStream(source) ?: return null
        input.use { src ->
            FileOutputStream(target).use { out -> src.copyTo(out) }
        }
        target.absolutePath
    } catch (e: Exception) {
        null
    }
}

/** Elimina el archivo de foto de la app (solo si está dentro de filesDir/photos). */
fun deleteAppPhoto(context: Context, path: String?) {
    if (path.isNullOrBlank()) return
    try {
        val photosDir = File(context.filesDir, "photos").canonicalFile
        val file = File(path).canonicalFile
        if (file.exists() && file.path.startsWith(photosDir.path + File.separator)) {
            file.delete()
        }
    } catch (_: Exception) {
        // Si falla el borrado físico, la referencia se limpia en la BD de todos modos
    }
}
