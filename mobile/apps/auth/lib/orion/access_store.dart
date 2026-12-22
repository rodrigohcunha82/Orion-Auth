import 'package:ente_auth/models/code.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// "Acesso Orion": o TOTP que protege a propria conta Orion.
///
/// Fica so neste aparelho (cofre seguro do Android): nao entra na lista de
/// codigos, nao sincroniza e nao vai para o backup exportado. A chave NAO faz
/// parte de `secureStorageKeys`, entao sobrevive ao sair da conta, que e quando
/// o codigo e necessario para entrar de novo.
class OrionAccessStore {
  OrionAccessStore({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const storageKey = 'orion_access_otpauth';

  final FlutterSecureStorage _storage;

  Future<Code?> read() async {
    final raw = await _storage.read(key: storageKey);
    return raw == null ? null : Code.fromOTPAuthUrl(raw);
  }

  Future<void> save(Code code) =>
      _storage.write(key: storageKey, value: code.rawData);

  Future<void> delete() => _storage.delete(key: storageKey);
}

/// Aceita o endereco `otpauth://totp/...` ou a chave em Base32 mostrada pela Web.
Code parseOrionAccessInput(String input) {
  final text = input.trim();
  if (text.toLowerCase().startsWith('otpauth://')) {
    final code = Code.fromOTPAuthUrl(text);
    if (code.type != Type.totp) {
      throw const FormatException('Apenas TOTP');
    }
    return code;
  }
  final secret = text.replaceAll(RegExp(r'[\s-]'), '').toUpperCase();
  if (!RegExp(r'^[A-Z2-7]{16,}=*$').hasMatch(secret)) {
    throw const FormatException('Chave invalida');
  }
  return Code.fromAccountAndSecret(Type.totp, '', 'Orion Auth', secret, null, 6);
}
