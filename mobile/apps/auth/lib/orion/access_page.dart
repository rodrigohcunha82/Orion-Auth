import 'dart:async';

import 'package:ente_auth/models/code.dart';
import 'package:ente_auth/orion/access_store.dart';
import 'package:ente_auth/orion/clipboard_guard.dart';
import 'package:ente_auth/ui/scanner_page.dart';
import 'package:ente_auth/utils/totp_util.dart';
import 'package:ente_lock_screen/local_authentication_service.dart';
import 'package:ente_strings/ente_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Abre o "Acesso Orion", sempre depois do desbloqueio do aparelho. Sem
/// bloqueio de tela configurado, a area nao abre.
Future<void> openOrionAccess(BuildContext context) async {
  final auth = LocalAuthenticationService.instance;
  if (!await auth.isLocalAuthSupportedOnDevice()) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Cadastre uma digital ou um PIN no Android para usar o Acesso Orion.',
          ),
        ),
      );
    }
    return;
  }
  if (!context.mounted) return;
  final ok = await auth.requestLocalAuthentication(
    context,
    'Confirme sua identidade para abrir o Acesso Orion',
    useDebugAuthCache: false,
  );
  if (!ok || !context.mounted) return;
  await Navigator.of(context).push<void>(
    MaterialPageRoute(builder: (_) => const OrionAccessPage()),
  );
}

class OrionAccessPage extends StatefulWidget {
  const OrionAccessPage({super.key});

  @override
  State<OrionAccessPage> createState() => _OrionAccessPageState();
}

class _OrionAccessPageState extends State<OrionAccessPage>
    with WidgetsBindingObserver {
  final _store = OrionAccessStore();
  final _input = TextEditingController();
  Timer? _ticker;
  Code? _code;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _code != null) setState(() {});
    });
    unawaited(_load());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ticker?.cancel();
    _input.dispose();
    super.dispose();
  }

  // Sair do app fecha a area: a proxima visita pede a digital outra vez.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused &&
        mounted &&
        (ModalRoute.of(context)?.isCurrent ?? false)) {
      Navigator.of(context).pop();
    }
  }

  Future<void> _load() async {
    Code? code;
    try {
      code = await _store.read();
    } catch (_) {
      _error = 'Não foi possível ler o código guardado.';
    }
    if (!mounted) return;
    setState(() {
      _code = code;
      _loading = false;
    });
  }

  Future<void> _save(Code code) async {
    await _store.save(code);
    _input.clear();
    _error = null;
    await _load();
  }

  Future<void> _scan() async {
    final result = await Navigator.of(context).push<ScannerPageResult>(
      MaterialPageRoute(builder: (_) => const ScannerPage()),
    );
    final scanned = result?.code;
    if (scanned == null) return;
    await _useInput(scanned.rawData);
  }

  Future<void> _useInput(String value) async {
    try {
      await _save(parseOrionAccessInput(value));
    } catch (_) {
      if (mounted) setState(() => _error = 'Chave ou QR code inválido.');
    }
  }

  Future<void> _remove() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Remover o Acesso Orion?'),
        content: const Text(
          'Sem este código você só entra na conta com a chave de recuperação.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(context.strings.cancel),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Remover'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await _store.delete();
    await _load();
  }

  Future<void> _copy(String value) async {
    await Clipboard.setData(ClipboardData(text: value));
    scheduleClipboardClear(value);
    if (!mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Código copiado')));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Acesso Orion')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                const Text(
                  'Código de acesso à sua conta Orion. Fica só neste aparelho: '
                  'não sincroniza e não entra no backup.',
                ),
                const SizedBox(height: 24),
                if (_error != null) ...[
                  Text(
                    _error!,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (_code != null) ..._codeView(_code!) else ..._setupView(),
              ],
            ),
    );
  }

  List<Widget> _codeView(Code code) {
    final value = getOTP(code);
    final seconds = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    final remaining = code.period - seconds % code.period;
    return [
      Center(
        child: Text(
          '${value.substring(0, value.length ~/ 2)} '
          '${value.substring(value.length ~/ 2)}',
          style: const TextStyle(
            fontSize: 44,
            fontFamily: 'monospace',
            letterSpacing: 2,
          ),
        ),
      ),
      const SizedBox(height: 8),
      Center(child: Text('Muda em $remaining s')),
      const SizedBox(height: 24),
      FilledButton(onPressed: () => _copy(value), child: const Text('Copiar')),
      const SizedBox(height: 8),
      TextButton(onPressed: _remove, child: const Text('Remover')),
    ];
  }

  List<Widget> _setupView() => [
    const Text(
      'Na Web, abra Configurações → Autenticação em duas etapas → Ativar e '
      'leia o QR code daqui.',
    ),
    const SizedBox(height: 16),
    FilledButton(onPressed: _scan, child: const Text('Ler QR code')),
    const SizedBox(height: 24),
    TextField(
      controller: _input,
      autocorrect: false,
      enableSuggestions: false,
      obscureText: true,
      decoration: const InputDecoration(labelText: 'Ou digite a chave'),
    ),
    const SizedBox(height: 12),
    OutlinedButton(
      onPressed: () => _useInput(_input.text),
      child: const Text('Salvar chave'),
    ),
  ];
}
