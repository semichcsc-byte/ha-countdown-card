#!/usr/bin/env node
// Verifica uma pasta configurada em config.json: `npm ci`, os comandos do
// projeto e, se pedido, que cada dependência de produção ainda se carrega.
//
// Uso: node verificar.mjs <pasta>
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raizRepo = path.resolve(aqui, '..', '..');
const config = JSON.parse(readFileSync(path.join(aqui, 'config.json'), 'utf8'));
const alvo = process.argv[2];
const entrada = config.pastas.find((p) => p.dir === alvo);
if (!entrada) throw new Error(`A pasta ${alvo} não está em config.json`);
const pasta = path.join(raizRepo, entrada.dir);

function correr(comando) {
  console.log(`\n▶ ${comando}`);
  const r = spawnSync('bash', ['-eo', 'pipefail', '-c', comando], { cwd: pasta, stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`✖ Falhou: ${comando}`);
    process.exit(1);
  }
}

correr('npm ci --no-audit --no-fund');
for (const comando of entrada.verificar ?? []) correr(comando);

if (entrada.carregar) {
  const pkg = JSON.parse(readFileSync(path.join(pasta, 'package.json'), 'utf8'));
  const falhas = [];
  for (const nome of Object.keys(pkg.dependencies ?? {})) {
    if (nome.startsWith('@types/')) continue;
    const script = `import(${JSON.stringify(nome)}).catch((e) => { if (['ERR_PACKAGE_PATH_NOT_EXPORTED', 'ERR_UNSUPPORTED_DIR_IMPORT'].includes(e.code)) return; console.error(e.code ?? '', e.message); process.exit(1); })`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: pasta, encoding: 'utf8', timeout: 60_000 });
    if (r.status !== 0) falhas.push(`${nome}: ${(r.stderr || 'sem saída').trim().split('\n').at(-1)}`);
  }
  if (falhas.length) {
    console.error(`✖ Dependências que não carregam:\n${falhas.join('\n')}`);
    process.exit(1);
  }
  console.log(`✔ ${Object.keys(pkg.dependencies ?? {}).length} dependências de produção carregam`);
}

console.log(`\n✔ ${entrada.dir} verificada`);
