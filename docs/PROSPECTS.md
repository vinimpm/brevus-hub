# Prospects: captação de prestadores

Tela em `/prospects`, sempre com escolha manual:
1. **Buscar:** digite uma região ou endereço e marque quem interessa ("Salvar selecionados") ou salve tudo.
2. **Salvos:** marque quem vai receber (até 20 por envio) e clique em "Revisar e-mails".
3. **Revisar:** veja o e-mail de cada um, remova quem não quiser e envie um teste para si mesmo.
4. **Enviar:** só funciona com `PROSPECTS_SEND_ENABLED="true"`, a ligar depois do app publicado.

## Envio
- **Teste:** vai sempre para `HUB_OWNER_EMAIL`. Não muda o status do lead.
- **Real:** só para leads "Novo", sem descadastro e com domínio que recebe e-mail. Máximo por dia em
  `PROSPECTS_DAILY_LIMIT`. Lead em "Envio em andamento" por muito tempo indica queda no meio do envio: não é
  reenviado sozinho, para não repetir.
- **SMTP:** no Railway, só no plano Pro. Confira se o provedor aceita e-mail de prospecção.
- **Antes de ligar o envio real:** falta excluir quem já tem conta na Brevus.

## Fontes
| Fonte | Traz | Licença |
|---|---|---|
| Overture Maps | Nome, categoria, telefone, e-mail, rede, localização | CDLA Permissive 2.0 e Apache 2.0 |
| CNPJ da Receita (espelho `cnpjaberto` no Hugging Face) | Nome, CNPJ, CPF do titular do MEI, telefone, e-mail, CEP | Dados abertos do governo |

Google Maps não é usado: os termos proíbem extrair e guardar os dados.

## Segmentos
| Segmento | Categorias |
|---|---|
| Beleza | Barbearia, manicure, cabelo, salão, estética, não identificado |
| Reformas e Reparos | Pedreiro, pintura, elétrica e hidráulica, chaveiro, arquitetura, engenharia, reformas em geral |
| Serviços Domésticos | Diarista e limpeza, babá, cozinheiro |
| Saúde | Fisioterapia, nutrição, psicologia, psiquiatria |

Para incluir uma atividade: `SEGMENTOS` em `scripts/prospects/import.mjs` (CNAE e categoria do Overture) e
`CATEGORIES`/`SEGMENTS` em `lib/prospects/types.ts`. CNAE novo exige `baixar receita` de novo.
Babá e cozinheiro só vêm do Overture: a Receita não tem atividade própria para eles. Construtoras e dentistas ficam fora.

## Atualizar a base (uma vez por mês)
```bash
cd scripts/prospects && npm install
npm run import -- baixar       # guarda as bases em data/prospects (fora do git)
npm run import -- conferir     # mostra os totais, sem gravar
npm run import -- gravar       # substitui o place_index do banco em HUB_DATABASE_URL
```
Versões: `OVERTURE_RELEASE` e `RECEITA_COMPETENCIA`. A carga troca só o `place_index`. Os leads salvos
(`prospects`) não são alterados.

## Regras
- **CPF:** guardado em coluna própria, para uso interno. Não aparece na tela, em e-mail nem para agentes.
- **Agentes:** nenhuma tool pode ler `place_index` ou `prospects`. Só totais agregados.
- **Contador:** e-mail ou telefone repetido em 3 ou mais negócios da mesma base é descartado.
- **Localização da Receita:** estimada pelo CEP. Pode variar algumas quadras.
