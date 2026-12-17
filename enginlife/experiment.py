"""Reproduce the final, fixed EngineLife experiments; no official test RUL labels."""
from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations
from pathlib import Path
from zipfile import ZipFile
import argparse
import hashlib
import json
import math
import platform

import numpy as np
import pandas as pd

FEATURES = [f"setting_{i}" for i in range(1, 4)] + [f"sensor_{i}" for i in range(1, 22)]
COLUMNS = ["engine_id", "cycle"] + FEATURES
RUL_GROUPS = ["0-30", "31-60", "61-100", ">100"]
CONFORMAL_SEEDS = (101, 202, 303, 404, 505)
REGRESSION_SEEDS = (11, 22, 33, 44, 55)
RIDGE_ALPHA = 0.01
COVERAGE = 0.90
SCALE_CONSTANT = 10.0


def load_fd002(archive: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Read train/test observations only. RUL_FD002.txt is never opened."""
    def read(name):
        with ZipFile(archive) as z, z.open(name) as f:
            raw = pd.read_csv(f, sep=r"\s+", header=None)
        if raw.shape[1] != len(COLUMNS):
            raise ValueError(f"{name}: expected 26 columns, got {raw.shape[1]}")
        raw.columns = COLUMNS
        if not np.isfinite(raw.to_numpy(dtype=float)).all():
            raise ValueError(f"{name}: nonfinite values")
        for _, rows in raw.groupby("engine_id", sort=False):
            cycles = np.sort(rows["cycle"].to_numpy())
            if not np.array_equal(cycles, np.arange(1, len(cycles) + 1)):
                raise ValueError(f"{name}: invalid cycle sequence")
        return raw
    train, test = read("train_FD002.txt"), read("test_FD002.txt")
    expected = [(53759, 260), (33991, 259)]
    for data, (rows, engines) in zip((train, test), expected):
        if len(data) != rows or data["engine_id"].nunique() != engines:
            raise ValueError("Expected canonical FD002 row/engine counts")
    train["RUL"] = train.groupby("engine_id")["cycle"].transform("max") - train["cycle"]
    return train, test


def polynomial_features(X: np.ndarray) -> np.ndarray:
    """Original features, squares, then i<j interactions (v0.8/v1.0 order)."""
    return np.column_stack([X, X**2] + [
        (X[:, i] * X[:, j]).reshape(-1, 1)
        for i, j in combinations(range(X.shape[1]), 2)
    ])


def standardizer(X):
    mean, std = X.mean(axis=0), X.std(axis=0)
    std[std == 0] = 1.0
    return mean, std


@dataclass
class RidgeRUL:
    degree: int = 2
    alpha: float = RIDGE_ALPHA

    def fit(self, data: pd.DataFrame):
        X = data[FEATURES].to_numpy(dtype=float)
        y = data["RUL"].to_numpy(dtype=float)
        self.x_mean, self.x_std = standardizer(X)
        self.y_mean, self.y_std = y.mean(), y.std()
        if self.y_std == 0:
            raise ValueError("RUL target is constant")
        X = (X - self.x_mean) / self.x_std
        if self.degree == 2:
            P = polynomial_features(X)
            self.p_mean, self.p_std = standardizer(P)
            X = (P - self.p_mean) / self.p_std
        elif self.degree != 1:
            raise ValueError("Only degrees 1 and 2 are supported")
        X = np.column_stack([np.ones(len(X)), X])
        penalty = np.eye(X.shape[1]) * self.alpha
        penalty[0, 0] = 0
        self.coef = np.linalg.solve(X.T @ X + penalty, X.T @ ((y - self.y_mean) / self.y_std))
        return self

    def predict(self, data):
        X = (data[FEATURES].to_numpy(dtype=float) - self.x_mean) / self.x_std
        if self.degree == 2:
            X = (polynomial_features(X) - self.p_mean) / self.p_std
        X = np.column_stack([np.ones(len(X)), X])
        return np.maximum((X @ self.coef) * self.y_std + self.y_mean, 0)


def pseudo_observations(train, ids, cutoffs, rng):
    """One before-failure row per engine, in the supplied engine order."""
    rows = []
    for i in ids:
        engine = train[train["engine_id"] == i]
        lifetime = int(engine["cycle"].max())
        eligible = cutoffs[cutoffs < lifetime]
        if not len(eligible):
            raise ValueError(f"No eligible cutoff for engine {i}")
        cutoff = int(rng.choice(eligible))
        rows.append(engine[engine["cycle"] == cutoff].iloc[0])
    return pd.DataFrame(rows).reset_index(drop=True)


def conformal_quantile(scores, coverage=COVERAGE):
    scores = np.asarray(scores, dtype=float)
    if not len(scores) or not np.isfinite(scores).all() or not 0 < coverage < 1:
        raise ValueError("Invalid scores or coverage")
    k = math.ceil((len(scores) + 1) * coverage)
    return np.inf if k > len(scores) else np.sort(scores)[k - 1]


def point_metrics(actual, pred):
    error = pred - actual
    return dict(MAE=np.abs(error).mean(), RMSE=np.sqrt(np.mean(error**2)), bias=error.mean())


def group_rul(df):
    return pd.cut(df["actual_RUL"], bins=[-np.inf, 30, 60, 100, np.inf], labels=RUL_GROUPS)


def interval_metrics(y, lo, hi):
    covered = (y >= lo) & (y <= hi)
    width = hi - lo
    score = width + (2 / (1 - COVERAGE)) * (np.maximum(lo - y, 0) + np.maximum(y - hi, 0))
    return covered, width, score


def run_regression(train, test, output):
    output.mkdir(parents=True, exist_ok=True)
    ids = np.sort(train.engine_id.unique())
    cutoffs = test.groupby("engine_id").cycle.max().to_numpy()
    metrics, records = [], []
    for seed in REGRESSION_SEEDS:
        rng = np.random.default_rng(seed)
        shuffled = rng.permutation(ids)
        n_val = int(round(.20 * len(ids)))
        val_ids, fit_ids = shuffled[:n_val], shuffled[n_val:]
        val = pseudo_observations(train, val_ids, cutoffs, rng)
        fit = train[train.engine_id.isin(fit_ids)]
        y = val.RUL.to_numpy(dtype=float)
        for name, degree in [("Linear Ridge", 1), ("Polynomial Ridge", 2)]:
            pred = RidgeRUL(degree=degree).fit(fit).predict(val)
            metrics.append(dict(seed=seed, model=name, **point_metrics(y, pred)))
            records.append(pd.DataFrame(dict(seed=seed, model=name, engine_id=val.engine_id.astype(int),
                                            cycle=val.cycle.astype(int), actual_RUL=y, predicted_RUL=pred,
                                            error=pred-y)))
        print(f"Regression seed {seed}: complete", flush=True)
    splits = pd.DataFrame(metrics)
    predictions = pd.concat(records, ignore_index=True)
    predictions["RUL_group"] = group_rul(predictions)
    predictions["absolute_error"] = predictions["error"].abs()
    summary = splits.groupby("model").agg(mean_MAE=("MAE","mean"), std_MAE=("MAE","std"),
        mean_RMSE=("RMSE","mean"), std_RMSE=("RMSE","std"), mean_bias=("bias","mean"))
    groups = predictions.groupby(["model","RUL_group"], observed=True).agg(
        observations=("error","size"), MAE=("absolute_error","mean"), bias=("error","mean")).reset_index()
    splits.to_csv(output/"split_results.csv", index=False)
    predictions.to_csv(output/"validation_predictions.csv", index=False)
    summary.to_csv(output/"model_summary.csv")
    groups.to_csv(output/"rul_range_results.csv", index=False)
    return summary


def run_conformal(train, test, output):
    output.mkdir(parents=True, exist_ok=True)
    ids = np.sort(train.engine_id.unique())
    cutoffs = test.groupby("engine_id").cycle.max().to_numpy()
    metrics, records, calibration, memberships = [], [], [], []
    for seed in CONFORMAL_SEEDS:
        rng = np.random.default_rng(seed)
        shuffled = rng.permutation(ids)
        n_fit, n_cal = int(.60*len(ids)), int(.20*len(ids))
        fit_ids, cal_ids, eval_ids = shuffled[:n_fit], shuffled[n_fit:n_fit+n_cal], shuffled[n_fit+n_cal:]
        assert len(set(fit_ids) | set(cal_ids) | set(eval_ids)) == len(ids)
        for role, members in [("fit",fit_ids),("calibration",cal_ids),("evaluation",eval_ids)]:
            memberships.extend(dict(seed=seed, role=role, engine_id=int(i)) for i in members)
        fit = train[train.engine_id.isin(fit_ids)]
        cal = pseudo_observations(train, cal_ids, cutoffs, rng)
        ev = pseudo_observations(train, eval_ids, cutoffs, rng)
        model = RidgeRUL().fit(fit)
        pc, pe = model.predict(cal), model.predict(ev)
        yc, ye = cal.RUL.to_numpy(dtype=float), ev.RUL.to_numpy(dtype=float)
        scores = np.abs(yc-pc)
        adaptive_scores = scores/(pc+SCALE_CONSTANT)
        qg, qa = conformal_quantile(scores), conformal_quantile(adaptive_scores)
        calibration.append(pd.DataFrame(dict(seed=seed,engine_id=cal.engine_id.astype(int),cycle=cal.cycle.astype(int),
            actual_RUL=yc,predicted_RUL=pc,global_score=scores,adaptive_score=adaptive_scores)))
        for method, q, radius in [("Global",qg,np.full(len(ye),qg)),("Adaptive",qa,qa*(pe+SCALE_CONSTANT))]:
            lo, hi = np.maximum(0,pe-radius), pe+radius
            covered, width, score = interval_metrics(ye, lo, hi)
            metrics.append(dict(seed=seed,method=method,**point_metrics(ye,pe), coverage=covered.mean(),
                covered_count=int(covered.sum()),mean_width=width.mean(),mean_interval_score=score.mean(), calibration_quantile=q))
            records.append(pd.DataFrame(dict(seed=seed,method=method,engine_id=ev.engine_id.astype(int),cycle=ev.cycle.astype(int),
                actual_RUL=ye,predicted_RUL=pe,error=pe-ye,lower=lo,upper=hi,covered=covered,interval_width=width,interval_score=score)))
        print(f"Conformal seed {seed}: complete", flush=True)
    splits = pd.DataFrame(metrics)
    predictions = pd.concat(records, ignore_index=True)
    cols = ["seed","engine_id","cycle","actual_RUL","predicted_RUL"]
    pd.testing.assert_frame_equal(
        predictions[predictions.method=="Global"][cols].reset_index(drop=True),
        predictions[predictions.method=="Adaptive"][cols].reset_index(drop=True))
    predictions["RUL_group"] = group_rul(predictions)
    summary = splits.groupby("method")[["MAE","RMSE","bias","coverage","mean_width","mean_interval_score"]].agg(["mean","std"])
    groups = predictions.groupby(["method","RUL_group"], observed=True).agg(
        observations=("covered","size"),covered_count=("covered","sum"),coverage=("covered","mean"),
        mean_width=("interval_width","mean"),interval_score=("interval_score","mean")).reset_index()
    splits.to_csv(output/"split_results.csv", index=False)
    predictions.to_csv(output/"evaluation_predictions.csv", index=False)
    pd.concat(calibration, ignore_index=True).to_csv(output/"calibration_predictions.csv", index=False)
    pd.DataFrame(memberships).to_csv(output/"engine_partitions.csv", index=False)
    summary.to_csv(output/"summary.csv")
    groups.to_csv(output/"coverage_by_rul_range.csv", index=False)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/raw/CMAPSSData.zip"))
    parser.add_argument("--output", type=Path, default=Path("experiments"))
    parser.add_argument("--mode", choices=["all","regression","conformal"], default="all")
    args = parser.parse_args()
    train, test = load_fd002(args.data)
    args.output.mkdir(parents=True, exist_ok=True)
    provenance = dict(dataset_sha256=hashlib.sha256(args.data.read_bytes()).hexdigest(),
                      python=platform.python_version(), numpy=np.__version__, pandas=pd.__version__,
                      ridge_alpha=RIDGE_ALPHA, coverage=COVERAGE, scale_constant=SCALE_CONSTANT,
                      regression_seeds=REGRESSION_SEEDS, conformal_seeds=CONFORMAL_SEEDS,
                      official_test_RUL_labels_used=False)
    (args.output/"run_config.json").write_text(json.dumps(provenance,indent=2)+"\n")
    if args.mode in ("all","regression"):
        print(run_regression(train, test, args.output/"repeated_engine_validation").to_string())
    if args.mode in ("all","conformal"):
        print(run_conformal(train, test, args.output/"controlled_conformal").to_string())

if __name__ == "__main__":
    main()
