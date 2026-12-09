package mx.cobrapro.app.ui.components

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import mx.cobrapro.app.ui.util.copyImageToAppStorage
import mx.cobrapro.app.ui.util.createClientPhotoFile
import mx.cobrapro.app.ui.util.deleteAppPhoto
import mx.cobrapro.app.ui.util.photoUri
import java.io.File

private enum class PhotoTarget { CLIENTE, CASA }

/**
 * Par de tarjetas para capturar/elegir la foto del cliente y la foto de su casa.
 * Las imágenes se copian al almacenamiento privado de la app y se reportan con los callbacks.
 */
@Composable
fun ClientPhotoPicker(
    fotoCliente: String?,
    fotoCasa: String?,
    onClienteChange: (String?) -> Unit,
    onCasaChange: (String?) -> Unit,
    onNotify: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var photoTarget by remember { mutableStateOf<PhotoTarget?>(null) }
    var chooserOpen by remember { mutableStateOf(false) }
    var pendingCameraFile by remember { mutableStateOf<File?>(null) }

    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { success ->
        val file = pendingCameraFile
        if (success && file != null) {
            if (photoTarget == PhotoTarget.CLIENTE) onClienteChange(file.absolutePath) else onCasaChange(file.absolutePath)
        } else {
            file?.delete()
        }
        pendingCameraFile = null
        photoTarget = null
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        photoTarget?.let { target ->
            if (granted) {
                val file = createClientPhotoFile(context)
                pendingCameraFile = file
                cameraLauncher.launch(photoUri(context, file))
            } else {
                onNotify("Se necesita permiso de cámara")
                photoTarget = null
            }
        } ?: run { photoTarget = null }
    }

    val galleryLauncher = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            val copied = copyImageToAppStorage(context, uri)
            if (copied != null) {
                if (photoTarget == PhotoTarget.CLIENTE) onClienteChange(copied) else onCasaChange(copied)
            } else {
                onNotify("No se pudo copiar la imagen")
            }
        }
        photoTarget = null
    }

    fun onCardClick(target: PhotoTarget) {
        photoTarget = target
        chooserOpen = true
    }

    fun removePhoto(target: PhotoTarget) {
        if (target == PhotoTarget.CLIENTE) {
            deleteAppPhoto(context, fotoCliente)
            onClienteChange(null)
        } else {
            deleteAppPhoto(context, fotoCasa)
            onCasaChange(null)
        }
    }

    fun launchCamera(target: PhotoTarget) {
        photoTarget = target
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            val file = createClientPhotoFile(context)
            pendingCameraFile = file
            cameraLauncher.launch(photoUri(context, file))
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = modifier.fillMaxWidth()) {
        PhotoCard(
            label = "Foto del Cliente",
            path = fotoCliente,
            placeholderIcon = Icons.Default.Person,
            onClick = { onCardClick(PhotoTarget.CLIENTE) },
            onRemove = { removePhoto(PhotoTarget.CLIENTE) },
            modifier = Modifier.weight(1f)
        )
        PhotoCard(
            label = "Foto de la Casa",
            path = fotoCasa,
            placeholderIcon = Icons.Default.Home,
            onClick = { onCardClick(PhotoTarget.CASA) },
            onRemove = { removePhoto(PhotoTarget.CASA) },
            modifier = Modifier.weight(1f)
        )
    }

    if (chooserOpen) {
        AlertDialog(
            onDismissRequest = { chooserOpen = false },
            title = { Text(if (photoTarget == PhotoTarget.CLIENTE) "Foto del cliente" else "Foto de la casa") },
            text = { Text("¿Cómo quieres agregar la foto?") },
            confirmButton = {
                TextButton(onClick = {
                    chooserOpen = false
                    photoTarget?.let { launchCamera(it) }
                }) { Text("Tomar foto") }
            },
            dismissButton = {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    val hasPhoto = if (photoTarget == PhotoTarget.CLIENTE) fotoCliente != null else fotoCasa != null
                    if (hasPhoto) {
                        TextButton(onClick = {
                            photoTarget?.let { removePhoto(it) }
                            chooserOpen = false
                        }) { Text("Eliminar", color = MaterialTheme.colorScheme.error) }
                    }
                    TextButton(onClick = {
                        chooserOpen = false
                        galleryLauncher.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    }) { Text("Galería") }
                }
            }
        )
    }
}
