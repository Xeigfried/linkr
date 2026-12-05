import { execFileSync } from 'node:child_process';

const staged = process.argv.includes('--staged');
const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const files = (staged ? git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']) : git(['ls-files', '-z'])).split('\0').filter(Boolean);
const findings = [];
for (const file of files) {
  const name = file.toLowerCase();
  const forbidden = /(^|\/)\.env(?:\.|$)/.test(name) && !name.endsWith('/.env.example') && name !== '.env.example';
  const privatePath = /(^|\/)(private|private-backups|backups)\//.test(name);
  const credentialFile = /(?:firebase-admin|firebase-adminsdk|service-account|service_account|serviceaccount|credentials).*\.json$/i.test(name) || /\.(pem|key|p12|pfx|bundle|postman_environment\.json|postman_globals\.json)$/.test(name);
  if (forbidden || privatePath || credentialFile) findings.push({ file, reason: 'private file must remain outside Git' });
  if (/\.(jpg|jpeg|png|webp|woff2|ico|pdf|zip)$/.test(name)) continue;
  const content = git(['show', ':' + file]);
  if (/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}/.test(content)) findings.push({ file, reason: 'credential pattern detected' });
}
if (findings.length) {
  console.error('Commit blocked. Remove private files from the Git index; keep local copies.');
  for (const { file, reason } of findings) console.error(file + ': ' + reason);
  process.exitCode = 1;
} else console.log('Credential check passed for ' + files.length + (staged ? ' staged' : ' tracked') + ' files.');
