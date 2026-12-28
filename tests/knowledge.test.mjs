import assert from 'node:assert/strict';
import test from 'node:test';
import { createKnowledge } from '../src/knowledge/service.ts';

const project = {id:'example', revision:1, status:'approved', kind:'work',
  title:'ExampleCo', text:'Built a calendar.', sources:[{url:'https://github.com/example/project'}]};
const post = {...project, id:'post', kind:'activity', title:'Launch', publishedAt:'2026-01-02', relatedIds:['example']};
const files = (...records) => [{schemaVersion:1, subject:'Pranav Iyer', records}];

test('one approval boundary across every read and related ID', () => {
  const kb = createKnowledge();
  kb.refresh(files(project, post));
  for (const query of ['Tell me about ExampleCo experience', 'Tell me about your ExampleCo experience']) {
    assert.equal(kb.search(query)[0].id, project.id);
  }
  assert.equal(kb.search('experience').length, 0);
  assert.deepEqual(kb.getLatest(5).map(x=>x.id), ['post']);
  const copy = kb.getById('example');
  copy.title = 'mutated';
  assert.equal(kb.getById('example').title, 'ExampleCo');
  kb.refresh(files({...project, status:'revoked', revision:2}, post));
  assert.equal(kb.getById('example'), null);
  assert.deepEqual(kb.getById('post').relatedIds, []);
  assert.deepEqual(kb.getByType('work'), []);
  assert.deepEqual(kb.search('ExampleCo'), []);
  assert.throws(()=>kb.refresh(files(project, post)));
  assert.deepEqual(kb.getLatest(10), []);
});

test('stable dates, failed import, removal and replay', () => {
  const kb = createKnowledge();
  const items = files(post, {...post,id:'another'}, {...post,id:'older',publishedAt:'2025-01-01'});
  kb.refresh(items);
  kb.refresh(items);
  assert.deepEqual(kb.getLatest(2).map(r=>r.id), ['another','post']);
  assert.throws(()=>kb.refresh(files({...post, publishedAt:'2026-02-31', revision:2})));
  assert.equal(kb.getById('post'), null);
  kb.refresh(items);
  kb.refresh(files());
  assert.throws(()=>kb.refresh(items));
});
