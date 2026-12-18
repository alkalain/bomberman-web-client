export async function fetchLeaderboard() {
  const response = await fetch("/api/leaderboard");
  if (!response.ok) {
    throw new Error("Impossible de charger le classement");
  }
  return response.json();
}