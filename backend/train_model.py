import json
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split

np.random.seed(42)

def generate_network_data(n_samples=5000):
    """Generates realistic CICIDS2017-style network flow records."""
    data = []
    labels = np.random.choice(
        ["Normal", "DoS/DDoS", "Port Scan", "Brute Force"],
        size=n_samples,
        p=[0.60, 0.15, 0.15, 0.10]
    )

    for label in labels:
        if label == "Normal":
            protocol = np.random.choice([6, 17], p=[0.8, 0.2])
            dst_port = np.random.choice([80, 443, 53, 8080])
            duration = np.random.uniform(0.5, 60.0)
            packet_count = np.random.randint(5, 120)
            byte_count = packet_count * np.random.randint(100, 1200)
            failed_logins = 0
        elif label == "DoS/DDoS":
            protocol = np.random.choice([6, 17, 1])
            dst_port = np.random.choice([80, 443, 53])
            duration = np.random.uniform(0.01, 2.0)
            packet_count = np.random.randint(800, 10000)
            byte_count = packet_count * np.random.randint(40, 1500)
            failed_logins = 0
        elif label == "Port Scan":
            protocol = 6
            dst_port = np.random.randint(1, 65535)
            duration = np.random.uniform(0.001, 0.2)
            packet_count = np.random.randint(1, 5)
            byte_count = packet_count * np.random.randint(40, 80)
            failed_logins = 0
        else:  # Brute Force
            protocol = 6
            dst_port = np.random.choice([22, 21, 3389])
            duration = np.random.uniform(1.0, 15.0)
            packet_count = np.random.randint(20, 200)
            byte_count = packet_count * np.random.randint(60, 300)
            failed_logins = np.random.randint(5, 50)

        bytes_per_sec = byte_count / max(duration, 0.001)
        packets_per_sec = packet_count / max(duration, 0.001)

        data.append({
            "protocol": protocol,
            "dst_port": dst_port,
            "duration": round(duration, 4),
            "packet_count": packet_count,
            "byte_count": byte_count,
            "bytes_per_sec": round(bytes_per_sec, 2),
            "packets_per_sec": round(packets_per_sec, 2),
            "failed_logins": failed_logins,
            "label": label
        })

    return pd.DataFrame(data)

print("1. Generating network traffic dataset...")
df = generate_network_data(5000)

sample_df = df.sample(25, random_state=99).drop(columns=["label"])
sample_df.to_csv("sample_traffic.csv", index=False)

feature_cols = [
    "protocol", "dst_port", "duration", "packet_count",
    "byte_count", "bytes_per_sec", "packets_per_sec", "failed_logins"
]
X = df[feature_cols]
y = df["label"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

print("2. Training Supervised Random Forest Classifier...")
rf_model = RandomForestClassifier(n_estimators=100, random_state=42)
rf_model.fit(X_train, y_train)

print("3. Training Unsupervised Isolation Forest (Zero-Day Anomaly Detector)...")
normal_train = X_train[y_train == "Normal"]
iso_forest = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
iso_forest.fit(normal_train)

print("4. Evaluating Dual-AI Pipeline...")
y_pred = rf_model.predict(X_test)
acc = accuracy_score(y_test, y_pred)
report = classification_report(y_test, y_pred, output_dict=True)
cm = confusion_matrix(y_test, y_pred, labels=rf_model.classes_)

# Save both models together
joblib.dump(
    {"model": rf_model, "anomaly_model": iso_forest, "features": feature_cols},
    "nids_model.joblib"
)

metrics_data = {
    "accuracy": round(acc * 100, 2),
    "classes": list(rf_model.classes_),
    "confusion_matrix": cm.tolist(),
    "feature_importance": {
        feat: round(float(imp), 4)
        for feat, imp in zip(feature_cols, rf_model.feature_importances_)
    },
    "classification_report": {
        cls: {
            "precision": round(report[cls]["precision"], 4),
            "recall": round(report[cls]["recall"], 4),
            "f1_score": round(report[cls]["f1-score"], 4),
        }
        for cls in rf_model.classes_
    }
}
with open("model_metrics.json", "w") as f:
    json.dump(metrics_data, f, indent=2)

print(f"✅ Dual-AI Training Complete! RF Accuracy: {acc * 100:.2f}% | Isolation Forest Ready.")