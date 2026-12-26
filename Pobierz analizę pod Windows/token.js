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
    for(const id of ['check','connect','symbol','provider']) $(id).disabled=busy;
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
  function present(body,bytes,tx){
    file={bytes,name:'TradingZones-'+body.symbol+'-4H-'+body.candle_closed_at.slice(0,13).replace(/[^0-9]/g,'')+'.json'};
    $('title').textContent=body.symbol+' · 4H · '+body.action+' · '+body.decision;
    $('reason').textContent=body.reason;
    $('levels').replaceChildren();
    for(const [name,value] of [['Siła setupu',body.setup_strength_score],['Wejście',body.levels?.entry_reference],['SL',body.levels?.stop_loss],['TP',body.levels?.take_profit]]){
      const div=document.createElement('div'), tag=document.createElement('span'), v=document.createElement('strong');
      tag.className='label';tag.textContent=name;v.textContent=value??'—';div.append(tag,v);$('levels').append(div);
    }
    $('receipt').textContent='Ważna do '+format(body.valid_until)+' · Rozliczono w Base · '+tx.slice(0,12)+'…';
    $('verified').href=ROOT+'/v1/verify/'+encodeURIComponent(body.delivery_id);$('verified').hidden=false;
    $('raw').textContent=JSON.stringify(body,null,2);$('output').hidden=false;
    $('output').scrollIntoView({behavior:'smooth'});
  }
  $('save').onclick=()=>{
    if(!file)return;
    const link=document.createElement('a');
    link.download=file.name;link.href=URL.createObjectURL(new Blob([file.bytes],{type:'application/json'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  $('pay').onclick=async()=>{
    if(busy || !account || !wallet || !quote || quote.s!==symbol())return;
    if(pending && !window.confirm('Poprzednia operacja nie została potwierdzona. Sprawdź najpierw portfel. Czy na pewno chcesz rozpocząć nową płatność?')) return;
    if(file && !window.confirm('Masz już pobraną analizę. Nowy zakup jest płatny i zastąpi wynik na ekranie. Czy chcesz kontynuować?')) return;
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
