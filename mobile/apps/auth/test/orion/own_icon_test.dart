import 'dart:convert';

import 'package:ente_auth/models/code_display.dart';
import 'package:ente_auth/orion/own_icon.dart';
import 'package:flutter_test/flutter_test.dart';

// PNG 1x1
const _png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('a imagem propria vira um PNG 96x96 em base64 URL', () async {
    final icon = await encodeOwnIcon(base64.decode(_png));
    final bytes = base64Url.decode(icon);
    expect(bytes.sublist(1, 4), 'PNG'.codeUnits);
    // Largura e altura no cabecalho IHDR.
    expect(bytes.sublist(16, 24), [0, 0, 0, 96, 0, 0, 0, 96]);
  });

  test('a origem orionImage sobrevive a ida e volta', () {
    expect(IconSource.fromValue('orionImage'), IconSource.userImage);
    final display = CodeDisplay(iconSrc: 'orionImage', iconID: 'AbC_-9=');
    final back = CodeDisplay.fromJson(display.toJson());
    expect(back.iconID, 'AbC_-9=');
    expect(back.isCustomIcon, isTrue);
  });
}
