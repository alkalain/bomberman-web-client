export const MAX_PV = 3;

export const SCENARIOS_FICTIFS = [
  {
    titre: "Scénario 1 : Fin du temps réglementaire (2 survivants, 2 éliminés)",
    joueurs: [
      { nom: "Joueur 1", couleur: "bleu",  pvRestants: 2, ordreMort: null, tempsMort: null },
      { nom: "Joueur 2", couleur: "jaune", pvRestants: 1, ordreMort: null, tempsMort: null },
      { nom: "Joueur 3", couleur: "rouge", pvRestants: 0, ordreMort: 2,    tempsMort: "01:48" },
      { nom: "Joueur 4", couleur: "rose",  pvRestants: 0, ordreMort: 1,    tempsMort: "00:54" },
    ],
  },
  {
    titre: "Scénario 2 : Victoire par élimination totale (1 survivant, 3 morts)",
    joueurs: [
      { nom: "Joueur 4", couleur: "rose",  pvRestants: 3, ordreMort: null, tempsMort: null },
      { nom: "Joueur 3", couleur: "rouge", pvRestants: 0, ordreMort: 3,    tempsMort: "02:15" },
      { nom: "Joueur 1", couleur: "bleu",  pvRestants: 0, ordreMort: 2,    tempsMort: "01:32" },
      { nom: "Joueur 2", couleur: "jaune", pvRestants: 0, ordreMort: 1,    tempsMort: "00:41" },
    ],
  },
  {
    titre: "Scénario 3 : Aperçu des 4 couleurs en vie (fin au temps)",
    joueurs: [
      { nom: "Joueur 3", couleur: "rouge", pvRestants: 3, ordreMort: null, tempsMort: null },
      { nom: "Joueur 1", couleur: "bleu",  pvRestants: 2, ordreMort: null, tempsMort: null },
      { nom: "Joueur 4", couleur: "rose",  pvRestants: 2, ordreMort: null, tempsMort: null },
      { nom: "Joueur 2", couleur: "jaune", pvRestants: 1, ordreMort: null, tempsMort: null },
    ],
  },
];

export class ScoreboardModel {
  constructor() {
    this.indexScenarioActuel = 0;
  }

  getScenarioActuel() {
    return SCENARIOS_FICTIFS[this.indexScenarioActuel];
  }

  changerScenario() {
    this.indexScenarioActuel =
      (this.indexScenarioActuel + 1) % SCENARIOS_FICTIFS.length;
    return this.getScenarioActuel();
  }

  trierClassement(joueurs) {
    return [...joueurs].sort((a, b) => {
      const aEnVie = a.pvRestants > 0;
      const bEnVie = b.pvRestants > 0;

      if (aEnVie && !bEnVie) return -1;
      if (!aEnVie && bEnVie) return 1;

      if (aEnVie && bEnVie) {
        return b.pvRestants - a.pvRestants;
      }

      return (b.ordreMort || 0) - (a.ordreMort || 0);
    });
  }

  formaterOrdreMort(ordreMort) {
    if (!ordreMort || ordreMort <= 0) return "Éliminé";
    if (ordreMort === 1) return "💀 Mort en 1er";
    return `💀 Mort en ${ordreMort}e`;
  }

  formaterRang(rang) {
    if (rang === 1) return "🥇 1er";
    if (rang === 2) return "🥈 2e";
    if (rang === 3) return "🥉 3e";
    return `${rang}e`;
  }
}