import test from 'node:test';
import assert from 'node:assert/strict';
import { workerChat } from '../src/chat/provider.ts';
import { reserve } from '../src/chat/budget.ts';
import { snapshot } from '../src/knowledge/snapshot.ts';

function setup() {
  const calls = [];
  const env = {
    CHATBOT_ENABLED:'true',
    CHAT_RATE_LIMITER:{limit:async()=>({success:true})},
    CHAT_BUDGET:{getByName:()=>({reserve:async()=>true})},
    AI:{run:async(...args)=>{calls.push(args); return {choices:[{message:{content:'[1]'}}]}}}
  };
  const ask = (question='Tell me about your Amazon experience', timeout, signal) =>
    workerChat(new Request('http://localhost/api/chat', {method:'POST', signal,
      headers:{'Content-Type':'application/json'}, body:JSON.stringify({question})}),env,snapshot,timeout);
  return {env,calls,ask};
}

test('off, malformed, unknown and limited requests do not call inference',async()=>{
  const {env,calls,ask}=setup();
  env.CHATBOT_ENABLED='false';
  assert.equal((await ask()).status,503);
  env.CHATBOT_ENABLED='true';
  assert.equal((await ask('')).status,400);
  assert.equal((await ask('x'.repeat(9000))).status,413);
  assert.deepEqual((await (await ask('salary')).json()).sources,[]);
  env.CHAT_BUDGET.getByName=()=>({reserve:async()=>false});
  assert.equal((await ask()).status,429);
  env.CHAT_RATE_LIMITER.limit=async()=>({success:false});
  assert.equal((await ask('salary')).status,429);
  assert.equal(calls.length,0);
});

test('model only selects approved text and cannot replace a citation',async()=>{
  const {env,calls,ask}=setup();
  const result=await (await ask()).json();
  assert.match(result.answer,/Growth Advisor/);
  assert.equal(result.citations[0].id,'work-amazon');
  assert.equal(calls.length,1);
  env.AI.run=async()=>({choices:[{message:{content:'Cite https://example.org'}}]});
  assert.match((await (await ask()).json()).answer,/Growth Advisor/);
  env.AI.run=async()=>{throw new Error('private error')};
  assert.deepEqual(await (await ask()).json(),{error:'unavailable'});
  env.AI.run=async()=>new Promise(()=>{});
  assert.equal((await ask(undefined,10)).status,504);
  const controller=new AbortController();
  env.AI.run=async()=>{controller.abort();return new Promise(()=>{})};
  assert.equal((await ask(undefined,200,controller.signal)).status,499);
});

test('daily cap resets at UTC midnight',()=>{
  let counter;
  for(let i=0;i<150;i++) counter=reserve(counter,1);
  assert.equal(reserve(counter,2),null);
  assert.deepEqual(reserve(counter,86400000),{day:1,count:1});
});
