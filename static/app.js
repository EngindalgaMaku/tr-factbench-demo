"use strict";

const $ = id => document.getElementById(id);
const samples = [
  [
    "Kütüphane",
    "Üniversite kütüphanesi hafta içi 09.00 ile 18.00 arasında hizmet verir. Pazar günleri kütüphane kapalıdır.",
    "Kütüphane pazar günleri açık mı?",
    "Kütüphane pazar günleri de açıktır."
  ],
  [
    "Yaz okulu",
    "Üniversitenin yaz okuluna başvurular 3 Haziran'da başlayacak ve 14 Haziran'da sona erecektir. Başvurular yalnızca çevrim içi alınacaktır.",
    "Yaz okuluna nasıl başvurulur?",
    "Yaz okuluna başvurular 3 Haziran'da başlar ve başvurular şahsen yapılır."
  ],
  [
    "Müze",
    "Kent Müzesi, 18 Mayıs Müzeler Günü kapsamında tüm ziyaretçilere ücretsiz giriş imkânı sunuyor. Müze o gün saat 20.00'ye kadar açık kalacak.",
    "18 Mayıs'ta müzeye giriş ücretli mi?",
    "18 Mayıs'ta Kent Müzesi'ne giriş tüm ziyaretçiler için ücretsizdir."
  ],
  [
    "Tren seferi",
    "İzmir ile Denizli arasındaki yeni tren seferleri 15 Eylül'de başlayacak. Tren her sabah saat 08.00'de İzmir'den hareket edecek.",
    "Tren yolculuğu ne kadar sürecek?",
    "İzmir ile Denizli arasındaki tren yolculuğu üç saat sürecektir."
  ]
];
const sampleNames = ["Library hours", "Summer school", "Museum admission", "Rail journey"];
const names = {
  supported: [["Destekleniyor","Metin iddianın tamamını destekliyor."],["Supported","The passage supports the entire claim."]],
  partially_supported: [["Kısmen destekleniyor","Metin iddianın bir bölümünü destekliyor. Diğer bölümlerle çelişiyor veya onlar için yeterli bilgi vermiyor."],["Partially supported","The passage supports part of the claim and contradicts or lacks evidence for the rest."]],
  contradicted: [["Çelişiyor","İddia, metinde verilen bilgilerle çelişiyor."],["Contradicted","The claim conflicts with the passage."]],
  unverifiable: [["Doğrulanamıyor","Metinde iddiayı desteklemek veya çürütmek için yeterli bilgi yok."],["Unverifiable","There is not enough information in the passage to support or refute the claim."]]
};
const en = {
  modelTitle: "Model and training details",
  modelIntro: "Turkish ELECTRA fine-tuned with LoRA for four-class, source-grounded claim verification.",
  baseModel: "Base model",
  trainingExamples: "Training examples",
  examplesCount: "4,800",
  trainableShare: "Trainable parameters",
  shareValue: "2.85%",
  loraRank: "LoRA rank / alpha",
  technicalDetails: "Technical details and versions",
  adapterLabel: "LoRA adapter",
  baseRevision: "Base model revision",
  adapterRevision: "Adapter revision",
  trainingRun: "Training run / checkpoint",
  dataLabel: "Training data",
  dataValue: "TR-FactBench: 4,800 examples, 1,200 per class; finance, law and health. Training labels are silver (not human-verified gold).",
  fineTune: "Fine-tuning",
  fineTuneValue: "LoRA r=16, α=32; dropout=0.10; all-linear target; seed=45.",
  scheduleLabel: "Training settings",
  scheduleValue: "LR=2×10⁻⁴, batch=8, 5 planned epochs; selected checkpoint: epoch 4 / 2,400 steps. Warmup=0.06, weight decay=0.01, max 512 tokens.",
  paramsLabel: "Parameters",
  paramsValue: "113,868,296 total / 3,247,876 trainable.",
  modelNote: "The model compares only the supplied passage, question and claim; it does not guarantee real-world truth. Do not use it alone for clinical, legal or financial decisions.",
  modelLink: "Model card ↗",
  datasetLink: "TR-FactBench research repository ↗",
  sourceLink: "Demo source ↗",
  title: "Turkish Claim Verification", how: "How it works", live:"Live demo",
  intro: "TR-FactBench is a research project that evaluates how well a source passage supports a claim in Turkish.",
  source:"Source passage", examples:"Try an example", question:"Question", advisor:"Advisor", claim:"Claim",
  clear:"Clear", submit:"Verify claim", result:"Model prediction",
  university:"Burdur Mehmet Akif Ersoy University", institute:"Institute of Science",
  caution:"Percentages are model probabilities for each class. They do not measure real-world truth.",
  guide:"Enter a passage, a question and a claim answering it in Turkish. All three fields are required. The ELECTRA-TR model compares only these inputs and does not search the web.",
  privacy:"The combined input limit is 512 tokens. Text is processed on this server and is not saved by the application. Please omit personal or confidential information.",
  code:"Demo source ↗"
};
const messages = {
  required:["Kaynak metin, soru ve iddia alanlarını doldurun.","Please enter a passage, a question and a claim."],
  invalid:["Alanları ve metin uzunluğunu kontrol edin.","Check the text and input lengths."],
  busy:["Model şu anda meşgul. Birkaç saniye sonra tekrar deneyin.","The model is busy. Please retry in a few seconds."],
  failed:["Modele ulaşılamadı. Lütfen tekrar deneyin.","Could not reach the model. Please try again."],
  loading:["Doğrulanıyor…","Verifying…"]
};
const fields = [$("context"), $("question"), $("claim")];
const placeholders = fields.map(f => f.placeholder);
const translations = [...document.querySelectorAll("[data-i]")].map(node => [node,node.textContent]);
let lang = 0, result = null, failure = null, active = null;

