"""Stand-in for 06-Demo/data/seed_lines.json while it doesn't exist.

TODO: replace when Khalid ships 06-Demo/data/seed_lines.json. The store loads his file
first and only uses this when the file is missing. Fictional data only: made-up names,
numbers in the fake 0590... range, fixed random seed so every run is identical.
"""
import random

GROUP = {"id": "alnoor", "name": "حملة النور للعمرة", "name_en": "Al-Noor Umrah Group"}

PERSONAS = [
    {"msisdn": "0590000001", "visitor_name": "Siti Rahayu", "nationality": "Indonesia", "country": "ID",
     "language": "id", "status": "not_activated", "balance_sar": 0, "data_mb_left": 0,
     "plan": "Umrah 15 days", "device_model": "Samsung A54", "note": "persona: registration guidance"},
    {"msisdn": "0590000002", "visitor_name": "Muhammad Aslam", "nationality": "Pakistan", "country": "PK",
     "language": "ur", "status": "active", "balance_sar": 15, "data_mb_left": 2700,
     "plan": "Umrah 15 days", "device_model": "iPhone 12", "note": "persona: balance hits zero, top-up"},
    {"msisdn": "0590000003", "visitor_name": "Budi Santoso", "nationality": "Indonesia", "country": "ID",
     "language": "id", "status": "active", "balance_sar": 35, "data_mb_left": 6300,
     "plan": "Umrah 15 days", "device_model": "Samsung A12", "note": "persona: no internet, APN steps"},
]

# nationality, ISO code, language, share of the 197 other lines (spec in 06-Demo/README.md)
MIX = [
    ("Indonesia", "ID", "id", 0.34), ("Pakistan", "PK", "ur", 0.26), ("India", "IN", "en", 0.16),
    ("Bangladesh", "BD", "en", 0.10), ("Egypt", "EG", "ar", 0.08), ("Turkey", "TR", "en", 0.06),
]

FIRST = {
    "ID": ["Ahmad", "Dewi", "Rina", "Agus", "Putri", "Wahyu", "Sri", "Hendra", "Lestari", "Yusuf", "Nur", "Fajar"],
    "PK": ["Bilal", "Ayesha", "Imran", "Fatima", "Usman", "Zainab", "Hamza", "Sana", "Tariq", "Hira", "Kashif"],
    "IN": ["Arif", "Shabana", "Irfan", "Rukhsar", "Salman", "Nazia", "Faisal", "Afreen", "Javed", "Tabassum"],
    "BD": ["Rahim", "Nasrin", "Karim", "Shirin", "Habib", "Rokeya", "Jamal", "Taslima", "Anwar"],
    "EG": ["Mahmoud", "Mona", "Khaled", "Heba", "Tamer", "Rania", "Sherif", "Dina", "Hossam"],
    "TR": ["Emre", "Elif", "Murat", "Zeynep", "Kerem", "Aylin", "Burak", "Esra"],
}
LAST = {
    "ID": ["Pratama", "Wijaya", "Saputra", "Hidayat", "Kurniawan", "Setiawan", "Nugroho", "Rahman"],
    "PK": ["Khan", "Butt", "Qureshi", "Malik", "Chaudhry", "Sheikh", "Mirza", "Abbasi"],
    "IN": ["Ansari", "Siddiqui", "Pathan", "Shaikh", "Qadri", "Farooqui", "Hashmi"],
    "BD": ["Hossain", "Uddin", "Islam", "Chowdhury", "Akter", "Miah"],
    "EG": ["Hassan", "Abdelaziz", "Mostafa", "Fathy", "Soliman", "Gaber"],
    "TR": ["Yilmaz", "Kaya", "Demir", "Celik", "Sahin", "Ozturk"],
}
DEVICES = ["Samsung A54", "iPhone 13", "iPhone 12", "Pixel 7", "Samsung S22", "Xiaomi 13", "Samsung A12", "Oppo A57"]
PERSONA_NAMES = {p["visitor_name"] for p in PERSONAS}


def build_seed() -> dict:
    rnd = random.Random(2026)
    lines = [dict(p, group_id=GROUP["id"], consent=True, device_locked=False, hours_since_seen=0) for p in PERSONAS]

    countries = []
    for nat, code, lang, share in MIX:
        countries += [(nat, code, lang)] * round(197 * share)
    while len(countries) < 197:
        countries.append(MIX[0][:3])
    countries = countries[:197]
    rnd.shuffle(countries)

    used = set(PERSONA_NAMES)
    # positions (in the 197) for the special states, fixed by the seed
    slots = rnd.sample(range(197), 3 + 2 + 1 + 12 + 2 + 2)
    low, not_act, susp = slots[0:3], slots[3:5], slots[5:6]
    no_consent, locked, phone_off = slots[6:18], slots[18:20], slots[20:22]

    for i, (nat, code, lang) in enumerate(countries):
        while True:
            name = f"{rnd.choice(FIRST[code])} {rnd.choice(LAST[code])}"
            if name not in used:
                used.add(name)
                break
        if i in low:
            status, balance = "low_balance", round(rnd.uniform(0.5, 4.5), 2)
        elif i in not_act:
            status, balance = "not_activated", 0
        elif i in susp:
            status, balance = "suspended", 0
        else:
            status, balance = "active", rnd.randint(8, 60)
        lines.append({
            "msisdn": f"0590{i + 100:06d}",
            "visitor_name": name,
            "nationality": nat,
            "country": code,
            "language": lang,
            "status": status,
            "balance_sar": balance,
            "data_mb_left": int(balance * 180),
            "group_id": GROUP["id"],
            "consent": i not in no_consent,
            "plan": rnd.choice(["Umrah 10 days", "Umrah 15 days", "Umrah 21 days"]),
            "device_model": rnd.choice(DEVICES),
            "device_locked": i in locked,
            # phone-off demo cases: one quiet note (4 h), one alert (7 h); kept on consented lines
            "hours_since_seen": (4 if i == phone_off[0] else 7) if i in phone_off and i not in no_consent else 0,
            "note": "",
        })
    return {"group": GROUP, "lines": lines}
