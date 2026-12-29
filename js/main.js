/* Loaded by the games themselves. Brings the panic key and tab cloak into the game window. */
(function () {
  var s = document.createElement('script');
  s.src = '/js/tabcloak.js?v=5';
  (document.head || document.documentElement).appendChild(s);
})();
/* Some Flash games forgot to give their player a height, which left a blank page. */
(function () {
  var css = document.createElement('style');
  css.textContent = 'html,body{height:100%}body{margin:0}#ruffle{width:100%;height:100%}';
  document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('ruffle')) document.head.appendChild(css);
  });
})();
