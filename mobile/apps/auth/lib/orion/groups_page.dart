import 'dart:async';

import 'package:ente_auth/events/codes_updated_event.dart';
import 'package:ente_auth/models/code.dart';
import 'package:ente_auth/store/code_display_store.dart';
import 'package:ente_auth/store/code_store.dart';
import 'package:ente_auth/ui/settings/components/auth_settings_page_scaffold.dart';
import 'package:ente_auth/utils/dialog_util.dart';
import 'package:ente_components/ente_components.dart';
import 'package:ente_components/hugeicons.dart';
import 'package:ente_events/event_bus.dart';
import 'package:material_ui/material_ui.dart';

Future<List<Code>> _activeCodes() async {
  final codes = await CodeStore.instance.getAllCodes();
  return codes.where((c) => !c.hasError && !c.isTrashed).toList();
}

/// Criar, renomear e apagar grupos, e escolher os códigos de cada um.
class OrionGroupsPage extends StatefulWidget {
  const OrionGroupsPage({super.key});

  @override
  State<OrionGroupsPage> createState() => _OrionGroupsPageState();
}

class _OrionGroupsPageState extends State<OrionGroupsPage> {
  late final StreamSubscription<CodesUpdatedEvent> _subscription;
  List<String> _groups = [];
  Map<String, int> _counts = {};

  @override
  void initState() {
    super.initState();
    _subscription = Bus.instance.on<CodesUpdatedEvent>().listen((_) => _load());
    _load();
  }

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final codes = await _activeCodes();
    final groups = await CodeDisplayStore.instance.getAllTags(allCodes: codes);
    if (!mounted) return;
    setState(() {
      _groups = groups;
      _counts = {
        for (final group in groups)
          group: codes.where((c) => c.display.tags.contains(group)).length,
      };
    });
  }

  Future<void> _create() async {
    await showTextInputDialog(
      context,
      title: 'Novo grupo',
      label: 'Nome do grupo',
      submitButtonLabel: 'Criar',
      maxLength: 100,
      onSubmit: (value) async {
        await CodeDisplayStore.instance.createGroup(value.trim());
      },
    );
    await _load();
  }

  Future<void> _open(String group) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute(builder: (_) => OrionGroupPage(group: group)),
    );
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    return AuthSettingsPageScaffold(
      title: 'Grupos',
      children: [
        SettingsItem(
          title: 'Criar grupo',
          icon: HugeIcons.strokeRoundedPlusSign,
          showChevron: false,
          onTap: _create,
        ),
        const SizedBox(height: Spacing.lg),
        if (_groups.isEmpty) const Text('Nenhum grupo criado ainda.'),
        for (final group in _groups) ...[
          SettingsItem(
            title: group,
            subtitle: _counts[group] == 1
                ? '1 código'
                : '${_counts[group] ?? 0} códigos',
            onTap: () => _open(group),
          ),
          const SizedBox(height: Spacing.sm),
        ],
      ],
    );
  }
}

class OrionGroupPage extends StatefulWidget {
  const OrionGroupPage({super.key, required this.group});

  final String group;

  @override
  State<OrionGroupPage> createState() => _OrionGroupPageState();
}

class _OrionGroupPageState extends State<OrionGroupPage> {
  List<Code>? _codes;
  final _selected = <String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final codes = await _activeCodes();
    if (!mounted) return;
    setState(() {
      _codes = codes;
      _selected.addAll(
        codes
            .where((c) => c.display.tags.contains(widget.group))
            .map((c) => c.selectionKey),
      );
    });
  }

  Future<void> _save() async {
    await CodeDisplayStore.instance.createGroup(widget.group);
    await CodeDisplayStore.instance.setGroupMembers(
      widget.group,
      _codes!,
      _selected,
    );
    if (mounted) Navigator.of(context).pop();
  }

  Future<void> _rename() async {
    await CodeDisplayStore.instance.showEditDialog(context, widget.group);
    await _closeIfGone();
  }

  Future<void> _delete() async {
    await CodeDisplayStore.instance.showDeleteTagDialog(context, widget.group);
    await _closeIfGone();
  }

  /// Só fecha se o grupo foi mesmo renomeado ou apagado.
  Future<void> _closeIfGone() async {
    final groups = await CodeDisplayStore.instance.getAllTags();
    if (mounted && !groups.contains(widget.group)) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final codes = _codes;
    return AuthSettingsPageScaffold(
      title: widget.group,
      children: [
        const Text('Marque os códigos deste grupo.'),
        const SizedBox(height: Spacing.sm),
        if (codes != null) ...[
          for (final code in codes)
            CheckboxListTile(
              title: Text(code.issuer),
              subtitle: code.account.isEmpty ? null : Text(code.account),
              value: _selected.contains(code.selectionKey),
              onChanged: (value) => setState(
                () => value == true
                    ? _selected.add(code.selectionKey)
                    : _selected.remove(code.selectionKey),
              ),
            ),
          const SizedBox(height: Spacing.md),
          FilledButton(onPressed: _save, child: const Text('Salvar')),
          TextButton(
            onPressed: _rename,
            child: const Text('Renomear grupo'),
          ),
          TextButton(
            onPressed: _delete,
            child: const Text('Apagar grupo (os códigos ficam)'),
          ),
        ],
      ],
    );
  }
}
