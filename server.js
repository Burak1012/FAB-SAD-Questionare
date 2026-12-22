
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const rooms = new Map();
const QUESTION_COUNT = 15;
const QUESTION_SECONDS = 25;

const characters = [
  { id:"aragorn", name:"Aragorn", subtitle:"The reluctant leader", traits:"Liderlik, sorumluluk ve cesaret", description:"Sorumluluk senden kaçsa da sen ondan kaçmıyorsun. Kriz anında toparlayıcı olman, çevrendekilere güven veriyor. Yalnız bazen bütün yükü tek başına taşımaya çalışıyorsun." },
  { id:"gandalf", name:"Gandalf", subtitle:"The wise guide", traits:"Bilgelik, sezgi ve perspektif", description:"Olaylara bir adım geriden bakabiliyor, büyük resmi görebiliyorsun. İnsanlara yol göstermeyi seviyorsun; fakat bazen cevabı bildiğini düşünerek fazla gizemli davranabiliyorsun." },
  { id:"legolas", name:"Legolas", subtitle:"The keen observer", traits:"Gözlem, çeviklik ve bağımsızlık", description:"Çevrendeki ayrıntıları çoğu kişiden önce fark ediyorsun. Kendi yolunu çizebiliyor ve baskı altında soğukkanlı kalabiliyorsun. Bazen mesafeli görünmen mümkün." },
  { id:"gimli", name:"Gimli", subtitle:"The steadfast companion", traits:"Sadakat, mizah ve kararlılık", description:"Söz konusu dostlarınsa kolay kolay geri adım atmıyorsun. Net, dayanıklı ve eğlenceli bir tarafın var. Bazen inatçılığın, haklı olsan bile uzlaşmayı zorlaştırabiliyor." },
  { id:"frodo", name:"Frodo", subtitle:"The burden bearer", traits:"Vicdan, duyarlılık ve dayanıklılık", description:"Başkalarının kolayca göremediği yükleri fark ediyorsun. Hassasiyetin zayıflık değil; zor zamanlarda devam edebilmeni sağlayan şeylerden biri. Yalnız her şeyi içine atmamaya dikkat." },
  { id:"sam", name:"Sam", subtitle:"The loyal heart", traits:"Dostluk, güven ve fedakârlık", description:"İnsanların yanında olmayı lafta bırakmıyorsun. Güvenilirliğin ve sıcaklığın grubun görünmez dayanağı. Ama başkalarını düşünürken kendi ihtiyaçlarını erteleyebiliyorsun." },
  { id:"boromir", name:"Boromir", subtitle:"The proud protector", traits:"Hırs, korumacılık ve gurur", description:"Sevdiklerini korumak ve bir şeyleri başarmak senin için önemli. Güçlü bir iraden var; fakat bazen iyi niyetle kontrolü fazla eline almak isteyebiliyorsun." },
  { id:"gollum", name:"Gollum", subtitle:"The resourceful survivor", traits:"Kurnazlık, uyum ve çelişkiler", description:"Zor koşullarda pratik çözümler bulabiliyor, fırsatları herkesten önce görebiliyorsun. İçinde farklı seslerin tartıştığı zamanlar olsa da hayatta kalma içgüdün kuvvetli." }
];

