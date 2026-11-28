const musique = new Audio("audio/musique.mp3");
musique.loop = true;      // elle recommence à la fin
musique.volume = 0.4;     // 0 = silence, 1 = volume max

let coupee = false;
let demarree = false;

const bouton = document.getElementById("btn-musique");
const icone = document.getElementById("icone-musique");

function majBouton() {
  icone.src = coupee ? "img/son_off.png" : "img/son_on.png";
}

// Lance la musique au premier clic ou à la première touche
function demarrer() {
  if (demarree) return;
  demarree = true;
  if (!coupee) musique.play().catch((e) => console.error("Musique bloquée :", e));
}
window.addEventListener("click", demarrer);
window.addEventListener("keydown", demarrer);

// Bouton : couper / relancer
bouton.addEventListener("click", (e) => {
  e.stopPropagation();          // évite de déclencher d'autres clics sur la page
  coupee = !coupee;
  if (coupee) {
    musique.pause();
  } else {
    demarree = true;
    musique.play();
  }
  bouton.blur();                // le bouton ne garde pas le focus (voir ci-dessous)
  majBouton();
});

majBouton();