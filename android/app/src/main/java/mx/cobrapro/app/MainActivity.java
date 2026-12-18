package mx.cobrapro.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import ee.forgr.capacitor.social.login.ModifiedMainActivityForSocialLoginPlugin;

public class MainActivity extends BridgeActivity implements ModifiedMainActivityForSocialLoginPlugin {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CobraNativePlugin.class);
        super.onCreate(savedInstanceState);
    }

    /**
     * Requerido por @capgo/capacitor-social-login para poder solicitar el permiso
     * de Google Drive además del perfil y correo.
     */
    @Override
    public void IHaveModifiedTheMainActivityForTheUseWithSocialLoginPlugin() {
        // No se necesita código adicional.
    }
}
