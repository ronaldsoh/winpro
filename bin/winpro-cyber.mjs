#!/usr/bin/env node
import { WinProClient } from '../sdk.mjs';
const HELP = `Win-Pro public cybersecurity client (read-only, no API key)\n\n  winpro-cyber updates --country SG --category news [--month YYYY-MM] [--search text] [--page 1] [--cursor token]\n  winpro-cyber summary --country MY\n  winpro-cyber claims --country SG [--search text] [--page 1]\n  winpro-cyber incident --id 12345\n\nOutputs JSON. Source claims are not independent verification. No telemetry or write commands.\n`;
async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help' || command === 'help') { process.stdout.write(HELP); return; }
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!/^--[a-z_]+$/.test(args[i]) || args[i + 1] === undefined || args[i + 1].startsWith('--')) throw new TypeError('Supply named options as --name value. Use --help for examples.');
    const key = args[i].slice(2); if (key in options) throw new TypeError('Do not repeat an option.'); options[key] = ['id', 'page', 'incident_page'].includes(key) ? Number(args[i + 1]) : args[i + 1];
  }
  const allowed = { updates: ['country', 'category', 'month', 'language', 'search', 'page', 'incident_page', 'cursor'], summary: ['country'], claims: ['country', 'search', 'page'], incident: ['id'] };
  if (!allowed[command] || Object.keys(options).some(key => !allowed[command].includes(key))) throw new TypeError('Unsupported command or option. Use --help.');
  const client = new WinProClient(); let data;
  if (command === 'updates') data = await client.updates(Object.keys(options).length ? options : { country: 'SG' });
  if (command === 'summary') data = await client.summary(options.country);
  if (command === 'claims') data = await client.claims(options.country, options);
  if (command === 'incident') data = await client.incident(options.id);
  process.stdout.write(JSON.stringify(data, null, 2) + '\n');
}
main().catch(error => { process.stderr.write(JSON.stringify({ error: error.code || 'invalid_request', message: error.message, ...(error.retryAfter ? { retry_after: error.retryAfter } : {}) }) + '\n'); process.exitCode = 1; });
