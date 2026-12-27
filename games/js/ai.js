/* Stein AI - rule-based helper: recommends games, explains rules, tunes difficulty. ES5 only. */
var SteinAI = (function () {

  function statsFor(id) {
    var s = Store.get();
    return s.played[id] || { played: 0, wins: 0 };
  }

  function winRate(id) {
    var st = statsFor(id);
    if (!st.played) { return -1; }
    return st.wins / st.played;
  }

  /* Returns [{id, reason}] - three suggestions */
  function recommend() {
    var out = [], i, g;
    var list = Games.list.slice(0);
    var scored = [];
    for (i = 0; i < list.length; i++) {
      g = list[i];
      var st = statsFor(g.id);
      var score = 0;
      if (st.played === 0) { score += 60; }            /* never tried: show it */
      var wr = winRate(g.id);
      if (wr >= 0 && wr < 0.35) { score += 25; }        /* struggling: easier pick */
      if (wr >= 0 && wr > 0.75) { score += 10; }        /* good at it: fun */
      if (g.id === 'snake' || g.id === 'g2048') { score += 6; }  /* quick sessions */
      score += (i * 0.5);
      scored.push({ id: g.id, score: score, played: st.played, wr: wr });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    for (i = 0; i < scored.length && out.length < 3; i++) {
      var it = scored[i];
      var reason;
      if (it.played === 0) { reason = 'لسه ما جربتهاش — مباراة واحدة تفتحلك إنجاز «جربت كل حاجة»'; }
      else if (it.wr < 0.35) { reason = 'نتايجك فيها ضعيفة، جرّبها على «سهل» وهتلاقيها أسهل'; }
      else if (it.wr > 0.75) { reason = 'إنت شاطر فيها — جرّب «صعب» وشوف هتعمل إيه'; }
      else { reason = 'لعبة سريعة تناسب وقتك'; }
      out.push({ id: it.id, reason: reason });
    }
    return out;
  }

  function suggestDifficulty(id) {
    var wr = winRate(id);
    if (wr < 0) { return { diff: 'easy', text: 'أول مرة تلعبها، ابدأ بـ«سهل» وأنا هرفع الصعوبة لما تكسب.' }; }
    if (wr >= 0.75 && statsFor(id).played >= 3) { return { diff: 'hard', text: 'بتكسب أكتر من 3 من كل 4 — الوقت ده تجرب «صعب».' }; }
    if (wr <= 0.3 && statsFor(id).played >= 3) { return { diff: 'easy', text: 'نسبة فوزك أقل من التلت — انزل «سهل» وكبّرها بعد كده.' }; }
    return { diff: 'medium', text: 'مستواك متوازن — «متوسط» هو الأنسب دلوقتي.' };
  }

  function tuneText() {
    var s = Store.get(), lines = [], i, g;
    for (i = 0; i < Games.list.length; i++) {
      g = Games.list[i];
      var st = statsFor(g.id);
      if (st.played > 0) {
        var d = suggestDifficulty(g.id);
        lines.push('<b>' + UI.esc(UI.gameMetaText(g.id, 'n')) + '</b>: ' + UI.esc(d.text));
      }
    }
    if (!lines.length) {
      return 'لسه ما لعبتش ولا مباراة. العب مباراتين وأنا أظبط الصعوبة على مقاسك.';
    }
    return lines.join('<br>');
  }

  function rulesFor(id) {
    var pack = (I18N[Store.get().lang] || I18N.ar).games || I18N.ar.games;
    if (pack[id]) { return pack[id].r; }
    return '';
  }

  function rulesPicker() {
    var html = '<div class="chiprow">', i;
    for (i = 0; i < Games.list.length; i++) {
      html += '<button type="button" class="chip" data-rules="' + Games.list[i].id + '">' +
        UI.esc(UI.gameMetaText(Games.list[i].id, 'n')) + '</button>';
    }
    html += '</div>';
    return html;
  }

  return { recommend: recommend, suggestDifficulty: suggestDifficulty, tuneText: tuneText, rulesFor: rulesFor, rulesPicker: rulesPicker };
})();
