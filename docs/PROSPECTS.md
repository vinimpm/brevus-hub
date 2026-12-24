# Prospects: captação de prestadores

Tela em `/prospects`: digite uma região ou endereço, veja os leads e grave todos com "Salvar todos".

## Fontes
| Fonte | Traz | Licença |
|---|---|---|
| Overture Maps | Nome, categoria, telefone, e-mail, rede, localização | CDLA Permissive 2.0 e Apache 2.0 |
| CNPJ da Receita (espelho `cnpjaberto` no Hugging Face) | Nome, CNPJ, CPF do titular do MEI, telefone, e-mail, CEP | Dados abertos do governo |

Google Maps não é usado: os termos proíbem extrair e guardar os dados.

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
