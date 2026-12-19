"""허공에 던진 막대가 '수평'인 경우와 '수직'인 경우의 비율 시뮬레이션.

모형
----
막대의 방향은 단위벡터 u (부호 무관, u 와 -u 는 같은 막대) 로 나타낸다.
수직축 z 와 막대가 이루는 각을 theta (0 <= theta <= pi) 라 하고,

    수직 : theta < delta  또는  theta > pi - delta      (|u_z| > cos delta)
    수평 : |theta - pi/2| < delta                       (|u_z| < sin delta)

로 정한다. delta 는 허용 오차각이다.

두 가지 방식으로 방향을 뽑는다.

(A) 등방 표본: 3차원 표준정규벡터를 정규화하면 구면 위 균등분포가 된다.
(B) 회전 동역학 표본: 공중의 막대(가는 대칭 막대)는 중력 토크가 없으므로
    각운동량 L 이 보존되고, L 에 수직인 축의 회전 성분만 있다고 보면
    막대 축은 L 에 수직인 평면 위를 등속으로 돈다. L 의 방향을 등방으로,
    관측 시각(회전 위상)을 균등으로 뽑는다.
    -- L 이 등방이 아니면(예: 손목 스냅으로 L 이 거의 수평) 결과가 달라진다.
       이를 보기 위해 L 의 방향 분포를 바꿀 수 있게 하였다.

해석값
------
등방이면 u_z = cos theta 가 [-1, 1] 에서 균등분포(아르키메데스의 모자상자 정리)이므로
    P(수직) = 1 - cos delta,  P(수평) = sin delta,
    수평/수직 = sin delta / (1 - cos delta) = cot(delta/2) ~ 2/delta.
2차원(평면 안에서만 도는 막대)에서는 두 확률이 모두 2 delta/pi 로 같아 비율은 1 이다.
"""

from __future__ import annotations

import argparse

import numpy as np


# ---------------------------------------------------------------- 표본 추출
def sample_isotropic(n: int, rng: np.random.Generator) -> np.ndarray:
    """(A) 구면 위 균등분포를 따르는 단위벡터 n 개, 모양 (n, 3)."""
    v = rng.standard_normal((n, 3))
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def sample_tumbling(n: int, rng: np.random.Generator, L_tilt: float | None = None) -> np.ndarray:
    """(B) 회전하는 막대를 임의 시각에 본 방향.

    L_tilt 가 None 이면 각운동량 방향 L 을 등방으로 뽑는다.
    L_tilt = a (라디안) 이면 L 이 수평면에서 위아래로 최대 a 만큼만 기울도록
    (L_z = sin(b), b ~ U(-a, a)) 제한한다. a = 0 이면 L 이 수평, 즉 막대가
    연직면 안에서 '공중제비'를 도는 경우이다.
    """
    if L_tilt is None:
        L = sample_isotropic(n, rng)
    else:
        b = rng.uniform(-L_tilt, L_tilt, n)
        az = rng.uniform(0.0, 2 * np.pi, n)
        L = np.stack([np.cos(b) * np.cos(az), np.cos(b) * np.sin(az), np.sin(b)], axis=1)

    # L 에 수직인 정규직교기저 e1, e2
    helper = np.where(np.abs(L[:, [2]]) < 0.9, [[0.0, 0.0, 1.0]], [[1.0, 0.0, 0.0]])
    e1 = np.cross(L, helper)
    e1 /= np.linalg.norm(e1, axis=1, keepdims=True)
    e2 = np.cross(L, e1)

    phi = rng.uniform(0.0, 2 * np.pi, (n, 1))  # 관측 시각의 회전 위상
    return np.cos(phi) * e1 + np.sin(phi) * e2


def sample_planar(n: int, rng: np.random.Generator) -> np.ndarray:
    """2차원 비교용: 연직면 (x, z) 안에서만 균등하게 도는 막대."""
    phi = rng.uniform(0.0, 2 * np.pi, n)
    return np.stack([np.cos(phi), np.zeros(n), np.sin(phi)], axis=1)


# ---------------------------------------------------------------- 분류
def classify(u: np.ndarray, delta: float) -> tuple[float, float]:
    """(수평 비율, 수직 비율)."""
    uz = np.abs(u[:, 2])
    horizontal = np.mean(uz < np.sin(delta))
    vertical = np.mean(uz > np.cos(delta))
    return float(horizontal), float(vertical)


