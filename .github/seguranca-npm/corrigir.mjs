#!/usr/bin/env node
// Corrige as vulnerabilidades npm de uma pasta só no package.json e no
// package-lock.json: primeiro `npm audit fix` e, para o que ele não resolve
// (dependências transitivas presas a uma versão vulnerável), overrides para a
// primeira versão publicada sem advisories, de preferência no mesmo major.
//
// Uso: node corrigir.mjs <pasta> [ficheiro-de-resumo.json]
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const pasta = path.resolve(process.argv[2] ?? '.');
const saida = process.argv[3];
const RONDAS = 5;
const SILENCIO = ['--ignore-scripts', '--no-audit', '--no-fund'];

// O semver vem com o próprio npm, ao lado do binário do Node.
const npmDir = path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm');
if (!existsSync(npmDir)) throw new Error(`npm não encontrado em ${npmDir}`);
const semver = createRequire(path.join(npmDir, 'package.json'))('semver');

const ficheiroPkg = path.join(pasta, 'package.json');
const ficheiroLock = path.join(pasta, 'package-lock.json');

function npm(args) {
  return spawnSync('npm', args, { cwd: pasta, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
}

function lerJson(ficheiro) {
  const texto = readFileSync(ficheiro, 'utf8');
  const indent = texto.match(/^[ \t]+(?=")/m)?.[0] ?? '  ';
  return { dados: JSON.parse(texto), indent };
}

function escreverJson(ficheiro, dados, indent) {
  writeFileSync(ficheiro, `${JSON.stringify(dados, null, indent)}\n`);
}

function instantaneo() {
  return { pkg: readFileSync(ficheiroPkg, 'utf8'), lock: readFileSync(ficheiroLock, 'utf8') };
}

function repor(estado) {
  writeFileSync(ficheiroPkg, estado.pkg);
  writeFileSync(ficheiroLock, estado.lock);
}

function sincronizarLock() {
  const r = npm(['install', '--package-lock-only', ...SILENCIO]);
  return { ok: r.status === 0, erro: (r.stderr || r.stdout).trim().split('\n').slice(-6).join('\n') };
}

function auditar() {
  const r = npm(['audit', '--json', '--package-lock-only']);
  const relatorio = JSON.parse(r.stdout || '{}');
  if (relatorio.error) throw new Error(`npm audit falhou: ${JSON.stringify(relatorio.error)}`);
  return relatorio;
}

function total(relatorio) {
  return relatorio.metadata?.vulnerabilities?.total ?? 0;
}

function advisoriesPorPacote(relatorio) {
  const porPacote = new Map();
  for (const vuln of Object.values(relatorio.vulnerabilities ?? {})) {
    for (const via of vuln.via) {
      if (typeof via !== 'object') continue;
      const lista = porPacote.get(via.name) ?? [];
      if (!lista.some((a) => a.url === via.url)) lista.push({ range: via.range, url: via.url, title: via.title });
      porPacote.set(via.name, lista);
    }
  }
  return porPacote;
}

function nomeNoLock(chave) {
  const i = chave.lastIndexOf('node_modules/');
  return i === -1 ? null : chave.slice(i + 'node_modules/'.length);
}

function instaladas(lock, nome) {
  return Object.entries(lock.packages ?? {})
    .filter(([chave, meta]) => chave && !meta.link && nomeNoLock(chave) === nome && meta.version)
    .map(([chave, meta]) => ({ chave, versao: meta.version }));
}

function vulneravel(versao, advisories) {
  return advisories.some((a) => semver.satisfies(versao, a.range, { includePrerelease: true }));
}

const cachePublicadas = new Map();
function publicadas(nome) {
  if (!cachePublicadas.has(nome)) {
    const r = npm(['view', nome, 'versions', '--json']);
    const lista = r.status === 0 ? [JSON.parse(r.stdout)].flat() : [];
    cachePublicadas.set(nome, lista.filter((v) => semver.valid(v) && !semver.prerelease(v)).sort(semver.compare));
  }
  return cachePublicadas.get(nome);
}

function escolherVersao(nome, versao, advisories) {
  const seguras = publicadas(nome).filter((v) => semver.gt(v, versao) && !vulneravel(v, advisories));
  return seguras.find((v) => semver.major(v) === semver.major(versao)) ?? seguras[0];
}

function seletor(versao) {
  const major = semver.major(versao);
  return major > 0 ? `^${major}.0.0` : `~0.${semver.minor(versao)}.0`;
}

function especAbaixo(espec, versao) {
  const minima = semver.validRange(espec) && semver.minVersion(espec);
  return Boolean(minima) && semver.lt(minima, versao);
}

function alvoDaChave(chave) {
  const arroba = chave.indexOf('@', 1);
  return arroba === -1 ? chave : chave.slice(0, arroba);
}

// Sobe overrides que prendam o pacote abaixo da versão segura, só na mesma
// linha de versões (`grupo`), para não arrastar outro major para esta.
function subirAninhados(objeto, nome, versao, grupo) {
  const daLinha = (chave, espec) => {
    const minima = semver.validRange(espec) && semver.minVersion(espec);
    if (!minima || !semver.satisfies(minima, grupo)) return false;
    const seletorChave = chave.slice(nome.length + 1);
    return !seletorChave || (semver.validRange(seletorChave) && semver.intersects(seletorChave, grupo));
  };
  for (const [chave, valor] of Object.entries(objeto)) {
    if (valor && typeof valor === 'object') {
      const ponto = valor['.'];
      if (alvoDaChave(chave) === nome && typeof ponto === 'string' && especAbaixo(ponto, versao) && daLinha(chave, ponto)) valor['.'] = `^${versao}`;
      subirAninhados(valor, nome, versao, grupo);
    } else if (typeof valor === 'string' && alvoDaChave(chave) === nome && especAbaixo(valor, versao) && daLinha(chave, valor)) {
      objeto[chave] = `^${versao}`;
    }
  }
}

function corrigirPacote(nome, advisories, lock) {
  const afetadas = instaladas(lock, nome).filter((i) => vulneravel(i.versao, advisories));
  if (!afetadas.length) return null;

  const { dados: pkg, indent } = lerJson(ficheiroPkg);
  const alteracoes = [];
  const porSeletor = new Map();
  for (const { versao } of afetadas) {
    const segura = escolherVersao(nome, versao, advisories);
    if (!segura) return { erro: `sem versão publicada fora de ${advisories.map((a) => a.range).join(' | ')}` };
    const chave = seletor(versao);
    const atual = porSeletor.get(chave);
    if (!atual || semver.gt(segura, atual.segura)) porSeletor.set(chave, { versao, segura });
  }

  const secoes = ['dependencies', 'devDependencies', 'optionalDependencies'];
  const secaoDireta = secoes.find((s) => pkg[s]?.[nome]);
  const raiz = lock.packages?.[`node_modules/${nome}`]?.version;
  pkg.overrides ??= {};

  for (const [chave, { versao, segura }] of porSeletor) {
    if (secaoDireta && raiz && seletor(raiz) === chave) {
      pkg[secaoDireta][nome] = `^${segura}`;
      alteracoes.push(`${nome} ${versao} → ^${segura} (dependência direta)`);
      continue;
    }
    const simples = pkg.overrides[nome];
    if (typeof simples === 'string') {
      if (especAbaixo(simples, segura)) pkg.overrides[nome] = `^${segura}`;
    } else if (simples && typeof simples === 'object') {
      if (typeof simples['.'] !== 'string' || especAbaixo(simples['.'], segura)) simples['.'] = `^${segura}`;
    } else {
      const chaveOverride = `${nome}@${chave}`;
      const existente = pkg.overrides[chaveOverride];
      if (typeof existente !== 'string' || especAbaixo(existente, segura)) pkg.overrides[chaveOverride] = `^${segura}`;
    }
    subirAninhados(pkg.overrides, nome, segura, chave);
    alteracoes.push(`${nome} ${versao} → ^${segura}`);
  }

  // Um bloco aninhado ("pai": { ... }) isola a subárvore dos overrides de topo,
  // por isso a cópia vulnerável por baixo dele precisa do override lá dentro.
  for (const { chave, versao } of afetadas) {
    const antepassados = chave.split('node_modules/').map((s) => s.replace(/\/$/, '')).filter(Boolean).slice(0, -1);
    const segura = porSeletor.get(seletor(versao))?.segura;
    for (const [chaveOverride, bloco] of Object.entries(pkg.overrides)) {
      if (!segura || !bloco || typeof bloco !== 'object' || !antepassados.includes(alvoDaChave(chaveOverride))) continue;
      if (typeof bloco[nome] !== 'string' || especAbaixo(bloco[nome], segura)) bloco[nome] = `^${segura}`;
    }
  }

  escreverJson(ficheiroPkg, pkg, indent);

  // Sem isto o npm mantém as entradas antigas do lockfile e ignora o override.
  const { dados: lockAtual, indent: indentLock } = lerJson(ficheiroLock);
  for (const { chave } of afetadas) delete lockAtual.packages[chave];
  escreverJson(ficheiroLock, lockAtual, indentLock);

  return { alteracoes };
}

const inicial = sincronizarLock();
if (!inicial.ok) throw new Error(`O package-lock.json não sincroniza com o package.json:\n${inicial.erro}`);
const antes = total(auditar());

npm(['audit', 'fix', '--package-lock-only', ...SILENCIO]);

const alteracoes = [];
const porResolver = new Map();
for (let ronda = 0; ronda < RONDAS; ronda++) {
  const pendentes = [...advisoriesPorPacote(auditar())].filter(([nome]) => !porResolver.has(nome));
  if (!pendentes.length) break;

  let progresso = false;
  for (const [nome, advisories] of pendentes) {
    const estado = instantaneo();
    const resultado = corrigirPacote(nome, advisories, JSON.parse(estado.lock));
    if (!resultado) continue;
    if (resultado.erro) {
      porResolver.set(nome, resultado.erro);
      continue;
    }
    let sinc = sincronizarLock();
    // Na primeira vez que o package.json ganha "overrides", o npm só os aplica numa segunda passagem.
    const persiste = () => instaladas(JSON.parse(readFileSync(ficheiroLock, 'utf8')), nome).some((i) => vulneravel(i.versao, advisories));
    if (sinc.ok && persiste()) sinc = sincronizarLock();
    if (sinc.ok && persiste()) sinc = { ok: false, erro: 'o npm manteve a versão vulnerável apesar do override' };
    if (!sinc.ok) {
      repor(estado);
      porResolver.set(nome, `o npm recusou a alteração: ${sinc.erro}`);
      continue;
    }
    alteracoes.push(...resultado.alteracoes);
    progresso = true;
  }
  if (!progresso) break;
}

const final = auditar();
for (const [nome, advisories] of advisoriesPorPacote(final)) {
  if (!porResolver.has(nome)) porResolver.set(nome, advisories.map((a) => `${a.title} (${a.range})`).join('; '));
}

const resumo = {
  pasta: path.relative(process.cwd(), pasta) || '.',
  antes,
  depois: total(final),
  alteracoes: [...new Set(alteracoes)],
  porResolver: Object.fromEntries(porResolver),
};
console.log(JSON.stringify(resumo, null, 2));
if (saida) writeFileSync(saida, JSON.stringify(resumo));
