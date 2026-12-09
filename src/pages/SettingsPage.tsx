import { Check, ExternalLink, RotateCcw } from 'lucide-react';
import type {
  MediaFilter,
  ProviderId,
  ProviderInfo,
  UserPreferences,
} from '../../shared/types.ts';
import { DEFAULT_PREFERENCES } from '../services/storage.ts';

interface SettingsPageProps {
  preferences: UserPreferences;
  providers: ProviderInfo[];
  onChangePreferences: (next: UserPreferences) => void;
}

export function SettingsPage({
  preferences,
  providers,
  onChangePreferences,
}: SettingsPageProps) {
  const toggleDefaultProvider = (id: ProviderId) => {
    const exists = preferences.enabledProviders.includes(id);
    const nextProviders = exists
      ? preferences.enabledProviders.filter((p) => p !== id)
      : [...preferences.enabledProviders, id];
    if (nextProviders.length === 0) return;
    onChangePreferences({
      ...preferences,
      enabledProviders: nextProviders,
    });
  };

  return (
    <div className="space-y-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-50 sm:text-3xl">Configurações</h1>
          <p className="text-sm text-slate-400">
            Personalize suas preferências locais e consulte o status real das APIs configuradas no
            servidor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChangePreferences({ ...DEFAULT_PREFERENCES })}
          className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-slate-800 bg-[#121726] px-4 py-2 text-xs font-medium whitespace-nowrap text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 sm:self-auto"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restaurar padrões</span>
        </button>
      </header>

      {/* Local Preferences */}
      <section className="space-y-6 rounded-2xl border border-slate-800/80 bg-[#121726] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-100">Preferências locais</h2>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Default Media Filter */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-200">Filtro padrão de pesquisa</p>
            <p className="text-xs text-slate-400">
              Define qual categoria inicia selecionada ao abrir a busca.
            </p>
            <div className="inline-flex rounded-xl border border-slate-800 bg-[#0b0f1b] p-1">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'audio', label: 'Áudio' },
                  { id: 'video', label: 'Vídeo' },
                ] as Array<{ id: MediaFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChangePreferences({ ...preferences, defaultMediaFilter: opt.id })
                  }
                  className={`min-h-[36px] rounded-lg px-4 text-xs font-medium whitespace-nowrap transition-colors ${
                    preferences.defaultMediaFilter === opt.id
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Results per provider */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-200">Resultados por provedor</p>
            <p className="text-xs text-slate-400">
              Quantidade máxima de itens consultados em cada fonte por pesquisa.
            </p>
            <div className="inline-flex rounded-xl border border-slate-800 bg-[#0b0f1b] p-1">
              {[6, 10, 15].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() =>
                    onChangePreferences({ ...preferences, resultsPerProvider: count })
                  }
                  className={`min-h-[36px] rounded-lg px-4 font-mono text-xs font-medium tabular-nums transition-colors ${
                    preferences.resultsPerProvider === count
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {count} itens
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Toggles */}
        <div className="divide-y divide-slate-800/70 border-t border-slate-800/70 pt-2">
          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-slate-200">
                Reprodução automática ao selecionar mídia
              </p>
              <p className="text-xs text-slate-400">
                Inicia o áudio ou vídeo imediatamente ao clicar em Reproduzir.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.autoplayPreview}
              onClick={() =>
                onChangePreferences({
                  ...preferences,
                  autoplayPreview: !preferences.autoplayPreview,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                preferences.autoplayPreview ? 'bg-violet-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  preferences.autoplayPreview ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-slate-200">Salvar histórico de pesquisas</p>
              <p className="text-xs text-slate-400">
                Armazena os termos buscados localmente no navegador (LocalStorage).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.saveSearchHistory}
              onClick={() =>
                onChangePreferences({
                  ...preferences,
                  saveSearchHistory: !preferences.saveSearchHistory,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                preferences.saveSearchHistory ? 'bg-violet-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  preferences.saveSearchHistory ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Default active sources */}
        <div className="space-y-3 border-t border-slate-800/70 pt-5">
          <div>
            <p className="text-sm font-medium text-slate-200">Fontes habilitadas por padrão</p>
            <p className="text-xs text-slate-400">
              Escolha quais provedores vêm marcados automaticamente ao abrir a página Pesquisar.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {providers.map((provider) => {
              const checked = preferences.enabledProviders.includes(provider.id);
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => toggleDefaultProvider(provider.id)}
                  aria-pressed={checked}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    checked
                      ? 'border-violet-500/70 bg-violet-600/20 text-slate-50'
                      : 'border-slate-800 bg-[#0b0f1b] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {checked && <Check className="h-3.5 w-3.5 text-sky-400" />}
                  <span>{provider.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Server Provider Configuration Status (Read-only, secure) */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-100">
            Provedores e chaves de API no servidor
          </h2>
          <p className="text-xs leading-relaxed text-slate-400">
            Todas as chaves de API são protegidas exclusivamente nas variáveis de ambiente do
            backend (Vercel Environment Variables ou arquivo <code className="font-mono text-sky-300">.env</code>).
            Nenhuma credencial é solicitada ou exposta no navegador.
          </p>
        </div>

        <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800/80 bg-[#121726]">
          {providers.map((provider) => (
            <div
              key={provider.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h3 className="text-sm font-semibold text-slate-100">{provider.name}</h3>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      provider.configured ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {provider.configured
                      ? provider.requiresApiKey
                        ? 'Configurado no servidor'
                        : 'Ativo (sem necessidade de chave)'
                      : 'Chave não configurada'}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-xs text-slate-400">
                    {provider.mediaTypes
                      .map((t) => (t === 'audio' ? 'Áudio' : 'Vídeo'))
                      .join(' e ')}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-400">{provider.description}</p>
                <p className="text-xs text-slate-300">{provider.policySummary}</p>

                {provider.envVars.length > 0 && (
                  <p className="pt-1 font-mono text-[11px] text-sky-300/90">
                    Variáveis: {provider.envVars.join(', ')}
                  </p>
                )}
              </div>

              <a
                href={provider.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-slate-800 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-300 transition-colors hover:border-sky-400/50 hover:text-sky-300"
              >
                <span>Documentação</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