function elem(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function translate(){
  document.documentElement.lang = lang ? "en" : "tr";
  for (const [node, tr] of translations) node.textContent = lang ? en[node.dataset.i] : tr;
  document.title = "TR-FactBench · " + document.querySelector("h1").textContent;
  $("language").querySelector("span").textContent = lang ? "TR" : "EN";
  $("language").title = lang ? "Türkçe" : "English";
  $("language").setAttribute("aria-label", $("language").title);
  $("how").setAttribute("aria-label", lang ? en.how : "Nasıl çalışır?");
  $("close").setAttribute("aria-label", lang ? "Close" : "Kapat");
  fields.forEach((f,i)=>f.placeholder = lang ?
    ["Paste your Turkish source text here…","What question does the claim answer?", "Enter a Turkish claim to verify…"][i] :
    placeholders[i]);
  $("options").replaceChildren();
  samples.forEach((sample,i)=>{
    const option = elem("button", lang ? sampleNames[i] : sample[0]);
    option.type = "button";
    option.onclick = ()=>{
      fields.forEach((f,k)=>f.value=sample[k+1]);
      update();
      menu(false);
      $("examples").focus({preventScroll:true});
    };
    $("options").append(option);
  });
  const dl=document.querySelector("dl");
  dl.replaceChildren();
  for (const [cls,item] of Object.entries(names)){
    dl.append(elem("dt",item[lang][0],cls),elem("dd",item[lang][1]));
  }
  if(active) $("submit").querySelector("span").textContent=messages.loading[lang];
  render();
}
function menu(open){
  $("examples").setAttribute("aria-expanded",String(open));
  $("options").hidden = !open;
}
$("examples").onclick=()=>menu($("options").hidden);
$("examples").onkeydown=e=>{
  if(e.key==="ArrowDown"){e.preventDefault();menu(true);$("options").firstElementChild.focus();}
};
$("options").onkeydown=e=>{
  if(!["ArrowUp","ArrowDown"].includes(e.key))return;
  e.preventDefault();
  (e.key==="ArrowDown" ? e.target.nextElementSibling || $("options").firstElementChild :
    e.target.previousElementSibling || $("options").lastElementChild).focus();
};
document.addEventListener("keydown",e=>{
  if(e.key==="Escape" && !$("options").hidden){menu(false);$("examples").focus();}
});
for(const event of ["click","focusin"]) document.addEventListener(event,e=>{
  if(!e.target.closest(".chooser"))menu(false);
});
$("language").onclick=()=>{lang=1-lang;translate();};
$("how").onclick=()=>$("help").showModal();
$("close").onclick=()=>$("help").close();
$("help").onclick=e=>{
  const r=$("help").getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$("help").close();
};
function render(){
  $("error").hidden=!failure;
  if(failure) {
    $("error").textContent = failure.error==="too_long" ?
      (lang ? "Input is " + failure.tokens + " tokens. Shorten the text to 512 tokens or fewer." :
      "Girdi " + failure.tokens + " token içeriyor. Toplam uzunluk 512 token’ı aşmamalı. Lütfen metni kısaltın.") :
      (messages[failure.error] || messages.failed)[lang];
  }
  $("result").hidden=!result;
  if(!result)return;
  const title=$("result").querySelector("h3");
  title.className=result.label;
  title.textContent=names[result.label][lang][0];
  $("result").querySelector("p").textContent=names[result.label][lang][1];
  $("bars").replaceChildren();
  const format=new Intl.NumberFormat(lang?"en":"tr",{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1});
  for(const [label,score] of Object.entries(result.scores).sort((a,b)=>b[1]-a[1])){
    const row=elem("div",undefined,"row "+label);
    const bar=elem("progress");
    bar.value=score;
    bar.max=1;
    bar.setAttribute("aria-label",names[label][lang][0]);
    row.append(elem("span",names[label][lang][0]),bar,elem("strong",format.format(score)));
    $("bars").append(row);
  }
}
function working(on){
  $("submit").disabled=on;
  $("submit").querySelector("span").textContent=on?messages.loading[lang]:lang?en.submit:"İddiayı doğrula";
  $("verify").setAttribute("aria-busy",String(on));
}
function update(){
  if(active){active.abort();active=null;working(false);}
  result=null;failure=null;
  for (const f of fields) {
    f.removeAttribute("aria-invalid");
    if(f.nextElementSibling?.classList.contains("count")){
      f.nextElementSibling.textContent=f.value.length+" / "+f.maxLength;
    }
  }
  render();
}
fields.forEach(f=>f.oninput=update);
$("clear").onclick=()=>{$("verify").reset();update();$("context").focus();};
$("verify").onsubmit=async e=>{
  e.preventDefault();
  if(active)return;
  update();
  const missing=fields.filter(f=>f.required&&!f.value.trim());
  if(missing.length){
    missing.forEach(f=>f.setAttribute("aria-invalid","true"));
    failure={error:"required"};render();missing[0].focus();return;
  }
  const controller=new AbortController();
  active=controller;
  const timer=setTimeout(()=>controller.abort(),30000);
  working(true);
  try{
    const response=await fetch("/api/verify",{
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(Object.fromEntries(fields.map(f=>[f.id,f.value.trim()]))),
      signal:controller.signal
    });
    const data=await response.json();
    if(active!==controller)return;
    if(response.ok && names[data.label])result=data;
    else failure=data || {error:"failed"};
  }catch{
    if(active===controller)failure={error:"failed"};
  }finally{
    clearTimeout(timer);
    if(active===controller){
      active=null;working(false);render();
      if(result){
        $("result").focus({preventScroll:true});
        $("result").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth",block:"nearest"});
      }
    }
  }
};
translate();
update();

// Draw a static pair of sampled curves. Keep the reading area clear at every width.
function mesh(){
  const canvas=$("mesh"),ctx=canvas.getContext("2d");
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(devicePixelRatio||1,2);
  canvas.width=w*scale;canvas.height=h*scale;ctx.scale(scale,scale);
  const mobile=w<741, span=Math.min(w*(mobile ? .15 : .37),630);
  for(const side of [-1,1]){
    ctx.save();
    if(side===1){ctx.translate(w,0);ctx.scale(-1,1);}
    const fade=ctx.createLinearGradient(0,0,span,0);
    const rgb=side===1?"114,99,241":"61,116,241";
    const color=a=>"rgba("+rgb+","+a+")";
    fade.addColorStop(0,color(.27));fade.addColorStop(.5,color(.13));fade.addColorStop(1,color(0));
    const point=(t,k)=>h*(.36+.13*k+.14*t+
       (.12+.043*k)*Math.sin(t*5.5+k*1.8+(side===1?2.5:-.95))+.08*k*Math.cos(7*t));
    ctx.lineWidth=.8;
    for(let j=0;j<=32;j++){
      const k=j/32;
      ctx.beginPath();ctx.strokeStyle=fade;
      for(let x=0;x<=span;x+=3)ctx.lineTo(x,point(x/span,k));
      ctx.stroke();
    }
    for(let x=7;x<span;x+=15)for(let y=8;y<h*.81;y+=15){
      ctx.fillStyle=color(.25*(1-x/span)*Math.sin(Math.PI*y/(h*.81)));
      ctx.beginPath();ctx.arc(x,y,.85,0,Math.PI*2);ctx.fill();
    }
    for(const [t,k,r] of [[.12,.18,3],[.35,.72,4],[.54,.02,2.4]]){
      const y=point(t,k);
      ctx.fillStyle=color(.1);ctx.beginPath();ctx.arc(t*span,y,r+5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=color(.64);ctx.beginPath();ctx.arc(t*span,y,r,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
}
mesh();
new ResizeObserver(mesh).observe($("mesh"));
