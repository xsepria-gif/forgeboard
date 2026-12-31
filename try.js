const {spawn}=require('child_process'),fs=require('fs'),path=require('path');fs.mkdirSync('out');const d=process.cwd(),f=path.join(d,'t.ps1');
fs.writeFileSync(f,"Start-Sleep 3\nSet-Content (Join-Path $env:FB_DIR ($env:N + '.txt')) \"alive, window: $((Get-Process -Id $PID).MainWindowHandle)\"\n");
const ps='C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',a=['-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File',f];
const go=(N,c,args,o)=>{const p=spawn(c,args,{windowsHide:true,stdio:'ignore',env:{...process.env,FB_DIR:path.join(d,'out'),N},...o});p.on('error',e=>console.log(N,e.message));p.on('exit',c=>console.log(N,'exit',c));p.unref()};
go('detached',ps,a,{detached:true});go('detached-nohide',ps,a,{detached:true,windowsHide:false});go('plain',ps,a,{});
go('start','cmd.exe',['/d','/c','start','""','/min',ps,...a],{});
go('start-b','cmd.exe',['/d','/c','start','/b','',ps,...a],{});
go('ps-start',ps,['-NoProfile','-WindowStyle','Hidden','-Command',`Start-Process -WindowStyle Hidden '${ps}' '-NoProfile -ExecutionPolicy Bypass -File "${f}"'`],{});
setTimeout(()=>process.exit(0),2000);
