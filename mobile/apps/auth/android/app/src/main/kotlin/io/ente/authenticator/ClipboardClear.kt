package io.ente.auth

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// ORION PATCH: limpeza da área de transferência por alarme, que dispara mesmo
// quando o sistema congela o app em segundo plano.
class ClipboardClearReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            clipboard.clearPrimaryClip()
        } else {
            clipboard.setPrimaryClip(ClipData.newPlainText("", ""))
        }
    }

    companion object {
        fun register(context: Context, engine: FlutterEngine) {
            MethodChannel(engine.dartExecutor.binaryMessenger, "br.com.orion.auth/clipboard")
                .setMethodCallHandler { call, result ->
                    val seconds = call.arguments as? Int
                    if (call.method != "scheduleClear" || seconds == null) {
                        result.notImplemented()
                        return@setMethodCallHandler
                    }
                    val app = context.applicationContext
                    val pending = PendingIntent.getBroadcast(
                        app,
                        0,
                        Intent(app, ClipboardClearReceiver::class.java),
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                    )
                    val alarms = app.getSystemService(Context.ALARM_SERVICE) as AlarmManager
                    alarms.setAndAllowWhileIdle(
                        AlarmManager.ELAPSED_REALTIME_WAKEUP,
                        SystemClock.elapsedRealtime() + seconds * 1000L,
                        pending,
                    )
                    result.success(null)
                }
        }
    }
}
