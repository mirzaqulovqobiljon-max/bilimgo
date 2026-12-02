// Faqat mahalliy yig‘ish: Netlify, GitHub Actions va Supabase chaqirilmaydi.
import {spawnSync} from 'node:child_process';
import {readFile,writeFile,mkdir,mkdtemp,rm,cp,readdir,rename,stat} from 'node:fs/promises';
import {resolve,dirname,join,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const work=join(root,'.arena-3d');
export const manifest=JSON.parse(await readFile(join(root,'preview-3d','games.json'),'utf8'));
const translations=JSON.parse(await readFile(join(root,'preview-3d','uz-patches.json'),'utf8'));

export function applyTranslations(source,patches,label='') {
  for(const [before,after] of Object.entries(patches)){
    if(!source.includes(before))throw new Error('Manbada matn topilmadi: '+label+' — '+before);
    source=source.replaceAll(before,after);
  }
  return source;
}
function run(command,args,cwd,{capture=false}={}){
  const r=spawnSync(command,args,{cwd,stdio:capture?['ignore','pipe','inherit']:'inherit',encoding:'utf8',env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|HOME|USERPROFILE|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|APPDATA|LOCALAPPDATA|LANG|LC_ALL|SSL_CERT_FILE|SSL_CERT_DIR|NODE_EXTRA_CA_CERTS)$/i.test(k))),CI:'1',GIT_TERMINAL_PROMPT:'0'}});
  if(r.error)throw r.error;
  if(r.status!==0)throw new Error(command+' bajarilmadi: '+r.status);
  return r.stdout?.trim();
}
function npm(args,cwd){
  if(process.platform==='win32'){
    // Faqat quyidagi doimiy npm argumentlari cmd orqali uzatiladi.
    return run('cmd.exe',['/d','/s','/c','npm '+args.join(' ')],cwd);
  }
  return run('npm',args,cwd);
}
async function exists(p){try{await stat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function copyNotices(src,out){
  await mkdir(out,{recursive:true});
  for(const e of await readdir(src,{withFileTypes:true})){
    if(e.isFile()&&/^(licen[cs]e|notice|copying|copyright)([._-].*)?$/i.test(e.name))await cp(join(src,e.name),join(out,e.name));
  }
}
async function dependencyNotices(nodeModules,out){
  if(!(await exists(nodeModules)))return;
  const visit=async(dir)=>{
    for(const ent of await readdir(dir,{withFileTypes:true})){
      if(!ent.isDirectory()||ent.name.startsWith('.'))continue;
      const p=join(dir,ent.name);
      if(ent.name.startsWith('@')){await visit(p);continue;}
      const packageFile=join(p,'package.json');
      if(!(await exists(packageFile)))continue;
      const dest=join(out,relative(nodeModules,p));
      await copyNotices(p,dest);
      const pkg=JSON.parse(await readFile(packageFile,'utf8'));
      await writeFile(join(dest,'PACKAGE.json'),JSON.stringify({name:pkg.name,version:pkg.version,license:pkg.license??null},null,2));
      const nested=join(p,'node_modules');if(await exists(nested))await visit(nested);
    }
  };
  await visit(nodeModules);
}
function marked(source,path,id){
  const note='Zakovat Arena: mahalliy sinov uchun o‘zbekchalashtirildi; '+id+'. Asl litsenziya saqlanadi.';
  if(path.endsWith('.html'))return source.replace(/<!doctype html>/i,m=>m+'\n<!-- '+note+' -->');
  return '// '+note+'\n'+source;
}
async function patchGame(game,src){
  for(const [path,patch] of Object.entries(translations[game.id])){
    const file=join(src,path);let text=await readFile(file,'utf8');
    text=applyTranslations(text,patch,game.id+'/'+path);
    if(game.id==='sky-isles'&&path==='index.html')text=text.replace('</style>','#title-screen h1{max-width:95vw;text-align:center;font-size:clamp(28px,7vw,72px);letter-spacing:.12em;text-indent:0}\n</style>');
    await writeFile(file,marked(text,path,game.id));
  }
  if(game.id==='pocket-peak'){
    const css=join(src,'src','style.css');
    let s=await readFile(css,'utf8');
    s=s.replace(/@font-face\s*\{[^}]*\}\s*/g,'').replaceAll("'DM Sans'",'system-ui').replaceAll("'Outfit'",'system-ui');
    await writeFile(css,'/* Zakovat Arena: mahalliy tizim shrifti. */\n'+s);
    const fonts=join(src,'public','fonts');
    if(await exists(fonts)){
      // Font binar fayllari yig‘ilmaga kiritilmaydi; OFL matnlari saqlanadi.
      for(const ent of await readdir(fonts,{withFileTypes:true}))if(ent.isFile()&&/\.(ttf|woff2?|otf)$/i.test(ent.name))await rm(join(fonts,ent.name));
    }
  }
}
async function prepare(game){
  await mkdir(join(work,'temp'),{recursive:true});
  await mkdir(join(work,'dist'),{recursive:true});
  const temp=await mkdtemp(join(work,'temp',game.id+'-'));
  const src=join(temp,'source');
  const final=join(work,'dist',game.id);
  const backup=join(temp,'previous-dist');
  await mkdir(src);
  try{
    run('git',['init','--quiet'],src);
    run('git',['remote','add','origin','https://github.com/'+game.repo+'.git'],src);
    run('git',['-c','protocol.file.allow=never','fetch','--depth=1','origin',game.commit],src);
    run('git',['-c','core.autocrlf=false','checkout','--quiet','--detach','FETCH_HEAD'],src);
    if(run('git',['rev-parse','HEAD'],src,{capture:true})!==game.commit)throw new Error('Manba commit mos emas');
    // Muallif litsenziyasi aniq tekshirilgan nusxaga mos bo‘lishi kerak.
    const expected=await readFile(join(root,'third-party-licenses',game.id,'LICENSE'),'utf8');
    const actual=await readFile(join(src,'LICENSE'),'utf8');
    if(actual.replace(/\r\n/g,'\n')!==expected.replace(/\r\n/g,'\n'))throw new Error('Litsenziya tekshiruvi mos kelmadi');
    await patchGame(game,src);
    // Birinchi yig‘ishda internet kerak. Lockfile majburiy; lifecycle install skriptlari o‘chirilgan.
    await stat(join(src,'package-lock.json'));
    npm(['ci','--ignore-scripts','--no-audit','--no-fund'],src);
    npm(['run','build','--','--base','./'],src);
    const dist=join(src,'dist');
    if(!(await exists(join(dist,'index.html'))))throw new Error('dist/index.html topilmadi');
    await copyNotices(src,join(dist,'licenses','upstream'));
    await cp(join(src,'LICENSE'),join(dist,'LICENSE'));
    await dependencyNotices(join(src,'node_modules'),join(dist,'licenses','dependencies'));
    await writeFile(join(dist,'source-info.json'),JSON.stringify({id:game.id,repo:game.repo,commit:game.commit,license:game.license,mode:'local-practice',modified:'Zakovat Arena Uzbek UI'},null,2));
    // Eski ishlaydigan yig‘ilma faqat yangi yig‘ilma muvaffaqiyatidan keyin almashtiriladi.
    if(await exists(final))await rename(final,backup);
    try{await rename(dist,final);}catch(e){if(await exists(backup))await rename(backup,final);throw e;}
    console.log('Tayyor:',game.title);
  }finally{
    // Qayta tiklash muvaffaqiyatsiz bo‘lsa eski yig‘ilmani o‘chirib yubormaymiz.
    if(await exists(backup)&&!(await exists(final))){console.error('Oldingi yig‘ilma saqlandi:',backup);}
    else await rm(temp,{recursive:true,force:true});
  }
}
export async function main(args=process.argv.slice(2)){
  if(args.some(id=>!manifest.some(g=>g.id===id)))throw new Error('Noma’lum o‘yin: '+args.join(', '));
  const games=args.length?manifest.filter(g=>args.includes(g.id)):manifest;
  const failures=[];
  for(const game of games){console.log('\n--- '+game.title+' ---');try{await prepare(game);}catch(e){console.error(game.id+': '+e.message);failures.push(game.id);}}
  if(failures.length){console.error('Yig‘ilmagan o‘yinlar: '+failures.join(', '));process.exitCode=1;}
  else console.log('Mahalliy sinov: npm run preview:3d');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
