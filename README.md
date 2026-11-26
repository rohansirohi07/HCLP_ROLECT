# HCLP_ROLECT
# Product Quality Prediction and Process Parameter Optimization

A Machine Learning project developed under the **HCLTech Career Shaper Programme 2026–27**.

## About the Project
Product Quality Lab predicts product quality before a manufacturing batch is produced. It uses four process parameters — Temperature, Pressure, Stirring Speed, and Time — to predict three product properties:

- Viscosity
- Density
- Purity

It also calculates a quality score (0–100), classifies products as Poor, Acceptable, or Good, and identifies the best process settings.

## Key Features
- Predicts product quality using Machine Learning.
- Calculates quality scores and classifications.
- Provides interactive visualizations and reports.
- Identifies optimal process parameters.
- Displays feature importance and model performance.

## Technologies Used
- Python
- Flask
- Pandas & NumPy
- Scikit-learn
- XGBoost
- SciPy
- HTML, CSS & JavaScript

## Dataset
- 5,000 synthetic manufacturing records.
- 4 input parameters.
- 3 predicted output properties.
- 80% Training Data and 20% Testing Data.

## Model Performance

| Model | R² Score |
|---|---:|
| Viscosity Prediction | 97.66% |
| Density Prediction | 95.49% |
| Purity Prediction | 95.97% |

**Quality Classification Accuracy:** 84.7%

## Installation & Execution

```bash
pip install -r requirements.txt
python app.py
```

Open your browser and visit:

`http://127.0.0.1:5000`

## Future Scope
- Integration with real manufacturing datasets.
- Adding more process parameters.
- Improving prediction accuracy.
- Adding advanced optimization techniques.

## Developer
**Rohan Sirohi**  
B.Tech Computer Science  
ABES Engineering College, Ghaziabad

**Programme:** HCLTech Career Shaper Programme 2026–27

