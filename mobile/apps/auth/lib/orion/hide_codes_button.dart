import 'package:ente_auth/services/preference_service.dart';
import 'package:material_ui/material_ui.dart';

/// Olho na tela inicial: esconde ou mostra todos os códigos.
class HideCodesButton extends StatefulWidget {
  const HideCodesButton({super.key});

  @override
  State<HideCodesButton> createState() => _HideCodesButtonState();
}

class _HideCodesButtonState extends State<HideCodesButton> {
  @override
  Widget build(BuildContext context) {
    final hidden = PreferenceService.instance.shouldHideCodes();
    return IconButton(
      tooltip: hidden ? 'Mostrar códigos' : 'Esconder códigos',
      icon: Icon(
        hidden ? Icons.visibility_off_outlined : Icons.visibility_outlined,
        size: 22,
      ),
      onPressed: () async {
        await PreferenceService.instance.setHideCodes(!hidden);
        if (mounted) setState(() {});
      },
    );
  }
}
