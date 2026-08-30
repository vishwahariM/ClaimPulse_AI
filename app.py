import sqlite3
import json
from datetime import datetime
from flask import Flask, render_template, request, jsonify, g

app = Flask(__name__)
DATABASE = 'claimpulse.db'

def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()

def init_db():
    with app.app_context():
        db = get_db()
        cursor = db.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS claims (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_number TEXT UNIQUE,
                customer_name TEXT NOT NULL,
                policy_number TEXT NOT NULL,
                claim_type TEXT NOT NULL,
                claim_amount REAL NOT NULL,
                incident_date TEXT NOT NULL,
                contact_number TEXT NOT NULL,
                submitted_docs TEXT,
                missing_docs TEXT,
                risk TEXT NOT NULL,
                risk_score INTEGER NOT NULL,
                ai_recommendation TEXT NOT NULL,
                findings TEXT,
                status TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        db.commit()

        cursor.execute("SELECT COUNT(*) FROM claims")
        count = cursor.fetchone()[0]
        if count == 0:
            seed_sample_claims(db)

def seed_sample_claims(db):
    sample_claims = [
        {
            "customer_name": "Rahul Kumar",
            "policy_number": "POL-984210",
            "claim_type": "Health Insurance",
            "claim_amount": 85000,
            "incident_date": "2026-08-20",
            "contact_number": "+91 98765 43210",
            "submitted_docs": json.dumps(["Medical Bill", "ID Proof"]),
            "missing_docs": json.dumps(["Discharge Summary"]),
            "risk": "MEDIUM",
            "risk_score": 20,
            "ai_recommendation": "Request Additional Documents",
            "findings": json.dumps(["Missing required document: Discharge Summary", "Moderate claim amount threshold triggered"]),
            "status": "Pending"
        },
        {
            "customer_name": "Ananya Sharma",
            "policy_number": "POL-451299",
            "claim_type": "Vehicle Insurance",
            "claim_amount": 145000,
            "incident_date": "2026-08-18",
            "contact_number": "+91 98112 33445",
            "submitted_docs": json.dumps(["Driving License", "Vehicle RC"]),
            "missing_docs": json.dumps(["FIR / Incident Report"]),
            "risk": "HIGH",
            "risk_score": 60,
            "ai_recommendation": "Escalate for Manual Officer Review",
            "findings": json.dumps(["High monetary threshold (> ₹1,00,000)", "Missing mandatory document: FIR / Incident Report", "Vehicle Insurance higher risk factor"]),
            "status": "Under Review"
        },
        {
            "customer_name": "Vikram Sethi",
            "policy_number": "POL-778213",
            "claim_type": "Travel Insurance",
            "claim_amount": 25000,
            "incident_date": "2026-08-24",
            "contact_number": "+91 99001 22334",
            "submitted_docs": json.dumps(["Ticket", "Travel Proof", "Incident Report"]),
            "missing_docs": json.dumps([]),
            "risk": "LOW",
            "risk_score": 5,
            "ai_recommendation": "Proceed for Standard Officer Approval",
            "findings": json.dumps(["All required documents verified", "Low monetary threshold", "Clean policy history"]),
            "status": "Approved"
        },
        {
            "customer_name": "Priya Patel",
            "policy_number": "POL-332910",
            "claim_type": "Property Insurance",
            "claim_amount": 210000,
            "incident_date": "2026-08-15",
            "contact_number": "+91 97766 55443",
            "submitted_docs": json.dumps(["Property Document"]),
            "missing_docs": json.dumps(["Damage Proof", "Incident Report"]),
            "risk": "HIGH",
            "risk_score": 80,
            "ai_recommendation": "Escalate for Manual Officer Review",
            "findings": json.dumps(["High value property claim (> ₹2,00,000)", "Missing multiple critical evidence documents", "Conflicting incident timeline"]),
            "status": "Pending"
        }
    ]

    cursor = db.cursor()
    for idx, c in enumerate(sample_claims, start=101):
        claim_num = f"#CP-{idx}"
        cursor.execute('''
            INSERT INTO claims (
                claim_number, customer_name, policy_number, claim_type, claim_amount,
                incident_date, contact_number, submitted_docs, missing_docs,
                risk, risk_score, ai_recommendation, findings, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            claim_num, c["customer_name"], c["policy_number"], c["claim_type"],
            c["claim_amount"], c["incident_date"], c["contact_number"],
            c["submitted_docs"], c["missing_docs"], c["risk"], c["risk_score"],
            c["ai_recommendation"], c["findings"], c["status"]
        ))
    db.commit()

REQUIRED_DOCUMENTS = {
    "Vehicle Insurance": ["Driving License", "Vehicle RC", "FIR / Incident Report"],
    "Health Insurance": ["Medical Bill", "Discharge Summary", "ID Proof"],
    "Travel Insurance": ["Ticket", "Travel Proof", "Incident Report"],
    "Property Insurance": ["Property Document", "Damage Proof", "Incident Report"]
}

def analyze_claim(claim_amount, claim_type, submitted_docs):
    risk_score = 0
    findings = []

    if claim_amount > 100000:
        risk_score += 30
        findings.append("High claim amount exceeding ₹1,00,000 (+30 risk)")
    elif claim_amount > 50000:
        risk_score += 15
        findings.append("Moderate claim amount exceeding ₹50,000 (+15 risk)")
    else:
        findings.append("Standard claim amount (< ₹50,000)")

    if claim_type in ["Vehicle Insurance", "Property Insurance"]:
        risk_score += 10
        findings.append(f"{claim_type} risk classification (+10 risk)")
    elif claim_type in ["Health Insurance", "Travel Insurance"]:
        risk_score += 5
        findings.append(f"{claim_type} standard category (+5 risk)")

    req_docs = REQUIRED_DOCUMENTS.get(claim_type, [])
    missing_docs = [doc for doc in req_docs if doc not in submitted_docs]

    if len(missing_docs) > 0:
        risk_score += (len(missing_docs) * 20)
        for m in missing_docs:
            findings.append(f"Missing mandatory evidence document: {m}")
    else:
        findings.append("All required category documents present & verified")

    if risk_score >= 30:
        risk = "HIGH"
        ai_recommendation = "Escalate for Manual Officer Review"
    elif risk_score >= 15:
        risk = "MEDIUM"
        ai_recommendation = "Request Additional Documents"
    else:
        risk = "LOW"
        ai_recommendation = "Proceed for Standard Officer Approval"

    return {
        "risk": risk,
        "risk_score": risk_score,
        "ai_recommendation": ai_recommendation,
        "findings": findings,
        "missing_docs": missing_docs,
        "required_docs": req_docs
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/submit-claim', methods=['POST'])
def submit_claim():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "Invalid request payload"}), 400

        customer_name = data.get('customer_name')
        policy_number = data.get('policy_number')
        claim_type = data.get('claim_type')
        claim_amount = float(data.get('claim_amount', 0))
        incident_date = data.get('incident_date')
        contact_number = data.get('contact_number', '')
        submitted_docs = data.get('documents', [])

        if not customer_name or not policy_number or not claim_type or claim_amount <= 0:
            return jsonify({"error": "Missing or invalid required claim fields"}), 422

        analysis = analyze_claim(claim_amount, claim_type, submitted_docs)

        db = get_db()
        cursor = db.cursor()

        cursor.execute("SELECT MAX(id) FROM claims")
        max_id = cursor.fetchone()[0] or 100
        new_id = max_id + 1
        claim_number = f"#CP-00{new_id}"

        status = "Pending"

        cursor.execute('''
            INSERT INTO claims (
                claim_number, customer_name, policy_number, claim_type, claim_amount,
                incident_date, contact_number, submitted_docs, missing_docs,
                risk, risk_score, ai_recommendation, findings, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            claim_number, customer_name, policy_number, claim_type, claim_amount,
            incident_date, contact_number, json.dumps(submitted_docs),
            json.dumps(analysis['missing_docs']), analysis['risk'],
            analysis['risk_score'], analysis['ai_recommendation'],
            json.dumps(analysis['findings']), status
        ))
        db.commit()

        cursor.execute("SELECT * FROM claims WHERE id = ?", (cursor.lastrowid,))
        row = cursor.fetchone()

        claim_dict = dict(row)
        claim_dict['submitted_docs'] = json.loads(claim_dict['submitted_docs'] or '[]')
        claim_dict['missing_docs'] = json.loads(claim_dict['missing_docs'] or '[]')
        claim_dict['findings'] = json.loads(claim_dict['findings'] or '[]')

        return jsonify({
            "success": True,
            "message": "Claim analyzed and orchestrated successfully",
            "claim": claim_dict
        }), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/claims', methods=['GET'])
def get_claims():
    db = get_db()
    cursor = db.cursor()
    cursor.execute("SELECT * FROM claims ORDER BY id DESC")
    rows = cursor.fetchall()

    claims = []
    for row in rows:
        c = dict(row)
        c['submitted_docs'] = json.loads(c['submitted_docs'] or '[]')
        c['missing_docs'] = json.loads(c['missing_docs'] or '[]')
        c['findings'] = json.loads(c['findings'] or '[]')
        claims.append(c)

    return jsonify({"claims": claims})

@app.route('/claim/<claim_identifier>', methods=['GET'])
def get_claim(claim_identifier):
    db = get_db()
    cursor = db.cursor()

    if claim_identifier.isdigit():
        cursor.execute("SELECT * FROM claims WHERE id = ?", (int(claim_identifier),))
    else:

        search_term = claim_identifier.strip()
        if not search_term.startswith("#"):
            search_term = f"#{search_term}"
        cursor.execute("SELECT * FROM claims WHERE claim_number = ? OR id = ?", (search_term, search_term.replace('#CP-', '')))

    row = cursor.fetchone()
    if not row:
        return jsonify({"error": f"Claim '{claim_identifier}' not found"}), 404

    c = dict(row)
    c['submitted_docs'] = json.loads(c['submitted_docs'] or '[]')
    c['missing_docs'] = json.loads(c['missing_docs'] or '[]')
    c['findings'] = json.loads(c['findings'] or '[]')

    return jsonify({"claim": c})

@app.route('/claim/<int:claim_id>/decision', methods=['POST'])
def update_decision(claim_id):
    try:
        data = request.get_json()
        decision = data.get('decision')
        if decision not in ['Approved', 'Rejected', 'Under Review']:
            return jsonify({"error": "Invalid decision state"}), 400

        db = get_db()
        cursor = db.cursor()
        cursor.execute("UPDATE claims SET status = ? WHERE id = ?", (decision, claim_id))
        db.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Claim not found"}), 404

        cursor.execute("SELECT * FROM claims WHERE id = ?", (claim_id,))
        row = cursor.fetchone()
        c = dict(row)
        c['submitted_docs'] = json.loads(c['submitted_docs'] or '[]')
        c['missing_docs'] = json.loads(c['missing_docs'] or '[]')
        c['findings'] = json.loads(c['findings'] or '[]')

        return jsonify({"success": True, "message": f"Claim status updated to {decision}", "claim": c})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/officer-dashboard')
def officer_dashboard():
    return render_template('index.html')

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
