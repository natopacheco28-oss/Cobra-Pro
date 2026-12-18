package mx.cobrapro.app;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.text.Normalizer;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * Funciones nativas de Cobra Pro:
 * - Detecta si el teléfono tiene WhatsApp y/o WhatsApp Business instalados.
 * - Abre el chat en la app instalada o, si no existe, en WhatsApp Web.
 * - Abre enlaces externos y Google Maps.
 * - Busca, vincula, conecta e imprime en impresoras térmicas Bluetooth (58 mm / 80 mm).
 */
@CapacitorPlugin(
    name = "CobraNative",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        )
    }
)
public class CobraNativePlugin extends Plugin {
    private static final String PKG_WHATSAPP = "com.whatsapp";
    private static final String PKG_BUSINESS = "com.whatsapp.w4b";
    private static final String PKG_MAPS = "com.google.android.apps.maps";
    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");

    private BluetoothSocket printerSocket;
    private String printerAddress;

    private interface BluetoothAction {
        void run(PluginCall call);
    }

    private BluetoothAction pendingBluetoothAction;

    private boolean isInstalled(String pkg) {
        try {
            getContext().getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private void launch(Intent intent) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
    }

    private void resolveOnUi(PluginCall call, JSObject result) {
        getActivity().runOnUiThread(() -> {
            try {
                call.resolve(result);
            } catch (Exception ignored) {
                // La llamada ya no está activa.
            }
        });
    }

    private void rejectOnUi(PluginCall call, String message) {
        getActivity().runOnUiThread(() -> {
            try {
                call.reject(message);
            } catch (Exception ignored) {
                // La llamada ya no está activa.
            }
        });
    }

    private void runWithBluetooth(PluginCall call, BluetoothAction action) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            action.run(call);
            return;
        }
        if (getPermissionState("bluetooth") == PermissionState.GRANTED) {
            action.run(call);
            return;
        }
        pendingBluetoothAction = action;
        requestPermissionForAlias("bluetooth", call, "bluetoothPermissionCallback");
    }

    @PermissionCallback
    private void bluetoothPermissionCallback(PluginCall call) {
        BluetoothAction action = pendingBluetoothAction;
        pendingBluetoothAction = null;
        if (getPermissionState("bluetooth") == PermissionState.GRANTED && action != null) {
            action.run(call);
        } else {
            call.reject("Permiso de Bluetooth denegado");
        }
    }

    @PluginMethod
    public void whatsappStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("whatsapp", isInstalled(PKG_WHATSAPP));
        result.put("business", isInstalled(PKG_BUSINESS));
        call.resolve(result);
    }

    @PluginMethod
    public void openWhatsApp(PluginCall call) {
        String phone = call.getString("phone", "");
        String text = call.getString("text", "");
        boolean preferBusiness = Boolean.TRUE.equals(call.getBoolean("preferBusiness", false));

        JSObject result = new JSObject();
        if (phone == null || phone.isEmpty()) {
            result.put("opened", false);
            result.put("method", "none");
            call.resolve(result);
            return;
        }

        boolean hasWhatsapp = isInstalled(PKG_WHATSAPP);
        boolean hasBusiness = isInstalled(PKG_BUSINESS);

        String targetPackage = null;
        String method = "none";
        if (preferBusiness && hasBusiness) {
            targetPackage = PKG_BUSINESS;
            method = "business";
        } else if (hasWhatsapp) {
            targetPackage = PKG_WHATSAPP;
            method = "app";
        } else if (hasBusiness) {
            targetPackage = PKG_BUSINESS;
            method = "business";
        }

        if (targetPackage != null) {
            try {
                String schemeUrl = "whatsapp://send?phone=" + Uri.encode(phone) + "&text=" + Uri.encode(text);
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(schemeUrl));
                intent.setPackage(targetPackage);
                launch(intent);
                result.put("opened", true);
                result.put("method", method);
                call.resolve(result);
                return;
            } catch (Exception ignored) {
                // Continúa con el enlace universal dentro de la misma app.
            }
            try {
                String waMe = "https://wa.me/" + Uri.encode(phone) + "?text=" + Uri.encode(text);
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(waMe));
                intent.setPackage(targetPackage);
                launch(intent);
                result.put("opened", true);
                result.put("method", method);
                call.resolve(result);
                return;
            } catch (Exception ignored) {
                // Continúa con WhatsApp Web.
            }
        }

        try {
            String webUrl = "https://web.whatsapp.com/send?phone=" + Uri.encode(phone) + "&text=" + Uri.encode(text);
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(webUrl));
            launch(intent);
            result.put("opened", true);
            result.put("method", "web");
            call.resolve(result);
        } catch (Exception e) {
            result.put("opened", false);
            result.put("method", "none");
            call.resolve(result);
        }
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.isEmpty()) {
            call.reject("URL vacía");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            launch(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir el enlace", e);
        }
    }

    @PluginMethod
    public void openMaps(PluginCall call) {
        double lat = call.getDouble("lat", 0.0);
        double lng = call.getDouble("lng", 0.0);
        String label = call.getString("label", "");
        String coords = lat + "," + lng;
        try {
            String geoUrl = "geo:" + coords + "?q=" + coords;
            if (label != null && !label.isEmpty()) {
                geoUrl = "geo:" + coords + "?q=" + coords + "(" + Uri.encode(label) + ")";
            }
            Intent mapIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(geoUrl));
            mapIntent.setPackage(PKG_MAPS);
            if (mapIntent.resolveActivity(getContext().getPackageManager()) != null) {
                launch(mapIntent);
            } else {
                String webUrl = "https://www.google.com/maps/search/?api=1&query=" + Uri.encode(coords);
                launch(new Intent(Intent.ACTION_VIEW, Uri.parse(webUrl)));
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir Google Maps", e);
        }
    }

    // ---------------------------------------------------------------------
    // Impresoras térmicas Bluetooth
    // ---------------------------------------------------------------------

    private BluetoothAdapter getAdapter() {
        return BluetoothAdapter.getDefaultAdapter();
    }

    private synchronized void closePrinterSocket() {
        if (printerSocket != null) {
            try {
                printerSocket.close();
            } catch (Exception ignored) {
                // Nada que cerrar.
            }
            printerSocket = null;
        }
        printerAddress = null;
    }

    private void addDevice(JSONArray devices, Set<String> seen, BluetoothDevice device) {
        if (device == null) return;
        String address;
        try {
            address = device.getAddress();
        } catch (Exception e) {
            return;
        }
        if (address == null || seen.contains(address)) return;
        seen.add(address);

        String name = null;
        try {
            name = device.getName();
        } catch (Exception ignored) {
            // Sin permiso o nombre no disponible.
        }
        if (TextUtils.isEmpty(name)) name = address;

        boolean bonded = false;
        try {
            bonded = device.getBondState() == BluetoothDevice.BOND_BONDED;
        } catch (Exception ignored) {
            // Estado no disponible.
        }

        JSObject item = new JSObject();
        item.put("name", name);
        item.put("address", address);
        item.put("bonded", bonded);
        devices.put(item);
    }

    @PluginMethod
    public void scanPrinters(PluginCall call) {
        runWithBluetooth(call, c -> {
            BluetoothAdapter adapter = getAdapter();
            if (adapter == null) {
                rejectOnUi(c, "Este teléfono no tiene Bluetooth");
                return;
            }
            try {
                if (!adapter.isEnabled()) {
                    rejectOnUi(c, "Activa el Bluetooth del teléfono e intenta de nuevo");
                    return;
                }
            } catch (Exception e) {
                rejectOnUi(c, "Activa el Bluetooth del teléfono e intenta de nuevo");
                return;
            }

            final JSONArray devices = new JSONArray();
            final Set<String> seen = new HashSet<>();
            try {
                for (BluetoothDevice d : adapter.getBondedDevices()) {
                    addDevice(devices, seen, d);
                }
            } catch (Exception ignored) {
                // Sin dispositivos vinculados disponibles.
            }

            final BroadcastReceiver receiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (BluetoothDevice.ACTION_FOUND.equals(intent.getAction())) {
                        BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                        addDevice(devices, seen, device);
                    }
                }
            };

            IntentFilter filter = new IntentFilter(BluetoothDevice.ACTION_FOUND);
            try {
                ContextCompat.registerReceiver(
                    getContext(),
                    receiver,
                    filter,
                    ContextCompat.RECEIVER_NOT_EXPORTED
                );
            } catch (Exception e) {
                JSObject result = new JSObject();
                result.put("devices", devices);
                resolveOnUi(c, result);
                return;
            }

            boolean started = false;
            try {
                started = adapter.startDiscovery();
            } catch (Exception ignored) {
                started = false;
            }

            if (!started) {
                try {
                    getContext().unregisterReceiver(receiver);
                } catch (Exception ignored) {
                    // Ya se quitó el receptor.
                }
                JSObject result = new JSObject();
                result.put("devices", devices);
                resolveOnUi(c, result);
                return;
            }

            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                try {
                    getContext().unregisterReceiver(receiver);
                } catch (Exception ignored) {
                    // Ya se quitó el receptor.
                }
                try {
                    if (adapter.isDiscovering()) adapter.cancelDiscovery();
                } catch (Exception ignored) {
                    // Descubrimiento ya detenido.
                }
                JSObject result = new JSObject();
                result.put("devices", devices);
                resolveOnUi(c, result);
            }, 5500);
        });
    }

    @PluginMethod
    public void pairPrinter(PluginCall call) {
        String address = call.getString("address", "");
        runWithBluetooth(call, c -> {
            BluetoothAdapter adapter = getAdapter();
            if (adapter == null) {
                rejectOnUi(c, "Este teléfono no tiene Bluetooth");
                return;
            }
            try {
                BluetoothDevice device = adapter.getRemoteDevice(address);
                boolean started = device.createBond();
                JSObject result = new JSObject();
                result.put("started", started);
                resolveOnUi(c, result);
            } catch (Exception e) {
                rejectOnUi(c, "No se pudo iniciar la vinculación");
            }
        });
    }

    @PluginMethod
    public void connectPrinter(PluginCall call) {
        String address = call.getString("address", "");
        runWithBluetooth(call, c -> {
            BluetoothAdapter adapter = getAdapter();
            if (adapter == null) {
                rejectOnUi(c, "Este teléfono no tiene Bluetooth");
                return;
            }
            try {
                if (!adapter.isEnabled()) {
                    rejectOnUi(c, "Activa el Bluetooth del teléfono");
                    return;
                }
            } catch (Exception e) {
                rejectOnUi(c, "Activa el Bluetooth del teléfono");
                return;
            }

            new Thread(() -> {
                try {
                    synchronized (CobraNativePlugin.this) {
                        if (printerSocket != null && address.equals(printerAddress)) {
                            try {
                                printerSocket.getOutputStream();
                                JSObject result = new JSObject();
                                result.put("connected", true);
                                resolveOnUi(c, result);
                                return;
                            } catch (Exception ignored) {
                                closePrinterSocket();
                            }
                        } else {
                            closePrinterSocket();
                        }
                    }
                    try {
                        if (adapter.isDiscovering()) adapter.cancelDiscovery();
                    } catch (Exception ignored) {
                        // Sin descubrimiento activo.
                    }

                    BluetoothDevice device = adapter.getRemoteDevice(address);
                    BluetoothSocket socket = null;
                    try {
                        socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                        socket.connect();
                    } catch (Exception firstError) {
                        try {
                            if (socket != null) socket.close();
                        } catch (Exception ignored) {
                            // Nada que cerrar.
                        }
                        socket = null;
                        try {
                            Method method = device.getClass().getMethod("createRfcommSocket", int.class);
                            socket = (BluetoothSocket) method.invoke(device, 1);
                            socket.connect();
                        } catch (Exception secondError) {
                            try {
                                if (socket != null) socket.close();
                            } catch (Exception ignored) {
                                // Nada que cerrar.
                            }
                            socket = null;
                        }
                    }

                    if (socket == null) {
                        rejectOnUi(c, "No se pudo conectar. Revisa que la impresora esté encendida y vinculada.");
                        return;
                    }

                    synchronized (CobraNativePlugin.this) {
                        printerSocket = socket;
                        printerAddress = address;
                    }
                    JSObject result = new JSObject();
                    result.put("connected", true);
                    resolveOnUi(c, result);
                } catch (Exception e) {
                    rejectOnUi(c, "No se pudo conectar con la impresora");
                }
            }).start();
        });
    }

    @PluginMethod
    public void disconnectPrinter(PluginCall call) {
        closePrinterSocket();
        call.resolve();
    }

    private String sanitizeForPrinter(String input) {
        if (input == null) return "";
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return normalized
            .replace('\u2014', '-')
            .replace('\u2013', '-')
            .replace('\u2026', '.')
            .replace('\u2022', '*')
            .replace('\u00B7', '-');
    }

    @PluginMethod
    public void printText(PluginCall call) {
        String text = call.getString("text", "");
        runWithBluetooth(call, c -> {
            new Thread(() -> {
                try {
                    BluetoothSocket socket;
                    synchronized (CobraNativePlugin.this) {
                        socket = printerSocket;
                    }
                    if (socket == null) {
                        rejectOnUi(c, "La impresora no está conectada");
                        return;
                    }
                    OutputStream out = socket.getOutputStream();
                    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                    buffer.write(new byte[]{0x1B, 0x40}); // Inicializar impresora
                    String clean = sanitizeForPrinter(text);
                    buffer.write(clean.getBytes("ISO-8859-1"));
                    buffer.write(new byte[]{0x0A, 0x0A, 0x0A, 0x0A}); // Avanzar papel
                    buffer.write(new byte[]{0x1D, 0x56, 0x42, 0x00}); // Corte de papel
                    out.write(buffer.toByteArray());
                    out.flush();
                    JSObject result = new JSObject();
                    result.put("printed", true);
                    resolveOnUi(c, result);
                } catch (Exception e) {
                    closePrinterSocket();
                    rejectOnUi(c, "No se pudo imprimir. Revisa la impresora y vuelve a conectarla.");
                }
            }).start();
        });
    }
}
