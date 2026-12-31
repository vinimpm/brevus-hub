// Carga dos leads de prestadores (beleza, reformas, domésticos e saúde) da Grande São Paulo no place_index do hub.
//
//   cd scripts/prospects && npm install
//   npm run import -- baixar      baixa as bases para data/prospects (cache local)
//   npm run import -- conferir    monta a lista final e mostra os totais, sem gravar no banco
//   npm run import -- gravar      monta a lista e substitui o place_index em HUB_DATABASE_URL
//
// Para incluir outra fonte: baixe em baixar(), padronize as colunas em uma
// tabela com o mesmo formato de `padrao` e some ao UNION de montar().
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { DuckDBInstance } from '@duckdb/node-api';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(RAIZ, 'data/prospects');
dotenv.config({ path: path.join(RAIZ, '.env'), quiet: true });

const OVERTURE = process.env.OVERTURE_RELEASE || '2026-12-16.0';
const RECEITA = process.env.RECEITA_COMPETENCIA || '2026-11';
const HF = `hf://datasets/cnpjaberto/cnpj-dados-receita-brasil-${RECEITA}`;
// Retângulo da Grande São Paulo.
const BOX = { oeste: -47.21, leste: -45.69, sul: -24.07, norte: -23.18 };

const MUNICIPIOS = [
  'ARUJA', 'BARUERI', 'BIRITIBA MIRIM', 'BIRITIBA-MIRIM', 'CAIEIRAS', 'CAJAMAR', 'CARAPICUIBA', 'COTIA',
  'DIADEMA', 'EMBU', 'EMBU DAS ARTES', 'EMBU-GUACU', 'FERRAZ DE VASCONCELOS', 'FRANCISCO MORATO',
  'FRANCO DA ROCHA', 'GUARAREMA', 'GUARULHOS', 'ITAPECERICA DA SERRA', 'ITAPEVI', 'ITAQUAQUECETUBA',
  'JANDIRA', 'JUQUITIBA', 'MAIRIPORA', 'MAUA', 'MOGI DAS CRUZES', 'OSASCO', 'PIRAPORA DO BOM JESUS',
  'POA', 'RIBEIRAO PIRES', 'RIO GRANDE DA SERRA', 'SALESOPOLIS', 'SANTA ISABEL', 'SANTANA DE PARNAIBA',
  'SANTO ANDRE', 'SAO BERNARDO DO CAMPO', 'SAO CAETANO DO SUL', 'SAO LOURENCO DA SERRA', 'SAO PAULO',
  'SUZANO', 'TABOAO DA SERRA', 'VARGEM GRANDE PAULISTA',
];

// O que entra em cada segmento, por base. As categorias precisam existir em
// lib/prospects/types.ts. Código com null só entra se o nome confirmar (regex de
// nome): são atividades amplas, como consultório médico.
const SEGMENTOS = [
  { // Beleza
    nome: {
      barbearia: 'barbea|barber|barbe[ai]r|navalha',
      manicure: 'manicur|esmalt|\\bnails?\\b|\\bunhas?\\b|pedicur',
      cabelo: 'cabel|\\bhair|coiffeur|trancas',
      estetica: 'estetic|sobrancel|depil|\\bcilios|massag|\\bspa\\b|\\bskin',
    },
    receita: { 9602501: 'indefinido', 9602502: 'estetica' },
    overture: {
      barber: 'barbearia', nail_salon: 'manicure', hair_salon: 'cabelo', hair_stylist: 'cabelo',
      hair_extensions: 'cabelo', beauty_salon: 'salao', skin_care_and_makeup: 'estetica', makeup_artist: 'estetica',
      laser_hair_removal: 'estetica', hair_removal: 'estetica', waxing: 'estetica', threading_service: 'estetica',
      eyebrow_service: 'estetica', eyelash_service: 'estetica',
    },
  },
  { // Reformas e Reparos
    nome: {
      chaveiro: '\\bchaveir',
      arquiteto: 'arquitet|\\binteriores\\b',
      eletrica: 'eletricist|eletrica|encanador|hidraulic',
      pintura: '\\bpint(or|ura)',
      engenheiro: 'engenh',
    },
    receita: {
      4399103: 'pedreiro', 4330404: 'pintura', 4321500: 'eletrica', 4322301: 'eletrica', 9529102: 'chaveiro',
      7111100: 'arquiteto', 7410202: 'arquiteto', 7112000: 'engenheiro', 4330401: 'reformas', 4330402: 'reformas',
      4330403: 'reformas', 4330405: 'reformas', 4330499: 'reformas',
    },
    overture: {
      masonry_concrete: 'pedreiro', painting: null, electrician: 'eletrica', plumbing: 'eletrica',
      key_and_locksmith: 'chaveiro', architectural_designer: 'arquiteto', architect: 'arquiteto',
      interior_design: 'arquiteto', engineering_service: 'engenheiro', structural_engineer: 'engenheiro',
      civil_engineer: 'engenheiro', contractor: 'reformas', handyman: 'reformas', home_service: null,
      building_or_construction_service: null, altering_and_remodeling_contractor: 'reformas',
      bathroom_remodeling: 'reformas', flooring_contractor: 'reformas', roofing: 'reformas',
    },
  },
  { // Serviços Domésticos
    nome: { baba: '\\bbabas?\\b|baby.?sitter', cozinheiro: 'cozinheir|personal chef', diarista: 'diarista|faxin' },
    receita: { 8121400: 'diarista', 9700500: 'diarista' },
    overture: { home_cleaning: 'diarista', cleaning_service: 'diarista', nanny_service: 'baba', personal_chef: 'cozinheiro', home_service: null },
  },
  { // Saúde
    nome: { psiquiatria: 'psiquiatr', fisioterapia: 'fisioterap', nutricao: '\\bnutri', psicologia: 'psicolog|psicanal|psicoterap' },
    receita: { 8650004: 'fisioterapia', 8650002: 'nutricao', 8650003: 'psicologia', 8630503: null },
    overture: {
      physical_therapy: 'fisioterapia', nutrition_service: 'nutricao', psychology: 'psicologia',
      psychotherapy: 'psicologia', psychiatry: 'psiquiatria', counseling: null, health_care: null, doctors_office: null,
    },
  },
];
const lista = (v) => v.map((x) => `'${x}'`).join(',');

