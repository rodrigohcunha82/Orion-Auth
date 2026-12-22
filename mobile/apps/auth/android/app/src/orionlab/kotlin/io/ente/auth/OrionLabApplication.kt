package io.ente.auth

import android.system.Os
import java.io.File

/**
 * Orion Auth LAB (somente variante orionlab): o cliente Rust (rustls) nao usa o
 * network-security-config do Android. Para confiar na CA privada de homologacao
 * como ancora ADICIONAL, expomos o certificado publico via SSL_CERT_FILE, lido
 * por rustls-native-certs. A validacao TLS continua ativa; nada e desabilitado.
 */
class OrionLabApplication : OrionApplication() {
    override fun onCreate() {
        val id = resources.getIdentifier("orion_lab_ca", "raw", packageName)
        if (id != 0) {
            val f = File(filesDir, "orion_lab_ca.pem")
            resources.openRawResource(id).use { i -> f.outputStream().use { o -> i.copyTo(o) } }
            Os.setenv("SSL_CERT_FILE", f.absolutePath, true)
        }
        super.onCreate()
    }
}
