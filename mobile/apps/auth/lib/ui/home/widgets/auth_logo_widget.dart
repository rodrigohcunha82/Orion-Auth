import 'package:ente_auth/orion/orion_config.dart';
import 'package:ente_components/ente_components.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

class AuthLogoWidget extends StatelessWidget {
  final double height;
  final Color? color;

  const AuthLogoWidget({super.key, this.height = 18, this.color});

  @override
  Widget build(BuildContext context) {
    final logoColor = color ?? context.componentColors.textBase;

    // ORION PATCH: o nome do app é "Orion Auth".
    if (isOrionFlavor) {
      return FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          'Orion Auth',
          maxLines: 1,
          style: TextStyles.h2.copyWith(color: logoColor),
        ),
      );
    }

    return SvgPicture.asset(
      'assets/svg/app-logo.svg',
      height: height,
      colorFilter: ColorFilter.mode(logoColor, BlendMode.srcIn),
    );
  }
}
