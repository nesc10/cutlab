// Prepare the installed Manifold build for hosts that forbid runtime code generation (WeChat,
// Xiaohongshu) and, for Xiaohongshu, WebAssembly as well. The geometry code itself is unchanged.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { brotliCompressSync } from 'node:zlib'

const source = 'node_modules/manifold-3d/'
const out = '.engine/'
mkdirSync(out, { recursive: true })

let glue = readFileSync(source + 'manifold.js', 'utf8')
function swap(from, to) {
  // A library upgrade that moves these lines has to be reviewed, not patched blindly.
  if (glue.split(from).length !== 2) throw Error('Manifold glue changed: ' + from.slice(0, 60))
  glue = glue.replace(from, () => to)
}
// Emscripten assembles these two callers as source text. The closures below do the same work,
// following its own DYNAMIC_EXECUTION=0 variant.
swap(
  'let[args,invokerFnBody]=createJsInvoker(argTypes,isClassMethodFunc,returns,isAsync);args.push(invokerFnBody);var invokerFn=newFunc(Function,args)(...closureArgs);',
  `var invokerFn=function(...args){
    var destructors=[],wired=[],call=[cppTargetFunc],self;
    if(isClassMethodFunc){self=argTypes[1].toWireType(destructors,this);call.push(self)}
    for(var i=0;i<argCount-2;++i){wired[i]=argTypes[i+2].toWireType(destructors,args[i]);call.push(wired[i])}
    var rv=cppInvokerFunc(...call);
    if(needsDestructorStack)runDestructors(destructors);
    else for(var i=isClassMethodFunc?1:2;i<argTypes.length;++i)
      if(argTypes[i].destructorFunction!==null)argTypes[i].destructorFunction(i===1?self:wired[i-2]);
    if(returns)return argTypes[0].fromWireType(rv)
  };`,
)
swap(
  'var invokerFunction=newFunc(Function,params)(...args);',
  `var invokerFunction=function(obj,func,destructorsRef,args){
    var values=[],offset=0;
    for(var i=0;i<argCount;++i){values.push(types[i].readValueFromPointer(args+offset));offset+=types[i].argPackAdvance}
    var rv=kind===1?reflectConstruct(func,values):func.apply(obj,values);
    if(!retType.isVoid)return emval_returnValue(retType,destructorsRef,rv)
  };`,
)
// Both hosts supply the module through the instantiateWasm hook, so every other way of loading or
// assembling WebAssembly is unreachable. Remove it, since package reviews scan for these calls.
function cut(from, to, replacement = '') {
  const start = glue.indexOf(from),
    end = glue.indexOf(to, start)
  if (start < 0 || end < 0) throw Error('Manifold glue changed: ' + from)
  glue = glue.slice(0, start) + replacement + glue.slice(end)
}
cut('if(ENVIRONMENT_IS_NODE){const{createRequire', 'var _ManifoldInitialized')
cut('var _scriptName = import.meta.url;', '\n')
cut('var readAsync,readBinary;', 'var out=Module')
cut('function findWasmBinary()', 'function getWasmImports()')
cut('if(!wasmBinaryFile)wasmBinaryFile=', '}var callRuntimeCallbacks', 'throw Error("no engine")')
cut(
  'var convertJsFunctionToWasm=',
  'var updateTableMap',
  'var convertJsFunctionToWasm=()=>{throw Error("callbacks are not supported")};',
)
swap('new WebAssembly.RuntimeError(', 'new Error(')
if (/WebAssembly\.|fetch\(|XMLHttpRequest|import\.meta|new Function/.test(glue))
  throw Error('Manifold glue still contains a blocked call')
writeFileSync(out + 'manifold.js', glue)

const wasm = source + 'manifold.wasm'
writeFileSync(out + 'manifold.wasm.br', brotliCompressSync(readFileSync(wasm)))
execFileSync('node_modules/.bin/wasm2js', ['-all', '-O2', wasm, '-o', out + 'manifold-asm.js'])
const asm = readFileSync(out + 'manifold-asm.js', 'utf8')
const head = "import * as a from 'a';",
  tail = asm.lastIndexOf('var retasmFunc = asmFunc(')
if (!asm.startsWith(head) || tail < 0) throw Error('wasm2js output changed')
writeFileSync(out + 'manifold-asm.js', asm.slice(head.length, tail) + 'export default asmFunc\n')