const abrir = async (arquivo) => {
  const c = await (await DuckDBInstance.create(arquivo)).connect();
  return { run: (s) => c.run(s), q: async (s) => (await c.runAndReadAll(s)).getRowObjectsJson() };
};
const p = (n) => path.join(CACHE, n).replaceAll('\\', '/');

async function baixarOverture() {
  const db = await abrir(':memory:');
  await db.run("LOAD httpfs; SET s3_region='us-west-2'");
  await db.run(`COPY (
    SELECT id, names.primary AS nome, basic_category, taxonomy.primary AS categoria, confidence,
           operating_status, emails[1] AS email, phones[1] AS fone, socials[1] AS rede, websites[1] AS site,
           addresses[1].freeform AS endereco, addresses[1].locality AS cidade, addresses[1].postcode AS cep,
           bbox.xmin AS lng, bbox.ymin AS lat
    FROM read_parquet('s3://overturemaps-us-west-2/release/${OVERTURE}/theme=places/type=place/*')
    WHERE bbox.xmin BETWEEN ${BOX.oeste} AND ${BOX.leste} AND bbox.ymin BETWEEN ${BOX.sul} AND ${BOX.norte}
  ) TO '${p('overture.parquet')}' (FORMAT parquet)`);
  console.log('Overture baixado.');
}

async function baixarReceita() {
  const db = await abrir(':memory:');
  await db.run('LOAD httpfs; SET http_retries=8; SET http_timeout=120000');
  await db.run(`CREATE TABLE est AS
    SELECT e.*, m.descricao AS cidade FROM '${HF}/estabelecimentos/*.parquet' e
    JOIN '${HF}/municipios/municipios.parquet' m ON m.codigo = e.municipio
    WHERE e.uf = 'SP' AND e.situacao_cadastral = '02' AND e.cnae_fiscal_principal IN (${lista(SEGMENTOS.flatMap((s) => Object.keys(s.receita)))})
      AND m.descricao IN (${MUNICIPIOS.map((m) => `'${m}'`).join(',')})`);
  // A razão social de MEI traz o CPF do titular. Ele vai para uma coluna própria
  // e o nome fica limpo, para o CPF nunca sair em uma mensagem.
  await db.run(`COPY (
    SELECT est.cnpj_basico || est.cnpj_ordem || est.cnpj_dv AS cnpj, est.cnae_fiscal_principal AS cnae,
           trim(regexp_replace(est.nome_fantasia, '[0-9]{6,}', '', 'g')) AS fantasia,
           trim(regexp_replace(emp.razao_social, '[0-9./-]+', ' ', 'g')) AS razao,
           nullif(regexp_extract(emp.razao_social, '([0-9]{11})$', 1), '') AS cpf,
           est.correio_eletronico AS email, est.ddd1 || est.telefone1 AS fone, est.cep, est.bairro, est.cidade,
           concat_ws(' ', est.tipo_logradouro, est.logradouro, est.numero) AS endereco
    FROM est LEFT JOIN '${HF}/empresas/*.parquet' emp USING (cnpj_basico)
  ) TO '${p('receita.parquet')}' (FORMAT parquet)`);
  console.log('Receita baixada.');
}

const EMAIL_OK = "regexp_full_match(email, '[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}')";
const limparEmail = (c) => `lower(trim(${c}))`;

