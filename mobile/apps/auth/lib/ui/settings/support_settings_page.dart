import 'package:ente_auth/ui/settings/components/auth_settings_page_scaffold.dart';
import 'package:ente_auth/utils/email_util.dart';
import 'package:ente_components/ente_components.dart';
import 'package:ente_components/hugeicons.dart';
import 'package:ente_strings/ente_strings.dart';
import 'package:logging/logging.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

class SupportSettingsPage extends StatelessWidget {
  const SupportSettingsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return AuthSettingsPageScaffold(
      title: context.strings.support,
      children: [
        SettingsItem(
          title: 'Exportar registros',
          subtitle:
              'Gera um arquivo de diagnóstico. Você escolhe para onde enviar.',
          subtitleMaxLines: 3,
          icon: HugeIcons.strokeRoundedBug01,
          showOnlyLoadingState: true,
          onTap: () => _shareLogs(context),
        ),
      ],
    );
  }

  Future<void> _shareLogs(BuildContext context) async {
    try {
      final zipFilePath = await getZippedLogsFile(context);
      await SharePlus.instance.share(ShareParams(files: [XFile(zipFilePath)]));
    } catch (error, stackTrace) {
      Logger(
        'SupportSettingsPage',
      ).severe('Failed to export logs', error, stackTrace);
    }
  }
}
