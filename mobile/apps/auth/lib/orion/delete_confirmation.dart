import 'package:material_ui/material_ui.dart';

const orionDeleteWord = 'EXCLUIR';

/// Duas confirmações antes de abrir a tela de exclusão da conta.
Future<bool> confirmAccountDeletion(BuildContext context) async {
  final first = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: const Text('Excluir conta? (1 de 2)'),
      content: const Text(
        'A conta e todos os códigos guardados nela serão apagados. '
        'Exporte os códigos antes, se ainda precisar deles.',
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('Cancelar'),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: const Text('Continuar'),
        ),
      ],
    ),
  );
  if (first != true || !context.mounted) return false;
  final second = await showDialog<bool>(
    context: context,
    builder: (context) => const DeleteWordDialog(),
  );
  return second == true;
}

class DeleteWordDialog extends StatefulWidget {
  const DeleteWordDialog({super.key});

  @override
  State<DeleteWordDialog> createState() => _DeleteWordDialogState();
}

class _DeleteWordDialogState extends State<DeleteWordDialog> {
  String _typed = '';

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Tem certeza? (2 de 2)'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text(
            'Isto não pode ser desfeito. Digite $orionDeleteWord para '
            'continuar.',
          ),
          TextField(
            autofocus: true,
            autocorrect: false,
            textCapitalization: TextCapitalization.characters,
            onChanged: (value) => setState(() => _typed = value),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('Cancelar'),
        ),
        TextButton(
          onPressed: _typed.trim().toUpperCase() == orionDeleteWord
              ? () => Navigator.of(context).pop(true)
              : null,
          child: const Text('Continuar'),
        ),
      ],
    );
  }
}
