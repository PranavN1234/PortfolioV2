import { readFile } from 'node:fs/promises';
import { handleChat } from '../src/chat/handler.ts';
import { knowledgeServices } from '../src/chat/retrieval.ts';

const files = ['experience', 'education', 'certifications', 'projects', 'publications'];
const services = knowledgeServices(async () => Promise.all(files.map(async name => {
  const url = new URL('../knowledge/' + name + '.json', import.meta.url);
  return JSON.parse(await readFile(url, 'utf8'));
})));

const questions = process.argv.slice(2);
if (!questions.length) {
  console.error('Usage: node scripts/ask.mjs "Question" ["Follow-up"]');
  process.exitCode = 1;
}
const history = [];
for (const question of questions) {
  const request = new Request('http://localhost/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history: history.slice(-6) }),
  });
  const response = await handleChat(request, services);
  const body = await response.json();
  console.log(JSON.stringify(body, null, 2));
  if (!response.ok) {
    process.exitCode = 1;
    break;
  }
  history.push({ role: 'user', content: question });
}
