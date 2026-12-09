# STALO MUSIC

Plataforma multimídia web para pesquisar, descobrir, reproduzir, organizar em playlists e baixar músicas e vídeos de fontes oficiais autorizadas, respeitando licenças, permissões e termos de cada provedor.

## Arquitetura do Projeto

```text
├── api/                         # Vercel Serverless Functions (/api/*)
│   ├── analyze.ts               # POST /api/analyze (validação e análise de links)
│   ├── discover.ts              # GET  /api/discover (catálogo inicial aberto)
│   ├── providers.ts             # GET  /api/providers (status real das integrações)
│   ├── search.ts                # GET  /api/search (busca multimídia agregada)
│   └── download/
│       └── verify.ts            # POST /api/download/verify (validação HEAD oficial)
├── server/
│   ├── providers/
│   │   ├── audio/               # Adaptadores independentes de áudio
│   │   │   ├── internetArchiveAudio.ts
│   │   │   ├── jamendo.ts
│   │   │   ├── soundcloud.ts
│   │   │   └── spotify.ts
│   │   └── video/               # Adaptadores independentes de vídeo
│   │       ├── internetArchiveVideo.ts
│   │       ├── pexels.ts
│   │       ├── pixabay.ts
│   │       └── youtube.ts
│   ├── services/                # Orquestração, análise de link, verificação e registro
│   └── utils/                   # Validação de URL, proteção contra hosts privados e sanitização
├── shared/
│   └── types.ts                 # Tipagens compartilhadas entre frontend e backend
├── src/
│   ├── components/              # MediaCard, MediaPlayerBar, Navigation, PlaylistPickerModal
│   ├── pages/                   # Início, Pesquisar, Playlists, Downloads, Histórico, Configurações
│   ├── services/                # Cliente API, LocalStorage e gerenciador de downloads diretos
│   └── utils/                   # Formatação de tempo, bytes e datas
├── server.ts                    # Servidor Express + Vite para desenvolvimento local
└── vercel.json                  # Configuração de build e rotas de funções na Vercel
```

## Política de Fontes e Licenças

| Provedor | Tipo | Requer Chave de API | Download Oficial | Observações |
| --- | --- | --- | --- | --- |
| **Internet Archive** | Áudio e Vídeo | Não (ativo imediatamente) | Sim | Formatos reais do acervo aberto (MP3, OGG, FLAC, WAV, MP4, WEBM). |
| **Jamendo** | Áudio | `JAMENDO_CLIENT_ID` | Sim (quando autorizado) | Exibe download apenas quando `audiodownload_allowed` é `true`. |
| **Pexels** | Vídeo | `PEXELS_API_KEY` | Sim | Resoluções MP4 reais disponibilizadas pela API oficial. |
| **Pixabay** | Vídeo | `PIXABAY_API_KEY` | Sim | Resoluções MP4 reais e tamanhos informados pela API. |
| **SoundCloud** | Áudio | `SOUNDCLOUD_ACCESS_TOKEN` (opcional) | Somente se liberado na fonte | Análise por link via oEmbed já funciona sem chave. |
| **YouTube** | Vídeo | `YOUTUBE_API_KEY` (opcional) | Não | Somente descoberta e player oficial incorporado (oEmbed ativo sem chave). |
| **Spotify** | Áudio | `SPOTIFY_CLIENT_ID` + `SPOTIFY_CLIENT_SECRET` | Não | Somente descoberta e prévia oficial (DRM respeitado; oEmbed ativo sem chave). |

> **Importante:** O STALO MUSIC nunca simula conversões de MP3/WAV/MP4, nunca contorna DRM e nunca encaminha arquivos grandes pelas funções serverless — o backend valida a disponibilidade (`HEAD`) e entrega o endereço oficial autorizado diretamente ao navegador.

---

## Instalação Local

### Pré-requisitos
- Node.js 20 ou superior
- npm 10 ou superior

### Passos

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Crie seu arquivo `.env` a partir do modelo:
   ```bash
   cp .env.example .env
   ```

3. Preencha apenas as variáveis de ambiente das APIs adicionais que desejar ativar (o **Internet Archive** e a análise de links via oEmbed de **YouTube**, **Spotify** e **SoundCloud** já funcionam sem nenhuma chave).

4. Inicie o servidor de desenvolvimento (Frontend + API na porta `3000`):
   ```bash
   npm run dev
   ```

5. Acesse `http://localhost:3000`.

---

## Configuração das APIs Oficiais

Todas as chaves ficam protegidas exclusivamente no servidor (`process.env`), sem exposição no código do cliente:

- **Jamendo (`JAMENDO_CLIENT_ID`)**: Crie uma aplicação gratuita em [developer.jamendo.com](https://developer.jamendo.com/).
- **Pexels (`PEXELS_API_KEY`)**: Solicite sua chave gratuita em [pexels.com/api](https://www.pexels.com/api/).
- **Pixabay (`PIXABAY_API_KEY`)**: Crie uma conta e copie sua chave em [pixabay.com/api/docs](https://pixabay.com/api/docs/).
- **YouTube (`YOUTUBE_API_KEY`)**: Ative a *YouTube Data API v3* no [Google Cloud Console](https://console.cloud.google.com/).
- **Spotify (`SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`)**: Crie um app no [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
- **SoundCloud (`SOUNDCLOUD_ACCESS_TOKEN` / `SOUNDCLOUD_CLIENT_ID`)**: Consulte [developers.soundcloud.com](https://developers.soundcloud.com/).

---

## Publicação na Vercel

O projeto já inclui o diretório `/api` compatível com **Vercel Functions** e o arquivo `vercel.json`.

### Via Painel da Vercel
1. Envie o repositório para o GitHub, GitLab ou Bitbucket.
2. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório.
3. Confirme as configurações de build (detectadas automaticamente pelo `vercel.json`):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Em **Settings → Environment Variables**, adicione as chaves das APIs desejadas (`JAMENDO_CLIENT_ID`, `PEXELS_API_KEY`, `PIXABAY_API_KEY`, `YOUTUBE_API_KEY`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SOUNDCLOUD_ACCESS_TOKEN`).
5. Clique em **Deploy**.

### Via Vercel CLI
```bash
npm i -g vercel
vercel
vercel --prod
```

---

## Armazenamento Local

Na versão MVP (sem login e sem banco externo), os seguintes dados são persistidos automaticamente no `localStorage` do navegador:
- **Playlists personalizadas** (`stalo_music_playlists_v1`)
- **Histórico de downloads** (`stalo_music_download_history_v1`)
- **Histórico de pesquisas** (`stalo_music_search_history_v1`)
- **Preferências do usuário** (`stalo_music_preferences_v1`)
