# EngineLife

[Live research website](https://enginelife-research.netlify.app/) · [Website source](website/) · [AI use record](website/AI-NOTES.md)

**A probability-focused study of prediction intervals for simulated turbofan engine remaining useful life (RUL).**

EngineLife asks whether adapting an uncertainty interval to the predicted remaining life of an engine can make that interval more informative without losing coverage in particular RUL ranges. It uses NASA's C-MAPSS FD002 run-to-failure simulation data, a degree-2 Ridge regression model implemented with NumPy, and split conformal prediction.

This is a research project on simulation data, not a tool for aircraft maintenance or safety decisions.

## Results

In five engine-level 80/20 validation splits, Polynomial Ridge reduced mean absolute error from **31.07 to 28.98 cycles** (6.73%). The final controlled experiment used a separate 60/20/20 fitting/calibration/evaluation protocol. Both conformal methods were evaluated on exactly the same predictions.

| Metric (five-split mean) | Global | Adaptive |
| --- | ---: | ---: |
| MAE (cycles) | 31.86 | 31.86 |
| RMSE (cycles) | 41.60 | 41.60 |
| Empirical coverage (90% nominal) | 86.15% | 86.92% |
| Mean interval width (cycles) | 120.19 | 115.45 |
| Mean interval score (cycles; lower is better) | 171.03 | 154.83 |

Adaptive intervals had a 9.47% lower mean interval score but covered only 33 of 46 pooled observations in the 31–60 cycle group, compared with 40 of 46 for global intervals. The overall mean hides this loss of subgroup reliability.

![Coverage and interval width by observed remaining useful life](figures/02_group_calibration.png)

The points in this figure are pooled across five overlapping splits, not 260 independent engine samples. Actual RUL is used to form diagnostic subgroups only; it is not available to the predictor.

**Research report:** [EngineLife_Research_Report.pdf](docs/EngineLife_Research_Report.pdf)

## Reproduce the experiments

### 1. Dataset

Obtain `CMAPSSData.zip` from NASA's [PCoE Turbofan Engine Degradation Simulation dataset](https://doi.org/10.5281/zenodo.15346912) and place it in `data/raw/`. If you already have the archive from the original EngineLife work, reuse it directly without extracting it.

The script expects `train_FD002.txt` (53,759 rows, 260 engines) and `test_FD002.txt` (33,991 rows, 259 engines) at the ZIP root. It reads the latter only to sample observed cutoff cycles. The official `RUL_FD002.txt` label file is not opened. Raw data is intentionally excluded from this repository.

### 2. Setup (Windows PowerShell)

From the repository root, use Python 3.12 (the verification run used Python 3.12.16):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

If you prefer an existing equivalent environment, use its Python executable instead of the paths above.

### 3. Run the final analysis

```powershell
.\.venv\Scripts\python.exe -m enginlife.experiment
.\.venv\Scripts\python.exe -m enginlife.plots
```

For macOS/Linux, create a virtual environment with `python3 -m venv .venv` and replace the executable with `.venv/bin/python`. The commands accept custom paths; run either module with `--help` for options.

The first command recreates the engine-level validation and controlled conformal CSVs in `experiments/`, including the exact partitions, calibration scores, prediction intervals and a dataset hash. The second generates the four figures in `figures/`. Both reproduced numerical summaries and publication figures are included so the results can be inspected without running training.

You can also open [notebooks/EngineLife.ipynb](notebooks/EngineLife.ipynb) using Jupyter in the same Python environment. The notebook is a clean research walkthrough of the final pipeline. It uses the same experiment functions rather than maintaining competing copies of the model.

## Method

- The target for engine i at cycle t is its final training cycle minus t.
- Point predictors: three settings and 21 sensor measurements; neither engine ID nor cycle is a regression feature.
- Ridge: degree 2, regularization 0.01, standardized original features, expanded features and target; all fitted on fitting data only. Negative predictions are clipped to zero.
- Calibration: one pseudo-truncated observation per engine, randomly sampled from before-failure cycles using the empirical test last-cycle distribution.
- Conformal scores: absolute residual for global intervals; absolute residual divided by predicted RUL + 10 for adaptive intervals. Both use the finite-sample 90% quantile, the 48th of 52 calibration scores.
- Metrics: MAE, RMSE, prediction bias, empirical coverage, mean interval width, and the interval score.

See [experiment history and limitations](docs/experiment_notes.md) for the development path, the reason the original adaptive comparison was corrected, and the limits of the conclusions.

## Repository contents

```text
enginlife/      # data loading, Ridge fitting, calibration, evaluation, plots
notebooks/      # clean research walkthrough
tests/          # polynomial, quantile, standardization and interval-score checks
data/raw/       # locally supplied CMAPSSData.zip (ignored by Git)
experiments/    # reproduced results, calibration records, partition IDs
figures/        # PNG and PDF plots
docs/           # final research report and experimental context
website/        # interactive React/TypeScript research website
```

## References

1. NASA, *PCoE Turbofan Engine Degradation Simulation*, 2008. https://doi.org/10.5281/zenodo.15346912
2. A. N. Angelopoulos and S. Bates, *A Gentle Introduction to Conformal Prediction and Distribution-Free Uncertainty Quantification*, 2021. https://arxiv.org/abs/2107.07511
3. T. Gneiting and A. E. Raftery, *Strictly Proper Scoring Rules, Prediction, and Estimation*, JASA, 2007. https://doi.org/10.1198/016214506000001437

## Interactive website

The website visualizes saved experimental predictions, not live inference. From the repository root, run:

```sh
cd website
npm ci
npm run check
node tools/verify-results.mjs
npm run dev
```

For Netlify, set the base directory to `website`, build command to `npm run build`, and publish directory to `dist` (relative to the base). GitHub Pages is optional; the included workflow is manually triggered. See [website documentation](website/README.md).

## Attribution and licensing

See [sources](website/SOURCES.md) and [AI use record](website/AI-NOTES.md). No project license has been selected; no license is granted by this README. Raw NASA data is not redistributed.
