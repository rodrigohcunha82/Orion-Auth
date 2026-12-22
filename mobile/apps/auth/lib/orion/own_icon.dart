import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' as ui;

/// Lado, em pixels, do ícone próprio guardado no item sincronizado.
const int ownIconSize = 96;

/// Converte a imagem em um PNG quadrado pequeno, em base64 URL.
Future<String> encodeOwnIcon(Uint8List bytes) async {
  final codec = await ui.instantiateImageCodec(
    bytes,
    targetWidth: ownIconSize,
    targetHeight: ownIconSize,
  );
  final frame = await codec.getNextFrame();
  final png = await frame.image.toByteData(format: ui.ImageByteFormat.png);
  frame.image.dispose();
  codec.dispose();
  return base64Url.encode(png!.buffer.asUint8List());
}
