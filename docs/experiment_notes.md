# Development record

This repository consolidates the experiments from the original `01_dataset_audit.ipynb` and the subsequent corrected controlled run. The original exploratory notebook should be retained locally as the research log. It included duplicate plots, setup attempts, and exploratory tests; not all are appropriate as a clean publication-facing notebook.

## Exploratory experiments

- Initial data audit: schema, engine lengths, sensor variation and operating settings. Exploratory k-means did not reliably identify all operating-condition groups; clustering is not part of the final predictor.
- Bayesian linear baseline: posterior predictive scale and residual calibration, initially using maximum trajectory scores. The revised baseline instead used one pseudo-truncated observation per calibration engine.
- Early linear/polynomial comparison accessed official test RUL labels. These were exploratory and are not untouched holdout evidence.
- Alpha search: initial candidates 0.1, 1, 10, 100 and 1000. The refined search used a fixed split and five uniform within-lifetime cutoff samples; alpha 0.01 produced a provisional mean MAE of 31.3145 cycles. Differences between nearby candidate alphas were very small. This was not an independent three-way validation.
- Repeated model comparison (v0.6): five 80/20 engine partitions; simulated observations used the empirical test-cycle cutoff distribution. The code in this repository reproduces this experiment.
- Separate and repeated global conformal experiments (v0.7–v0.8): 60/20/20 engine partitions. Mean coverage in the repeated experiment was 86.15%, mean interval width 120.19 cycles.
- Early adaptive experiment (v0.9): incorrectly changed the point model from pre-standardized polynomial expansion to raw polynomial expansion and did not clip negative forecasts. Its internal global/adaptive comparison used shared predictions, but point prediction results were not comparable to v0.8. The row-order audit found identical actual RUL sequences for 260/260 observations and mean absolute point-prediction difference 7.05 cycles; missing engine IDs prevented a direct identity check.
- Controlled comparison (v1.0): restored v0.8 preprocessing, kept one point model per split, saved engine IDs and cycles, and checked equality of both predictions and observations across the two methods. Added interval score to assess both interval width and misses. This is the main conformal result in the report.

## Frozen final protocol

| Experiment | Seeds | Fit / cal / eval engines |
| --- | --- | --- |
| Point-model comparison | 11, 22, 33, 44, 55 | 208 / none / 52 |
| Controlled conformal | 101, 202, 303, 404, 505 | 156 / 52 / 52 |

All features are from a single observed cycle (not a complete history). Training Ridge uses all rows from fitting engines, thus trajectories of different lengths contribute different numbers of rows. Alpha is fixed at 0.01, the adaptive scale is predicted RUL plus 10, and nominal coverage is 90%. No further tuning is performed in the packaged experiments.

## Interpretation

The conformal guarantee is marginal and requires exchangeability of scores for a fixed fitted procedure. The pseudo-truncation rule depends on the lifetime of a complete simulated training engine, and the observed test cutoff distribution is borrowed from the official test data. This does not establish exchangeability with future test observations. It is an explicit simulation protocol, not an independent real-world assessment. Repeated splits overlap, earlier model choice was exploratory, and subgroup coverage uses actual RUL only for post-hoc evaluation. No claim of conditional coverage, operational aircraft reliability, or state-of-the-art accuracy is made.

## Reproduction verification

The final package was rerun on the original supplied CMAPSSData.zip. Its SHA-256 and software versions appear in `experiments/run_config.json`. The independently reproduced summaries agree with the recorded notebook results to the displayed precision. The original exploratory notebook (uploaded before v1.0) was inspected, not edited. The final scripts were consolidated from that notebook and the later v1.0 cell. The clean notebook is a new walkthrough, not a claim that the original entire sequence was rerun.
