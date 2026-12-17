# Sources

NASA Ames Prognostics Center of Excellence, [PCoE Turbofan Engine Degradation Simulation, version 2](https://doi.org/10.5281/zenodo.15346912), FD002. The [NASA resource page](https://data.nasa.gov/dataset/cmapss-jet-engine-simulated-data/resource/5224bcd1-ad61-490b-93b9-2817288accb8) lists “License not specified”. The original archive (MD5 79a22f36e80606c69d0e9e4da5bb2b7a) is excluded. All observations are simulated.

The app/engines.json file contains derived output of the student's [EngineLife v1.0.0 experiment](https://github.com/Siddharthsharmasj/EngineLife/tree/v1.0.0/experiments/controlled_conformal), from evaluation_predictions.csv and calibration_predictions.csv. Keys are split seeds. Each row gives engine ID, observed cycle, actual and predicted remaining cycles, and the lower and upper endpoints for each method. Calibration pairs give the actual and predicted remaining cycles. No separate license declared for the project outputs.

Method reference: [Angelopoulos and Bates, A Gentle Introduction to Conformal Prediction and Distribution-Free Uncertainty Quantification](https://arxiv.org/abs/2107.07511). Cited for the split conformal method. No third-party text or figure reproduced.

The turbofan assembly and cutaway illustrations were generated for the project with OpenAI image generation. They are generic illustrations and do not represent measured engine structure. Charts and the logo were drawn in the app. GitHub icon via the starter's react-icons/fa (Font Awesome Free, CC BY 4.0, https://fontawesome.com/license/free).

Interval evaluation: [Gneiting and Raftery (2007), Strictly Proper Scoring Rules, Prediction, and Estimation](https://doi.org/10.1198/016214506000001437). Method citation only. No third-party text or figure reproduced.

Design guidance came from [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0) and [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) by nextlevelbuilder. No runtime dependencies were added.
