import io
import json
import random
import sqlite3
import time
from datetime import datetime
from typing import Optional

import joblib
import numpy as np
import pandas as pd
import psutil
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="Sentinel AI — Dual-AI Network Intrusion Detection System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Dual-AI models
model_bundle = joblib.load("nids_model.joblib")
model = model_bundle["model"]
anomaly_model = model_bundle.get("anomaly_model")
FEATURE_COLS = model_bundle["features"]

with open("model_metrics.json", "r") as f:
    MODEL_METRICS = json.load(f)

DB_NAME = "nids.db"
PROTOCOL_MAP = {6: "TCP", 17: "UDP", 1: "ICMP"}
AUTO_BLOCK_ENABLED = True


def init_db():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT,
            src_ip TEXT,
            dst_port INTEGER,
            protocol TEXT,
            packet_count INTEGER,
            byte_count INTEGER,
            prediction TEXT,
            confidence REAL,
            severity TEXT,
            explanation TEXT,
            recommendation TEXT,
            status TEXT DEFAULT 'Open',
            anomaly_score REAL DEFAULT 0.0,
            is_zero_day INTEGER DEFAULT 0,
            source_type TEXT DEFAULT 'Simulator'
        )
    """)
    # Safely migrate existing DB if created before upgrade
    for col_def in [
        "ALTER TABLE alerts ADD COLUMN anomaly_score REAL DEFAULT 0.0",
        "ALTER TABLE alerts ADD COLUMN is_zero_day INTEGER DEFAULT 0",
        "ALTER TABLE alerts ADD COLUMN source_type TEXT DEFAULT 'Simulator'",
    ]:
        try:
            c.execute(col_def)
        except sqlite3.OperationalError:
            pass

    c.execute("""
        CREATE TABLE IF NOT EXISTS blocked_ips (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ip TEXT UNIQUE,
            reason TEXT,
            blocked_at TEXT,
            auto_blocked INTEGER DEFAULT 1
        )
    """)
    conn.commit()
    conn.close()


init_db()


def get_severity(prediction: str, confidence: float, is_zero_day: bool) -> str:
    if prediction == "DoS/DDoS":
        return "Critical" if confidence >= 0.85 else "High"
    if prediction == "Brute Force":
        return "High"
    if prediction == "Port Scan":
        return "Medium"
    if is_zero_day:
        return "High"
    return "Low"


def get_explanation_and_action(row: dict, prediction: str, is_zero_day: bool, anomaly_score: float):
    if prediction == "Normal" and is_zero_day:
        return (
            f"Zero-Day Anomaly Alert (Score: {anomaly_score}%): Flow did not match known attack signatures, "
            f"but Isolation Forest detected abnormal behavior ({row['packet_count']} pkts, {row['duration']}s on port {row['dst_port']}).",
            "Quarantine source IP for deep packet inspection and capture PCAP logs for threat-hunting review."
        )
    if prediction == "Normal":
        return (
            "Traffic flow parameters (packet rate, byte volume, and port activity) fall within normal baseline behavior.",
            "No action required. Continue standard monitoring."
        )
    elif prediction == "DoS/DDoS":
        return (
            f"Abnormal traffic spike detected: {row['packet_count']} packets ({row['packets_per_sec']} pkt/s) targeting port {row['dst_port']}.",
            "Enable rate limiting, block the source IP at the firewall, and inspect edge router logs."
        )
    elif prediction == "Port Scan":
        return (
            f"Short-duration probe ({row['duration']}s) with minimal payload ({row['packet_count']} packets) targeting port {row['dst_port']}.",
            "Monitor source IP for follow-up exploitation attempts and verify firewall port exposure."
        )
    else:  # Brute Force
        return (
            f"Multiple failed authentication attempts ({row['failed_logins']} failures) detected on administrative port {row['dst_port']}.",
            "Temporarily lock the targeted account/IP, enforce MFA, and audit SSH/FTP/RDP access logs."
        )


def run_dual_ai(row: dict):
    df = pd.DataFrame([[row[col] for col in FEATURE_COLS]], columns=FEATURE_COLS)
    pred = model.predict(df)[0]
    probs = model.predict_proba(df)[0]
    confidence = round(float(np.max(probs)) * 100, 2)

    # Unsupervised Isolation Forest Zero-Day Anomaly Scoring
    anomaly_score = 5.0
    is_zero_day = False
    if anomaly_model is not None:
        raw_score = float(anomaly_model.decision_function(df)[0])
        # Convert decision_function (~ -0.35 to +0.25) into intuitive 0-100% anomaly risk
        anomaly_score = round(float(np.clip((0.18 - raw_score) / 0.48 * 100, 2.0, 99.8)), 1)
        is_anomaly = int(anomaly_model.predict(df)[0]) == -1
        is_zero_day = is_anomaly and (anomaly_score >= 60.0)

    severity = get_severity(pred, confidence / 100.0, is_zero_day)
    explanation, recommendation = get_explanation_and_action(row, pred, is_zero_day, anomaly_score)
    return pred, confidence, severity, explanation, recommendation, anomaly_score, is_zero_day


def block_ip_in_db(ip: str, reason: str, auto_blocked: bool = True):
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = sqlite3.connect(DB_NAME)
    conn.execute(
        "INSERT OR IGNORE INTO blocked_ips (ip, reason, blocked_at, auto_blocked) VALUES (?, ?, ?, ?)",
        (ip, reason, ts, 1 if auto_blocked else 0),
    )
    conn.commit()
    conn.close()


def analyze_and_store(row: dict, src_ip: Optional[str] = None, source_type: str = "Simulator"):
    pred, confidence, severity, explanation, recommendation, anomaly_score, is_zero_day = run_dual_ai(row)

    ip = src_ip or f"192.168.{random.randint(1, 10)}.{random.randint(10, 250)}"
    proto_str = PROTOCOL_MAP.get(int(row["protocol"]), str(row["protocol"]))
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    status = "Cleared" if (pred == "Normal" and not is_zero_day) else "Open"

    # Auto-Block Critical threats if SOAR firewall toggle is active
    auto_blocked_now = False
    if AUTO_BLOCK_ENABLED and severity == "Critical":
        block_ip_in_db(ip, f"Auto-Blocked: {pred} ({confidence}% conf)", auto_blocked=True)
        status = "Blocked"
        auto_blocked_now = True

    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("""
        INSERT INTO alerts (
            timestamp, src_ip, dst_port, protocol, packet_count, byte_count,
            prediction, confidence, severity, explanation, recommendation,
            status, anomaly_score, is_zero_day, source_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        ts, ip, int(row["dst_port"]), proto_str, int(row["packet_count"]),
        int(row["byte_count"]), pred, confidence, severity, explanation,
        recommendation, status, anomaly_score, 1 if is_zero_day else 0, source_type
    ))
    alert_id = c.lastrowid
    conn.commit()
    conn.close()

    return {
        "id": alert_id, "timestamp": ts, "src_ip": ip, "dst_port": int(row["dst_port"]),
        "protocol": proto_str, "packet_count": int(row["packet_count"]),
        "byte_count": int(row["byte_count"]), "prediction": pred,
        "confidence": confidence, "severity": severity,
        "explanation": explanation, "recommendation": recommendation,
        "status": status, "anomaly_score": anomaly_score,
        "is_zero_day": is_zero_day, "source_type": source_type,
        "auto_blocked": auto_blocked_now
    }


