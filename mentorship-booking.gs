/** NWO private mentorship workspace. Add to the existing mentorship Apps Script project.
 * No new scopes: existing private Sheets, MailApp and script locks only.
 * All member/admin data requires a verified server-signed session.
 */
var MB_TZ = 'Europe/Minsk';
var MB_SHEETS = {members:'MentorshipMembers',slots:'MentorshipSlots',bookings:'MentorshipBookings'};
function mbFail(code,message) { var error=new Error(message); error.mbCode=code; throw error; }
function mbRequire(ok,message,code) { if(!ok) mbFail(code||'validation',message); }
function mbStore(name) { return mcSheet(MB_SHEETS[name]); }
function mbRead(name) {
  var sheet=mbStore(name),last=sheet.getLastRow();
  if(last<2)return [];
  return sheet.getRange(2,1,last-1,2).getValues().map(function(row,i){return {row:i+2,value:JSON.parse(row[1])};});
}
function mbFind(name,id) { return mbRead(name).filter(function(r){return r.value.id===id;})[0]||null; }
function mbSave(name,record,row) {
  if(row)mbStore(name).getRange(row,2).setValue(JSON.stringify(record));
  else mbStore(name).appendRow([record.id,JSON.stringify(record)]);
  SpreadsheetApp.flush();
}
function mbSign(value) { return mcSign('mentorship-workspace:'+value); }
function mbLimit(scope,key,max,seconds) { try {mcRateLimit('booking-'+scope,String(key),max,seconds);} catch(error) {mbFail('rate','Слишком много попыток. Подожди немного и попробуй снова.');} }
function mbPublicMember(m) { return {id:m.id,name:m.name,telegram:m.telegram,active:m.active,expiresAt:m.expiresAt}; }
function mbToken(role,id,version) {
  var value=Utilities.base64EncodeWebSafe(JSON.stringify({kind:'workspace',role:role,id:id,version:version,exp:Date.now()+12*3600000}),Utilities.Charset.UTF_8).replace(/=+$/,'');
  return value+'.'+mbSign(value);
}
function mbAuth(token,adminOnly) {
  mbRequire(typeof token==='string'&&token.length<3000,'Войди в кабинет заново.','auth');
  var parts=token.split('.');
  mbRequire(parts.length===2&&mcEqual(mbSign(parts[0]),parts[1]),'Войди в кабинет заново.','auth');
  var data;
  try {data=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());}catch(error){mbFail('auth','Войди в кабинет заново.');}
  mbRequire(data.kind==='workspace'&&data.exp>Date.now(),'Сессия закончилась. Войди заново.','auth');
  if(data.role==='admin') {
    mbRequire(data.id===mcProperty('MENTORSHIP_NOTIFY_EMAIL')&&data.version===String(mcProperty('MB_ADMIN_VERSION')||'1'),'Войди в админку заново.','auth');
    return {role:'admin',id:data.id,name:'Ярослав'};
  }
  mbRequire(!adminOnly&&data.role==='member','Это действие доступно только Ярославу.','forbidden');
  var found=mbFind('members',data.id),member=found&&found.value;
  mbRequire(member&&member.active&&member.version===data.version&&Date.parse(member.expiresAt)>Date.now(),'Код больше не действует. Напиши Ярославу.','auth');
  return {role:'member',id:member.id,name:member.name,member:member};
}
function mbLogin(p) {
  var code=String(p.code||'').replace(/[\s-]/g,'').toUpperCase();
  return mcLock(function(){
    mbLimit('login-global','all',120,900);mbLimit('login-code',code,6,900);
    mbRequire(/^[A-F0-9]{16}$/.test(code),'Проверь личный код или попроси новый у Ярослава.','login');
    var hash=mbSign('member-code:'+code);
    var match=mbRead('members').filter(function(r){return mcEqual(r.value.codeHash,hash)&&r.value.active&&Date.parse(r.value.expiresAt)>Date.now();})[0];
    mbRequire(match,'Проверь личный код или попроси новый у Ярослава.','login');
    return {valid:true,token:mbToken('member',match.value.id,match.value.version),user:mbPublicMember(match.value)};
  });
}
function mbAdminOTP(p) {
  return mcLock(function(){
    var owner=mcProperty('MENTORSHIP_NOTIFY_EMAIL');
    mbRequire(owner==='yaroslav.paraonov@gmail.com','Админка ещё не настроена.');
    mbLimit('otp','owner',3,600);mbLimit('otp-day','owner',12,86400);
    mbRequire(MailApp.getRemainingDailyQuota()>0,'Почтовый лимит временно исчерпан. Попробуй позже.');
    var challenge=Utilities.getUuid();
    var code=('000000'+(parseInt(mcHash(Utilities.getUuid()).slice(0,8),16)%1000000)).slice(-6);
    CacheService.getScriptCache().put('mb:otp:'+challenge,JSON.stringify({hash:mbSign('otp:'+challenge+':'+code),attempts:0,expires:Date.now()+600000}),600);
    MailApp.sendEmail({to:owner,subject:'NWO — код входа в админку',body:'Код входа: '+code+'\n\nДействует 10 минут. Не пересылай его участникам.\nАдминка: https://newwayout.online/mentorship/admin/\nЕсли ты не запрашивал вход, не используй код.'});
    return {valid:true,challenge:challenge,message:'Код отправлен на yaroslav.paraonov@gmail.com'};
  });
}
function mbAdminVerify(p) {
  return mcLock(function(){
    mbLimit('verify','owner',30,600);
    var challenge=String(p.challenge||'');mbRequire(/^[a-f0-9-]{36}$/i.test(challenge),'Запроси новый код.','login');
    var cache=CacheService.getScriptCache(),key='mb:otp:'+challenge,raw=cache.get(key);
    mbRequire(raw,'Код истёк. Запроси новый.','login');var entry=JSON.parse(raw);
    mbRequire(entry.expires>Date.now()&&entry.attempts<6,'Код истёк или исчерпаны попытки. Запроси новый.','login');
    entry.attempts++;cache.put(key,JSON.stringify(entry),Math.max(1,Math.ceil((entry.expires-Date.now())/1000)));
    mbRequire(/^\d{6}$/.test(String(p.code||''))&&mcEqual(entry.hash,mbSign('otp:'+challenge+':'+p.code)),'Неверный код. Проверь письмо.','login');
    cache.remove(key);
    return {valid:true,token:mbToken('admin',mcProperty('MENTORSHIP_NOTIFY_EMAIL'),String(mcProperty('MB_ADMIN_VERSION')||'1')),user:{id:'admin',name:'Ярослав'}};
  });
}
function mbActive(bookings) {return bookings.filter(function(b){return b.status==='confirmed';});}
function mbSlotMap(slots) {var result={};slots.forEach(function(s){result[s.id]=s;});return result;}
function mbBookingView(b,slots,members) {
  if(!b)return null;var slot=slots[b.slotId];if(!slot)return null;
  var m=members&&members[b.memberId];
  return {id:b.id,slotId:b.slotId,memberId:b.memberId,memberName:m?m.name:undefined,telegram:m?m.telegram:undefined,start:slot.start,end:slot.end,meetingUrl:slot.meetingUrl||'',topic:b.topic||'',status:b.status,version:b.version,createdAt:b.createdAt,cancelReason:b.cancelReason||''};
}
function mbState(actor) {
  var slots=mbRead('slots').map(function(r){return r.value;});
  var bookings=mbRead('bookings').map(function(r){return r.value;});
  var active=mbActive(bookings),map=mbSlotMap(slots),now=Date.now();
  if(actor.role==='admin') {
    var members=mbRead('members').map(function(r){return r.value;}),memberMap=mbSlotMap(members);
    return {valid:true,timezone:MB_TZ,members:members.map(mbPublicMember),slots:slots.sort(function(a,b){return a.start.localeCompare(b.start);}),bookings:bookings.map(function(b){return mbBookingView(b,map,memberMap);}).filter(Boolean)};
  }
  var own=active.filter(function(b){return b.memberId===actor.id&&map[b.slotId]&&Date.parse(map[b.slotId].end)>now;}).sort(function(a,b){return map[a.slotId].start.localeCompare(map[b.slotId].start);})[0];
  return {valid:true,timezone:MB_TZ,user:mbPublicMember(actor.member),booking:mbBookingView(own,map),slots:slots.filter(function(s){return s.open&&Date.parse(s.start)>now+15*60000&&Date.parse(s.start)<Date.parse(actor.member.expiresAt);}).sort(function(a,b){return a.start.localeCompare(b.start);}).map(function(s){
    var reservation=active.filter(function(b){return b.slotId===s.id;})[0];
    return {id:s.id,start:s.start,end:s.end,state:reservation?(reservation.memberId===actor.id?'mine':'busy'):'free'};
  })};
}
function mbRequestId(p) {mbRequire(/^[a-f0-9-]{36}$/i.test(String(p.requestId||'')),'Повтори действие с этой страницы.');}
function mbSafeText(value,max) {var text=String(value||'').trim();mbRequire(text.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),'Слишком длинный или некорректный текст.');return text;}
function mbLink(value) {var text=mbSafeText(value,500);mbRequire(!text||/^https:\/\/[^\s<>"']+$/.test(text),'Ссылка должна начинаться с https://');return text;}
function mbRecordOperation(b,p,type) {b.operations=(b.operations||[]).concat([{requestId:p.requestId,type:type,at:new Date().toISOString()}]).slice(-40);b.version++;}
function mbReserve(p,actor) {
  mbRequestId(p);
  return mcLock(function(){
    actor=mbAuth(p.token,actor.role==='admin');
    var rows=mbRead('bookings'),slots=mbRead('slots').map(function(r){return r.value;}),map=mbSlotMap(slots);
    var memberId=actor.role==='admin'?String(p.memberId||''):actor.id;
    var memberRow=mbFind('members',memberId);mbRequire(memberRow&&memberRow.value.active,'Участник не найден или доступ отключён.');
    var member=memberRow.value;
    var previous=rows.filter(function(r){return r.value.memberId===memberId&&(r.value.operations||[]).some(function(o){return o.requestId===p.requestId;});})[0];
    if(previous)return {valid:true,bookingId:previous.value.id};
    var slot=map[String(p.slotId||'')];
    mbRequire(slot&&slot.open&&Date.parse(slot.start)>Date.now()+15*60000,'Это время уже недоступно. Выбери другое.','slot');
    mbRequire(Date.parse(slot.start)<Date.parse(member.expiresAt),'Доступ участника закончится до созвона. Продли его перед записью.');
    var active=mbActive(rows.map(function(r){return r.value;}));
    mbRequire(!active.some(function(b){return b.slotId===slot.id;}),'Это время уже заняли. Выбери другое.','slot');
    var current=rows.filter(function(r){return r.value.memberId===memberId&&r.value.status==='confirmed'&&map[r.value.slotId]&&Date.parse(map[r.value.slotId].end)>Date.now();})[0];
    var topic=mbSafeText(p.topic,1000);
    if(current) {
      mbRequire(p.replaceId===current.value.id&&p.version===current.value.version,'У тебя уже есть запись. Для переноса выбери новое время в разделе своей записи.','conflict');
      mbRequire(actor.role==='admin'||Date.parse(map[current.value.slotId].start)>Date.now(),'Созвон уже начался. Напиши Ярославу.');
      var b=current.value;b.slotId=slot.id;b.topic=topic||b.topic;mbRecordOperation(b,p,'reschedule');mbSave('bookings',b,current.row);
      return {valid:true,bookingId:b.id};
    }
    mbRequire(!p.replaceId,'Запись уже изменилась. Обнови расписание.','conflict');
    var booking={id:Utilities.getUuid(),memberId:memberId,slotId:slot.id,status:'confirmed',version:0,topic:topic,createdAt:new Date().toISOString(),operations:[]};
    mbRecordOperation(booking,p,'book');mbSave('bookings',booking);
    return {valid:true,bookingId:booking.id};
  });
}
function mbCancel(p,actor) {
  mbRequestId(p);
  return mcLock(function(){
    actor=mbAuth(p.token,actor.role==='admin');var row=mbFind('bookings',String(p.bookingId||''));
    mbRequire(row&&(actor.role==='admin'||row.value.memberId===actor.id),'Запись не найдена.','forbidden');
    var b=row.value;if(b.status==='cancelled')return {valid:true};
    mbRequire(b.version===p.version,'Запись изменилась. Обнови расписание.','conflict');
    var slot=mbFind('slots',b.slotId);
    mbRequire(actor.role==='admin'||(slot&&Date.parse(slot.value.start)>Date.now()),'Созвон уже начался. Напиши Ярославу.');
    b.status='cancelled';b.cancelReason=mbSafeText(p.reason|| (actor.role==='admin'?'Отменено Ярославом':'Отменено участником'),300);mbRecordOperation(b,p,'cancel');mbSave('bookings',b,row.row);
    return {valid:true};
  });
}
function mbCreateSlots(p) {
  return mcLock(function(){
    mbAuth(p.token,true);mbRequestId(p);
    var date=String(p.date||''),toDate=String(p.toDate||date),from=String(p.from||''),to=String(p.to||'');
    mbRequire(/^\d{4}-\d{2}-\d{2}$/.test(date)&&/^\d{4}-\d{2}-\d{2}$/.test(toDate)&&/^\d{2}:\d{2}$/.test(from)&&/^\d{2}:\d{2}$/.test(to),'Выбери даты и время.');
    var start=Date.parse(date+'T'+from+':00+03:00'),end=Date.parse(date+'T'+to+':00+03:00'),last=Date.parse(toDate+'T'+from+':00+03:00');
    mbRequire(Number.isFinite(start)&&Number.isFinite(end)&&Number.isFinite(last)&&Utilities.formatDate(new Date(start),MB_TZ,'yyyy-MM-dd HH:mm')===date+' '+from&&Utilities.formatDate(new Date(end),MB_TZ,'yyyy-MM-dd HH:mm')===date+' '+to&&Utilities.formatDate(new Date(last),MB_TZ,'yyyy-MM-dd HH:mm')===toDate+' '+from,'Проверь даты и время.');
    var days=(last-start)/86400000+1;
    mbRequire(Number.isInteger(days)&&days>=1&&days<=31,'Выбери период от 1 до 31 дня включительно.');
    if(end<start)end+=86400000;
    mbRequire(start>Date.now()+15*60000&&last<Date.now()+365*86400000&&end>start&&end-start<=16*3600000,'Начало — минимум через 15 минут; окно — до 16 часов. Для полуночи укажи 00:00.');
    var duration=Number(p.duration),gap=Number(p.gap||0);
    mbRequire([15,30,45,60,90,120].indexOf(duration)!==-1&&[0,5,10,15,30,60].indexOf(gap)!==-1,'Проверь длительность и перерыв.');
    var perDay=Math.floor(((end-start)/60000+gap)/(duration+gap));
    mbRequire(perDay>0,'В выбранный интервал не помещается созвон.');
    mbRequire(perDay*days<=512,'Слишком много интервалов. Сократи период или увеличь длительность.');
    var link=mbLink(p.meetingUrl),old=mbRead('slots').map(function(r){return r.value;}),booked=mbActive(mbRead('bookings').map(function(r){return r.value;}));
    if(old.some(function(s){return s.requestId===p.requestId;}))return {valid:true,created:0};
    var windows=[];
    for(var day=0;day<days;day++) {
      var offset=day*86400000;
      for(var time=start+offset;time+duration*60000<=end+offset;time+=(duration+gap)*60000) windows.push({id:Utilities.getUuid(),start:new Date(time).toISOString(),end:new Date(time+duration*60000).toISOString(),open:true,meetingUrl:link,requestId:p.requestId});
    }
    var live=old.filter(function(s){return s.open||booked.some(function(b){return b.slotId===s.id;});});
    mbRequire(!windows.some(function(w){return live.some(function(s){return w.start<s.end&&w.end>s.start;});}),'Этот интервал пересекается с существующим временем. Закрой свободные интервалы или выбери другое время.','conflict');
    mbRequire(old.filter(function(s){return s.open&&Date.parse(s.end)>Date.now();}).length+windows.length<=1000,'Слишком много открытых интервалов. Закрой лишние.');
    var sheet=mbStore('slots');sheet.getRange(sheet.getLastRow()+1,1,windows.length,2).setValues(windows.map(function(w){return [w.id,JSON.stringify(w)];}));SpreadsheetApp.flush();
    return {valid:true,created:windows.length};
  });
}
function mbUpdateSlot(p) {
  return mcLock(function(){
    mbAuth(p.token,true);var row=mbFind('slots',String(p.slotId||''));mbRequire(row,'Интервал не найден.');
    var s=row.value;
    if(typeof p.open==='boolean') {
      mbRequire(p.open||!mbActive(mbRead('bookings').map(function(r){return r.value;})).some(function(b){return b.slotId===s.id;}),'На это время есть запись. Сначала перенеси или отмени её.');
      if(p.open)mbRequire(!mbRead('slots').some(function(r){return r.value.id!==s.id&&r.value.open&&s.start<r.value.end&&s.end>r.value.start;}),'Время пересекается с другим открытым интервалом.');
      s.open=p.open;
    }
    if(p.meetingUrl!==undefined)s.meetingUrl=mbLink(p.meetingUrl);
    mbSave('slots',s,row.row);return {valid:true};
  });
}
function mbNewCode() {return Utilities.getUuid().replace(/-/g,'').slice(-16).toUpperCase();}
function mbAdminMember(p) {
  return mcLock(function(){
    mbAuth(p.token,true);mbRequestId(p);
    var rows=mbRead('members');var row=p.memberId?rows.filter(function(r){return r.value.id===p.memberId;})[0]:rows.filter(function(r){return r.value.requestId===p.requestId;})[0];
    if(!p.memberId&&row)mbFail('already_created','Участник уже создан. Если код не сохранился, нажми «Новый код» в списке участников.');
    mbRequire(!p.memberId||row,'Участник не найден.');
    var name=mbSafeText(p.name,100),telegram=mbSafeText(p.telegram,40),until=String(p.until||'');
    mbRequire(name.length>=2,'Укажи имя участника.');mbRequire(!telegram||/^@[a-z0-9_]{5,32}$/i.test(telegram),'Telegram — в формате @username.');
    mbRequire(/^\d{4}-\d{2}-\d{2}$/.test(until),'Укажи срок доступа.');var expiry=Date.parse(until+'T23:59:59+03:00');
    mbRequire(Number.isFinite(expiry)&&Utilities.formatDate(new Date(expiry),MB_TZ,'yyyy-MM-dd')===until&&expiry>Date.now()&&expiry<Date.now()+366*86400000,'Срок доступа — от сегодня до года.');
    var code=!row?mbNewCode():null;
    var member=row?row.value:{id:Utilities.getUuid(),codeHash:mbSign('member-code:'+code),version:1,active:true,createdAt:new Date().toISOString(),requestId:p.requestId};
    member.name=name;member.telegram=telegram;member.expiresAt=new Date(expiry).toISOString();
    if(typeof p.active==='boolean'&&p.active!==member.active){member.active=p.active;member.version++;}
    mbSave('members',member,row&&row.row);return {valid:true,member:mbPublicMember(member),code:code?code.match(/.{4}/g).join('-'):undefined};
  });
}
function mbRotate(p) {
  return mcLock(function(){
    mbAuth(p.token,true);var row=mbFind('members',String(p.memberId||''));mbRequire(row,'Участник не найден.');
    var code=mbNewCode();row.value.codeHash=mbSign('member-code:'+code);row.value.version++;mbSave('members',row.value,row.row);
    return {valid:true,code:code.match(/.{4}/g).join('-'),member:mbPublicMember(row.value)};
  });
}
function mbDispatch(p) {
  try {
    mbRequire(JSON.stringify(p).length<12000,'Запрос слишком большой.');
    mbRequire(mcProperty('MB_ENABLED')==='true','Кабинет пока готовится. Напиши Ярославу.','unavailable');
    switch(p.action) {
      case 'booking_login':return mbLogin(p);
      case 'booking_admin_otp':return mbAdminOTP(p);
      case 'booking_admin_verify':return mbAdminVerify(p);
      case 'booking_state':return mbState(mbAuth(p.token,false));
      case 'booking_admin_state':return mbState(mbAuth(p.token,true));
      case 'booking_reserve':return mbReserve(p,mbAuth(p.token,false));
      case 'booking_cancel':return mbCancel(p,mbAuth(p.token,false));
      case 'booking_admin_reserve':return mbReserve(p,mbAuth(p.token,true));
      case 'booking_admin_cancel':return mbCancel(p,mbAuth(p.token,true));
      case 'booking_admin_create_slots':mbAuth(p.token,true);return mbCreateSlots(p);
      case 'booking_admin_update_slot':mbAuth(p.token,true);return mbUpdateSlot(p);
      case 'booking_admin_member':mbAuth(p.token,true);return mbAdminMember(p);
      case 'booking_admin_rotate':mbAuth(p.token,true);return mbRotate(p);
      default:return {valid:false,code:'unknown_action',message:'Неизвестное действие.'};
    }
  } catch(error) {
    return {valid:false,code:error.mbCode||'server',message:error.mbCode?error.message:'Не удалось выполнить действие. Обнови страницу или попробуй позже.'};
  }
}
function setupMentorshipWorkspace() {
  var book=SpreadsheetApp.openById(mcProperty('MENTORSHIP_SPREADSHEET_ID'));
  Object.keys(MB_SHEETS).forEach(function(key){if(!book.getSheetByName(MB_SHEETS[key]))book.insertSheet(MB_SHEETS[key]).appendRow(['id','record_json']);});
  mcProperties().setProperty('MB_ENABLED','true');
  console.log('Workspace ready. Owner: '+mcProperty('MENTORSHIP_NOTIFY_EMAIL')+'. No dates, participants or access codes were created.');
}
/** Editor-only integration test. Uses isolated temporary sheets; publishes no slots or codes. */
function testMentorshipWorkspace() {
  var original=MB_SHEETS,book=SpreadsheetApp.openById(mcProperty('MENTORSHIP_SPREADSHEET_ID')),created=[];
  var suffix=Utilities.getUuid().slice(0,8);
  function check(ok,message){if(!ok)throw new Error('Workspace test failed: '+message);}
  try {
    MB_SHEETS={members:'TestMembers_'+suffix,slots:'TestSlots_'+suffix,bookings:'TestBookings_'+suffix};
    Object.keys(MB_SHEETS).forEach(function(key){var sheet=book.insertSheet(MB_SHEETS[key]);sheet.appendRow(['id','record_json']);created.push(sheet);});
    var token=mbToken('admin',mcProperty('MENTORSHIP_NOTIFY_EMAIL'),String(mcProperty('MB_ADMIN_VERSION')||'1'));
    var tomorrow=Utilities.formatDate(new Date(Date.now()+86400000),MB_TZ,'yyyy-MM-dd');
    var until=Utilities.formatDate(new Date(Date.now()+30*86400000),MB_TZ,'yyyy-MM-dd');
    var a=mbAdminMember({token:token,requestId:Utilities.getUuid(),name:'SOFTWARE TEST A',telegram:'@nwo_test',until:until});
    var b=mbAdminMember({token:token,requestId:Utilities.getUuid(),name:'SOFTWARE TEST B',telegram:'',until:until});
    mbCreateSlots({token:token,requestId:Utilities.getUuid(),date:tomorrow,from:'10:00',to:'13:00',duration:60,gap:0,meetingUrl:'https://example.com/test-only'});
    var slots=mbRead('slots').map(function(r){return r.value;});check(slots.length===3,'three slots');
    var loginA=mbLogin({code:a.code}),loginB=mbLogin({code:b.code}),actorA=mbAuth(loginA.token,false),actorB=mbAuth(loginB.token,false);
    var requestId=Utilities.getUuid();mbReserve({token:loginA.token,slotId:slots[0].id,requestId:requestId},actorA);
    mbReserve({token:loginA.token,slotId:slots[0].id,requestId:requestId},actorA);check(mbRead('bookings').length===1,'retry deduplication');
    var blocked=false;try{mbReserve({token:loginB.token,slotId:slots[0].id,requestId:Utilities.getUuid()},actorB);}catch(e){blocked=e.mbCode==='slot';}check(blocked,'occupied slot rejected');
    var other=mbState(actorB);check(other.booking===null&&other.slots[0].state==='busy'&&!JSON.stringify(other).includes('SOFTWARE TEST A')&&!JSON.stringify(other).includes('example.com'),'member privacy');
    var current=mbState(actorA).booking;
    mbReserve({token:loginA.token,slotId:slots[1].id,replaceId:current.id,version:current.version,requestId:Utilities.getUuid()},actorA);
    var changed=mbState(actorA);check(changed.booking.id===current.id&&changed.booking.slotId===slots[1].id&&changed.slots[0].state==='free','atomic move');
    mbCancel({token:loginA.token,bookingId:current.id,version:changed.booking.version,requestId:Utilities.getUuid()},actorA);check(mbState(actorA).booking===null,'cancel');
    mbRotate({token:token,memberId:a.member.id});var revoked=false;try{mbAuth(loginA.token,false);}catch(e){revoked=e.mbCode==='auth';}check(revoked,'session revoked');
    var firstNight=Utilities.formatDate(new Date(Date.now()+2*86400000),MB_TZ,'yyyy-MM-dd'),lastNight=Utilities.formatDate(new Date(Date.now()+4*86400000),MB_TZ,'yyyy-MM-dd');
    var nightRequest={token:token,requestId:Utilities.getUuid(),date:firstNight,toDate:lastNight,from:'21:00',to:'00:00',duration:60,gap:0};
    check(mbCreateSlots(nightRequest).created===9,'three inclusive nights ending at midnight');
    check(mbCreateSlots(nightRequest).created===0,'range retry deduplication');
    var beforeConflict=mbRead('slots').length,conflict=false;
    try{mbCreateSlots({token:token,requestId:Utilities.getUuid(),date:tomorrow,toDate:firstNight,from:'21:00',to:'00:00',duration:60,gap:0});}catch(e){conflict=e.mbCode==='conflict';}
    check(conflict&&mbRead('slots').length===beforeConflict,'later-day conflict creates no partial range');
    console.log('PASS: real Sheets storage, signed sessions, code login, booking, duplicate protection, occupied slot protection, privacy, atomic reschedule, cancellation, code revocation. Date ranges and midnight windows passed. No production slots or participants created.');
  } finally {
    MB_SHEETS=original;created.forEach(function(sheet){book.deleteSheet(sheet);});
  }
}