const rawQuestions = [
["Bir handa arkadaşlarınla otururken içeriye yabancı ve oldukça şüpheli biri giriyor. İlk tepkin ne olur?",["Kim olduğunu anlamaya çalışırım.","Arkadaşlarımın güvende olduğundan emin olurum.","Biraz gözlemler, eğlenceli bir şey çıkmasını beklerim.","Gidip doğrudan konuşurum."]],
["Bir yolculukta grubun lideri ortadan kayboldu. Ne yaparsın?",["Kontrolü ele alıp grubu organize ederim.","Önce ne olduğunu anlamaya çalışırım.","Herkesin moralini yüksek tutarım.","Kendi yolumu bulup ilerlerim."]],
["Sana çok değerli ve tehlikeli bir emanet verildi. Ne yaparsın?",["Görevimi sonuna kadar yerine getiririm.","Bu yükün neden bana verildiğini sorgularım.","Emaneti en güvenli yerde tutmanın yolunu ararım.","Bu kadar büyük sorumluluğu kabul etmeden önce pazarlık ederim."]],
["Bir arkadaşın çok kötü bir karar vermek üzere.",["Açıkça karşı çıkarım.","Onu anlamaya çalışıp sakinleştiririm.","Kararını değiştiremiyorsam yanında olurum.","Biraz sert konuşmam gerekse de müdahale ederim."]],
["Bir grupta genellikle hangi rolü üstlenirsin?",["Organizasyonu sağlayan kişi.","Her şeyi uzaktan gözlemleyen kişi.","Herkesin bir arada kalmasını sağlayan kişi.","Ortamın enerjisini yükselten kişi."]],
["Moria'nın karanlık madenlerinde ilerliyorsunuz. Bir ses duyuluyor.",["Sesin kaynağını araştırırım.","Grubu savunma pozisyonuna geçiririm.","Sessizce başka bir çıkış ararım.","Önce herkesin sakin kalmasını sağlarım."]],
["Yolda bir hazine buldunuz. Grup ikiye bölündü.",["Hazineyi bırakıp yolculuğa devam ederim.","Gerçekten ne kadar değerli olduğunu araştırırım.","Grubun kararına uyarım ama kendi payımı isterim.","Bu hazine başımıza iş açacaksa uzak dururum."]],
["Bir günlüğüne Orta Dünya'da istediğin bir yere gidebileceksin.",["Rivendell'de bilgelerin sohbetlerine katılırım.","Rohan'ın uçsuz bucaksız ovalarında at sürerim.","Shire'da güzel bir yemek ve sakinlik isterim.","Bilinmeyen yerleri keşfederim."]],
["Grubunuzun yiyecekleri tükenmek üzere.",["Bir çözüm bulmak için hemen harekete geçerim.","Herkesin yiyeceğini adil biçimde paylaştırırım.","Doğadan nasıl faydalanacağımızı araştırırım.","Bir şekilde hallederiz, biraz da şans lazım!"]],
["Bir ormanda yolunuzu kaybettiniz.",["İzleri takip ederim.","Haritayı ve çevreyi dikkatlice incelerim.","Grubu bir arada tutarım.","Yeni bir rota deneyerek risk alırım."]],
["Seni en çok ne motive eder?",["Bir şeyi başarmak ve kendimi kanıtlamak.","Sevdiklerimi korumak.","Bilmediğim şeyleri keşfetmek.","Doğru olanı yapmak."]],
["En belirgin zaafın hangisine daha yakın?",["Bazen gereğinden fazla sorumluluk alırım.","Gururum yüzünden geri adım atamam.","Bir şeye fazla bağlanabilirim.","Her şeyi fazla düşünürüm."]],
["Birisi sana haksızlık yaptı.",["Unutmam ama zamanı gelince konuşurum.","Doğrudan yüzleşirim.","Çok önemsemem, hayat devam ediyor.","Neden böyle davrandığını anlamaya çalışırım."]],
["Arkadaş grubun seni en çok hangi konuda eleştirir?",["Fazla kontrolcü olabiliyorum.","Bazen fazla inatçıyım.","Kafam başka yerlerde olabiliyor.","Gereğinden fazla fedakârlık yapıyorum."]],
["Sonunda her şey yoluna girdi. Savaşı kazandınız, görev tamamlandı. Şimdi ne yapmak istersin?",["Yeni bir maceraya atılmak.","Sevdiklerimle sakin bir hayat yaşamak.","Biraz dinlenmek ve olanları anlamlandırmak.","Başardığımız şeyin takdir edilmesini sağlamak."]]
];

// Each option gives two related archetypes points. The assignments are intentionally indirect.
const affinity = [
 [["gandalf","legolas"],["aragorn","sam"],["gollum","legolas"],["boromir","aragorn"]],
 [["aragorn","boromir"],["gandalf","frodo"],["sam","gimli"],["legolas","gollum"]],
 [["frodo","sam"],["gandalf","frodo"],["aragorn","sam"],["gollum","boromir"]],
 [["boromir","gimli"],["gandalf","frodo"],["sam","frodo"],["aragorn","boromir"]],
 [["aragorn","gandalf"],["legolas","gandalf"],["sam","frodo"],["gimli","gollum"]],
 [["legolas","gandalf"],["aragorn","boromir"],["gollum","legolas"],["sam","frodo"]],
 [["frodo","sam"],["gandalf","legolas"],["gollum","boromir"],["gimli","aragorn"]],
 [["gandalf","frodo"],["aragorn","legolas"],["sam","gimli"],["legolas","gollum"]],
 [["aragorn","boromir"],["sam","frodo"],["legolas","gandalf"],["gimli","gollum"]],
 [["legolas","gandalf"],["gandalf","frodo"],["sam","aragorn"],["gollum","boromir"]],
 [["boromir","aragorn"],["sam","frodo"],["legolas","gandalf"],["frodo","gandalf"]],
 [["aragorn","sam"],["boromir","gimli"],["gollum","frodo"],["gandalf","legolas"]],
 [["boromir","gimli"],["aragorn","boromir"],["legolas","gollum"],["gandalf","frodo"]],
 [["aragorn","boromir"],["gimli","gollum"],["legolas","gandalf"],["sam","frodo"]],
 [["legolas","aragorn"],["sam","frodo"],["gandalf","frodo"],["boromir","aragorn"]]
];