# --- Request Models ---
class LoginRequest(BaseModel):
    username: str
    password: str

class TrafficInput(BaseModel):
    protocol: int
    dst_port: int
    duration: float
    packet_count: int
    byte_count: int
    failed_logins: int = 0
    src_ip: Optional[str] = None

class StatusUpdate(BaseModel):
    status: str

class BlockRequest(BaseModel):
    ip: str
    reason: str = "Manually blocked by Security Analyst"

class AutoBlockToggle(BaseModel):
    enabled: bool


# --- API Endpoints ---
@app.post("/api/login")
def login(req: LoginRequest):
    if req.username == "admin" and req.password == "admin123":
        return {"success": True, "user": {"username": "admin", "role": "Security Analyst"}}
    raise HTTPException(status_code=401, detail="Invalid credentials. Use admin / admin123")


@app.post("/api/predict")
def predict_single(data: TrafficInput):
    row = data.model_dump()
    row["bytes_per_sec"] = round(row["byte_count"] / max(row["duration"], 0.001), 2)
    row["packets_per_sec"] = round(row["packet_count"] / max(row["duration"], 0.001), 2)
    return analyze_and_store(row, data.src_ip, source_type="Manual Sandbox")


@app.post("/api/sandbox-predict")
def sandbox_predict(data: TrafficInput):
    """Real-time What-If AI prediction without polluting the SQLite alert log."""
    row = data.model_dump()
    row["bytes_per_sec"] = round(row["byte_count"] / max(row["duration"], 0.001), 2)
    row["packets_per_sec"] = round(row["packet_count"] / max(row["duration"], 0.001), 2)
    pred, confidence, severity, explanation, recommendation, anomaly_score, is_zero_day = run_dual_ai(row)
    return {
        "prediction": pred,
        "confidence": confidence,
        "severity": severity,
        "explanation": explanation,
        "recommendation": recommendation,
        "anomaly_score": anomaly_score,
        "is_zero_day": is_zero_day,
        "bytes_per_sec": row["bytes_per_sec"],
        "packets_per_sec": row["packets_per_sec"],
    }


