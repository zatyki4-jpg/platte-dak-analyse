(() => {
  'use strict';
  const copy = {
    NL: { title:'Maandabonnement', plan:'20 € per maand, inclusief btw. 10 fotoanalyses per betaalde maand.', terms:'Automatische maandelijkse verlenging. Annuleren via Google Play. Toegang tot het einde van de betaalde periode. Ongebruikte analyses vervallen bij verlenging. Geen automatische extra kosten.', buy:'Abonneren via Google Play', restore:'Aankopen herstellen', manage:'Abonnement beheren', waiting:'Betalingen worden voorbereid. Aankopen zijn nog niet beschikbaar.', remaining:'Resterende analyses', consent:'Je foto wordt voor deze analyse naar Anthropic gestuurd. Fotobeoordeling is voorlopig en vervangt geen inspectie ter plaatse. Verwijder herkenbare personen en persoonlijke gegevens uit de foto.', agree:'Ik ga akkoord met het verzenden van deze foto voor AI-analyse.', privacy:'Privacy', rules:'Gebruiksvoorwaarden', errors:{ SUBSCRIPTION_REQUIRED:'Een actief abonnement is vereist.', SUBSCRIPTION_INACTIVE:'Geen actief abonnement gevonden.', MONTHLY_LIMIT_REACHED:'Je 10 analyses zijn opgebruikt. Je limiet wordt vernieuwd na de volgende betaling.', PURCHASE_VERIFICATION_UNAVAILABLE:'De aankoop kan nu niet worden gecontroleerd. Probeer later opnieuw.', BILLING_UNAVAILABLE:'Google Play-betalingen zijn nu niet beschikbaar.', PRODUCT_UNAVAILABLE:'Dit abonnement is nog niet beschikbaar in Google Play.', PENDING:'De betaling is nog in behandeling. Je limiet start na bevestiging.', ANALYSIS_IN_PROGRESS:'Deze analyse wordt al verwerkt. Probeer dezelfde analyse straks opnieuw.', ROOF_PHOTO_REQUIRED:'Kies een duidelijke foto van een plat dak. Er is geen analyse afgeschreven.', INVALID_IMAGE:'Deze foto wordt niet ondersteund. Kies JPG, PNG of WEBP.', INVALID_AI_RESULT:'De analyse is mislukt. Er is geen analyse afgeschreven.', CONSENT_REQUIRED:'Bevestig eerst dat deze foto voor AI-analyse mag worden verzonden.' } },
    PL: { title:'Abonament miesięczny', plan:'20 € miesięcznie brutto. 10 analiz zdjęć w każdym opłaconym miesiącu.', terms:'Automatyczne odnowienie co miesiąc. Anulowanie w Google Play. Dostęp do końca opłaconego okresu. Niewykorzystane analizy wygasają przy odnowieniu. Bez automatycznych dopłat.', buy:'Wykup abonament w Google Play', restore:'Przywróć zakupy', manage:'Zarządzaj abonamentem', waiting:'Płatności są w przygotowaniu. Zakup nie jest jeszcze dostępny.', remaining:'Pozostałe analizy', consent:'Zdjęcie zostanie przesłane do Anthropic w celu analizy. Ocena ze zdjęcia jest wstępna i nie zastępuje oględzin. Usuń ze zdjęcia rozpoznawalne osoby i dane osobowe.', agree:'Zgadzam się na przesłanie tego zdjęcia do analizy AI.', privacy:'Prywatność', rules:'Warunki korzystania', errors:{ SUBSCRIPTION_REQUIRED:'Wymagany jest aktywny abonament.', SUBSCRIPTION_INACTIVE:'Nie znaleziono aktywnego abonamentu.', MONTHLY_LIMIT_REACHED:'Wykorzystano 10 analiz. Limit odnowi się po następnej płatności.', PURCHASE_VERIFICATION_UNAVAILABLE:'Nie można teraz sprawdzić zakupu. Spróbuj później.', BILLING_UNAVAILABLE:'Płatności Google Play są teraz niedostępne.', PRODUCT_UNAVAILABLE:'Ten abonament nie jest jeszcze dostępny w Google Play.', PENDING:'Płatność oczekuje na potwierdzenie. Limit zostanie przyznany po opłaceniu.', ANALYSIS_IN_PROGRESS:'Ta analiza jest już przetwarzana. Spróbuj ponownie za chwilę z tym samym zdjęciem.', ROOF_PHOTO_REQUIRED:'Wybierz wyraźne zdjęcie dachu płaskiego. Limit nie został pomniejszony.', INVALID_IMAGE:'Nieobsługiwane zdjęcie. Wybierz JPG, PNG lub WEBP.', INVALID_AI_RESULT:'Analiza nie powiodła się. Limit nie został pomniejszony.', CONSENT_REQUIRED:'Najpierw potwierdź zgodę na przesłanie zdjęcia do analizy AI.' } },
    EN: { title:'Monthly subscription', plan:'€20 per month, including tax. 10 photo analyses per paid month.', terms:'Renews automatically each month. Cancel in Google Play. Access continues until the paid period ends. Unused analyses expire at renewal. No automatic extra charges.', buy:'Subscribe with Google Play', restore:'Restore purchases', manage:'Manage subscription', waiting:'Payments are being prepared. Purchases are not available yet.', remaining:'Remaining analyses', consent:'Your photo will be sent to Anthropic for this analysis. Photo assessment is preliminary and does not replace an on-site inspection. Remove identifiable people and personal details.', agree:'I agree to send this photo for AI analysis.', privacy:'Privacy', rules:'Terms of use', errors:{ SUBSCRIPTION_REQUIRED:'An active subscription is required.', SUBSCRIPTION_INACTIVE:'No active subscription was found.', MONTHLY_LIMIT_REACHED:'You have used your 10 analyses. Your allowance renews after your next payment.', PURCHASE_VERIFICATION_UNAVAILABLE:'Your purchase cannot be verified right now. Please try again later.', BILLING_UNAVAILABLE:'Google Play billing is currently unavailable.', PRODUCT_UNAVAILABLE:'This subscription is not available in Google Play yet.', PENDING:'Payment is pending. Your allowance will start after payment is confirmed.', ANALYSIS_IN_PROGRESS:'This analysis is already running. Retry shortly using the same photo.', ROOF_PHOTO_REQUIRED:'Choose a clear flat roof photo. No analysis was deducted.', INVALID_IMAGE:'Unsupported photo. Choose JPG, PNG or WEBP.', INVALID_AI_RESULT:'The analysis failed. No analysis was deducted.', CONSENT_REQUIRED:'Please agree to send this photo for AI analysis first.' } }
  };
  let revision=0; let lang='NL'; let config; let status; let nativePrice='';
  const bridge=window.PdaAndroid;
  const section=document.createElement('section');section.className='subscription-card';
  const title=document.createElement('h2');const plan=document.createElement('p');const terms=document.createElement('p');const usage=document.createElement('p');const notice=document.createElement('p');notice.setAttribute('role','status');
  const buy=document.createElement('button');const restore=document.createElement('button');const manage=document.createElement('button');
  for(const button of [buy,restore,manage]) {button.type='button';button.className='subscription-action';}
  section.append(title,plan,terms,usage,buy,restore,manage,notice);
  document.getElementById('example').after(section);
  const consentWrap=document.createElement('section');consentWrap.className='photo-consent';
  const explanation=document.createElement('p');const label=document.createElement('label');const consent=document.createElement('input');consent.type='checkbox';consent.id='photo-consent';const consentText=document.createElement('span');label.append(consent,consentText);consentWrap.append(explanation,label);
  document.getElementById('analyze-btn').before(consentWrap);
  const footer=document.createElement('footer');const privacy=document.createElement('a');privacy.href='/privacy.html';const rules=document.createElement('a');rules.href='/terms.html';footer.append(privacy,document.createTextNode(' · '),rules);document.body.append(footer);
  const style=document.createElement('style');style.textContent='.subscription-card,.photo-consent{border:1px solid var(--border);border-radius:10px;padding:16px;margin-bottom:18px;font-family:Syne,sans-serif;font-size:13px;line-height:1.55}.subscription-card h2{color:var(--accent);font-size:17px;margin-bottom:8px}.subscription-card p{margin-bottom:10px}.subscription-action{border:1px solid var(--accent);border-radius:6px;padding:10px;background:var(--surface2);color:var(--accent);cursor:pointer;margin:0 6px 8px 0;font:inherit}.subscription-action:disabled{opacity:.5;cursor:default}.photo-consent input{margin-right:8px;width:18px;height:18px;vertical-align:middle}.photo-consent label{display:block;margin-top:12px}footer{margin-top:24px;text-align:center;font-size:13px}footer a{color:var(--accent)}';document.head.append(style);
  const panel=document.createElement('details');
  const summary=document.createElement('summary');
  const code=document.createElement('input');
  const signIn=document.createElement('button');
  const signOut=document.createElement('button');
  const feedback=document.createElement('p');
  let reviewSecret='';
  panel.id='review-access';
  panel.hidden=true;
  summary.textContent='Google Play review';
  panel.style.cssText='font:14px/1.6 system-ui;margin:18px 0;color:#ccc';
  summary.style.cursor='pointer';
  code.type='password';
  code.autocomplete='off';
  code.autocapitalize='none';
  code.spellcheck=false;
  code.maxLength=64;
  code.placeholder='Review access code';
  code.setAttribute('aria-label',code.placeholder);
  code.style.cssText='display:block;width:100%;margin:12px 0;padding:12px;border-radius:6px;border:1px solid #999;font-size:16px';
  signIn.type=signOut.type='button';
  signIn.className=signOut.className='subscription-action';
  signIn.textContent='Sign in';
  signOut.textContent='Sign out';
  feedback.setAttribute('role','status');
  panel.append(summary,code,signIn,signOut,feedback);
  footer.after(panel);
  signIn.addEventListener('click',async()=>{
    const candidate=code.value.trim();
    if(!/^[a-zA-Z0-9_-]{32,64}$/.test(candidate)) {feedback.textContent='Invalid access code.';return;}
    code.value='';
    signIn.disabled=true;
    feedback.textContent='Checking access…';
    try {
      const response=await fetch('/api/subscription/status',{headers:{Authorization:'Review '+candidate},cache:'no-store',redirect:'error'});
      const data=await response.json();
      if(!response.ok || !data.active || data.state!=='REVIEW') throw new Error();
      ++revision;
      reviewSecret=candidate;
      status=data;
      feedback.textContent='Review access granted.';
      render();
      section.scrollIntoView({block:'start'});
    } catch { feedback.textContent='Access denied. Check the code and try again.'; }
    finally {signIn.disabled=false;}
  });
  signOut.addEventListener('click',()=>{reviewSecret='';location.reload();});
  const ownerLabels={
    PL:{login:'Logowanie administratora',title:'Administrator',active:'Dostęp do analiz bez abonamentu',email:'Adres e-mail',code:'Jednorazowy kod aktywacyjny',password:'Hasło',newPass:'Ustaw hasło (15–128 znaków)',submit:'Zaloguj się',activate:'Aktywuj konto',logout:'Wyloguj',denied:'Sprawdź dane logowania i ważność kodu.',slow:'Za dużo prób. Spróbuj ponownie za 5 minut.',failed:'Nie udało się potwierdzić sesji. Sprawdź połączenie i spróbuj ponownie.',expired:'Sesja wygasła. Zaloguj się ponownie.',link:'Abonament lub logowanie',hint:'Użyj osobnego hasła do tej aplikacji. Nie wpisuj hasła do Gmaila.'},
    EN:{login:'Administrator sign-in',title:'Administrator',active:'Analysis access without a subscription',email:'Email address',code:'One-time activation code',password:'Password',newPass:'Create password (15–128 characters)',submit:'Sign in',activate:'Activate account',logout:'Sign out',denied:'Check your details and code validity.',slow:'Too many attempts. Try again in 5 minutes.',failed:'Cannot confirm session. Check your connection and try again.',expired:'Session expired. Sign in again.',link:'Subscription or sign-in',hint:'Choose a separate password for this app. Never enter your Gmail password.'},
    NL:{login:'Inloggen als beheerder',title:'Beheerder',active:'Toegang tot analyses zonder abonnement',email:'E-mailadres',code:'Eenmalige activeringscode',password:'Wachtwoord',newPass:'Kies een wachtwoord (15–128 tekens)',submit:'Inloggen',activate:'Account activeren',logout:'Uitloggen',denied:'Controleer je gegevens en de geldigheid van de code.',slow:'Te veel pogingen. Probeer het over 5 minuten opnieuw.',failed:'Sessie niet bevestigd. Controleer je verbinding en probeer opnieuw.',expired:'Sessie verlopen. Log opnieuw in.',link:'Abonnement of inloggen',hint:'Kies een apart wachtwoord voor deze app. Vul je Gmail-wachtwoord nooit in.'}
  };
  const ownerBox=document.createElement('section');
  ownerBox.id='owner';
  ownerBox.hidden=true;
  ownerBox.innerHTML=`
    <details><summary></summary>
      <form method="post" action="/api/owner/login">
        <label><span></span><input name="email" type="email" autocomplete="username" autocapitalize="none" maxlength="254" required></label>
        <label><span></span><input name="code" type="password" autocomplete="off" autocapitalize="none" maxlength="80"></label>
        <label><span></span><input name="password" type="password" minlength="15" maxlength="128" required></label>
        <p></p><button type="submit"></button>
      </form>
    </details>
    <div hidden><strong></strong><button type="button"></button><p></p></div>
    <p role="status"></p>`;
  document.querySelector('header').after(ownerBox);
  const el=sel=>ownerBox.querySelector(sel);
  const ownerForm=el('form'),fields=ownerForm.elements,ownerFeedback=el('[role=status]');
  const ownerSubmit=el('button[type=submit]'),ownerLogout=el('div button');
  const errorBox=document.getElementById('error-box');
  const goAccess=document.createElement('button');
  goAccess.type='button';
  goAccess.id='go-access';
  goAccess.hidden=true;
  errorBox.after(goAccess);
  style.textContent+=`
    #owner{font:15px/1.5 system-ui,sans-serif;color:var(--text);margin:-8px 0 16px}
    #owner details,#owner div{border:1px solid #49422b;background:#1d1b14;border-radius:12px}
    #owner summary{cursor:pointer;color:var(--accent);font-weight:600;padding:12px 14px}
    #owner form{padding:0 14px 14px}
    #owner label{display:block;margin-bottom:12px}
    #owner input{display:block;margin-top:4px;width:100%;padding:12px;font:16px/1.5 system-ui,sans-serif;min-height:50px;color:var(--text);border:1px solid #777;border-radius:8px;background:var(--bg)}
    #owner button,#go-access{cursor:pointer;color:var(--accent);font:600 15px system-ui,sans-serif;background:transparent;border:1px solid var(--accent);border-radius:8px;min-height:44px;padding:8px 12px}
    #owner form button{width:100%;background:var(--accent);color:var(--bg);margin-top:10px}
    #owner div{padding:14px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px}
    #owner div p{grid-column:1/-1}
    #owner strong{color:var(--accent)}
    #owner [hidden],#owner[hidden],#go-access[hidden]{display:none}
    #owner p{font-size:14px;color:#ddd}
    #owner [role=status]:not(:empty){margin-top:8px;color:#ff9999}
    #go-access{width:100%;margin-top:12px}
    #error-box[style*="display: none"] + #go-access{display:none}`;
  // Optional touch input for WebViews where Android's IME does not appear.
  const keyLabels={
    PL:{open:'Klawiatura ekranowa',close:'Ukryj klawiaturę',next:'Dalej',done:'Gotowe',space:'Spacja',erase:'Usuń znak',shift:'Wielka litera',paste:'Przytrzymaj pole kodu i wybierz „Wklej”.'},
    NL:{open:'Schermtoetsenbord',close:'Toetsenbord sluiten',next:'Volgende',done:'Klaar',space:'Spatie',erase:'Wissen',shift:'Hoofdletter',paste:'Houd het codeveld ingedrukt en kies ‘Plakken’.'},
    EN:{open:'On-screen keyboard',close:'Hide keyboard',next:'Next',done:'Done',space:'Space',erase:'Backspace',shift:'Shift',paste:'Press and hold the code field, then tap Paste.'}
  };
  const keyToggle=document.createElement('button');
  keyToggle.id='owner-keys-toggle';
  keyToggle.type='button';
  keyToggle.setAttribute('aria-controls','owner-keys');
  keyToggle.setAttribute('aria-expanded','false');
  const pad=document.createElement('section');
  pad.id='owner-keys';
  pad.hidden=true;
  const pasteHelp=document.createElement('small');
  fields.code.after(pasteHelp);
  ownerForm.prepend(keyToggle);
  fields.password.parentElement.after(pad);
  style.textContent+=`
    #owner #owner-keys-toggle{margin:0 0 10px;width:100%;background:var(--surface2);color:var(--accent);border-color:#756735}
    #owner input:focus,#owner input.key-target{outline:2px solid var(--accent);outline-offset:1px;scroll-margin:16px}
    #owner small{display:block;color:#ddd;margin:5px 0;font:13px/1.35 system-ui,sans-serif}
    #owner-keys{margin:10px -12px 14px;padding:6px 3px;border-radius:8px;background:#111;touch-action:manipulation;user-select:none}
    #owner-keys section{display:flex;gap:3px;margin:4px 0}
    #owner #owner-keys button{width:0;min-width:0;flex:1;margin:0;padding:0;background:#343434;border:0;color:#fff;font:18px/1 system-ui,sans-serif;min-height:44px;border-radius:5px}
    #owner #owner-keys button:active,#owner #owner-keys button[aria-pressed=true]{background:var(--accent);color:#111}
    #owner #owner-keys button.wide{flex:1.55;color:var(--accent);font-size:15px}
    #owner #owner-keys button.wide:active{color:#111}
    #owner #owner-keys button.space{flex:2}
    #owner #owner-keys button.next{background:var(--accent);color:#111;font-size:14px;flex:2}
    @media(max-width:360px){#owner-keys{margin-inline:-24px}#owner-keys section{gap:2px}}`;
  const inputs=[fields.email,fields.code,fields.password];
  let target=fields.email,upper=false,symbols=false;
  function paintKeys(){
    const t=keyLabels[lang];
    keyToggle.textContent=pad.hidden?t.open:t.close;
    pasteHelp.textContent=t.paste;
    if(pad.hidden) return;
    pad.setAttribute('aria-label',t.open);
    const rows=symbols?['1234567890','!@#$%^&*()','-_=+[]{};:',"~|/?,.<>",'\\\'"\x60']:['1234567890','qwertyuiop','asdfghjkl','zxcvbnm'];
    pad.replaceChildren();
    function row(){
      const r=document.createElement('section');
      pad.append(r);
      return r;
    }
    function key(r,label,action='',className='',description=''){
      const b=document.createElement('button');
      b.type='button';
      b.textContent=label;
      b.className=className;
      if(action)b.dataset.action=action;
      if(description)b.setAttribute('aria-label',description);
      r.append(b);
      return b;
    }
    for(const letters of rows){
      const r=row();
      if(letters==='zxcvbnm') key(r,'⇧','shift','',t.shift).setAttribute('aria-pressed',String(upper));
      for(const char of letters) key(r,upper?char.toUpperCase():char);
      if(letters===rows[rows.length-1]) key(r,'⌫','erase','',t.erase);
    }
    const r=row();
    key(r,symbols?'ABC':'#+=','symbols','wide');
    key(r,'@');
    key(r,'.');
    key(r,t.space,'space','wide space');
    key(r,target===fields.password?t.done:t.next,'next','next');
  }
  function selectField(input){
    target=input;
    for(const field of inputs) field.classList.toggle('key-target',!pad.hidden && field===input);
    if(!pad.hidden) {
      upper=symbols=false;
      paintKeys();
    }
  }
  function toggleKeys(open){
    if(open===(!pad.hidden)) return;
    pad.hidden=!open;
    keyToggle.setAttribute('aria-expanded',String(open));
    // Text mode supports selection and replacement at the current email caret.
    fields.email.type=open?'text':'email';
    for(const field of inputs){
      field.inputMode=open?'none':field===fields.email?'email':'text';
      field.classList.remove('key-target');
    }
    if(open) {
      if(target.parentElement.hidden)target=fields.password;
      selectField(target);
      target.focus({preventScroll:true});
      const start=fields.email.parentElement.getBoundingClientRect().top;
      const end=pad.getBoundingClientRect().bottom;
      if(end-start<window.innerHeight-18) fields.email.parentElement.scrollIntoView({block:'start'});
      else pad.scrollIntoView({block:'end'});
    } else {
      paintKeys();
    }
  }
  keyToggle.onclick=()=>toggleKeys(pad.hidden);
  for(const field of inputs){
    field.inputMode=field===fields.email?'email':'text';
    field.enterKeyHint=field===fields.password?'done':'next';
    field.spellcheck=false;
    field.addEventListener('focus',()=>selectField(field));
    field.addEventListener('click',()=>{
      if(document.activeElement!==field)field.focus();
      if(pad.hidden){
        try{navigator.virtualKeyboard?.show?.();}catch{}
      }
    });
    field.addEventListener('keydown',e=>{
      if(e.key==='Enter' && !e.isComposing && field!==fields.password){
        e.preventDefault();
        (field===fields.email && fields.code.required?fields.code:fields.password).focus();
      }
    });
  }
  pad.addEventListener('mousedown',event=>event.preventDefault());
  pad.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button || pad.hidden || target.parentElement.hidden) return;
    const action=button.dataset.action;
    if(action==='next'){
      if(target===fields.password){
        toggleKeys(false);
        target.blur();
        ownerSubmit.scrollIntoView({block:'nearest'});
      }else{
        const next=target===fields.email && fields.code.required?fields.code:fields.password;
        next.focus({preventScroll:true});
        next.scrollIntoView({block:'nearest'});
      }
      return;
    }
    if(action==='shift'){upper=!upper;paintKeys();return;}
    if(action==='symbols'){symbols=!symbols;upper=false;paintKeys();return;}
    const field=target;
    const end=field.selectionEnd??field.value.length;
    let start=field.selectionStart??end;
    const text=action==='erase'?'':action==='space'?' ':button.textContent;
    if(action==='erase' && start===end && start>0) start-=Array.from(field.value.slice(0,start)).pop().length;
    if(field.value.length-(end-start)+text.length>field.maxLength)return;
    field.focus({preventScroll:true});
    field.setRangeText(text,start,end,'end');
    field.dispatchEvent(new Event('input',{bubbles:true}));
    if(upper && !action){upper=false;paintKeys();}
  });
  el('details').addEventListener('toggle',()=>{if(!el('details').open)toggleKeys(false);});
  function isOwner(){return Boolean(config?.owner?.signedIn && !reviewSecret);}
  function renderOwner(){
    const t=ownerLabels[lang],setup=Boolean(config?.owner?.setup);
    ownerBox.hidden=!config?.owner || Boolean(reviewSecret);
    if(ownerBox.hidden || isOwner())toggleKeys(false);
    paintKeys();
    el('details').hidden=isOwner();
    el('div').hidden=!isOwner();
    el('summary').textContent=t.login;
    el('strong').textContent=t.title;
    el('div p').textContent=t.active;
    ownerLogout.textContent=t.logout;
    fields.email.previousElementSibling.textContent=t.email;
    fields.code.previousElementSibling.textContent=t.code;
    fields.code.parentElement.hidden=!setup;
    fields.code.required=setup;
    if(!setup && target===fields.code)selectField(fields.password);
    fields.password.previousElementSibling.textContent=setup?t.newPass:t.password;
    fields.password.autocomplete=setup?'new-password':'current-password';
    el('form p').textContent=t.hint;
    ownerSubmit.textContent=setup?t.activate:t.submit;
    goAccess.textContent=config?.owner?t.link:copy[lang].title;
  }
  goAccess.onclick=()=> (ownerBox.hidden?section:ownerBox).scrollIntoView({block:'start'});
  async function changeOwner(login){
    const t=ownerLabels[lang];
    const payload=login?{email:fields.email.value.trim(),password:fields.password.value}:{};
    if(login && fields.code.required) payload.code=fields.code.value.trim();
    ownerFeedback.textContent='';
    ownerSubmit.disabled=ownerLogout.disabled=true;
    try{
      const response=await fetch('/api/owner/'+(login?'login':'logout'),{method:'POST',headers:{'Content-Type':'application/json','X-PDA-Owner':'1'},body:JSON.stringify(payload),redirect:'error',cache:'no-store'});
      if(!response.ok){
        ownerFeedback.textContent=response.status===429?t.slow:response.status===401?t.denied:t.failed;
        return;
      }
      toggleKeys(false);
      ownerForm.reset();
      target=fields.email;
      if(!login){location.reload();return;}
      await refresh();
      if(!isOwner()){ownerFeedback.textContent=t.failed;return;}
      el('details').open=false;
      errorBox.style.display='none';
      goAccess.hidden=true;
      ownerBox.scrollIntoView({block:'start'});
    }catch{ownerFeedback.textContent=t.failed;}
    finally{ownerSubmit.disabled=ownerLogout.disabled=false;}
  }
  ownerForm.onsubmit=e=>{e.preventDefault();changeOwner(true);};
  ownerLogout.onclick=()=>changeOwner(false);
  function headers() {if(isOwner())return {'X-PDA-Owner':'1'};if(reviewSecret)return {Authorization:'Review '+reviewSecret};const token=bridge?.getPurchaseToken();return token?{Authorization:'Bearer '+token}:{};}
  function message(code) {
    if(code==='OWNER_EXPIRED'){
      if(config?.owner) config.owner.signedIn=false;
      status=null;
      render();
      el('details').open=true;
      goAccess.hidden=false;
      refresh();
      return ownerLabels[lang].expired;
    }
    if(['SUBSCRIPTION_REQUIRED','SUBSCRIPTION_INACTIVE'].includes(code)) goAccess.hidden=false;
    return copy[lang].errors[code] || ({NL:'De aanvraag is mislukt. Probeer opnieuw.',PL:'Nie udało się wykonać operacji. Spróbuj ponownie.',EN:'The request failed. Please try again.'})[lang];}
  function render() {
    renderOwner();
    const t=copy[lang];title.textContent=t.title;plan.textContent=nativePrice?`${nativePrice} / ${lang==='PL'?'miesiąc':lang==='NL'?'maand':'month'} · 10 ${lang==='PL'?'zdjęć':lang==='NL'?'foto’s':'photos'}`:t.plan;terms.textContent=t.terms;
    buy.textContent=t.buy;restore.textContent=t.restore;manage.textContent=t.manage;explanation.textContent=t.consent;consentText.textContent=t.agree;privacy.textContent=t.privacy;rules.textContent=t.rules;
    const enabled = Boolean(config?.configured && config?.required);
    const available = Boolean(bridge && enabled);
    section.hidden = isOwner() || Boolean(config && !enabled);
    title.hidden = plan.hidden = terms.hidden = !enabled;
    privacy.href = '/privacy.html#'+lang.toLowerCase();
    rules.href = '/terms.html#'+lang.toLowerCase();buy.hidden=!available || Boolean(status?.active);buy.disabled=!nativePrice;restore.hidden=!available;manage.hidden=!bridge || !status?.active;
    usage.textContent=status?.active && !isOwner()?`${t.remaining}: ${status.remaining} / 10`:'';
    notice.textContent=enabled ? (bridge ? '' : {PL:'Otwórz aplikację z Google Play, aby skorzystać z abonamentu.',NL:'Open de app via Google Play om je abonnement te gebruiken.',EN:'Open the Google Play app to use your subscription.'}[lang]) : t.waiting;
    if (!enabled) usage.textContent='';
    panel.hidden=isOwner() || !(enabled && config?.reviewEnabled);
    code.hidden=signIn.hidden=Boolean(reviewSecret);
    signOut.hidden=!reviewSecret;
    if(status?.active && !goAccess.hidden){
      goAccess.hidden=true;
      errorBox.style.display='none';
    }
    if(reviewSecret) {
      buy.hidden=restore.hidden=manage.hidden=true;
      plan.hidden=terms.hidden=true;
      title.textContent='Google Play review';
      notice.textContent='';
    }
  }
  async function refresh() {
    const current = ++revision;
    try {
      const response = await fetch('/api/subscription/config',{cache:'no-store'});
      if (!response.ok) throw new Error();
      const next = await response.json();
      if (current !== revision) return;
      if (typeof next.required !== 'boolean' || typeof next.configured !== 'boolean') throw new Error();
      config = next;
      if(isOwner()){
        status={state:'ADMIN',active:true};
        render();
        return;
      }
      if (bridge) nativePrice = bridge.getPrice() || nativePrice;
      const auth = headers();
      if (config.required && config.configured && auth.Authorization) {
        const verify = await fetch('/api/subscription/status',{headers:auth,cache:'no-store'});
        const data = await verify.json();
        if (current !== revision) return;
        status = verify.ok ? data : null;
        if(reviewSecret && verify.status===401) reviewSecret='';
        render();
        if (!verify.ok) notice.textContent=message(data.error);
      } else {
        status=null;
        render();
      }
    } catch {
      if (current !== revision) return;
      config=undefined;
      status=null;
      render();
      notice.textContent=message('PURCHASE_VERIFICATION_UNAVAILABLE');
    }
  }
  buy.addEventListener('click',()=>bridge?.buy());restore.addEventListener('click',()=>bridge?.restorePurchases());manage.addEventListener('click',()=>bridge?.manageSubscription());
  window.addEventListener('pda-billing',event=>{const detail=event.detail || {};if(detail.type==='price' || detail.type==='ready') {nativePrice=detail.value || nativePrice;render();}if(detail.type==='purchase' || detail.type==='ready') refresh();if(config?.required && detail.type==='pending') notice.textContent=message('PENDING');if(config?.required && detail.type==='error') notice.textContent=message(detail.value);});
  window.PdaSubscription={headers,message,refresh,setLang(value){if(copy[value]) {lang=value;render();}},assertCanAnalyze(){if(!consent.checked) throw new Error(message('CONSENT_REQUIRED'));if(!config) throw new Error(message('PURCHASE_VERIFICATION_UNAVAILABLE'));if(config.required && !status?.active) throw new Error(message('SUBSCRIPTION_REQUIRED'));if(config.required && !isOwner() && status.remaining<=0) throw new Error(message('MONTHLY_LIMIT_REACHED'));}};
  render();refresh();
})();
