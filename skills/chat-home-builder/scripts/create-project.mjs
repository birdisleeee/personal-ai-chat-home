import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(skillRoot, 'assets/starter');
const args = process.argv.slice(2);
const flags = args.filter(arg => arg.startsWith('--'));
const paths = args.filter(arg => !arg.startsWith('--'));
if (flags.some(flag => !['--plan', '--verify-only'].includes(flag)) || paths.length > 1) throw new Error('usage: create-project.mjs <empty-directory> [--plan] | --verify-only');
const manifest = JSON.parse(fs.readFileSync(path.join(skillRoot, 'assets/starter-manifest.json'), 'utf8'));
if (manifest.formatVersion !== 1 || !Array.isArray(manifest.files)) throw new Error('unsupported starter manifest');
const seen = new Set();
for (const file of manifest.files) {
  if (typeof file.path !== 'string' || !file.path || file.path.includes('\\') || file.path.includes(':') ||
      path.posix.isAbsolute(file.path) || path.posix.normalize(file.path) !== file.path ||
      file.path.startsWith('../') || seen.has(file.path)) throw new Error('invalid starter path');
  seen.add(file.path);
  const source = path.join(sourceRoot, file.path);
  if (!fs.lstatSync(source).isFile() || fs.lstatSync(source).isSymbolicLink()) throw new Error('starter file must be ordinary: ' + file.path);
  const bytes = fs.readFileSync(source);
  if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new Error('starter digest mismatch: ' + file.path);
}
if (flags.includes('--verify-only')) {
  console.log(JSON.stringify({ status: 'starter-verified', files: seen.size }));
  process.exit(0);
}
if (!paths[0]) throw new Error('an empty destination directory is required');
const target = path.resolve(paths[0]);
const relativeToSkill = path.relative(skillRoot, target);
if (!relativeToSkill || (!relativeToSkill.startsWith('..' + path.sep) && relativeToSkill !== '..' && !path.isAbsolute(relativeToSkill))) throw new Error('destination must be outside the skill directory');
if (fs.existsSync(target) && (fs.lstatSync(target).isSymbolicLink() || !fs.lstatSync(target).isDirectory() || fs.readdirSync(target).length)) throw new Error('destination must be new or empty; existing files were not changed');
if (flags.includes('--plan')) {
  console.log(JSON.stringify({ status: 'plan-only', destination: target, files: [...seen] }, null, 2));
  process.exit(0);
}
fs.mkdirSync(target, { recursive: true });
for (const file of manifest.files) {
  const destination = path.join(target, file.path);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, fs.readFileSync(path.join(sourceRoot, file.path)), { flag: 'wx' });
}
console.log(JSON.stringify({ status: 'starter-created', destination: target, files: seen.size,
  next: ['Read AGENT_GUIDE.md', 'node frontend/check.mjs', 'node tools/check-reference.mjs', 'node frontend/serve.mjs'],
  scope: 'standalone local chat frontend and reference kit; server-side delivery and real Agent require separate verification' }, null, 2));