@app.post("/api/live-capture")
def capture_live_laptop_traffic():
    """Reads REAL live network traffic & active sockets from this laptop via psutil."""
    net1 = psutil.net_io_counters()
    t1 = time.time()
    time.sleep(0.5)
    net2 = psutil.net_io_counters()
    duration = max(round(time.time() - t1, 4), 0.1)

    pkts = max((net2.packets_sent - net1.packets_sent) + (net2.packets_recv - net1.packets_recv), 1)
    b_cnt = max((net2.bytes_sent - net1.bytes_sent) + (net2.bytes_recv - net1.bytes_recv), 64)

    # Pick a real active remote connection on the laptop if available
    src_ip = "127.0.0.1"
    dst_port = 443
    protocol = 6
    try:
        conns = [c for c in psutil.net_connections(kind="inet") if c.raddr and c.status == "ESTABLISHED"]
        if conns:
            chosen = random.choice(conns)
            src_ip = chosen.raddr.ip
            dst_port = chosen.raddr.port
            protocol = 6 if chosen.type.name == "SOCK_STREAM" else 17
    except Exception:
        pass

    row = {
        "protocol": protocol,
        "dst_port": dst_port,
        "duration": duration,
        "packet_count": pkts,
        "byte_count": b_cnt,
        "bytes_per_sec": round(b_cnt / duration, 2),
        "packets_per_sec": round(pkts / duration, 2),
        "failed_logins": 0,
    }
    return analyze_and_store(row, src_ip=src_ip, source_type="Live Laptop NIC")


