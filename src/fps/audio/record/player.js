import { score, pieces, stems, audioFile, levels } from "../score";
import { Mixer } from "../mixer";
import { SFX } from "../sfx/index";
import { combat } from "../sfx/scene";

const $ = q => document.querySelector(q);
const ctx = new AudioContext();
const mixer = new Mixer(ctx);
const cache = new Map();
const load = url => {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r=>r.arrayBuffer()).then(x=>ctx.decodeAudioData(x)));
  return cache.get(url);
};
const events = combat().filter(e=>!e.name.startsWith("ambient."));
let key=pieces[0], en=false, mode=3, sim=false, playing=false, position=0, started=0, token=0;
let buffers=[], nodes=[], bars=[], eventIndex=0, cycle=0, ready;
const tr=(es,english)=>en?english:es;
const duration=()=>240*score[key].bars/score[key].bpm;
const time=()=>playing?Math.max(0,ctx.currentTime-started)%duration():position;
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
const button=(s,f,active)=>{const b=document.createElement("button");b.innerHTML=s;b.onclick=f;b.className=active?"active":"";return b;};
function labels(){
  $("h1").textContent=score[key].title;
  $("#lang").textContent=en?"ES":"EN";
  $("#meta").textContent=`SOL NEGRO   /   ${score[key].bpm} BPM   /   ${score[key].bars} ${tr("compases","bars")}`;
  $("#play").textContent=playing?tr("Ⅱ Pausa","Ⅱ Pause"):tr("▶ Tocar","▶ Play");
  $("#tracks").textContent=tr("Piezas","Tracks");
  $("#sim").textContent=tr("Mezcla en vivo","Live mix");
  $("#fight").textContent=sim?tr("■ Solo música","■ Music only"):tr("＋ Simulá un combate","＋ Simulate combat");
  $("#fight").className=sim?"active":"";
  $("#objective").textContent=tr("Objetivo","Objective");
  $("#death").textContent=tr("Muerte","Death");
  $("#volume").textContent=tr("Volumen","Volume");
  $("footer").textContent=tr("Cambiá la intensidad al pulso o dejá que la pelea mande.","Switch intensity on the beat or let the fight take over.");
  const names=en?["Dread","Hunt","Surge","Fury"]:["Presagio","Cacería","Asalto","Furia"];
  $("#mode").textContent=names[mode];
  $("#modes").replaceChildren(...names.map((name,i)=>button(`0${i} / ${name}`,()=>{sim=false;level(i);if(!playing)play();},mode===i)));
  $("#songs").replaceChildren(...pieces.map((k,i)=>button(`<small>0${i+1}</small>${score[k].title}<small>${score[k].bpm} BPM</small>`,()=>{pause();key=k;position=0;buffers=[];bars=[];play();},k===key)));
}
function level(i){
  mode=i;
  const beat=60/score[key].bpm;
  const at=started+Math.ceil((ctx.currentTime-started)/beat)*beat;
  nodes.forEach(({gain},j)=>{
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(levels[i][j],at,.024);
  });
  labels();
}
function pause(){
  position=time();
  token++;
  playing=false;
  for(const {src,gain} of nodes){
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0,ctx.currentTime,.008);
    src.stop(ctx.currentTime+.055);
  }
  nodes=[];
  labels();
}
async function play(){
  void ctx.resume();
  const ticket=++token;
  labels();
  $("#play").textContent=tr("Cargando…","Loading…");
  let all;
  try {
    all=await Promise.all([...stems.map(s=>load(audioFile(`${key}-${s}`))),load(audioFile("dread"))]);
  } catch {
    cache.clear();
    if(ticket===token)$("#play").textContent=tr("Reintentar","Retry");
    return;
  }
  if(ticket!==token)return;
  buffers=all;
  const samples=buffers.map(b=>b.getChannelData(0));
  bars=Array.from({length:240},(_,i)=>{
    let peak=0;
    for(let j=Math.floor(i*samples[0].length/240);j<(i+1)*samples[0].length/240;j+=18){
      peak=Math.max(peak,Math.abs(samples[0][j]+samples[1][j]+samples[2][j]));
    }
    return peak;
  });
  const at=ctx.currentTime+.025;
  started=at-position;
  nodes=all.map((buffer,i)=>{
    const src=new AudioBufferSourceNode(ctx,{buffer,loop:true,loopEnd:i===3?buffer.duration:duration()});
    const gain=new GainNode(ctx,{gain:levels[mode][i]});
    src.connect(gain).connect(mixer.music);
    src.start(at,position%buffer.duration);
    return {src,gain};
  });
  playing=true;
  cycle=at;
  eventIndex=0;
  labels();
}
async function simulate(){
  sim=!sim;
  void ctx.resume();
  if(sim) {
    ready??=Promise.all([...new Set(events.map(e=>e.name))].map(async name=>{
      mixer.addRecording(name,await Promise.all(SFX[name].files.slice(0,2).map(load)),SFX[name]);
    }));
    $("#fight").textContent="…";
    await ready;
    if(!playing)await play();
    cycle=ctx.currentTime+.08;eventIndex=0;
  }
  labels();
}
setInterval(()=>{
  if(!playing||!sim||!ready||!mixer.has("jaguar.fire"))return;
  const elapsed=ctx.currentTime-cycle;
  if(elapsed>=14){cycle+=14;eventIndex=0;return;}
  const next=elapsed<.8?1:elapsed<2.8?2:elapsed<10.6?3:0;
  if(mode!==next)level(next);
  while(eventIndex<events.length&&events[eventIndex].at<elapsed+.08){
    const e=events[eventIndex++];
    mixer.play(e.name,e.options,cycle+e.at);
  }
},30);
function paint(){
  const t=time();
  $("#clock").textContent=`${fmt(t)} / ${fmt(duration())}`;
  $("#seek").value=1000*t/duration();
  const canvas=$("canvas"), c=canvas.getContext("2d");
  canvas.width=canvas.clientWidth*2;canvas.height=128;
  const w=canvas.width/240;
  for(let i=0;i<240;i++){
    const h=bars.length?Math.min(123,bars[i]*97):3;
    c.fillStyle=i/240<t/duration()?"#82f2ce":"#ff9468";
    c.fillRect(w*i,(128-h)/2,w*.7,h);
  }
  requestAnimationFrame(paint);
}
$("#gain").oninput=e=>mixer.volume.gain.value=e.target.value/100;
mixer.volume.gain.value=.72;
let seeking=false;
$("#seek").oninput=e=>{
  const x=e.target.value;
  if(!seeking){seeking=playing;pause();}
  position=x/1000*duration();
};
$("#seek").onchange=()=>{if(seeking)play();seeking=false;};
$("#lang").onclick=()=>{en=!en;document.documentElement.lang=en?"en":"es";labels();};
$("#play").onclick=()=>playing?pause():play();
$("#fight").onclick=simulate;
for(const id of ["objective","death"])$("#"+id).onclick=async()=>{
  void ctx.resume();
  const src=new AudioBufferSourceNode(ctx,{buffer:await load(audioFile(id==="objective"?"taken":"death"))});
  src.connect(mixer.music);src.start();
};
labels();
paint();
load(audioFile("dread"));
for(const s of stems)load(audioFile(`${key}-${s}`));
