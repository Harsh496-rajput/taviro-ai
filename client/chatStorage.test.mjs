import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serializableChats,clearLocalChats} from './src/chatStorage.js';
test('saved history removes images without mutating current session',()=>{
 const chats=[{id:'a',messages:[{role:'user',content:'hello',imagePreview:'data:image/png;base64,private'}]}];
 const saved=serializableChats(chats);
 assert.equal(saved[0].messages[0].imagePreview,undefined);
 assert.equal(chats[0].messages[0].imagePreview,'data:image/png;base64,private');
 assert.equal(saved[0].messages[0].content,'hello');
});
test('local deletion only touches the selected account history',()=>{
 const values=new Map([['a','chat'],['b','other'],['theme','dark']]);
 clearLocalChats({removeItem:key=>values.delete(key)},'a');
 assert.equal(values.has('a'),false);assert.equal(values.get('b'),'other');assert.equal(values.get('theme'),'dark');
});

test('malformed stored messages do not discard valid history',()=>{
 const saved=serializableChats([{messages:[null,{role:'user',content:'hello'}]}]);
 assert.deepEqual(saved[0].messages,[{role:'user',content:'hello'}]);
});
