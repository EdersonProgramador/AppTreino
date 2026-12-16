# ATLLY — Tracking Meta (Pixel) + Google

## O que está implementado no código

- **Google Ads**: tag `AW-18513371658` em `apps/web/index.html` + conversões por
  rótulo (`VITE_GOOGLE_ADS_CONVERSION_*`) em `apps/web/src/lib/google-ads.ts`.
- **GA4**: via `VITE_GA4_MEASUREMENT_ID` (`send_page_view:false`; page views SPA
  são disparados por `trackPageView`).
- **GTM**: via `VITE_GTM_ID` (formato `GTM-XXXX` validado). Só carrega após
  consentimento de publicidade.
- **Meta Pixel**: `apps/web/src/lib/meta-pixel.ts`. Só carrega quando
  `VITE_META_PIXEL_ID` é um ID numérico válido (5–20 dígitos) **e** o visitante
  aceitou cookies de publicidade no banner. `autoConfig` desligado (sem coleta
  automática de PII/Advanced Matching no browser).

## Eventos (fonte única: `apps/web/src/lib/analytics.ts`)

| Ação | Meta | GA4 | Google Ads |
|---|---|---|---|
| Troca de rota (SPA) | `PageView` | `page_view` | — |
| Ver plano em `/ativar` | `ViewContent` | `view_item` | — |
| Cadastro concluído | `CompleteRegistration` | `sign_up` | conversão `signup` |
| Início do checkout | `InitiateCheckout` | `begin_checkout` | conversão `begin_checkout` |
| Pagamento confirmado | `Purchase` | `purchase` | conversão `purchase` |

- Valores sempre em `currency: "BRL"` com `value = centavos/100` quando há valor.
- `eventID` do Meta: `Purchase` usa `atlly_purchase_<transactionId>` (estável,
  pronto para deduplicar com a Conversions API); os demais usam UUID
  (`InitiateCheckout` persiste o ID por plano/sessão). O mesmo ID vai no
  dataLayer como `meta_event_id`.
- `page_path` enviado às tags é sanitizado (só pathname + `plan/step/section`);
  tokens de reset/convite nunca são enviados e são removidos da URL.

## Consentimento (LGPD)

- `index.html` define Consent Mode v2 com padrão **denied** antes do `config`.
- O banner (`ConsentBanner`) grava `atlly-consent-v1` em localStorage; aceitar
  libera Google/Meta/GTM e a atribuição UTM (90 dias); recusar mantém tudo
  negado e apaga a atribuição salva.
- Sem consentimento, o Meta Pixel e o GTM nem são carregados.

## Como ativar em produção (Vercel)

1. No **Meta Events Manager**, crie/abra o dataset (Pixel) da ATLLY e copie o
   **ID numérico** do dataset.
2. Na Vercel → projeto web → Settings → Environment Variables (Production e
   Preview): `VITE_META_PIXEL_ID=<ID numérico>`. Variáveis `VITE_*` são
   públicas por design — nunca coloque token de CAPI no frontend.
3. Redeploy. Valide em Events Manager → Test Events: navegue na home, abra
   `/ativar?plan=...`, cadastre e conclua um pagamento de teste; confira
   `PageView`, `ViewContent`, `CompleteRegistration`, `InitiateCheckout` e
   `Purchase` com valor e `event_id`, sem duplicação em trocas de rota.
4. Verifique o domínio `atlly.com.br` no Business Manager e configure os
   eventos prioritários/agregados conforme a conta de anúncios da ATLLY.
5. Rode `ATLLY_META_PIXEL_ID=<ID> npm run marketing:verify` — ele avisa (sem
   falhar) se o pixel não estiver no bundle e falha se textos editoriais
   internos voltarem à landing.

## Próximo passo: Conversions API (CAPI) — requer ação do dono

O envio server-side **não** está implementado porque depende de um token que só
o dono da conta pode gerar:

1. Events Manager → dataset ATLLY → Settings → Conversions API → gerar token
   de acesso (system user do Business Manager da ATLLY).
2. Guardar o token **somente** no backend (Render: `META_CAPI_ACCESS_TOKEN`,
   `META_DATASET_ID`), nunca em variável `VITE_*`.
3. Implementar na API o envio dos mesmos eventos com o **mesmo `event_id`**
   (`atlly_purchase_<paymentId>` para Purchase), `em`/`ph` com SHA-256
   normalizado, `_fbp`/`_fbc` capturados no browser e repassados no cadastro,
   e `event_source_url` sanitizada. A Meta deduplica browser+servidor pelo
   `event_id` + nome do evento.
4. Validar no Test Events com o código de teste (`test_event_code`) antes de
   ligar em produção.

## Google Ads — pendências do dono

- Preencher na Vercel os rótulos reais `VITE_GOOGLE_ADS_CONVERSION_PURCHASE`,
  `_SIGNUP` e `_BEGIN_CHECKOUT` (sem eles, só há o sinal de URL `/aluno`).
- Escolher **um** método de conversão de compra (rótulo `purchase` **ou** URL
  `/aluno`) para não contar em dobro no Google Ads.
- Preencher `VITE_GA4_MEASUREMENT_ID` (formato `G-XXXX`) para o GA4 receber o
  funil; sem ele, apenas Google Ads/dataLayer recebem os eventos.