// Tira CPF (com ou sem pontuação) e telefone que vieram dentro do nome.
const CPF = '[0-9]{3}[. ]?[0-9]{3}[. ]?[0-9]{3}[-./ ]?[0-9]{2}';
const limparNome = (c) => `trim(regexp_replace(regexp_replace(${c}, '${CPF}', '', 'g'), '[0-9]{6,}', '', 'g'), ' -/.,')`;

// Fixo com 10 dígitos, celular com 11. Celular antigo (8 dígitos começando em
// 6 a 9) ganha o 9 da frente.
const limparFone = (c) => {
  const d = `regexp_replace(regexp_replace(${c}, '[^0-9]', '', 'g'), '^55([0-9]{10,11})$', '\\1')`;
  return `CASE WHEN length(${d}) = 11 THEN ${d}
    WHEN length(${d}) = 10 AND substr(${d}, 3, 1) IN ('6','7','8','9') THEN substr(${d}, 1, 2) || '9' || substr(${d}, 3)
    WHEN length(${d}) = 10 THEN ${d} END`;
};

// Categoria do lead a partir do código da base (CNAE ou categoria do Overture).
// O nome costuma ser mais específico, então vale primeiro. Sem categoria (código
// com null e nome que não confirma), o negócio não entra na lista.
const categoria = (codigo, base, nome) => `coalesce(${SEGMENTOS.map((s) => `
  CASE WHEN ${codigo} IN (${lista(Object.keys(s[base]))}) THEN CASE
    ${Object.entries(s.nome).map(([cat, re]) => `WHEN regexp_matches(lower(strip_accents(${nome})), '${re}') THEN '${cat}'`).join('\n    ')}
    ${Object.entries(s[base]).map(([cod, cat]) => `WHEN ${codigo} = '${cod}' THEN ${cat ? `'${cat}'` : 'NULL'}`).join('\n    ')} END END`).join(',')})`;

async function montar(db) {
  await db.run(`CREATE TEMP TABLE ov AS SELECT * FROM '${p('overture.parquet')}'`);

  // Localização de cada CEP pela mediana dos endereços do Overture, só com CEP
  // da região (01000 a 09999): a Receita não publica coordenadas.
  await db.run(`CREATE TEMP TABLE cep AS SELECT regexp_replace(cep, '[^0-9]', '', 'g') AS cep, lat, lng FROM ov
    WHERE regexp_full_match(regexp_replace(cep, '[^0-9]', '', 'g'), '0[1-9][0-9]{6}')`);
  await db.run('CREATE TEMP TABLE cep8 AS SELECT cep, median(lat) lat, median(lng) lng FROM cep GROUP BY 1');
  await db.run('CREATE TEMP TABLE cep5 AS SELECT substr(cep,1,5) cep, median(lat) lat, median(lng) lng FROM cep GROUP BY 1 HAVING count(*) >= 3');

  await db.run(`CREATE TEMP TABLE padrao AS
    SELECT 'overture:' || id AS chave, 'overture' AS fonte, nullif(${limparNome('nome')}, '') AS nome,
      NULL AS cnpj, NULL AS cpf,
      ${categoria('categoria', 'overture', 'nome')} AS categoria,
      ${limparEmail('email')} AS email, ${limparFone('fone')} AS fone,
      -- só links http(s): estes campos viram href na tela
      CASE WHEN rede LIKE 'http%://%' THEN rede END AS rede, CASE WHEN site LIKE 'http%://%' THEN site END AS site, endereco,
      NULL AS bairro, cidade, lat, lng, confidence AS confianca
    FROM ov WHERE nome IS NOT NULL AND coalesce(operating_status, 'open') = 'open'
      AND categoria IN (${lista(SEGMENTOS.flatMap((s) => Object.keys(s.overture)))})
    UNION ALL BY NAME
    SELECT 'receita:' || cnpj AS chave, 'receita' AS fonte, coalesce(nullif(${limparNome('fantasia')}, ''), razao) AS nome,
      cnpj, cpf,
      ${categoria('cnae', 'receita', "coalesce(fantasia, '') || ' ' || coalesce(razao, '')")} AS categoria,
      ${limparEmail('email')} AS email, ${limparFone('fone')} AS fone, NULL AS rede, NULL AS site, endereco,
      bairro, cidade, coalesce(cep8.lat, cep5.lat) AS lat, coalesce(cep8.lng, cep5.lng) AS lng, NULL AS confianca
    FROM '${p('receita.parquet')}' r
      LEFT JOIN cep8 ON cep8.cep = r.cep LEFT JOIN cep5 ON cep5.cep = substr(r.cep, 1, 5)
    WHERE coalesce(nullif(fantasia, ''), razao) IS NOT NULL`);

  await db.run('DELETE FROM padrao WHERE categoria IS NULL OR nome IS NULL');
  await db.run(`UPDATE padrao SET email = NULL WHERE email IS NOT NULL AND NOT ${EMAIL_OK}`);
  // E-mail ou telefone em 3+ negócios da mesma base costuma ser do contador.
  for (const campo of ['email', 'fone']) {
    await db.run(`UPDATE padrao SET ${campo} = NULL WHERE (fonte, ${campo}) IN
      (SELECT (fonte, ${campo}) FROM padrao WHERE ${campo} IS NOT NULL GROUP BY fonte, ${campo} HAVING count(*) >= 3)`);
  }
  await db.run("UPDATE padrao SET email = NULL WHERE email LIKE '%contab%' OR email LIKE '%contador%' OR email LIKE '%assessoria%'");

  // Junta repetidos pelo e-mail e depois pelo telefone. Fica a linha do
  // Overture (tem nome e categoria melhores), completada com a outra.
  const juntar = (de, para, campo) => db.run(`CREATE TEMP TABLE ${para} AS SELECT
      arg_min(chave, ordem) AS chave, flatten(list(fontes)) AS fontes,
      ${['nome', 'cnpj', 'cpf', 'categoria', 'email', 'fone', 'rede', 'site', 'endereco', 'bairro', 'cidade', 'lat', 'lng', 'confianca']
        .map((c) => `arg_min(${c}, ordem) FILTER (${c} IS NOT NULL) AS ${c}`).join(', ')}
    FROM (SELECT *, (CASE WHEN list_contains(fontes, 'overture') THEN 0 ELSE 10 END) - coalesce(confianca, 0)
            + (hash(chave) % 1000) / 1e6 AS ordem FROM ${de})
    GROUP BY coalesce(${campo}, chave)`);
  await db.run('CREATE TEMP TABLE base AS SELECT * EXCLUDE (fonte), [fonte] AS fontes FROM padrao WHERE lat IS NOT NULL AND (email IS NOT NULL OR fone IS NOT NULL)');
  await juntar('base', 'por_email', 'email');
  await juntar('por_email', 'final', 'fone');
  await db.run('UPDATE final SET fontes = list_sort(list_distinct(fontes))');
}

