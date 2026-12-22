import 'package:flutter/services.dart' show appFlavor;

/// Orion Auth overlay. Everything Orion-specific that must live in Dart is
/// gated on the `orion` Android flavor so upstream flavors keep their
/// behaviour and upstream merges stay small. See docs/UPSTREAM-VERSIONS.md.
bool get isOrionFlavor => appFlavor == 'orion' || appFlavor == 'orionlab';

/// Orion never reports crashes or telemetry to third parties.
bool get orionTelemetryDisabled => isOrionFlavor;

const orionWebUrl = 'https://autentykator.mexcloud.com.br';
const orionSourceUrl = 'https://github.com/rodrigohcunha82/Orion-Auth';
