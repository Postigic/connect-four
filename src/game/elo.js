export function calculateEloChange(userElo, botElo, status) {
    const K = 32;
    const S = status === "won" ? 1 : status === "draw" ? 0.5 : 0;
    const E = 1 / (1 + 10 ** ((botElo - userElo) / 400));
    return Math.round(K * (S - E));
}
