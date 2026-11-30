import { mkdir,copyFile,readdir } from 'node:fs/promises';
import { resolve,dirname } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export async function prepareOCR(dest){
 const out=resolve(dest,'ocr'),modules=resolve(root,'node_modules');
 for(const d of ['','core','lang','licenses'])await mkdir(resolve(out,d),{recursive:true});
 for(const f of ['tesseract.min.js','worker.min.js'])await copyFile(resolve(modules,'tesseract.js/dist',f),resolve(out,f));
 const core=resolve(modules,'tesseract.js-core');
 const variants=['tesseract-core.wasm.js','tesseract-core-lstm.wasm.js','tesseract-core-simd.wasm.js','tesseract-core-simd-lstm.wasm.js'];
 const files=await readdir(core);for(const f of variants)if(!files.includes(f))throw Error('Missing OCR core '+f);
 for(const f of files.filter(x=>/^tesseract-core(?:-[a-z]+)*\.wasm(?:\.js)?$/.test(x)))await copyFile(resolve(core,f),resolve(out,'core',f));
 for(const lang of ['fra','eng'])await copyFile(resolve(modules,'@tesseract.js-data',lang,'4.0.0_best_int',lang+'.traineddata.gz'),resolve(out,'lang',lang+'.traineddata.gz'));
 for(const [name,path] of [['tesseract','tesseract.js'],['core','tesseract.js-core'],['fra','@tesseract.js-data/fra'],['eng','@tesseract.js-data/eng']]){
  const dir=resolve(modules,path);
  for(const f of (await readdir(dir)).filter(x=>/^(?:license|notice|copying)(?:\..*)?$/i.test(x)))await copyFile(resolve(dir,f),resolve(out,'licenses',name+'-'+f));
 }
 console.log('Local OCR assets prepared at '+out);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await prepareOCR(root);
