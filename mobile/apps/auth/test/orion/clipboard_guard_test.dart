import 'package:ente_auth/orion/clipboard_guard.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

// isOrionFlavor depende de appFlavor (--flavor orion); sem flavor a limpeza
// fica desativada por seguranca de merge e este teste valida esse contrato.
void main() {
  test('sem flavor orion nao agenda limpeza', () async {
    var cleared = false;
    scheduleClipboardClear(
      '123456',
      seconds: 1,
      getData: (_) async => const ClipboardData(text: '123456'),
      setData: (_) async => cleared = true,
    );
    await Future<void>.delayed(const Duration(milliseconds: 1300));
    expect(cleared, isFalse);
  });
}