def binom_se(p: float, n: int) -> float:
    return float(np.sqrt(p * (1 - p) / n))


# ---------------------------------------------------------------- 실행
def report(name: str, u: np.ndarray, deltas_deg: list[float], theory) -> None:
    n = len(u)
    print(f"\n[{name}]  n = {n:,}")
    print(f"{'delta':>6} | {'P(수평)':>17} | {'P(수직)':>17} | {'수평/수직':>9} | {'이론 비율':>9}")
    print("-" * 74)
    for d_deg in deltas_deg:
        d = np.radians(d_deg)
        ph, pv = classify(u, d)
        ratio = ph / pv if pv > 0 else float("inf")
        th = theory(d) if theory else float("nan")
        print(
            f"{d_deg:5.1f}° | {ph:.5f} ± {binom_se(ph, n):.5f} | {pv:.5f} ± {binom_se(pv, n):.5f}"
            f" | {ratio:9.3f} | {th:9.3f}"
        )


def plot(u_iso: np.ndarray, u_planar: np.ndarray, out: str) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(1, 2, figsize=(11, 4.2))

    # 고도각 alpha = 수평면과 이루는 각 (0 = 수평, 90 = 수직)
    bins = np.linspace(0, 90, 46)
    a = np.linspace(0, np.pi / 2, 400)
    for uu, label, pdf, c in [
        (u_iso, "3D isotropic", np.cos(a), "C0"),
        (u_planar, "2D (vertical plane)", np.full_like(a, 2 / np.pi), "C1"),
    ]:
        alpha = np.degrees(np.arcsin(np.abs(uu[:, 2])))
        axes[0].hist(alpha, bins=bins, density=True, alpha=0.45, color=c, label=f"{label} (sim)")
        axes[0].plot(np.degrees(a), pdf * np.pi / 180, color=c, lw=2, label=f"{label} (theory)")
    axes[0].set_xlabel("elevation angle of rod  [deg]   (0 = horizontal, 90 = vertical)")
    axes[0].set_ylabel("density  [1/deg]")
    axes[0].set_title("Distribution of rod elevation")
    axes[0].legend(fontsize=8)

    d_deg = np.linspace(0.5, 45, 90)
    sim = []
    for dd in d_deg:
        ph, pv = classify(u_iso, np.radians(dd))
        sim.append(ph / pv)
    d = np.radians(d_deg)
    axes[1].plot(d_deg, sim, ".", ms=4, label="simulation (3D)")
    axes[1].plot(d_deg, 1 / np.tan(d / 2), lw=2, label=r"$\cot(\delta/2)$")
    axes[1].plot(d_deg, 2 / d, "--", lw=1, label=r"$2/\delta$")
    axes[1].axhline(1, color="0.4", ls=":", lw=1.5, label="2D: ratio = 1")
    axes[1].set_yscale("log")
    axes[1].set_xlabel(r"tolerance $\delta$ [deg]")
    axes[1].set_ylabel("P(horizontal) / P(vertical)")
    axes[1].set_title("Horizontal-to-vertical ratio")
    axes[1].legend(fontsize=8)

    fig.tight_layout()
    fig.savefig(out, dpi=150)
    print(f"\n그림 저장: {out}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("-n", type=int, default=2_000_000, help="던지는 횟수")
    ap.add_argument("--seed", type=int, default=12345)
    ap.add_argument("--deltas", type=float, nargs="+", default=[1, 2, 5, 10, 15, 30])
    ap.add_argument("--plot", default=None, help="그림 파일 경로 (예: rod.png)")
    args = ap.parse_args()

    rng = np.random.default_rng(args.seed)
    cot_half = lambda d: 1 / np.tan(d / 2)

    u_iso = sample_isotropic(args.n, rng)
    report("A. 등방 표본 (3D)", u_iso, args.deltas, cot_half)

    u_tum = sample_tumbling(args.n, rng)
    report("B. 회전 동역학, L 등방", u_tum, args.deltas, cot_half)

    u_flip = sample_tumbling(args.n, rng, L_tilt=np.radians(20))
    report("B'. 회전 동역학, L 이 수평 ±20° 안 (공중제비형)", u_flip, args.deltas, None)

    u_pl = sample_planar(args.n, rng)
    report("C. 2D 비교 (연직면 안에서만 회전)", u_pl, args.deltas, lambda d: 1.0)

    if args.plot:
        plot(u_iso, u_pl, args.plot)


if __name__ == "__main__":
    main()
