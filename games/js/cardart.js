/* Card art for the home catalogue: every tile is drawn in code as an inline SVG.
   No bitmaps, no network, nothing borrowed - a brand gradient, a motif per
   category and the game's own icon drawn large. ES5 only. */
var CardArt = (function () {
  function clamp(v) { return v < 0 ? 0 : (v > 255 ? 255 : Math.round(v)); }

  function parse(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) { h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); }
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function toHex(rgb) {
    var s = '#', i;
    for (i = 0; i < 3; i++) {
      var v = clamp(rgb[i]).toString(16);
      if (v.length < 2) { v = '0' + v; }
      s += v;
    }
    return s;
  }
  function shade(hex, amt) {
    var c = parse(hex), i;
    if (amt >= 0) {
      for (i = 0; i < 3; i++) { c[i] = c[i] + (255 - c[i]) * amt; }
    } else {
      for (i = 0; i < 3; i++) { c[i] = c[i] * (1 + amt); }
    }
    return toHex(c);
  }

  function motif(cat) {
    if (cat === 'sports') {
      return '<path d="M-20 150 Q150 60 320 150 L320 220 L-20 220Z" fill="#ffffff" opacity="0.07"/>' +
        '<circle cx="248" cy="34" r="46" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.12"/>' +
        '<circle cx="248" cy="34" r="26" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.10"/>';
    }
    if (cat === 'board') {
      var i, j, sq = '';
      for (i = 0; i < 4; i++) {
        for (j = 0; j < 4; j++) {
          if ((i + j) % 2 === 0) {
            sq += '<rect x="' + (196 + j * 26) + '" y="' + (96 + i * 26) + '" width="26" height="26" fill="#ffffff" opacity="0.08"/>';
          }
        }
      }
      return sq + '<circle cx="60" cy="160" r="52" fill="#ffffff" opacity="0.05"/>';
    }
    if (cat === 'cards') {
      return '<rect x="206" y="26" width="62" height="88" rx="10" fill="#ffffff" opacity="0.12" transform="rotate(14 237 70)"/>' +
        '<rect x="228" y="18" width="62" height="88" rx="10" fill="#ffffff" opacity="0.16" transform="rotate(26 259 62)"/>';
    }
    if (cat === 'puzzle') {
      return '<rect x="212" y="34" width="34" height="34" rx="6" fill="#ffffff" opacity="0.12" transform="rotate(18 229 51)"/>' +
        '<rect x="252" y="72" width="26" height="26" rx="6" fill="#ffffff" opacity="0.10" transform="rotate(-12 265 85)"/>' +
        '<rect x="36" y="128" width="30" height="30" rx="6" fill="#ffffff" opacity="0.08" transform="rotate(22 51 143)"/>';
    }
    if (cat === 'arcade') {
      return '<circle cx="248" cy="40" r="3" fill="#ffffff" opacity="0.35"/>' +
        '<circle cx="272" cy="76" r="2" fill="#ffffff" opacity="0.25"/>' +
        '<circle cx="222" cy="92" r="2.4" fill="#ffffff" opacity="0.22"/>' +
        '<circle cx="58" cy="150" r="2.6" fill="#ffffff" opacity="0.18"/>' +
        '<path d="M0 40 L120 0" stroke="#ffffff" stroke-width="1.5" opacity="0.10"/>';
    }
    return '<circle cx="240" cy="44" r="58" fill="#ffffff" opacity="0.07"/>' +
      '<circle cx="52" cy="168" r="40" fill="#ffffff" opacity="0.06"/>';
  }

  function art(id, cat) {
    var icon = (window.GAME_ICONS && GAME_ICONS[id]) || (window.GAME_ICONS && GAME_ICONS._default) || { c: '#334155', g: '' };
    var base = icon.c || '#334155';
    var top = shade(base, 0.22);
    var bottom = shade(base, -0.62);
    var gid = 'cg_' + id.replace(/[^a-z0-9_]/gi, '');
    var svg = '<svg class="cart-svg" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0.7" y2="1">' +
      '<stop offset="0" stop-color="' + top + '"/><stop offset="1" stop-color="' + bottom + '"/></linearGradient>' +
      '<radialGradient id="' + gid + '_glow" cx="0.5" cy="0.42" r="0.6">' +
      '<stop offset="0" stop-color="#ffffff" stop-opacity="0.18"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</radialGradient></defs>' +
      '<rect width="300" height="200" fill="url(#' + gid + ')"/>' +
      motif(cat) +
      '<rect width="300" height="200" fill="url(#' + gid + '_glow)"/>' +
      '<g transform="translate(150 92) scale(2.3) translate(-20 -20)">' + icon.g + '</g>' +
      '<rect y="150" width="300" height="50" fill="#05080F" opacity="0.30"/>' +
      '</svg>';
    return svg;
  }

  return { art: art };
})();
