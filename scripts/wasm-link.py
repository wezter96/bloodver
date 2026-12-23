#!/usr/bin/env python3
"""Supply the missing WASM data layout in Blood 0.0.19 metadata objects."""
import subprocess as sp, tempfile, pathlib, sys
args=sys.argv[1:]
with tempfile.TemporaryDirectory() as d:
    for i,a in enumerate(args):
        if not a.startswith('@'): continue
        paths=pathlib.Path(a[1:]).read_text().splitlines()
        for j,p in enumerate(paths):
            if not p.endswith('.o'): continue
            ir=sp.check_output(['llvm-dis',p,'-o','-'])
            if b'target datalayout' in ir: continue
            assert b'target triple = "wasm32-unknown-unknown"' in ir
            paths[j]=d+'/'+str(j)+'.bc'
            sp.run(['llvm-as','-o',paths[j]],input=ir.replace(b'target triple',b'target datalayout = "e-m:e-p:32:32-p10:8:8-p20:8:8-i64:64-i128:128-n32:64-S128-ni:1:10:20"\ntarget triple',1),check=True)
        rsp=pathlib.Path(d)/'link.rsp'
        rsp.write_text('\n'.join(paths))
        args[i]='@'+str(rsp)
    sys.exit(sp.call(['wasm-ld',*args]))
