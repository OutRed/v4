/* OutRed: chat.js. Loads the Discord widget only after someone asks for it. */
'use strict';
(() => {
  const btn = document.getElementById('enter-chat'), box = document.getElementById('chat-box');
  const open = () => {
    btn.remove();
    box.hidden = false;
    box.innerHTML = '<iframe title="OutRed chat" style="width:100%;height:100%;border:0" allow="clipboard-write; fullscreen" src="https://e.widgetbot.io/channels/1012472708010889217/1056002719757914212"></iframe>';
    try { sessionStorage.setItem('chat-ok', '1'); } catch {}
  };
  btn.addEventListener('click', open);
  try { if (sessionStorage.getItem('chat-ok')) open(); } catch {}
})();
