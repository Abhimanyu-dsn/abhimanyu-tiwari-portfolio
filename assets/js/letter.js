/* Home: the last section is a letter people can write to me.
   On "Seal & send": the writing fades, the paper folds in thirds, an envelope opens up behind it,
   the folded letter slides into its pocket, the flap closes and a wax seal is pressed on. Then the
   envelope turns over to its address side, where a stamp lands and gets postmarked with today's date.
   The letter is delivered by FormSubmit (formsubmit.co) to my inbox; if that fails, the visitor gets a
   link that opens the same letter in their own email app instead. */
(() => {
  const TO = 'bangaloredesigner2020@gmail.com';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const today = new Date();
  const long = today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const mark = today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();

  const sec = document.createElement('section'); sec.className = 'lt'; sec.id = 'letter'; sec.setAttribute('aria-labelledby', 'lt-h');
  sec.innerHTML = `
    <h2 class="lt-h" id="lt-h">Write me a letter</h2>
    <div class="lt-stage">
      <div class="env-b">
        <div class="env-in" aria-hidden="true"></div>
        <form class="lt-paper" novalidate>
          <div class="lt-sheet">
            <div class="lt-content">
              <p class="lt-date">${long}</p>
              <p class="lt-dear">Dear Abhi,</p>
              <label class="lt-sr" for="lt-msg">Your letter</label>
              <textarea id="lt-msg" name="message" required rows="5" placeholder="Write your letter here…"></textarea>
              <div class="lt-sign">
                <span>Warmly,</span>
                <label class="lt-sr" for="lt-name">Your name</label><input id="lt-name" name="name" required autocomplete="name" placeholder="Your name">
                <label class="lt-sr" for="lt-mail">Your email</label><input id="lt-mail" name="email" type="email" required autocomplete="email" placeholder="Your email, so I can write back">
              </div>
              <input class="lt-hp" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true">
            </div>
          </div>
          <div class="lt-fold lt-fold-t" aria-hidden="true"></div>
          <div class="lt-fold lt-fold-b" aria-hidden="true"></div>
        </form>
        <div class="env-pocket" aria-hidden="true"></div>
        <div class="env-flap" aria-hidden="true"></div>
        <div class="env-seal" aria-hidden="true"><span>A</span></div>
      </div>
      <div class="env-front" aria-hidden="true">
        <div class="env-addr"><b>Abhimanyu Tiwari</b><span>AI Product Designer</span><span>Bengaluru, India</span></div>
        <div class="env-stamp"><div class="env-stamp-art"><i></i><span>INDIA</span><b>₹5</b></div></div>
        <svg class="env-post" viewBox="0 0 190 90"><defs><path id="lt-arc" d="M140 45 m-30 0 a30 30 0 1 1 60 0 a30 30 0 1 1 -60 0"/></defs>
          <circle cx="140" cy="45" r="36" /><circle cx="140" cy="45" r="24" />
          <text><textPath href="#lt-arc" startOffset="2%">BENGALURU · ${mark} ·</textPath></text>
          <path d="M4 30 q10 -6 20 0 t20 0 t20 0 t20 0 M4 45 q10 -6 20 0 t20 0 t20 0 t20 0 M4 60 q10 -6 20 0 t20 0 t20 0 t20 0"/></svg>
      </div>
    </div>
    <div class="lt-actions">
      <button type="button" class="lt-send">Seal &amp; send</button>
      <p class="lt-status" role="status" aria-live="polite"></p>
      <button type="button" class="lt-again" hidden>Write another</button>
    </div>`;
  const anchor = document.getElementById('words') || document.getElementById('decks') || document.querySelector('main#top');
  anchor.after(sec);

  const stage = sec.querySelector('.lt-stage'), form = sec.querySelector('.lt-paper'), send = sec.querySelector('.lt-send');
  const status = sec.querySelector('.lt-status'), again = sec.querySelector('.lt-again'), flap = sec.querySelector('.env-flap');
  const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
  const on = (c) => stage.classList.add(c);

  function deliver(data) {
    return fetch(`https://formsubmit.co/ajax/${TO}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: data.name, email: data.email, message: data.message, _subject: `A letter from ${data.name} (portfolio)`, _template: 'box', _captcha: 'false', _honey: data._honey }),
    }).then((r) => r.json()).then((j) => String(j.success) === 'true').catch(() => false);
  }
  const mailto = (d) => `mailto:${TO}?subject=${encodeURIComponent('A letter from ' + d.name)}&body=${encodeURIComponent(d.message + '\n\n— ' + d.name + ' (' + d.email + ')')}`;

  let sending = false;
  async function go() {
    if (sending) return;
    if (!form.reportValidity()) return;
    sending = true; send.disabled = true; status.textContent = '';
    const d = Object.fromEntries(new FormData(form));
    form.querySelectorAll('input,textarea').forEach((f) => { f.readOnly = true; });
    const sent = deliver(d);
    on('s-fade'); await wait(380);
    on('s-fold1'); await wait(620);
    on('s-fold2'); await wait(640);
    on('s-env'); await wait(420);
    on('s-in'); await wait(920);
    on('s-close'); await wait(260); on('s-closed'); await wait(300);
    on('s-seal'); await wait(520);
    on('s-flip'); await wait(270); on('s-flip2'); await wait(320);
    on('s-stamp'); await wait(360);
    on('s-post');
    const ok = await sent;
    on('s-done');
    send.hidden = true; again.hidden = false;
    if (ok) status.textContent = 'Sent. Thank you for writing, I’ll write back soon.';
    else status.innerHTML = `It didn’t go through from here. <a href="${mailto(d)}">Send it from your email app</a> instead.`;
    sending = false;
  }
  send.addEventListener('click', go);
  form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
  again.addEventListener('click', () => {
    stage.className = 'lt-stage'; form.reset();
    form.querySelectorAll('input,textarea').forEach((f) => { f.readOnly = false; });
    send.hidden = false; send.disabled = false; again.hidden = true; status.textContent = '';
    form.querySelector('textarea').focus();
  });
})();
