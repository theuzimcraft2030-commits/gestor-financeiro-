# Gestor do Casal (Cloudflare Pages + Functions + D1)

Gestor financeiro do casal: cada um com o próprio login, cofre sincronizado entre os aparelhos e backup no Google Drive.

**Segurança:** tudo é criptografado no aparelho (AES-256-GCM, chave derivada da senha com PBKDF2 de 310 mil rodadas) antes de ir para o servidor. O banco D1 guarda só dados cifrados, a chave do casal embrulhada pela senha de cada um e um hash da prova de senha. Login com limite de 5 tentativas a cada 15 minutos.

## Estrutura
- `public/` site (página única gerada a partir de `app-src/`)
- `functions/api/[[path]].js` API (login, cofre, versões, recuperação)
- `app-src/` código-fonte do app; `python3 app-src/build.py --cloud --out public/index.html` gera o site
- `tests/` testes automatizados (Playwright)

## Publicar
1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → este repositório, branch `cloudflare`. Build command: vazio. Build output directory: `public`.
2. Storage & Databases → D1 → Create database `gestor-casal`.
3. No projeto Pages → Settings → Bindings → Add → D1 database: variable name `DB`, database `gestor-casal`. Depois: Deployments → Retry deployment.
4. Abra o endereço `.pages.dev` e crie o cofre na hora.

As tabelas do banco são criadas sozinhas no primeiro acesso.

## Rodar localmente
`npx wrangler pages dev public --d1 DB=gestor-casal`
