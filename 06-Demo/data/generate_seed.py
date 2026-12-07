"""Generate 06-Demo/data/seed_lines.json — fictional demo data, fixed seed (identical output every run).

Run:  python 06-Demo/data/generate_seed.py
"""
import json
import random
from pathlib import Path

random.seed(2026)
OUT = Path(__file__).with_name("seed_lines.json")

GROUP = {"id": "alnoor", "name": "حملة النور للعمرة", "name_en": "Al-Noor Umrah Group",
         "supervisor": "عبدالله الحربي", "city": "مكة المكرمة"}

# The four demo personas — fixed numbers, never reused names.
PERSONAS = [
    {"msisdn": "0590000001", "visitor_name": "Siti Rahayu", "visitor_name_ar": "سيتي رحايو", "nationality": "ID",
     "language": "id", "age": 62, "status": "not_activated", "balance_sar": 0, "data_mb_left": 0,
     "consent": True, "plan": "Umrah 14 days", "prearrival": False,
     "note": "Landed in Jeddah; registration at the operator counter not finished."},
    {"msisdn": "0590000002", "visitor_name": "Muhammad Aslam", "visitor_name_ar": "محمد أسلم", "nationality": "PK",
     "language": "ur", "age": 48, "status": "active", "balance_sar": 15, "data_mb_left": 2700,
     "consent": True, "plan": "Umrah 14 days", "prearrival": False,
     "note": "Heavy video calls home; balance will run out mid-trip."},
    {"msisdn": "0590000003", "visitor_name": "Burak Şahin", "visitor_name_ar": "بوراك شاهين", "nationality": "TR",
     "language": "tr", "age": 35, "status": "not_activated", "balance_sar": 0, "data_mb_left": 0,
     "consent": True, "plan": "Umrah 10 days", "prearrival": True,
     "note": "Prepared his line before travel (pre-arrival); activates on landing."},
    {"msisdn": "0590000004", "visitor_name": "Shabana Begum", "visitor_name_ar": "شبانة بيغم", "nationality": "IN",
     "language": "hi", "age": 57, "status": "suspended", "balance_sar": 22, "data_mb_left": 900,
     "consent": True, "plan": "Umrah 14 days", "prearrival": False,
     "note": "Line suspended by the operator system; needs a human agent."},
]

NAMES = {
    "ID": ("id", ["Ahmad Fauzi", "Dewi Lestari", "Rina Wulandari", "Agus Setiawan", "Nur Aisyah", "Bambang Prasetyo",
                  "Fitri Handayani", "Joko Susilo", "Sri Mulyani", "Hendra Gunawan", "Yuni Kartika", "Rudi Hartono",
                  "Lina Marlina", "Eko Saputra", "Wati Suryani", "Arif Hidayat"]),
    "PK": ("ur", ["Imran Khan", "Ayesha Siddiqui", "Bilal Ahmed", "Fatima Noor", "Usman Tariq", "Zainab Hussain",
                  "Hamza Ali", "Sana Iqbal", "Kashif Mehmood", "Rabia Aslam", "Faisal Raza", "Nadia Javed"]),
    "IN": ("hi", ["Abdul Rahman", "Rukhsana Bano", "Mohammed Irfan", "Nazia Parveen", "Salim Shaikh", "Farhana Khatoon",
                  "Javed Ansari", "Shabnam Qureshi", "Arif Pathan", "Yasmin Sultana"]),
    "BD": ("bn", ["Abdul Karim", "Rahima Khatun", "Mizanur Rahman", "Shirin Akter", "Habibur Rahman", "Nasrin Sultana",
                  "Rafiqul Islam", "Taslima Begum"]),
    "EG": ("ar", ["محمود عبدالعزيز", "منى السيد", "أحمد فتحي", "هبة مصطفى", "خالد إبراهيم", "سماح عادل", "طارق حسن"]),
    "TR": ("tr", ["Mehmet Yılmaz", "Ayşe Demir", "Mustafa Kaya", "Fatma Çelik", "Emre Aydın", "Zeynep Arslan"]),
}
MIX = [("ID", 0.34), ("PK", 0.26), ("IN", 0.16), ("BD", 0.10), ("EG", 0.08), ("TR", 0.06)]
TOTAL = 200

def pick_country():
    r, acc = random.random(), 0
    for c, w in MIX:
        acc += w
        if r <= acc:
            return c
    return MIX[-1][0]

lines = [dict(p, group_id="alnoor") for p in PERSONAS]
special = ["low_balance"] * 3 + ["not_activated"] * 2 + ["suspended"]
used = {p["visitor_name"] for p in PERSONAS}
for i in range(len(PERSONAS) + 1, TOTAL + 1):
    country = pick_country()
    lang, pool = NAMES[country]
    base = random.choice(pool)
    name = base if base not in used else f"{base} {chr(65 + (i % 26))}."
    used.add(name)
    status = special.pop() if special and i % 23 == 0 else "active"
    if status == "low_balance":
        bal = random.choice([1, 2, 3, 4])
    elif status == "not_activated":
        bal = 0
    else:
        bal = random.choice([10, 15, 20, 25, 30, 35, 40, 50, 60])
    lines.append({
        "msisdn": f"0590{i:06d}", "visitor_name": name, "visitor_name_ar": "", "nationality": country,
        "language": lang, "age": random.randint(24, 78), "status": status, "balance_sar": bal,
        "data_mb_left": bal * 180 if status != "not_activated" else 0,
        "consent": random.random() > 0.06, "plan": random.choice(["Umrah 10 days", "Umrah 14 days", "Umrah 21 days"]),
        "prearrival": False, "note": "", "group_id": "alnoor",
    })
# any leftover special statuses go on the last active lines (keeps the mix exact)
for s in special:
    for ln in reversed(lines):
        if ln["status"] == "active" and ln["msisdn"] > "0590000004":
            ln["status"], ln["balance_sar"] = s, (2 if s == "low_balance" else 0 if s == "not_activated" else ln["balance_sar"])
            ln["data_mb_left"] = ln["balance_sar"] * 180 if s != "not_activated" else 0
            break

OUT.write_text(json.dumps({"group": GROUP, "lines": lines}, ensure_ascii=False, indent=1), encoding="utf-8")
if __name__ == "__main__":
    from collections import Counter
    print(len(lines), Counter(l["status"] for l in lines), Counter(l["nationality"] for l in lines),
          "no consent:", sum(not l["consent"] for l in lines))
