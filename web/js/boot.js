// Steht vor allem anderen: Lädt beim Start eine Datei nicht, versucht es das Spiel von selbst noch einmal. Erst wenn das nicht hilft, sagt es das.
(() => {
  const KEY = 'starts', PAUSES = [400, 1500, 4000], german = navigator.language.startsWith('de');   // Die eingestellte Sprache kommt erst mit dem Spiel
  let failed = false;
  const tries = () => { try { return Number(sessionStorage.getItem(KEY) ?? 0); } catch { return PAUSES.length; } };   // nicht zu merken: lieber fragen, als ewig neu zu laden
  const note = (n) => { try { if (n) sessionStorage.setItem(KEY, n); else sessionStorage.removeItem(KEY); } catch { /* siehe oben */ } };

  function tell() {
    const box = Object.assign(document.createElement('div'), { id: 'lost', className: 'broken' }), text = document.createElement('p'), button = document.createElement('button');
    box.setAttribute('role', 'alertdialog');
    text.id = 'lost-text';
    box.setAttribute('aria-labelledby', text.id);
    box.style.cssText = 'position: fixed; inset: 0; z-index: 90; display: grid; place-content: center; justify-items: center; gap: 18px; padding: 24px; text-align: center; background: #020a10f2; color: #f0efe6; font: 19px/1.5 sans-serif';   // vielleicht fehlt gerade das Stylesheet
    text.style.cssText = 'margin: 0; max-width: 34em';
    button.style.cssText = 'min-height: 44px; padding: 8px 22px; border: 0; border-radius: 6px; background: #d9a441; color: #1d1500; font: 700 18px sans-serif; cursor: pointer';
    text.textContent = german ? 'Ein Teil des Spiels ließ sich nicht laden. Dein Fortschritt ist sicher. Versuch es noch einmal. Klappt es wieder nicht, schließ das Fenster und starte While Submerged neu.'
      : 'Part of the game could not be loaded. Your progress is safe. Try again. If it still does not work, close this window and start While Submerged again.';
    button.type = 'button';
    button.textContent = german ? 'Noch einmal versuchen' : 'Try again';
    button.onclick = () => { note(0); location.reload(); };
    box.append(text, button);
    document.body.append(box);
    button.focus();
  }

  window.boot = {
    done: () => note(0),
    async again() {
      if (failed) return;
      failed = true;
      const n = tries();
      if (n < PAUSES.length) {
        note(n + 1);
        await new Promise((next) => setTimeout(next, PAUSES[n]));
        // Nur neu laden, wenn das Spiel dahinter antwortet. Sonst stünde da die Fehlerseite des Browsers
        try { if ((await fetch('/ping', { cache: 'no-store' })).ok) return location.reload(); } catch { /* dann die Meldung */ }
      }
      if (document.body) tell(); else addEventListener('DOMContentLoaded', tell);
    },
  };
  // Meldet auch eine Datei, die erst von einer anderen geladen wird. Fehlt nur eine Zeichnung, geht das Spiel weiter
  addEventListener('error', (e) => { if (e.target instanceof HTMLScriptElement || e.target instanceof HTMLLinkElement && e.target.rel === 'stylesheet') window.boot.again(); }, true);
})();