@app.post("/api/upload-csv")
async def upload_csv(file: UploadFile = File(...)):
    contents = await file.read()
    df = pd.read_csv(io.BytesIO(contents))
    missing = [col for col in FEATURE_COLS if col not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing columns: {missing}")
    results = [analyze_and_store(row.to_dict(), source_type="CSV Batch") for _, row in df.iterrows()]
    return {"processed": len(results), "results": results}


@app.post("/api/simulate/{attack_type}")
def simulate_traffic(attack_type: str):
    if attack_type == "dos":
        duration = round(random.uniform(0.05, 1.5), 4)
        pkts = random.randint(1500, 8000)
        b_cnt = pkts * random.randint(200, 1200)
        row = {"protocol": 6, "dst_port": 80, "duration": duration, "packet_count": pkts, "byte_count": b_cnt, "failed_logins": 0}
    elif attack_type == "portscan":
        duration = round(random.uniform(0.005, 0.1), 4)
        pkts = random.randint(1, 4)
        b_cnt = pkts * random.randint(40, 70)
        row = {"protocol": 6, "dst_port": random.randint(1000, 65000), "duration": duration, "packet_count": pkts, "byte_count": b_cnt, "failed_logins": 0}
    elif attack_type == "bruteforce":
        duration = round(random.uniform(2.0, 12.0), 4)
        pkts = random.randint(40, 150)
        b_cnt = pkts * random.randint(80, 250)
        row = {"protocol": 6, "dst_port": 22, "duration": duration, "packet_count": pkts, "byte_count": b_cnt, "failed_logins": random.randint(10, 45)}
    else:
        duration = round(random.uniform(2.0, 40.0), 4)
        pkts = random.randint(10, 90)
        b_cnt = pkts * random.randint(200, 1000)
        row = {"protocol": 6, "dst_port": 443, "duration": duration, "packet_count": pkts, "byte_count": b_cnt, "failed_logins": 0}

    row["bytes_per_sec"] = round(row["byte_count"] / max(row["duration"], 0.001), 2)
    row["packets_per_sec"] = round(row["packet_count"] / max(row["duration"], 0.001), 2)
    return analyze_and_store(row, source_type="Simulator")


@app.get("/api/dashboard")
def get_dashboard_stats():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    rows = [dict(r) for r in conn.execute("SELECT * FROM alerts ORDER BY id DESC").fetchall()]
    blocked = [dict(b) for b in conn.execute("SELECT * FROM blocked_ips ORDER BY id DESC").fetchall()]
    conn.close()

    total = len(rows)
    normal = sum(1 for r in rows if r["prediction"] == "Normal" and not r["is_zero_day"])
    malicious = total - normal
    zero_day_count = sum(1 for r in rows if r["is_zero_day"])

    attack_dist = {}
    severity_dist = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    for r in rows:
        attack_dist[r["prediction"]] = attack_dist.get(r["prediction"], 0) + 1
        if r["severity"] in severity_dist:
            severity_dist[r["severity"]] += 1

    return {
        "total_analyzed": total,
        "normal_count": normal,
        "malicious_count": malicious,
        "zero_day_count": zero_day_count,
        "blocked_count": len(blocked),
        "auto_block_enabled": AUTO_BLOCK_ENABLED,
        "blocked_ips": blocked,
        "attack_distribution": [{"name": k, "value": v} for k, v in attack_dist.items()],
        "severity_distribution": [{"name": k, "value": v} for k, v in severity_dist.items()],
        "recent_alerts": rows[:60],
    }


@app.patch("/api/alerts/{alert_id}/status")
def update_status(alert_id: int, body: StatusUpdate):
    conn = sqlite3.connect(DB_NAME)
    conn.execute("UPDATE alerts SET status = ? WHERE id = ?", (body.status, alert_id))
    conn.commit()
    conn.close()
    return {"success": True, "id": alert_id, "status": body.status}


@app.post("/api/firewall/block")
def manual_block_ip(req: BlockRequest):
    block_ip_in_db(req.ip.strip(), req.reason, auto_blocked=False)
    return {"success": True, "ip": req.ip.strip()}


@app.delete("/api/firewall/unblock/{ip}")
def unblock_ip(ip: str):
    conn = sqlite3.connect(DB_NAME)
    conn.execute("DELETE FROM blocked_ips WHERE ip = ?", (ip,))
    conn.commit()
    conn.close()
    return {"success": True, "ip": ip}


@app.post("/api/firewall/auto-block")
def toggle_auto_block(req: AutoBlockToggle):
    global AUTO_BLOCK_ENABLED
    AUTO_BLOCK_ENABLED = req.enabled
    return {"auto_block_enabled": AUTO_BLOCK_ENABLED}


@app.get("/api/metrics")
def get_metrics():
    return MODEL_METRICS