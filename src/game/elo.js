export function calculateEloChange(userElo, judgeElo, status) {
    const K = 32;
    const S = status === "won" ? 1 : status === "draw" ? 0.5 : 0;
    const E = 1 / (1 + 10 ** ((judgeElo - userElo) / 400));
    return Math.round(K * (S - E));
}
