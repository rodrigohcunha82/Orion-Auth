import 'package:ente_components/ente_components.dart';
import 'package:ente_components/hugeicons.dart';
import 'package:ente_frb/account_deletion.dart';
import 'package:ente_strings/ente_strings.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

class DeleteAccountConfirmationStep extends StatelessWidget {
  const DeleteAccountConfirmationStep({
    super.key,
    required this.summary,
    required this.summaryUnsupported,
    required this.isLoading,
    required this.confirmed,
    required this.onConfirmationChanged,
    required this.onRetrySummary,
  });

  final AccountDeletionSummary? summary;
  final bool summaryUnsupported;
  final bool isLoading;
  final bool confirmed;
  final ValueChanged<bool> onConfirmationChanged;
  final VoidCallback onRetrySummary;

  @override
  Widget build(BuildContext context) {
    final colors = context.componentColors;
    final canConfirm = summary != null || summaryUnsupported;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          // ORION PATCH
          'Excluir sua conta Orion Auth',
          style: TextStyles.display3.copyWith(color: colors.textBase),
        ),
        const SizedBox(height: Spacing.sm),
        Text(
          'A conta e os códigos serão apagados de forma definitiva.',
          style: TextStyles.body.copyWith(color: colors.textLight),
        ),
        const SizedBox(height: Spacing.lg),
        _buildSummary(context),
        const SizedBox(height: Spacing.lg),
        InkWell(
          onTap: canConfirm ? () => onConfirmationChanged(!confirmed) : null,
          borderRadius: BorderRadius.circular(Radii.sm),
          child: LabeledControlComponent(
            control: CheckboxComponent(
              selected: confirmed,
              onChanged: canConfirm ? onConfirmationChanged : null,
              selectedColor: colors.warning,
            ),
            label: 'Entendo que esta exclusão não pode ser desfeita.',
          ),
        ),
      ],
    );
  }

  Widget _buildSummary(BuildContext context) {
    final colors = context.componentColors;
    final summary = this.summary;

    if (isLoading) {
      return const SizedBox(
        height: 196,
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (summaryUnsupported) {
      return const _SummaryRows();
    }
    if (summary == null) {
      return MenuComponent(
        title: context.strings.somethingWentWrong,
        subtitle: context.strings.tryAgain,
        titleColor: colors.warning,
        leading: HugeIcon(
          icon: HugeIcons.strokeRoundedAlertCircle,
          color: colors.warning,
          size: IconSizes.small,
        ),
        trailing: HugeIcon(
          icon: HugeIcons.strokeRoundedRefresh,
          color: colors.textLight,
          size: IconSizes.small,
        ),
        onTap: onRetrySummary,
      );
    }
    return _SummaryRows(summary: summary);
  }
}

class _SummaryRows extends StatelessWidget {
  const _SummaryRows({this.summary});

  final AccountDeletionSummary? summary;

  @override
  Widget build(BuildContext context) {
    final summary = this.summary;
    final numberFormat = NumberFormat.decimalPattern(
      Localizations.localeOf(context).toLanguageTag(),
    );
    // ORION PATCH: só o autenticador; fotos e locker não existem no Orion.
    return Column(
      children: [
        _row(
          app: ComponentApp.auth,
          title: summary == null
              ? 'Códigos do Orion Auth'
              : context.strings.authenticatorCodesCount(
                  count: summary.authenticatorCodesCount,
                  formattedCount: numberFormat.format(
                    summary.authenticatorCodesCount,
                  ),
                ),
          subtitle: summary == null ? null : 'Orion Auth',
        ),
      ],
    );
  }

  Widget _row({
    required ComponentApp app,
    required String title,
    String? subtitle,
  }) {
    return MenuComponent(
      title: title,
      subtitle: subtitle,
      titleMaxLines: 1,
      subtitleMaxLines: 1,
      leading: const HugeIcon(icon: HugeIcons.strokeRoundedSecurityCheck),
    );
  }
}
