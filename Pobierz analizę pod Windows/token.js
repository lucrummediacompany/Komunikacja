'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const BASE = '0x2105', NET = 'eip155:8453';
  const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
  const TO = '0x449352D4B7A7928dBE64eec73B2427B7b3C98e81';
  const ROOT = 'https://api.tradingzones.app';
  const format = iso => new Date(iso).toLocaleString('pl-PL', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
  const symbol = () => $('symbol').value.trim().toUpperCase();
  const valid = s => /^[A-Z0-9\u4e00-\u9fff]{1,32}$/.test(s);
  const price = s => ['BTC','ETH','ONDO'].includes(s) ? '100000' : '1000000';
  const label = a => a === '100000' ? '0,10 USDC' : '1,00 USDC';
  const api = (path, headers={}) => fetch(ROOT+path,{signal:AbortSignal.timeout(headers['PAYMENT-SIGNATURE']?90000:30000),headers:{Accept:'application/json',...headers},redirect:'error',cache:'no-store',credentials:'omit'});
  const decode = str => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(str),c=>c.charCodeAt(0))));
  const encode = obj => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj))));
  const fresh = iso => Date.parse(iso) > Date.now()+15000;
  const say = (text,error=false) => { $('status').textContent=text; $('status').className=error?'err':quote?'good':''; };
  let quote=null, account='', wallet=null, busy=false, file=null;
  const wallets=[];
  const selectedName=()=>{ $('chosen').textContent=$('provider').selectedOptions[0]?.text || 'Wybierz portfel'; };
  let pending=false;
  const register = (w,name) => {
    if(!w?.request || wallets.includes(w)) return;
    if(!wallets.length) $('provider').replaceChildren();
    $('provider').add(new Option(name,String(wallets.length)));
    wallets.push(w); selectedName();
  };
  window.addEventListener('eip6963:announceProvider', e=>register(e.detail?.provider,e.detail?.info?.name || 'Portfel'));
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  function discover(){
    for(const w of window.ethereum?.providers || [window.ethereum]) register(w, w?.isCoinbaseWallet?'Coinbase Wallet / Base':w?.isMetaMask?'MetaMask':'Portfel przeglądarki');
    if(!wallets.length) $('provider').options[0].text='Brak rozszerzenia portfela';
  }
  discover();
  function update(){
    selectedName();
    for(const id of ['check','connect','symbol','provider','open','review']) $(id).disabled=busy;
    $('checkout').hidden=!quote;
    $('preview').hidden=!quote;
    $('connect').textContent=account?'Połącz ponownie':'Połącz portfel';
    $('check').setAttribute('aria-busy',String(busy));
    $('info').hidden=!!quote || !!file;
    document.body.classList.toggle('compact', !!quote || !!file);
    $('pay').disabled=busy || !account || !quote || !fresh(quote.until);
    $('pay').textContent = busy?'Proszę czekać…':quote?'Zapłać '+label(quote.amount)+' i pobierz analizę '+quote.s:'Sprawdź token i połącz portfel';
    $('ticker').textContent=quote?.s || '—';
    $('expiry').textContent=quote?format(quote.until):'—';
    $('price').textContent=quote?label(quote.amount):'—';
  }
  function disconnect(){
    wallet?.removeListener?.('chainChanged',disconnect);
    wallet?.removeListener?.('accountsChanged',disconnect);
    wallet=null; account=''; $('wallet').textContent='Portfel niepołączony. Wybierz rozszerzenie i połącz portfel.'; update();
  }
  $('provider').onchange=disconnect;
  $('connect').onclick=async()=>{
    discover(); disconnect();
    const w=wallets[$('provider').selectedIndex];
    if(!w){$('wallet').textContent='Włącz w Chrome rozszerzenie portfela obsługującego Base, a następnie ponownie uruchom program.';return;}
    busy=true;update();
    try{
      await w.request({method:'eth_requestAccounts'});
      if(await w.request({method:'eth_chainId'})!==BASE) await w.request({method:'wallet_switchEthereumChain',params:[{chainId:BASE}]});
      if(await w.request({method:'eth_chainId'})!==BASE) throw Error();
      const [address]=await w.request({method:'eth_accounts'});
      if(!/^0x[0-9a-f]{40}$/i.test(address)) throw Error();
      account=address; wallet=w;
      wallet.on?.('accountsChanged',disconnect); wallet.on?.('chainChanged',disconnect);
      $('wallet').textContent='Połączono · Base · '+account.slice(0,8)+'…'+account.slice(-6);
    }catch{disconnect();$('wallet').textContent='Nie połączono. Odblokuj wybrany portfel i wybierz sieć Base.';}
    finally{busy=false;update();}
  };
  const pathFor = s => '/v1/'+(price(s)==='100000'?'signals':'tokens')+'/'+encodeURIComponent(s)+'/4h';
  let lastUnavailable='';
  function unavailable(s,seconds){
    const same=lastUnavailable===s;
    lastUnavailable=s;
    const message=same?'Analiza niedostępna dla tego symbolu.':'Sprawdź, czy symbol jest wpisany poprawnie.';
    const retry=seconds>0?' Spróbuj ponownie za '+seconds+' s.':'';
    return new Error(message+retry+' Bez opłaty.');
  }
  async function check(s){
    if(s!==lastUnavailable) lastUnavailable='';
    if(location.protocol!=='http:' || location.hostname!=='127.0.0.1' || !location.port || !/^\/[a-f0-9]{32}\/$/.test(location.pathname)) throw Error('Sprawdź adres aplikacji.');
    if(!valid(s) || (s.length>4 && /(?:USDT|USDC)$/.test(s))) throw Error('Wpisz sam symbol tokena, np. BTC, XRP lub SOL.');
    const path=pathFor(s), amount=price(s);
    const r=await api(amount==='100000'?'/v1/purchase/readiness?symbol='+s:'/v1/tokens/'+encodeURIComponent(s)+'/readiness');
    const data=await r.json();
    if(data.code==='CHECK_FAILED' || data.code==='ANALYSIS_UNAVAILABLE' || r.status===404)
      throw unavailable(s,data.retry_after_seconds);
    if(data.code==='PREPARING' || data.code==='REFRESHING')
      throw Error('Trwa przygotowanie danych. Sprawdź ponownie za '+data.retry_after_seconds+' s. Bez opłaty.');
    if(!r.ok) throw Error('Nie udało się sprawdzić dostępności. Spróbuj ponownie. Bez opłaty.');
    lastUnavailable='';
    const until=data.valid_until;
    if(amount==='100000' && (!data.data_available || !data.payments_enabled || data.symbol!==s || data.max_payment_atomic!==amount || data.paid_url!==ROOT+path))
      throw Error('Pakiet standardowy nie jest jeszcze gotowy.');
    if((amount==='1000000' && (data.ready!==true || data.network!==NET || data.url!==ROOT+path || data.payment_currency!=='USDC' || data.quote_currency!=='USDT' || data.amount_atomic!==amount || data.symbol!==s)) || !fresh(until))
      throw Error('Analiza jest w trakcie odświeżania. Spróbuj ponownie za chwilę.');
    const offer=await api(path);
    if(offer.status!==402) throw Error('Oferta jest niedostępna. Nie pobrano opłaty.');
    const q=decode(offer.headers.get('payment-required'));
    const t=q.accepts?.find(o=>o.network===NET && o.scheme==='exact');
    if(q.x402Version!==2 || q.resource?.url!==ROOT+path || !t || t.amount!==amount ||
       t.asset?.toLowerCase()!==USDC.toLowerCase() || t.payTo?.toLowerCase()!==TO.toLowerCase() ||
       t.extra?.name!=='USD Coin' || t.extra?.version!=='2' || !(t.maxTimeoutSeconds>=30))
      throw Error('Dane płatności nie zgadzają się z ofertą. Podpis został zablokowany.');
    return {s,path,amount,until,q,t};
  }
  $('symbol').oninput=()=>{quote=null;update();say('Wpisz sam symbol, bez pary walutowej. Sprawdzenie jest bezpłatne.');};
  $('search').onsubmit=async e=>{
    e.preventDefault(); if(busy)return;
    const s=symbol(); quote=null;busy=true;update();say('Sprawdzam bieżącą analizę 4H…');
    try{
      const result=await check(s);
      if(s===symbol()){quote=result;say('Analiza dostępna. Płacisz jednorazowo, również za wynik NO_TRADE.');}
    }catch(err){say(err instanceof TypeError || err instanceof SyntaxError || err.name==='TimeoutError'?'Nie udało się sprawdzić dostępności. Spróbuj ponownie. Bez opłaty.':err.message,true);}
    finally{busy=false;update();}
  };
  // Render only known, typed fields. Imported reports are data, never templates or URLs.
  const finite = value => typeof value==='number' && Number.isFinite(value);
  const number = (value,digits=2,minimum=0) => finite(value)
    ? value.toLocaleString('pl-PL',{minimumFractionDigits:minimum,maximumFractionDigits:digits}) : '—';
  const percent = value => finite(value) ? number(value)+'%' : '—';
  const signed = value => finite(value) ? (value>0?'+':'')+percent(value) : '—';
  const quotePrice = (value,digits) => {
    if(!finite(value) || value<=0) return '—';
    if(value < 10**(-digits)) return '< '+number(10**(-digits),digits,digits);
    return number(value,digits,digits);
  };
  const measure = v => !finite(v)?'—':Math.abs(v)>0 && Math.abs(v)<0.000001
    ? v.toExponential(3).replace('.',','):number(v,Math.abs(v)<1?6:3);
  const localTime = value => typeof value==='string' && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString('pl-PL',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—';
  const node=(type,cls='',text='')=>{
    const n=document.createElement(type);
    n.className=cls;
    n.textContent=text;
    return n;
  };
  const put=(target,...nodes)=>$(target).replaceChildren(...nodes);
  const datum=(label,value)=>{
    const d=node('div','',label);
    d.append(node('b','',value));
    return d;
  };
  const metric=(label,value)=>{
    const d=node('span','',label+'  ');
    d.append(node('b','',value));
    return d;
  };
  const direction = v => v==='LONG'?'Wzrostowy (LONG)':v==='SHORT'?'Spadkowy (SHORT)':v==='NEUTRAL'?'Neutralny':'—';
  function meter(value,left='0',right='100',kind='',shade='var(--up)'){
    const wrap=node('div','scale');
    if(!finite(value))return wrap;
    const track=node('div','track '+kind);
    track.setAttribute('aria-hidden','true');
    const fill=node('span'),marker=node('i');
    fill.style.width=marker.style.left=Math.min(100,Math.max(0,value))+'%';
    track.style.setProperty('--shade',shade);
    track.append(fill,marker);
    const ends=node('div','ends');
    ends.append(node('span','',left),node('span','',right));
    wrap.append(track,ends);
    return wrap;
  }
  function gauge(title,label,value,hint,channel=false){
    const box=node('div'),cap=node('div','meter-caption',title);
    cap.append(node('strong','',label));
    box.append(cap,channel?meter(value,'Dół · 0%','Góra · 100%','channel','var(--purple)'):meter(value),node('p','',hint));
    return box;
  }
  function renderIndicators(source){
    const group=$('tiles'), legend=$('legend');
    group.replaceChildren();legend.replaceChildren();
    const counts={up:0,neutral:0,down:0};
    const titles={up:'Wzrostowy',neutral:'Neutralny',down:'Spadkowy'};
    const add=(key,name,value,caption,info='',scale=null)=>{
      const x=source[key],status=['up','down','neutral'].includes(x?.state)?x.state:null;
      const item=node('article','tile'), top=node('div','card-top');
      if(status)counts[status]++;
      top.append(node('b','',name),node('span','badge '+(status||'neutral'),status?titles[status]:'Brak danych'));
      item.append(top,node('strong','metric',value));
      if(scale)item.append(scale);
      if(info)item.append(node('div','notes',info));
      item.append(node('p','',caption));
      group.append(item);
    };
    const {rsi,stoch,adx,taker,vwap,macd,bolli,ch}=source;
    const sup=source.super;
    add('rsi','RSI',number(rsi?.value),!finite(rsi?.value)?'Porównanie siły wzrostów i spadków.':rsi.value>50?'Powyżej połowy skali. Wzrosty były silniejsze od spadków.':rsi.value<50?'Poniżej połowy skali. Spadki były silniejsze od wzrostów.':'Siła wzrostów i spadków była wyrównana.','',meter(rsi?.value,'0','100','','var(--blue)'));
    add('stoch','Stochastic',number(stoch?.value),'Pozycja zamknięcia między minimum (0) a maksimum (100) ostatniego zakresu cen.',
        '%K · '+number(stoch?.value)+'     %D · '+number(stoch?.details?.d),meter(stoch?.value,'0','100','','var(--purple)'));
    add('adx','ADX',number(adx?.value),'ADX mierzy siłę trendu. '+(finite(adx?.details?.dmp)&&finite(adx?.details?.dmn)?(adx.details.dmp>adx.details.dmn?'Przewaga kupujących (+DI > −DI).':adx.details.dmp<adx.details.dmn?'Przewaga sprzedających (−DI > +DI).':'Obie linie DI mają równą wartość.'):'Linie DI pokazują kierunek przewagi.'),
        '+DI · '+number(adx?.details?.dmp)+'     −DI · '+number(adx?.details?.dmn),meter(adx?.value,'0','100','','var(--blue)'));
    const buy=taker?.details?.buy_pct, sell=taker?.details?.sell_pct;
    add('taker','Taker ratio',number(taker?.value,3), 'Stosunek aktywnych zakupów do sprzedaży. Wartość 1 oznacza równowagę.',
        '',finite(buy)&&finite(sell)?meter(buy,'Kupno '+percent(buy),'Sprzedaż '+percent(sell),'split'):null);
    const hist=macd?.value;
    add('macd','MACD',measure(hist),finite(hist)?(hist<0?'Linia MACD jest pod linią sygnału.':hist>0?'Linia MACD jest nad linią sygnału.':'Linie MACD i sygnału pokrywają się.'):'Brak odczytu histogramu.',
        'Histogram MACD  /  sygnał '+measure(macd?.details?.signal));
    const zones=new Map([['middle','Środek'],['inside','W paśmie'],['upper','Górne pasmo'],['lower','Dolne pasmo'],['above','Nad pasmem'],['below','Pod pasmem'],['neutral','Neutralnie']]);
    add('bolli','Bollinger',zones.get(bolli?.value)||'—','Pozycja ceny względem pasm zmienności.',
        'Szerokość · '+number(bolli?.details?.width,3)+'   Odch. std. · '+measure(bolli?.details?.stddev));
    const z=vwap?.value;
    add('vwap','VWAP',finite(z)?(z>0?'+':'')+number(z,3)+' σ':'—',
        finite(z)?(z>0?'Cena powyżej średniej ważonej wolumenem.':z<0?'Cena poniżej średniej ważonej wolumenem.':'Cena na poziomie średniej ważonej wolumenem.'):'Brak odczytu.',
        'Odległość w odchyleniach standardowych');
    const flip=sup?.details?.flip_recent;
    add('super','Supertrend',sup?.value==='up'?'W górę':sup?.value==='down'?'W dół':sup?.value?'Neutralny':'—',
        'Kierunek trendu wyznaczony z uwzględnieniem zmienności.',
        flip===true?'Niedawna zmiana kierunku':flip===false?'Bez niedawnej zmiany kierunku':'');
    add('ch','CH',direction(ch?.value),'Werdykt dla zamkniętej świecy 4H. Może się różnić od kierunku rynku.');
    for(const state of ['up','neutral','down']){
      const label=node('span','',({up:'Wzrostowe',neutral:'Neutralne',down:'Spadkowe'})[state]+' '+counts[state]);
      label.style.setProperty('--dot','var(--'+state+')');legend.append(label);
    }
  }
  function renderPlan(body,price,allowed){
    const plan=$('plan'),p=body.execution_plan,legs=p?.entry_plan?.legs,exit=p?.exit_plan;
    plan.replaceChildren();plan.hidden=true;
    if(!allowed || p?.status!=='READY'|| !Array.isArray(legs) || legs.length!==3 ||
       ![...legs.map(x=>x?.price),p?.initial_protection?.stop_loss,exit?.tp1?.price,exit?.tp2?.price,exit?.after_tp1?.stop_loss].every(x=>finite(x)&&x>0))return;
    const box=node('div','plan-grid'),entry=node('div','plan-box'),out=node('div','plan-box');
    const row=(name,v)=>{
      const line=node('div','plan-row');
      line.append(node('span','',name),node('b','',price(v)));
      return line;
    };
    legs.forEach((leg,i)=>entry.append(row('Wejście '+(i+1)+' · '+(leg.order_type==='MARKET'?'rynek':'limit')+' · '+percent(leg.allocation_pct),leg.price)));
    entry.append(row('SL początkowy',p.initial_protection.stop_loss));
    out.append(row('TP1 · '+percent(exit.tp1.close_pct),exit.tp1.price),row('SL po TP1',exit.after_tp1.stop_loss),row('TP2 · '+percent(exit.tp2.close_pct),exit.tp2.price));
    box.append(entry,out);
    plan.append(node('h3','','Plan dla tej świecy · USDT'),box,node('p','subtle','Pierwsza cena jest referencyjna. Termin anulowania niezrealizowanych zleceń · '+localTime(p.entry_plan.cancel_unfilled_at)+'. Program nie składa zleceń.'));
    plan.hidden=false;
  }
  function renderReport(body,tx){
    const L=body.levels||{},c=body.context||{},score=body.setup_strength_score;
    const digits=L.entry_reference>=100?2:4;
    const price=v=>quotePrice(v,digits);
    const allowed=body.action==='TRADE' && body.tradable===true && ['LONG','SHORT'].includes(body.decision);
    const trend=allowed?(body.decision==='LONG'?'up':'down'):'wait';
    const reason=new Map([
      ['LIQUIDITY_LEVELS_UNAVAILABLE','Brakuje wymaganych poziomów płynności.'],
      ['SETUP_GEOMETRY_INVALID','Układ ceny, celu i zabezpieczenia nie spełnia warunków wejścia.'],
      ['RISK_REWARD_UNAVAILABLE','Brakuje pełnej oceny relacji zysku do ryzyka.'],
      ['RISK_REWARD_NOT_ELIGIBLE','Relacja zysku do ryzyka nie spełnia warunków wejścia.']
    ]);
    $('title').textContent=body.symbol+' / USDT';
    put('decision',node('strong','big '+trend,allowed?(body.decision==='LONG'?'Pozycja długa':'Pozycja krótka'):'Brak wejścia'),node('span','badge '+trend,allowed?body.decision:'NO_TRADE'));
    $('reason').textContent=allowed?'W chwili zamknięcia świecy układ spełniał warunki wejścia.':
      reason.get(body.reason_code)||'Na zamknięciu świecy nie było potwierdzenia wejścia. Sam kierunek rynku nie wystarcza do otwarcia pozycji.';
    const rr=new Map([['ELIGIBLE','Spełnione'],['REJECTED','Niespełnione'],['NOT_APPLICABLE','Nie dotyczy']]);
    put('facts',metric('Kierunek rynku',direction(body.direction)),metric('Decyzja',body.decision==='NEUTRAL'?'Neutralna':body.decision),metric('Kryterium R/R',rr.get(body.risk_reward_status)||'—'));
    const band=typeof body.confidence_band==='string'&&/^[A-FS][+-]?$/.test(body.confidence_band)?'Klasa '+body.confidence_band+' · ':'';
    const position=c.position_pct;
    const posText=new Map([['HIGH','Górna część kanału'],['LOW','Dolna część kanału'],['MIDDLE','Środek kanału'],['MID','Środek kanału'],['TOP','Góra kanału'],['BOTTOM','Dół kanału']]);
    const note=['warn','warning','danger'].includes(c.severity)||['OSTROŻNIE','UWAGA','RYZYKO'].includes(c.badge)?'Ostrożnie · ':'';
    put('gauges',gauge('Siła setupu',number(score)+' / 100',score,band+'Punktacja opisuje siłę układu. Nie określa szansy na zysk.'),
        gauge('Pozycja w kanale',percent(position),position,note+(posText.get(c.position_label)||'Położenie ceny w zakresie kanału.'),true));
    $('levelHeading').textContent=allowed?'Poziomy płynności':'Poziomy orientacyjne';
    const level=(label,v,kind,delta)=>{
      const card=node('div','level-cell '+kind);
      card.append(node('span','label',label),node('b','',price(v)),node('strong','',kind==='ref'?'Odniesienie dla SL i TP':signed(delta)));
      return card;
    };
    put('levels',level('Cena odniesienia',L.entry_reference,'ref'),level('Stop loss · SL',L.stop_loss,'sl',L.stop_loss_liquidity_pct),level('Take profit · TP',L.take_profit,'tp',L.take_profit_liquidity_pct));
    $('levelHint').textContent=(allowed?'':'Brak planu wejścia. SL i TP mają charakter informacyjny. ')+'Ceny w podglądzie są zaokrąglone. JSON zachowuje pełną precyzję.';
    renderPlan(body,price,allowed);
    renderIndicators(body.indicators||{});
    put('dates',datum('Początek świecy',localTime(body.source_analysis_candle_time)),datum('Zamknięcie świecy',localTime(body.candle_closed_at)),datum('Utworzono',localTime(body.generated_at)),datum('Ważność do',localTime(body.valid_until)));
    const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x)?x:'—';
    put('identifiers',datum('Pakiet',safeId(body.package_id)),datum('Wydanie',safeId(body.delivery_id)),datum('Format danych',safeId(body.schema_version)),datum('Licencja',safeId(body.usage_license?.license_id)),datum('Przeznaczenie','Analiza na użytek nabywcy. Bez dalszej sprzedaży i publikacji pełnego raportu.'),datum('Czas lokalny',Intl.DateTimeFormat().resolvedOptions().timeZone));
    $('receipt').textContent=tx?'Rozliczono w Base · '+tx.slice(0,12)+'…':'Plik lokalny · bez weryfikacji online';
    $('verified').hidden=!/^tzdlv_[0-9a-f]{32}$/.test(safeId(body.delivery_id));
    $('verified').removeAttribute('href');
    if(!$('verified').hidden)$('verified').href=ROOT+'/v1/verify/'+body.delivery_id;
  }
  function refreshAge(){
    if(!file)return;
    const expired=Date.parse(file.until)<=Date.now();
    $('age').textContent=expired?'Raport archiwalny · ważność minęła':'Ważność do '+localTime(file.until);
    $('age').className=expired?'stale':'';
  }
  function showReport(show){
    $('output').hidden=$('back').hidden=!show;
    document.body.classList.toggle('show-report',show);
    $('review').hidden=!file;
    $('openNotice').textContent='';
    if(show){refreshAge();window.scrollTo(0,0);}else $('symbol').focus();
  }
  function present(body,bytes,tx){
    const name='TradingZones-'+body.symbol+'-4H-'+body.candle_closed_at.slice(0,13).replace(/[^0-9]/g,'')+'.json';
    renderReport(body,tx);
    $('saveHint').hidden=!tx;
    file={bytes,name,until:body.valid_until,unsaved:!!tx};
    $('review').textContent='Wróć do raportu '+body.symbol;
    showReport(true);
  }
  $('open').onclick=()=>{if(!busy)$('localFile').click();};
  $('back').onclick=()=>{showReport(false);say('Wpisz sam symbol, aby bezpłatnie sprawdzić dostępność.');};
  $('review').onclick=()=>{if(file&&!busy){quote=null;update();showReport(true);}};
  $('localFile').onchange=async e=>{
    const selected=e.target.files[0];e.target.value='';
    if(!selected||busy)return;
    if(file?.unsaved&&!window.confirm('Bieżący raport nie został jeszcze zapisany. Czy zastąpić go innym plikiem?'))return;
    busy=true;quote=null;update();
    try{
      if(selected.size>2*1024*1024)throw Error();
      const bytes=await selected.arrayBuffer(),body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      if(typeof body?.symbol!=='string'||!valid(body.symbol)||body.interval!=='4h'||
          !['TRADE','NO_TRADE'].includes(body.action)||!['LONG','SHORT','NEUTRAL'].includes(body.decision)||
          typeof body.tradable!=='boolean'||(body.tradable!==(body.action==='TRADE'))||
          (body.tradable && body.decision==='NEUTRAL')||typeof body.package_id!=='string'||
          !body.indicators||typeof body.indicators!=='object'||!finite(body.levels?.entry_reference)||
          ![body.candle_closed_at,body.valid_until].every(x=>typeof x==='string'&&Number.isFinite(Date.parse(x))))throw Error();
      present(body,bytes,null);
    }catch{
      $('openNotice').textContent='Nie można otworzyć raportu. Wybierz oryginalny plik JSON analizy 4H do 2 MB.';
    }finally{busy=false;update();}
  };
  setInterval(refreshAge,15000);
  window.addEventListener('beforeunload',event=>{
    if(file?.unsaved){event.preventDefault();event.returnValue=true;}
  });
  $('save').onclick=()=>{
    if(!file)return;
    const link=document.createElement('a');
    link.download=file.name;link.href=URL.createObjectURL(new Blob([file.bytes],{type:'application/json'}));
    link.click();file.unsaved=false;$('saveHint').hidden=true;setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  $('pay').onclick=async()=>{
    if(busy || !account || !wallet || !quote || quote.s!==symbol())return;
    if(pending && !window.confirm('Poprzednia operacja nie została potwierdzona. Sprawdź najpierw portfel. Czy na pewno chcesz rozpocząć nową płatność?')) return;
    if(file && !window.confirm((file.unsaved?'Najpierw zapisz poprzednią analizę. ':'')+'Nowy zakup jest płatny i zastąpi raport na ekranie. Czy chcesz kontynuować?'))return;
    const old=quote, w=wallet, from=account;
    busy=true;update();let submitted=false;
    try{
      const {s,path,amount,until,q,t}=await check(old.s);
      if(until!==old.until || !fresh(until) || old.amount!==amount || w!==wallet || account!==from ||
         (await w.request({method:'eth_accounts'}))[0]!==from || await w.request({method:'eth_chainId'})!==BASE) throw Error();
      const now=Math.floor(Date.now()/1000);
      const end=Math.min(Math.floor(Date.parse(until)/1000)-3,now+Math.min(120,t.maxTimeoutSeconds));
      const nonce='0x'+Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
      const message={from,to:TO,value:amount,validAfter:String(now-60),validBefore:String(end),nonce};
      const fields=items=>items.map(([name,type])=>({name,type}));
      const typed={primaryType:'TransferWithAuthorization',
        domain:{name:'USD Coin',version:'2',chainId:8453,verifyingContract:USDC},
        types:{EIP712Domain:fields([['name','string'],['version','string'],['chainId','uint256'],['verifyingContract','address']]),
          TransferWithAuthorization:fields([['from','address'],['to','address'],['value','uint256'],['validAfter','uint256'],['validBefore','uint256'],['nonce','bytes32']])},message};
      say('Potwierdź jednorazową płatność '+label(amount)+' w portfelu.');
      const signature=await w.request({method:'eth_signTypedData_v4',params:[from,JSON.stringify(typed)]});
      if(w!==wallet || account!==from || !/^0x[0-9a-f]+$/i.test(signature) || Date.now()/1000>=end-2 || await w.request({method:'eth_chainId'})!==BASE) throw Error();
      const token=encode({x402Version:2,resource:q.resource,accepted:t,payload:{signature,authorization:message},extensions:q.extensions});
      pending=true;submitted=true; say('Trwa weryfikacja płatności. Nie zamykaj okna.');
      const r=await api(path,{'PAYMENT-SIGNATURE':token});
      const receipt=decode(r.headers.get('payment-response'));
      if(r.status!==200 || receipt.success!==true || receipt.network!==NET || !receipt.transaction)throw Error();
      const bytes=await r.arrayBuffer(), body=JSON.parse(new TextDecoder().decode(bytes));
      if(body.symbol!==s || body.interval!=='4h' || !body.delivery_id || !body.package_id || !body.indicators || Date.parse(body.valid_until)!==Date.parse(until)) throw Error();
      present(body,bytes,receipt.transaction);pending=false;say('Gotowe. Zapisz pełny JSON przed zamknięciem okna.');
    }catch{
      say(submitted?'Brak potwierdzonego wyniku. Sprawdź transakcję w portfelu przed kolejną próbą. Aplikacja nie ponowi płatności.':'Nie wysłano płatności. Sprawdź ofertę i połączenie z portfelem.',true);
    }finally{quote=null;busy=false;update();}
  };
  // The local process stops after the window is closed. No polling of paid resources.
  setInterval(()=>fetch('./alive',{cache:'no-store',credentials:'omit',redirect:'error'}).catch(()=>{}),15000);
  update();
  setInterval(()=>{if(!busy && quote && !fresh(quote.until)){quote=null;update();say('Oferta wygasła. Sprawdź nową analizę.');}},5000);
})();
