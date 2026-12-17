<div align="center">

# E N G I N E L I F E

### How much can we trust a prediction of engine failure?

**Probabilistic prognostics · Turbofan degradation · Conformal prediction**

[![Research checks](https://github.com/Siddharthsharmasj/EngineLife/actions/workflows/ci.yml/badge.svg)](https://github.com/Siddharthsharmasj/EngineLife/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue)
![Dataset](https://img.shields.io/badge/Dataset-NASA%20C--MAPSS-243b53)

[**Explore the interactive research website ↗**](https://enginelife-research.netlify.app/) · [Research report](docs/EngineLife_Research_Report.pdf) · [Notebook](notebooks/EngineLife.ipynb)

*Final project for Stanford PAI · December 2026*

<img src="website/app/cutaway.jpg" alt="Turbofan engine cutaway" width="720" />

<sub>Aircraft engine illustration — attribution in <a href="website/SOURCES.md">image sources</a>.</sub>

</div>

---

## 01 / The problem

Predicting when an engine will fail is only half the problem. Knowing how uncertain that prediction is matters just as much.

A remaining useful life (RUL) estimate of 50 cycles says little about the range of plausible outcomes. EngineLife investigates how probability-based prediction intervals can communicate that uncertainty using simulated turbofan degradation data.

**Research question:** Can adaptive conformal prediction improve interval efficiency without concealing unreliable coverage in specific remaining-life regimes?

This is a study of simulated engines, not a certified aircraft maintenance or safety system.

## 02 / What the experiments reveal

<div align="center">
<table><tr><td align="center"><h2>6.73%</h2>Lower point-prediction MAE</td><td align="center"><h2>9.47%</h2>Lower interval score</td><td align="center"><h2>86.92%</h2>Adaptive empirical coverage</td></tr></table>
</div>

The point-prediction improvement compares polynomial and linear Ridge across five 80/20 engine-level splits. The interval comparison is a separate controlled experiment using identical point predictions and 60/20/20 partitions.

| Controlled experiment (five-split mean) | Global | Adaptive |
|:--|--:|--:|
| MAE (cycles) | 31.86 | 31.86 |
| RMSE (cycles) | 41.60 | 41.60 |
| Empirical coverage (nominal 90%) | 86.15% | 86.92% |
| Mean interval width (cycles) | 120.19 | **115.45** |
| Mean interval score (lower is better) | 171.03 | **154.83** |

### The trade-off hidden by averages

<img src="figures/02_group_calibration.png" alt="Global and adaptive interval coverage and width by actual RUL range" width="850" />

Adaptive intervals improve average efficiency, yet in the 31–60 cycle group they cover only **33 of 46** pooled observations, compared with **40 of 46** for global intervals. Neither method reaches the nominal 90% empirical coverage overall.

The result illustrates why marginal uncertainty metrics alone are insufficient to establish reliability near failure. These subgroups are diagnostic, based on actual RUL, and the repeated splits overlap; pooled observations are not independent engines.

## 03 / Experimental architecture

```mermaid
flowchart TD
    A[NASA C-MAPSS FD002] --> B[Engine-level partition]
    B --> C[60% fitting]
    B --> D[20% calibration]
    B --> E[20% evaluation]
    C --> F[Polynomial Ridge]
    F --> G[Calibration residuals]
    D --> G
    G --> H[Global conformal]
    G --> I[Adaptive conformal]
    H --> J[Paired interval evaluation]
    I --> J
    E --> J
    F --> J
    J --> K[Coverage, width, interval score]
```

FD002 contains 53,759 training observations from 260 engines, three operating settings and 21 sensor measurements. Engine IDs and cycle numbers are excluded from the regression features. Standardization is fitted only on fitting data. Calibration and evaluation use one pseudo-truncated observation per engine, with cutoffs sampled using the empirical test last-cycle distribution.

### Probability model

The target for engine $i$ at cycle $t$ is

$$y_{i,t}=T_i-t$$

where $T_i$ is the final observed training cycle. A degree-2 polynomial Ridge model (regularization 0.01) produces nonnegative point predictions $\\hat y$.

For calibration observations, compare two nonconformity scores:

$$s_{\\mathrm{global}}=|y-\\hat y|,\\qquad s_{\\mathrm{adaptive}}=\\frac{|y-\\hat y|}{\\hat y+10}$$

With $n=52$ calibration engines and $\\alpha=0.1$, each method uses its own order statistic:

$$k=\\lceil(n+1)(1-\\alpha)\\rceil=48$$

The respective radii are $q_g$ and $q_a(\\hat y+10)$, where $q_g$ and $q_a$ are the calibrated score quantiles. Prediction intervals are centered on the same point estimate, with lower endpoints clipped at zero.

Split conformal prediction provides marginal coverage under exchangeability assumptions; it does not guarantee coverage conditional on actual RUL or exact empirical coverage in every finite evaluation split.

<img src="figures/04_individual_intervals.png" alt="Individual engine prediction intervals" width="850" />

## 04 / Reproduce the research

**Requirements:** Python 3.12 and the NASA C-MAPSS archive. Obtain `CMAPSSData.zip` from the [dataset record](https://doi.org/10.5281/zenodo.15346912) and place it in `data/raw/` without extracting it. The script expects `train_FD002.txt` and `test_FD002.txt` at the ZIP root. Raw data is not redistributed.

```powershell
git clone https://github.com/Siddharthsharmasj/EngineLife.git
cd EngineLife
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m enginlife.experiment
.\.venv\Scripts\python.exe -m enginlife.plots
```

On macOS/Linux, use `python3 -m venv .venv` and `.venv/bin/python` in place of the Windows executable. Both experiment modules support `--help` for custom paths.

The pipeline exports partition IDs, calibration scores, predictions, interval metrics and a dataset hash. Saved outputs are available without rerunning the experiments.

| Research artifact | Location |
|:--|:--|
| Mathematical implementation | [`enginlife/`](enginlife/) |
| Notebook walkthrough | [`notebooks/`](notebooks/) |
| Controlled conformal results | [`experiments/controlled_conformal/`](experiments/controlled_conformal/) |
| Point prediction validation | [`experiments/repeated_engine_validation/`](experiments/repeated_engine_validation/) |
| Publication figures | [`figures/`](figures/) |
| Research report and experiment history | [`docs/`](docs/) |
| Unit tests | [`tests/`](tests/) |
| Interactive research interface | [`website/`](website/) |

<details>
<summary><b>Run the interactive website locally</b></summary>

```sh
cd website
npm ci
npm run check
node tools/verify-results.mjs
npm run dev
```

The React/TypeScript interface visualizes saved experimental predictions, not live inference. Netlify configuration: base `website`, build `npm run build`, publish `dist` relative to the base. GitHub Pages deployment is optional and manually triggered. See the [website documentation](website/README.md).

</details>

## 05 / Research boundaries

- The experiments use simulated degradation, not operational aircraft records.
- The official test RUL labels were accessed during earlier exploration; this is not an untouched external test evaluation. The final script does not open those labels.
- Repeated splits overlap, and pooled subgroup observations cannot be treated as independent samples.
- Both conformal methods under-cover relative to the nominal target in the observed experiment.
- Adaptive scaling improves average interval score but does not establish reliable near-failure uncertainty.

See the [experiment history](docs/experiment_notes.md) for methodological corrections and limitations.

## 06 / References & transparency

1. NASA, *PCoE Turbofan Engine Degradation Simulation* (2008). [Dataset](https://doi.org/10.5281/zenodo.15346912).
2. Angelopoulos & Bates, *A Gentle Introduction to Conformal Prediction and Distribution-Free Uncertainty Quantification* (2021). [Paper](https://arxiv.org/abs/2107.07511).
3. Gneiting & Raftery, *Strictly Proper Scoring Rules, Prediction, and Estimation* (2007). [Paper](https://doi.org/10.1198/016214506000001437).

[AI use disclosure](website/AI-NOTES.md) · [Third-party sources](website/SOURCES.md) · [MIT License](LICENSE)

The MIT license applies to original project code; third-party imagery and NASA data retain their respective terms.

---

<div align="center">
<b>EngineLife</b><br/>
<i>From point predictions to quantified uncertainty.</i>
</div>
