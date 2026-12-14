'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./server');
const {readFileSync}=require('node:fs');
const {dirname,join}=require('node:path');
test('HEIF worker and browser decoder are served locally with the matching version and licenses',async t=>{
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const root='http://127.0.0.1:'+server.address().port;
  const worker=await fetch(root+'/heif-worker.js');
  assert.match(worker.headers.get('content-type'),/javascript/);
  const version=require('./package.json').dependencies['libheif-js'];
  const bundle='/vendor/libheif-'+version+'.js';
  assert.ok((await worker.text()).includes(bundle));
  const script=await fetch(root+bundle);
  assert.match(script.headers.get('content-type'),/javascript/);
  const dir=dirname(require.resolve('libheif-js'));
  assert.ok(Buffer.from(await script.arrayBuffer()).equals(readFileSync(join(dir,'libheif-wasm/libheif-bundle.js'))));
  for(const name of ['libheif','libheif-js']){
    const response=await fetch(root+'/vendor/'+name+'-license.txt');
    assert.match(response.headers.get('content-type'),/text\/plain/);
    assert.match(await response.text(),/Lesser General Public License/i);
  }
});
