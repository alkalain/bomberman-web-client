export const MAX_PV = 1;

const COULEURS_LABELS = {
  bleu: "Bleu",
  jaune: "Jaune",
  rouge: "Rouge",
  rose: "Rose",
};

export const SCENARIOS_FICTIFS = [
  {
    titre: "Scénario 1 — Victoire nette (1 survivant)",
    joueurs: [
      {
        id: "fictif-jaune",
        nom: "Grenouille Jaune",
        couleur: "jaune",
        pvRestants: MAX_PV,
        ordreMort: null,
        tempsMort: null,
      },
      {
        id: "fictif-rouge",
        nom: "Grenouille Rouge",
        couleur: "rouge",
        pvRestants: 0,
        ordreMort: 3,
        tempsMort: "01:58",
      },
      {
        id: "fictif-rose",
        nom: "Grenouille Rose",
        couleur: "rose",
        pvRestants: 0,
        ordreMort: 2,
        tempsMort: "01:15",
      },
      {
        id: "fictif-bleu",
        nom: "Grenouille Bleue",
        couleur: "bleu",
        pvRestants: 0,
        ordreMort: 1,
        tempsMort: "00:42",
      },
    ],
  },
  {
    titre: "Scénario 2 — Égalité (aucun survivant)",
    joueurs: [
      {
        id: "fictif-bleu",
        nom: "Grenouille Bleue",
        couleur: "bleu",
        pvRestants: 0,
        ordreMort: 4,
        tempsMort: "02:04",
      },
      {
        id: "fictif-jaune",
        nom: "Grenouille Jaune",
        couleur: "jaune",
        pvRestants: 0,
        ordreMort: 3,
        tempsMort: "02:04",
      },
      {
        id: "fictif-rouge",
        nom: "Grenouille Rouge",
        couleur: "rouge",
        pvRestants: 0,
        ordreMort: 2,
        tempsMort: "01:31",
      },
      {
        id: "fictif-rose",
        nom: "Grenouille Rose",
        couleur: "rose",
        pvRestants: 0,
        ordreMort: 1,
        tempsMort: "00:49",
      },
    ],
  },
  {
    titre: "Scénario 3 — Fin de manche (2 survivants)",
    joueurs: [
      {
        id: "fictif-rose",
        nom: "Grenouille Rose",
        couleur: "rose",
        pvRestants: MAX_PV,
        ordreMort: null,
        tempsMort: null,
      },
      {
        id: "fictif-bleu",
        nom: "Grenouille Bleue",
        couleur: "bleu",
        pvRestants: MAX_PV,
        ordreMort: null,
        tempsMort: null,
      },
      {
        id: "fictif-jaune",
        nom: "Grenouille Jaune",
        couleur: "jaune",
        pvRestants: 0,
        ordreMort: 2,
        tempsMort: "01:12",
      },
      {
        id: "fictif-rouge",
        nom: "Grenouille Rouge",
        couleur: "rouge",
        pvRestants: 0,
        ordreMort: 1,
        tempsMort: "00:28",
      },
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

  formaterTemps(ms) {
    if (typeof ms === "string" && ms.trim()) return ms.trim();
    if (!Number.isFinite(ms) || ms < 0) return null;
    if (ms > 24 * 60 * 60 * 1000) return null;

    const totalSecondes = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSecondes / 60);
    const secondes = totalSecondes % 60;
    return `${String(minutes).padStart(2, "0")}:${String(secondes).padStart(2, "0")}`;
  }

  adapterParticipantsServeur(
    participants = [],
    matchResult = null,
    eliminationLog = null,
    matchDurationMs = null,
  ) {
    if (!Array.isArray(participants)) return [];

    const hasMatchResult = Boolean(
      matchResult && typeof matchResult === "object",
    );
    const hasWinnerId =
      hasMatchResult &&
      matchResult.winnerId !== null &&
      matchResult.winnerId !== undefined &&
      String(matchResult.winnerId).trim() !== "";
    const winnerIdStr = hasWinnerId ? String(matchResult.winnerId) : null;
    const winnerColorStr =
      hasMatchResult && matchResult.winnerColor
        ? String(matchResult.winnerColor).toLowerCase().trim()
        : null;

    const rawTimes = [];
    const forcedDeadFlags = [];

    const adaptes = participants.map((p, index) => {
      const couleurBrute = String(p?.color ?? p?.couleur ?? "bleu")
        .toLowerCase()
        .trim();
      const couleur = COULEURS_LABELS[couleurBrute] ? couleurBrute : "bleu";
      const labelCouleur = COULEURS_LABELS[couleur];

      const nomBrut = (
        p?.name ??
        p?.nom ??
        p?.username ??
        p?.pseudo ??
        ""
      )
        .toString()
        .trim();
      const nom = nomBrut || `Joueur ${labelCouleur}`;

      const rawId = p?.id ?? p?.playerId;
      const hasPlayerId =
        rawId !== null && rawId !== undefined && String(rawId).trim() !== "";
      const id = hasPlayerId ? rawId : `${couleur}-${index}`;

      const logEntry =
        eliminationLog instanceof Map && hasPlayerId
          ? (eliminationLog.get(String(rawId)) ?? eliminationLog.get(rawId))
          : null;

      const pvBrut = Number.isFinite(p?.pvRestants)
        ? p.pvRestants
        : Number.isFinite(p?.lives)
          ? p.lives
          : Number.isFinite(p?.hp)
            ? p.hp
            : Number.isFinite(p?.pv)
              ? p.pv
              : null;

      const mortExplicite =
        p?.alive === false || p?.isAlive === false || p?.eliminated === true;
      const enVieSelonSnapshot =
        !mortExplicite && (pvBrut === null ? true : pvBrut > 0);

      let enVie = enVieSelonSnapshot;
      let forcedDead = false;

      if (hasMatchResult) {
        let estVainqueur = false;
        if (!hasWinnerId && !winnerColorStr) {
          // Égalité / aucun survivant : tout le monde est éliminé
          estVainqueur = false;
        } else if (hasWinnerId && hasPlayerId) {
          estVainqueur = String(rawId) === winnerIdStr;
        } else if (winnerColorStr) {
          estVainqueur = couleur === winnerColorStr;
        }

        enVie = estVainqueur;
        if (!estVainqueur && enVieSelonSnapshot) {
          // Le serveur a envoyé matchFinished avant le dernier alive: false
          forcedDead = true;
        }
      }

      const pvRestants = enVie
        ? Math.min(MAX_PV, Math.max(1, pvBrut ?? MAX_PV))
        : 0;

      const ordreServeur = Number.isFinite(p?.deathOrder)
        ? p.deathOrder
        : Number.isFinite(p?.ordreMort)
          ? p.ordreMort
          : Number.isFinite(logEntry?.ordreMort)
            ? logEntry.ordreMort
            : null;

      const tempsBrut =
        p?.eliminatedAtMs ??
        p?.deathTimeMs ??
        p?.survivalTimeMs ??
        p?.survivedMs ??
        p?.eliminatedAt ??
        (Number.isFinite(logEntry?.tempsMortMs) ? logEntry.tempsMortMs : null) ??
        (forcedDead && Number.isFinite(matchDurationMs)
          ? matchDurationMs
          : null);
      rawTimes[index] = Number.isFinite(tempsBrut) ? tempsBrut : null;
      forcedDeadFlags[index] = forcedDead;

      let tempsMort = null;
      if (!enVie) {
        if (typeof p?.tempsMort === "string" && p.tempsMort.trim()) {
          tempsMort = p.tempsMort.trim();
        } else if (typeof p?.deathTime === "string" && p.deathTime.trim()) {
          tempsMort = p.deathTime.trim();
        } else if (Number.isFinite(p?.deathTime)) {
          tempsMort = this.formaterTemps(p.deathTime);
        } else if (Number.isFinite(tempsBrut)) {
          tempsMort = this.formaterTemps(tempsBrut);
        }
      }

      return {
        id,
        nom,
        couleur,
        pvRestants,
        ordreMort: enVie ? null : ordreServeur,
        tempsMort,
      };
    });

    // Attribution des ordres d'élimination manquants :
    // les joueurs déjà morts passent avant ceux forcés morts à matchFinished
    const ordresUtilises = new Set(
      adaptes
        .filter((j) => j.pvRestants <= 0 && Number.isFinite(j.ordreMort))
        .map((j) => j.ordreMort),
    );

    const mortsSansOrdre = adaptes
      .map((item, idx) => ({
        item,
        idx,
        rawMs: rawTimes[idx],
        forcedDead: forcedDeadFlags[idx],
      }))
      .filter(
        ({ item }) => item.pvRestants <= 0 && !Number.isFinite(item.ordreMort),
      );

    mortsSansOrdre.sort((a, b) => {
      if (a.forcedDead !== b.forcedDead) {
        return a.forcedDead ? 1 : -1;
      }
      const aHasTime = Number.isFinite(a.rawMs);
      const bHasTime = Number.isFinite(b.rawMs);
      if (aHasTime && bHasTime) return a.rawMs - b.rawMs;
      if (aHasTime) return -1;
      if (bHasTime) return 1;
      return a.idx - b.idx;
    });

    let prochainOrdre = 1;
    for (const { item } of mortsSansOrdre) {
      while (ordresUtilises.has(prochainOrdre)) {
        prochainOrdre += 1;
      }
      item.ordreMort = prochainOrdre;
      ordresUtilises.add(prochainOrdre);
    }

    return adaptes;
  }

  trierClassement(joueurs = []) {
    return [...joueurs].sort((a, b) => {
      const aEnVie = a.pvRestants > 0;
      const bEnVie = b.pvRestants > 0;

      if (aEnVie !== bEnVie) {
        return aEnVie ? -1 : 1;
      }

      if (aEnVie && bEnVie) {
        if (b.pvRestants !== a.pvRestants) {
          return b.pvRestants - a.pvRestants;
        }
        return String(a.nom).localeCompare(String(b.nom), "fr");
      }

      const ordreA = Number.isFinite(a.ordreMort) ? a.ordreMort : 0;
      const ordreB = Number.isFinite(b.ordreMort) ? b.ordreMort : 0;
      if (ordreB !== ordreA) {
        return ordreB - ordreA;
      }

      return String(a.nom).localeCompare(String(b.nom), "fr");
    });
  }

  formaterOrdreMort(ordreMort) {
    if (!Number.isFinite(ordreMort) || ordreMort <= 0) {
      return "💀 Éliminé";
    }
    if (ordreMort === 1) {
      return "💀 1er éliminé";
    }
    return `💀 ${ordreMort}e éliminé`;
  }

  formaterRang(rang) {
    if (rang === 1) return "🥇 1er";
    if (rang === 2) return "🥈 2e";
    if (rang === 3) return "🥉 3e";
    return `${rang}e`;
  }
}