async function resumo(db) {
  const [r] = await db.q(`SELECT (SELECT count(*) FROM padrao) lidos, (SELECT count(*) FROM padrao WHERE lat IS NULL) sem_local,
    count(*) finais, count(email) com_email, count(DISTINCT email) emails_unicos, count(fone) com_fone,
    count(cnpj) com_cnpj, count(cpf) com_cpf, count(*) FILTER (len(fontes) = 2) nas_duas, count(*) FILTER (regexp_matches(nome, '${CPF}')) nome_com_cpf FROM final`);
  console.log(r);
  console.table(await db.q('SELECT array_to_string(fontes, \'+\') fontes, categoria, count(*) n, count(email) email FROM final GROUP BY 1,2 ORDER BY 1,3 DESC'));
  if (Number(r.nome_com_cpf) > 0) throw new Error('Há nomes com formato de CPF (CPF deve ficar só na coluna própria). Carga interrompida.');
  if (r.com_email !== r.emails_unicos) throw new Error('Há e-mails repetidos na lista final.');
}

async function gravar(db) {
  const url = new URL(process.env.HUB_DATABASE_URL);
  console.log(`Gravando em ${url.hostname}${url.pathname}`);
  url.search = '';
  await db.run('INSTALL postgres; LOAD postgres');
  await db.run(`ATTACH '${url.href.replaceAll("'", "''")}' AS hub (TYPE postgres)`);
  await db.run('BEGIN');
  await db.run('DELETE FROM hub.public.place_index');
  await db.run(`INSERT INTO hub.public.place_index ("sourceKey", sources, name, cnpj, cpf, category, email, phone, social, website,
      address, neighborhood, city, lat, lng, confidence)
    SELECT chave, fontes, nome, cnpj, cpf, categoria, email, fone, rede, site, endereco, bairro, cidade, lat, lng, confianca FROM final`);
  await db.run('COMMIT');
  console.log('Gravados:', (await db.q('SELECT count(*) n FROM hub.public.place_index'))[0].n);
}

fs.mkdirSync(CACHE, { recursive: true });
const acao = process.argv[2];
if (acao === 'baixar') {
  const db = await abrir(':memory:');
  await db.run('INSTALL httpfs');
  const so = process.argv[3]; // opcional: overture | receita
  await Promise.all([so !== 'receita' && baixarOverture(), so !== 'overture' && baixarReceita()]);
} else if (acao === 'conferir' || acao === 'gravar') {
  const db = await abrir(':memory:');
  await montar(db);
  await resumo(db);
  if (acao === 'gravar') await gravar(db);
} else {
  console.error('Use: baixar | conferir | gravar');
  process.exitCode = 1;
}
