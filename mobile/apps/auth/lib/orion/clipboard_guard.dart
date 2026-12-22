import 'dart:async';

import 'package:ente_auth/orion/orion_config.dart';
import 'package:flutter/services.dart';

/// Segundos ate limpar a area de transferencia apos copiar um codigo.
/// Configuravel em build com --dart-define=ORION_CLIPBOARD_CLEAR_SECONDS=N
/// (0 desativa). Padrao: 30.
const int orionClipboardClearSeconds = int.fromEnvironment(
  'ORION_CLIPBOARD_CLEAR_SECONDS',
  defaultValue: 30,
);

Timer? _clearTimer;

/// Agenda a limpeza do clipboard, somente se ainda contiver [copied]
/// (nao apaga algo que o usuario copiou depois).
void scheduleClipboardClear(
  String copied, {
  int? seconds,
  Future<ClipboardData?> Function(String)? getData,
  Future<void> Function(ClipboardData)? setData,
}) {
  final delay = seconds ?? orionClipboardClearSeconds;
  if (!isOrionFlavor || delay <= 0) return;
  _clearTimer?.cancel();
  _clearTimer = Timer(Duration(seconds: delay), () async {
    final read = getData ?? Clipboard.getData;
    final write = setData ?? Clipboard.setData;
    final current = await read(Clipboard.kTextPlain);
    if (current?.text == copied) {
      await write(const ClipboardData(text: ''));
    }
  });
}
