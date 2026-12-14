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
  function headers() {if(reviewSecret)return {Authorization:'Review '+reviewSecret};const token=bridge?.getPurchaseToken();return token?{Authorization:'Bearer '+token}:{};}
  function message(code) {return copy[lang].errors[code] || ({NL:'De aanvraag is mislukt. Probeer opnieuw.',PL:'Nie udało się wykonać operacji. Spróbuj ponownie.',EN:'The request failed. Please try again.'})[lang];}
  function render() {
    const t=copy[lang];title.textContent=t.title;plan.textContent=nativePrice?`${nativePrice} / ${lang==='PL'?'miesiąc':lang==='NL'?'maand':'month'} · 10 ${lang==='PL'?'zdjęć':lang==='NL'?'foto’s':'photos'}`:t.plan;terms.textContent=t.terms;
    buy.textContent=t.buy;restore.textContent=t.restore;manage.textContent=t.manage;explanation.textContent=t.consent;consentText.textContent=t.agree;privacy.textContent=t.privacy;rules.textContent=t.rules;
    const enabled = Boolean(config?.configured && config?.required);
    const available = Boolean(bridge && enabled);
    section.hidden = Boolean(config && !enabled);
    title.hidden = plan.hidden = terms.hidden = !enabled;
    privacy.href = '/privacy.html#'+lang.toLowerCase();
    rules.href = '/terms.html#'+lang.toLowerCase();buy.hidden=!available || Boolean(status?.active);buy.disabled=!nativePrice;restore.hidden=!available;manage.hidden=!bridge || !status?.active;
    usage.textContent=status?.active?`${t.remaining}: ${status.remaining} / 10`:'';
    notice.textContent=enabled ? (bridge ? '' : {PL:'Otwórz aplikację z Google Play, aby skorzystać z abonamentu.',NL:'Open de app via Google Play om je abonnement te gebruiken.',EN:'Open the Google Play app to use your subscription.'}[lang]) : t.waiting;
    if (!enabled) usage.textContent='';
    panel.hidden=!(enabled && config?.reviewEnabled);
    code.hidden=signIn.hidden=Boolean(reviewSecret);
    signOut.hidden=!reviewSecret;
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
  window.PdaSubscription={headers,message,refresh,setLang(value){if(copy[value]) {lang=value;render();}},assertCanAnalyze(){if(!consent.checked) throw new Error(message('CONSENT_REQUIRED'));if(!config) throw new Error(message('PURCHASE_VERIFICATION_UNAVAILABLE'));if(config.required && !status?.active) throw new Error(message('SUBSCRIPTION_REQUIRED'));if(config.required && status.remaining<=0) throw new Error(message('MONTHLY_LIMIT_REACHED'));}};
  render();refresh();
})();
