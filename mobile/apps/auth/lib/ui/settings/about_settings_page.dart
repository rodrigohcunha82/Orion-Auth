import 'package:ente_auth/orion/orion_config.dart';
import 'package:ente_auth/services/update_service.dart';
import 'package:ente_auth/ui/settings/app_update_sheet.dart';
import 'package:ente_auth/ui/settings/components/auth_settings_page_scaffold.dart';
import 'package:ente_auth/utils/toast_util.dart';
import 'package:ente_components/ente_components.dart';
import 'package:ente_components/hugeicons.dart';
import 'package:ente_strings/ente_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher_string.dart';

class AboutSettingsPage extends StatelessWidget {
  const AboutSettingsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return AuthSettingsPageScaffold(
      title: context.strings.about,
      children: [
        SettingsItem(
          title: 'Código-fonte',
          subtitle: 'Orion Auth, baseado no Ente Auth (licença AGPL-3.0).',
          subtitleMaxLines: 3,
          icon: HugeIcons.strokeRoundedGithub,
          showOnlyLoadingState: true,
          onTap: () => launchUrlString(
            orionSourceUrl,
            mode: LaunchMode.externalApplication,
          ),
        ),
        if (UpdateService.instance.supportsInAppUpdates()) ...[
          const SizedBox(height: Spacing.sm),
          SettingsItem(
            title: context.strings.checkForUpdates,
            icon: HugeIcons.strokeRoundedDownload04,
            showOnlyLoadingState: true,
            onTap: () => _checkForUpdates(context),
          ),
        ],
      ],
    );
  }

  Future<void> _checkForUpdates(BuildContext context) async {
    final shouldUpdate = await UpdateService.instance.shouldUpdate();
    final latestVersion = UpdateService.instance.getLatestVersionInfo();
    if (!context.mounted) return;
    if (latestVersion == null) {
      showShortToast(context, context.strings.unableToCheckForUpdatesRightNow);
      return;
    }
    if (!shouldUpdate) {
      showShortToast(context, context.strings.youAreOnTheLatestVersion);
      return;
    }
    await showAppUpdateSheet(context, latestVersionInfo: latestVersion);
  }
}