const questions = rawQuestions.map((q,i)=>({
  id:i, prompt:q[0],
  options:q[1].map((label,j)=>({id:String.fromCharCode(65+j),label,points:affinity[i][j]}))
}));

function pin() { let p; do { p=String(Math.floor(100000+Math.random()*900000)); } while(rooms.has(p)); return p; }
function publicRoom(room) {
  return {
    code:room.code, phase:room.phase, players:[...room.players.values()].map(p=>({id:p.id,name:p.name,answered:room.answers.has(p.id)})),
    questionIndex:room.questionIndex, question:(room.phase==="question" || room.phase==="closed") ? questions[room.questionIndex] : null,
    deadline:room.deadline, seconds:QUESTION_SECONDS, answerCount:room.answers.size,
    totalQuestions:QUESTION_COUNT, revealIndex:room.revealIndex,
    revealedPlayer:room.phase==="reveal" ? room.finalResults[room.revealIndex] : null,
    finalResults:(room.phase==="reveal" || room.phase==="results") ? room.finalResults : null,
    characterList:characters
  };
}
function broadcast(room) { io.to(room.code).emit("room:update", publicRoom(room)); }
function scoreRoom(room) {
  const totals=Object.fromEntries(characters.map(c=>[c.id,0]));
  for (const answer of room.answersByQuestion.values()) {
    for (const [playerId,optionId] of answer.entries()) {
      const q=questions.find(x=>x.id===answer.qid);
      const option=q?.options.find(o=>o.id===optionId);
      if(option) option.points.forEach((id,k)=>totals[id]+=k===0?2:1);
    }
  }
  // Every player gets an independent scorecard.
  const results=[...room.players.values()].map(p=>{
    const s=Object.fromEntries(characters.map(c=>[c.id,0]));
    for(let qi=0;qi<QUESTION_COUNT;qi++){
      const ans=room.playerAnswers.get(p.id)?.[qi];
      if(!ans) continue;
      const opt=questions[qi].options.find(o=>o.id===ans);
      if(opt) opt.points.forEach((id,k)=>s[id]+=k===0?2:1);
    }
    const ranked=characters.map(c=>({id:c.id,score:s[c.id]})).sort((a,b)=>b.score-a.score);
    const top=ranked[0].score, tied=ranked.filter(x=>x.score===top);
    // Deterministic tie-break: use the player's earliest answer affinity among tied characters.
    let winner=tied[0];
    if(tied.length>1){
      outer: for(let qi=0;qi<QUESTION_COUNT;qi++){
        const ans=room.playerAnswers.get(p.id)?.[qi]; if(!ans) continue;
        const opt=questions[qi].options.find(o=>o.id===ans);
        for(const cid of opt.points){ if(tied.some(t=>t.id===cid)){winner=tied.find(t=>t.id===cid);break outer;} }
      }
    }
    const character=characters.find(c=>c.id===winner.id);
    return {id:p.id,name:p.name,characterId:character.id,characterName:character.name,subtitle:character.subtitle,traits:character.traits,description:character.description};
  }).sort((a,b)=>a.name.localeCompare(b.name,"tr"));
  return results;
}
function isHost(room,socket,token){ return room && room.hostSocket===socket.id && room.hostToken===token; }
function sendError(socket,msg){socket.emit("app:error",msg);}

