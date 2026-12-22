import 'package:ente_auth/models/code.dart';
import 'package:ente_auth/orion/access_store.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  test('aceita a chave em Base32 com espacos e minusculas', () {
    final code = parseOrionAccessInput('jbsw y3dp ehpk 3pxp');
    expect(code.secret, 'JBSWY3DPEHPK3PXP');
    expect(code.type, Type.totp);
    expect(code.digits, 6);
  });

  test('recusa texto que nao e chave e codigo que nao e TOTP', () {
    expect(() => parseOrionAccessInput('senha123'), throwsFormatException);
    expect(
      () => parseOrionAccessInput(
        'otpauth://hotp/a?secret=JBSWY3DPEHPK3PXP&counter=1',
      ),
      throwsFormatException,
    );
  });

  test('guarda, le e remove fora das chaves apagadas ao sair', () async {
    final store = OrionAccessStore();
    expect(await store.read(), isNull);
    await store.save(parseOrionAccessInput('JBSWY3DPEHPK3PXP'));
    expect((await store.read())!.secret, 'JBSWY3DPEHPK3PXP');
    await store.delete();
    expect(await store.read(), isNull);
  });
}
