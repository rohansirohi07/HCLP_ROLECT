import os, pickle, sys
import numpy as np, pandas as pd
from flask import Flask, jsonify, request, render_template
from sklearn.model_selection import train_test_split
from sklearn.metrics import (r2_score, mean_absolute_error, mean_squared_error, accuracy_score,
                             f1_score, confusion_matrix)
from scipy.optimize import differential_evolution

app = Flask(__name__)
BASE = os.path.dirname(os.path.abspath(__file__))
CSV, PKL = os.path.join(BASE, "quality_dataset_5000.csv"), os.path.join(BASE, "quality_model.pkl")
if not os.path.exists(PKL):
    sys.exit("quality_model.pkl not found. Copy the file saved by your notebook into this folder, next to app.py.")

# Your trained bundle from the notebook: stage1 (one model per property), stage2_clf, inputs, props, class_order
with open(PKL, "rb") as f:
    B = pickle.load(f)
models, clf = B["stage1"], B["stage2_clf"]
INPUTS, PROPS, CLASSES = list(B["inputs"]), list(B["props"]), list(B["class_order"])
BOUNDS = {"Temperature_C": (150, 220), "Pressure_bar": (2, 8), "Speed_rpm": (100, 400), "Time_min": (30, 120)}
inv = lambda p, v: np.exp(v) if p.startswith("Visc") else v   # viscosity was modelled as log

df = pd.read_csv(CSV)
train, test = train_test_split(df, test_size=0.2, random_state=42, stratify=df.Quality_Class)


def des(x, a, b, c, d):  # notebook desirability: 1 inside [b, c], linear to 0 at a and d
    x = np.asarray(x, float)
    return np.clip(np.where(x < b, (x - a) / (b - a), np.where(x > c, (d - x) / (d - c), 1.0)), 0, 1)


def quality(v, d, p):
    dv, dd, dp = des(v, 400, 700, 900, 1150), des(d, .955, .967, .983, .993), des(p, 97, 99.2, 100, 101)
    s = np.round(100 * (dv * dd * dp) ** (1 / 3), 1)
    return s, np.where(s > 88, "Good", np.where(s > 60, "Acceptable", "Poor")), (dv, dd, dp)


def predict(X):
    P = {p: inv(p, models[p].predict(X[INPUTS])) for p in PROPS}
    s, c, d = quality(P["Viscosity_mPa_s"], P["Density_g_cm3"], P["Purity_pct"])
    return P, s, c, d


Pt, st, ct, _ = predict(test)
raw = clf.predict(pd.DataFrame(Pt)[PROPS])
cls_ml = np.array(CLASSES)[raw.astype(int)] if np.issubdtype(np.asarray(raw).dtype, np.number) else raw
approaches = [{"name": n, "acc": float(accuracy_score(test.Quality_Class, c)),
               "f1": float(f1_score(test.Quality_Class, c, average="macro"))}
              for n, c in [("Two-stage (rule-based)", ct), ("Two-stage (ML classifier)", cls_ml)]]
NAMES = {"XGBRegressor": "XGBoost", "RandomForestRegressor": "RandomForest"}
best = {p: NAMES.get(type(models[p]).__name__, type(models[p]).__name__) for p in PROPS}
comp = [{"property": p, "model": best[p], "r2": float(r2_score(test[p], Pt[p])),
         "mse": float(mean_squared_error(test[p], Pt[p])), "mae": float(mean_absolute_error(test[p], Pt[p]))} for p in PROPS]
reg = []
for n, a, b in [(p, test[p], Pt[p]) for p in PROPS] + [("Quality_Score", test.Quality_Score, st)]:
    m = float(mean_squared_error(a, b))
    reg.append({"target": n, "mse": m, "rmse": m ** .5, "mae": float(mean_absolute_error(a, b)), "r2": float(r2_score(a, b))})
corr = df[INPUTS + PROPS + ["Quality_Score"]].corr()
eh = np.histogram(np.clip(st - test.Quality_Score.values, -30, 29.99), bins=np.arange(-30, 31, 5))[0]
INSIGHTS = {
    "share": (df.Quality_Class.value_counts(normalize=True).reindex(CLASSES) * 100).round(1).tolist(),
    "importance": {p: dict(zip(INPUTS, [round(float(v) * 100, 1) for v in models[p].feature_importances_])) for p in PROPS},
    "corr": {"labels": list(corr.columns), "matrix": corr.round(2).values.tolist()},
    "cm": confusion_matrix(test.Quality_Class, ct, labels=CLASSES).tolist(), "classes": CLASSES,
    "metrics": {"accuracy": approaches[0]["acc"] * 100, "f1": approaches[0]["f1"] * 100,
                **{r["target"]: r["r2"] * 100 for r in reg}, "score_r2": reg[3]["r2"] * 100},
    "scatter": [[float(a), float(b), c] for a, b, c in zip(test.Quality_Score[:300], st[:300], test.Quality_Class[:300])],
    "errhist": {"counts": eh.tolist(), "n": int(eh.sum())}, "comp": comp, "best": best, "approaches": approaches, "reg": reg,
}
OBSERVED = {k: float(v) for k, v in df.loc[df.Quality_Score.idxmax(), INPUTS + ["Quality_Score"]].items()}


@app.route("/")
def home():
    return render_template("index.html")


@app.post("/api/predict")
def api_predict():
    j = request.get_json()
    X = pd.DataFrame([[float(j[k]) for k in INPUTS]], columns=INPUTS)
    P, s, c, d = predict(X)
    return jsonify({**{k: float(v[0]) for k, v in P.items()}, "score": float(s[0]), "class": str(c[0]),
                    "desirability": [round(float(x[0]) * 100) for x in d]})


@app.post("/api/optimize")
def api_optimize():  # notebook: differential evolution (vectorised for speed)
    r = differential_evolution(lambda v: -predict(pd.DataFrame(v.T, columns=INPUTS))[1], list(BOUNDS.values()),
                               seed=42, maxiter=40, popsize=12, vectorized=True, updating="deferred", tol=1e-4)
    bst, curves = dict(zip(INPUTS, [round(float(x), 1) for x in r.x])), {}
    for k in INPUTS:
        g = np.linspace(*BOUNDS[k], 40)
        X = pd.DataFrame(np.tile(r.x, (40, 1)), columns=INPUTS)
        X[k] = g
        curves[k] = {"x": g.round(2).tolist(), "y": predict(X)[1].tolist()}
    return jsonify({"settings": bst, "curves": curves, "bounds": BOUNDS, "observed": OBSERVED})


@app.get("/api/insights")
def api_insights():
    return jsonify(INSIGHTS)


if __name__ == "__main__":
    # Local run only. On Render, gunicorn starts the app (see Start Command).
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)