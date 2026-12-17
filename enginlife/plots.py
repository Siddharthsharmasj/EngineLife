"""Generate figures from experiment CSVs without training again."""
from pathlib import Path
import argparse
import numpy as np
import pandas as pd
import matplotlib
if __name__ == "__main__":
    matplotlib.use("Agg")
import matplotlib.pyplot as plt

METHODS = ["Global", "Adaptive"]
GROUPS = ["0-30", "31-60", "61-100", ">100"]
COLORS = {"Global": "#363a3f", "Adaptive":"#27658b", "Linear Ridge":"#4c7192","Polynomial Ridge":"#b26c3e"}

def save(fig, out, name):
    fig.tight_layout()
    for ext in ("png","pdf"):
        fig.savefig(out/f"{name}.{ext}", dpi=220, bbox_inches="tight")
    plt.close(fig)

def generate(root, out):
    out.mkdir(parents=True,exist_ok=True)
    plt.rcParams.update({"axes.spines.top":False,"axes.spines.right":False,"font.size":10,
        "axes.grid":True,"axes.axisbelow":True,"grid.alpha":.2})
    r = pd.read_csv(root/"repeated_engine_validation/split_results.csv")
    g = pd.read_csv(root/"repeated_engine_validation/rul_range_results.csv")
    fig, (a,b) = plt.subplots(1,2,figsize=(10,4))
    for i,model in enumerate(["Linear Ridge","Polynomial Ridge"]):
        v = r[r.model==model].MAE
        a.bar(i,v.mean(),color=COLORS[model],alpha=.8,width=.55)
        a.scatter(i+np.linspace(-.12,.12,len(v)),v,c="black",s=18)
        b.bar(np.arange(4)+(i-.5)*.36,g[g.model==model].set_index("RUL_group").reindex(GROUPS).bias,
              width=.36,color=COLORS[model],label=model)
    a.set_xticks([0,1],["Linear","Polynomial"]); a.set_ylabel("MAE (cycles)")
    a.set_title("Five engine-level splits")
    b.set_xticks(range(4),GROUPS); b.axhline(0,color="black",lw=.8); b.set_ylabel("Mean prediction bias (cycles)")
    b.set_xlabel("Actual RUL (cycles)"); b.legend(fontsize=8)
    save(fig,out,"01_point_prediction")

    s = pd.read_csv(root/"controlled_conformal/split_results.csv")
    g = pd.read_csv(root/"controlled_conformal/coverage_by_rul_range.csv")
    p = pd.read_csv(root/"controlled_conformal/evaluation_predictions.csv")
    fig, axes = plt.subplots(1,2,figsize=(10,4))
    for i,method in enumerate(METHODS):
        v=g[g.method==method].set_index("RUL_group").reindex(GROUPS)
        for ax,col,factor in [(axes[0],"coverage",100),(axes[1],"mean_width",1)]:
            bars=ax.bar(np.arange(4)+(i-.5)*.36,v[col]*factor,width=.36,color=COLORS[method],label=method)
            ax.bar_label(bars,fmt="%.1f",fontsize=8,padding=2)
    labels=[f"{x}\n(n={n})" for x,n in zip(GROUPS,g[g.method=="Global"].set_index("RUL_group").reindex(GROUPS).observations)]
    axes[0].axhline(90,color="black",ls="--",lw=1,label="90% nominal")
    axes[0].set_ylim(0,108); axes[0].set_ylabel("Coverage (%)"); axes[0].legend(fontsize=8,loc="lower right")
    axes[1].set_ylim(0,180); axes[1].set_ylabel("Mean interval width (cycles)")
    for ax in axes:
        ax.set_xticks(range(4),labels); ax.set_xlabel("Actual RUL (cycles)")
    fig.suptitle("Coverage and width by RUL group (pooled split observations)")
    save(fig,out,"02_group_calibration")

    fig,(a,b)=plt.subplots(1,2,figsize=(10,4))
    seeds=sorted(s.seed.unique())
    for method in METHODS:
        d=s[s.method==method].set_index("seed").reindex(seeds)
        a.plot(seeds,100*d.coverage,"o-",color=COLORS[method],label=method)
        b.plot(seeds,d.mean_interval_score,"o-",color=COLORS[method],label=method)
    a.axhline(90,ls="--",color="black",lw=1); a.set_ylim(65,100); a.set_ylabel("Coverage (%)")
    b.set_ylabel("Interval score (cycles; lower is better)")
    for ax in (a,b): ax.set_xlabel("Split seed"); ax.set_xticks(seeds); ax.legend(fontsize=8)
    save(fig,out,"03_split_sensitivity")

    fig,axes=plt.subplots(2,1,figsize=(10,7),sharex=True,sharey=True)
    display_seed=min(seeds)
    for ax,method in zip(axes,METHODS):
        d=p[(p.seed==display_seed)&(p.method==method)].sort_values(["actual_RUL","engine_id"]).reset_index(drop=True)
        x=np.arange(len(d)); ok=d.covered.to_numpy(dtype=bool)
        ax.vlines(x[ok],d.lower[ok],d.upper[ok],color=COLORS[method],alpha=.6,label="Covered interval")
        ax.vlines(x[~ok],d.lower[~ok],d.upper[~ok],color="firebrick",label="Missed interval")
        ax.scatter(x,d.actual_RUL,color="black",s=12,label="Actual RUL",zorder=3)
        ax.scatter(x,d.predicted_RUL,color=COLORS[method],marker="x",s=22,label="Prediction",zorder=3)
        ax.set_title(f"{method}: {ok.mean():.2%} coverage (seed {display_seed})")
        ax.set_ylabel("RUL (cycles)"); ax.legend(fontsize=8,loc="upper left")
    axes[-1].set_xlabel("Evaluation observation sorted by actual RUL")
    save(fig,out,"04_individual_intervals")

if __name__ == "__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--results",type=Path,default=Path("experiments"))
    ap.add_argument("--output",type=Path,default=Path("figures"))
    args=ap.parse_args()
    generate(args.results,args.output)