io.on("connection", socket=>{
  socket.on("host:create", (_data, ack)=>{
    const code=pin(), hostToken=crypto.randomBytes(24).toString("hex");
    const room={code,hostToken,hostSocket:socket.id,phase:"lobby",players:new Map(),answers:new Map(),playerAnswers:new Map(),answersByQuestion:new Map(),questionIndex:-1,deadline:null,revealIndex:0,finalResults:[]};
    rooms.set(code,room); socket.join(code);
    ack?.({ok:true,code,hostToken,state:publicRoom(room)});
  });
  socket.on("host:resume",({code,hostToken},ack)=>{
    const room=rooms.get(String(code||""));
    if(!room || room.hostToken!==hostToken) return ack?.({ok:false,error:"Oyun bulunamadı veya sunucu anahtarı geçersiz."});
    room.hostSocket=socket.id; socket.join(room.code); ack?.({ok:true,state:publicRoom(room)});
  });
  socket.on("player:join",({code,name,playerToken},ack)=>{
    const room=rooms.get(String(code||"").trim());
    if(!room) return ack?.({ok:false,error:"Bu PIN ile açık bir oyun bulunamadı."});
    if(room.phase!=="lobby") return ack?.({ok:false,error:"Oyun başlamış. Yeni oyuncu kabul edilmiyor."});
    name=String(name||"").trim().slice(0,22);
    if(name.length<2) return ack?.({ok:false,error:"Lütfen en az 2 karakterli bir isim yaz."});
    let player=playerToken ? room.players.get(playerToken) : null;
    if(!player){
      if(room.players.size>=20) return ack?.({ok:false,error:"Bu oyun odası dolu."});
      const id=crypto.randomBytes(12).toString("hex");
      player={id,name}; room.players.set(id,player); room.playerAnswers.set(id,{});
    } else { player.name=name; }
    socket.data.room=room.code; socket.data.playerId=player.id; socket.join(room.code);
    ack?.({ok:true,playerToken:player.id,state:publicRoom(room)});
    broadcast(room);
  });
  socket.on("player:resume",({code,playerToken},ack)=>{
    const room=rooms.get(String(code||"")); const player=room?.players.get(playerToken);
    if(!room || !player) return ack?.({ok:false,error:"Oyuncu oturumu bulunamadı."});
    socket.data.room=room.code; socket.data.playerId=player.id; socket.join(room.code);
    ack?.({ok:true,state:publicRoom(room),myAnswers:room.playerAnswers.get(player.id)||{}});
  });
  socket.on("player:answer",({optionId},ack)=>{
    const room=rooms.get(socket.data.room), pid=socket.data.playerId;
    if(!room || room.phase!=="question" || !pid) return ack?.({ok:false,error:"Şu anda cevap alınmıyor."});
    if(room.deadline && Date.now()>room.deadline) return ack?.({ok:false,error:"Süre doldu."});
    if(room.answers.has(pid)) return ack?.({ok:false,error:"Cevabın zaten kaydedildi."});
    const option=questions[room.questionIndex]?.options.find(o=>o.id===optionId);
    if(!option) return ack?.({ok:false,error:"Geçersiz cevap."});
    room.answers.set(pid,optionId);
    const pa=room.playerAnswers.get(pid); pa[room.questionIndex]=optionId;
    ack?.({ok:true}); broadcast(room);
  });
  socket.on("host:start",({hostToken},ack)=>{
    const room=[...rooms.values()].find(r=>r.hostToken===hostToken);
    if(!isHost(room,socket,hostToken)) return ack?.({ok:false,error:"Sunucu yetkisi doğrulanamadı."});
    if(room.players.size<1) return ack?.({ok:false,error:"Başlamak için en az bir oyuncu gerekli."});
    room.phase="question"; room.questionIndex=0; room.answers.clear(); room.deadline=Date.now()+QUESTION_SECONDS*1000;
    ack?.({ok:true}); broadcast(room);
  });
  socket.on("host:control",({hostToken,action},ack)=>{
    console.log("GELEN KOMUT:", action);
    console.log("ODA DURUMU:", [...rooms.values()].find(r=>r.hostToken===hostToken)?.phase);
    const room=[...rooms.values()].find(r=>r.hostToken===hostToken);
    if(!isHost(room,socket,hostToken)) return ack?.({ok:false,error:"Sunucu yetkisi doğrulanamadı."});
    if(action==="close" && room.phase==="question"){room.phase="closed";room.deadline=null;}
    else if(action==="open" && room.phase==="closed"){room.phase="question";room.deadline=Date.now()+QUESTION_SECONDS*1000;}
    else if(action==="next" && (room.phase==="closed"||room.phase==="question")){
      if(room.questionIndex>=QUESTION_COUNT-1){room.finalResults=scoreRoom(room);room.phase="reveal";room.revealIndex=0;}
      else {room.questionIndex++;room.answers.clear();room.phase="question";room.deadline=Date.now()+QUESTION_SECONDS*1000;}
    }
    else if(action==="reveal-next" && room.phase==="reveal"){
      if(room.revealIndex>=room.finalResults.length-1) room.phase="results";
      else room.revealIndex++;
    }
    else if(action==="skip-reveal" && room.phase==="reveal"){room.phase="results";}
    else return ack?.({ok:false,error:"Bu işlem şu anda yapılamıyor."});
    ack?.({ok:true}); broadcast(room);
  });
  socket.on("host:reset",({hostToken},ack)=>{
    const room=[...rooms.values()].find(r=>r.hostToken===hostToken);
    if(!isHost(room,socket,hostToken)) return ack?.({ok:false,error:"Sunucu yetkisi doğrulanamadı."});
    room.phase="lobby";room.questionIndex=-1;room.deadline=null;room.answers.clear();room.playerAnswers.clear();room.answersByQuestion.clear();room.finalResults=[];room.revealIndex=0;
    for(const p of room.players.values()) room.playerAnswers.set(p.id,{});
    ack?.({ok:true});broadcast(room);
  });
  socket.on("disconnect",()=>{});
});

setInterval(()=>{
  for(const room of rooms.values()){
    if(room.phase==="question" && room.deadline && Date.now()>room.deadline){
      room.phase="closed";room.deadline=null;broadcast(room);
    }
  }
},500);

server.listen(PORT,()=>console.log(`Fellowship Quiz running on ${PORT}`));
