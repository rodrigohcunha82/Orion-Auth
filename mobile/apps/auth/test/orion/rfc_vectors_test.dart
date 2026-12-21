// Orion Auth: vetores oficiais RFC 4226 / RFC 6238 contra o mesmo motor
// (package:otp) e a mesma parametrizacao usada por lib/utils/totp_util.dart.
// Apenas dados ficticios de teste publicados nas RFCs.
import 'package:ente_auth/models/code.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:otp/otp.dart' as otp;

const _sha1Secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const _sha256Secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA====';
const _sha512Secret =
    'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA=';

String _totp(
  String secret,
  int seconds,
  otp.Algorithm algo,
  int digits, {
  int period = 30,
}) {
  return otp.OTP.generateTOTPCodeString(
    secret,
    seconds * 1000,
    length: digits,
    interval: period,
    algorithm: algo,
    isGoogle: true,
  );
}

void main() {
  group('RFC 4226 (HOTP, SHA1, 6 digitos)', () {
    const expected = [
      '755224', '287082', '359152', '969429', '338314',
      '254676', '287922', '162583', '399871', '520489',
    ];
    for (var counter = 0; counter < expected.length; counter++) {
      test('contador $counter', () {
        expect(
          otp.OTP.generateHOTPCodeString(
            _sha1Secret,
            counter,
            length: 6,
            algorithm: otp.Algorithm.SHA1,
            isGoogle: true,
          ),
          expected[counter],
        );
      });
    }
  });

  group('RFC 6238 (TOTP, 8 digitos)', () {
    const times = [59, 1111111109, 1111111111, 1234567890, 2000000000, 20000000000];
    const sha1 = ['94287082', '07081804', '14050471', '89005924', '69279037', '65353130'];
    const sha256 = ['46119246', '68084774', '67062674', '91819424', '90698825', '77737706'];
    const sha512 = ['90693936', '25091201', '99943326', '93441116', '38618901', '47863826'];

    for (var i = 0; i < times.length; i++) {
      test('SHA1 t=${times[i]}', () {
        expect(_totp(_sha1Secret, times[i], otp.Algorithm.SHA1, 8), sha1[i]);
      });
      test('SHA256 t=${times[i]}', () {
        expect(_totp(_sha256Secret, times[i], otp.Algorithm.SHA256, 8), sha256[i]);
      });
      test('SHA512 t=${times[i]}', () {
        expect(_totp(_sha512Secret, times[i], otp.Algorithm.SHA512, 8), sha512[i]);
      });
      test('6 digitos SHA1 t=${times[i]} = sufixo do valor de 8 digitos', () {
        expect(
          _totp(_sha1Secret, times[i], otp.Algorithm.SHA1, 6),
          sha1[i].substring(2),
        );
      });
    }
  });

  group('janelas e relogio', () {
    test('mesmo codigo dentro da janela de 30s, muda na janela seguinte', () {
      final a = _totp(_sha1Secret, 60, otp.Algorithm.SHA1, 6);
      final b = _totp(_sha1Secret, 89, otp.Algorithm.SHA1, 6);
      final c = _totp(_sha1Secret, 90, otp.Algorithm.SHA1, 6);
      expect(a, b);
      expect(a, isNot(c));
    });

    test('relogio adiantado em 30s produz o codigo da janela seguinte', () {
      expect(
        _totp(_sha1Secret, 59, otp.Algorithm.SHA1, 8),
        isNot(_totp(_sha1Secret, 59 + 30, otp.Algorithm.SHA1, 8)),
      );
    });

    test('periodo configuravel (60s)', () {
      expect(
        _totp(_sha1Secret, 59, otp.Algorithm.SHA1, 6, period: 60),
        _totp(_sha1Secret, 0, otp.Algorithm.SHA1, 6, period: 60),
      );
    });

    test('resultado depende apenas do epoch UTC, nao do fuso', () {
      final utc = DateTime.utc(2009, 2, 13, 23, 31, 30);
      final sp = DateTime.parse('2009-02-13T20:31:30-03:00');
      expect(sp.millisecondsSinceEpoch, utc.millisecondsSinceEpoch);
      expect(
        _totp(_sha1Secret, sp.millisecondsSinceEpoch ~/ 1000,
            otp.Algorithm.SHA1, 8),
        '89005924',
      );
    });
  });

  group('URIs otpauth:// e Base32', () {
    test('parametros algorithm/digits/period', () {
      final code = Code.fromOTPAuthUrl(
        'otpauth://totp/Teste:ficticio@example.com?secret=$_sha512Secret'
        '&issuer=Teste&algorithm=SHA512&digits=8&period=60',
      );
      expect(code.algorithm, Algorithm.sha512);
      expect(code.digits, 8);
      expect(code.period, 60);
      expect(code.issuer, 'Teste');
    });

    test('padrao: SHA1, 6 digitos, 30s', () {
      final code = Code.fromOTPAuthUrl(
        'otpauth://totp/Teste:a@example.com?secret=$_sha1Secret&issuer=Teste',
      );
      expect(code.algorithm, Algorithm.sha1);
      expect(code.digits, 6);
      expect(code.period, 30);
    });

    test('URI malformada eh rejeitada', () {
      expect(
        () => Code.fromOTPAuthUrl('otpauth://totp:invalid/x?secret=AAAA'),
        throwsA(isA<FormatException>()),
      );
    });
  });
}
