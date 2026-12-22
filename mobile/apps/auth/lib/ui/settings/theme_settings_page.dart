import 'package:ente_auth/app/view/app.dart';
import 'package:ente_auth/ui/settings/components/auth_settings_page_scaffold.dart';
import 'package:ente_components/ente_components.dart';
import 'package:ente_lock_screen/ui/app_lock.dart';
import 'package:ente_strings/ente_strings.dart';
import 'package:ente_ui/components/settings/theme_selector.dart';
import 'package:material_ui/material_ui.dart';

class ThemeSettingsPage extends StatefulWidget {
  const ThemeSettingsPage({super.key});

  @override
  State<ThemeSettingsPage> createState() => _ThemeSettingsPageState();
}

class _ThemeSettingsPageState extends State<ThemeSettingsPage> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.strings;
    final currentThemeMode = App.themeModeOf(context);

    return AuthSettingsPageScaffold(
      title: l10n.theme,
      children: [
        ThemeSelector(
          currentMode: currentThemeMode,
          systemMode: ThemeMode.system,
          lightMode: ThemeMode.light,
          darkMode: ThemeMode.dark,
          onChanged: _setTheme,
        ),
        const SizedBox(height: Spacing.lg),
        const Text('Cor do tema escuro'),
        const SizedBox(height: Spacing.sm),
        for (final accent in OrionAccent.values) ...[
          SettingsItem(
            title: accent.label,
            showChevron: false,
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (ColorTokens.orionAccent == accent)
                  const Icon(Icons.check),
                const SizedBox(width: Spacing.sm),
                CircleAvatar(radius: 10, backgroundColor: accent.color),
              ],
            ),
            onTap: () => _setAccent(accent),
          ),
          const SizedBox(height: Spacing.sm),
        ],
      ],
    );
  }

  Future<void> _setAccent(OrionAccent accent) async {
    await App.setOrionAccent(context, accent);
    if (mounted) setState(() {});
  }

  Future<void> _setTheme(ThemeMode themeMode) async {
    final appLock = AppLock.of(context);
    await App.setThemeMode(context, themeMode);
    appLock?.setThemeMode(themeMode);
    if (mounted) {
      setState(() {});
    }
  }
}
