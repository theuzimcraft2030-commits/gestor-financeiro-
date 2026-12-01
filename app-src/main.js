/* ---------- início ---------- */
if (!window.crypto || !crypto.subtle) document.getElementById("app").innerHTML = `<div class="login"><h1>Navegador sem criptografia</h1><p class="sub">Abra este arquivo no Chrome, Edge, Firefox ou Safari atualizados.</p></div>`;
else render();
