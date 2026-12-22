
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


const questionData = require("./public/questions.json");
const questions = questionData.questions;
const QUESTION_COUNT = questions.length;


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
  const results = [...room.players.values()].map(p => {
    const scores = Object.fromEntries(characters.map(c => [c.id, 0]));
    for (let qi = 0; qi < QUESTION_COUNT; qi++) {
      const answerId = room.playerAnswers.get(p.id)?.[qi];
      if (!answerId) continue;
      const option = questions[qi]?.options.find(o => o.id === answerId);
      if (!option) continue;
      for (const [characterId, points] of Object.entries(option.points || {})) {
        if (Object.hasOwn(scores, characterId)) scores[characterId] += Number(points) || 0;
      }
    }

    const ranked = characters.map(c => ({ id: c.id, score: scores[c.id] }))
      .sort((a, b) => b.score - a.score);
    const topScore = ranked[0]?.score ?? 0;
    const tied = ranked.filter(x => x.score === topScore);

    // Eşitlik: oyuncunun en erken cevabında eşit karakterlerden hangisi
    // pozitif puan aldıysa o kazanır. Hâlâ eşitse characters dizisi sırası.
    let winner = tied[0];
    if (tied.length > 1) {
      outer: for (let qi = 0; qi < QUESTION_COUNT; qi++) {
        const answerId = room.playerAnswers.get(p.id)?.[qi];
        if (!answerId) continue;
        const option = questions[qi]?.options.find(o => o.id === answerId);
        for (const c of characters) {
          if (tied.some(t => t.id === c.id) && (option?.points?.[c.id] || 0) > 0) {
            winner = tied.find(t => t.id === c.id);
            break outer;
          }
        }
      }
    }
    const character = characters.find(c => c.id === winner.id);
    return {
      id: p.id, name: p.name, characterId: character.id,
      characterName: character.name, subtitle: character.subtitle,
      traits: character.traits, description: character.description
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "tr"));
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
